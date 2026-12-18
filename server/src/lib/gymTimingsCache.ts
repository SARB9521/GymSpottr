export type WeekdayCode = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

export const VALID_WEEKDAY_CODES: readonly WeekdayCode[] = [
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
  'SUN',
];

const WEEKDAY_SET = new Set<string>(VALID_WEEKDAY_CODES);

export interface GymScheduleSnapshot {
  maxCapacity: number;
  isSplitShift: boolean;
  openTime: string;
  closeTime: string;
  morningOpen: string;
  morningClose: string;
  eveningOpen: string;
  eveningClose: string;
  closedDays: WeekdayCode[];
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const scheduleCache = new Map<string, { value: GymScheduleSnapshot; expiresAt: number }>();

export function normalizeClosedDays(raw: unknown): WeekdayCode[] {
  if (!Array.isArray(raw)) return ['SUN'];
  const unique = new Set<WeekdayCode>();
  for (const item of raw) {
    if (typeof item === 'string') {
      const upper = item.trim().toUpperCase();
      if (WEEKDAY_SET.has(upper)) {
        unique.add(upper as WeekdayCode);
      }
    }
  }
  return VALID_WEEKDAY_CODES.filter((d) => unique.has(d));
}

export function getCachedGymSchedule(gymId: string): GymScheduleSnapshot | null {
  const entry = scheduleCache.get(gymId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    scheduleCache.delete(gymId);
    return null;
  }
  return entry.value;
}

export function setCachedGymSchedule(gymId: string, value: GymScheduleSnapshot): void {
  scheduleCache.set(gymId, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

export function invalidateGymSchedule(gymId: string): void {
  scheduleCache.delete(gymId);
}
