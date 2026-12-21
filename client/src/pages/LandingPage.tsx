import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  Layers,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { CircularCrowdGauge } from '../components/CircularCrowdGauge.tsx';
import { useAuth } from '../context/AuthContext.tsx';

type RoleTab = 'MEMBER' | 'OWNER';

const MEMBER_FEATURES = [
  {
    icon: Activity,
    title: 'Live Floor Occupancy',
    description:
      'Check the real-time 240-degree crowd gauge before leaving home so you always know if the floor is quiet, moderate, or at peak load.',
  },
  {
    icon: QrCode,
    title: 'Digital QR Pass & Check-In',
    description:
      'Scan the gym reception standee with your phone camera or enter your club code manually for instant entry and exit tracking.',
  },
  {
    icon: Flame,
    title: '6-Day Streak Calendar',
    description:
      'Light up Monday through Saturday sessions in racing red while Sunday stays protected as your scheduled Rest Day.',
  },
  {
    icon: Sparkles,
    title: 'AI Fitness Coach',
    description:
      'Powered by Gemini inside your member portal for clean workout splits, form guidance, Indian high-protein nutrition, and an inline BMI calculator.',
  },
  {
    icon: Wrench,
    title: 'Complaints & Floor Issues',
    description:
      'Submit equipment, facility, or general gym issues with optional floor photos—duplicate reports merge automatically and you can track live Open, In Progress, and Resolved status.',
  },
  {
    icon: Clock,
    title: 'Peak-Hour Traffic & Shift Rules',
    description:
      'Check hourly crowd charts before training, follow club split-shift AM/PM hours and weekly closed days, and rely on automatic shift-end checkouts.',
  },
];

const OWNER_FEATURES = [
  {
    icon: Clock,
    title: 'Workspace & Split-Shift Timings',
    description:
      'Configure continuous hours or split morning and evening shifts along with custom weekly closed days for your club schedule.',
  },
  {
    icon: ShieldCheck,
    title: 'Live Floor & Auto-Reset',
    description:
      'Monitor active members on the floor in real time with automatic 3-hour session timeouts and a clean end-of-day reset at closing.',
  },
  {
    icon: BarChart3,
    title: 'Peak-Hour Analytics',
    description:
      'Review 30-day hourly attendance bars calibrated to your gym capacity and shift timings to spot quiet windows and rush hours.',
  },
  {
    icon: UserCheck,
    title: 'Role-Based Member Access',
    description:
      'Separate Member and Owner portals with active plan verification, freeze-day tracking, and streamlined desk check-ins.',
  },
  {
    icon: ShieldAlert,
    title: 'Complaint Triage & Resolution',
    description:
      'View member complaints sorted by AI severity and priority score, review attached floor photos, and update tickets to In Progress or Resolved from your dashboard.',
  },
  {
    icon: Layers,
    title: 'Custom Membership Plans',
    description:
      'Choose, create, and customize your own Monthly, Quarterly, or Yearly plans in ₹ INR with tailored freeze-day limits and Active or Hidden visibility controls.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    icon: QrCode,
    title: 'Scan Digital QR Pass',
    description:
      'Point your phone camera at the reception QR standee or enter the gym code to verify your active pass.',
  },
  {
    step: '02',
    icon: Activity,
    title: 'Live Floor Count Updates',
    description:
      'Your check-in immediately updates the live floor occupancy gauge so members and owners see real-time capacity.',
  },
  {
    step: '03',
    icon: BarChart3,
    title: 'Streak & Peak Data Logged',
    description:
      'Your 6-day training streak advances automatically while anonymous hourly totals sharpen your gym peak-hour chart.',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const [activeRole, setActiveRole] = useState<RoleTab>('MEMBER');
  const portalHref = user ? (user.role === 'OWNER' ? '/owner' : '/member') : '/login';
  const activeFeatures = activeRole === 'MEMBER' ? MEMBER_FEATURES : OWNER_FEATURES;

  return (
    <div className="relative bg-[#070709] text-zinc-100">
      {/* 2-Column Full-Viewport Hero with Smooth Bottom Fade */}
      <section className="relative z-10 flex min-h-[calc(100dvh-64px)] items-center overflow-hidden bg-[#070709]">
        <img
          src="/gym-hero.jpg"
          alt="Athlete gripping loaded Olympic barbell in squat rack"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-45"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/75 via-black/40 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-b from-transparent via-black/45 to-[#070709]"
        />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-3.5 py-8 sm:px-6 sm:py-10 lg:py-20">
          <div className="grid items-center gap-8 sm:gap-12 lg:grid-cols-12">
            {/* Left Column */}
            <div className="space-y-5 sm:space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-red-600/45 bg-[#070709]/80 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-red-400 backdrop-blur-sm">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
                <span>DAY BY DAY. REPS BY REPS. NEVER SKIP.</span>
              </div>

              <h1 className="font-display text-3xl font-black uppercase italic leading-[0.95] tracking-tight text-white drop-shadow-sm sm:text-5xl lg:text-6xl">
                REAL-TIME GYM OCCUPANCY &amp; MEMBER PERFORMANCE
              </h1>

              <p className="max-w-lg text-sm leading-relaxed text-zinc-200 sm:text-base">
                Step onto the floor prepared. Track live headcount before you leave home, scan in
                fast at reception, and protect your 6-day training streak every week.
              </p>

              <div className="flex flex-col flex-wrap gap-3 pt-1 sm:flex-row sm:items-center">
                <Link
                  to={portalHref}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/25 transition hover:from-red-600 hover:to-red-400 sm:w-auto"
                >
                  <span>Enter Gym Portal</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/register"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-700/80 bg-zinc-900/90 px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-zinc-100 backdrop-blur-sm transition hover:border-red-600/40 hover:text-white sm:w-auto"
                >
                  <span>Join Now</span>
                </Link>
              </div>
            </div>

            {/* Right Column: Glowing Circular Crowd Meter & Digital Pass */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/85 p-4 shadow-2xl backdrop-blur-md transition hover:border-red-600/40 sm:p-5">
                {/* Preview Top Bar */}
                <div className="flex items-center justify-between border-b border-zinc-800 pb-3.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                      Club Floor · Live Telemetry
                    </span>
                  </div>
                  <span className="rounded-full border border-red-600/40 bg-red-600/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-red-300">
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
                        <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-400">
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

      {/* Role-Based Features Toggle */}
      <section className="relative z-10 bg-[#070709]">
        <div className="mx-auto max-w-7xl px-3.5 py-12 sm:px-6 sm:py-20">
          <div className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-red-500">
                ROLE-BASED WORKFLOWS
              </p>
              <h2 className="font-display mt-1 text-3xl font-black uppercase italic tracking-tight text-white">
                Built For Both Sides Of The Floor
              </h2>
            </div>

            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <div
                role="tablist"
                aria-label="Select role features"
                className="grid grid-cols-2 rounded-xl border border-zinc-800 bg-zinc-950/90 p-1 sm:inline-flex"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeRole === 'MEMBER'}
                  onClick={() => setActiveRole('MEMBER')}
                  className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition ${
                    activeRole === 'MEMBER'
                      ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 text-white shadow-md shadow-red-700/20'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  For Members
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeRole === 'OWNER'}
                  onClick={() => setActiveRole('OWNER')}
                  className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition ${
                    activeRole === 'OWNER'
                      ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 text-white shadow-md shadow-red-700/20'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  For Gym Owners
                </button>
              </div>

              <Link
                to="/features"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/90 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-200 transition hover:border-red-600/40 hover:text-white sm:w-auto"
              >
                <span>Full Feature Specs</span>
                <ArrowRight className="h-3.5 w-3.5 text-red-500" />
              </Link>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {activeFeatures.map((feat, idx) => {
              const Icon = feat.icon;
              const spanFullRow =
                activeFeatures.length % 2 === 1 && idx === activeFeatures.length - 1;
              return (
                <div
                  key={feat.title}
                  className={`rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6 ${
                    spanFullRow ? 'sm:col-span-2' : ''
                  }`}
                >
                  <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-2xl font-extrabold uppercase italic tracking-wide text-white">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works: 3-Step Daily Flow */}
      <section className="relative z-10 bg-[#070709]">
        <div className="mx-auto max-w-7xl px-3.5 py-12 sm:px-6 sm:py-16">
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-red-500">
              HOW IT WORKS
            </p>
            <h2 className="font-display mt-1 text-3xl font-black uppercase italic tracking-tight text-white">
              Three Steps Every Session
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="relative rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span className="font-display text-3xl font-black italic tracking-tight text-red-500 tabular-nums">
                      {item.step}
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-700/80 bg-zinc-800/70 text-zinc-200">
                      <Icon className="h-4 w-4 text-red-400" />
                    </div>
                  </div>
                  <h3 className="font-display text-xl font-extrabold uppercase italic tracking-wide text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* AI Fitness Coach Spotlight */}
      <section className="relative z-10 bg-[#070709]">
        <div className="mx-auto max-w-7xl px-3.5 py-12 sm:px-6 sm:py-20">
          <div className="grid items-center gap-6 rounded-2xl border border-red-500/25 bg-zinc-900/90 p-4 shadow-xl shadow-red-950/20 sm:gap-8 sm:p-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-red-400">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Powered by Gemini</span>
              </div>

              <h2 className="font-display text-3xl font-black uppercase italic tracking-tight text-white sm:text-4xl">
                AI Fitness Coach Inside Every Member Pass
              </h2>

              <p className="max-w-xl text-sm leading-relaxed text-zinc-400">
                Ask for a 6-day muscle gain split, Indian high-protein meal ideas, or plateau-breaking cues right inside your dashboard alongside a compact BMI calculator.
              </p>

              <div className="pt-1">
                <Link
                  to="/register"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 sm:w-auto"
                >
                  <span>Create Member Account</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/90 shadow-lg">
                <div className="flex items-center justify-between border-b border-zinc-800/90 bg-zinc-900/90 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-red-700 to-red-500 text-white">
                      <Dumbbell className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-wider text-white">
                        GymSpottr Coach
                      </p>
                      <p className="text-[11px] text-zinc-400">Training &amp; Nutrition</p>
                    </div>
                  </div>
                  <span className="rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-400">
                    Live Q&amp;A
                  </span>
                </div>

                <div className="space-y-3.5 p-4 text-xs sm:text-sm">
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-gradient-to-r from-red-700 to-red-600 px-4 py-2.5 font-medium text-white shadow-sm">
                      How should I structure a 6-day push pull legs split for hypertrophy?
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-red-500/30 bg-red-500/15 text-red-400">
                      <Sparkles className="h-3.5 w-3.5" />
                    </div>
                    <div className="max-w-[90%] space-y-1.5 rounded-2xl rounded-bl-sm border border-zinc-700/70 bg-zinc-800/85 px-4 py-3 leading-relaxed text-zinc-100">
                      <p>
                        Run Push, Pull, Legs twice per week (Mon–Sat) and keep Sunday as your protected Rest Day:
                      </p>
                      <p className="text-zinc-300">
                        1. Mon &amp; Thu (Push): Bench press, overhead press, dips, and lateral raises.
                      </p>
                      <p className="text-zinc-300">
                        2. Tue &amp; Fri (Pull): Weighted pull-ups, barbell rows, face pulls, and curls.
                      </p>
                      <p className="text-zinc-300">
                        3. Wed &amp; Sat (Legs): Back squats, RDLs, leg press, and standing calf raises.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA Band */}
      <section className="relative z-10 bg-[#070709]">
        <div className="mx-auto max-w-7xl px-3.5 py-12 sm:px-6 sm:py-16">
          <div className="relative overflow-hidden rounded-2xl border border-red-600/35 bg-zinc-900/90 px-4 py-8 text-center shadow-xl shadow-red-950/25 sm:px-10 sm:py-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-0 h-32 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-600/20 blur-3xl"
            />
            <div className="relative mx-auto max-w-2xl space-y-4">
              <h2 className="font-display text-3xl font-black uppercase italic tracking-tight text-white sm:text-4xl">
                Ready to Upgrade Your Gym Floor?
              </h2>
              <p className="text-sm leading-relaxed text-zinc-300">
                Live floor occupancy, zero-fee direct UPI billing, and smart split-shift check-ins
                — built for modern Indian gyms.
              </p>
              <div className="flex flex-col items-stretch justify-center gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  to={portalHref}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/25 transition hover:from-red-600 hover:to-red-400 sm:w-auto"
                >
                  <span>Open Portal</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-700/80 bg-[#070709]/90 px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-zinc-100 transition hover:border-red-600/40 hover:text-white sm:w-auto"
                >
                  <span>Contact Us</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
