import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';

const PLANS = [
  {
    name: 'Monthly',
    price: '₹1,200',
    cycle: 'Monthly',
    subtitle: 'Billed Monthly',
    freezeAllowance: '5 freeze days',
    description: 'Monthly club access with QR check-ins and digital billing.',
    features: [
      'Unlimited Master QR check-in and check-out',
      'Live floor occupancy access',
      '5 freeze days included',
      'INR PDF payment receipt',
    ],
  },
  {
    name: 'Quarterly',
    price: '₹3,000',
    cycle: 'Quarterly',
    subtitle: 'Billed Quarterly',
    freezeAllowance: '12 freeze days',
    description: 'Quarterly membership cycle with extended travel freeze allowance.',
    features: [
      'Unlimited Master QR check-in and check-out',
      'Live floor occupancy access',
      '12 freeze days included',
      'INR PDF payment receipt',
    ],
  },
  {
    name: 'Yearly',
    price: '₹10,000',
    cycle: 'Yearly',
    subtitle: 'Billed Yearly',
    freezeAllowance: '30 freeze days',
    description: 'Full-year membership with 30 freeze days and stacked renewal support.',
    features: [
      'Unlimited Master QR check-in and check-out',
      'Live floor occupancy access',
      '30 freeze days included',
      'INR PDF payment receipt',
    ],
  },
];

export function PricingPage() {
  return (
    <div className="bg-[#070709] text-zinc-100">
      <div className="mx-auto max-w-7xl space-y-10 px-4 py-16 sm:px-6">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-red-500">
            MEMBERSHIP PLANS
          </p>
          <h1 className="font-display text-3xl font-black uppercase italic tracking-tight text-white sm:text-5xl">
            Standard membership cycles in INR.
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            Every club starts with these three billing cycles. Renewals chain seamlessly from active
            expiry dates and generate PDF receipts.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className="flex flex-col justify-between rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-6 shadow-md transition hover:border-red-600/40"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-extrabold uppercase italic text-white">
                    {plan.name}
                  </h2>
                  <span className="rounded-md border border-red-600/40 bg-red-600/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-300">
                    {plan.cycle}
                  </span>
                </div>

                <div className="mt-4 flex items-baseline gap-2">
                  <span className="tabular-nums text-3xl font-bold text-white">
                    {plan.price}
                  </span>
                  <span className="text-xs text-zinc-400">INR · {plan.subtitle}</span>
                </div>

                <p className="mt-2 text-xs font-semibold text-amber-400">{plan.freezeAllowance}</p>
                <p className="mt-3 text-xs leading-relaxed text-zinc-400">{plan.description}</p>

                <ul className="mt-5 space-y-2.5 border-t border-zinc-800 pt-5 text-xs text-zinc-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to="/register"
                className="mt-6 inline-flex w-full items-center justify-center rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400"
              >
                Join Now
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
