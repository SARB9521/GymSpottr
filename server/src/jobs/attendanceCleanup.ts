import cron from 'node-cron';
import { prisma } from '../lib/prisma.js';
import {
  buildScheduleSnapshot,
  resolveAutoCheckoutTime,
  THREE_HOURS_MS,
} from '../lib/gymSchedule.js';
import {
  setCachedGymSchedule,
  type GymScheduleSnapshot,
} from '../lib/gymTimingsCache.js';

export { THREE_HOURS_MS };

const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Returns the UTC Date representing 00:00:00.000 IST (Asia/Kolkata) for the given instant.
 */
export function getStartOfTodayIst(referenceDate: Date = new Date()): Date {
  const istDateKey = IST_DATE_FORMATTER.format(referenceDate);
  return new Date(`${istDateKey}T00:00:00.000+05:30`);
}

async function getSchedulesForGymIds(
  gymIds: string[],
): Promise<Map<string, GymScheduleSnapshot>> {
  const map = new Map<string, GymScheduleSnapshot>();
  if (gymIds.length === 0) return map;

  const uniqueGymIds = Array.from(new Set(gymIds));
  const gyms = await prisma.gym.findMany({
    where: { id: { in: uniqueGymIds } },
    select: {
      id: true,
      maxCapacity: true,
      isSplitShift: true,
      openTime: true,
      closeTime: true,
      morningOpen: true,
      morningClose: true,
      eveningOpen: true,
      eveningClose: true,
      closedDays: true,
    },
  });

  for (const gym of gyms) {
    const snapshot = buildScheduleSnapshot(gym);
    setCachedGymSchedule(gym.id, snapshot);
    map.set(gym.id, snapshot);
  }

  return map;
}

/**
 * Auto-checks out open AttendanceLog sessions that have exceeded 3 hours OR whose
 * gym shift (e.g., morning shift on a split-shift gym, or closing time) has ended.
 * Optionally scoped to a single gymId for on-demand consistency in live/scan routes.
 */
export async function autoCheckoutStaleSessions(gymId?: string): Promise<number> {
  const now = new Date();

  const openLogs = await prisma.attendanceLog.findMany({
    where: {
      ...(gymId ? { gymId } : {}),
      checkOutTime: null,
    },
    select: {
      id: true,
      gymId: true,
      checkInTime: true,
    },
  });

  if (openLogs.length === 0) return 0;

  const uniqueGymIds = Array.from(new Set(openLogs.map((l) => l.gymId)));
  const scheduleMap = await getSchedulesForGymIds(uniqueGymIds);

  const updates: Array<{ id: string; checkOutTime: Date; durationMinutes: number }> = [];

  for (const log of openLogs) {
    const schedule = scheduleMap.get(log.gymId);
    let checkOutTime: Date | null = null;

    if (schedule) {
      checkOutTime = resolveAutoCheckoutTime(log.checkInTime, schedule, now);
    } else if (now.getTime() - log.checkInTime.getTime() >= THREE_HOURS_MS) {
      checkOutTime = new Date(log.checkInTime.getTime() + THREE_HOURS_MS);
    }

    if (checkOutTime) {
      const durationMinutes = Math.max(
        0,
        Math.round((checkOutTime.getTime() - log.checkInTime.getTime()) / 60000),
      );
      updates.push({ id: log.id, checkOutTime, durationMinutes });
    }
  }

  if (updates.length === 0) return 0;

  await prisma.$transaction(
    updates.map((u) =>
      prisma.attendanceLog.update({
        where: { id: u.id },
        data: { checkOutTime: u.checkOutTime, durationMinutes: u.durationMinutes },
      }),
    ),
  );

  console.log(
    `[Cron] Auto-checked out ${updates.length} expired/finished-shift attendance session(s).`,
  );
  return updates.length;
}

/**
 * Force-closes all remaining open AttendanceLog sessions at end of day (23:59 IST)
 * so floor occupancy resets cleanly to 0 for the next morning.
 */
export async function resetEndOfDayAttendance(): Promise<number> {
  const now = new Date();

  const openLogs = await prisma.attendanceLog.findMany({
    where: {
      checkOutTime: null,
    },
    select: {
      id: true,
      checkInTime: true,
    },
  });

  if (openLogs.length === 0) {
    console.log('[Cron] End-of-day IST attendance reset: 0 open sessions remaining.');
    return 0;
  }

  await prisma.$transaction(
    openLogs.map((log) => {
      const durationMinutes = Math.max(
        0,
        Math.round((now.getTime() - log.checkInTime.getTime()) / 60000),
      );

      return prisma.attendanceLog.update({
        where: { id: log.id },
        data: { checkOutTime: now, durationMinutes },
      });
    }),
  );

  console.log(`[Cron] End-of-day IST reset closed ${openLogs.length} open attendance session(s).`);
  return openLogs.length;
}

/**
 * Initializes the 10-minute auto-checkout job (3h & shift-end) and 23:59 IST daily occupancy reset job.
 */
export function startAttendanceCleanupJobs(): void {
  cron.schedule(
    '*/10 * * * *',
    async () => {
      try {
        await autoCheckoutStaleSessions();
      } catch (error) {
        console.error('[Cron] Auto-checkout stale sessions failed:', error);
      }
    },
    { noOverlap: true },
  );

  cron.schedule(
    '59 23 * * *',
    async () => {
      try {
        await resetEndOfDayAttendance();
      } catch (error) {
        console.error('[Cron] End-of-day IST occupancy reset failed:', error);
      }
    },
    { timezone: 'Asia/Kolkata', noOverlap: true },
  );
}
