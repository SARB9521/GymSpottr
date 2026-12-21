import { ShieldCheck, Target, Users } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="bg-[#070709] text-zinc-100">
      <div className="mx-auto max-w-7xl space-y-10 px-3.5 py-10 sm:space-y-12 sm:px-6 sm:py-16">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-red-500">
            YOUR ONLY COMPETITION IS IN THE MIRROR.
          </p>
          <h1 className="font-display text-3xl font-black uppercase italic tracking-tight text-white sm:text-5xl">
            Operational discipline for modern Indian gyms.
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            GymSpottr replaces front-desk paper registers, guesswork around peak-hour crowding, and
            scattered equipment repair logs with one focused workspace for owners and members.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6">
            <div className="mb-3.5 flex h-9 w-9 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
              <Target className="h-4 w-4" />
            </div>
            <h2 className="font-display text-lg font-extrabold uppercase italic text-white">
              Predictable Floor Traffic
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Live occupancy counts update as members scan in and out, helping everyone plan
              sessions without crowding.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6">
            <div className="mb-3.5 flex h-9 w-9 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <h2 className="font-display text-lg font-extrabold uppercase italic text-white">
              Consolidated Maintenance
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Similar equipment complaints merge into a single prioritized ticket so technicians fix
              high-impact faults first.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6">
            <div className="mb-3.5 flex h-9 w-9 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
              <Users className="h-4 w-4" />
            </div>
            <h2 className="font-display text-lg font-extrabold uppercase italic text-white">
              Transparent INR Billing
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Renewals extend cleanly from existing expiry dates, track freeze days fairly, and
              export structured PDF receipts.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
