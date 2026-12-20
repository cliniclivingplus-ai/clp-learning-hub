-- Drip-release support for course modules (matching Kajabi's per-module drip schedule).
-- drip_days = 0 means unlocked immediately upon enrollment.
-- drip_days = N means unlocked N days after enrollments.enrolled_at.
-- Completed enrollments always keep all modules unlocked.
-- Idempotent - safe to re-run.

alter table public.modules
  add column if not exists drip_days integer not null default 0
  check (drip_days >= 0);
