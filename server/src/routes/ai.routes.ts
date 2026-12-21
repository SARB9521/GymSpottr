import { Router, type Request, type Response } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { generateFitnessCoachReply, type CoachMessageItem } from '../lib/aiService.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

const aiCoachRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) =>
    req.user?.userId ? `user:${req.user.userId}` : ipKeyGenerator(req.ip ?? 'unknown'),
  message: {
    error: 'You have reached the hourly Fitness Coach limit (20 messages/hour). Please try again later.',
  },
});

/** POST /api/ai/fitness-chat */
router.post(
  '/fitness-chat',
  authenticate,
  aiCoachRateLimiter,
  async (req: Request, res: Response): Promise<void> => {
  try {
    const { message, history } = req.body as {
      message?: string;
      history?: CoachMessageItem[];
    };

    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'message is required.' });
      return;
    }

    const cleanMessage = message.trim().slice(0, 1000);
    const cleanHistory: CoachMessageItem[] = Array.isArray(history)
      ? history
          .filter(
            (item): item is CoachMessageItem =>
              Boolean(item) &&
              (item.role === 'user' || item.role === 'assistant') &&
              typeof item.content === 'string' &&
              item.content.trim().length > 0,
          )
          .slice(-8)
          .map((item) => ({
            role: item.role,
            content: item.content.trim().slice(0, 1000),
          }))
      : [];

    const reply = await generateFitnessCoachReply(cleanMessage, cleanHistory);

    res.json({ reply });
  } catch (error) {
    console.error('fitness-chat error:', error);
    res.status(500).json({ error: 'Failed to reach GymSpottr Coach.' });
  }
});

export default router;
