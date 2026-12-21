import type { BillingCycle } from '../types/index.ts';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const inrNumberFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** Format a numeric amount in Indian Rupees (e.g., ₹1,200). */
export function formatInr(amount: number): string {
  return inrFormatter.format(amount);
}

/** Format a numeric amount using en-IN grouping without currency symbol (e.g., 1,200). */
export function formatInrNumber(amount: number): string {
  return inrNumberFormatter.format(amount);
}

/** Resolve a normalized BillingCycle from billingCycle or legacy durationDays. */
export function resolveBillingCycle(
  cycle?: BillingCycle | string | null,
  durationDays?: number,
): BillingCycle {
  const upper = cycle?.toUpperCase();
  if (upper === 'MONTHLY' || upper === 'QUARTERLY' || upper === 'YEARLY') {
    return upper;
  }
  if (durationDays === 90) return 'QUARTERLY';
  if (durationDays && durationDays >= 360) return 'YEARLY';
  return 'MONTHLY';
}

/** Return clean cycle label (Monthly, Quarterly, Yearly). */
export function getBillingCycleLabel(
  cycle?: BillingCycle | string | null,
  durationDays?: number,
): 'Monthly' | 'Quarterly' | 'Yearly' {
  const resolved = resolveBillingCycle(cycle, durationDays);
  if (resolved === 'QUARTERLY') return 'Quarterly';
  if (resolved === 'YEARLY') return 'Yearly';
  return 'Monthly';
}

/** Return clean cycle subtitle (Billed Monthly, Billed Quarterly, Billed Yearly). */
export function getBillingCycleSubtitle(
  cycle?: BillingCycle | string | null,
  durationDays?: number,
): 'Billed Monthly' | 'Billed Quarterly' | 'Billed Yearly' {
  const label = getBillingCycleLabel(cycle, durationDays);
  return `Billed ${label}`;
}

/** Add exact calendar months matching the backend subscription expiry calculation. */
export function addCycleMonths(
  startDate: Date,
  cycle?: BillingCycle | string | null,
  durationDays?: number,
): Date {
  const resolved = resolveBillingCycle(cycle, durationDays);
  const months = resolved === 'YEARLY' ? 12 : resolved === 'QUARTERLY' ? 3 : 1;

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

/** Resolve the app base URL from VITE_APP_URL or current origin without trailing slashes. */
export function getAppBaseUrl(): string {
  const configured = import.meta.env.VITE_APP_URL as string | undefined;
  const trimmed = configured?.trim();
  const base = trimmed ? trimmed : window.location.origin;
  return base.replace(/\/+$/, '');
}

/** Build the QR check-in deep link URL for a gym's master QR / join code. */
export function buildScanDeepLink(masterQrCode?: string | null): string {
  const baseUrl = getAppBaseUrl();
  return masterQrCode
    ? `${baseUrl}/scan?code=${encodeURIComponent(masterQrCode)}`
    : `${baseUrl}/scan`;
}
