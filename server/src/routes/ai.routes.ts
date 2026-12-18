import { Router, type Request, type Response } from 'express';
import { generateFitnessCoachReply, type CoachMessageItem } from '../lib/aiService.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

/** POST /api/ai/fitness-chat */
router.post('/fitness-chat', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { message, history } = req.body as {
      message?: string;
      history?: CoachMessageItem[];
    };

    if (!message || !message.trim()) {
      res.status(400).json({ error: 'message is required.' });
      return;
    }

    const reply = await generateFitnessCoachReply(
      message.trim(),
      Array.isArray(history) ? history : [],
    );

    res.json({ reply });
  } catch (error) {
    console.error('fitness-chat error:', error);
    res.status(500).json({ error: 'Failed to reach GymSpottr Coach.' });
  }
});

export default router;
