import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma.js';
import {
  setCachedGymSchedule,
  type GymScheduleSnapshot,
  type WeekdayCode,
} from '../lib/gymTimingsCache.js';
import { authenticate } from '../middleware/auth.js';
import {
  autoCheckoutStaleSessions,
  getStartOfTodayIst,
  THREE_HOURS_MS,
} from '../jobs/attendanceCleanup.js';
import {
  buildScheduleSnapshot,
  evaluateCheckInAvailability,
  getIstWeekdayCode,
  HOUR_MS,
  IST_OFFSET_MS,
  parseHhmmToMinutes,
} from '../lib/gymSchedule.js';
import {
  computeStreaksFromDates,
  getMondayWeekdayIndex,
  isSundayKey,
  shiftDateKey,
  toIstDateKey,
} from '../lib/streak.js';

const router = Router();

function getCrowdStatus(occupancyPercent: number): 'QUIET' | 'MODERATE' | 'BUSY' | 'FULL' {
  if (occupancyPercent >= 100) return 'FULL';
  if (occupancyPercent >= 75) return 'BUSY';
  if (occupancyPercent >= 40) return 'MODERATE';
  return 'QUIET';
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
        select: {
          id: true,
          masterQrCode: true,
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

    const schedule = buildScheduleSnapshot(gym);
    setCachedGymSchedule(gym.id, schedule);

    // Close any expired (>3h) or finished-shift open sessions for this gym before toggling
    await autoCheckoutStaleSessions(gym.id);

    const startOfToday = getStartOfTodayIst();
    const threeHoursAgo = new Date(Date.now() - THREE_HOURS_MS);
    const activeCutoff = new Date(Math.max(startOfToday.getTime(), threeHoursAgo.getTime()));

    const txResult = await prisma.$transaction(async (tx) => {
      const now = new Date();
      const recentCooldownCutoff = new Date(now.getTime() - 3_000);

      const recentScan = await tx.attendanceLog.findFirst({
        where: {
          userId: authUser.userId,
          gymId: gym.id,
          OR: [
            { checkInTime: { gte: recentCooldownCutoff } },
            { checkOutTime: { gte: recentCooldownCutoff } },
          ],
        },
        select: { id: true },
      });

      if (recentScan) {
        return { kind: 'CONFLICT' as const };
      }

      const openLog = await tx.attendanceLog.findFirst({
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
        const durationMinutes = Math.max(
          0,
          Math.round((now.getTime() - openLog.checkInTime.getTime()) / 60000),
        );
        log = await tx.attendanceLog.update({
          where: { id: openLog.id },
          data: { checkOutTime: now, durationMinutes },
        });
        action = 'CHECK_OUT';
      } else {
        const availability = evaluateCheckInAvailability(schedule, now);
        if (!availability.allowed) {
          return { kind: 'BLOCKED' as const, reason: availability.reason };
        }

        log = await tx.attendanceLog.create({
          data: {
            userId: authUser.userId,
            gymId: gym.id,
          },
        });
        action = 'CHECK_IN';
      }

      const liveCount = await tx.attendanceLog.count({
        where: {
          gymId: gym.id,
          checkOutTime: null,
          checkInTime: { gte: activeCutoff },
        },
      });

      return { kind: 'OK' as const, action, log, liveCount };
    });

    if (txResult.kind === 'CONFLICT') {
      res.status(409).json({
        error: 'Scan already processed. Please wait a moment before scanning again.',
      });
      return;
    }

    if (txResult.kind === 'BLOCKED') {
      res.status(403).json({ error: txResult.reason });
      return;
    }

    res.json({ action: txResult.action, log: txResult.log, liveCount: txResult.liveCount });
  } catch (error) {
    console.error('attendance scan error:', error);
    res.status(500).json({ error: 'Failed to process attendance scan.' });
  }
});

/** GET /api/attendance/live */
router.get('/live', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = req.user!;
    // Ensure finished-shift and >3h open sessions are closed immediately so live floor count stays accurate
    await autoCheckoutStaleSessions(authUser.gymId);

    const startOfToday = getStartOfTodayIst();
    const activeCutoff = new Date(
      Math.max(startOfToday.getTime(), Date.now() - THREE_HOURS_MS),
    );

    const [gym, activeCount, recentLogs] = await Promise.all([
      prisma.gym.findUnique({
        where: { id: authUser.gymId },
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
      }),
      prisma.attendanceLog.count({
        where: {
          gymId: authUser.gymId,
          checkOutTime: null,
          checkInTime: { gte: activeCutoff },
        },
      }),
      prisma.attendanceLog.findMany({
        where: {
          gymId: authUser.gymId,
          ...(authUser.role === 'OWNER' ? {} : { userId: authUser.userId }),
        },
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

    const schedule = buildScheduleSnapshot(gym);
    setCachedGymSchedule(gym.id, schedule);
    const checkInAvailability = evaluateCheckInAvailability(schedule, new Date());

    const occupancyPercent =
      gym.maxCapacity > 0 ? Math.round((activeCount / gym.maxCapacity) * 100) : 0;
    const status = getCrowdStatus(occupancyPercent);

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      activeCount,
      maxCapacity: gym.maxCapacity,
      occupancyPercent,
      status,
      availability: checkInAvailability.allowed
        ? { isOpen: true, notice: null }
        : { isOpen: false, notice: checkInAvailability.reason },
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

    const {
      currentStreak,
      longestStreak,
      checkedInToday,
      uniqueDateSet,
      sortedDatesAsc,
      todayKey,
    } = computeStreaksFromDates(logs.map((entry) => entry.checkInTime));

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

    const [gymRow, logs] = await Promise.all([
      prisma.gym.findUnique({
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

    if (!gymRow) {
      res.status(404).json({ error: 'Gym not found.' });
      return;
    }

    const schedule = buildScheduleSnapshot(gymRow);
    setCachedGymSchedule(authUser.gymId, schedule);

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

    res.setHeader('Cache-Control', 'no-store');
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
