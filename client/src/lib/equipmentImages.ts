const EQUIPMENT_IMAGE_RULES: Array<{ keywords: string[]; src: string }> = [
  { keywords: ['treadmill', 'runner', 'cardio run', 'incline belt'], src: '/equipment/treadmill.jpg' },
  { keywords: ['bench press', 'bench', 'chest press', 'pec'], src: '/equipment/bench-press.jpg' },
  { keywords: ['squat', 'rack', 'cage', 'smith'], src: '/equipment/squat-rack.jpg' },
  { keywords: ['lat pulldown', 'pulldown', 'pull down', 'lat pull'], src: '/equipment/lat-pulldown.jpg' },
  { keywords: ['cable', 'crossover', 'pulley', 'functional trainer'], src: '/equipment/cable-crossover.jpg' },
  { keywords: ['leg press', 'hack squat', 'quad', 'calf press'], src: '/equipment/leg-press.jpg' },
  { keywords: ['dumbbell', 'dumbbells', 'free weight', 'kettlebell'], src: '/equipment/dumbbells.jpg' },
];

export const DEFAULT_EQUIPMENT_IMAGE = '/equipment/default-machine.jpg';

/**
 * Resolve an equipment photo URL from an explicit custom URL or keyword match
 * against local assets in /equipment/*.jpg, falling back cleanly.
 */
export function getEquipmentImage(name: string, customUrl?: string | null): string {
  const trimmedCustom = customUrl?.trim();
  if (trimmedCustom) {
    return trimmedCustom;
  }

  const normalized = name.trim().toLowerCase();
  if (!normalized) {
    return DEFAULT_EQUIPMENT_IMAGE;
  }

  for (const rule of EQUIPMENT_IMAGE_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return rule.src;
    }
  }

  return DEFAULT_EQUIPMENT_IMAGE;
}
