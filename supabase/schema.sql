-- ═══════════════════════════════════════════════════════════════════════════════
-- schema.sql · Clario tables, indexes, views
-- Apply order: schema.sql → routines.sql → security.sql
-- Fresh Supabase/Postgres only: this file drops and recreates public objects.
-- ═══════════════════════════════════════════════════════════════════════════════

DROP TABLE IF EXISTS download_jobs             CASCADE;
DROP TABLE IF EXISTS download_history          CASCADE;
DROP TABLE IF EXISTS transcription_jobs        CASCADE;
DROP TABLE IF EXISTS transcripts               CASCADE;
DROP TABLE IF EXISTS ai_memory                 CASCADE;
DROP TABLE IF EXISTS toolkit_results           CASCADE;
DROP TABLE IF EXISTS repurpose_history         CASCADE;
DROP TABLE IF EXISTS comment_queue             CASCADE;
DROP TABLE IF EXISTS comment_templates         CASCADE;
DROP TABLE IF EXISTS comment_history           CASCADE;
DROP TABLE IF EXISTS processed_webhook_events  CASCADE;
DROP TABLE IF EXISTS subscriptions             CASCADE;
DROP TABLE IF EXISTS calendar_events           CASCADE;
DROP TABLE IF EXISTS chat_messages             CASCADE;
DROP TABLE IF EXISTS chat_sessions             CASCADE;
DROP TABLE IF EXISTS remix_history             CASCADE;
DROP TABLE IF EXISTS ai_summaries              CASCADE;
DROP TABLE IF EXISTS summarizer_history        CASCADE;
DROP TABLE IF EXISTS brand_voices              CASCADE;
DROP TABLE IF EXISTS api_rate_limits           CASCADE;
DROP TABLE IF EXISTS usage_tracking            CASCADE;
DROP TABLE IF EXISTS profiles                  CASCADE;
DROP VIEW     IF EXISTS analytics_daily_usage  CASCADE;
DROP VIEW     IF EXISTS dashboard_stats        CASCADE;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── profiles ────────────────────────────────────────────────────────────────

CREATE TABLE profiles (
  id                     UUID        REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email                  TEXT        CHECK (email IS NULL OR char_length(email) <= 320),
  full_name              TEXT        CHECK (full_name IS NULL OR char_length(full_name) <= 200),
  avatar_url             TEXT        CHECK (avatar_url IS NULL OR char_length(avatar_url) <= 2048),
  plan                   TEXT        NOT NULL DEFAULT 'free'
                           CHECK (plan IN ('free','pro')),
  stripe_customer_id     TEXT        UNIQUE CHECK (stripe_customer_id IS NULL OR char_length(stripe_customer_id) <= 255),
  stripe_subscription_id TEXT        UNIQUE CHECK (stripe_subscription_id IS NULL OR char_length(stripe_subscription_id) <= 255),
  subscription_status    TEXT        NOT NULL DEFAULT 'inactive'
                           CHECK (subscription_status IN
                             ('active','inactive','past_due','canceled','trialing','unpaid')),
  billing_cycle          TEXT        NOT NULL DEFAULT 'monthly'
                           CHECK (billing_cycle IN ('monthly','annual')),
  requests_used          INTEGER     NOT NULL DEFAULT 0 CHECK (requests_used >= 0),
  requests_reset_at      TIMESTAMPTZ NOT NULL DEFAULT
                           date_trunc('month', NOW()) + INTERVAL '1 month',
  onboarding_completed   BOOLEAN     NOT NULL DEFAULT FALSE,
  onboarding_steps       JSONB       NOT NULL DEFAULT
                           '{"summarize":false,"remix":false,"brandVoice":false,"chat":false}'::JSONB,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_email       ON profiles(email);
CREATE INDEX idx_profiles_plan        ON profiles(plan);
CREATE INDEX idx_profiles_stripe_cust ON profiles(stripe_customer_id);
CREATE INDEX idx_profiles_reset_at    ON profiles(requests_reset_at);

-- ─── usage_tracking (analytics events, written by reserve_usage only) ────────

CREATE TABLE usage_tracking (
  id         UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type       TEXT        NOT NULL CHECK (type IN (
               'summary','chat','remix','brand_voice','image_prompt',
               'calendar_event','export_notion','export_gdocs','creator_mode',
               'comment','repurpose','toolkit','schedule','ai_run','youtube_analyze',
               'transcript','export_markdown','export_text','export_pdf',
               'login','signup','onboarding','subscription','limit_reached',
               'download')),
  metadata   JSONB       NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_usage_user_id      ON usage_tracking(user_id);
CREATE INDEX idx_usage_created_at   ON usage_tracking(created_at DESC);
CREATE INDEX idx_usage_type         ON usage_tracking(type);
CREATE INDEX idx_usage_user_date    ON usage_tracking(user_id, created_at DESC);
CREATE INDEX idx_usage_user_type    ON usage_tracking(user_id, type, created_at DESC);
CREATE INDEX idx_usage_created_type ON usage_tracking(created_at DESC, type);

-- ─── api_rate_limits (service-role cleanup target) ───────────────────────────

CREATE TABLE api_rate_limits (
  id            UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id       UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  endpoint      TEXT        NOT NULL CHECK (char_length(endpoint) BETWEEN 1 AND 200),
  window_start  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  request_count INTEGER     NOT NULL DEFAULT 1 CHECK (request_count >= 0),
  UNIQUE (user_id, endpoint, window_start)
);

CREATE INDEX idx_rate_limits_user_endpoint
  ON api_rate_limits(user_id, endpoint, window_start DESC);
CREATE INDEX idx_rate_limits_window_start
  ON api_rate_limits(window_start);

-- ─── brand_voices ────────────────────────────────────────────────────────────

CREATE TABLE brand_voices (
  id          UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name        TEXT        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  description TEXT        CHECK (description IS NULL OR char_length(description) <= 500),
  examples    TEXT        CHECK (examples IS NULL OR char_length(examples) <= 5000),
  samples     TEXT[]      NOT NULL DEFAULT '{}',
  tone        TEXT        CHECK (tone IS NULL OR char_length(tone) <= 300),
  vocabulary  TEXT        CHECK (vocabulary IS NULL OR char_length(vocabulary) <= 300),
  personality TEXT        CHECK (personality IS NULL OR char_length(personality) <= 300),
  is_active   BOOLEAN     NOT NULL DEFAULT FALSE,
  analysis    JSONB,
  analyzed_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_brand_voices_user_id ON brand_voices(user_id);
CREATE INDEX idx_brand_voices_active  ON brand_voices(user_id, is_active) WHERE is_active = TRUE;

-- ─── transcripts (service-role cache) ────────────────────────────────────────

CREATE TABLE transcripts (
  id               UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  video_id         TEXT        NOT NULL CHECK (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  language         TEXT        NOT NULL DEFAULT 'en' CHECK (char_length(language) <= 20),
  source           TEXT        NOT NULL CHECK (source IN ('captions','auto_captions','whisper')),
  model            TEXT        NOT NULL DEFAULT '' CHECK (char_length(model) <= 100),
  text             TEXT        NOT NULL CHECK (char_length(text) BETWEEN 1 AND 500000),
  segment_count    INTEGER     NOT NULL DEFAULT 0 CHECK (segment_count >= 0),
  duration_seconds INTEGER     CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (video_id, language, source, model)
);

CREATE INDEX idx_transcripts_video ON transcripts(video_id, language);

-- ─── summarizer_history ───────────────────────────────────────────────────────

CREATE TABLE summarizer_history (
  id             UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id        UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  source_type    TEXT        NOT NULL CHECK (source_type IN ('youtube_url','paste_text','transcript')),
  source_url     TEXT        CHECK (source_url IS NULL OR (char_length(source_url) <= 2048 AND source_url ~ '^https?://')),
  source_title   TEXT        CHECK (source_title IS NULL OR char_length(source_title) <= 500),
  input_text     TEXT        NOT NULL CHECK (char_length(input_text) <= 200000),
  summary_mode   TEXT        NOT NULL CHECK (char_length(summary_mode) <= 100),
  output_text    TEXT        NOT NULL,
  brand_voice_id UUID        REFERENCES brand_voices(id) ON DELETE SET NULL,
  transcript_id  UUID        REFERENCES transcripts(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_summarizer_user_id    ON summarizer_history(user_id);
CREATE INDEX idx_summarizer_created_at ON summarizer_history(created_at DESC);
CREATE INDEX idx_summarizer_user_date  ON summarizer_history(user_id, created_at DESC);
CREATE INDEX idx_summarizer_user_mode  ON summarizer_history(user_id, summary_mode, created_at DESC);

-- ─── ai_summaries (privacy/export flows) ────────────────────────────────────

CREATE TABLE ai_summaries (
  id         UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title      TEXT        CHECK (title IS NULL OR char_length(title) <= 500),
  content    TEXT        CHECK (content IS NULL OR char_length(content) <= 200000),
  source_url TEXT        CHECK (source_url IS NULL OR char_length(source_url) <= 2048),
  metadata   JSONB       NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_summaries_user_id     ON ai_summaries(user_id);
CREATE INDEX idx_ai_summaries_created_at  ON ai_summaries(user_id, created_at DESC);

-- ─── remix_history ───────────────────────────────────────────────────────────

CREATE TABLE remix_history (
  id             UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id        UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  input_text     TEXT        NOT NULL CHECK (char_length(input_text) <= 200000),
  outputs        JSONB       NOT NULL DEFAULT '{}'::JSONB,
  brand_voice_id UUID        REFERENCES brand_voices(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_remix_user_id    ON remix_history(user_id);
CREATE INDEX idx_remix_created_at ON remix_history(created_at DESC);
CREATE INDEX idx_remix_user_date  ON remix_history(user_id, created_at DESC);

-- ─── chat ────────────────────────────────────────────────────────────────────

CREATE TABLE chat_sessions (
  id         UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title      TEXT        NOT NULL DEFAULT 'New chat'
               CHECK (char_length(title) <= 200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_chat_sessions_user_id    ON chat_sessions(user_id);
CREATE INDEX idx_chat_sessions_updated_at ON chat_sessions(user_id, updated_at DESC);

CREATE TABLE chat_messages (
  id         UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID        NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL REFERENCES profiles(id)       ON DELETE CASCADE,
  role       TEXT        NOT NULL CHECK (role IN ('user','assistant','system')),
  content    TEXT        NOT NULL CHECK (char_length(content) <= 100000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_chat_messages_session_id ON chat_messages(session_id);
CREATE INDEX idx_chat_messages_user_id    ON chat_messages(user_id);
CREATE INDEX idx_chat_messages_created_at ON chat_messages(session_id, created_at ASC);
CREATE INDEX idx_chat_messages_user_date  ON chat_messages(user_id, created_at DESC);

-- ─── calendar_events ──────────────────────────────────────────────────────────

CREATE TABLE calendar_events (
  id               UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id          UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title            TEXT        NOT NULL CHECK (char_length(title) BETWEEN 1 AND 300),
  description      TEXT        CHECK (description IS NULL OR char_length(description) <= 2000),
  platform         TEXT        CHECK (platform IN (
                     'twitter','linkedin','instagram','youtube',
                     'newsletter','podcast','blog','tiktok','other')),
  content_text     TEXT        CHECK (content_text IS NULL OR char_length(content_text) <= 50000),
  scheduled_at     TIMESTAMPTZ NOT NULL,
  status           TEXT        NOT NULL DEFAULT 'draft'
                     CHECK (status IN ('draft','scheduled','published','cancelled')),
  remix_history_id UUID        REFERENCES remix_history(id) ON DELETE SET NULL,
  color            TEXT        NOT NULL DEFAULT '#f97316'
                     CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_calendar_user_id          ON calendar_events(user_id);
CREATE INDEX idx_calendar_scheduled_at     ON calendar_events(user_id, scheduled_at);
CREATE INDEX idx_calendar_status           ON calendar_events(user_id, status);
CREATE INDEX idx_calendar_user_time_status ON calendar_events(user_id, scheduled_at, status);

-- ─── subscriptions + webhook idempotency ─────────────────────────────────────

CREATE TABLE subscriptions (
  id                     UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id                UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  stripe_subscription_id TEXT        NOT NULL UNIQUE CHECK (char_length(stripe_subscription_id) <= 255),
  stripe_customer_id     TEXT        NOT NULL CHECK (char_length(stripe_customer_id) <= 255),
  stripe_price_id        TEXT        NOT NULL CHECK (char_length(stripe_price_id) <= 255),
  status                 TEXT        NOT NULL CHECK (status IN (
                           'active','canceled','incomplete','incomplete_expired',
                           'past_due','trialing','unpaid','paused')),
  current_period_start   TIMESTAMPTZ,
  current_period_end     TIMESTAMPTZ,
  cancel_at_period_end   BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_user_id     ON subscriptions(user_id);
CREATE INDEX idx_subscriptions_stripe_sub  ON subscriptions(stripe_subscription_id);
CREATE INDEX idx_subscriptions_stripe_cust ON subscriptions(stripe_customer_id);

CREATE TABLE processed_webhook_events (
  id           TEXT        NOT NULL PRIMARY KEY CHECK (char_length(id) <= 255),
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_processed_webhook_events_processed_at
  ON processed_webhook_events(processed_at DESC);

-- ─── creator / toolkit ───────────────────────────────────────────────────────

CREATE TABLE comment_history (
  id                 UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id            UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  input_type         TEXT        NOT NULL CHECK (input_type IN ('url','text','image')),
  input_content      TEXT        CHECK (input_content IS NULL OR char_length(input_content) <= 50000),
  platform           TEXT        NOT NULL CHECK (char_length(platform) <= 100),
  tone               TEXT        NOT NULL CHECK (char_length(tone) <= 100),
  length             TEXT        NOT NULL CHECK (char_length(length) <= 50),
  generated_comments JSONB       NOT NULL DEFAULT '[]'::JSONB,
  is_favorite        BOOLEAN     NOT NULL DEFAULT false,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_comment_history_user ON comment_history(user_id, created_at DESC);

CREATE TABLE comment_templates (
  id         UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  category   TEXT        NOT NULL CHECK (char_length(category) <= 100),
  title      TEXT        NOT NULL CHECK (char_length(title) <= 200),
  content    TEXT        NOT NULL CHECK (char_length(content) <= 5000),
  is_preset  BOOLEAN     NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_comment_templates_user ON comment_templates(user_id, created_at DESC);

CREATE TABLE comment_queue (
  id             UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id        UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  comment_text   TEXT        NOT NULL CHECK (char_length(comment_text) <= 5000),
  platform       TEXT        NOT NULL CHECK (char_length(platform) <= 100),
  notes          TEXT        CHECK (notes IS NULL OR char_length(notes) <= 2000),
  scheduled_date DATE,
  scheduled_time TIME,
  status         TEXT        NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','done','skipped')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_comment_queue_user ON comment_queue(user_id, created_at DESC);
CREATE INDEX idx_comment_queue_user_status ON comment_queue(user_id, status);

CREATE TABLE repurpose_history (
  id          UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  source_text TEXT        NOT NULL CHECK (char_length(source_text) <= 200000),
  source_type TEXT        NOT NULL DEFAULT 'text' CHECK (char_length(source_type) <= 50),
  outputs     JSONB       NOT NULL DEFAULT '{}'::JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_repurpose_history_user ON repurpose_history(user_id, created_at DESC);

CREATE TABLE toolkit_results (
  id         UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tool       TEXT        NOT NULL CHECK (tool IN ('angle_finder','bio_builder','hook_generator','repurposer','image_prompt')),
  input      TEXT        NOT NULL CHECK (char_length(input) <= 50000),
  output     JSONB       NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_toolkit_results_user ON toolkit_results(user_id, created_at DESC);
CREATE INDEX idx_toolkit_results_tool ON toolkit_results(user_id, tool, created_at DESC);

CREATE TABLE ai_memory (
  id              UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id         UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE UNIQUE,
  full_name       TEXT        CHECK (full_name IS NULL OR char_length(full_name) <= 200),
  profession      TEXT        CHECK (profession IS NULL OR char_length(profession) <= 200),
  industry        TEXT        CHECK (industry IS NULL OR char_length(industry) <= 200),
  target_audience TEXT        CHECK (target_audience IS NULL OR char_length(target_audience) <= 500),
  use_case        TEXT        CHECK (use_case IS NULL OR char_length(use_case) <= 500),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_ai_memory_user ON ai_memory(user_id);

-- ─── transcription jobs ──────────────────────────────────────────────────────

CREATE TABLE transcription_jobs (
  id            UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id       UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  video_id      TEXT        NOT NULL CHECK (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  video_url     TEXT        CHECK (video_url IS NULL OR char_length(video_url) <= 2048),
  language      TEXT        NOT NULL DEFAULT 'auto' CHECK (char_length(language) <= 20),
  status        TEXT        NOT NULL DEFAULT 'queued'
                  CHECK (status IN ('queued','processing','completed','failed')),
  attempts      INTEGER     NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  error         TEXT        CHECK (error IS NULL OR char_length(error) <= 2000),
  transcript_id UUID        REFERENCES transcripts(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at    TIMESTAMPTZ,
  finished_at   TIMESTAMPTZ
);

CREATE UNIQUE INDEX idx_transcription_jobs_active
  ON transcription_jobs(user_id, video_id)
  WHERE status IN ('queued','processing');
CREATE INDEX idx_transcription_jobs_worker
  ON transcription_jobs(status, created_at);
CREATE INDEX idx_transcription_jobs_user
  ON transcription_jobs(user_id, created_at DESC);

-- ─── download history + jobs (metadata only, no media blobs) ─────────────────

CREATE TABLE download_history (
  id          UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  source_url  TEXT        NOT NULL CHECK (char_length(source_url) BETWEEN 1 AND 2048),
  title       TEXT        CHECK (title IS NULL OR char_length(title) <= 300),
  kind        TEXT        NOT NULL CHECK (kind IN ('media','image','pdf','file')),
  format      TEXT        CHECK (format IS NULL OR char_length(format) <= 50),
  size_bytes  BIGINT      CHECK (size_bytes IS NULL OR size_bytes >= 0),
  status      TEXT        NOT NULL DEFAULT 'completed'
                CHECK (status IN ('queued','processing','completed','failed')),
  error       TEXT        CHECK (error IS NULL OR char_length(error) <= 500),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_download_history_user
  ON download_history(user_id, created_at DESC);

CREATE TABLE download_jobs (
  id          UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  source_url  TEXT        NOT NULL CHECK (char_length(source_url) BETWEEN 1 AND 2048),
  format      TEXT        NOT NULL DEFAULT 'video_mp4_best' CHECK (char_length(format) <= 50),
  status      TEXT        NOT NULL DEFAULT 'queued'
                CHECK (status IN ('queued','processing','completed','failed')),
  attempts    INTEGER     NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  error       TEXT        CHECK (error IS NULL OR char_length(error) <= 2000),
  title       TEXT        CHECK (title IS NULL OR char_length(title) <= 300),
  file_ext    TEXT        CHECK (file_ext IS NULL OR char_length(file_ext) <= 10),
  mime_type   TEXT        CHECK (mime_type IS NULL OR char_length(mime_type) <= 100),
  size_bytes  BIGINT      CHECK (size_bytes IS NULL OR size_bytes >= 0),
  history_id  UUID        REFERENCES download_history(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at  TIMESTAMPTZ,
  finished_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX idx_download_jobs_active
  ON download_jobs(user_id)
  WHERE status IN ('queued','processing');
CREATE INDEX idx_download_jobs_worker
  ON download_jobs(status, created_at);
CREATE INDEX idx_download_jobs_user
  ON download_jobs(user_id, created_at DESC);

-- ─── analytics views ─────────────────────────────────────────────────────────

CREATE OR REPLACE VIEW dashboard_stats WITH (security_invoker = true) AS
SELECT
  p.id                                                              AS user_id,
  p.plan,
  p.requests_used,
  CASE WHEN p.plan = 'pro' THEN 1000 ELSE 100 END                  AS requests_limit,
  ROUND(
    (p.requests_used::NUMERIC /
     NULLIF(CASE WHEN p.plan = 'pro' THEN 1000 ELSE 100 END, 0)
    ) * 100, 1
  )                                                                 AS usage_pct,
  COALESCE(COUNT(DISTINCT s.id)
    FILTER (WHERE s.created_at > NOW() - INTERVAL '30 days'), 0)   AS summaries_this_month,
  COALESCE(COUNT(DISTINCT r.id)
    FILTER (WHERE r.created_at > NOW() - INTERVAL '30 days'), 0)   AS remixes_this_month,
  COALESCE(COUNT(DISTINCT cm.id)
    FILTER (WHERE cm.role = 'user'
              AND cm.created_at > NOW() - INTERVAL '30 days'), 0)  AS chats_this_month,
  COALESCE(COUNT(DISTINCT ch.id)
    FILTER (WHERE ch.created_at > NOW() - INTERVAL '30 days'), 0)  AS comments_this_month,
  COALESCE(COUNT(DISTINCT rp.id)
    FILTER (WHERE rp.created_at > NOW() - INTERVAL '30 days'), 0)  AS repurposes_this_month,
  COALESCE(COUNT(DISTINCT tk.id)
    FILTER (WHERE tk.created_at > NOW() - INTERVAL '30 days'), 0)  AS toolkit_this_month,
  COALESCE(COUNT(DISTINCT bv.id), 0)                               AS brand_voices_count,
  COALESCE(COUNT(DISTINCT ce.id)
    FILTER (WHERE ce.status = 'scheduled'), 0)                     AS scheduled_posts,
  p.requests_reset_at
FROM profiles p
LEFT JOIN summarizer_history s  ON s.user_id  = p.id
LEFT JOIN remix_history r       ON r.user_id  = p.id
LEFT JOIN chat_messages cm      ON cm.user_id = p.id
LEFT JOIN comment_history ch    ON ch.user_id = p.id
LEFT JOIN repurpose_history rp  ON rp.user_id = p.id
LEFT JOIN toolkit_results tk    ON tk.user_id = p.id
LEFT JOIN brand_voices bv       ON bv.user_id = p.id
LEFT JOIN calendar_events ce    ON ce.user_id = p.id
GROUP BY p.id, p.plan, p.requests_used, p.requests_reset_at;

CREATE OR REPLACE VIEW analytics_daily_usage WITH (security_invoker = true) AS
SELECT
  user_id,
  date_trunc('day', created_at)::date AS day,
  type,
  COUNT(*)::integer                   AS event_count
FROM usage_tracking
GROUP BY user_id, date_trunc('day', created_at)::date, type;
