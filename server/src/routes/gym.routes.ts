import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma.js';
import {
  invalidateGymSchedule,
  normalizeClosedDays,
  setCachedGymSchedule,
  VALID_WEEKDAY_CODES,
} from '../lib/gymTimingsCache.js';
import { sanitizeImageUrl } from '../lib/utils.js';
import { authenticate, requireOwner } from '../middleware/auth.js';

const router = Router();

const TIME_24H_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const UPI_ID_REGEX = /^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z0-9.\-_]{2,}$/;

function toMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  return Number(hStr) * 60 + Number(mStr);
}

/** PATCH /api/gym/workspace */
router.patch(
  '/workspace',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, address, maxCapacity } = req.body as {
        name?: string;
        address?: string;
        maxCapacity?: number;
      };

      const cleanName = name?.trim();
      const cleanAddress = address?.trim();
      if (!cleanName || !cleanAddress) {
        res.status(400).json({ error: 'Gym name and address are required.' });
        return;
      }

      const parsedCapacity =
        typeof maxCapacity === 'number' && Number.isFinite(maxCapacity)
          ? Math.floor(maxCapacity)
          : NaN;
      if (!Number.isFinite(parsedCapacity) || parsedCapacity < 1 || parsedCapacity > 10000) {
        res.status(400).json({ error: 'Max capacity must be between 1 and 10,000.' });
        return;
      }

      const gym = await prisma.gym.update({
        where: { id: req.user!.gymId },
        data: {
          name: cleanName.slice(0, 120),
          address: cleanAddress.slice(0, 300),
          maxCapacity: parsedCapacity,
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
      console.error('update gym workspace error:', error);
      res.status(500).json({ error: 'Failed to update gym workspace details.' });
    }
  },
);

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

/** GET /api/gym/payment-settings */
router.get(
  '/payment-settings',
  authenticate,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const gym = await prisma.gym.findUnique({
        where: { id: req.user!.gymId },
        select: {
          id: true,
          name: true,
          upiId: true,
          upiPayeeName: true,
          paymentInstructions: true,
          paymentQrUrl: true,
        },
      });
      if (!gym) {
        res.status(404).json({ error: 'Gym not found.' });
        return;
      }
      res.json({ paymentSettings: gym });
    } catch (error) {
      console.error('get gym payment settings error:', error);
      res.status(500).json({ error: 'Failed to fetch payment settings.' });
    }
  },
);

/** PATCH /api/gym/payment-settings */
router.patch(
  '/payment-settings',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { upiId, upiPayeeName, paymentInstructions, paymentQrUrl } = req.body as {
        upiId?: string | null;
        upiPayeeName?: string | null;
        paymentInstructions?: string | null;
        paymentQrUrl?: string | null;
      };

      const cleanUpiId = upiId?.trim() || null;
      if (cleanUpiId && !UPI_ID_REGEX.test(cleanUpiId)) {
        res.status(400).json({ error: 'Enter a valid UPI ID (for example, gymname@okaxis).' });
        return;
      }

      const cleanPayeeName = upiPayeeName?.trim().slice(0, 100) || null;
      const cleanInstructions = paymentInstructions?.trim().slice(0, 500) || null;

      const qrCheck = paymentQrUrl !== undefined ? sanitizeImageUrl(paymentQrUrl) : null;
      if (qrCheck && !qrCheck.valid) {
        res.status(400).json({ error: 'Invalid payment QR image format.' });
        return;
      }

      const gym = await prisma.gym.update({
        where: { id: req.user!.gymId },
        data: {
          upiId: cleanUpiId,
          upiPayeeName: cleanPayeeName,
          paymentInstructions: cleanInstructions,
          ...(qrCheck ? { paymentQrUrl: qrCheck.value } : {}),
        },
      });

      res.json({ gym });
    } catch (error) {
      console.error('update gym payment settings error:', error);
      res.status(500).json({ error: 'Failed to update payment settings.' });
    }
  },
);

export default router;
