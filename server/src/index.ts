import 'dotenv/config';
import compression from 'compression';
import express from 'express';
import cors from 'cors';
import cron from 'node-cron';
import { prisma } from './lib/prisma.js';
import authRoutes from './routes/auth.routes.js';
import attendanceRoutes from './routes/attendance.routes.js';
import membershipRoutes from './routes/membership.routes.js';
import facilityRoutes from './routes/facility.routes.js';
import aiRoutes from './routes/ai.routes.js';
import gymRoutes from './routes/gym.routes.js';
import { startAttendanceCleanupJobs } from './jobs/attendanceCleanup.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;

const allowedOrigins = new Set<string>(['http://localhost:5173']);
if (process.env.CLIENT_URL) {
  for (const entry of process.env.CLIENT_URL.split(',')) {
    const trimmed = entry.trim().replace(/\/+$/, '');
    if (trimmed) allowedOrigins.add(trimmed);
  }
}

app.use(compression());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }
      const normalized = origin.trim().replace(/\/+$/, '');
      if (allowedOrigins.has(normalized)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} is not allowed by CORS policy.`));
    },
  }),
);
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/memberships', membershipRoutes);
app.use('/api/facility', facilityRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/gym', gymRoutes);

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    if (err.message.includes('not allowed by CORS policy')) {
      res.status(403).json({ error: err.message });
      return;
    }
    next(err);
  },
);

// Initialize attendance auto-checkout (>3h) and 23:59 IST daily reset jobs.
startAttendanceCleanupJobs();

// Daily midnight check to expire elapsed active subscriptions.
cron.schedule(
  '0 0 * * *',
  async () => {
    try {
      const result = await prisma.subscription.updateMany({
        where: {
          status: 'ACTIVE',
          endDate: { lt: new Date() },
        },
        data: {
          status: 'EXPIRED',
        },
      });
      console.log(`[Cron] Marked ${result.count} expired subscription(s).`);
    } catch (error) {
      console.error('[Cron] Failed to expire subscriptions:', error);
    }
  },
  { timezone: 'Asia/Kolkata' },
);

app.listen(PORT, () => {
  console.log(`GymSpottr API server running on http://localhost:${PORT}`);
});

export default app;
