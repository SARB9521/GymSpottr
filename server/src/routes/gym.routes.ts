import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma.js';
import {
  invalidateGymSchedule,
  normalizeClosedDays,
  setCachedGymSchedule,
  VALID_WEEKDAY_CODES,
} from '../lib/gymTimingsCache.js';
import { authenticate, requireOwner } from '../middleware/auth.js';

const router = Router();

const TIME_24H_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function toMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  return Number(hStr) * 60 + Number(mStr);
}

/** PATCH /api/gym/timings */
router.patch(
  '/timings',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        isSplitShift,
        openTime,
        closeTime,
        morningOpen,
        morningClose,
        eveningOpen,
        eveningClose,
        closedDays,
      } = req.body as {
        isSplitShift?: boolean;
        openTime?: string;
        closeTime?: string;
        morningOpen?: string;
        morningClose?: string;
        eveningOpen?: string;
        eveningClose?: string;
        closedDays?: string[];
      };

      const split = typeof isSplitShift === 'boolean' ? isSplitShift : false;

      let cleanOpenTime = openTime?.trim() || '06:00';
      let cleanCloseTime = closeTime?.trim() || '22:00';
      let cleanMorningOpen = morningOpen?.trim() || '06:00';
      let cleanMorningClose = morningClose?.trim() || '12:00';
      let cleanEveningOpen = eveningOpen?.trim() || '16:00';
      let cleanEveningClose = eveningClose?.trim() || '22:00';

      if (split) {
        if (
          !TIME_24H_REGEX.test(cleanMorningOpen) ||
          !TIME_24H_REGEX.test(cleanMorningClose) ||
          !TIME_24H_REGEX.test(cleanEveningOpen) ||
          !TIME_24H_REGEX.test(cleanEveningClose)
        ) {
          res.status(400).json({
            error:
              'Valid morning and evening open/close times (HH:MM) are required for split shifts.',
          });
          return;
        }
        const mOpen = toMinutes(cleanMorningOpen);
        const mClose = toMinutes(cleanMorningClose);
        const eOpen = toMinutes(cleanEveningOpen);
        const eClose = toMinutes(cleanEveningClose);

        if (mOpen >= mClose) {
          res.status(400).json({ error: 'Morning opening time must be before morning closing time.' });
          return;
        }
        if (mClose > eOpen) {
          res.status(400).json({
            error: 'Evening opening time cannot be earlier than morning closing time.',
          });
          return;
        }
        if (eOpen >= eClose) {
          res.status(400).json({ error: 'Evening opening time must be before evening closing time.' });
          return;
        }
        cleanOpenTime = TIME_24H_REGEX.test(cleanOpenTime) ? cleanOpenTime : cleanMorningOpen;
        cleanCloseTime = TIME_24H_REGEX.test(cleanCloseTime) ? cleanCloseTime : cleanEveningClose;
      } else {
        if (!TIME_24H_REGEX.test(cleanOpenTime) || !TIME_24H_REGEX.test(cleanCloseTime)) {
          res.status(400).json({ error: 'Valid opening and closing times (HH:MM) are required.' });
          return;
        }
        if (toMinutes(cleanOpenTime) >= toMinutes(cleanCloseTime)) {
          res.status(400).json({ error: 'Opening time must be earlier than closing time.' });
          return;
        }
        if (!TIME_24H_REGEX.test(cleanMorningOpen)) cleanMorningOpen = cleanOpenTime;
        if (!TIME_24H_REGEX.test(cleanMorningClose)) cleanMorningClose = '12:00';
        if (!TIME_24H_REGEX.test(cleanEveningOpen)) cleanEveningOpen = '16:00';
        if (!TIME_24H_REGEX.test(cleanEveningClose)) cleanEveningClose = cleanCloseTime;
      }

      let cleanClosedDays = normalizeClosedDays(closedDays);
      if (closedDays !== undefined && !Array.isArray(closedDays)) {
        res.status(400).json({
          error: `closedDays must be an array of weekday codes (${VALID_WEEKDAY_CODES.join(', ')}).`,
        });
        return;
      }
      if (closedDays === undefined) {
        const existingGym = await prisma.gym.findUnique({
          where: { id: req.user!.gymId },
          select: { closedDays: true },
        });
        cleanClosedDays = normalizeClosedDays(existingGym?.closedDays);
      }

      const gym = await prisma.gym.update({
        where: { id: req.user!.gymId },
        data: {
          isSplitShift: split,
          openTime: cleanOpenTime,
          closeTime: cleanCloseTime,
          morningOpen: cleanMorningOpen,
          morningClose: cleanMorningClose,
          eveningOpen: cleanEveningOpen,
          eveningClose: cleanEveningClose,
          closedDays: cleanClosedDays,
        },
      });

      invalidateGymSchedule(gym.id);
      setCachedGymSchedule(gym.id, {
        maxCapacity: gym.maxCapacity,
        isSplitShift: gym.isSplitShift,
        openTime: gym.openTime,
        closeTime: gym.closeTime,
        morningOpen: gym.morningOpen,
        morningClose: gym.morningClose,
        eveningOpen: gym.eveningOpen,
        eveningClose: gym.eveningClose,
        closedDays: normalizeClosedDays(gym.closedDays),
      });

      res.json({ gym });
    } catch (error) {
      console.error('update gym timings error:', error);
      res.status(500).json({ error: 'Failed to update gym timings.' });
    }
  },
);

export default router;
