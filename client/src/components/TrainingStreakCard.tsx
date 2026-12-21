import { Flame, Trophy } from 'lucide-react';
import { StreakSkeletonCard } from './Skeleton.tsx';
import type { AttendanceStreakResponse } from '../types/index.ts';

interface TrainingStreakCardProps {
  streak: AttendanceStreakResponse | null;
  loading?: boolean;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Minimalist inline SVG coffee cup icon for Sunday Rest Day. */
function CoffeeCupIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M17 8h1.5a3 3 0 0 1 0 6H17" />
      <path d="M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z" />
      <path d="M8 3v2" />
      <path d="M12 3v2" />
    </svg>
  );
}

export function TrainingStreakCard({ streak, loading = false }: TrainingStreakCardProps) {
  if (loading || !streak) {
    return <StreakSkeletonCard />;
  }

  const checkedSet = new Set(streak.checkedInDates);
  const [yearStr, monthStr] = streak.todayKey.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const firstWeekdayMonStart = (new Date(Date.UTC(year, monthIndex, 1)).getUTCDay() + 6) % 7;

  const calendarCells: Array<{ day: number | null; dateKey: string | null; isSunday: boolean }> =
    [];
  for (let i = 0; i < firstWeekdayMonStart; i++) {
    calendarCells.push({ day: null, dateKey: null, isSunday: false });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const dd = String(day).padStart(2, '0');
    const mm = String(monthIndex + 1).padStart(2, '0');
    const dateKey = `${year}-${mm}-${dd}`;
    const isSunday = new Date(Date.UTC(year, monthIndex, day)).getUTCDay() === 0;
    calendarCells.push({ day, dateKey, isSunday });
  }

  const weeklyMonSatCount = streak.weekDays.filter((d) => !d.isRestDay && d.checkedIn).length;

  return (
    <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-red-500">
            DONT BREAK THE CHAIN. BUILD THE STREAK.
          </p>
          <h2 className="font-display mt-1 text-2xl font-black uppercase italic tracking-tight text-white">
            YOUR TRAINING STREAK
          </h2>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-red-600/40 bg-red-600/10 px-3.5 py-2">
          <Trophy className="h-4 w-4 text-amber-400" />
          <div className="text-right">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Best Run
            </p>
            <p className="tabular-nums text-xs font-extrabold text-white">
              {streak.longestStreak} Days
            </p>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        {/* Left: Hero Streak Counter + 6-Day Active Target + Sunday Rest Icon */}
        <div className="flex flex-col justify-between space-y-4 lg:col-span-6">
          <div className="rounded-xl border border-zinc-800/90 bg-[#070709] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <p className="tabular-nums text-2xl font-black tracking-tight text-white sm:text-4xl">
                  🔥 {streak.currentStreak} {streak.currentStreak === 1 ? 'Day' : 'Days'} Streak
                </p>
                <p className="mt-1 text-xs font-extrabold uppercase tracking-widest text-red-400">
                  KEEP THE FIRE BURNING
                </p>
              </div>
              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider ${
                  streak.checkedInToday
                    ? 'border-red-500/45 bg-red-600/20 text-red-300'
                    : streak.isSundayRestToday
                      ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                      : 'border-amber-500/35 bg-amber-500/10 text-amber-400'
                }`}
              >
                {streak.checkedInToday
                  ? 'CHECKED IN TODAY'
                  : streak.isSundayRestToday
                    ? 'REST DAY'
                    : 'SCAN TODAY'}
              </span>
            </div>

            {/* 6-Day Active Target (Mon-Sat) + Sunday Rest Slot */}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                <span>6-Day Weekly Target (Mon – Sat)</span>
                <span className="tabular-nums text-zinc-300">
                  {weeklyMonSatCount} / 6 Active Days
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-2">
                {streak.weekDays.map((day, index) => {
                  const isSunday = Boolean(day.isRestDay ?? index === 6);

                  if (isSunday) {
                    return (
                      <div
                        key={day.date}
                        title={`${day.date} · Sunday Rest Day`}
                        className={`flex flex-col items-center justify-center rounded-lg border py-2 transition ${
                          day.checkedIn
                            ? 'border-red-500 bg-gradient-to-b from-red-600 to-red-700 text-white shadow-md shadow-red-700/30'
                            : day.isToday
                              ? 'border-amber-500/60 bg-amber-500/10 text-amber-300'
                              : 'border-zinc-800 bg-zinc-900/80 text-amber-400/90'
                        }`}
                      >
                        <span className="text-[11px] font-extrabold">{day.label}</span>
                        <CoffeeCupIcon className="mt-1 h-3.5 w-3.5" />
                      </div>
                    );
                  }

                  return (
                    <div
                      key={day.date}
                      title={day.date}
                      className={`flex flex-col items-center justify-center rounded-lg border py-2 transition ${
                        day.checkedIn
                          ? 'border-red-500 bg-gradient-to-b from-red-600 to-red-700 text-white shadow-md shadow-red-700/30'
                          : day.isToday
                            ? 'border-amber-500/60 bg-zinc-900 text-amber-300'
                            : 'border-zinc-800 bg-zinc-900/60 text-zinc-500'
                      }`}
                    >
                      <span className="text-[11px] font-extrabold">{day.label}</span>
                      <span
                        className={`mt-1.5 h-1.5 w-1.5 rounded-full ${
                          day.checkedIn
                            ? 'bg-amber-300'
                            : day.isToday
                              ? 'animate-pulse bg-amber-400'
                              : 'bg-zinc-700'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/60 px-3 py-2 text-[11px] text-zinc-300">
                <CoffeeCupIcon className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>Sunday Rest Day — your streak stays protected.</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-600/30 bg-red-600/10 px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5">
              <Flame className="h-4 w-4 shrink-0 text-red-500" />
              <p className="font-semibold text-zinc-100">
                {streak.daysToMilestone} more {streak.daysToMilestone === 1 ? 'day' : 'days'} to hit
                your {streak.nextMilestone}-day streak goal!
              </p>
            </div>
            <span className="tabular-nums shrink-0 font-bold text-amber-400">
              {streak.totalCheckInsLast30Days} / 30d
            </span>
          </div>
        </div>

        {/* Right: Compact Monthly Streak Calendar */}
        <div className="rounded-xl border border-zinc-800/90 bg-[#070709] p-3.5 sm:p-4 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-white">
              {MONTH_NAMES[monthIndex]} {year}
            </span>
            <span className="flex items-center gap-2 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <CoffeeCupIcon className="h-3 w-3 text-amber-400" />
                Rest Day
              </span>
              <span>·</span>
              <span>Red = Check-In</span>
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase text-zinc-500">
            <span>M</span>
            <span>T</span>
            <span>W</span>
            <span>T</span>
            <span>F</span>
            <span>S</span>
            <span className="text-amber-400/80">S</span>
          </div>

          <div className="mt-2 grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.dateKey) {
                return <div key={`empty-${idx}`} className="h-8 rounded-md bg-transparent" />;
              }
              const isChecked = checkedSet.has(cell.dateKey);
              const isToday = cell.dateKey === streak.todayKey;

              return (
                <div
                  key={cell.dateKey}
                  title={cell.isSunday ? `${cell.dateKey} (Rest Day)` : cell.dateKey}
                  className={`relative flex h-8 items-center justify-center rounded-md border text-[11px] font-semibold tabular-nums transition ${
                    isChecked
                      ? 'border-red-500/80 bg-gradient-to-br from-red-700 to-red-600 text-white shadow-sm shadow-red-700/25'
                      : cell.isSunday
                        ? isToday
                          ? 'border-amber-500/60 bg-amber-500/10 text-amber-300'
                          : 'border-zinc-800/80 bg-zinc-900/80 text-zinc-400'
                        : isToday
                          ? 'border-amber-500/60 bg-zinc-900 text-amber-300'
                          : 'border-zinc-800/70 bg-zinc-900/50 text-zinc-400'
                  }`}
                >
                  <span>{cell.day}</span>
                  {cell.isSunday && !isChecked && (
                    <CoffeeCupIcon className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 text-amber-400/80" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
