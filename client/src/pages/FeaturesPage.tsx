import { QRCodeSVG } from 'qrcode.react';
import {
  Activity,
  CheckCircle2,
  CreditCard,
  Dumbbell,
  QrCode,
  ShieldCheck,
  Wrench,
} from 'lucide-react';

export function FeaturesPage() {
  return (
    <div className="bg-[#070709] text-zinc-100">
      <div className="mx-auto max-w-7xl space-y-10 px-3.5 py-10 sm:space-y-12 sm:px-6 sm:py-16">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-red-500">
            DONT BREAK THE CHAIN. BUILD THE STREAK.
          </p>
          <h1 className="font-display text-3xl font-black uppercase italic tracking-tight text-white sm:text-5xl">
            Built for relentless gym floors.
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            GymSpottr pairs member attendance streaks and live floor occupancy with owner billing,
            QR access, and equipment triage.
          </p>
        </div>

        {/* Visual Product Previews */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-400">
                <Activity className="h-4 w-4" /> Member Portal
              </span>
              <span className="tabular-nums text-xs text-zinc-400">24 / 50 Active</span>
            </div>
            <h2 className="font-display mt-3 text-xl font-extrabold uppercase italic text-white">
              Live Floor Occupancy &amp; Streak Tracker
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Attendance scans update the circular gauge every 20 seconds and mark checked-in days
              on your 30-day streak calendar.
            </p>

            <div className="mt-5 rounded-xl border border-zinc-800/80 bg-[#070709] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">Floor Density</span>
                <span className="tabular-nums font-bold text-red-400">48% · MODERATE LOAD</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                <div className="h-full w-[48%] rounded-full bg-gradient-to-r from-red-700 via-red-600 to-amber-500" />
              </div>
              <p className="mt-2 text-[11px] text-zinc-400">
                Supports webcam scanning and manual entry of the club’s Master QR code.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-400">
                <QrCode className="h-4 w-4" /> Owner Desk
              </span>
              <span className="font-mono text-xs text-zinc-400">GYM-8K2M9Q</span>
            </div>
            <h2 className="font-display mt-3 text-xl font-extrabold uppercase italic text-white">
              Deep-Link Master QR Standee
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              The desk standee encodes a direct scan URL so native smartphone cameras open
              check-in immediately.
            </p>

            <div className="mt-5 flex flex-col items-start gap-4 rounded-xl border border-zinc-800/80 bg-[#070709] p-4 sm:flex-row sm:items-center sm:gap-5">
              <div className="rounded-lg bg-white p-2">
                <QRCodeSVG value="https://gymspottr.app/scan?code=GYM-8K2M9Q" size={76} />
              </div>
              <div className="space-y-1 text-xs">
                <p className="font-medium text-zinc-200">Print-ready vector standee</p>
                <p className="text-zinc-400">
                  Unauthenticated scans redirect to sign-in and return automatically to complete
                  check-in.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Workspace Breakdown */}
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-red-500" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                Owner Command Center
              </h3>
            </div>
            <ul className="space-y-2.5 text-xs text-zinc-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                <span>
                  Live circular occupancy gauge, active member count, and INR revenue KPIs
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                <span>
                  Owner-controlled Monthly, Quarterly, and Yearly plan cycles with chained renewals
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                <span>
                  Direct UPI payments (0% gateway fees) with QR upload, UTR verification, and
                  one-click approval
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                <span>
                  Split-shift hours &amp; closed days with automated check-in blocking and
                  shift-end/day-end checkouts
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                <span>
                  Peak-hour traffic analytics and one-click CSV backups (members &amp; check-ins)
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                <span>
                  Equipment QR inventory, visual photo previews, and AI-sorted complaint triage
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-red-500" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                Member Portal
              </h3>
            </div>
            <ul className="space-y-2.5 text-xs text-zinc-300">
              <li className="flex items-start gap-2">
                <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                <span>
                  Live 240° crowd occupancy gauge &amp; 30-day peak-hour traffic chart synced to
                  club shift timings
                </span>
              </li>
              <li className="flex items-start gap-2">
                <QrCode className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                <span>
                  Instant Master QR check-in/out (camera scanner or native deep-link) with visit
                  duration &amp; history
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                <span>
                  6-Day Training Streak Calendar with Sunday Rest Day &amp; streak milestones
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                <span>
                  Digital pass with live pass status &amp; expiry countdown, direct UPI renewals,
                  freeze-day tracking, and INR PDF receipts
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                <span>
                  Visual equipment picker with floor photo uploads, duplicate-merged issue
                  reporting, and upvotes
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Dumbbell className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                <span>
                  Built-in Fitness Coach for workout programming, nutrition queries, and BMI metrics
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
