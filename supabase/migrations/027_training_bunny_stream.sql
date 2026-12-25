-- Add Bunny Stream support to Staff Training lessons.
-- Idempotent - safe to re-run.

alter table public.training_lessons
  add column if not exists bunny_video_id text;
