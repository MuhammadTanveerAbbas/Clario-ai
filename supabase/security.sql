-- ═══════════════════════════════════════════════════════════════════════════════
-- security.sql · Clario RLS, policies, grants
-- Apply last: schema.sql → routines.sql → security.sql
-- ═══════════════════════════════════════════════════════════════════════════════

-- ─── enable RLS ──────────────────────────────────────────────────────────────

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE brand_voices ENABLE ROW LEVEL SECURITY;
ALTER TABLE transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE summarizer_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE remix_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE processed_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE comment_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE comment_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE comment_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE repurpose_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE toolkit_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE transcription_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE download_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE download_jobs ENABLE ROW LEVEL SECURITY;

-- ─── baseline grants ─────────────────────────────────────────────────────────

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

-- Profiles: users may only edit presentation fields. Billing/quota via service role.
REVOKE UPDATE ON profiles FROM anon, authenticated;
GRANT UPDATE (full_name, avatar_url, onboarding_completed, onboarding_steps)
  ON profiles TO authenticated;

-- Downloads: least privilege for clients
REVOKE ALL ON download_history FROM anon;
GRANT SELECT, INSERT, DELETE ON download_history TO authenticated;
GRANT ALL ON download_history TO service_role;

REVOKE ALL ON download_jobs FROM anon;
GRANT SELECT, INSERT ON download_jobs TO authenticated;
GRANT ALL ON download_jobs TO service_role;

-- Views
REVOKE ALL ON dashboard_stats FROM PUBLIC;
REVOKE ALL ON analytics_daily_usage FROM PUBLIC;
GRANT SELECT ON dashboard_stats TO authenticated, service_role;
GRANT SELECT ON analytics_daily_usage TO authenticated, service_role;

-- ─── profiles ────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "profiles_select_own" ON profiles;
DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_select_own" ON profiles
  FOR SELECT USING ((SELECT auth.uid()) = id);
CREATE POLICY "profiles_insert_own" ON profiles
  FOR INSERT WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- ─── usage_tracking (writes via reserve_usage SECURITY DEFINER only) ─────────

DROP POLICY IF EXISTS "usage_select_own" ON usage_tracking;
DROP POLICY IF EXISTS "usage_insert_own" ON usage_tracking;
CREATE POLICY "usage_select_own" ON usage_tracking
  FOR SELECT USING ((SELECT auth.uid()) = user_id);

-- ─── api_rate_limits ─────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "rate_limits_select_own" ON api_rate_limits;
CREATE POLICY "rate_limits_select_own" ON api_rate_limits
  FOR SELECT USING ((SELECT auth.uid()) = user_id);

-- ─── brand_voices ────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "brand_voices_all_own" ON brand_voices;
CREATE POLICY "brand_voices_all_own" ON brand_voices
  FOR ALL USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- ─── transcripts: no user policies (service role only) ───────────────────────
-- intentional empty policy set

-- ─── summarizer / ai_summaries / remix ────────────────────────────────────────

DROP POLICY IF EXISTS "summarizer_all_own" ON summarizer_history;
CREATE POLICY "summarizer_all_own" ON summarizer_history
  FOR ALL USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "ai_summaries_all_own" ON ai_summaries;
CREATE POLICY "ai_summaries_all_own" ON ai_summaries
  FOR ALL USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "remix_all_own" ON remix_history;
CREATE POLICY "remix_all_own" ON remix_history
  FOR ALL USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- ─── chat (messages must belong to an owned session) ─────────────────────────

DROP POLICY IF EXISTS "chat_sessions_all_own" ON chat_sessions;
CREATE POLICY "chat_sessions_all_own" ON chat_sessions
  FOR ALL USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "chat_messages_select_own" ON chat_messages;
DROP POLICY IF EXISTS "chat_messages_insert_own" ON chat_messages;
DROP POLICY IF EXISTS "chat_messages_update_own" ON chat_messages;
DROP POLICY IF EXISTS "chat_messages_delete_own" ON chat_messages;

CREATE POLICY "chat_messages_select_own" ON chat_messages
  FOR SELECT USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "chat_messages_insert_own" ON chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM chat_sessions s
      WHERE s.id = session_id AND s.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "chat_messages_update_own" ON chat_messages
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM chat_sessions s
      WHERE s.id = session_id AND s.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "chat_messages_delete_own" ON chat_messages
  FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- ─── calendar ─────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "calendar_all_own" ON calendar_events;
CREATE POLICY "calendar_all_own" ON calendar_events
  FOR ALL USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- ─── billing ─────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "subscriptions_select_own" ON subscriptions;
CREATE POLICY "subscriptions_select_own" ON subscriptions
  FOR SELECT USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "webhook_events_no_user_access" ON processed_webhook_events;
CREATE POLICY "webhook_events_no_user_access" ON processed_webhook_events
  AS RESTRICTIVE FOR ALL TO authenticated, anon USING (false) WITH CHECK (false);

-- ─── creator tables ──────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "comment_history_own" ON comment_history;
CREATE POLICY "comment_history_own" ON comment_history
  FOR ALL USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "comment_templates_own" ON comment_templates;
CREATE POLICY "comment_templates_own" ON comment_templates
  FOR ALL USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "comment_queue_own" ON comment_queue;
CREATE POLICY "comment_queue_own" ON comment_queue
  FOR ALL USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "repurpose_history_own" ON repurpose_history;
CREATE POLICY "repurpose_history_own" ON repurpose_history
  FOR ALL USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "toolkit_results_own" ON toolkit_results;
CREATE POLICY "toolkit_results_own" ON toolkit_results
  FOR ALL USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "ai_memory_own" ON ai_memory;
CREATE POLICY "ai_memory_own" ON ai_memory
  FOR ALL USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- ─── transcription jobs ──────────────────────────────────────────────────────

DROP POLICY IF EXISTS "transcription_jobs_select_own" ON transcription_jobs;
DROP POLICY IF EXISTS "transcription_jobs_insert_own" ON transcription_jobs;
CREATE POLICY "transcription_jobs_select_own" ON transcription_jobs
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY "transcription_jobs_insert_own" ON transcription_jobs
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND status = 'queued');

-- ─── downloads ───────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "download_history_select_own" ON download_history;
DROP POLICY IF EXISTS "download_history_insert_own" ON download_history;
DROP POLICY IF EXISTS "download_history_delete_own" ON download_history;
CREATE POLICY "download_history_select_own" ON download_history
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY "download_history_insert_own" ON download_history
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "download_history_delete_own" ON download_history
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "download_jobs_select_own" ON download_jobs;
DROP POLICY IF EXISTS "download_jobs_insert_own" ON download_jobs;
CREATE POLICY "download_jobs_select_own" ON download_jobs
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY "download_jobs_insert_own" ON download_jobs
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND status = 'queued');
