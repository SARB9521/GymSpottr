import type { SubscriptionStatus } from '../types/index.ts';

export type RenewalMessageTone = 'EXPIRED' | 'EXPIRING_SOON' | 'FROZEN' | 'ACTIVE';

const IST_DATE_KEY_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const IST_DISPLAY_DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function toIstDateKey(date: Date): string {
  return IST_DATE_KEY_FORMATTER.format(date);
}

function parseUtcDayMs(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!);
}

/**
 * Normalize Indian phone numbers for wa.me and sms: links.
 * Strips spaces, dashes, plus signs, and parentheses; prepends 91 for 10-digit numbers
 * (or 11-digit numbers starting with 0). Returns null if no usable phone is saved.
 */
export function normalizeIndianPhone(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length >= 11) {
    return digits;
  }
  return null;
}

export function buildSmartRenewalMessage(params: {
  fullName: string;
  planName: string;
  gymName: string;
  endDate: string;
  status: SubscriptionStatus;
}): {
  message: string;
  tone: RenewalMessageTone;
  daysRemaining: number;
} {
  const firstName = params.fullName.trim().split(/\s+/)[0] || params.fullName || 'there';
  const cleanPlanName =
    params.planName.trim().replace(/\s+plan$/i, '') || 'Membership';
  const cleanGymName = params.gymName.trim() || 'our gym';
  const planPhrase = `${cleanPlanName} plan at ${cleanGymName}`;

  const endDt = new Date(params.endDate);
  const formattedEndDate = Number.isNaN(endDt.getTime())
    ? params.endDate
    : IST_DISPLAY_DATE_FORMATTER.format(endDt);

  const todayMs = parseUtcDayMs(toIstDateKey(new Date()));
  const endMs = Number.isNaN(endDt.getTime())
    ? todayMs
    : parseUtcDayMs(toIstDateKey(endDt));
  const daysRemaining = Math.round((endMs - todayMs) / (1000 * 60 * 60 * 24));

  if (params.status === 'EXPIRED' || daysRemaining < 0) {
    return {
      tone: 'EXPIRED',
      daysRemaining,
      message: `Hi ${firstName}! Your ${planPhrase} expired on ${formattedEndDate}. Whenever you're ready to get back on the floor, you can renew easily at the front desk or in GymSpottr—we'd love to see you back!`,
    };
  }

  if (params.status === 'FROZEN') {
    return {
      tone: 'FROZEN',
      daysRemaining,
      message: `Hi ${firstName}! Just checking in on your ${planPhrase} (currently frozen, valid through ${formattedEndDate}). Let us know at the front desk or unfreeze anytime in GymSpottr whenever you're ready to resume training!`,
    };
  }

  if (daysRemaining === 0) {
    return {
      tone: 'EXPIRING_SOON',
      daysRemaining: 0,
      message: `Hi ${firstName}! Friendly reminder that your ${planPhrase} expires today (${formattedEndDate}). Renew at the front desk or in GymSpottr so your check-ins and streak stay uninterrupted.`,
    };
  }

  if (daysRemaining <= 7) {
    const dayWord = daysRemaining === 1 ? 'day' : 'days';
    return {
      tone: 'EXPIRING_SOON',
      daysRemaining,
      message: `Hi ${firstName}! Quick heads-up that your ${planPhrase} expires in ${daysRemaining} ${dayWord} (${formattedEndDate}). Renew at the front desk or in GymSpottr to keep your check-in pass and streak going uninterrupted.`,
    };
  }

  return {
    tone: 'ACTIVE',
    daysRemaining,
    message: `Hi ${firstName}! Hope your workouts on your ${planPhrase} are going great—your pass is active through ${formattedEndDate} (${daysRemaining} days remaining). Keep up the momentum, and reach out at the front desk anytime if you need anything!`,
  };
}
