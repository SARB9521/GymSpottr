import { useMemo } from 'react';
import { Activity } from 'lucide-react';
import { formatIstDateTime12h, formatIstTime12h } from '../lib/timeFormat.ts';
import { Skeleton } from './Skeleton.tsx';
import type { AttendanceLog } from '../types/index.ts';

interface RecentCheckInsListProps {
  logs: AttendanceLog[];
  loading?: boolean;
  subtitle?: string;
  emptyTitle?: string;
  emptySubtitle?: string;
  showDate?: boolean;
  className?: string;
}

function formatIstVisitTime(iso: string, includeDate: boolean): string {
  return includeDate ? formatIstDateTime12h(iso) : formatIstTime12h(iso);
}

export function RecentCheckInsList({
  logs,
  loading = false,
  subtitle = 'Latest floor visits (IST)',
  emptyTitle = 'No check-ins yet today.',
  emptySubtitle,
  showDate = false,
  className = '',
}: RecentCheckInsListProps) {
  const sortedLogs = useMemo(
    () =>
      [...logs].sort(
        (a, b) => new Date(b.checkInTime).getTime() - new Date(a.checkInTime).getTime(),
      ),
    [logs],
  );

  return (
    <section
      className={`flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6 ${className}`}
    >
      <div>
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                Recent Check-Ins
              </h2>
              <p className="text-xs text-zinc-400">{subtitle}</p>
            </div>
          </div>
          <span className="tabular-nums text-xs text-zinc-400">
            {loading ? '—' : `${sortedLogs.length} scan(s)`}
          </span>
        </div>

        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((slot) => (
              <Skeleton key={slot} className="h-12 w-full rounded-xl" />
            ))}
          </div>
        ) : sortedLogs.length === 0 ? (
          <div className="flex min-h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-[#070709]/60 p-6 text-center">
            <p className="text-xs font-semibold text-zinc-300">{emptyTitle}</p>
            {emptySubtitle && <p className="mt-1 text-[11px] text-zinc-500">{emptySubtitle}</p>}
          </div>
        ) : (
          <div className="max-h-[380px] divide-y divide-zinc-800/70 overflow-y-auto rounded-xl border border-zinc-800">
            {sortedLogs.map((log, idx) => {
              const checkInFormatted = formatIstVisitTime(log.checkInTime, showDate);
              const checkOutFormatted = log.checkOutTime
                ? formatIstVisitTime(log.checkOutTime, showDate)
                : null;

              return (
                <div
                  key={log.id}
                  className={`flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3 text-xs sm:flex-nowrap sm:gap-3 sm:px-4 ${
                    idx % 2 === 0 ? 'bg-[#070709]/85' : 'bg-zinc-900/60'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-white">
                      {log.user?.fullName ?? 'Member'}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400">
                      <span className="tabular-nums">In: {checkInFormatted}</span>
                      {checkOutFormatted ? (
                        <span className="tabular-nums text-zinc-400">Out: {checkOutFormatted}</span>
                      ) : (
                        <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                          INSIDE
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <span
                      className={`tabular-nums rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${
                        log.checkOutTime
                          ? 'bg-zinc-800 text-zinc-200'
                          : 'border border-red-500/40 bg-red-600/15 text-red-300'
                      }`}
                    >
                      {log.checkOutTime ? `${log.durationMinutes ?? 0} min` : 'Ongoing'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
