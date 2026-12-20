/**
 * Module drip-release helpers.
 *
 * A module with drip_days = 0 unlocks immediately upon enrollment.
 * A module with drip_days = N unlocks N * 24h after enrollments.enrolled_at.
 * Completed courses always stay unlocked so learners can review everything.
 */

export interface DripStatus {
  locked: boolean;
  dripDays: number;
  unlockDate: Date | null;
  daysRemaining: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getModuleDripStatus(
  dripDays: number | null | undefined,
  enrolledAt: string | null | undefined,
  isCompletedCourse = false,
  nowMs: number = Date.now()
): DripStatus {
  const days = Math.max(0, Number(dripDays) || 0);
  if (isCompletedCourse || days === 0 || !enrolledAt) {
    return { locked: false, dripDays: days, unlockDate: null, daysRemaining: 0 };
  }

  const enrolledMs = new Date(enrolledAt).getTime();
  if (!Number.isFinite(enrolledMs)) {
    return { locked: false, dripDays: days, unlockDate: null, daysRemaining: 0 };
  }

  const unlockMs = enrolledMs + days * MS_PER_DAY;
  if (nowMs >= unlockMs) {
    return { locked: false, dripDays: days, unlockDate: new Date(unlockMs), daysRemaining: 0 };
  }

  const daysRemaining = Math.max(1, Math.ceil((unlockMs - nowMs) / MS_PER_DAY));
  return {
    locked: true,
    dripDays: days,
    unlockDate: new Date(unlockMs),
    daysRemaining,
  };
}

export function formatUnlockDate(date: Date | null): string {
  if (!date) return "";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
