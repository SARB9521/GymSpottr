import { formatTime12h } from './timeFormat.ts';
import type { PeakHoursResponse, WeekdayCode } from '../types/index.ts';

const IST_OFFSET_MS = 330 * 60 * 1000;
const WEEKDAY_CODES: readonly WeekdayCode[] = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

function parseHhmm(hhmm: string, fallback: number): number {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return fallback;
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return fallback;
  }
  return hours * 60 + minutes;
}

export function getMemberFloorAvailability(
  timings?: PeakHoursResponse['timings'] | null,
  isClosedTodayFlag?: boolean,
): { isOpen: boolean; notice: string | null } {
  if (!timings) {
    return { isOpen: true, notice: null };
  }

  const istNow = new Date(Date.now() + IST_OFFSET_MS);
  const weekday = WEEKDAY_CODES[istNow.getUTCDay()] ?? 'MON';
  const closedSet = new Set(timings.closedDays ?? []);

  if (isClosedTodayFlag || closedSet.has(weekday)) {
    const opensAt = timings.isSplitShift ? timings.morningOpen : timings.openTime;
    return {
      isOpen: false,
      notice: `Gym is closed today (weekly off). Next open shift starts at ${formatTime12h(opensAt)}.`,
    };
  }

  const nowMinutes = istNow.getUTCHours() * 60 + istNow.getUTCMinutes();

  if (timings.isSplitShift) {
    const mOpen = parseHhmm(timings.morningOpen, 360);
    const mClose = parseHhmm(timings.morningClose, 720);
    const eOpen = parseHhmm(timings.eveningOpen, 960);
    const eClose = parseHhmm(timings.eveningClose, 1320);

    if ((nowMinutes >= mOpen && nowMinutes < mClose) || (nowMinutes >= eOpen && nowMinutes < eClose)) {
      return { isOpen: true, notice: null };
    }

    if (nowMinutes < mOpen) {
      return {
        isOpen: false,
        notice: `Gym is currently closed. Morning shift opens today at ${formatTime12h(timings.morningOpen)}.`,
      };
    }

    if (nowMinutes >= mClose && nowMinutes < eOpen) {
      return {
        isOpen: false,
        notice: `Gym is on break between shifts. Evening shift opens today at ${formatTime12h(timings.eveningOpen)}.`,
      };
    }

    return {
      isOpen: false,
      notice: `Gym is closed for the day. Morning shift opens at ${formatTime12h(timings.morningOpen)}.`,
    };
  }

  const cOpen = parseHhmm(timings.openTime, 360);
  const cClose = parseHhmm(timings.closeTime, 1320);

  if (nowMinutes >= cOpen && nowMinutes < cClose) {
    return { isOpen: true, notice: null };
  }

  if (nowMinutes < cOpen) {
    return {
      isOpen: false,
      notice: `Gym is currently closed. Opens today at ${formatTime12h(timings.openTime)}.`,
    };
  }

  return {
    isOpen: false,
    notice: `Gym is closed for the day. Opens at ${formatTime12h(timings.openTime)}.`,
  };
}
