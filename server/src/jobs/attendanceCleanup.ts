import cron from 'node-cron';
import { prisma } from '../lib/prisma.js';

export const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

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

/**
 * Auto-checks out open AttendanceLog sessions whose checkInTime is older than 3 hours.
 */
export async function autoCheckoutStaleSessions(): Promise<number> {
  const nowMs = Date.now();
  const cutoff = new Date(nowMs - THREE_HOURS_MS);

  const staleLogs = await prisma.attendanceLog.findMany({
    where: {
      checkOutTime: null,
      checkInTime: { lt: cutoff },
    },
    select: {
      id: true,
      checkInTime: true,
    },
  });

  if (staleLogs.length === 0) return 0;

  await prisma.$transaction(
    staleLogs.map((log) => {
      const checkOutTime = new Date(log.checkInTime.getTime() + THREE_HOURS_MS);
      const durationMinutes = Math.max(
        0,
        Math.round((checkOutTime.getTime() - log.checkInTime.getTime()) / 60000),
      );

      return prisma.attendanceLog.update({
        where: { id: log.id },
        data: { checkOutTime, durationMinutes },
      });
    }),
  );

  console.log(`[Cron] Auto-checked out ${staleLogs.length} stale attendance session(s) (>3h).`);
  return staleLogs.length;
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
 * Initializes the 10-minute auto-checkout job and 23:59 IST daily occupancy reset job.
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
