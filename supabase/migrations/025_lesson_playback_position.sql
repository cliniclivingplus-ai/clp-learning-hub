-- Persist per-lesson video/audio playback timestamp so learners resume where
-- they left off across devices and sessions.
-- Idempotent - safe to re-run.

alter table public.lesson_progress
  add column if not exists last_position_seconds integer not null default 0
  check (last_position_seconds >= 0);
