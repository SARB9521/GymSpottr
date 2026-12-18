import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Dumbbell,
  Flame,
  Layers,
  QrCode,
  Wrench,
} from 'lucide-react';
import { CircularCrowdGauge } from '../components/CircularCrowdGauge.tsx';
import { useAuth } from '../context/AuthContext.tsx';

const HOME_FEATURES = [
  {
    icon: Activity,
    title: 'Live Crowd Gauge',
    description:
      'Animated circular attendance ring tracks headcount against club capacity with Empty, Moderate Load, and Peak Hour alerts.',
  },
  {
    icon: QrCode,
    title: 'Master QR Attendance',
    description:
      'Scan the reception QR standee with any phone camera or enter your club code manually for instant check-in and check-out.',
  },
  {
    icon: Flame,
    title: '6-Day Streak Tracker',
    description:
      'Monday through Saturday sessions ignite your red training chain while Sunday Rest Day keeps your streak protected.',
  },
  {
    icon: Wrench,
    title: 'Equipment Health & Photo Issues',
    description:
      'Snap floor photos, select machines visually, and merge duplicate complaints automatically into prioritized repair tickets.',
  },
  {
    icon: Layers,
    title: 'Owner-Controlled Plans',
    description:
      'Configure Monthly, Quarterly, and Yearly INR plans with freeze-day banks, chained renewals, and instant PDF receipts.',
  },
  {
    icon: Dumbbell,
    title: 'Fitness Coach',
    description:
      'Built-in workout and Indian nutrition assistant inside the member portal with fast starter prompts and clean guidance.',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const portalHref = user ? (user.role === 'OWNER' ? '/owner' : '/member') : '/login';

  return (
    <div className="relative text-zinc-100">
      <img
        src="/gym-hero.jpg"
        alt="Athlete gripping loaded Olympic barbell in squat rack"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full object-cover object-center opacity-40"
      />
      <div className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-b from-black/75 via-black/50 to-[#09090b]/90" />

      {/* 2-Column Hero with Visible Squat Rack & Balanced Scrim */}
      <section className="relative z-10 overflow-hidden border-b border-zinc-800/80">
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Left Column */}
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-red-600/45 bg-[#070709]/80 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-red-400 backdrop-blur-sm">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
                <span>DAY BY DAY. REPS BY REPS. NEVER SKIP.</span>
              </div>

              <h1 className="font-display text-4xl font-black uppercase italic leading-[0.95] tracking-tight text-white drop-shadow-sm sm:text-6xl">
                REAL-TIME GYM OCCUPANCY &amp; MEMBER PERFORMANCE
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-zinc-200">
                Step onto the floor prepared. Track live headcount before you leave home, scan in
                fast at reception, and protect your 6-day training streak every week.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={portalHref}
                  className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/25 transition hover:from-red-600 hover:to-red-400"
                >
                  <span>Enter Gym Portal</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-lg border border-zinc-700/80 bg-zinc-900/90 px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-zinc-100 backdrop-blur-sm transition hover:border-red-600/40 hover:text-white"
                >
                  <span>Join Now</span>
                </Link>
              </div>
            </div>

            {/* Right Column: Glowing Circular Crowd Meter & Digital Pass */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/85 p-5 shadow-2xl backdrop-blur-md transition hover:border-red-600/40">
                {/* Preview Top Bar */}
                <div className="flex items-center justify-between border-b border-zinc-800 pb-3.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                      Club Floor · Live Telemetry
                    </span>
                  </div>
                  <span className="rounded-full border border-red-600/40 bg-red-600/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-red-300">
                    MODERATE LOAD
                  </span>
                </div>

                <div className="mt-4 grid items-center gap-4 sm:grid-cols-2">
                  {/* Glowing Circular Crowd Meter */}
                  <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-800/80 bg-[#070709]/90 p-4">
                    <CircularCrowdGauge
                      activeCount={24}
                      maxCapacity={50}
                      occupancyPercent={48}
                      status="MODERATE"
                      size="sm"
                    />
                    <p className="mt-2 text-[11px] font-medium text-zinc-400">
                      48% floor density · Open racks ready
                    </p>
                  </div>

                  {/* Sample Digital Member Pass + Streak Highlight */}
                  <div className="flex h-full flex-col justify-between gap-3">
                    <div className="rounded-xl border border-zinc-800/80 bg-[#070709]/90 p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-400">Digital Pass</span>
                        <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-400">
                          ACTIVE
                        </span>
                      </div>
                      <p className="font-display mt-2 text-lg font-extrabold uppercase italic text-white">
                        Quarterly Plan
                      </p>
                      <div className="mt-2.5 space-y-1 text-[11px] text-zinc-400">
                        <div className="flex justify-between">
                          <span>Amount Paid</span>
                          <span className="tabular-nums font-semibold text-amber-400">₹3,000</span>
                        </div>
                        <div className="flex justify-between">
                          <span>6-Day Streak</span>
                          <span className="tabular-nums font-bold text-red-400">🔥 12 Days</span>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-zinc-800/80 bg-[#070709]/90 p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-zinc-200">
                          <CheckCircle2 className="h-3.5 w-3.5 text-red-500" />
                          Master QR Check-In
                        </span>
                        <span className="tabular-nums text-zinc-400">06:42 AM</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-red-600/30 bg-red-600/10 px-4 py-2.5 text-center">
                  <p className="font-display text-xs font-extrabold uppercase italic tracking-widest text-zinc-200">
                    YOUR ONLY COMPETITION IS IN THE MIRROR.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Compact 6-Card Platform Features Breakdown */}
      <section className="relative z-10 bg-[#070709]/70 backdrop-blur-[2px]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-red-500">
                PLATFORM MODULES
              </p>
              <h2 className="font-display mt-1 text-3xl font-black uppercase italic tracking-tight text-white">
                Everything Running On Your Floor
              </h2>
            </div>
            <Link
              to="/features"
              className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/90 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-zinc-200 transition hover:border-red-600/40 hover:text-white"
            >
              <span>Full Feature Specs</span>
              <ArrowRight className="h-3.5 w-3.5 text-red-500" />
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {HOME_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-6 shadow-md transition hover:border-red-600/40"
                >
                  <div className="mb-3.5 flex h-9 w-9 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="font-display text-xl font-extrabold uppercase italic tracking-wide text-white">
                    {feat.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
