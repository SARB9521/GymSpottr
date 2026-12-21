import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Layers } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

const STARTER_PLANS = [
  {
    name: 'Monthly',
    price: '₹1,200',
    subtitle: 'Billed Monthly',
    freezeAllowance: '5 freeze days',
    description: 'Flexible monthly club access with QR check-ins and digital billing.',
    features: [
      'Unlimited Master QR check-in and check-out',
      'Live floor occupancy access',
      'Customizable ₹ price & freeze-day bank',
      'INR PDF payment receipt',
    ],
  },
  {
    name: 'Quarterly',
    price: '₹3,000',
    subtitle: 'Billed Quarterly',
    freezeAllowance: '12 freeze days',
    description: 'Quarterly membership cycle with extended travel freeze allowance.',
    features: [
      'Unlimited Master QR check-in and check-out',
      'Live floor occupancy access',
      'Customizable ₹ price & freeze-day bank',
      'INR PDF payment receipt',
    ],
  },
  {
    name: 'Yearly',
    price: '₹10,000',
    subtitle: 'Billed Yearly',
    freezeAllowance: '30 freeze days',
    description: 'Full-year membership with 30 freeze days and stacked renewal support.',
    features: [
      'Unlimited Master QR check-in and check-out',
      'Live floor occupancy access',
      'Customizable ₹ price & freeze-day bank',
      'INR PDF payment receipt',
    ],
  },
];

export function PricingPage() {
  const { user } = useAuth();
  const isOwner = user?.role === 'OWNER';
  const isMember = user?.role === 'MEMBER';

  return (
    <div className="bg-[#070709] text-zinc-100">
      <div className="mx-auto max-w-7xl space-y-8 px-3.5 py-10 sm:space-y-10 sm:px-6 sm:py-16">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-red-500">
              OWNER-CONTROLLED PLANS
            </p>
            <h1 className="font-display text-3xl font-black uppercase italic tracking-tight text-white sm:text-5xl">
              Flexible membership plans in INR.
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400">
              Every gym owner can choose, create, and customize their own plans—setting custom plan
              names, ₹ prices, Monthly, Quarterly, or Yearly billing cycles, and freeze-day
              allowances—or start right away with the default templates below.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            {isOwner ? (
              <Link
                to="/owner/members"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 sm:w-auto"
              >
                <span>Customize My Club Plans</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : isMember ? (
              <Link
                to="/member/pass"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 sm:w-auto"
              >
                <span>View My Club&apos;s Plans</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register?role=OWNER"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 sm:w-auto"
                >
                  <span>Create Owner Account</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to="/register?role=MEMBER"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/90 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-200 transition hover:border-red-600/40 hover:text-white sm:w-auto"
                >
                  <span>Join As Member</span>
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Owner Customization Callout */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-5 shadow-md sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold uppercase italic tracking-wide text-white">
                Owners Choose &amp; Customize Every Plan
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                Add custom tiers (like Student Monthly or Half-Yearly), change ₹ pricing anytime,
                adjust freeze days, or toggle plans Active / Hidden from your Owner Command Desk.
                Active plans sync instantly to your members&apos; Pass &amp; Billing portal.
              </p>
              <p className="mt-1.5 text-xs font-medium text-emerald-400">
                Zero-commission direct UPI payments — members pay straight to your gym&apos;s UPI QR.
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-400">
            Starter Templates Below
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {STARTER_PLANS.map((plan) => (
            <div
              key={plan.name}
              className="flex flex-col justify-between rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6"
            >
              <div>
                <h2 className="font-display text-xl font-extrabold uppercase italic text-white">
                  {plan.name}
                </h2>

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
                to={
                  isOwner
                    ? '/owner/members'
                    : isMember
                      ? '/member/pass'
                      : '/register'
                }
                className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400"
              >
                {isOwner
                  ? 'Manage Plans In Dashboard'
                  : isMember
                    ? 'Open Pass & Billing'
                    : 'Join Now'}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
