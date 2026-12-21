import {
  normalizeClosedDays,
  type GymScheduleSnapshot,
  type WeekdayCode,
} from './gymTimingsCache.js';
import { shiftDateKey, toIstDateKey } from './streak.js';

export const IST_OFFSET_MS = 330 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;
export const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

const WEEKDAY_CODES_BY_UTC_DAY: readonly WeekdayCode[] = [
  'SUN',
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
];

const WEEKDAY_FULL_NAMES: Record<WeekdayCode, string> = {
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
  FRI: 'Friday',
  SAT: 'Saturday',
  SUN: 'Sunday',
};

export function parseHhmmToMinutes(hhmm: string, fallback: number): number {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return fallback;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return fallback;
  }
  return h * 60 + m;
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h24 = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h24) || !Number.isFinite(m)) return hhmm;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function getIstWeekdayCode(dateKey: string): WeekdayCode {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  return WEEKDAY_CODES_BY_UTC_DAY[utcDay] ?? 'MON';
}

export function getIstMinutes(date: Date): number {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  return ist.getUTCHours() * 60 + ist.getUTCMinutes();
}

export function makeIstDate(istDateKey: string, hhmm: string): Date {
  const parts = hhmm.split(':');
  const h = String(Number(parts[0] ?? 0)).padStart(2, '0');
  const m = String(Number(parts[1] ?? 0)).padStart(2, '0');
  return new Date(`${istDateKey}T${h}:${m}:00.000+05:30`);
}

export function buildScheduleSnapshot(gymRow: {
  maxCapacity: number;
  isSplitShift: boolean;
  openTime: string;
  closeTime: string;
  morningOpen: string;
  morningClose: string;
  eveningOpen: string;
  eveningClose: string;
  closedDays: unknown;
}): GymScheduleSnapshot {
  return {
    maxCapacity: gymRow.maxCapacity,
    isSplitShift: gymRow.isSplitShift,
    openTime: gymRow.openTime,
    closeTime: gymRow.closeTime,
    morningOpen: gymRow.morningOpen,
    morningClose: gymRow.morningClose,
    eveningOpen: gymRow.eveningOpen,
    eveningClose: gymRow.eveningClose,
    closedDays: normalizeClosedDays(gymRow.closedDays),
  };
}

function findNextOpenDayInfo(
  todayKey: string,
  schedule: GymScheduleSnapshot,
): { dayLabel: string; openHhmm: string } | null {
  const closedSet = new Set<WeekdayCode>(schedule.closedDays);
  const firstOpen = schedule.isSplitShift ? schedule.morningOpen : schedule.openTime;

  for (let offset = 1; offset <= 7; offset++) {
    const candidateKey = shiftDateKey(todayKey, offset);
    const code = getIstWeekdayCode(candidateKey);
    if (!closedSet.has(code)) {
      const dayLabel = offset === 1 ? 'tomorrow' : WEEKDAY_FULL_NAMES[code];
      return { dayLabel, openHhmm: firstOpen };
    }
  }
  return null;
}

/**
 * Evaluate whether a new check-in is allowed right now in IST based on
 * the gym's configured closedDays and continuous or split-shift hours.
 */
export function evaluateCheckInAvailability(
  schedule: GymScheduleSnapshot,
  now: Date = new Date(),
): { allowed: true } | { allowed: false; reason: string } {
  const todayKey = toIstDateKey(now);
  const todayCode = getIstWeekdayCode(todayKey);
  const closedSet = new Set<WeekdayCode>(schedule.closedDays);
  const nextOpen = findNextOpenDayInfo(todayKey, schedule);

  if (closedSet.has(todayCode)) {
    const reopenText = nextOpen
      ? ` Reopens ${nextOpen.dayLabel} at ${formatTime12h(nextOpen.openHhmm)}.`
      : '';
    return {
      allowed: false,
      reason: `Gym is closed today.${reopenText}`,
    };
  }

  const nowMinutes = getIstMinutes(now);

  if (schedule.isSplitShift) {
    const mOpen = parseHhmmToMinutes(schedule.morningOpen, 360);
    const mClose = parseHhmmToMinutes(schedule.morningClose, 720);
    const eOpen = parseHhmmToMinutes(schedule.eveningOpen, 960);
    const eClose = parseHhmmToMinutes(schedule.eveningClose, 1320);

    if ((nowMinutes >= mOpen && nowMinutes < mClose) || (nowMinutes >= eOpen && nowMinutes < eClose)) {
      return { allowed: true };
    }

    if (nowMinutes < mOpen) {
      return {
        allowed: false,
        reason: `Gym is currently closed. Morning shift opens today at ${formatTime12h(schedule.morningOpen)}.`,
      };
    }

    if (nowMinutes >= mClose && nowMinutes < eOpen) {
      return {
        allowed: false,
        reason: `Gym is closed between shifts. Evening shift opens today at ${formatTime12h(schedule.eveningOpen)}.`,
      };
    }

    const reopenText = nextOpen
      ? ` Reopens ${nextOpen.dayLabel} at ${formatTime12h(nextOpen.openHhmm)}.`
      : '';
    return {
      allowed: false,
      reason: `Gym is closed for the day.${reopenText}`,
    };
  }

  const cOpen = parseHhmmToMinutes(schedule.openTime, 360);
  const cClose = parseHhmmToMinutes(schedule.closeTime, 1320);

  if (nowMinutes >= cOpen && nowMinutes < cClose) {
    return { allowed: true };
  }

  if (nowMinutes < cOpen) {
    return {
      allowed: false,
      reason: `Gym is currently closed. Opens today at ${formatTime12h(schedule.openTime)}.`,
    };
  }

  const reopenText = nextOpen
    ? ` Reopens ${nextOpen.dayLabel} at ${formatTime12h(nextOpen.openHhmm)}.`
    : '';
  return {
    allowed: false,
    reason: `Gym is closed for the day.${reopenText}`,
  };
}

/**
 * Determine whether an open AttendanceLog should be automatically checked out
 * because either 3 hours have elapsed OR the session's shift (or day) has ended.
 * Returns the exact checkout Date if expired, or null if still valid.
 */
export function resolveAutoCheckoutTime(
  checkInTime: Date,
  schedule: GymScheduleSnapshot,
  now: Date = new Date(),
): Date | null {
  const threeHoursAfter = new Date(checkInTime.getTime() + THREE_HOURS_MS);
  const checkInDateKey = toIstDateKey(checkInTime);
  const checkInMinutes = getIstMinutes(checkInTime);
  const endOfCheckInDay = new Date(`${checkInDateKey}T23:59:59.000+05:30`);

  let shiftCloseAt: Date | null = null;

  if (schedule.isSplitShift) {
    const mClose = parseHhmmToMinutes(schedule.morningClose, 720);
    const eClose = parseHhmmToMinutes(schedule.eveningClose, 1320);

    if (checkInMinutes < mClose) {
      shiftCloseAt = makeIstDate(checkInDateKey, schedule.morningClose);
    } else if (checkInMinutes < eClose) {
      shiftCloseAt = makeIstDate(checkInDateKey, schedule.eveningClose);
    } else {
      shiftCloseAt = endOfCheckInDay;
    }
  } else {
    const cClose = parseHhmmToMinutes(schedule.closeTime, 1320);
    if (checkInMinutes < cClose) {
      shiftCloseAt = makeIstDate(checkInDateKey, schedule.closeTime);
    } else {
      shiftCloseAt = endOfCheckInDay;
    }
  }

  // Pick earliest closing boundary >= checkInTime (3h cap, shift close, or end of check-in day)
  const candidates = [threeHoursAfter, endOfCheckInDay];
  if (shiftCloseAt && shiftCloseAt.getTime() >= checkInTime.getTime()) {
    candidates.push(shiftCloseAt);
  }

  const checkoutTargetMs = Math.min(...candidates.map((dt) => dt.getTime()));
  if (now.getTime() >= checkoutTargetMs) {
    return new Date(Math.max(checkInTime.getTime(), checkoutTargetMs));
  }

  return null;
}
