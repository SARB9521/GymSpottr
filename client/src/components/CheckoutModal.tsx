import { useState } from 'react';
import { Banknote, CreditCard, ShieldCheck, Smartphone, X } from 'lucide-react';
import {
  addCycleMonths,
  formatInr,
  getBillingCycleLabel,
  getBillingCycleSubtitle,
} from '../lib/format.ts';
import type { MembershipPlan, PaymentMethod } from '../types/index.ts';

interface CheckoutModalProps {
  isOpen: boolean;
  plan: MembershipPlan | null;
  memberName: string;
  existingActiveEndDate?: string | null;
  allowEditAmount?: boolean;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (paymentMethod: PaymentMethod, amountPaid: number) => Promise<void> | void;
}

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  label: string;
  hint: string;
  icon: typeof Smartphone;
}> = [
  { id: 'UPI', label: 'UPI', hint: 'GPay / PhonePe / Paytm', icon: Smartphone },
  { id: 'CARD', label: 'Debit / Credit Card', hint: 'Visa / Mastercard / RuPay', icon: CreditCard },
  { id: 'CASH', label: 'Pay at Gym Desk', hint: 'Cash or Desk POS', icon: Banknote },
];

export function CheckoutModal({
  isOpen,
  plan,
  memberName,
  existingActiveEndDate,
  allowEditAmount = false,
  submitting,
  onClose,
  onConfirm,
}: CheckoutModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [amountInput, setAmountInput] = useState(() => (plan ? String(plan.price) : ''));
  const [openedAt] = useState(() => Date.now());

  if (!isOpen || !plan) return null;

  const activeEnd = existingActiveEndDate ? new Date(existingActiveEndDate) : null;
  const isChained = Boolean(activeEnd && activeEnd.getTime() > openedAt);
  const startDate = isChained && activeEnd ? activeEnd : new Date(openedAt);
  const endDate = addCycleMonths(startDate, plan.billingCycle, plan.durationDays);
  const cycleLabel = getBillingCycleLabel(plan.billingCycle, plan.durationDays);
  const cycleSubtitle = getBillingCycleSubtitle(plan.billingCycle, plan.durationDays);

  const finalAmount = allowEditAmount
    ? Math.max(0, Number(amountInput) || 0)
    : plan.price;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="animate-toast-in w-full max-w-md rounded-2xl border border-zinc-800/80 bg-zinc-900/95 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-red-500">
              Membership Checkout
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
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white disabled:opacity-40"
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
                Stacked seamlessly after your current active plan expires.
              </p>
            )}
          </div>
        </div>

        {/* Payment Method Selector */}
        <div className="mt-4 space-y-2">
          <p className="text-xs font-medium text-zinc-400">Payment Method</p>
          <div className="grid gap-2">
            {PAYMENT_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const selected = paymentMethod === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={submitting}
                  onClick={() => setPaymentMethod(opt.id)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                    selected
                      ? 'border-red-600/70 bg-red-600/10 text-white'
                      : 'border-zinc-800 bg-[#070709] text-zinc-300 hover:border-red-600/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      className={`h-4 w-4 ${selected ? 'text-red-500' : 'text-zinc-400'}`}
                    />
                    <div>
                      <p className="text-xs font-medium">{opt.label}</p>
                      <p className="text-[11px] text-zinc-500">{opt.hint}</p>
                    </div>
                  </div>
                  <span
                    className={`h-3.5 w-3.5 rounded-full border ${
                      selected
                        ? 'border-red-400 bg-red-600'
                        : 'border-zinc-600 bg-transparent'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-zinc-800 bg-[#070709] px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void onConfirm(paymentMethod, finalAmount)}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>
              {submitting ? 'Processing...' : `Confirm & Pay ${formatInr(finalAmount)}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
