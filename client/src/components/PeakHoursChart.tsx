import { BarChart3, Clock } from 'lucide-react';
import { PeakHoursSkeletonCard } from './Skeleton.tsx';
import type { PeakHourEntry, PeakHourStatus, PeakHoursResponse, WeekdayCode } from '../types/index.ts';

interface PeakHoursChartProps {
  data: PeakHoursResponse | null;
  loading?: boolean;
}

const WEEKDAY_ORDER: WeekdayCode[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const WEEKDAY_FULL_NAMES: Record<WeekdayCode, string> = {
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
  FRI: 'Friday',
  SAT: 'Saturday',
  SUN: 'Sunday',
};
const WEEKDAY_SHORT_NAMES: Record<WeekdayCode, string> = {
  MON: 'Mon',
  TUE: 'Tue',
  WED: 'Wed',
  THU: 'Thu',
  FRI: 'Fri',
  SAT: 'Sat',
  SUN: 'Sun',
};

function formatHourShort(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  if (normalized === 0) return '12a';
  if (normalized < 12) return `${normalized}a`;
  if (normalized === 12) return '12p';
  return `${normalized - 12}p`;
}

function formatHourFull(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  if (normalized === 0) return '12 AM';
  if (normalized < 12) return `${normalized} AM`;
  if (normalized === 12) return '12 PM';
  return `${normalized - 12} PM`;
}

function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatSchedulePreview(timings: {
  isSplitShift: boolean;
  openTime: string;
  closeTime: string;
  morningOpen: string;
  morningClose: string;
  eveningOpen: string;
  eveningClose: string;
  closedDays: WeekdayCode[];
}): string {
  const closedSet = new Set(timings.closedDays);
  const openDays = WEEKDAY_ORDER.filter((d) => !closedSet.has(d));
  const closedList = WEEKDAY_ORDER.filter((d) => closedSet.has(d));

  if (openDays.length === 0) {
    return 'Closed all 7 days';
  }

  let dayRangeLabel = 'Open Daily';
  if (openDays.length === 6 && closedSet.has('SUN')) {
    dayRangeLabel = 'Mon–Sat';
  } else if (openDays.length < 7) {
    dayRangeLabel = openDays.map((d) => WEEKDAY_SHORT_NAMES[d]).join(', ');
  }

  const hoursLabel = timings.isSplitShift
    ? `${formatTime12h(timings.morningOpen)}–${formatTime12h(timings.morningClose)} & ${formatTime12h(timings.eveningOpen)}–${formatTime12h(timings.eveningClose)}`
    : `${formatTime12h(timings.openTime)}–${formatTime12h(timings.closeTime)}`;

  const closedLabel =
    closedList.length > 0
      ? ` · Closed: ${closedList.map((d) => WEEKDAY_FULL_NAMES[d]).join(', ')}`
      : '';

  return `${dayRangeLabel}: ${hoursLabel}${closedLabel}`;
}

function getBarStyle(status: PeakHourStatus): string {
  switch (status) {
    case 'PEAK':
      return 'bg-gradient-to-t from-red-700 via-red-600 to-red-400 shadow-sm shadow-red-600/35';
    case 'BUSY':
      return 'bg-gradient-to-t from-red-700 to-orange-500';
    case 'MODERATE':
      return 'bg-gradient-to-t from-amber-600 to-amber-400';
    case 'QUIET':
    default:
      return 'border border-zinc-700/80 bg-zinc-700/75';
  }
}

export function PeakHoursChart({ data, loading = false }: PeakHoursChartProps) {
  if (loading || !data) {
    return <PeakHoursSkeletonCard />;
  }

  const openHours = data.hours.filter((h) => h.isOpen);
  const firstOpen = openHours[0]?.hour ?? 6;
  const lastOpen = openHours[openHours.length - 1]?.hour ?? 21;

  const windowStart = openHours.length > 0 ? Math.max(0, Math.min(5, firstOpen)) : 6;
  const windowEnd = openHours.length > 0 ? Math.min(23, Math.max(21, lastOpen)) : 21;
  const visibleHours: PeakHourEntry[] = data.hours.filter(
    (h) => h.hour >= windowStart && h.hour <= windowEnd,
  );

  const maxObserved = Math.max(1, ...openHours.map((h) => h.avgCount));
  const scaleCeiling = Math.max(maxObserved, Math.min(data.maxCapacity, maxObserved * 1.15));

  const nonZeroOpen = openHours.filter((h) => h.avgCount > 0);
  let quietestLabel = 'All open hours quiet';
  let peakLabel = 'No rush yet';

  if (nonZeroOpen.length > 0) {
    const minVal = Math.min(...openHours.map((h) => h.avgCount));
    const quietCandidates = openHours.filter((h) => h.avgCount === minVal);
    quietestLabel = formatHourFull(quietCandidates[0]!.hour);

    const maxVal = Math.max(...nonZeroOpen.map((h) => h.avgCount));
    const peakCandidates = nonZeroOpen.filter((h) => h.avgCount >= maxVal * 0.85);
    const firstPeak = peakCandidates[0]!;
    const lastPeak = peakCandidates[peakCandidates.length - 1]!;
    peakLabel =
      peakCandidates.length > 1
        ? `${formatHourFull(firstPeak.hour).replace(/ (AM|PM)/, '')}–${formatHourFull(lastPeak.hour + 1)}`
        : `${formatHourFull(firstPeak.hour)}–${formatHourFull(firstPeak.hour + 1)}`;
  }

  const scheduleSummary = formatSchedulePreview(data.timings);

  return (
    <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-6 shadow-md transition hover:border-red-600/40">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
            <BarChart3 className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                Peak-Hour Traffic
              </h2>
              {data.isClosedToday && (
                <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Closed Today
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400">
              {data.sampleDays > 0
                ? `30-day open-day average (${data.sampleDays} day${data.sampleDays === 1 ? '' : 's'})`
                : 'Hourly crowd rhythm across configured operating hours'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-zinc-700" />
            Quiet
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
            Moderate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-red-500" />
            Busy / Peak
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm border border-zinc-700"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(135deg, rgba(63,63,70,0.45) 0 2px, transparent 2px 4px)',
              }}
            />
            Closed
          </span>
        </div>
      </div>

      {/* Bar Chart */}
      <div className="mt-4 overflow-x-auto rounded-xl border border-zinc-800/90 bg-[#070709] px-4 pb-3 pt-8">
        <div className="flex min-w-[520px] items-end gap-1.5">
          {visibleHours.map((entry) => {
            const heightPct = entry.isOpen
              ? entry.avgCount > 0
                ? Math.max(14, Math.min(100, Math.round((entry.avgCount / scaleCeiling) * 100)))
                : 10
              : 100;

            return (
              <div
                key={entry.hour}
                className="group relative flex flex-1 flex-col items-center gap-1.5"
              >
                <div className="pointer-events-none absolute -top-7 left-1/2 z-20 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] font-semibold text-white shadow-lg group-hover:block">
                  {entry.isOpen ? (
                    <span className="tabular-nums">
                      {formatHourFull(entry.hour)} · {entry.avgCount} avg · {entry.status}
                    </span>
                  ) : (
                    <span>{formatHourFull(entry.hour)} · Closed</span>
                  )}
                </div>

                <div className="flex h-32 w-full items-end justify-center">
                  {entry.isOpen ? (
                    <div
                      className={`w-full rounded-t-md transition-all duration-300 group-hover:brightness-110 ${getBarStyle(entry.status)}`}
                      style={{ height: `${heightPct}%` }}
                    />
                  ) : (
                    <div
                      className="flex h-full w-full flex-col items-center justify-end rounded-md border border-zinc-800/70 pb-1.5"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(135deg, rgba(39,39,42,0.55) 0 4px, rgba(9,9,11,0.85) 4px 8px)',
                      }}
                    >
                      <span className="text-[8px] font-bold uppercase tracking-tighter text-zinc-500">
                        Closed
                      </span>
                    </div>
                  )}
                </div>

                <span
                  className={`tabular-nums text-[10px] font-medium ${
                    entry.isOpen ? 'text-zinc-400' : 'text-zinc-600'
                  }`}
                >
                  {formatHourShort(entry.hour)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Compact Summary Strip */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800/80 bg-[#070709] px-4 py-2.5 text-xs text-zinc-300">
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 shrink-0 text-red-500" />
          <span>{scheduleSummary}</span>
        </div>
        {openHours.length > 0 && (
          <div className="tabular-nums flex flex-wrap items-center gap-x-3 gap-y-1 text-zinc-400">
            <span>
              Quietest: <strong className="text-zinc-200">{quietestLabel}</strong>
            </span>
            <span>·</span>
            <span>
              Peak: <strong className="text-red-400">{peakLabel}</strong>
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
