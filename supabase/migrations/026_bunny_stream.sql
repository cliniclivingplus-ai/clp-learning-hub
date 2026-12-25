-- Add Bunny Stream video support alongside Google Drive and YouTube.
-- When bunny_video_id is set, the lesson plays via Bunny Stream's signed
-- adaptive HLS embed player (no Vercel bandwidth used).
-- Idempotent - safe to re-run.

alter table public.lessons
  add column if not exists bunny_video_id text;
