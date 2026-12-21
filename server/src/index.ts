import 'dotenv/config';
import compression from 'compression';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cron from 'node-cron';
import { prisma } from './lib/prisma.js';
import authRoutes from './routes/auth.routes.js';
import attendanceRoutes from './routes/attendance.routes.js';
import membershipRoutes from './routes/membership.routes.js';
import facilityRoutes from './routes/facility.routes.js';
import aiRoutes from './routes/ai.routes.js';
import gymRoutes from './routes/gym.routes.js';
import ownerRoutes from './routes/owner.routes.js';
import { startAttendanceCleanupJobs } from './jobs/attendanceCleanup.js';

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 5000;

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: (req) => req.method === 'GET',
  message: {
    error: 'Too many authentication attempts. Please wait 15 minutes and try again.',
  },
});

const allowedOrigins = new Set<string>(['http://localhost:5173']);
if (process.env.CLIENT_URL) {
  for (const entry of process.env.CLIENT_URL.split(',')) {
    const trimmed = entry.trim().replace(/\/+$/, '');
    if (trimmed) allowedOrigins.add(trimmed);
  }
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);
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

app.get('/health', (_req, res) => {
  res.status(200).json({ ok: true, timestamp: new Date().toISOString() });
});

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ ok: true, db: 'connected' });
  } catch (error) {
    console.error('health check error:', error);
    res.status(500).json({ ok: false, db: 'disconnected' });
  }
});

app.use('/api/auth', authRateLimiter, authRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/memberships', membershipRoutes);
app.use('/api/facility', facilityRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/gym', gymRoutes);
app.use('/api/owner', ownerRoutes);

app.use(
  (
    err: Error & { status?: number; type?: string },
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (err.message.includes('not allowed by CORS policy')) {
      res.status(403).json({ error: err.message });
      return;
    }
    if (err.type === 'entity.too.large' || err.status === 413) {
      res.status(413).json({ error: 'Request payload is too large.' });
      return;
    }
    if (err instanceof SyntaxError && err.status === 400) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    console.error('[Express error]', err.message);
    res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 500).json({
      error: 'Internal server error.',
    });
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
