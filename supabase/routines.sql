-- ═══════════════════════════════════════════════════════════════════════════════
-- routines.sql · Clario functions and triggers
-- Apply after schema.sql, before security.sql
-- ═══════════════════════════════════════════════════════════════════════════════

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS profiles_updated_at ON profiles;
DROP TRIGGER IF EXISTS brand_voices_updated_at ON brand_voices;
DROP TRIGGER IF EXISTS enforce_single_active_voice ON brand_voices;
DROP TRIGGER IF EXISTS enforce_brand_voice_limit ON brand_voices;
DROP TRIGGER IF EXISTS protect_profile_columns_insert ON profiles;
DROP TRIGGER IF EXISTS protect_profile_columns_update ON profiles;
DROP TRIGGER IF EXISTS ai_summaries_updated_at ON ai_summaries;
DROP TRIGGER IF EXISTS chat_sessions_updated_at ON chat_sessions;
DROP TRIGGER IF EXISTS calendar_events_updated_at ON calendar_events;
DROP TRIGGER IF EXISTS subscriptions_updated_at ON subscriptions;
DROP TRIGGER IF EXISTS comment_queue_updated_at ON comment_queue;
DROP TRIGGER IF EXISTS ai_memory_updated_at ON ai_memory;
DROP TRIGGER IF EXISTS transcription_jobs_updated_at ON transcription_jobs;
DROP TRIGGER IF EXISTS download_jobs_updated_at ON download_jobs;

DROP FUNCTION IF EXISTS protect_profile_columns() CASCADE;
DROP FUNCTION IF EXISTS release_usage(UUID) CASCADE;
DROP FUNCTION IF EXISTS reserve_usage(UUID, TEXT, JSONB) CASCADE;
DROP FUNCTION IF EXISTS increment_usage(UUID, TEXT, JSONB) CASCADE;
DROP FUNCTION IF EXISTS track_usage(UUID, TEXT) CASCADE;
DROP FUNCTION IF EXISTS reset_monthly_usage() CASCADE;
DROP FUNCTION IF EXISTS cleanup_rate_limit_windows() CASCADE;
DROP FUNCTION IF EXISTS check_rate_limit(UUID, TEXT) CASCADE;
DROP FUNCTION IF EXISTS ensure_single_active_brand_voice() CASCADE;
DROP FUNCTION IF EXISTS enforce_brand_voice_limit() CASCADE;
DROP FUNCTION IF EXISTS handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS update_updated_at() CASCADE;
DROP FUNCTION IF EXISTS public.track_code_generation() CASCADE;
DROP FUNCTION IF EXISTS public.get_monthly_usage(UUID) CASCADE;

-- ─── shared utility ──────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION update_updated_at() FROM PUBLIC;

-- ─── signup profile bootstrap ────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    LEFT(COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''), 200),
    LEFT(NULLIF(NEW.raw_user_meta_data->>'avatar_url', ''), 2048)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'handle_new_user failed for %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION handle_new_user() FROM PUBLIC;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ─── protect billing / quota columns on profiles ─────────────────────────────

CREATE OR REPLACE FUNCTION protect_profile_columns()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.plan              := 'free';
    NEW.requests_used     := 0;
    NEW.requests_reset_at := date_trunc('month', NOW()) + INTERVAL '1 month';
    NEW.subscription_status := 'inactive';
    NEW.billing_cycle     := 'monthly';
    NEW.stripe_customer_id := NULL;
    NEW.stripe_subscription_id := NULL;
    NEW.email := COALESCE(auth.jwt() ->> 'email', NEW.email);
    RETURN NEW;
  END IF;

  IF NEW.plan                 IS DISTINCT FROM OLD.plan
     OR NEW.requests_used     IS DISTINCT FROM OLD.requests_used
     OR NEW.requests_reset_at IS DISTINCT FROM OLD.requests_reset_at
     OR NEW.subscription_status IS DISTINCT FROM OLD.subscription_status
     OR NEW.billing_cycle     IS DISTINCT FROM OLD.billing_cycle
     OR NEW.stripe_customer_id IS DISTINCT FROM OLD.stripe_customer_id
     OR NEW.stripe_subscription_id IS DISTINCT FROM OLD.stripe_subscription_id
     OR NEW.email             IS DISTINCT FROM OLD.email THEN
    RAISE EXCEPTION 'Protected profile fields cannot be changed from the client'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION protect_profile_columns() FROM PUBLIC;

CREATE TRIGGER protect_profile_columns_insert
  BEFORE INSERT ON profiles
  FOR EACH ROW EXECUTE FUNCTION protect_profile_columns();

CREATE TRIGGER protect_profile_columns_update
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION protect_profile_columns();

-- ─── quota reservation ───────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION reserve_usage(
  p_user_id UUID,
  p_type    TEXT,
  p_metadata JSONB DEFAULT '{}'::JSONB
)
RETURNS TABLE(allowed BOOLEAN, requests_used INTEGER, requests_limit INTEGER, event_id UUID)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_plan  TEXT;
  v_limit INTEGER;
  v_used  INTEGER;
  v_reset TIMESTAMPTZ;
  v_event UUID;
  v_caller UUID := auth.uid();
BEGIN
  IF v_caller IS NOT NULL AND v_caller <> p_user_id THEN
    RAISE EXCEPTION 'Not authorized to record usage for another user'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.plan, p.requests_used, p.requests_reset_at
    INTO v_plan, v_used, v_reset
  FROM profiles p
  WHERE p.id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found for user %', p_user_id;
  END IF;

  IF v_reset <= NOW() THEN
    v_used := 0;
    v_reset := date_trunc('month', NOW()) + INTERVAL '1 month';
    UPDATE profiles SET requests_used = 0, requests_reset_at = v_reset WHERE id = p_user_id;
  END IF;

  v_limit := CASE WHEN v_plan = 'pro' THEN 1000 ELSE 100 END;

  IF v_used >= v_limit THEN
    RETURN QUERY SELECT FALSE, v_used, v_limit, NULL::UUID;
    RETURN;
  END IF;

  INSERT INTO usage_tracking (user_id, type, metadata)
  VALUES (p_user_id, p_type, COALESCE(p_metadata, '{}'::JSONB))
  RETURNING id INTO v_event;

  UPDATE profiles SET requests_used = profiles.requests_used + 1 WHERE id = p_user_id;

  RETURN QUERY SELECT TRUE, v_used + 1, v_limit, v_event;
END;
$$;

REVOKE ALL ON FUNCTION reserve_usage(UUID, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION reserve_usage(UUID, TEXT, JSONB) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION release_usage(p_event_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user UUID;
BEGIN
  DELETE FROM usage_tracking WHERE id = p_event_id RETURNING user_id INTO v_user;
  IF v_user IS NULL THEN
    RETURN FALSE;
  END IF;
  UPDATE profiles SET requests_used = GREATEST(profiles.requests_used - 1, 0) WHERE id = v_user;
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION release_usage(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION release_usage(UUID) TO service_role;

CREATE OR REPLACE FUNCTION reset_monthly_usage()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE profiles
  SET requests_used     = 0,
      requests_reset_at = date_trunc('month', NOW()) + INTERVAL '1 month'
  WHERE requests_reset_at <= NOW();
END;
$$;

REVOKE ALL ON FUNCTION reset_monthly_usage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION reset_monthly_usage() TO service_role;

-- ─── brand voice helpers ─────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION ensure_single_active_brand_voice()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.is_active = TRUE THEN
    UPDATE brand_voices
    SET is_active = FALSE
    WHERE user_id = NEW.user_id AND id <> NEW.id AND is_active = TRUE;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION ensure_single_active_brand_voice() FROM PUBLIC;

CREATE OR REPLACE FUNCTION enforce_brand_voice_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_plan  TEXT;
  v_limit INTEGER;
  v_count INTEGER;
BEGIN
  SELECT plan INTO v_plan FROM profiles WHERE id = NEW.user_id;
  v_limit := CASE WHEN v_plan = 'pro' THEN 3 ELSE 1 END;
  SELECT count(*) INTO v_count FROM brand_voices WHERE user_id = NEW.user_id;
  IF v_count >= v_limit THEN
    RAISE EXCEPTION 'Brand voice limit reached for the % plan', COALESCE(v_plan, 'free')
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION enforce_brand_voice_limit() FROM PUBLIC;

-- ─── updated_at + domain triggers ────────────────────────────────────────────

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER brand_voices_updated_at
  BEFORE UPDATE ON brand_voices FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER enforce_single_active_voice
  BEFORE INSERT OR UPDATE OF is_active ON brand_voices
  FOR EACH ROW EXECUTE FUNCTION ensure_single_active_brand_voice();

CREATE TRIGGER enforce_brand_voice_limit
  BEFORE INSERT ON brand_voices
  FOR EACH ROW EXECUTE FUNCTION enforce_brand_voice_limit();

CREATE TRIGGER ai_summaries_updated_at
  BEFORE UPDATE ON ai_summaries FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER chat_sessions_updated_at
  BEFORE UPDATE ON chat_sessions FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER calendar_events_updated_at
  BEFORE UPDATE ON calendar_events FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER subscriptions_updated_at
  BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER comment_queue_updated_at
  BEFORE UPDATE ON comment_queue FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER ai_memory_updated_at
  BEFORE UPDATE ON ai_memory FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER transcription_jobs_updated_at
  BEFORE UPDATE ON transcription_jobs FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER download_jobs_updated_at
  BEFORE UPDATE ON download_jobs FOR EACH ROW EXECUTE FUNCTION update_updated_at();
