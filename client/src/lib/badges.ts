import type {
  ComplaintSeverity,
  ComplaintStatus,
  EquipmentStatus,
  SubscriptionStatus,
} from '../types/index.ts';

export function getCrowdBadge(
  status: 'QUIET' | 'MODERATE' | 'BUSY' | 'FULL',
  _activeCount = 1,
): {
  label: 'QUIET' | 'MODERATE LOAD' | 'BUSY' | 'PEAK HOUR';
  classes: string;
  strokeStart: string;
  strokeEnd: string;
} {
  if (status === 'FULL') {
    return {
      label: 'PEAK HOUR',
      classes: 'border-red-500/60 bg-red-600/25 text-red-200',
      strokeStart: '#dc2626',
      strokeEnd: '#f97316',
    };
  }
  if (status === 'BUSY') {
    return {
      label: 'BUSY',
      classes: 'border-orange-500/50 bg-red-600/20 text-orange-300',
      strokeStart: '#dc2626',
      strokeEnd: '#f97316',
    };
  }
  if (status === 'MODERATE') {
    return {
      label: 'MODERATE LOAD',
      classes: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
      strokeStart: '#b91c1c',
      strokeEnd: '#ef4444',
    };
  }
  return {
    label: 'QUIET',
    classes: 'border-zinc-700 bg-zinc-800/80 text-zinc-300',
    strokeStart: '#991b1b',
    strokeEnd: '#dc2626',
  };
}

export function getSubscriptionBadge(status: SubscriptionStatus): string {
  switch (status) {
    case 'PENDING':
      return 'border-amber-500/45 bg-amber-500/15 text-amber-300';
    case 'ACTIVE':
      return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400';
    case 'FROZEN':
      return 'border-sky-500/30 bg-sky-500/10 text-sky-300';
    case 'EXPIRED':
      return 'border-red-500/40 bg-red-600/15 text-red-300';
    case 'REJECTED':
      return 'border-zinc-700 bg-zinc-800/80 text-zinc-400';
  }
}

export function getSeverityBadge(severity: ComplaintSeverity): string {
  switch (severity) {
    case 'CRITICAL':
      return 'animate-pulse border-red-500/80 bg-red-950/90 text-red-200 font-bold shadow-sm shadow-red-900/50';
    case 'HIGH':
      return 'border-orange-500/50 bg-red-600/20 text-orange-300 font-bold';
    case 'MEDIUM':
      return 'border-amber-500/40 bg-amber-500/15 text-amber-300 font-semibold';
    case 'LOW':
      return 'border-zinc-700 bg-zinc-800/80 text-zinc-300';
  }
}

export function getComplaintStatusBadge(status: ComplaintStatus): string {
  switch (status) {
    case 'OPEN':
      return 'border-red-500/40 bg-red-600/15 text-red-300';
    case 'IN_PROGRESS':
      return 'border-amber-500/35 bg-amber-500/10 text-amber-300';
    case 'RESOLVED':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-400';
  }
}

export function getEquipmentStatusBadge(status: EquipmentStatus): string {
  switch (status) {
    case 'OPERATIONAL':
      return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400';
    case 'NEEDS_REPAIR':
      return 'border-amber-500/40 bg-amber-500/15 text-amber-300';
    case 'OUT_OF_ORDER':
      return 'border-red-500/45 bg-red-600/20 text-red-300';
  }
}

export function getHealthBarClass(score: number): string {
  if (score >= 80) return 'bg-gradient-to-r from-emerald-600 via-emerald-500 to-green-400';
  if (score >= 50) return 'bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-400';
  return 'bg-gradient-to-r from-red-600 via-red-500 to-orange-500';
}
