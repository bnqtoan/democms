-- Scheduled publishing support (scheduled_at already on entries table from 00002)
-- This migration adds the pg_cron job

-- Enable pg_cron extension (requires superuser on Supabase)
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Cron job: every minute, publish scheduled entries
SELECT cron.schedule(
  'publish-scheduled-entries',
  '* * * * *',
  $$
    UPDATE entries
    SET status = 'published', published_at = now(), updated_at = now()
    WHERE status = 'draft'
      AND scheduled_at IS NOT NULL
      AND scheduled_at <= now();
  $$
);
