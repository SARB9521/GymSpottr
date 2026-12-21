import { useState } from 'react';
import {
  Banknote,
  Check,
  Copy,
  CreditCard,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  addCycleMonths,
  formatInr,
  getBillingCycleLabel,
  getBillingCycleSubtitle,
} from '../lib/format.ts';
import type { Gym, MembershipPlan, PaymentMethod } from '../types/index.ts';

interface CheckoutModalProps {
  isOpen: boolean;
  plan: MembershipPlan | null;
  memberName: string;
  gym?: Gym | null;
  existingActiveEndDate?: string | null;
  allowEditAmount?: boolean;
  mode?: 'member' | 'owner';
  submitting: boolean;
  onClose: () => void;
  onConfirm: (
    paymentMethod: PaymentMethod,
    amountPaid: number,
    utrReference?: string,
  ) => Promise<void> | void;
}

const OWNER_PAYMENT_PILLS: Array<{ id: PaymentMethod; label: string }> = [
  { id: 'UPI', label: 'UPI' },
  { id: 'CASH', label: 'Cash' },
  { id: 'CARD', label: 'Card' },
];

const MEMBER_PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  label: string;
  hint: string;
  icon: typeof Smartphone;
}> = [
  { id: 'UPI', label: 'UPI', hint: 'Scan club QR or pay via UPI app', icon: Smartphone },
  { id: 'CASH', label: 'Pay at Gym Desk', hint: 'Cash or reception payment', icon: Banknote },
  { id: 'CARD', label: 'Card at Desk', hint: 'Swipe at reception POS', icon: CreditCard },
];

export function CheckoutModal({
  isOpen,
  plan,
  memberName,
  gym,
  existingActiveEndDate,
  allowEditAmount = false,
  mode = 'member',
  submitting,
  onClose,
  onConfirm,
}: CheckoutModalProps) {
  const isOwnerMode = mode === 'owner';
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() =>
    isOwnerMode ? 'CASH' : 'UPI',
  );
  const [amountInput, setAmountInput] = useState(() => (plan ? String(plan.price) : ''));
  const [utrReference, setUtrReference] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [openedAt] = useState(() => Date.now());

  if (!isOpen || !plan) return null;

  const activeEnd = existingActiveEndDate ? new Date(existingActiveEndDate) : null;
  const isChained = Boolean(activeEnd && activeEnd.getTime() > openedAt);
  const startDate = isChained && activeEnd ? activeEnd : new Date(openedAt);
  const endDate = addCycleMonths(startDate, plan.billingCycle, plan.durationDays);
  const cycleLabel = getBillingCycleLabel(plan.billingCycle, plan.durationDays);
  const cycleSubtitle = getBillingCycleSubtitle(plan.billingCycle, plan.durationDays);

  const finalAmount = allowEditAmount ? Math.max(0, Number(amountInput) || 0) : plan.price;

  const savedUpiId = gym?.upiId?.trim() || '';
  const savedPayeeName = gym?.upiPayeeName?.trim() || gym?.name || 'GymSpottr Club';
  const savedQrUrl = gym?.paymentQrUrl?.trim() || '';
  const savedInstructions = gym?.paymentInstructions?.trim() || '';
  const hasDirectUpi = Boolean(savedUpiId || savedQrUrl);

  const upiPayUri = savedUpiId
    ? `upi://pay?pa=${encodeURIComponent(savedUpiId)}&pn=${encodeURIComponent(savedPayeeName)}&am=${encodeURIComponent(String(finalAmount))}&cu=INR`
    : '';

  const handleCopyUpi = async () => {
    if (!savedUpiId) return;
    try {
      await navigator.clipboard.writeText(savedUpiId);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 2500);
    } catch {
      // Ignore clipboard failure gracefully
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
      <div className="animate-toast-in my-auto w-full max-w-md rounded-2xl border border-zinc-800/80 bg-zinc-900/95 p-4 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-red-500">
              {isOwnerMode ? 'Record Payment' : 'Membership Checkout'}
            </p>
            <h3 className="font-display mt-0.5 text-xl font-extrabold uppercase italic text-white">
              {plan.name} Plan
            </h3>
            <p className="text-xs text-zinc-400">For {memberName}</p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close checkout"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white disabled:opacity-40 sm:min-h-0 sm:min-w-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Validity Summary */}
        <div className="mt-4 space-y-2.5 rounded-xl border border-zinc-800 bg-[#070709] p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">Plan Price</span>
            <span className="tabular-nums text-xl font-bold text-amber-400">
              {formatInr(plan.price)}
            </span>
          </div>

          {allowEditAmount && (
            <div className="flex items-center justify-between gap-3 border-t border-zinc-800 pt-2.5">
              <label className="text-zinc-400">Collected Amount (₹)</label>
              <input
                type="number"
                min={0}
                step="1"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="tabular-nums w-32 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-right text-sm font-medium text-white outline-none focus:border-red-600"
              />
            </div>
          )}

          <div className="space-y-1.5 border-t border-zinc-800 pt-2.5">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Billing Cycle</span>
              <span className="font-medium text-zinc-200">
                {cycleLabel} ({cycleSubtitle})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Validity Start</span>
              <span className="tabular-nums font-medium text-zinc-200">
                {startDate.toLocaleDateString('en-IN')}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">New Expiry Date</span>
              <span className="tabular-nums font-semibold text-amber-400">
                {endDate.toLocaleDateString('en-IN')}
              </span>
            </div>
            {isChained && (
              <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-300">
                {isOwnerMode
                  ? "Stacked seamlessly after the member's current active plan expires."
                  : 'Stacked seamlessly after your current active plan expires.'}
              </p>
            )}
          </div>
        </div>

        {/* Payment Method Selector */}
        <div className="mt-4 space-y-2.5">
          <p className="text-xs font-medium text-zinc-400">
            {isOwnerMode ? 'Received Via' : 'Payment Method'}
          </p>

          {isOwnerMode ? (
            <div className="grid grid-cols-3 gap-2">
              {OWNER_PAYMENT_PILLS.map((pill) => {
                const selected = paymentMethod === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => setPaymentMethod(pill.id)}
                    className={`min-h-[44px] rounded-lg border py-2 text-xs font-bold uppercase tracking-wider transition sm:min-h-0 ${
                      selected
                        ? 'border-red-600/70 bg-red-600/15 text-white'
                        : 'border-zinc-800 bg-[#070709] text-zinc-400 hover:border-red-600/40 hover:text-white'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {MEMBER_PAYMENT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const selected = paymentMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={submitting}
                      onClick={() => setPaymentMethod(opt.id)}
                      className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2.5 text-center transition sm:px-2 ${
                        selected
                          ? 'border-red-600/70 bg-red-600/10 text-white'
                          : 'border-zinc-800 bg-[#070709] text-zinc-400 hover:border-red-600/40 hover:text-zinc-200'
                      }`}
                    >
                      <Icon className={`h-4 w-4 ${selected ? 'text-red-500' : 'text-zinc-400'}`} />
                      <span className="text-[11px] font-bold leading-tight">{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Member Direct UPI Details or Desk Fallback */}
              {paymentMethod === 'UPI' ? (
                hasDirectUpi ? (
                  <div className="space-y-3 rounded-xl border border-zinc-800 bg-[#070709] p-4 text-xs">
                    <div className="flex flex-col items-center gap-3 sm:flex-row">
                      <div className="shrink-0 rounded-xl bg-white p-2">
                        {savedQrUrl ? (
                          <img
                            src={savedQrUrl}
                            alt={`${savedPayeeName} UPI QR`}
                            className="h-28 w-28 object-contain"
                          />
                        ) : (
                          <QRCodeSVG value={upiPayUri} size={112} level="M" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
                        <div>
                          <p className="text-[11px] text-zinc-400">Pay to {savedPayeeName}</p>
                          {savedUpiId && (
                            <div className="mt-1 flex items-center justify-center gap-1.5 sm:justify-start">
                              <span className="truncate font-mono text-xs font-semibold text-amber-400">
                                {savedUpiId}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopyUpi()}
                                className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:border-red-600/40 hover:text-white"
                              >
                                {copiedUpi ? (
                                  <>
                                    <Check className="h-3 w-3 text-emerald-400" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>

                        {upiPayUri && (
                          <a
                            href={upiPayUri}
                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-600/20 px-3 py-2 text-xs font-extrabold uppercase tracking-wider text-emerald-200 transition hover:bg-emerald-600/30 hover:text-white"
                          >
                            <Smartphone className="h-3.5 w-3.5" />
                            <span>Pay via UPI App</span>
                          </a>
                        )}
                      </div>
                    </div>

                    {savedInstructions && (
                      <p className="border-t border-zinc-800/80 pt-2 text-[11px] leading-relaxed text-zinc-400">
                        {savedInstructions}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs">
                    <p className="font-semibold text-amber-300">Pay at the gym desk</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-300">
                      {savedInstructions ||
                        'Online UPI details are not configured by this gym yet. Pay at the reception desk and submit this request for approval.'}
                    </p>
                  </div>
                )
              ) : (
                <div className="rounded-xl border border-zinc-800 bg-[#070709] p-3.5 text-xs">
                  <p className="font-semibold text-zinc-200">Pay at the gym desk</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                    {savedInstructions ||
                      'Complete your payment at the reception desk and submit below so the gym owner can approve and activate your pass.'}
                  </p>
                </div>
              )}

              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                  UTR / Transaction ID (optional)
                </label>
                <input
                  type="text"
                  maxLength={64}
                  value={utrReference}
                  onChange={(e) => setUtrReference(e.target.value)}
                  placeholder="e.g., 435112890456 or desk receipt ref"
                  className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3 py-2 text-base text-white placeholder-zinc-500 outline-none focus:border-red-600 sm:min-h-0 sm:text-xs"
                />
              </div>
            </>
          )}
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="min-h-[44px] rounded-lg border border-zinc-800 bg-[#070709] px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() =>
              void onConfirm(
                paymentMethod,
                finalAmount,
                !isOwnerMode ? utrReference.trim() || undefined : undefined,
              )
            }
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>
              {submitting
                ? isOwnerMode
                  ? 'Saving...'
                  : 'Submitting...'
                : isOwnerMode
                  ? `Mark as Paid (${formatInr(finalAmount)})`
                  : "I've Paid — Submit for Verification"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
