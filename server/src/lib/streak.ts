const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Format a Date as YYYY-MM-DD in Asia/Kolkata (IST). */
export function toIstDateKey(date: Date): string {
  return IST_DATE_FORMATTER.format(date);
}

/** Shift a YYYY-MM-DD key by deltaDays cleanly in UTC. */
export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/** Monday = 0 .. Sunday = 6 for a YYYY-MM-DD key. */
export function getMondayWeekdayIndex(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const jsDay = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  return (jsDay + 6) % 7;
}

/** Returns true if a YYYY-MM-DD key falls on Sunday (protected rest day). */
export function isSundayKey(dateKey: string): boolean {
  return getMondayWeekdayIndex(dateKey) === 6;
}

/**
 * Compute 6-day Mon–Sat training streaks (with Sunday protected as Rest Day)
 * from raw AttendanceLog checkInTime timestamps.
 */
export function computeStreaksFromDates(dates: Date[]): {
  currentStreak: number;
  longestStreak: number;
  checkedInToday: boolean;
  uniqueDateSet: Set<string>;
  sortedDatesAsc: string[];
  todayKey: string;
} {
  const uniqueDateSet = new Set<string>();
  for (const entry of dates) {
    uniqueDateSet.add(toIstDateKey(entry));
  }

  const todayKey = toIstDateKey(new Date());
  const checkedInToday = uniqueDateSet.has(todayKey);

  let cursor = todayKey;
  if (!uniqueDateSet.has(cursor)) {
    cursor = shiftDateKey(cursor, -1);
    if (isSundayKey(cursor) && !uniqueDateSet.has(cursor)) {
      cursor = shiftDateKey(cursor, -1);
    }
  }

  let currentStreak = 0;
  while (cursor) {
    if (uniqueDateSet.has(cursor)) {
      currentStreak += 1;
      cursor = shiftDateKey(cursor, -1);
    } else if (isSundayKey(cursor)) {
      cursor = shiftDateKey(cursor, -1);
    } else {
      break;
    }
  }

  const sortedDatesAsc = Array.from(uniqueDateSet).sort();
  let longestStreak = 0;
  let run = 0;
  let prevDate: string | null = null;

  for (const dtKey of sortedDatesAsc) {
    const consecutive =
      prevDate !== null &&
      (shiftDateKey(prevDate, 1) === dtKey ||
        (isSundayKey(shiftDateKey(prevDate, 1)) && shiftDateKey(prevDate, 2) === dtKey));
    run = consecutive ? run + 1 : 1;
    if (run > longestStreak) longestStreak = run;
    prevDate = dtKey;
  }

  return {
    currentStreak,
    longestStreak,
    checkedInToday,
    uniqueDateSet,
    sortedDatesAsc,
    todayKey,
  };
}
