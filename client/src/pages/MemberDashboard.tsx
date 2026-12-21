import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Link, Outlet, useOutletContext } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Camera,
  CameraOff,
  Clock,
  CreditCard,
  Download,
  Flame,
  PauseCircle,
  PlayCircle,
  Plus,
  QrCode,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { CheckoutModal } from '../components/CheckoutModal.tsx';
import { CircularCrowdGauge } from '../components/CircularCrowdGauge.tsx';
import { Footer } from '../components/Footer.tsx';
import { MemberFitnessChat } from '../components/MemberFitnessChat.tsx';
import { Navbar } from '../components/Navbar.tsx';
import { PeakHoursChart } from '../components/PeakHoursChart.tsx';
import { RecentCheckInsList } from '../components/RecentCheckInsList.tsx';
import {
  FacilityListSkeleton,
  PlansAndPassSkeleton,
  Skeleton,
} from '../components/Skeleton.tsx';
import { ToastStack, type ToastItem } from '../components/ToastStack.tsx';
import { TrainingStreakCard } from '../components/TrainingStreakCard.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, getApiErrorMessage, isCancelledError } from '../lib/api.ts';
import {
  getComplaintStatusBadge,
  getCrowdBadge,
  getEquipmentStatusBadge,
  getHealthBarClass,
  getSeverityBadge,
  getSubscriptionBadge,
} from '../lib/badges.ts';
import { getEquipmentImage } from '../lib/equipmentImages.ts';
import { compressImageFile } from '../lib/imageUpload.ts';
import { getMemberFloorAvailability } from '../lib/scheduleStatus.ts';
import { formatIstTime12h } from '../lib/timeFormat.ts';
import { formatInr, getBillingCycleSubtitle } from '../lib/format.ts';
import { downloadReceiptPdf } from '../lib/pdf.ts';
import type {
  AttendanceLog,
  AttendanceStreakResponse,
  Complaint,
  Equipment,
  Gym,
  LiveAttendanceResponse,
  MembershipPlan,
  PaymentMethod,
  PeakHoursResponse,
  Subscription,
} from '../types/index.ts';

interface ComplaintSubmitResponse {
  deduplicated: boolean;
  alreadyUpvoted?: boolean;
  message?: string;
  complaint: Complaint;
}

export interface MemberPortalContext {
  live: LiveAttendanceResponse | null;
  peakHours: PeakHoursResponse | null;
  streak: AttendanceStreakResponse | null;
  subscriptions: Subscription[];
  plans: MembershipPlan[];
  equipmentList: Equipment[];
  complaints: Complaint[];
  loading: boolean;
  busyActionId: string | null;
  loadDashboard: () => Promise<void>;
  handleToggleFreeze: (sub: Subscription) => Promise<void>;
  openCheckoutForPlan: (plan: MembershipPlan) => void;
  pushToast: (type: ToastItem['type'], message: string, title?: string) => void;
  setBusyActionId: (id: string | null) => void;
}

const SCANNER_ELEMENT_ID = 'gymspottr-qr-reader';

export function MemberLayout() {
  const { user, gym, refreshProfile } = useAuth();

  const [live, setLive] = useState<LiveAttendanceResponse | null>(null);
  const [gymPaymentSettings, setGymPaymentSettings] = useState<Gym | null>(null);
  const [peakHours, setPeakHours] = useState<PeakHoursResponse | null>(null);
  const [streak, setStreak] = useState<AttendanceStreakResponse | null>(null);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [equipmentList, setEquipmentList] = useState<Equipment[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);

  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const [checkoutPlan, setCheckoutPlan] = useState<MembershipPlan | null>(null);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);
  const inFlightRef = useRef(false);
  const fetchAbortRef = useRef<AbortController | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (type: ToastItem['type'], message: string, title?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 5000);
    },
    [dismissToast],
  );

  const loadDashboard = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    try {
      const results = await Promise.allSettled([
        api.get<LiveAttendanceResponse>('/attendance/live', { signal: controller.signal }),
        api.get<PeakHoursResponse>('/attendance/peak-hours', { signal: controller.signal }),
        api.get<AttendanceStreakResponse>('/attendance/streak', { signal: controller.signal }),
        api.get<Subscription[]>('/memberships/subscriptions', { signal: controller.signal }),
        api.get<MembershipPlan[]>('/memberships/plans', { signal: controller.signal }),
        api.get<Equipment[]>('/facility/equipment', { signal: controller.signal }),
        api.get<Complaint[]>('/facility/complaints', { signal: controller.signal }),
        api.get<{ paymentSettings: Gym }>('/gym/payment-settings', { signal: controller.signal }),
      ]);

      if (controller.signal.aborted) return;

      const [
        liveRes,
        peakRes,
        streakRes,
        subsRes,
        plansRes,
        equipRes,
        complaintsRes,
        paymentSettingsRes,
      ] = results;
      if (liveRes.status === 'fulfilled') setLive(liveRes.value.data);
      if (peakRes.status === 'fulfilled') setPeakHours(peakRes.value.data);
      if (streakRes.status === 'fulfilled') setStreak(streakRes.value.data);
      if (subsRes.status === 'fulfilled') setSubscriptions(subsRes.value.data);
      if (plansRes.status === 'fulfilled') setPlans(plansRes.value.data.filter((p) => p.isActive));
      if (equipRes.status === 'fulfilled') setEquipmentList(equipRes.value.data);
      if (complaintsRes.status === 'fulfilled') setComplaints(complaintsRes.value.data);
      if (paymentSettingsRes.status === 'fulfilled') {
        setGymPaymentSettings(paymentSettingsRes.value.data.paymentSettings);
      }

      const firstRejected = results.find(
        (r, idx) => r.status === 'rejected' && idx !== 1 && !isCancelledError(r.reason),
      ) as PromiseRejectedResult | undefined;
      if (firstRejected && results.every((r) => r.status === 'rejected')) {
        const msg = getApiErrorMessage(firstRejected.reason, 'Failed to load portal data.');
        setSyncError(msg);
        pushToast('error', msg, 'Sync Error');
      } else {
        setSyncError(null);
      }
    } finally {
      inFlightRef.current = false;
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [pushToast]);

  useEffect(() => {
    void loadDashboard();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadDashboard();
      }
    }, 30_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadDashboard();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      fetchAbortRef.current?.abort();
    };
  }, [loadDashboard]);

  const handleToggleFreeze = useCallback(
    async (sub: Subscription) => {
      if (busyActionId) return;
      setBusyActionId(sub.id);
      try {
        await api.post(`/memberships/${sub.id}/freeze`);
        pushToast(
          'success',
          sub.status === 'ACTIVE'
            ? 'Pass frozen. Your remaining days are paused.'
            : 'Pass reactivated and expiry date extended.',
          'Membership updated',
        );
        await Promise.all([loadDashboard(), refreshProfile()]);
      } catch (err) {
        pushToast('error', getApiErrorMessage(err, 'Could not update freeze state.'));
      } finally {
        setBusyActionId(null);
      }
    },
    [loadDashboard, pushToast, refreshProfile],
  );

  const activeSubEndDate =
    subscriptions.find((s) => s.status === 'ACTIVE' && new Date(s.endDate) > new Date())
      ?.endDate ?? null;

  const handleConfirmCheckout = async (
    paymentMethod: PaymentMethod,
    amountPaid: number,
    utrReference?: string,
  ) => {
    if (!checkoutPlan || checkoutSubmitting) return;
    setCheckoutSubmitting(true);
    try {
      await api.post('/memberships/subscribe', {
        planId: checkoutPlan.id,
        amountPaid,
        paymentMethod,
        utrReference,
      });
      pushToast(
        'success',
        `${checkoutPlan.name} payment submitted for owner verification (${formatInr(amountPaid)}).`,
        'Submitted for verification',
      );
      setCheckoutPlan(null);
      await Promise.all([loadDashboard(), refreshProfile()]);
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Could not submit payment request.'));
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  const effectiveGym = gymPaymentSettings
    ? { ...(gym ?? {}), ...gymPaymentSettings }
    : gym;

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-x-hidden pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-zinc-100 md:pb-0">
      <img
        src="/gym-hero.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full object-cover object-center opacity-40"
      />
      <div className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-b from-black/75 via-black/50 to-[#09090b]/90" />

      <Navbar />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-3.5 py-4 sm:px-6 sm:py-6">
        {syncError && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-600/15 px-4 py-3 text-xs text-red-200">
            <span>{syncError}</span>
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="rounded-lg border border-red-500/50 bg-zinc-950 px-3 py-1.5 font-bold uppercase tracking-wider text-white transition hover:bg-red-600/20"
            >
              Retry
            </button>
          </div>
        )}
        <Outlet
          context={
            {
              live,
              peakHours,
              streak,
              subscriptions,
              plans,
              equipmentList,
              complaints,
              loading,
              busyActionId,
              loadDashboard,
              handleToggleFreeze,
              openCheckoutForPlan: (plan) => setCheckoutPlan(plan),
              pushToast,
              setBusyActionId,
            } satisfies MemberPortalContext
          }
        />
      </main>

      <CheckoutModal
        key={checkoutPlan?.id ?? 'closed'}
        isOpen={Boolean(checkoutPlan)}
        plan={checkoutPlan}
        memberName={user?.fullName ?? 'Member'}
        gym={effectiveGym}
        existingActiveEndDate={activeSubEndDate}
        submitting={checkoutSubmitting}
        onClose={() => setCheckoutPlan(null)}
        onConfirm={handleConfirmCheckout}
      />

      <Footer variant="portal" />
    </div>
  );
}

/** /member — Live Floor Gauge & Master QR Check-In */
export function MemberFloorPage() {
  const { subscription: authSub } = useAuth();
  const { live, peakHours, streak, subscriptions, loading, loadDashboard, pushToast } =
    useOutletContext<MemberPortalContext>();

  const [floorTab, setFloorTab] = useState<'checkin' | 'streak' | 'traffic'>('checkin');
  const [cameraActive, setCameraActive] = useState(false);
  const [manualQr, setManualQr] = useState('');
  const [scanning, setScanning] = useState(false);
  const [lastScanResult, setLastScanResult] = useState<{
    action: 'CHECK_IN' | 'CHECK_OUT';
    log: AttendanceLog;
  } | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const stopCamera = useCallback(async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  const handleScanCode = useCallback(
    async (qrCode: string) => {
      if (!qrCode.trim() || scanning) return;
      setScanning(true);
      try {
        const { data } = await api.post<{
          action: 'CHECK_IN' | 'CHECK_OUT';
          log: AttendanceLog;
          liveCount: number;
        }>('/attendance/scan', { qrCode: qrCode.trim() });

        setLastScanResult({ action: data.action, log: data.log });
        setManualQr('');
        pushToast(
          'success',
          data.action === 'CHECK_IN'
            ? `Checked in. Live floor occupancy: ${data.liveCount}`
            : `Checked out after ${data.log.durationMinutes ?? 0} min. Live occupancy: ${data.liveCount}`,
          data.action === 'CHECK_IN' ? 'Checked in' : 'Session logged',
        );
        await loadDashboard();
      } catch (err) {
        pushToast('error', getApiErrorMessage(err, 'QR scan failed.'), 'Check-in blocked');
      } finally {
        setScanning(false);
      }
    },
    [loadDashboard, pushToast, scanning],
  );

  const startCamera = async () => {
    if (cameraActive) return;
    setCameraActive(true);
    window.setTimeout(async () => {
      try {
        const instance = new Html5Qrcode(SCANNER_ELEMENT_ID);
        scannerRef.current = instance;
        await instance.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            void stopCamera();
            void handleScanCode(decodedText);
          },
          () => {},
        );
      } catch (err) {
        await stopCamera();
        pushToast(
          'error',
          err instanceof Error
            ? `Camera unavailable (${err.message}). Enter the gym code manually below.`
            : 'Camera unavailable. Enter the gym code manually below.',
          'Scanner error',
        );
      }
    }, 50);
  };

  const crowdBadge = live ? getCrowdBadge(live.status, live.activeCount) : null;
  const floorAvailability =
    live?.availability ??
    getMemberFloorAvailability(
      live?.timings ?? peakHours?.timings,
      peakHours?.isClosedToday,
    );

  const activeSub =
    subscriptions.find((s) => s.status === 'ACTIVE' || s.status === 'FROZEN') ?? authSub;
  const pendingSub = subscriptions.find((s) => s.status === 'PENDING') ?? null;
  const expiredSub = subscriptions.find((s) => s.status === 'EXPIRED') ?? null;

  const passCta = (() => {
    const nowMs = Date.now();
    if (activeSub && (activeSub.status === 'ACTIVE' || activeSub.status === 'FROZEN')) {
      const endMs = new Date(activeSub.endDate).getTime();
      const daysLeft = Math.max(1, Math.ceil((endMs - nowMs) / (24 * 60 * 60 * 1000)));

      if (endMs <= nowMs) {
        return pendingSub
          ? {
              label: 'PAYMENT PENDING',
              showArrow: false,
              icon: 'clock' as const,
              classes:
                'border-sky-500/45 bg-sky-500/15 text-sky-200 hover:border-amber-400/60 hover:bg-amber-500/15',
              iconClass: 'text-amber-400',
            }
          : {
              label: 'RENEW PASS',
              showArrow: true,
              icon: 'card' as const,
              classes:
                'border-red-500/50 bg-gradient-to-r from-red-700 via-red-600 to-red-500 text-white shadow-lg shadow-red-700/25 hover:from-red-600 hover:to-red-400',
              iconClass: 'text-white',
            };
      }

      if (activeSub.status === 'FROZEN') {
        return {
          label: `PASS FROZEN · ${daysLeft}d LEFT`,
          showArrow: false,
          icon: 'pause' as const,
          classes:
            'border-sky-500/45 bg-sky-500/15 text-sky-200 hover:border-sky-400/70 hover:bg-sky-500/20',
          iconClass: 'text-sky-400',
        };
      }

      if (daysLeft <= 7) {
        return {
          label: `RENEW · ${daysLeft}d LEFT`,
          showArrow: false,
          icon: 'card' as const,
          classes:
            'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:border-amber-400/70 hover:bg-amber-500/20',
          iconClass: 'text-amber-400',
        };
      }

      return {
        label: `PASS ACTIVE · ${daysLeft}d LEFT`,
        showArrow: false,
        icon: 'card' as const,
        classes:
          'border-emerald-500/45 bg-emerald-500/15 text-emerald-200 hover:border-emerald-400/70 hover:bg-emerald-500/20',
        iconClass: 'text-emerald-400',
      };
    }

    if (pendingSub) {
      return {
        label: 'PAYMENT PENDING',
        showArrow: false,
        icon: 'clock' as const,
        classes:
          'border-sky-500/45 bg-sky-500/15 text-sky-200 hover:border-amber-400/60 hover:bg-amber-500/15',
        iconClass: 'text-amber-400',
      };
    }

    if (expiredSub) {
      return {
        label: 'RENEW PASS',
        showArrow: true,
        icon: 'card' as const,
        classes:
          'border-red-500/50 bg-gradient-to-r from-red-700 via-red-600 to-red-500 text-white shadow-lg shadow-red-700/25 hover:from-red-600 hover:to-red-400',
        iconClass: 'text-white',
      };
    }

    return {
      label: 'ACTIVATE PASS',
      showArrow: true,
      icon: 'card' as const,
      classes:
        'border-zinc-700/80 bg-[#070709]/90 text-zinc-100 hover:border-red-600/40 hover:text-white',
      iconClass: 'text-amber-400',
    };
  })();

  const stopCameraAndSwitchTab = (tab: 'checkin' | 'streak' | 'traffic') => {
    if (tab !== 'checkin' && cameraActive) {
      void stopCamera();
    }
    setFloorTab(tab);
  };

  return (
    <div className="space-y-6">
      {/* Live Floor & QR Check-In Banner with Prominent Centered Double-Bicep Artwork */}
      <div className="relative flex min-h-[140px] flex-col justify-end overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/90 shadow-md sm:min-h-[160px]">
        <img
          src="/gym-weights.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-40 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-600/15 blur-2xl"
        />
        <img
          src="/bicep-pose.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[155%] w-auto max-w-none -translate-x-1/2 -translate-y-1/2 select-none object-contain opacity-65"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070709]/85 via-black/35 to-[#070709]/80" />
        <div className="relative z-10 flex w-full flex-col justify-between gap-4 p-4 sm:flex-row sm:items-end sm:p-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-red-500">
              DAY BY DAY. REPS BY REPS. NEVER SKIP.
            </p>
            <h1 className="font-display mt-1 text-3xl font-black uppercase italic tracking-tight text-white sm:text-4xl">
              Live Floor &amp; QR Check-In
            </h1>
          </div>
          <Link
            to="/member/pass"
            className={`tabular-nums inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-extrabold tracking-wider backdrop-blur-sm transition sm:w-fit ${passCta.classes}`}
          >
            {passCta.icon === 'clock' ? (
              <Clock className={`h-3.5 w-3.5 ${passCta.iconClass}`} />
            ) : passCta.icon === 'pause' ? (
              <PauseCircle className={`h-3.5 w-3.5 ${passCta.iconClass}`} />
            ) : (
              <CreditCard className={`h-3.5 w-3.5 ${passCta.iconClass}`} />
            )}
            <span>{passCta.label}</span>
            {passCta.showArrow && <ArrowRight className="h-3.5 w-3.5" />}
          </Link>
        </div>
      </div>

      {/* Segmented Member Floor Tabs */}
      <div
        role="tablist"
        aria-label="Member floor sections"
        className="flex w-full gap-1 overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950/90 p-1 sm:inline-flex sm:w-auto sm:gap-1.5 sm:p-1.5"
      >
        {(
          [
            { id: 'checkin', label: 'Check-In', icon: QrCode },
            { id: 'streak', label: 'Streak & Calendar', icon: Flame },
            { id: 'traffic', label: 'Traffic & History', icon: BarChart3 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = floorTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => stopCameraAndSwitchTab(tab.id)}
              className={`inline-flex min-h-[44px] flex-1 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-center text-[11px] uppercase leading-tight tracking-wider transition sm:min-h-0 sm:flex-initial sm:px-4 sm:text-xs ${
                isActive
                  ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-md shadow-red-700/20'
                  : 'font-semibold text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Check-In (Live Floor Occupancy + Master QR Check-In) */}
      {floorTab === 'checkin' && (
        <div className="space-y-4">
          {!floorAvailability.isOpen && floorAvailability.notice && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <p className="font-bold uppercase tracking-wider text-amber-300">
                  Club Currently Closed
                </p>
                <p className="mt-0.5 text-zinc-200">{floorAvailability.notice}</p>
              </div>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
        {/* Circular Live Occupancy Gauge */}
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
                <Users className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                  Live Floor Occupancy
                </h2>
                <p className="text-xs text-zinc-400">Real-time floor count</p>
              </div>
            </div>
            {crowdBadge && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${crowdBadge.classes}`}
              >
                {crowdBadge.label}
              </span>
            )}
          </div>

          {loading || !live ? (
            <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
              <Skeleton className="h-44 w-44 shrink-0 rounded-full" />
              <div className="w-full flex-1 space-y-3">
                <div className="space-y-2.5 rounded-xl border border-zinc-800/80 bg-[#070709] p-4">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
                <Skeleton className="h-3 w-44" />
              </div>
            </div>
          ) : (
            <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
              <CircularCrowdGauge
                activeCount={live.activeCount}
                maxCapacity={live.maxCapacity}
                occupancyPercent={live.occupancyPercent}
                status={live.status}
                size="lg"
              />

              <div className="flex-1 space-y-3 text-xs">
                <div className="rounded-xl border border-zinc-800/80 bg-[#070709] p-4">
                  <p className="font-bold uppercase tracking-wider text-red-500">
                    Floor Density · {live.occupancyPercent}%
                  </p>
                  <p className="mt-1.5 leading-relaxed text-zinc-300">
                    {live.activeCount === 0
                      ? 'Empty floor right now. All squat racks, benches, and cardio lanes are open.'
                      : live.status === 'QUIET' || live.status === 'MODERATE'
                        ? 'Moderate load. Steady rhythm across racks and free-weight lanes.'
                        : 'Peak hour on the floor. Expect brief rotations on popular stations.'}
                  </p>
                </div>
                <p className="text-zinc-500">Updates automatically every 20 seconds.</p>
              </div>
            </div>
          )}
        </section>

        {/* Master QR Check-In / Check-Out */}
        <section className="flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6 lg:col-span-6">
          <div>
            <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
                  <QrCode className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                    Master QR Check-In
                  </h2>
                  <p className="text-xs text-zinc-400">Scan desk standee or enter club code</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => (cameraActive ? void stopCamera() : void startCamera())}
                className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider transition sm:w-auto ${
                  cameraActive
                    ? 'border border-red-500/45 bg-red-600/20 text-red-300'
                    : 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 text-white shadow-lg shadow-red-700/20 hover:from-red-600 hover:to-red-400'
                }`}
              >
                {cameraActive ? (
                  <>
                    <CameraOff className="h-3.5 w-3.5" />
                    <span>Stop Camera</span>
                  </>
                ) : (
                  <>
                    <Camera className="h-3.5 w-3.5" />
                    <span>Scan With Camera</span>
                  </>
                )}
              </button>
            </div>

            {cameraActive && (
              <div className="mt-4 overflow-hidden rounded-xl border border-zinc-700 bg-black">
                <div id={SCANNER_ELEMENT_ID} className="w-full" />
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleScanCode(manualQr);
              }}
              className="mt-5 space-y-2"
            >
              <label className="block text-xs font-medium text-zinc-400">
                Enter Gym Code Manually
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={manualQr}
                  onChange={(e) => setManualQr(e.target.value.toUpperCase())}
                  placeholder="GYM-XXXXXX"
                  className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2.5 font-mono text-base uppercase text-white placeholder-zinc-500 outline-none focus:border-red-600 sm:text-xs"
                />
                <button
                  type="submit"
                  disabled={scanning || !manualQr.trim()}
                  className="min-h-[44px] w-full shrink-0 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-md shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-50 sm:w-auto"
                >
                  {scanning ? 'Checking...' : 'Check In / Out'}
                </button>
              </div>
            </form>
          </div>

          <div className="mt-5">
            {lastScanResult ? (
              <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-[#070709] px-4 py-3 text-xs">
                <span className="flex items-center gap-1.5 text-zinc-400">
                  <Activity className="h-3.5 w-3.5 text-red-500" />
                  Last scan
                </span>
                <span className="tabular-nums font-bold text-amber-400">
                  {lastScanResult.action === 'CHECK_IN' ? 'Checked In' : 'Checked Out'} ·{' '}
                  {formatIstTime12h(
                    lastScanResult.action === 'CHECK_OUT'
                      ? (lastScanResult.log.checkOutTime ?? lastScanResult.log.checkInTime)
                      : lastScanResult.log.checkInTime,
                  )}
                </span>
              </div>
            ) : (
              <p className="rounded-xl border border-zinc-800 bg-[#070709] px-4 py-3 text-xs text-zinc-400">
                Point your phone camera at the reception QR standee to check in and extend your
                training streak.
              </p>
            )}
          </div>
        </section>
      </div>
        </div>
      )}

      {/* Tab 2: Streak & Calendar */}
      {floorTab === 'streak' && <TrainingStreakCard streak={streak} loading={loading} />}

      {/* Tab 3: Traffic & History */}
      {floorTab === 'traffic' && (
        <div className="space-y-6">
          <PeakHoursChart data={peakHours} loading={loading} />
          <RecentCheckInsList
            logs={live?.recentLogs ?? []}
            loading={loading}
            subtitle="Latest floor visits (IST)"
            emptyTitle="No recent check-ins recorded."
            emptySubtitle="Scan the gym QR code to log your session."
            showDate
          />
        </div>
      )}
    </div>
  );
}

/** /member/pass — Digital Pass, Chained Renewals & INR PDF Receipts */
export function MemberPassPage() {
  const { user, gym, subscription: authSub } = useAuth();
  const { subscriptions, plans, loading, busyActionId, handleToggleFreeze, openCheckoutForPlan } =
    useOutletContext<MemberPortalContext>();

  const pendingRequests = subscriptions.filter((s) => s.status === 'PENDING');
  const primarySubscription =
    subscriptions.find((s) => s.status === 'ACTIVE' || s.status === 'FROZEN') ??
    authSub ??
    subscriptions.find((s) => s.status === 'EXPIRED') ??
    null;
  const hasActivePass = Boolean(
    primarySubscription &&
      (primarySubscription.status === 'ACTIVE' || primarySubscription.status === 'FROZEN') &&
      new Date(primarySubscription.endDate).getTime() > Date.now(),
  );
  const passDaysLeft = primarySubscription
    ? Math.max(
        0,
        Math.ceil(
          (new Date(primarySubscription.endDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000),
        ),
      )
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-red-500">
          Membership &amp; Billing
        </p>
        <h1 className="font-display mt-1 text-3xl font-black uppercase italic tracking-tight text-white">
          My Pass &amp; Receipts
        </h1>
      </div>

      {pendingRequests.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-amber-500/50 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
              PENDING VERIFICATION
            </span>
            <p className="font-bold uppercase tracking-wider text-amber-300">
              {pendingRequests.length} Payment Submission{pendingRequests.length > 1 ? 's' : ''}
            </p>
          </div>
          <p className="mt-1.5 text-zinc-200">
            Your {pendingRequests[0]?.plan?.name ?? 'membership'} submission (
            {formatInr(pendingRequests[0]?.amountPaid ?? 0)} ·{' '}
            {pendingRequests[0]?.paymentMethod ?? 'UPI'}
            {pendingRequests[0]?.utrReference ? ` · UTR ${pendingRequests[0].utrReference}` : ''})
            is waiting for the gym owner to verify and activate your pass.
          </p>
        </div>
      )}

      {loading ? (
        <PlansAndPassSkeleton />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
        {/* Digital Pass Card */}
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6 lg:col-span-6">
          {primarySubscription ? (
            <>
              <div className="rounded-xl border border-zinc-800 bg-gradient-to-br from-[#070709] via-zinc-900 to-red-950/35 p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                      Digital Pass
                    </p>
                    <h2 className="font-display mt-1 text-2xl font-extrabold uppercase italic text-white">
                      {primarySubscription.plan?.name ?? 'Club Membership'}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {pendingRequests.length > 0 && (
                      <span className="rounded-full border border-amber-500/45 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                        PENDING VERIFICATION
                      </span>
                    )}
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${getSubscriptionBadge(primarySubscription.status)}`}
                    >
                      {primarySubscription.status}
                    </span>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-4 border-t border-zinc-800 pt-4 text-xs">
                  <div>
                    <p className="text-[11px] text-zinc-500">Member</p>
                    <p className="mt-0.5 font-medium text-white">{user?.fullName}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-zinc-500">Amount Paid</p>
                    <p className="tabular-nums mt-0.5 font-semibold text-amber-400">
                      {formatInr(primarySubscription.amountPaid)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-zinc-500">Valid Until</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2">
                      <span className="tabular-nums font-medium text-zinc-200">
                        {new Date(primarySubscription.endDate).toLocaleDateString('en-IN')}
                      </span>
                      {(primarySubscription.status === 'ACTIVE' ||
                        primarySubscription.status === 'FROZEN') &&
                        passDaysLeft > 0 && (
                          <span
                            className={`tabular-nums rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                              passDaysLeft <= 7
                                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                            }`}
                          >
                            {passDaysLeft} {passDaysLeft === 1 ? 'day' : 'days'} left
                          </span>
                        )}
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] text-zinc-500">Freeze Bank</p>
                    <p className="tabular-nums mt-0.5 font-medium text-zinc-200">
                      {primarySubscription.freezeDaysUsed} /{' '}
                      {primarySubscription.plan?.maxFreezeDays ?? 5} days
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-3 text-[11px]">
                  <span className="font-mono text-zinc-400">
                    {primarySubscription.paymentMethod ?? 'UPI'} · {primarySubscription.receiptNumber}
                  </span>
                  <span className="tabular-nums text-zinc-400">
                    {new Date(primarySubscription.startDate).toLocaleDateString('en-IN')} –{' '}
                    {new Date(primarySubscription.endDate).toLocaleDateString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={() =>
                    downloadReceiptPdf({
                      subscription: primarySubscription,
                      memberName: user?.fullName ?? 'Member',
                      memberEmail: user?.email,
                      gym,
                    })
                  }
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-700/90 bg-[#070709] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-200 transition hover:border-red-500/50 hover:bg-zinc-900 hover:text-white"
                >
                  <Download className="h-3.5 w-3.5 text-zinc-400" />
                  <span>Download Receipt (PDF)</span>
                </button>

                {primarySubscription.status !== 'EXPIRED' && (
                  <button
                    type="button"
                    disabled={busyActionId === primarySubscription.id}
                    onClick={() => void handleToggleFreeze(primarySubscription)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-[#070709] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-zinc-200 transition hover:border-red-600/40 disabled:opacity-50"
                  >
                    {primarySubscription.status === 'ACTIVE' ? (
                      <>
                        <PauseCircle className="h-3.5 w-3.5" />
                        <span>Freeze</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-3.5 w-3.5" />
                        <span>Unfreeze</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <CreditCard className="h-8 w-8 text-red-500" />
              {pendingRequests.length > 0 && (
                <span className="mt-3 rounded-full border border-amber-500/45 bg-amber-500/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                  PENDING VERIFICATION
                </span>
              )}
              <h2 className="mt-3 text-base font-semibold text-white">
                {pendingRequests.length > 0 ? 'Pass awaiting owner verification' : 'No active pass'}
              </h2>
              <p className="mt-1 max-w-sm text-xs text-zinc-400">
                {pendingRequests.length > 0
                  ? 'Your submitted payment is queued for owner approval. Your pass activates immediately once approved.'
                  : 'Select a membership plan on the right to proceed to checkout.'}
              </p>
            </div>
          )}
        </section>

        {/* Available Plans */}
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6 lg:col-span-6">
          <h2 className="font-display text-xl font-extrabold uppercase italic tracking-wide text-white">
            Membership Plans (INR)
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Renewals extend directly from your active expiry date.
          </p>

          {plans.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-zinc-800 bg-[#070709] p-6 text-center text-xs text-zinc-400">
              No active membership plans are configured by your club yet. Please check with the
              front desk.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {plans.map((plan) => {
                const cycleSubtitle = getBillingCycleSubtitle(
                  plan.billingCycle,
                  plan.durationDays,
                );
                return (
                  <div
                    key={plan.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800 bg-[#070709] p-4 transition hover:border-red-600/40 sm:flex-row sm:items-center sm:gap-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-white">{plan.name}</h3>
                        <span className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-300">
                          {plan.maxFreezeDays}d freeze
                        </span>
                      </div>
                      <p className="tabular-nums mt-0.5 text-xs text-zinc-400">
                        {cycleSubtitle}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <span className="tabular-nums text-base font-bold text-amber-400">
                        {formatInr(plan.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openCheckoutForPlan(plan)}
                        className={
                          hasActivePass
                            ? 'min-h-[44px] rounded-lg border border-red-600/45 bg-red-600/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-red-200 transition hover:border-red-500 hover:bg-red-600/20 hover:text-white sm:min-h-0 sm:px-3.5 sm:py-1.5'
                            : 'min-h-[44px] rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-md shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 sm:min-h-0 sm:px-3.5 sm:py-1.5'
                        }
                      >
                        {primarySubscription ? 'Renew' : 'Choose Plan'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        </div>
      )}

      {/* Receipt History */}
      {subscriptions.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/90 shadow-md">
          <div className="border-b border-zinc-800 px-4 py-3.5 sm:px-6 sm:py-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Payment &amp; Receipt History
            </h3>
          </div>

          {/* Mobile Receipt Cards (< md) */}
          <div className="max-h-[380px] divide-y divide-zinc-800/80 overflow-y-auto md:hidden">
            {subscriptions.map((sub, idx) => (
              <div
                key={sub.id}
                className={`space-y-2.5 p-4 text-xs ${
                  idx % 2 === 0 ? 'bg-[#070709]/55' : 'bg-zinc-900/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-white">{sub.plan?.name ?? 'Plan'}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-zinc-400">
                      {sub.receiptNumber} · {sub.paymentMethod ?? 'UPI'}
                    </p>
                  </div>
                  <span className="tabular-nums shrink-0 text-sm font-bold text-amber-400">
                    {formatInr(sub.amountPaid)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider ${getSubscriptionBadge(sub.status)}`}
                  >
                    {sub.status === 'PENDING' ? 'PENDING VERIFICATION' : sub.status}
                  </span>
                  <span className="tabular-nums text-[11px] text-zinc-400">
                    {new Date(sub.startDate).toLocaleDateString('en-IN')} –{' '}
                    {new Date(sub.endDate).toLocaleDateString('en-IN')}
                  </span>
                </div>

                {sub.utrReference && (
                  <p className="font-mono text-[11px] text-zinc-400">UTR: {sub.utrReference}</p>
                )}

                {sub.status === 'PENDING' || sub.status === 'REJECTED' ? (
                  <p className="text-[11px] text-zinc-500">
                    {sub.status === 'PENDING' ? 'Awaiting owner approval' : 'Closed'}
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      downloadReceiptPdf({
                        subscription: sub,
                        memberName: user?.fullName ?? 'Member',
                        memberEmail: user?.email,
                        gym,
                      })
                    }
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-[#070709] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-red-600/40 hover:text-red-300"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download PDF Receipt</span>
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="hidden max-h-[300px] overflow-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-zinc-800 bg-[#070709] text-[11px] uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-6 py-3">Receipt</th>
                  <th className="px-6 py-3">Plan</th>
                  <th className="px-6 py-3">Method</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Validity</th>
                  <th className="px-6 py-3">Amount</th>
                  <th className="px-6 py-3 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80">
                {subscriptions.map((sub, idx) => (
                  <tr
                    key={sub.id}
                    className={idx % 2 === 0 ? 'bg-[#070709]/45' : 'bg-zinc-900/60'}
                  >
                    <td className="px-6 py-3.5 font-mono text-zinc-300">{sub.receiptNumber}</td>
                    <td className="px-6 py-3.5 font-medium text-white">
                      {sub.plan?.name ?? 'Plan'}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-zinc-400">
                      <span>{sub.paymentMethod ?? 'UPI'}</span>
                      {sub.utrReference && (
                        <span className="block text-[11px] text-zinc-500">
                          UTR: {sub.utrReference}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider ${getSubscriptionBadge(sub.status)}`}
                      >
                        {sub.status === 'PENDING' ? 'PENDING VERIFICATION' : sub.status}
                      </span>
                    </td>
                    <td className="tabular-nums px-6 py-3.5 text-zinc-300">
                      {new Date(sub.startDate).toLocaleDateString('en-IN')} –{' '}
                      {new Date(sub.endDate).toLocaleDateString('en-IN')}
                    </td>
                    <td className="tabular-nums px-6 py-3.5 font-semibold text-amber-400">
                      {formatInr(sub.amountPaid)}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      {sub.status === 'PENDING' || sub.status === 'REJECTED' ? (
                        <span className="text-[11px] text-zinc-500">
                          {sub.status === 'PENDING' ? 'Awaiting approval' : 'Closed'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            downloadReceiptPdf({
                              subscription: sub,
                              memberName: user?.fullName ?? 'Member',
                              memberEmail: user?.email,
                              gym,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-[#070709] px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:border-red-600/40 hover:text-red-300"
                        >
                          <Download className="h-3 w-3" /> PDF
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

/** /member/equipment — Equipment & Floor Issues */
export function MemberEquipmentPage() {
  const {
    equipmentList,
    complaints,
    loading,
    busyActionId,
    loadDashboard,
    pushToast,
    setBusyActionId,
  } = useOutletContext<MemberPortalContext>();

  const [selectedEquipmentId, setSelectedEquipmentId] = useState('');
  const [complaintTitle, setComplaintTitle] = useState('');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [complaintImageUrl, setComplaintImageUrl] = useState<string | null>(null);
  const [lastLoggedComplaint, setLastLoggedComplaint] = useState<Complaint | null>(null);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [submittingComplaint, setSubmittingComplaint] = useState(false);
  const [issueFilter, setIssueFilter] = useState<'OPEN' | 'ALL'>('OPEN');
  const [facilityTab, setFacilityTab] = useState<'equipment' | 'complaints'>('equipment');
  const [showReportForm, setShowReportForm] = useState(false);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const handleComplaintResponse = useCallback(
    (data: ComplaintSubmitResponse) => {
      if (data.deduplicated) {
        if (data.alreadyUpvoted) {
          pushToast(
            'warning',
            data.message ?? 'You already reported or upvoted this open issue.',
            'Already upvoted',
          );
        } else {
          pushToast(
            'info',
            data.message ?? 'Matched an existing open ticket—your upvote boosted priority.',
            'Existing ticket matched',
          );
        }
      } else {
        setLastLoggedComplaint(data.complaint);
        pushToast(
          'success',
          `Issue logged · Priority: ${data.complaint.severity}`,
          'Report submitted',
        );
      }
    },
    [pushToast],
  );

  const handlePhotoSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingPhoto(true);
    try {
      const compressedDataUrl = await compressImageFile(file);
      setComplaintImageUrl(compressedDataUrl);
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Could not process the selected photo.',
      );
    } finally {
      setCompressingPhoto(false);
      if (photoInputRef.current) {
        photoInputRef.current.value = '';
      }
    }
  };

  const handleSubmitComplaint = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingComplaint) return;
    setSubmittingComplaint(true);
    try {
      const { data } = await api.post<ComplaintSubmitResponse>('/facility/complaints', {
        equipmentId: selectedEquipmentId || undefined,
        title: complaintTitle,
        description: complaintDesc,
        imageUrl: complaintImageUrl || undefined,
      });

      handleComplaintResponse(data);
      setSelectedEquipmentId('');
      setComplaintTitle('');
      setComplaintDesc('');
      setComplaintImageUrl(null);
      setShowReportForm(false);
      await loadDashboard();
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Failed to submit complaint.'));
    } finally {
      setSubmittingComplaint(false);
    }
  };

  const handleUpvoteComplaint = async (complaint: Complaint) => {
    if (busyActionId || complaint.hasUpvoted) return;
    setBusyActionId(complaint.id);
    try {
      const { data } = await api.post<ComplaintSubmitResponse>('/facility/complaints', {
        complaintId: complaint.id,
        equipmentId: complaint.equipmentId ?? undefined,
        title: complaint.title,
        description: complaint.description,
        severity: complaint.severity,
      });
      handleComplaintResponse(data);
      await loadDashboard();
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Could not upvote issue.'));
    } finally {
      setBusyActionId(null);
    }
  };

  const openComplaintsCount = complaints.filter((c) => c.status !== 'RESOLVED').length;
  const visibleComplaints = [...complaints]
    .filter((c) => (issueFilter === 'OPEN' ? c.status !== 'RESOLVED' : true))
    .sort((a, b) => {
      const aRes = a.status === 'RESOLVED' ? 1 : 0;
      const bRes = b.status === 'RESOLVED' ? 1 : 0;
      return aRes - bRes;
    });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-red-500">Facility Status</p>
        <h1 className="font-display mt-1 text-3xl font-black uppercase italic tracking-tight text-white">
          Equipment &amp; Floor Issues
        </h1>
      </div>

      {/* Segmented Facility Tab Bar + + Report Issue Toggle */}
      <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div
          role="tablist"
          aria-label="Member facility views"
          className="grid grid-cols-2 rounded-xl border border-zinc-800 bg-zinc-950/90 p-1 sm:inline-flex"
        >
          <button
            type="button"
            role="tab"
            aria-selected={facilityTab === 'equipment'}
            onClick={() => setFacilityTab('equipment')}
            className={`min-h-[44px] rounded-lg px-3 py-2 text-xs uppercase tracking-wider transition sm:min-h-0 sm:px-4 ${
              facilityTab === 'equipment'
                ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-md shadow-red-700/20'
                : 'font-semibold text-zinc-400 hover:text-white'
            }`}
          >
            Equipment ({equipmentList.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={facilityTab === 'complaints'}
            onClick={() => setFacilityTab('complaints')}
            className={`min-h-[44px] rounded-lg px-3 py-2 text-xs uppercase tracking-wider transition sm:min-h-0 sm:px-4 ${
              facilityTab === 'complaints'
                ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-md shadow-red-700/20'
                : 'font-semibold text-zinc-400 hover:text-white'
            }`}
          >
            Floor Issues ({complaints.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setFacilityTab('complaints');
            setShowReportForm((open) => !open);
          }}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 sm:w-auto"
        >
          {showReportForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>{showReportForm ? 'Close Form' : 'Report Issue'}</span>
        </button>
      </div>

      {/* Equipment Health Cards */}
      {facilityTab === 'equipment' && (
        <section className="space-y-4">
          {loading ? (
            <FacilityListSkeleton cards={3} />
          ) : equipmentList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center text-xs text-zinc-500">
              No equipment registered by the club owner yet.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {equipmentList.map((eq) => (
                <div
                  key={eq.id}
                  className="flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={getEquipmentImage(eq.name, eq.imageUrl)}
                          alt={eq.name}
                          loading="lazy"
                          decoding="async"
                          className="h-12 w-12 shrink-0 rounded-lg border border-zinc-700 object-cover"
                        />
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-white">{eq.name}</h3>
                          <p className="text-xs text-zinc-400">{eq.category}</p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${getEquipmentStatusBadge(eq.status)}`}
                      >
                        {eq.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div className="mt-4 space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-zinc-400">Health</span>
                        <span className="tabular-nums font-medium text-zinc-200">
                          {eq.healthScore}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${getHealthBarClass(eq.healthScore)}`}
                          style={{ width: `${eq.healthScore}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-3 min-h-[18px] text-[11px] text-zinc-500">
                      {eq.lastServicedAt ? (
                        <span className="tabular-nums">
                          Last serviced:{' '}
                          {new Date(eq.lastServicedAt).toLocaleDateString('en-IN')}
                        </span>
                      ) : (
                        <span>Active floor unit</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end border-t border-zinc-800/70 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedEquipmentId(eq.id);
                        setComplaintTitle(`${eq.name} issue`);
                        setFacilityTab('complaints');
                        setShowReportForm(true);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-400 transition hover:text-red-300 sm:min-h-0"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      <span>Report issue →</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Report Floor Issue + Community Issue Feed */}
      {facilityTab === 'complaints' && (
        <section className="space-y-6">
          {showReportForm && (
            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                      Report Floor Issue
                    </h2>
                    <p className="text-xs text-zinc-400">
                      Select a machine visually below—duplicate reports merge automatically.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowReportForm(false)}
                  aria-label="Close report form"
                  className="rounded-lg border border-zinc-800 bg-[#070709] p-1.5 text-zinc-400 hover:border-zinc-700 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

            <form onSubmit={handleSubmitComplaint} className="space-y-4">
              <div>
                <label className="mb-2 block text-xs font-medium text-zinc-400">
                  Select Equipment Visually (optional)
                </label>
                <div className="grid max-h-56 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEquipmentId('')}
                    className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                      selectedEquipmentId === ''
                        ? 'border-red-600 bg-red-600/15 text-white ring-1 ring-red-600/40'
                        : 'border-zinc-800 bg-[#070709] text-zinc-300 hover:border-red-600/40'
                    }`}
                  >
                    <img
                      src="/equipment/default-machine.jpg"
                      alt="General / Unspecified"
                      loading="lazy"
                      decoding="async"
                      className="h-12 w-12 shrink-0 rounded-lg border border-zinc-700 object-cover opacity-80"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white">
                        General / Unspecified
                      </p>
                      <p className="text-[11px] text-zinc-400">Floor, lighting, or AC</p>
                    </div>
                  </button>

                  {equipmentList.map((eq) => {
                    const isSelected = selectedEquipmentId === eq.id;
                    return (
                      <button
                        key={eq.id}
                        type="button"
                        onClick={() => {
                          setSelectedEquipmentId(eq.id);
                          if (!complaintTitle.trim()) {
                            setComplaintTitle(`${eq.name} issue`);
                          }
                        }}
                        className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                          isSelected
                            ? 'border-red-600 bg-red-600/15 text-white ring-1 ring-red-600/40'
                            : 'border-zinc-800 bg-[#070709] text-zinc-300 hover:border-red-600/40'
                        }`}
                      >
                        <img
                          src={getEquipmentImage(eq.name, eq.imageUrl)}
                          alt={eq.name}
                          loading="lazy"
                          decoding="async"
                          className="h-12 w-12 shrink-0 rounded-lg border border-zinc-700 object-cover"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-white">{eq.name}</p>
                          <p className="truncate text-[11px] text-zinc-400">{eq.category}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-zinc-400">
                    Issue Summary
                  </label>
                  <span className="text-[11px] font-medium text-amber-400/90">
                    Automated severity &amp; priority triage on submit
                  </span>
                </div>
                <input
                  type="text"
                  required
                  value={complaintTitle}
                  onChange={(e) => setComplaintTitle(e.target.value)}
                  placeholder="e.g., Treadmill belt slipping at high speed"
                  className="w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-600"
                />
              </div>

              <textarea
                required
                rows={2}
                value={complaintDesc}
                onChange={(e) => setComplaintDesc(e.target.value)}
                placeholder="Describe what happened..."
                className="w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-600"
              />

              {/* Camera Capture / Photo Upload */}
              <div className="space-y-2 rounded-xl border border-zinc-800 bg-[#070709] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-red-600/50 hover:text-white">
                    <Camera className="h-3.5 w-3.5 text-red-500" />
                    <span>
                      {compressingPhoto
                        ? 'Processing Photo...'
                        : complaintImageUrl
                          ? 'Replace Photo'
                          : 'Take Photo / Upload Image'}
                    </span>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => void handlePhotoSelect(e)}
                      className="hidden"
                    />
                  </label>
                  <span className="text-[11px] text-zinc-500">
                    Optional · Auto-compressed before upload
                  </span>
                </div>

                {complaintImageUrl && (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/70 p-2">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={complaintImageUrl}
                        alt="Issue preview"
                        className="h-12 w-12 rounded-md border border-zinc-700 object-cover"
                      />
                      <span className="text-xs text-zinc-300">Photo ready to attach</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setComplaintImageUrl(null)}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-700 px-2 py-1 text-[11px] text-zinc-300 hover:border-red-500/50 hover:text-red-300"
                    >
                      <X className="h-3 w-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowReportForm(false)}
                  className="min-h-[44px] rounded-lg border border-zinc-800 bg-[#070709] px-4 py-2.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingComplaint || compressingPhoto}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-60"
                >
                  {submittingComplaint ? 'Analyzing & Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
          )}

          {lastLoggedComplaint && !showReportForm && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/90 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-zinc-200">Last logged ticket · Priority:</span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] uppercase tracking-wider ${getSeverityBadge(lastLoggedComplaint.severity)}`}
                >
                  {lastLoggedComplaint.severity}
                </span>
                {lastLoggedComplaint.priorityScore !== undefined && (
                  <span className="tabular-nums font-semibold text-zinc-400">
                    {lastLoggedComplaint.priorityScore}/100
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLastLoggedComplaint(null)}
                className="text-[11px] text-zinc-400 hover:text-white"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Community Issue Feed */}
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md sm:p-6">
            <div className="mb-4 flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                  Community Issue Feed
                </h3>
                <p className="tabular-nums text-xs text-zinc-400">
                  {openComplaintsCount} open · {complaints.length} total
                </p>
              </div>

              <div className="inline-flex rounded-lg border border-zinc-800 bg-[#070709] p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setIssueFilter('OPEN')}
                  className={`rounded-md px-3 py-1 font-bold uppercase tracking-wider transition ${
                    issueFilter === 'OPEN'
                      ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Open ({openComplaintsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setIssueFilter('ALL')}
                  className={`rounded-md px-3 py-1 font-bold uppercase tracking-wider transition ${
                    issueFilter === 'ALL'
                      ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  All ({complaints.length})
                </button>
              </div>
            </div>

            {loading ? (
              <FacilityListSkeleton cards={3} />
            ) : visibleComplaints.length === 0 ? (
              <p className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
                {issueFilter === 'OPEN' && complaints.length > 0
                  ? 'No active open issues right now—switch to All to inspect resolved tickets.'
                  : 'No reported issues yet.'}
              </p>
            ) : (
              <div className="space-y-3">
                {visibleComplaints.map((complaint) => {
                  const isOpen = complaint.status !== 'RESOLVED';
                  return (
                    <div
                      key={complaint.id}
                      className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-zinc-800 bg-[#070709] p-4 transition hover:border-red-600/40 sm:flex-row sm:items-center sm:gap-4"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        {complaint.equipment && (
                          <img
                            src={getEquipmentImage(
                              complaint.equipment.name,
                              complaint.equipment.imageUrl,
                            )}
                            alt={complaint.equipment.name}
                            loading="lazy"
                            decoding="async"
                            className="h-12 w-12 shrink-0 rounded-lg border border-zinc-700 object-cover"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${getSeverityBadge(complaint.severity)}`}
                            >
                              {complaint.severity}
                            </span>
                            {complaint.priorityScore !== undefined && (
                              <span className="tabular-nums rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-semibold text-zinc-300">
                                {complaint.priorityScore}/100
                              </span>
                            )}
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${getComplaintStatusBadge(complaint.status)}`}
                            >
                              {complaint.status.replace(/_/g, ' ')}
                            </span>
                            {complaint.equipment && (
                              <span className="text-xs font-medium text-amber-400">
                                {complaint.equipment.name}
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm font-medium text-white">{complaint.title}</h4>
                          <p className="text-xs leading-relaxed text-zinc-400">
                            {complaint.description}
                          </p>
                          {complaint.imageUrl && (
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() => setLightboxImageUrl(complaint.imageUrl ?? null)}
                                className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900/80 p-1 transition hover:border-red-500/50"
                              >
                                <img
                                  src={complaint.imageUrl}
                                  alt={`Photo for ${complaint.title}`}
                                  loading="lazy"
                                  decoding="async"
                                  className="h-12 w-12 rounded-md object-cover"
                                />
                                <span className="pr-1.5 text-[11px] font-medium text-zinc-300">
                                  View photo
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!isOpen || Boolean(busyActionId) || complaint.hasUpvoted}
                        onClick={() => void handleUpvoteComplaint(complaint)}
                        className={`flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-lg border px-3 py-2 transition sm:min-h-0 sm:w-auto sm:flex-col sm:gap-0 ${
                          complaint.hasUpvoted
                            ? 'border-red-500/60 bg-red-600/15 text-red-300'
                            : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-red-600/50 hover:text-red-300'
                        } disabled:cursor-default disabled:opacity-75`}
                      >
                        <span className="text-[11px] leading-none">▲</span>
                        <span className="tabular-nums text-xs font-semibold leading-none sm:mt-1">
                          {complaint.upvoteCount}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {lightboxImageUrl && (
        <div
          onClick={() => setLightboxImageUrl(null)}
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 p-3 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxImageUrl(null)}
              aria-label="Close photo preview"
              className="absolute right-4 top-4 rounded-lg border border-zinc-700 bg-[#070709]/90 p-1.5 text-zinc-200 hover:border-red-500/60 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={lightboxImageUrl}
              alt="Complaint attachment"
              className="max-h-[82vh] w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function getBmiDetails(heightCm: number, weightKg: number): {
  bmi: string;
  category: 'Underweight' | 'Normal' | 'Overweight' | 'Obese';
  badgeClass: string;
} | null {
  if (!Number.isFinite(heightCm) || !Number.isFinite(weightKg) || heightCm <= 0 || weightKg <= 0) {
    return null;
  }
  const heightM = heightCm / 100;
  const raw = weightKg / (heightM * heightM);
  const bmi = raw.toFixed(1);

  if (raw < 18.5) {
    return {
      bmi,
      category: 'Underweight',
      badgeClass: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
    };
  }
  if (raw < 25) {
    return {
      bmi,
      category: 'Normal',
      badgeClass: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400',
    };
  }
  if (raw < 30) {
    return {
      bmi,
      category: 'Overweight',
      badgeClass: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    };
  }
  return {
    bmi,
    category: 'Obese',
    badgeClass: 'border-red-500/50 bg-red-600/20 text-red-200',
  };
}

/** /member/coach — GymSpottr Fitness & Diet Coach + Compact BMI Calculator */
export function MemberCoachPage() {
  const { pushToast } = useOutletContext<MemberPortalContext>();
  const [bmiHeightCm, setBmiHeightCm] = useState('175');
  const [bmiWeightKg, setBmiWeightKg] = useState('72');
  const [prefillRequest, setPrefillRequest] = useState<{ id: number; text: string } | null>(null);

  const bmiDetails = getBmiDetails(Number(bmiHeightCm), Number(bmiWeightKg));

  const handlePrefillPlanFromBmi = () => {
    if (!bmiDetails) return;
    setPrefillRequest({
      id: Date.now(),
      text: `My height is ${bmiHeightCm} cm and weight is ${bmiWeightKg} kg (BMI ${bmiDetails.bmi}, ${bmiDetails.category}). Build me a practical 6-day workout split and Indian diet plan.`,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-red-500">
          Training &amp; Nutrition
        </p>
        <h1 className="font-display mt-1 text-3xl font-black uppercase italic tracking-tight text-white">
          Fitness Coach
        </h1>
      </div>

      {/* Compact BMI Calculator Card */}
      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-5">
        <div className="grid gap-4 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-3">
            <p className="text-[11px] font-bold uppercase tracking-widest text-red-500">
              Body Metrics
            </p>
            <h2 className="font-display mt-0.5 text-xl font-extrabold uppercase italic text-white">
              BMI Calculator
            </h2>
            <p className="text-xs text-zinc-400">Instant assessment for your training plan.</p>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:col-span-4">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                Height (cm)
              </label>
              <input
                type="number"
                min={50}
                max={260}
                value={bmiHeightCm}
                onChange={(e) => setBmiHeightCm(e.target.value)}
                className="tabular-nums min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3 py-2 text-base text-white outline-none focus:border-red-600 sm:text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                Weight (kg)
              </label>
              <input
                type="number"
                min={20}
                max={300}
                step="0.5"
                value={bmiWeightKg}
                onChange={(e) => setBmiWeightKg(e.target.value)}
                className="tabular-nums min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3 py-2 text-base text-white outline-none focus:border-red-600 sm:text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-zinc-800 bg-[#070709] px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center lg:col-span-5">
            {bmiDetails ? (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Calculated BMI
                </p>
                <div className="mt-0.5 flex items-center gap-2.5">
                  <span className="tabular-nums text-2xl font-black text-white">
                    {bmiDetails.bmi}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${bmiDetails.badgeClass}`}
                  >
                    {bmiDetails.category}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-zinc-400">Enter valid height and weight</p>
            )}

            <button
              type="button"
              disabled={!bmiDetails}
              onClick={handlePrefillPlanFromBmi}
              className="min-h-[44px] w-full rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-md shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-40 sm:w-auto"
            >
              Ask Coach for a plan
            </button>
          </div>
        </div>
      </section>

      <MemberFitnessChat
        prefillRequest={prefillRequest}
        onError={(message) => pushToast('error', message)}
      />
    </div>
  );
}

export const MemberDashboard = MemberFloorPage;
