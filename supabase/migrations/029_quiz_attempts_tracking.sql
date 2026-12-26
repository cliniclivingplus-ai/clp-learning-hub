-- Add percentage, total_questions, and passed tracking to quiz_attempts
-- and total_questions + percentage to assessment_attempts so every single
-- test & retest attempt is permanently stored with full score metadata.

alter table quiz_attempts
  add column if not exists total_questions integer not null default 0,
  add column if not exists percentage integer not null default 0,
  add column if not exists passed boolean not null default false;

alter table assessment_attempts
  add column if not exists total_questions integer not null default 0,
  add column if not exists percentage integer not null default 0;
