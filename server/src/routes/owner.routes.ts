import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { computeStreaksFromDates, toIstDateKey } from '../lib/streak.js';
import { authenticate, requireOwner } from '../middleware/auth.js';

const router = Router();

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const IST_DATETIME_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

function formatIstDateTime(date: Date): string {
  return IST_DATETIME_FORMATTER.format(date);
}

/** Escape a single cell per RFC 4180 (quotes, commas, CR/LF). */
function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** Serialize headers and rows into a UTF-8 CSV string with BOM for Excel compatibility. */
function buildCsv(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

function parseQueryBoundary(raw: unknown, boundary: 'start' | 'end'): Date | null | 'INVALID' {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const clean = raw.trim();
  if (DATE_ONLY_REGEX.test(clean)) {
    const suffix = boundary === 'start' ? 'T00:00:00.000+05:30' : 'T23:59:59.999+05:30';
    const dt = new Date(`${clean}${suffix}`);
    return Number.isNaN(dt.getTime()) ? 'INVALID' : dt;
  }
  const dt = new Date(clean);
  return Number.isNaN(dt.getTime()) ? 'INVALID' : dt;
}

/** GET /api/owner/export/members — Download CSV of all gym members scoped to owner's gymId. */
router.get(
  '/export/members',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const authUser = req.user!;

      const members = await prisma.user.findMany({
        where: {
          gymId: authUser.gymId,
          role: 'MEMBER',
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          createdAt: true,
          subscriptions: {
            select: {
              status: true,
              startDate: true,
              endDate: true,
              amountPaid: true,
              plan: {
                select: {
                  name: true,
                  billingCycle: true,
                },
              },
            },
            orderBy: { endDate: 'desc' },
          },
          attendanceLogs: {
            where: { gymId: authUser.gymId },
            select: { checkInTime: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const headers = [
        'Name',
        'Email',
        'Phone',
        'Plan',
        'Billing Cycle',
        'Status',
        'Join Date (IST)',
        'Expiry Date (IST)',
        'Current Streak (Days)',
        'Total Paid (INR)',
      ];

      const rows = members.map((member) => {
        const currentSub =
          member.subscriptions.find((s) => s.status === 'ACTIVE' || s.status === 'FROZEN') ??
          member.subscriptions[0];
        const totalPaid = member.subscriptions.reduce((sum, s) => sum + s.amountPaid, 0);
        const { currentStreak } = computeStreaksFromDates(
          member.attendanceLogs.map((l) => l.checkInTime),
        );

        return [
          member.fullName,
          member.email,
          member.phone,
          currentSub?.plan.name ?? 'No Plan',
          currentSub?.plan.billingCycle ?? '-',
          currentSub?.status ?? 'NO_PLAN',
          toIstDateKey(member.createdAt),
          currentSub ? toIstDateKey(currentSub.endDate) : '',
          currentStreak,
          totalPaid,
        ];
      });

      const csv = buildCsv(headers, rows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="gymspottr-members.csv"');
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).send(csv);
    } catch (error) {
      console.error('export members csv error:', error);
      res.status(500).json({ error: 'Failed to export members sheet.' });
    }
  },
);

/** GET /api/owner/export/checkins — Download CSV of attendance check-ins with optional date range. */
router.get(
  '/export/checkins',
  authenticate,
  requireOwner,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const authUser = req.user!;
      const start = parseQueryBoundary(req.query.startDate, 'start');
      const end = parseQueryBoundary(req.query.endDate, 'end');

      if (start === 'INVALID' || end === 'INVALID') {
        res.status(400).json({ error: 'Invalid startDate or endDate query parameter.' });
        return;
      }

      if (start && end && start.getTime() > end.getTime()) {
        res.status(400).json({ error: 'startDate cannot be after endDate.' });
        return;
      }

      const logs = await prisma.attendanceLog.findMany({
        where: {
          gymId: authUser.gymId,
          ...(start || end
            ? {
                checkInTime: {
                  ...(start ? { gte: start } : {}),
                  ...(end ? { lte: end } : {}),
                },
              }
            : {}),
        },
        select: {
          checkInTime: true,
          checkOutTime: true,
          durationMinutes: true,
          user: {
            select: {
              fullName: true,
              phone: true,
              email: true,
              role: true,
            },
          },
        },
        orderBy: { checkInTime: 'desc' },
      });

      const headers = [
        'Member Name',
        'Phone',
        'Email',
        'Role',
        'Check-In (IST)',
        'Check-Out (IST)',
        'Duration (Minutes)',
        'Session Status',
      ];

      const rows = logs.map((log) => [
        log.user.fullName,
        log.user.phone,
        log.user.email,
        log.user.role,
        formatIstDateTime(log.checkInTime),
        log.checkOutTime ? formatIstDateTime(log.checkOutTime) : '',
        log.durationMinutes ?? '',
        log.checkOutTime ? 'Checked Out' : 'On Floor',
      ]);

      const csv = buildCsv(headers, rows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="gymspottr-checkins.csv"');
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).send(csv);
    } catch (error) {
      console.error('export checkins csv error:', error);
      res.status(500).json({ error: 'Failed to export check-in sheet.' });
    }
  },
);

export default router;
