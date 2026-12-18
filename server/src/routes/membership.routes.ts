import { Router, type Request, type Response } from 'express';
import type { PaymentMethod } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { generateRenewalReminder } from '../lib/aiService.js';
import { getRouteParam } from '../lib/utils.js';
import { authenticate, requireOwner } from '../middleware/auth.js';

const router = Router();
const MS_PER_DAY = 1000 * 60 * 60 * 24;
const VALID_PAYMENT_METHODS = new Set<PaymentMethod>(['UPI', 'CARD', 'CASH']);

type BillingCycle = 'MONTHLY' | 'QUARTERLY' | 'YEARLY';

const CYCLE_META: Record<
  BillingCycle,
  { durationDays: number; months: number; defaultName: string }
> = {
  MONTHLY: { durationDays: 30, months: 1, defaultName: 'Monthly' },
  QUARTERLY: { durationDays: 90, months: 3, defaultName: 'Quarterly' },
  YEARLY: { durationDays: 365, months: 12, defaultName: 'Yearly' },
};

function normalizeBillingCycle(raw?: string, fallbackDurationDays?: number): BillingCycle {
  const upper = raw?.trim().toUpperCase();
  if (upper === 'MONTHLY' || upper === 'QUARTERLY' || upper === 'YEARLY') {
    return upper;
  }
  if (upper === 'ANNUAL') {
    return 'YEARLY';
  }
  if (fallbackDurationDays === 90) return 'QUARTERLY';
  if (fallbackDurationDays && fallbackDurationDays >= 360) return 'YEARLY';
  return 'MONTHLY';
}

function addCalendarMonths(startDate: Date, months: number): Date {
  const result = new Date(startDate.getTime());
  const originalDay = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const lastDayOfTargetMonth = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0,
  ).getDate();
  result.setDate(Math.min(originalDay, lastDayOfTargetMonth));
  return result;
}

async function generateReceiptNumber(): Promise<string> {
  const base = `RCP-${Date.now()}`;
  const existing = await prisma.subscription.findUnique({ where: { receiptNumber: base } });
  if (!existing) return base;
  return `${base}-${Math.floor(100 + Math.random() * 900)}`;
}

/** GET /api/memberships/plans (active plans only) */
router.get('/plans', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const plans = await prisma.membershipPlan.findMany({
      where: { gymId: req.user!.gymId, isActive: true },
      orderBy: { durationDays: 'asc' },
    });
    res.json(plans);
  } catch (error) {
    console.error('list plans error:', error);
    res.status(500).json({ error: 'Failed to fetch membership plans.' });
  }
});

/** GET /api/memberships/owner/plans (all plans including hidden) */
router.get(
  '/owner/plans',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const plans = await prisma.membershipPlan.findMany({
        where: { gymId: req.user!.gymId },
        include: {
          _count: { select: { subscriptions: true } },
        },
        orderBy: { durationDays: 'asc' },
      });
      res.json(plans);
    } catch (error) {
      console.error('owner list plans error:', error);
      res.status(500).json({ error: 'Failed to fetch gym plans.' });
    }
  },
);

async function handleCreatePlan(req: Request, res: Response): Promise<void> {
  try {
    const {
      name,
      billingCycle,
      durationDays,
      price,
      freezeDaysAllowed,
      maxFreezeDays,
      isActive,
    } = req.body as {
      name?: string;
      billingCycle?: string;
      durationDays?: number;
      price?: number;
      freezeDaysAllowed?: number;
      maxFreezeDays?: number;
      isActive?: boolean;
    };

    const cycle = normalizeBillingCycle(billingCycle, durationDays);
    const meta = CYCLE_META[cycle];
    const resolvedName = name?.trim() || meta.defaultName;
    const freezeDays =
      typeof freezeDaysAllowed === 'number'
        ? freezeDaysAllowed
        : typeof maxFreezeDays === 'number'
          ? maxFreezeDays
          : 7;

    if (typeof price !== 'number' || price < 0 || freezeDays < 0) {
      res.status(400).json({
        error: 'Valid non-negative price and freezeDaysAllowed are required.',
      });
      return;
    }

    const plan = await prisma.membershipPlan.create({
      data: {
        gymId: req.user!.gymId,
        name: resolvedName,
        billingCycle: cycle,
        durationDays: meta.durationDays,
        price,
        maxFreezeDays: Math.floor(freezeDays),
        isActive: typeof isActive === 'boolean' ? isActive : true,
      },
      include: {
        _count: { select: { subscriptions: true } },
      },
    });

    res.status(201).json(plan);
  } catch (error) {
    console.error('create plan error:', error);
    res.status(500).json({ error: 'Failed to create membership plan.' });
  }
}

/** POST /api/memberships/owner/plans */
router.post('/owner/plans', authenticate, requireOwner, handleCreatePlan);

/** PATCH /api/memberships/owner/plans/:id */
router.patch(
  '/owner/plans/:id',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const planId = getRouteParam(req.params.id);
      const existing = await prisma.membershipPlan.findFirst({
        where: { id: planId, gymId: req.user!.gymId },
      });

      if (!existing) {
        res.status(404).json({ error: 'Membership plan not found.' });
        return;
      }

      const {
        name,
        billingCycle,
        durationDays,
        price,
        freezeDaysAllowed,
        maxFreezeDays,
        isActive,
      } = req.body as {
        name?: string;
        billingCycle?: string;
        durationDays?: number;
        price?: number;
        freezeDaysAllowed?: number;
        maxFreezeDays?: number;
        isActive?: boolean;
      };

      const nextCycle =
        billingCycle !== undefined || durationDays !== undefined
          ? normalizeBillingCycle(billingCycle, durationDays)
          : undefined;

      const nextFreeze =
        typeof freezeDaysAllowed === 'number'
          ? freezeDaysAllowed
          : typeof maxFreezeDays === 'number'
            ? maxFreezeDays
            : undefined;

      if (name !== undefined && !name.trim()) {
        res.status(400).json({ error: 'Plan name cannot be empty.' });
        return;
      }
      if (price !== undefined && (typeof price !== 'number' || price < 0)) {
        res.status(400).json({ error: 'price cannot be negative.' });
        return;
      }
      if (nextFreeze !== undefined && nextFreeze < 0) {
        res.status(400).json({ error: 'freezeDaysAllowed cannot be negative.' });
        return;
      }

      const updated = await prisma.membershipPlan.update({
        where: { id: existing.id },
        data: {
          ...(name !== undefined ? { name: name.trim() } : {}),
          ...(nextCycle !== undefined
            ? {
                billingCycle: nextCycle,
                durationDays: CYCLE_META[nextCycle].durationDays,
              }
            : {}),
          ...(price !== undefined ? { price } : {}),
          ...(nextFreeze !== undefined ? { maxFreezeDays: Math.floor(nextFreeze) } : {}),
          ...(typeof isActive === 'boolean' ? { isActive } : {}),
        },
        include: {
          _count: { select: { subscriptions: true } },
        },
      });

      res.json(updated);
    } catch (error) {
      console.error('update plan error:', error);
      res.status(500).json({ error: 'Failed to update membership plan.' });
    }
  },
);

/** DELETE /api/memberships/owner/plans/:id */
router.delete(
  '/owner/plans/:id',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const planId = getRouteParam(req.params.id);
      const existing = await prisma.membershipPlan.findFirst({
        where: { id: planId, gymId: req.user!.gymId },
      });

      if (!existing) {
        res.status(404).json({ error: 'Membership plan not found.' });
        return;
      }

      const subCount = await prisma.subscription.count({
        where: { planId: existing.id },
      });

      if (subCount > 0) {
        res.status(409).json({
          error:
            'Cannot delete a plan with existing member subscriptions. Mark it Hidden instead.',
        });
        return;
      }

      await prisma.membershipPlan.delete({ where: { id: existing.id } });
      res.json({ deleted: true, id: existing.id });
    } catch (error) {
      console.error('delete plan error:', error);
      res.status(500).json({ error: 'Failed to delete membership plan.' });
    }
  },
);

/** GET /api/memberships/members */
router.get(
  '/members',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const members = await prisma.user.findMany({
        where: { gymId: req.user!.gymId, role: 'MEMBER' },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      });
      res.json(members);
    } catch (error) {
      console.error('list members error:', error);
      res.status(500).json({ error: 'Failed to fetch gym members.' });
    }
  },
);

/** GET /api/memberships/subscriptions */
router.get('/subscriptions', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = req.user!;
    const whereClause =
      authUser.role === 'OWNER'
        ? { gymId: authUser.gymId }
        : { gymId: authUser.gymId, userId: authUser.userId };

    const subscriptions = await prisma.subscription.findMany({
      where: whereClause,
      include: {
        plan: true,
        user: {
          select: { id: true, fullName: true, email: true, phone: true, role: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(subscriptions);
  } catch (error) {
    console.error('list subscriptions error:', error);
    res.status(500).json({ error: 'Failed to fetch subscriptions.' });
  }
});

/** POST /api/memberships/subscribe */
router.post('/subscribe', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = req.user!;
    const { userId, planId, amountPaid, paymentMethod } = req.body as {
      userId?: string;
      planId?: string;
      amountPaid?: number;
      paymentMethod?: PaymentMethod;
    };

    if (!planId || !planId.trim()) {
      res.status(400).json({ error: 'planId is required.' });
      return;
    }

    const targetUserId =
      authUser.role === 'OWNER' ? (userId?.trim() || authUser.userId) : authUser.userId;

    if (authUser.role !== 'OWNER' && userId && userId !== authUser.userId) {
      res.status(403).json({ error: 'Members can only subscribe for themselves.' });
      return;
    }

    const cleanPlanId = planId.trim();

    const [recentDuplicate, targetUser, plan, existingActive] = await Promise.all([
      prisma.subscription.findFirst({
        where: {
          userId: targetUserId,
          planId: cleanPlanId,
          createdAt: { gte: new Date(Date.now() - 10_000) },
        },
        select: { id: true },
      }),
      prisma.user.findFirst({
        where: { id: targetUserId, gymId: authUser.gymId },
        select: { id: true },
      }),
      prisma.membershipPlan.findFirst({
        where: { id: cleanPlanId, gymId: authUser.gymId },
        select: {
          id: true,
          isActive: true,
          billingCycle: true,
          durationDays: true,
          price: true,
        },
      }),
      prisma.subscription.findFirst({
        where: {
          userId: targetUserId,
          gymId: authUser.gymId,
          status: 'ACTIVE',
          endDate: { gt: new Date() },
        },
        select: { endDate: true },
        orderBy: { endDate: 'desc' },
      }),
    ]);

    if (recentDuplicate) {
      res.status(409).json({
        error: 'Duplicate checkout detected. Please wait a few seconds before submitting again.',
      });
      return;
    }

    if (!targetUser) {
      res.status(404).json({ error: 'Member not found in this gym.' });
      return;
    }

    if (!plan || !plan.isActive) {
      res.status(404).json({ error: 'Active membership plan not found.' });
      return;
    }

    // Chain validity from existing active subscription endDate using exact calendar months.
    const startDate = existingActive ? existingActive.endDate : new Date();
    const resolvedCycle = normalizeBillingCycle(plan.billingCycle, plan.durationDays);
    const endDate = addCalendarMonths(startDate, CYCLE_META[resolvedCycle].months);
    const paid =
      typeof amountPaid === 'number' && Number.isFinite(amountPaid) && amountPaid >= 0
        ? amountPaid
        : plan.price;
    const normalizedMethod: PaymentMethod =
      paymentMethod && VALID_PAYMENT_METHODS.has(paymentMethod) ? paymentMethod : 'UPI';
    const receiptNumber = await generateReceiptNumber();

    const subscription = await prisma.subscription.create({
      data: {
        userId: targetUser.id,
        gymId: authUser.gymId,
        planId: plan.id,
        startDate,
        endDate,
        status: 'ACTIVE',
        freezeDaysUsed: 0,
        amountPaid: paid,
        paymentMethod: normalizedMethod,
        receiptNumber,
      },
      include: {
        plan: true,
        user: {
          select: { id: true, fullName: true, email: true, phone: true, role: true },
        },
        gym: true,
      },
    });

    res.status(201).json(subscription);
  } catch (error) {
    console.error('subscribe error:', error);
    res.status(500).json({ error: 'Failed to create subscription.' });
  }
});

/** POST /api/memberships/:id/freeze */
router.post('/:id/freeze', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = req.user!;
    const subscriptionId = getRouteParam(req.params.id);

    const subscription = await prisma.subscription.findFirst({
      where: { id: subscriptionId, gymId: authUser.gymId },
      include: { plan: true },
    });

    if (!subscription) {
      res.status(404).json({ error: 'Subscription not found.' });
      return;
    }

    if (authUser.role !== 'OWNER' && subscription.userId !== authUser.userId) {
      res.status(403).json({ error: 'You can only manage your own subscription.' });
      return;
    }

    if (subscription.status === 'EXPIRED' || (subscription.status === 'ACTIVE' && subscription.endDate < new Date())) {
      res.status(400).json({ error: 'Expired subscriptions cannot be frozen.' });
      return;
    }

    if (subscription.status === 'ACTIVE') {
      if (subscription.freezeDaysUsed >= subscription.plan.maxFreezeDays) {
        res.status(400).json({
          error: `Maximum freeze limit (${subscription.plan.maxFreezeDays} days) reached.`,
        });
        return;
      }

      const updated = await prisma.subscription.update({
        where: { id: subscription.id },
        data: {
          status: 'FROZEN',
          frozenAt: new Date(),
        },
        include: { plan: true },
      });

      res.json({ subscription: updated });
      return;
    }

    const now = new Date();
    const frozenAt = subscription.frozenAt ?? now;
    const elapsedDays = Math.max(0, Math.floor((now.getTime() - frozenAt.getTime()) / MS_PER_DAY));
    const remainingFreezeDays = Math.max(
      0,
      subscription.plan.maxFreezeDays - subscription.freezeDaysUsed,
    );
    const daysAdded = Math.min(elapsedDays, remainingFreezeDays);
    const extendedEndDate = new Date(subscription.endDate.getTime() + daysAdded * MS_PER_DAY);

    const updated = await prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        status: 'ACTIVE',
        freezeDaysUsed: subscription.freezeDaysUsed + daysAdded,
        endDate: extendedEndDate,
        frozenAt: null,
      },
      include: { plan: true },
    });

    res.json({ subscription: updated, daysFrozen: daysAdded });
  } catch (error) {
    console.error('freeze toggle error:', error);
    res.status(500).json({ error: 'Failed to toggle subscription freeze state.' });
  }
});

/** POST /api/memberships/:id/ai-reminder */
router.post(
  '/:id/ai-reminder',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const subscriptionId = getRouteParam(req.params.id);
      const subscription = await prisma.subscription.findFirst({
        where: { id: subscriptionId, gymId: req.user!.gymId },
        include: {
          user: { select: { fullName: true } },
          plan: { select: { name: true } },
          gym: { select: { name: true } },
        },
      });

      if (!subscription) {
        res.status(404).json({ error: 'Subscription not found.' });
        return;
      }

      const daysRemaining = Math.ceil(
        (subscription.endDate.getTime() - Date.now()) / MS_PER_DAY,
      );

      const message = await generateRenewalReminder({
        fullName: subscription.user.fullName,
        planName: subscription.plan.name,
        endDate: subscription.endDate,
        daysRemaining,
        gymName: subscription.gym.name,
      });

      res.json({ message });
    } catch (error) {
      console.error('ai reminder error:', error);
      res.status(500).json({ error: 'Failed to generate AI renewal reminder.' });
    }
  },
);

export default router;
