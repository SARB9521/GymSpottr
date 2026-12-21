import { Router, type Request, type Response } from 'express';
import type { ComplaintSeverity, ComplaintStatus, EquipmentStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { analyzeComplaintPriority, findDuplicateComplaint } from '../lib/aiService.js';
import { generateCode, getRouteParam, sanitizeImageUrl } from '../lib/utils.js';
import { authenticate, requireOwner } from '../middleware/auth.js';

const router = Router();

const SEVERITY_RANK: Record<ComplaintSeverity, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

const VALID_SEVERITIES = new Set<ComplaintSeverity>(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
const VALID_EQUIPMENT_STATUSES = new Set<EquipmentStatus>([
  'OPERATIONAL',
  'NEEDS_REPAIR',
  'OUT_OF_ORDER',
]);

async function generateUniqueEquipmentQr(): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const candidate = generateCode('EQ', 6);
    const existing = await prisma.equipment.findUnique({ where: { qrCode: candidate } });
    if (!existing) return candidate;
  }
  return `EQ-${Date.now().toString(36).toUpperCase()}`;
}

function escalateSeverity(
  current: ComplaintSeverity,
  upvoteCount: number,
): ComplaintSeverity {
  let target: ComplaintSeverity = current;
  if (upvoteCount >= 5 && SEVERITY_RANK[target] < SEVERITY_RANK.CRITICAL) {
    target = 'CRITICAL';
  } else if (upvoteCount >= 3 && SEVERITY_RANK[target] < SEVERITY_RANK.HIGH) {
    target = 'HIGH';
  }
  return target;
}

/** GET /api/facility/equipment */
router.get('/equipment', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const equipment = await prisma.equipment.findMany({
      where: { gymId: req.user!.gymId },
      select: {
        id: true,
        gymId: true,
        name: true,
        category: true,
        imageUrl: true,
        qrCode: true,
        purchaseDate: true,
        status: true,
        healthScore: true,
        lastServicedAt: true,
      },
      orderBy: { name: 'asc' },
    });
    res.json(equipment);
  } catch (error) {
    console.error('list equipment error:', error);
    res.status(500).json({ error: 'Failed to fetch equipment.' });
  }
});

/** POST /api/facility/equipment */
router.post(
  '/equipment',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, category, imageUrl, purchaseDate, status, healthScore } = req.body as {
        name?: string;
        category?: string;
        imageUrl?: string | null;
        purchaseDate?: string;
        status?: EquipmentStatus;
        healthScore?: number;
      };

      if (!name || !name.trim() || !category || !category.trim()) {
        res.status(400).json({ error: 'name and category are required.' });
        return;
      }

      const qrCode = await generateUniqueEquipmentQr();
      const parsedPurchaseDate = purchaseDate ? new Date(purchaseDate) : null;
      if (parsedPurchaseDate && Number.isNaN(parsedPurchaseDate.getTime())) {
        res.status(400).json({ error: 'Invalid purchaseDate.' });
        return;
      }

      const equipmentStatus: EquipmentStatus =
        status && VALID_EQUIPMENT_STATUSES.has(status) ? status : 'OPERATIONAL';
      const parsedHealth =
        typeof healthScore === 'number' && Number.isFinite(healthScore)
          ? Math.max(0, Math.min(100, Math.floor(healthScore)))
          : 100;
      const imageCheck = sanitizeImageUrl(imageUrl);
      if (!imageCheck.valid) {
        res.status(400).json({ error: 'Invalid equipment image format or URL.' });
        return;
      }

      const equipment = await prisma.equipment.create({
        data: {
          gymId: req.user!.gymId,
          name: name.trim(),
          category: category.trim(),
          imageUrl: imageCheck.value,
          qrCode,
          purchaseDate: parsedPurchaseDate,
          status: equipmentStatus,
          healthScore: parsedHealth,
        },
      });

      res.status(201).json(equipment);
    } catch (error) {
      console.error('create equipment error:', error);
      res.status(500).json({ error: 'Failed to create equipment.' });
    }
  },
);

/** PATCH /api/facility/equipment/:id */
router.patch(
  '/equipment/:id',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const authUser = req.user!;
      const equipmentId = getRouteParam(req.params.id);
      const { name, category, imageUrl, purchaseDate, status, healthScore } = req.body as {
        name?: string;
        category?: string;
        imageUrl?: string | null;
        purchaseDate?: string | null;
        status?: EquipmentStatus;
        healthScore?: number;
      };

      const existing = await prisma.equipment.findFirst({
        where: { id: equipmentId, gymId: authUser.gymId },
      });
      if (!existing) {
        res.status(404).json({ error: 'Equipment not found.' });
        return;
      }

      if (name !== undefined && !name.trim()) {
        res.status(400).json({ error: 'Equipment name cannot be empty.' });
        return;
      }
      if (category !== undefined && !category.trim()) {
        res.status(400).json({ error: 'Equipment category cannot be empty.' });
        return;
      }

      let parsedPurchaseDate: Date | null | undefined;
      if (purchaseDate !== undefined) {
        if (!purchaseDate) {
          parsedPurchaseDate = null;
        } else {
          const dt = new Date(purchaseDate);
          if (Number.isNaN(dt.getTime())) {
            res.status(400).json({ error: 'Invalid purchaseDate.' });
            return;
          }
          parsedPurchaseDate = dt;
        }
      }

      const imageCheck = imageUrl !== undefined ? sanitizeImageUrl(imageUrl) : null;
      if (imageCheck && !imageCheck.valid) {
        res.status(400).json({ error: 'Invalid equipment image format or URL.' });
        return;
      }

      const updated = await prisma.equipment.update({
        where: { id: existing.id },
        data: {
          ...(name !== undefined ? { name: name.trim() } : {}),
          ...(category !== undefined ? { category: category.trim() } : {}),
          ...(imageCheck ? { imageUrl: imageCheck.value } : {}),
          ...(parsedPurchaseDate !== undefined ? { purchaseDate: parsedPurchaseDate } : {}),
          ...(status !== undefined && VALID_EQUIPMENT_STATUSES.has(status) ? { status } : {}),
          ...(typeof healthScore === 'number' && Number.isFinite(healthScore)
            ? { healthScore: Math.max(0, Math.min(100, Math.floor(healthScore))) }
            : {}),
        },
      });

      res.json(updated);
    } catch (error) {
      console.error('update equipment error:', error);
      res.status(500).json({ error: 'Failed to update equipment.' });
    }
  },
);

/** DELETE /api/facility/equipment/:id */
router.delete(
  '/equipment/:id',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const authUser = req.user!;
      const equipmentId = getRouteParam(req.params.id);

      const existing = await prisma.equipment.findFirst({
        where: { id: equipmentId, gymId: authUser.gymId },
      });
      if (!existing) {
        res.status(404).json({ error: 'Equipment not found.' });
        return;
      }

      await prisma.equipment.delete({ where: { id: existing.id } });
      res.json({ deleted: true, id: existing.id });
    } catch (error) {
      console.error('delete equipment error:', error);
      res.status(500).json({ error: 'Failed to remove equipment.' });
    }
  },
);

/** PATCH /api/facility/equipment/:id/service */
router.patch(
  '/equipment/:id/service',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const authUser = req.user!;
      const equipmentId = getRouteParam(req.params.id);

      const existing = await prisma.equipment.findFirst({
        where: { id: equipmentId, gymId: authUser.gymId },
      });
      if (!existing) {
        res.status(404).json({ error: 'Equipment not found.' });
        return;
      }

      const now = new Date();
      const [equipment, resolved] = await prisma.$transaction([
        prisma.equipment.update({
          where: { id: existing.id },
          data: {
            status: 'OPERATIONAL',
            healthScore: 100,
            lastServicedAt: now,
          },
        }),
        prisma.complaint.updateMany({
          where: {
            gymId: authUser.gymId,
            equipmentId: existing.id,
            status: { in: ['OPEN', 'IN_PROGRESS'] },
          },
          data: {
            status: 'RESOLVED',
            resolvedAt: now,
          },
        }),
      ]);

      res.json({ equipment, resolvedComplaintsCount: resolved.count });
    } catch (error) {
      console.error('service equipment error:', error);
      res.status(500).json({ error: 'Failed to service equipment.' });
    }
  },
);

/** GET /api/facility/complaints */
router.get('/complaints', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = req.user!;
    const complaints = await prisma.complaint.findMany({
      where: { gymId: authUser.gymId },
      select: {
        id: true,
        gymId: true,
        equipmentId: true,
        reportedById: true,
        title: true,
        description: true,
        imageUrl: true,
        severity: true,
        priorityScore: true,
        aiReason: true,
        recommendedAction: true,
        status: true,
        upvoteCount: true,
        createdAt: true,
        resolvedAt: true,
        equipment: {
          select: {
            id: true,
            name: true,
            category: true,
            imageUrl: true,
            status: true,
          },
        },
        reportedBy: {
          select: { id: true, fullName: true, role: true },
        },
        upvotes: {
          where: { userId: authUser.userId },
          select: { id: true },
        },
      },
    });

    const formatted = complaints
      .map(({ upvotes, ...complaint }) => ({
        ...complaint,
        hasUpvoted: upvotes.length > 0,
      }))
      .sort((a, b) => {
        const aResolved = a.status === 'RESOLVED' ? 1 : 0;
        const bResolved = b.status === 'RESOLVED' ? 1 : 0;
        if (aResolved !== bResolved) return aResolved - bResolved;
        const priorityDiff = b.priorityScore - a.priorityScore;
        if (priorityDiff !== 0) return priorityDiff;
        const severityDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
        if (severityDiff !== 0) return severityDiff;
        const upvoteDiff = b.upvoteCount - a.upvoteCount;
        if (upvoteDiff !== 0) return upvoteDiff;
        return b.createdAt.getTime() - a.createdAt.getTime();
      });

    res.json(formatted);
  } catch (error) {
    console.error('list complaints error:', error);
    res.status(500).json({ error: 'Failed to fetch complaints.' });
  }
});

/** POST /api/facility/complaints */
router.post('/complaints', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = req.user!;
    const { equipmentId, title, description, severity, complaintId, imageUrl } = req.body as {
      equipmentId?: string;
      title?: string;
      description?: string;
      severity?: ComplaintSeverity;
      complaintId?: string;
      imageUrl?: string | null;
    };

    if (!title || !title.trim() || !description || !description.trim()) {
      res.status(400).json({ error: 'title and description are required.' });
      return;
    }

    const cleanEquipmentId = equipmentId?.trim() || null;
    const [equipment, openComplaints] = await Promise.all([
      cleanEquipmentId
        ? prisma.equipment.findFirst({
            where: { id: cleanEquipmentId, gymId: authUser.gymId },
            select: { id: true, name: true },
          })
        : Promise.resolve(null),
      prisma.complaint.findMany({
        where: {
          gymId: authUser.gymId,
          status: { in: ['OPEN', 'IN_PROGRESS'] },
        },
        include: {
          equipment: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    if (cleanEquipmentId && !equipment) {
      res.status(404).json({ error: 'Equipment not found in this gym.' });
      return;
    }
    const equipmentName = equipment?.name ?? null;

    const cleanTitle = title.trim();
    const cleanDescription = description.trim();

    let matchedComplaint = complaintId
      ? openComplaints.find((c) => c.id === complaintId)
      : undefined;

    if (!matchedComplaint && openComplaints.length > 0) {
      const aiMatch = await findDuplicateComplaint(
        {
          title: cleanTitle,
          description: cleanDescription,
          equipmentId: cleanEquipmentId,
          equipmentName: equipmentName ?? 'General / Unspecified',
        },
        openComplaints.map((c) => ({
          id: c.id,
          title: c.title,
          description: c.description,
          equipmentId: c.equipmentId,
          equipmentName: c.equipment?.name ?? 'General / Unspecified',
          status: c.status,
        })),
      );

      if (aiMatch.isDuplicate && aiMatch.matchedComplaintId) {
        matchedComplaint = openComplaints.find((c) => c.id === aiMatch.matchedComplaintId);
      }
    }

    if (matchedComplaint) {
      const alreadyUpvoted = await prisma.complaintUpvote.findUnique({
        where: {
          complaintId_userId: {
            complaintId: matchedComplaint.id,
            userId: authUser.userId,
          },
        },
      });

      if (alreadyUpvoted) {
        const currentComplaint = await prisma.complaint.findUniqueOrThrow({
          where: { id: matchedComplaint.id },
          include: {
            equipment: true,
            reportedBy: { select: { id: true, fullName: true, role: true } },
          },
        });

        res.json({
          deduplicated: true,
          alreadyUpvoted: true,
          message: 'You already reported or upvoted this open issue.',
          complaint: { ...currentComplaint, hasUpvoted: true },
        });
        return;
      }

      try {
        const updatedComplaint = await prisma.$transaction(async (tx) => {
          await tx.complaintUpvote.create({
            data: {
              complaintId: matchedComplaint.id,
              userId: authUser.userId,
            },
          });

          const incremented = await tx.complaint.update({
            where: { id: matchedComplaint.id },
            data: {
              upvoteCount: { increment: 1 },
            },
            select: {
              id: true,
              upvoteCount: true,
              severity: true,
              priorityScore: true,
            },
          });

          const nextSeverity = escalateSeverity(incremented.severity, incremented.upvoteCount);
          const escalatedPriority =
            nextSeverity === 'CRITICAL'
              ? Math.max(incremented.priorityScore, 92)
              : nextSeverity === 'HIGH'
                ? Math.max(incremented.priorityScore, 75)
                : incremented.priorityScore;

          return tx.complaint.update({
            where: { id: matchedComplaint.id },
            data: {
              severity: nextSeverity,
              priorityScore: escalatedPriority,
            },
            include: {
              equipment: true,
              reportedBy: { select: { id: true, fullName: true, role: true } },
            },
          });
        });

        res.json({
          deduplicated: true,
          alreadyUpvoted: false,
          message: 'AI matched an open ticket—your upvote was added to boost priority!',
          complaint: { ...updatedComplaint, hasUpvoted: true },
        });
        return;
      } catch (upvoteErr) {
        const code = (upvoteErr as { code?: string })?.code;
        if (code === 'P2002') {
          const currentComplaint = await prisma.complaint.findUniqueOrThrow({
            where: { id: matchedComplaint.id },
            include: {
              equipment: true,
              reportedBy: { select: { id: true, fullName: true, role: true } },
            },
          });
          res.json({
            deduplicated: true,
            alreadyUpvoted: true,
            message: 'You already reported or upvoted this open issue.',
            complaint: { ...currentComplaint, hasUpvoted: true },
          });
          return;
        }
        throw upvoteErr;
      }
    }

    const imageCheck = sanitizeImageUrl(imageUrl);
    if (!imageCheck.valid) {
      res.status(400).json({ error: 'Invalid complaint photo format or URL.' });
      return;
    }

    const triage = await analyzeComplaintPriority({
      title: cleanTitle,
      description: cleanDescription,
      equipmentName: equipmentName ?? 'General / Unspecified',
      hasPhoto: Boolean(imageCheck.value),
    });

    const createdComplaint = await prisma.$transaction(async (tx) => {
      const complaint = await tx.complaint.create({
        data: {
          gymId: authUser.gymId,
          equipmentId: cleanEquipmentId,
          reportedById: authUser.userId,
          title: cleanTitle,
          description: cleanDescription,
          imageUrl: imageCheck.value,
          severity: triage.severity,
          priorityScore: triage.priorityScore,
          aiReason: triage.aiReason,
          recommendedAction: triage.recommendedAction,
          status: 'OPEN',
          upvoteCount: 1,
        },
        include: {
          equipment: true,
          reportedBy: { select: { id: true, fullName: true, role: true } },
        },
      });

      await tx.complaintUpvote.create({
        data: {
          complaintId: complaint.id,
          userId: authUser.userId,
        },
      });

      if (cleanEquipmentId) {
        const eq = await tx.equipment.findUnique({ where: { id: cleanEquipmentId } });
        if (eq) {
          await tx.equipment.update({
            where: { id: eq.id },
            data: { healthScore: Math.max(0, eq.healthScore - 15) },
          });
        }
      }

      return complaint;
    });

    res.status(201).json({
      deduplicated: false,
      alreadyUpvoted: false,
      complaint: { ...createdComplaint, hasUpvoted: true },
    });
  } catch (error) {
    console.error('create complaint error:', error);
    res.status(500).json({ error: 'Failed to submit complaint.' });
  }
});

/** PATCH /api/facility/complaints/:id/status */
router.patch(
  '/complaints/:id/status',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const authUser = req.user!;
      const complaintId = getRouteParam(req.params.id);
      const { status } = req.body as { status?: ComplaintStatus };

      if (status !== 'IN_PROGRESS' && status !== 'RESOLVED') {
        res.status(400).json({ error: 'status must be IN_PROGRESS or RESOLVED.' });
        return;
      }

      const existing = await prisma.complaint.findFirst({
        where: { id: complaintId, gymId: authUser.gymId },
      });
      if (!existing) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }

      const updated = await prisma.complaint.update({
        where: { id: existing.id },
        data: {
          status,
          resolvedAt: status === 'RESOLVED' ? new Date() : null,
        },
        include: {
          equipment: true,
          reportedBy: { select: { id: true, fullName: true, role: true } },
        },
      });

      res.json(updated);
    } catch (error) {
      console.error('update complaint status error:', error);
      res.status(500).json({ error: 'Failed to update complaint status.' });
    }
  },
);

export default router;
