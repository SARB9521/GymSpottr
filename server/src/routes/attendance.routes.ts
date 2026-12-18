import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma.js';
import {
  getCachedGymSchedule,
  normalizeClosedDays,
  setCachedGymSchedule,
  type GymScheduleSnapshot,
  type WeekdayCode,
} from '../lib/gymTimingsCache.js';
import { authenticate } from '../middleware/auth.js';
import { getStartOfTodayIst, THREE_HOURS_MS } from '../jobs/attendanceCleanup.js';

const router = Router();

function getCrowdStatus(occupancyPercent: number): 'QUIET' | 'MODERATE' | 'BUSY' | 'FULL' {
  if (occupancyPercent >= 100) return 'FULL';
  if (occupancyPercent >= 75) return 'BUSY';
  if (occupancyPercent >= 40) return 'MODERATE';
  return 'QUIET';
}

const IST_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function toIstDateKey(date: Date): string {
  return IST_FORMATTER.format(date);
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getMondayWeekdayIndex(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const jsDay = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay(); // 0=Sun..6=Sat
  return (jsDay + 6) % 7; // 0=Mon..6=Sun
}

function extractQrCode(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (trimmed.includes('code=')) {
    try {
      const parsed = new URL(trimmed);
      const code = parsed.searchParams.get('code');
      if (code) return code.trim();
    } catch {
      const match = /[?&]code=([^&]+)/i.exec(trimmed);
      if (match?.[1]) return decodeURIComponent(match[1]).trim();
    }
  }
  return trimmed;
}

/** POST /api/attendance/scan */
router.post('/scan', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = req.user!;
    const { qrCode } = req.body as { qrCode?: string };

    if (!qrCode || !qrCode.trim()) {
      res.status(400).json({ error: 'qrCode is required.' });
      return;
    }

    const normalizedQr = extractQrCode(qrCode).toUpperCase();

    const [gym, activeSub] = await Promise.all([
      prisma.gym.findUnique({
        where: { id: authUser.gymId },
        select: { id: true, masterQrCode: true },
      }),
      authUser.role !== 'OWNER'
        ? prisma.subscription.findFirst({
            where: {
              userId: authUser.userId,
              gymId: authUser.gymId,
              status: 'ACTIVE',
              endDate: { gte: new Date() },
            },
            select: { id: true },
          })
        : Promise.resolve({ id: 'owner' }),
    ]);

    if (!gym) {
      res.status(404).json({ error: 'Gym not found.' });
      return;
    }

    if (normalizedQr !== gym.masterQrCode) {
      res.status(400).json({ error: 'Invalid gym QR code.' });
      return;
    }

    if (authUser.role !== 'OWNER' && !activeSub) {
      res.status(403).json({ error: 'An active membership subscription is required to check in.' });
      return;
    }

    const startOfToday = getStartOfTodayIst();
    const threeHoursAgo = new Date(Date.now() - THREE_HOURS_MS);
    const activeCutoff = new Date(Math.max(startOfToday.getTime(), threeHoursAgo.getTime()));

    // Auto-close any forgotten open session for this member older than 3 hours before toggling scan
    const staleMemberLogs = await prisma.attendanceLog.findMany({
      where: {
        userId: authUser.userId,
        gymId: gym.id,
        checkOutTime: null,
        checkInTime: { lt: threeHoursAgo },
      },
      select: { id: true, checkInTime: true },
    });

    if (staleMemberLogs.length > 0) {
      await prisma.$transaction(
        staleMemberLogs.map((stale) => {
          const checkOutTime = new Date(stale.checkInTime.getTime() + THREE_HOURS_MS);
          return prisma.attendanceLog.update({
            where: { id: stale.id },
            data: { checkOutTime, durationMinutes: 180 },
          });
        }),
      );
    }

    const openLog = await prisma.attendanceLog.findFirst({
      where: {
        userId: authUser.userId,
        gymId: gym.id,
        checkOutTime: null,
        checkInTime: { gte: activeCutoff },
      },
      orderBy: { checkInTime: 'desc' },
    });

    let action: 'CHECK_IN' | 'CHECK_OUT';
    let log;

    if (openLog) {
      const now = new Date();
      const durationMinutes = Math.max(
        0,
        Math.round((now.getTime() - openLog.checkInTime.getTime()) / 60000),
      );
      log = await prisma.attendanceLog.update({
        where: { id: openLog.id },
        data: { checkOutTime: now, durationMinutes },
      });
      action = 'CHECK_OUT';
    } else {
      log = await prisma.attendanceLog.create({
        data: {
          userId: authUser.userId,
          gymId: gym.id,
        },
      });
      action = 'CHECK_IN';
    }

    const liveCount = await prisma.attendanceLog.count({
      where: {
        gymId: gym.id,
        checkOutTime: null,
        checkInTime: { gte: activeCutoff },
      },
    });

    res.json({ action, log, liveCount });
  } catch (error) {
    console.error('attendance scan error:', error);
    res.status(500).json({ error: 'Failed to process attendance scan.' });
  }
});

/** GET /api/attendance/live */
router.get('/live', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = req.user!;
    const startOfToday = getStartOfTodayIst();
    const activeCutoff = new Date(
      Math.max(startOfToday.getTime(), Date.now() - THREE_HOURS_MS),
    );

    const [gym, activeCount, recentLogs] = await Promise.all([
      prisma.gym.findUnique({
        where: { id: authUser.gymId },
        select: { id: true, maxCapacity: true },
      }),
      prisma.attendanceLog.count({
        where: {
          gymId: authUser.gymId,
          checkOutTime: null,
          checkInTime: { gte: activeCutoff },
        },
      }),
      prisma.attendanceLog.findMany({
        where: { gymId: authUser.gymId },
        select: {
          id: true,
          userId: true,
          gymId: true,
          checkInTime: true,
          checkOutTime: true,
          durationMinutes: true,
          user: {
            select: { id: true, fullName: true, role: true },
          },
        },
        orderBy: { checkInTime: 'desc' },
        take: 15,
      }),
    ]);

    if (!gym) {
      res.status(404).json({ error: 'Gym not found.' });
      return;
    }

    const occupancyPercent =
      gym.maxCapacity > 0 ? Math.round((activeCount / gym.maxCapacity) * 100) : 0;
    const status = getCrowdStatus(occupancyPercent);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      activeCount,
      maxCapacity: gym.maxCapacity,
      occupancyPercent,
      status,
      recentLogs,
    });
  } catch (error) {
    console.error('attendance live error:', error);
    res.status(500).json({ error: 'Failed to fetch live attendance.' });
  }
});

/** GET /api/attendance/streak */
router.get('/streak', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = req.user!;
    const logs = await prisma.attendanceLog.findMany({
      where: {
        userId: authUser.userId,
        gymId: authUser.gymId,
      },
      select: { checkInTime: true },
      orderBy: { checkInTime: 'desc' },
    });

    const uniqueDateSet = new Set<string>();
    for (const entry of logs) {
      uniqueDateSet.add(toIstDateKey(entry.checkInTime));
    }

    const todayKey = toIstDateKey(new Date());
    const isSundayKey = (dateKey: string): boolean => getMondayWeekdayIndex(dateKey) === 6;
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
        // Sunday is a protected rest day and never breaks a Mon-Sat streak.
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
      if (consecutive) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > longestStreak) longestStreak = run;
      prevDate = dtKey;
    }

    const thirtyDaysAgoKey = shiftDateKey(todayKey, -29);
    const fortyFiveDaysAgoKey = shiftDateKey(todayKey, -44);

    const last30DaysDates = sortedDatesAsc.filter(
      (k) => k >= thirtyDaysAgoKey && k <= todayKey,
    );
    const checkedInDates = sortedDatesAsc.filter(
      (k) => k >= fortyFiveDaysAgoKey && k <= todayKey,
    );

    const mondayOffset = getMondayWeekdayIndex(todayKey);
    const mondayKey = shiftDateKey(todayKey, -mondayOffset);
    const weekLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
    const weekDays = weekLabels.map((label, idx) => {
      const date = shiftDateKey(mondayKey, idx);
      return {
        label,
        date,
        checkedIn: uniqueDateSet.has(date),
        isToday: date === todayKey,
        isRestDay: idx === 6,
      };
    });

    const milestones = [6, 12, 18, 24, 30, 60, 100];
    const nextMilestone = milestones.find((m) => m > currentStreak) ?? currentStreak + 6;
    const daysToMilestone = Math.max(1, nextMilestone - currentStreak);

    res.json({
      todayKey,
      checkedInToday,
      isSundayRestToday: isSundayKey(todayKey),
      currentStreak,
      longestStreak,
      totalCheckInsLast30Days: last30DaysDates.length,
      checkedInDates,
      weekDays,
      nextMilestone,
      daysToMilestone,
    });
  } catch (error) {
    console.error('attendance streak error:', error);
    res.status(500).json({ error: 'Failed to compute training streak.' });
  }
});

const IST_OFFSET_MS = 330 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

function parseHhmmToMinutes(hhmm: string, fallback: number): number {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return fallback;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return fallback;
  return h * 60 + m;
}

const WEEKDAY_CODES_BY_UTC_DAY: readonly WeekdayCode[] = [
  'SUN',
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
];

function getIstWeekdayCode(dateKey: string): WeekdayCode {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  return WEEKDAY_CODES_BY_UTC_DAY[utcDay] ?? 'MON';
}

function isHourOpenInSchedule(hour: number, timings: GymScheduleSnapshot): boolean {
  if (timings.closedDays.length >= 7) {
    return false;
  }

  const bucketStart = hour * 60;
  const bucketEnd = (hour + 1) * 60;

  if (timings.isSplitShift) {
    const mOpen = parseHhmmToMinutes(timings.morningOpen, 360);
    const mClose = parseHhmmToMinutes(timings.morningClose, 720);
    const eOpen = parseHhmmToMinutes(timings.eveningOpen, 960);
    const eClose = parseHhmmToMinutes(timings.eveningClose, 1320);
    const overlapsMorning = Math.max(bucketStart, mOpen) < Math.min(bucketEnd, mClose);
    const overlapsEvening = Math.max(bucketStart, eOpen) < Math.min(bucketEnd, eClose);
    return overlapsMorning || overlapsEvening;
  }

  const cOpen = parseHhmmToMinutes(timings.openTime, 360);
  const cClose = parseHhmmToMinutes(timings.closeTime, 1320);
  return Math.max(bucketStart, cOpen) < Math.min(bucketEnd, cClose);
}

type PeakHourStatus = 'CLOSED' | 'QUIET' | 'MODERATE' | 'BUSY' | 'PEAK';

function getPeakHourStatus(avgCount: number, maxCapacity: number): PeakHourStatus {
  if (avgCount <= 0 || maxCapacity <= 0) return 'QUIET';
  const ratio = avgCount / maxCapacity;
  if (ratio >= 0.75) return 'PEAK';
  if (ratio >= 0.5) return 'BUSY';
  if (ratio >= 0.25) return 'MODERATE';
  return 'QUIET';
}

/** GET /api/attendance/peak-hours */
router.get('/peak-hours', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = req.user!;
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const cachedSchedule = getCachedGymSchedule(authUser.gymId);

    const [gymRow, logs] = await Promise.all([
      cachedSchedule
        ? Promise.resolve(null)
        : prisma.gym.findUnique({
            where: { id: authUser.gymId },
            select: {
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
          }),
      prisma.attendanceLog.findMany({
        where: {
          gymId: authUser.gymId,
          checkInTime: { gte: thirtyDaysAgo },
        },
        select: {
          checkInTime: true,
          checkOutTime: true,
        },
      }),
    ]);

    let schedule: GymScheduleSnapshot | null = cachedSchedule;
    if (!schedule && gymRow) {
      schedule = {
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
      setCachedGymSchedule(authUser.gymId, schedule);
    }

    if (!schedule) {
      res.status(404).json({ error: 'Gym not found.' });
      return;
    }

    const closedDaySet = new Set<WeekdayCode>(schedule.closedDays);
    const todayIstKey = toIstDateKey(new Date());
    const todayWeekday = getIstWeekdayCode(todayIstKey);
    const isClosedToday = closedDaySet.has(todayWeekday);

    const hourlyTotals = new Array<number>(24).fill(0);
    const activeOpenIstDays = new Set<string>();
    const nowMs = Date.now();

    for (const log of logs) {
      const logDayKey = toIstDateKey(log.checkInTime);
      const logWeekday = getIstWeekdayCode(logDayKey);
      if (closedDaySet.has(logWeekday)) {
        continue;
      }

      const startMs = log.checkInTime.getTime();
      activeOpenIstDays.add(logDayKey);

      const defaultEndMs = Math.min(nowMs, startMs + 90 * 60 * 1000);
      const rawEndMs = log.checkOutTime ? log.checkOutTime.getTime() : defaultEndMs;
      const clampedEndMs = Math.max(startMs, Math.min(rawEndMs, startMs + 3 * HOUR_MS));

      const seenIstHourBuckets = new Set<string>();
      const startIstHourEpoch = Math.floor((startMs + IST_OFFSET_MS) / HOUR_MS);
      const endIstHourEpoch = Math.floor((clampedEndMs + IST_OFFSET_MS) / HOUR_MS);

      for (let hEpoch = startIstHourEpoch; hEpoch <= endIstHourEpoch; hEpoch++) {
        const istDt = new Date(hEpoch * HOUR_MS);
        const dayKey = istDt.toISOString().slice(0, 10);
        const hour = istDt.getUTCHours();
        const dedupeKey = `${dayKey}-${hour}`;
        if (!seenIstHourBuckets.has(dedupeKey)) {
          seenIstHourBuckets.add(dedupeKey);
          hourlyTotals[hour] = (hourlyTotals[hour] ?? 0) + 1;
        }
      }
    }

    const dayDivisor = Math.max(1, activeOpenIstDays.size);
    const hours = Array.from({ length: 24 }, (_, hour) => {
      const isOpen = isHourOpenInSchedule(hour, schedule);
      if (!isOpen) {
        return {
          hour,
          avgCount: 0,
          status: 'CLOSED' as PeakHourStatus,
          isOpen: false,
        };
      }

      const rawAvg = (hourlyTotals[hour] ?? 0) / dayDivisor;
      const avgCount = activeOpenIstDays.size === 0 ? 0 : Math.round(rawAvg * 10) / 10;
      const status = getPeakHourStatus(avgCount, schedule.maxCapacity);

      return {
        hour,
        avgCount,
        status,
        isOpen: true,
      };
    });

    res.setHeader('Cache-Control', 'private, max-age=30');
    res.json({
      maxCapacity: schedule.maxCapacity,
      sampleDays: activeOpenIstDays.size,
      isClosedToday,
      todayWeekday,
      timings: {
        isSplitShift: schedule.isSplitShift,
        openTime: schedule.openTime,
        closeTime: schedule.closeTime,
        morningOpen: schedule.morningOpen,
        morningClose: schedule.morningClose,
        eveningOpen: schedule.eveningOpen,
        eveningClose: schedule.eveningClose,
        closedDays: schedule.closedDays,
      },
      hours,
    });
  } catch (error) {
    console.error('attendance peak-hours error:', error);
    res.status(500).json({ error: 'Failed to compute peak-hour traffic.' });
  }
});

export default router;
