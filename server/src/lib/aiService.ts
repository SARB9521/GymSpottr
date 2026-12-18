import { GoogleGenAI, Type, type GenerateContentParameters } from '@google/genai';

const PRIMARY_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

async function callGeminiWithFallback(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParameters, 'model'>,
) {
  try {
    return await ai.models.generateContent({
      model: PRIMARY_MODEL,
      ...params,
    });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    if (status === 404 && PRIMARY_MODEL !== FALLBACK_MODEL) {
      return ai.models.generateContent({
        model: FALLBACK_MODEL,
        ...params,
      });
    }
    throw err;
  }
}

const STOPWORDS = new Set([
  'the',
  'a',
  'an',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'in',
  'on',
  'at',
  'to',
  'for',
  'of',
  'and',
  'or',
  'not',
  'it',
  'its',
  'this',
  'that',
  'these',
  'those',
  'with',
  'my',
  'has',
  'have',
  'had',
  'very',
  'really',
  'when',
  'while',
  'during',
  'feels',
  'feel',
  'feeling',
  'seems',
  'seem',
  'looks',
  'look',
  'keeps',
  'keep',
  'getting',
  'gets',
  'get',
  'making',
  'makes',
  'make',
  'issue',
  'problem',
  'unit',
  'machine',
  'equipment',
  'general',
  'unspecified',
  'high',
  'low',
]);

const SYNONYM_TO_CANONICAL: Record<string, string> = {
  // Belt / track slipping or loose
  slip: 'slip_loose',
  slips: 'slip_loose',
  slipping: 'slip_loose',
  slipped: 'slip_loose',
  loose: 'slip_loose',
  loosen: 'slip_loose',
  loosening: 'slip_loose',
  skid: 'slip_loose',
  skidding: 'slip_loose',
  slide: 'slip_loose',
  sliding: 'slip_loose',
  jerk: 'slip_loose',
  jerks: 'slip_loose',
  jerking: 'slip_loose',
  // Treadmill / running
  treadmill: 'treadmill',
  treadmills: 'treadmill',
  tread: 'treadmill',
  running: 'treadmill',
  run: 'treadmill',
  runner: 'treadmill',
  jogging: 'treadmill',
  track: 'treadmill',
  // Speed / fast
  speed: 'speed',
  speeds: 'speed',
  fast: 'speed',
  faster: 'speed',
  pace: 'speed',
  sprint: 'speed',
  sprinting: 'speed',
  // Cable / pulley
  cable: 'cable',
  cables: 'cable',
  wire: 'cable',
  wires: 'cable',
  pulley: 'cable',
  pulleys: 'cable',
  cord: 'cable',
  rope: 'cable',
  // Jammed / sticking
  jam: 'jammed',
  jams: 'jammed',
  jammed: 'jammed',
  jamming: 'jammed',
  stick: 'jammed',
  sticks: 'jammed',
  sticking: 'jammed',
  stuck: 'jammed',
  stiff: 'jammed',
  seized: 'jammed',
  freeze: 'jammed',
  frozen: 'jammed',
  // Broken / damaged
  broken: 'broken',
  broke: 'broken',
  break: 'broken',
  snap: 'broken',
  snapped: 'broken',
  fray: 'broken',
  frayed: 'broken',
  torn: 'broken',
  tear: 'broken',
  ripped: 'broken',
  damaged: 'broken',
  // Noise
  noise: 'noise',
  noisy: 'noise',
  squeak: 'noise',
  squeaks: 'noise',
  squeaking: 'noise',
  grind: 'noise',
  grinding: 'noise',
  rattle: 'noise',
  rattling: 'noise',
  click: 'noise',
  clicking: 'noise',
  loud: 'noise',
  // HVAC
  ac: 'hvac',
  aircon: 'hvac',
  cooling: 'hvac',
  cool: 'hvac',
  hot: 'hvac',
  warm: 'hvac',
  thermostat: 'hvac',
  ventilation: 'hvac',
  airflow: 'hvac',
  // Console / power
  display: 'console',
  screen: 'console',
  console: 'console',
  monitor: 'console',
  touchscreen: 'console',
  buttons: 'console',
  button: 'console',
  panel: 'console',
  power: 'power',
  dead: 'power',
  unresponsive: 'power',
  // Bike / cycling
  bike: 'bike',
  bikes: 'bike',
  cycling: 'bike',
  spin: 'bike',
  pedal: 'bike',
  pedals: 'bike',
  // Bench / seat / rack
  bench: 'bench',
  seat: 'bench',
  cushion: 'bench',
  pad: 'bench',
  pin: 'pin_lock',
  latch: 'pin_lock',
  lock: 'pin_lock',
  // Water / locker / cleanliness
  leak: 'leak',
  leaking: 'leak',
  water: 'leak',
  drip: 'leak',
  dripping: 'leak',
};

export interface NewComplaintInput {
  title: string;
  description: string;
  equipmentId?: string | null;
  equipmentName?: string | null;
}

export interface ExistingComplaintSummary {
  id: string;
  title: string;
  description: string;
  equipmentId: string | null;
  equipmentName: string;
  status: string;
}

export interface DuplicateMatchResult {
  isDuplicate: boolean;
  matchedComplaintId: string | null;
  reason: string;
}

export interface RenewalReminderInput {
  fullName: string;
  planName: string;
  endDate: Date | string;
  daysRemaining: number;
  gymName: string;
}

function getGenAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

function tokenizeCanonical(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 1 && !STOPWORDS.has(word));

  const tokens = new Set<string>();
  for (const word of words) {
    const mapped = SYNONYM_TO_CANONICAL[word];
    tokens.add(mapped ?? word);
  }
  return tokens;
}

function keywordFallbackMatch(
  newComplaint: NewComplaintInput,
  existingComplaints: ExistingComplaintSummary[],
): DuplicateMatchResult {
  const normalizedNewTitle = newComplaint.title.trim().toLowerCase();
  const newTokens = tokenizeCanonical(
    `${newComplaint.title} ${newComplaint.description} ${newComplaint.equipmentName ?? ''}`,
  );

  let bestMatch: ExistingComplaintSummary | null = null;
  let bestScore = 0;

  for (const existing of existingComplaints) {
    if (existing.title.trim().toLowerCase() === normalizedNewTitle) {
      return {
        isDuplicate: true,
        matchedComplaintId: existing.id,
        reason: 'Matched existing open complaint with identical title (fallback).',
      };
    }

    const sameEquipment =
      Boolean(newComplaint.equipmentId) &&
      Boolean(existing.equipmentId) &&
      newComplaint.equipmentId === existing.equipmentId;

    const existingTokens = tokenizeCanonical(
      `${existing.title} ${existing.description} ${existing.equipmentName}`,
    );

    if (newTokens.size === 0 || existingTokens.size === 0) continue;

    let intersectionCount = 0;
    for (const token of newTokens) {
      if (existingTokens.has(token)) {
        intersectionCount += 1;
      }
    }

    const minSize = Math.min(newTokens.size, existingTokens.size);
    const unionSize = new Set([...newTokens, ...existingTokens]).size;
    const overlapCoeff = minSize > 0 ? intersectionCount / minSize : 0;
    const jaccard = unionSize > 0 ? intersectionCount / unionSize : 0;
    const baseScore = Math.max(jaccard, overlapCoeff * 0.85);
    const score = sameEquipment ? baseScore + 0.25 : baseScore;

    if (intersectionCount >= 2 && score > bestScore) {
      bestScore = score;
      bestMatch = existing;
    } else if (sameEquipment && intersectionCount >= 1 && score > bestScore) {
      bestScore = score;
      bestMatch = existing;
    }
  }

  if (bestMatch && bestScore >= 0.42) {
    return {
      isDuplicate: true,
      matchedComplaintId: bestMatch.id,
      reason: `Matched via canonical/synonym token overlap fallback (score ${bestScore.toFixed(2)}).`,
    };
  }

  return {
    isDuplicate: false,
    matchedComplaintId: null,
    reason: 'No sufficiently similar open complaint found (fallback).',
  };
}

/**
 * Use Gemini 2.5 Flash to detect whether a newly submitted gym complaint is
 * semantically identical to an existing OPEN or IN_PROGRESS complaint.
 */
export async function findDuplicateComplaint(
  newComplaint: NewComplaintInput,
  existingComplaints: ExistingComplaintSummary[],
): Promise<DuplicateMatchResult> {
  if (existingComplaints.length === 0) {
    return {
      isDuplicate: false,
      matchedComplaintId: null,
      reason: 'No open complaints to compare.',
    };
  }

  const ai = getGenAiClient();
  if (!ai) {
    const fallbackResult = keywordFallbackMatch(newComplaint, existingComplaints);
    console.log('[AI Matcher] GEMINI_API_KEY missing; fallback result:', fallbackResult);
    return fallbackResult;
  }

  try {
    const prompt = [
      'You are an AI facility triage assistant for a gym.',
      'Compare the NEW complaint against ALL EXISTING OPEN / IN_PROGRESS complaints below and determine if the NEW complaint describes the same underlying issue.',
      '',
      'CRITICAL RULES:',
      '1. Two complaints ARE duplicates if they refer to the same machine/area and the same physical fault, EVEN IF one ticket omitted the equipment dropdown ("General / Unspecified") and named or implied the machine/part in the text.',
      '2. Example of a DUPLICATE: Existing = { equipmentName: "Treadmill #1", title: "Treadmill belt slipping at high speed" } vs New = { equipmentName: "General / Unspecified", title: "Belt feels loose when running fast" } -> isDuplicate: true.',
      '3. Example of NOT a duplicate: Two genuinely different faults on the same machine (e.g., "Power cable frayed" vs "Touchscreen frozen") -> isDuplicate: false.',
      '4. If multiple existing complaints could match, pick the closest matching existing complaint id.',
      '',
      'NEW COMPLAINT:',
      JSON.stringify({
        title: newComplaint.title,
        description: newComplaint.description,
        equipmentName: newComplaint.equipmentName || 'General / Unspecified',
      }),
      '',
      'EXISTING OPEN / IN_PROGRESS COMPLAINTS:',
      JSON.stringify(
        existingComplaints.map((c) => ({
          id: c.id,
          title: c.title,
          description: c.description,
          equipmentName: c.equipmentName || 'General / Unspecified',
          status: c.status,
        })),
      ),
    ].join('\n');

    const response = await callGeminiWithFallback(ai, {
      contents: prompt,
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isDuplicate: { type: Type.BOOLEAN },
            matchedComplaintId: { type: Type.STRING, nullable: true },
            reason: { type: Type.STRING },
          },
          required: ['isDuplicate', 'matchedComplaintId', 'reason'],
        },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      const fallbackResult = keywordFallbackMatch(newComplaint, existingComplaints);
      console.warn('[AI Matcher] Empty Gemini response; fallback result:', fallbackResult);
      return fallbackResult;
    }

    const parsed = JSON.parse(rawText) as Partial<DuplicateMatchResult>;
    const validIds = new Set(existingComplaints.map((c) => c.id));

    const result: DuplicateMatchResult =
      parsed.isDuplicate === true &&
      typeof parsed.matchedComplaintId === 'string' &&
      validIds.has(parsed.matchedComplaintId)
        ? {
            isDuplicate: true,
            matchedComplaintId: parsed.matchedComplaintId,
            reason: parsed.reason || 'Semantically matched an open complaint.',
          }
        : {
            isDuplicate: false,
            matchedComplaintId: null,
            reason: parsed.reason || 'Distinct new issue.',
          };

    console.log('[AI Matcher] Gemini result:', result);
    return result;
  } catch (error) {
    console.error('[AI Matcher] Gemini API error, falling back to token matcher:', error);
    const fallbackResult = keywordFallbackMatch(newComplaint, existingComplaints);
    console.log('[AI Matcher] Fallback result:', fallbackResult);
    return fallbackResult;
  }
}

export type TriageSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface ComplaintTriageInput {
  title: string;
  description: string;
  equipmentName?: string | null;
  hasPhoto?: boolean;
}

export interface ComplaintTriageResult {
  severity: TriageSeverity;
  priorityScore: number;
  aiReason: string;
  recommendedAction: string;
}

const SEVERITY_BANDS: Record<TriageSeverity, { min: number; max: number; fallbackScore: number }> = {
  CRITICAL: { min: 90, max: 100, fallbackScore: 94 },
  HIGH: { min: 70, max: 89, fallbackScore: 79 },
  MEDIUM: { min: 40, max: 69, fallbackScore: 54 },
  LOW: { min: 10, max: 39, fallbackScore: 25 },
};

function clampPriorityScore(severity: TriageSeverity, rawScore: unknown): number {
  const band = SEVERITY_BANDS[severity];
  if (typeof rawScore !== 'number' || !Number.isFinite(rawScore)) {
    return band.fallbackScore;
  }
  return Math.max(band.min, Math.min(band.max, Math.round(rawScore)));
}

function deterministicComplaintAnalysis(input: ComplaintTriageInput): ComplaintTriageResult {
  const combined = `${input.title} ${input.description} ${input.equipmentName ?? ''}`.toLowerCase();

  const criticalPatterns = [
    /fray|snap|snapped|torn cable|broken cable|cable.*(broke|snap|fray|tear)/,
    /spark|smoke|burn|burning|electric|shock|short circuit|fire/,
    /crack|cracked|weld|structural|collapse|unstable|wobbly rack/,
    /loose bolt|missing bolt|bolt.*loose|sharp edge|pinch|injury|hazard|danger/,
    /treadmill.*(slip|jerk|lock|shut off)|belt.*(slip|jerk)/,
  ];
  if (criticalPatterns.some((re) => re.test(combined))) {
    const isElectrical = /spark|smoke|burn|electric|shock/.test(combined);
    const isCable = /cable|fray|snap/.test(combined);
    return {
      severity: 'CRITICAL',
      priorityScore: isElectrical ? 97 : 94,
      aiReason: isElectrical
        ? 'Electrical fault or overheating creates an immediate fire and shock hazard.'
        : isCable
          ? 'Damaged cable or load-bearing hardware poses a severe snap and injury risk.'
          : 'Structural or mechanical instability creates an immediate member injury hazard.',
      recommendedAction:
        'Place an out-of-order sign immediately, unplug or lock out the unit, and inspect before further use.',
    };
  }

  const highPatterns = [
    /out of order|not working|won't turn on|does not turn on|dead|no power/,
    /broken (display|screen|console|monitor|pad|seat|pin)|unusable|jammed|stuck|seized/,
    /leak|leaking|flood|ac.*(not|no) cool|no cooling/,
  ];
  if (highPatterns.some((re) => re.test(combined))) {
    return {
      severity: 'HIGH',
      priorityScore: 79,
      aiReason: 'Key equipment or facility system is currently unusable for normal training.',
      recommendedAction:
        'Tag the station for priority repair today and schedule technician servicing.',
    };
  }

  const lowPatterns = [
    /scuff|scratch|paint|cosmetic|faded|sticker|logo|mirror smudge|suggestion|request/,
  ];
  if (lowPatterns.some((re) => re.test(combined))) {
    return {
      severity: 'LOW',
      priorityScore: 24,
      aiReason: 'Cosmetic surface wear or minor suggestion with no functional or safety impact.',
      recommendedAction: 'Log for routine weekly cleaning or scheduled cosmetic touch-up.',
    };
  }

  return {
    severity: 'MEDIUM',
    priorityScore: 54,
    aiReason: 'Moderate wear, noise, hygiene, or adjustment issue affecting workout comfort.',
    recommendedAction: 'Inspect during routine floor check and tighten, lubricate, or clean as needed.',
  };
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out after ${timeoutMs}ms`)), timeoutMs);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/**
 * Use Gemini 2.5 Flash (with deterministic keyword fallback) to classify
 * gym complaint severity (CRITICAL | HIGH | MEDIUM | LOW), priorityScore (1-100),
 * aiReason, and recommendedAction.
 */
export async function analyzeComplaintPriority(
  input: ComplaintTriageInput,
): Promise<ComplaintTriageResult> {
  const ai = getGenAiClient();
  if (!ai) {
    const fallback = deterministicComplaintAnalysis(input);
    console.log('[AI Triage] GEMINI_API_KEY missing; fallback result:', fallback);
    return fallback;
  }

  try {
    const prompt = [
      'You are an expert gym safety and maintenance triage engineer.',
      'Evaluate the submitted member complaint and assign severity, priorityScore (1-100), a 1-sentence aiReason, and a concise recommendedAction.',
      '',
      'SCORING RUBRIC:',
      '- CRITICAL (90-100): Safety or injury hazards (frayed/broken cable, sparking/smoking treadmill, cracked rack, loose load-bearing bolt, belt slipping at high speed).',
      '- HIGH (70-89): Out-of-service popular machines, broken display/console, unusable pad/seat, jammed weight stack.',
      '- MEDIUM (40-69): Minor mechanical wear, squeaking/noise, hygiene/sweat/odor, or non-hazardous adjustment issues.',
      '- LOW (10-39): Cosmetic scuffs, minor paint scratches, or general suggestions.',
      '',
      'COMPLAINT:',
      JSON.stringify({
        equipment: input.equipmentName || 'General / Unspecified',
        summary: input.title,
        description: input.description,
        photoAttached: Boolean(input.hasPhoto),
      }),
    ].join('\n');

    const response = await withTimeout(
      callGeminiWithFallback(ai, {
        contents: prompt,
        config: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              severity: { type: Type.STRING, enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] },
              priorityScore: { type: Type.INTEGER },
              aiReason: { type: Type.STRING },
              recommendedAction: { type: Type.STRING },
            },
            required: ['severity', 'priorityScore', 'aiReason', 'recommendedAction'],
          },
        },
      }),
      6000,
    );

    const rawText = response.text?.trim();
    if (!rawText) {
      const fallback = deterministicComplaintAnalysis(input);
      console.warn('[AI Triage] Empty Gemini response; fallback result:', fallback);
      return fallback;
    }

    const parsed = JSON.parse(rawText) as Partial<ComplaintTriageResult>;
    const normalizedSeverity: TriageSeverity =
      parsed.severity === 'CRITICAL' ||
      parsed.severity === 'HIGH' ||
      parsed.severity === 'MEDIUM' ||
      parsed.severity === 'LOW'
        ? parsed.severity
        : deterministicComplaintAnalysis(input).severity;

    const fallback = deterministicComplaintAnalysis(input);
    const result: ComplaintTriageResult = {
      severity: normalizedSeverity,
      priorityScore: clampPriorityScore(normalizedSeverity, parsed.priorityScore),
      aiReason:
        typeof parsed.aiReason === 'string' && parsed.aiReason.trim()
          ? parsed.aiReason.trim()
          : fallback.aiReason,
      recommendedAction:
        typeof parsed.recommendedAction === 'string' && parsed.recommendedAction.trim()
          ? parsed.recommendedAction.trim()
          : fallback.recommendedAction,
    };

    console.log('[AI Triage] Gemini result:', result);
    return result;
  } catch (error) {
    console.warn('[AI Triage] Gemini call failed, using deterministic fallback:', error);
    return deterministicComplaintAnalysis(input);
  }
}

function buildFallbackReminder(input: RenewalReminderInput): string {
  const formattedDate = new Date(input.endDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const firstName = input.fullName.trim().split(/\s+/)[0] || input.fullName;

  if (input.daysRemaining <= 0) {
    return `Hi ${firstName}! Your ${input.planName} membership at ${input.gymName} ended on ${formattedDate}. Renew today at the front desk or in GymSpottr to keep your check-in pass active—we'd love to see you back on the floor!`;
  }

  return `Hi ${firstName}! Just a friendly heads-up from ${input.gymName}: your ${input.planName} membership wraps up in ${input.daysRemaining} day${input.daysRemaining === 1 ? '' : 's'} (${formattedDate}). Renew early in GymSpottr or at reception to keep your training streak going uninterrupted!`;
}

/**
 * Use Gemini 2.5 Flash to generate a friendly, copy-ready membership renewal reminder.
 */
export async function generateRenewalReminder(
  input: RenewalReminderInput,
): Promise<string> {
  const ai = getGenAiClient();
  if (!ai) {
    return buildFallbackReminder(input);
  }

  try {
    const formattedDate = new Date(input.endDate).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    const prompt = [
      `Write a short, friendly, motivating membership renewal message (2-3 sentences max, ready to copy and send via WhatsApp/SMS/email) from "${input.gymName}" to member "${input.fullName}".`,
      `Details: Plan = "${input.planName}", End Date = "${formattedDate}", Days Remaining = ${input.daysRemaining}.`,
      'Do not include subject lines, placeholders like [Link], or markdown formatting—just the ready-to-send message.',
    ].join('\n');

    const response = await callGeminiWithFallback(ai, {
      contents: prompt,
      config: {
        temperature: 0.7,
      },
    });

    const text = response.text?.trim();
    return text || buildFallbackReminder(input);
  } catch (error) {
    console.warn('[AI Reminder] generateRenewalReminder failed, using template fallback:', error);
    return buildFallbackReminder(input);
  }
}

export interface CoachMessageItem {
  role: 'user' | 'assistant';
  content: string;
}

const FITNESS_KEYWORDS = [
  'workout',
  'exercise',
  'gym',
  'muscle',
  'strength',
  'hypertrophy',
  'split',
  'bench',
  'squat',
  'deadlift',
  'press',
  'pull',
  'push',
  'leg',
  'cardio',
  'hiit',
  'form',
  'rep',
  'set',
  'plateau',
  'recovery',
  'sleep',
  'rest',
  'sore',
  'stretch',
  'mobility',
  'diet',
  'nutrition',
  'protein',
  'carb',
  'fat',
  'calorie',
  'macro',
  'meal',
  'vegetarian',
  'vegan',
  'paneer',
  'creatine',
  'whey',
  'pre-workout',
  'post-workout',
  'cut',
  'bulk',
  'fat loss',
  'weight',
  'gain',
  'bmi',
  'abs',
  'core',
  'chest',
  'back',
  'bicep',
  'tricep',
  'shoulder',
  'hydration',
  'supplement',
];

function stripCoachMarkdown(text: string): string {
  return text
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*\*\s+/gm, '')
    .replace(/\*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function buildCoachFallback(message: string): string {
  const lower = message.toLowerCase();
  const isOnTopic = FITNESS_KEYWORDS.some((kw) => lower.includes(kw));
  if (!isOnTopic) {
    return "I'm GymSpottr Coach—I focus strictly on workout programming, exercise form, recovery, and diet/nutrition. Ask me about training splits, breaking plateaus, or meal plans!";
  }
  if (lower.includes('vegetarian') || lower.includes('protein')) {
    return [
      'High-Protein Indian Vegetarian Plan (120 to 140g protein per day):',
      '',
      '1. Breakfast: 100g paneer bhurji with 2 besan chillas.',
      '2. Lunch: 150g soya chunks or tofu curry with 1 bowl dal and brown rice or 2 rotis.',
      '3. Pre-workout: 1 medium banana and black coffee 45 minutes before training.',
      '4. Post-workout: 1 scoop whey protein in water with 200g hung curd or Greek yogurt.',
      '5. Dinner: Sprouted moong salad with 150g grilled paneer and sauteed vegetables.',
    ].join('\n');
  }
  if (lower.includes('split') || lower.includes('6-day') || lower.includes('4-day')) {
    return [
      '6-Day Push, Pull, Legs Hypertrophy Split:',
      '',
      '1. Day 1 (Push A): Barbell Bench Press 4x6-8, Overhead Press 3x8-10, Incline DB Press 3x10, Lateral Raises 4x15, Triceps Pushdown 3x12.',
      '2. Day 2 (Pull A): Weighted Pull-Ups or Lat Pulldown 4x8-10, Barbell Row 4x8, Face Pulls 4x15, EZ-Bar Curl 3x10-12.',
      '3. Day 3 (Legs A): Back Squat 4x6-8, Romanian Deadlift 3x8-10, Leg Press 3x12, Standing Calf Raises 4x15.',
      '4. Day 4 (Push B): Incline Barbell Press 4x8, Seated DB Shoulder Press 3x10, Cable Flyes 3x12, Overhead Triceps Extension 3x12.',
      '5. Day 5 (Pull B): Chest-Supported Row 4x8-10, Single-Arm Cable Pulldown 3x12, Rear Delt Flyes 4x15, Hammer Curls 3x12.',
      '6. Day 6 (Legs B): Front or Hack Squat 4x8-10, Leg Curl 4x12, Bulgarian Split Squat 3x10 per leg, Hanging Leg Raises 3x15.',
    ].join('\n');
  }
  if (lower.includes('bench') || lower.includes('plateau')) {
    return [
      'To break a bench press plateau, focus on these four adjustments:',
      '',
      '1. Add 1-second pause reps at your sticking point for 2 to 3 sets each week.',
      '2. Strengthen your triceps and upper back with close-grip bench and chest-supported rows.',
      '3. Progress with micro-loading (1.25 kg plates) or wave loading.',
      '4. Aim for 7 to 8 hours of sleep and 1.6 to 2g of protein per kg of bodyweight.',
    ].join('\n');
  }
  return [
    'Simple Pre-Workout and Post-Workout Fueling:',
    '',
    '1. Pre-workout (60 to 90 minutes before): Oats or a banana with 1 tbsp peanut butter and black coffee.',
    '2. Post-workout (within 60 minutes): 25 to 35g protein (whey, paneer, or egg whites) paired with rice or fruit, plus 3 to 4L of water daily.',
  ].join('\n');
}

/**
 * GymSpottr Coach: strictly answers workout programming, exercise form,
 * recovery, and diet/nutrition questions.
 */
export async function generateFitnessCoachReply(
  message: string,
  history: CoachMessageItem[] = [],
): Promise<string> {
  const ai = getGenAiClient();
  if (!ai) {
    return buildCoachFallback(message);
  }

  try {
    const recentHistory = history
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'Member' : 'Coach'}: ${m.content}`)
      .join('\n');

    const prompt = [
      recentHistory ? `CONVERSATION HISTORY:\n${recentHistory}\n` : '',
      `MEMBER QUESTION: ${message}`,
    ]
      .filter(Boolean)
      .join('\n');

    const response = await callGeminiWithFallback(ai, {
      contents: prompt,
      config: {
        temperature: 0.5,
        systemInstruction:
          'You are GymSpottr Coach, an Indian gym strength and nutrition assistant. Answer ONLY workout programming, exercise form, recovery, and diet/nutrition questions. If the user asks about anything off-topic (coding, politics, general trivia, etc.), politely decline in 1-2 sentences and invite a fitness or nutrition question instead. Write in clean, natural conversational paragraphs and simple numbered lines (1., 2., 3.). NEVER use #, ##, ###, *, **, or backticks in your response.',
      },
    });

    const text = response.text?.trim();
    return text ? stripCoachMarkdown(text) : buildCoachFallback(message);
  } catch (error) {
    console.warn('[Fitness Coach] Gemini call failed, using fallback:', error);
    return buildCoachFallback(message);
  }
}
