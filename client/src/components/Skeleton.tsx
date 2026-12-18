import type { CSSProperties } from 'react';

interface SkeletonProps {
  className?: string;
  style?: CSSProperties;
}

export function Skeleton({ className = '', style }: SkeletonProps) {
  return <div className={`animate-pulse rounded-lg bg-zinc-800/75 ${className}`} style={style} />;
}

export function GaugeSkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div
      className={`rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-6 shadow-md ${className}`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-9 rounded-lg" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-5 w-24 rounded-full" />
      </div>

      <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
        <Skeleton className="h-44 w-44 shrink-0 rounded-full" />
        <div className="w-full flex-1 space-y-3">
          <div className="space-y-2.5 rounded-xl border border-zinc-800/80 bg-[#070709] p-4">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
          <Skeleton className="h-3 w-44" />
        </div>
      </div>
    </div>
  );
}

export function StreakSkeletonCard() {
  return (
    <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-6 shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-3 w-48" />
          <Skeleton className="h-6 w-44" />
        </div>
        <Skeleton className="h-11 w-24 rounded-xl" />
      </div>
      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          <div className="space-y-4 rounded-xl border border-zinc-800/90 bg-[#070709] p-5">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <Skeleton className="h-8 w-44" />
                <Skeleton className="h-3 w-36" />
              </div>
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
            <div className="grid grid-cols-7 gap-2 pt-2">
              {Array.from({ length: 7 }).map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full" />
              ))}
            </div>
            <Skeleton className="h-8 w-full" />
          </div>
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
        <div className="space-y-3 rounded-xl border border-zinc-800/90 bg-[#070709] p-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3 w-36" />
          </div>
          <div className="grid grid-cols-7 gap-1.5 pt-2">
            {Array.from({ length: 28 }).map((_, idx) => (
              <Skeleton key={idx} className="h-8 w-full rounded-md" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function PlansAndPassSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-6 shadow-md lg:col-span-6">
        <div className="space-y-4 rounded-xl border border-zinc-800 bg-[#070709] p-5">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-7 w-40" />
            </div>
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <div className="grid grid-cols-2 gap-4 border-t border-zinc-800 pt-4">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        </div>
        <div className="flex gap-2.5">
          <Skeleton className="h-10 flex-1" />
          <Skeleton className="h-10 w-28" />
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-6 shadow-md lg:col-span-6">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-3 w-64" />
        <div className="space-y-3 pt-2">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-[#070709] p-4"
            >
              <div className="space-y-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-24" />
              </div>
              <div className="flex items-center gap-3">
                <Skeleton className="h-5 w-16" />
                <Skeleton className="h-8 w-24" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function FacilityListSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: cards }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-zinc-800 bg-[#070709] p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <Skeleton className="h-12 w-12 shrink-0" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <div className="mt-3 space-y-2">
            <Skeleton className="h-2 w-full" />
            <Skeleton className="h-1.5 w-full rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PeakHoursSkeletonCard() {
  return (
    <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-6 shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-56" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      </div>
      <div className="mt-5 flex h-36 items-end gap-2 rounded-xl border border-zinc-800 bg-[#070709] p-4">
        {[35, 65, 85, 50, 30, 15, 15, 15, 15, 45, 75, 95, 80, 40].map((pct, idx) => (
          <div key={idx} className="flex h-full flex-1 items-end">
            <Skeleton className="w-full" style={{ height: `${pct}%` }} />
          </div>
        ))}
      </div>
      <Skeleton className="mt-3 h-8 w-full rounded-xl" />
    </section>
  );
}

export function TableRowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-zinc-800/80 p-4">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-44" />
          </div>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-5 w-16 rounded-full" />
          <div className="flex gap-2">
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-7 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}
