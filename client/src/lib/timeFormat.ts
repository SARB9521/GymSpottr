const IST_TIMEZONE = 'Asia/Kolkata';

const IST_DATE_KEY_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: IST_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Return YYYY-MM-DD in Asia/Kolkata IST for a Date or ISO timestamp. */
export function getIstDateKey(isoOrDate: string | Date = new Date()): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '';
  return IST_DATE_KEY_FORMATTER.format(date);
}

export type Meridiem = 'AM' | 'PM';

export interface ParsedTime12h {
  hour12: number;
  minute: number;
  period: Meridiem;
}

/**
 * Normalize locale output like "11:50 pm" -> "11:50 PM".
 */
function uppercaseMeridiem(text: string): string {
  return text.replace(/\b(am|pm)\b/gi, (match) => match.toUpperCase());
}

/**
 * Parse a 24-hour "HH:MM" string into 12-hour components.
 */
export function parseHhmmTo12h(hhmm: string): ParsedTime12h {
  const parts = hhmm.split(':');
  const rawHour = Number(parts[0]);
  const rawMinute = Number(parts[1]);

  const h24 = Number.isFinite(rawHour) ? Math.min(23, Math.max(0, Math.floor(rawHour))) : 6;
  const minute = Number.isFinite(rawMinute)
    ? Math.min(59, Math.max(0, Math.floor(rawMinute)))
    : 0;

  const period: Meridiem = h24 >= 12 ? 'PM' : 'AM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;

  return { hour12, minute, period };
}

/**
 * Convert 12-hour components (hour 1-12, minute 0-59, AM/PM) into a 24-hour "HH:MM" string.
 */
export function to24hHhmm(hour12: number, minute: number, period: Meridiem): string {
  const clampedHour12 = Math.min(12, Math.max(1, Math.floor(hour12)));
  const clampedMinute = Math.min(59, Math.max(0, Math.floor(minute)));

  let h24 = clampedHour12 % 12;
  if (period === 'PM') {
    h24 += 12;
  }

  return `${String(h24).padStart(2, '0')}:${String(clampedMinute).padStart(2, '0')}`;
}

/**
 * Format a 24-hour "HH:MM" string as 12-hour "h:mm AM/PM".
 */
export function formatTime12h(hhmm: string): string {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return hhmm;
  const h24 = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h24) || !Number.isFinite(m) || h24 < 0 || h24 > 23 || m < 0 || m > 59) {
    return hhmm;
  }
  const { hour12, minute, period } = parseHhmmTo12h(hhmm);
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`;
}

/**
 * Format a Date or ISO timestamp in Asia/Kolkata IST using 12-hour "h:mm AM/PM".
 */
export function formatIstTime12h(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '';
  return uppercaseMeridiem(
    date.toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: IST_TIMEZONE,
    }),
  );
}

/**
 * Format a Date or ISO timestamp in Asia/Kolkata IST with short date + 12-hour time.
 */
export function formatIstDateTime12h(
  isoOrDate: string | Date,
  options?: { includeYear?: boolean },
): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '';
  return uppercaseMeridiem(
    date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      ...(options?.includeYear ? { year: 'numeric' as const } : {}),
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: IST_TIMEZONE,
    }),
  );
}
