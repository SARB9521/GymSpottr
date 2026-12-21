export type Role = 'OWNER' | 'MEMBER';
export type WeekdayCode = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';
export type SubscriptionStatus = 'PENDING' | 'ACTIVE' | 'FROZEN' | 'EXPIRED' | 'REJECTED';
export type PaymentMethod = 'UPI' | 'CARD' | 'CASH';
export type BillingCycle = 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
export type EquipmentStatus = 'OPERATIONAL' | 'NEEDS_REPAIR' | 'OUT_OF_ORDER';
export type ComplaintSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type ComplaintStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

export interface Gym {
  id: string;
  name: string;
  address: string;
  masterQrCode: string;
  maxCapacity: number;
  isSplitShift?: boolean;
  openTime?: string;
  closeTime?: string;
  morningOpen?: string;
  morningClose?: string;
  eveningOpen?: string;
  eveningClose?: string;
  closedDays?: WeekdayCode[];
  upiId?: string | null;
  upiPayeeName?: string | null;
  paymentInstructions?: string | null;
  paymentQrUrl?: string | null;
  createdAt: string;
}

export interface User {
  id: string;
  gymId: string;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  createdAt: string;
}

export interface MembershipPlan {
  id: string;
  gymId: string;
  name: string;
  billingCycle?: BillingCycle;
  durationDays: number;
  price: number;
  maxFreezeDays: number;
  isActive: boolean;
  _count?: {
    subscriptions: number;
  };
}

export interface Subscription {
  id: string;
  userId: string;
  gymId: string;
  planId: string;
  startDate: string;
  endDate: string;
  status: SubscriptionStatus;
  freezeDaysUsed: number;
  frozenAt: string | null;
  amountPaid: number;
  paymentMethod?: PaymentMethod;
  utrReference?: string | null;
  receiptNumber: string;
  createdAt: string;
  plan?: MembershipPlan;
  user?: Pick<User, 'id' | 'fullName' | 'email' | 'phone' | 'role'>;
  gym?: Gym;
}

export interface AttendanceLog {
  id: string;
  userId: string;
  gymId: string;
  checkInTime: string;
  checkOutTime: string | null;
  durationMinutes: number | null;
  user?: Pick<User, 'id' | 'fullName' | 'role'> & { email?: string };
}

export interface LiveAttendanceResponse {
  activeCount: number;
  maxCapacity: number;
  occupancyPercent: number;
  status: 'QUIET' | 'MODERATE' | 'BUSY' | 'FULL';
  availability?: {
    isOpen: boolean;
    notice: string | null;
  };
  timings?: PeakHoursResponse['timings'];
  recentLogs: AttendanceLog[];
}

export type PeakHourStatus = 'CLOSED' | 'QUIET' | 'MODERATE' | 'BUSY' | 'PEAK';

export interface PeakHourEntry {
  hour: number;
  avgCount: number;
  status: PeakHourStatus;
  isOpen: boolean;
}

export interface PeakHoursResponse {
  maxCapacity: number;
  sampleDays: number;
  isClosedToday?: boolean;
  todayWeekday?: WeekdayCode;
  timings: {
    isSplitShift: boolean;
    openTime: string;
    closeTime: string;
    morningOpen: string;
    morningClose: string;
    eveningOpen: string;
    eveningClose: string;
    closedDays: WeekdayCode[];
  };
  hours: PeakHourEntry[];
}

export interface StreakDay {
  label: string;
  date: string;
  checkedIn: boolean;
  isToday: boolean;
  isRestDay?: boolean;
}

export interface AttendanceStreakResponse {
  todayKey: string;
  checkedInToday: boolean;
  isSundayRestToday?: boolean;
  currentStreak: number;
  longestStreak: number;
  totalCheckInsLast30Days: number;
  checkedInDates: string[];
  weekDays: StreakDay[];
  nextMilestone: number;
  daysToMilestone: number;
}

export interface Equipment {
  id: string;
  gymId: string;
  name: string;
  category: string;
  imageUrl?: string | null;
  qrCode: string;
  purchaseDate: string | null;
  status: EquipmentStatus;
  healthScore: number;
  lastServicedAt: string | null;
}

export interface Complaint {
  id: string;
  gymId: string;
  equipmentId: string | null;
  reportedById: string;
  title: string;
  description: string;
  imageUrl?: string | null;
  severity: ComplaintSeverity;
  priorityScore?: number;
  aiReason?: string | null;
  recommendedAction?: string | null;
  status: ComplaintStatus;
  upvoteCount: number;
  createdAt: string;
  resolvedAt: string | null;
  equipment?: Equipment | null;
  reportedBy?: Pick<User, 'id' | 'fullName' | 'role'>;
  hasUpvoted?: boolean;
}
