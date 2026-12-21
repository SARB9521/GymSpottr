import { Router, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { generateCode, normalizeIndianPhone, sanitizeUser, signAuthToken } from '../lib/utils.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

const DEFAULT_PLANS = [
  { name: 'Monthly', billingCycle: 'MONTHLY', durationDays: 30, price: 1200, maxFreezeDays: 5 },
  {
    name: 'Quarterly',
    billingCycle: 'QUARTERLY',
    durationDays: 90,
    price: 3000,
    maxFreezeDays: 12,
  },
  { name: 'Yearly', billingCycle: 'YEARLY', durationDays: 365, price: 10000, maxFreezeDays: 30 },
];

async function generateUniqueGymQr(): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const candidate = generateCode('GYM', 6);
    const existing = await prisma.gym.findUnique({ where: { masterQrCode: candidate } });
    if (!existing) return candidate;
  }
  return `GYM-${Date.now().toString(36).toUpperCase()}`;
}

/** POST /api/auth/register-owner */
router.post('/register-owner', async (req: Request, res: Response): Promise<void> => {
  try {
    const { fullName, email, phone, password, gymName, address, maxCapacity } = req.body as {
      fullName?: string;
      email?: string;
      phone?: string;
      password?: string;
      gymName?: string;
      address?: string;
      maxCapacity?: number;
    };

    if (!fullName || !email || !phone || !password || !gymName || !address) {
      res.status(400).json({
        error: 'fullName, email, phone, password, gymName, and address are required.',
      });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone) {
      res.status(400).json({
        error: 'Enter a valid 10-digit Indian mobile number starting with 6-9.',
      });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existingUser) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const parsedCapacity =
      typeof maxCapacity === 'number' && Number.isFinite(maxCapacity) && maxCapacity > 0
        ? Math.floor(maxCapacity)
        : 60;

    const passwordHash = await bcrypt.hash(password, 10);
    const masterQrCode = await generateUniqueGymQr();

    const { gym, user } = await prisma.$transaction(async (tx) => {
      const createdGym = await tx.gym.create({
        data: {
          name: gymName.trim(),
          address: address.trim(),
          masterQrCode,
          maxCapacity: parsedCapacity,
        },
      });

      const createdUser = await tx.user.create({
        data: {
          gymId: createdGym.id,
          fullName: fullName.trim(),
          email: normalizedEmail,
          phone: normalizedPhone,
          passwordHash,
          role: 'OWNER',
        },
      });

      await tx.membershipPlan.createMany({
        data: DEFAULT_PLANS.map((plan) => ({
          gymId: createdGym.id,
          name: plan.name,
          billingCycle: plan.billingCycle,
          durationDays: plan.durationDays,
          price: plan.price,
          maxFreezeDays: plan.maxFreezeDays,
          isActive: true,
        })),
      });

      return { gym: createdGym, user: createdUser };
    });

    const token = signAuthToken({ userId: user.id, gymId: gym.id, role: user.role });
    res.status(201).json({ token, user: sanitizeUser(user), gym });
  } catch (error) {
    console.error('register-owner error:', error);
    res.status(500).json({ error: 'Failed to register owner.' });
  }
});

/** POST /api/auth/register-member */
router.post('/register-member', async (req: Request, res: Response): Promise<void> => {
  try {
    const { fullName, email, phone, password, masterQrCode } = req.body as {
      fullName?: string;
      email?: string;
      phone?: string;
      password?: string;
      masterQrCode?: string;
    };

    if (!fullName || !email || !phone || !password || !masterQrCode) {
      res.status(400).json({
        error: 'fullName, email, phone, password, and masterQrCode are required.',
      });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone) {
      res.status(400).json({
        error: 'Enter a valid 10-digit Indian mobile number starting with 6-9.',
      });
      return;
    }

    const gym = await prisma.gym.findUnique({
      where: { masterQrCode: masterQrCode.trim().toUpperCase() },
    });
    if (!gym) {
      res.status(404).json({ error: 'Invalid gym master QR code.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existingUser) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        gymId: gym.id,
        fullName: fullName.trim(),
        email: normalizedEmail,
        phone: normalizedPhone,
        passwordHash,
        role: 'MEMBER',
      },
    });

    const token = signAuthToken({ userId: user.id, gymId: gym.id, role: user.role });
    res.status(201).json({ token, user: sanitizeUser(user), gym });
  } catch (error) {
    console.error('register-member error:', error);
    res.status(500).json({ error: 'Failed to register member.' });
  }
});

/** POST /api/auth/login */
router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };

    if (!email || !password) {
      res.status(400).json({ error: 'email and password are required.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const userRecord = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { gym: true },
    });

    if (!userRecord) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const isValid = await bcrypt.compare(password, userRecord.passwordHash);
    if (!isValid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const { gym, ...user } = userRecord;
    const token = signAuthToken({ userId: user.id, gymId: gym.id, role: user.role });
    res.json({ token, user: sanitizeUser(user), gym });
  } catch (error) {
    console.error('login error:', error);
    res.status(500).json({ error: 'Failed to login.' });
  }
});

/** GET /api/auth/me */
router.get('/me', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = req.user!;
    const [userRecord, activeSubscription] = await Promise.all([
      prisma.user.findUnique({
        where: { id: authUser.userId },
        select: {
          id: true,
          gymId: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          createdAt: true,
          gym: true,
        },
      }),
      prisma.subscription.findFirst({
        where: {
          userId: authUser.userId,
          gymId: authUser.gymId,
          status: 'ACTIVE',
          endDate: { gte: new Date() },
        },
        include: {
          plan: {
            select: {
              id: true,
              gymId: true,
              name: true,
              billingCycle: true,
              durationDays: true,
              price: true,
              maxFreezeDays: true,
              isActive: true,
            },
          },
        },
        orderBy: { endDate: 'desc' },
      }),
    ]);

    if (!userRecord) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const { gym, ...user } = userRecord;
    res.json({
      user,
      gym,
      activeSubscription,
    });
  } catch (error) {
    console.error('me error:', error);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

/** PATCH /api/auth/profile — Update logged-in user's fullName and phone number */
router.patch('/profile', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = req.user!;
    const { fullName, phone } = req.body as {
      fullName?: string;
      phone?: string;
    };

    const cleanName = fullName?.trim();
    if (!cleanName) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }

    if (!phone || !phone.trim()) {
      res.status(400).json({ error: 'Phone number is required.' });
      return;
    }

    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone) {
      res.status(400).json({
        error: 'Enter a valid 10-digit Indian mobile number starting with 6-9.',
      });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: authUser.userId },
      data: {
        fullName: cleanName.slice(0, 100),
        phone: normalizedPhone,
      },
    });

    res.json({ user: sanitizeUser(updated) });
  } catch (error) {
    console.error('update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

/** PATCH /api/auth/password — Change password after verifying currentPassword */
router.patch('/password', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = req.user!;
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };

    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: 'currentPassword and newPassword are required.' });
      return;
    }

    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }

    const userRecord = await prisma.user.findUnique({
      where: { id: authUser.userId },
      select: { id: true, passwordHash: true },
    });

    if (!userRecord) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const isMatch = await bcrypt.compare(currentPassword, userRecord.passwordHash);
    if (!isMatch) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: userRecord.id },
      data: { passwordHash: nextHash },
    });

    res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (error) {
    console.error('change password error:', error);
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

export default router;
