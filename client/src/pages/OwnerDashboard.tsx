import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Link, Outlet, useOutletContext } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  IndianRupee,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Printer,
  Search,
  Send,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { CheckoutModal } from '../components/CheckoutModal.tsx';
import { CircularCrowdGauge } from '../components/CircularCrowdGauge.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { Footer } from '../components/Footer.tsx';
import { Navbar } from '../components/Navbar.tsx';
import { RecentCheckInsList } from '../components/RecentCheckInsList.tsx';
import {
  FacilityListSkeleton,
  Skeleton,
  TableRowsSkeleton,
} from '../components/Skeleton.tsx';
import { ToastStack, type ToastItem } from '../components/ToastStack.tsx';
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
import { extractBlobErrorMessage, triggerCsvBlobDownload } from '../lib/csvDownload.ts';
import { compressImageFile } from '../lib/imageUpload.ts';
import { formatIstDateTime12h, getIstDateKey } from '../lib/timeFormat.ts';
import {
  buildScanDeepLink,
  formatInr,
  getBillingCycleLabel,
  getBillingCycleSubtitle,
  resolveBillingCycle,
} from '../lib/format.ts';
import { downloadReceiptPdf } from '../lib/pdf.ts';
import {
  buildSmartRenewalMessage,
  normalizeIndianPhone,
  type RenewalMessageTone,
} from '../lib/renewalMessage.ts';
import type {
  BillingCycle,
  Complaint,
  ComplaintStatus,
  Equipment,
  LiveAttendanceResponse,
  MembershipPlan,
  PaymentMethod,
  Subscription,
  SubscriptionStatus,
  User,
} from '../types/index.ts';

interface AiReminderModalState {
  subscription: Subscription;
  phone: string;
  tone: RenewalMessageTone;
  daysRemaining: number;
  loading: boolean;
  message: string;
  copied: boolean;
}

interface MemberLedgerRow {
  userId: string;
  fullName: string;
  email: string;
  latestSub: Subscription;
  totalPaid: number;
  planCount: number;
  activeEndDate: string | null;
}

export interface OwnerPortalContext {
  live: LiveAttendanceResponse | null;
  members: User[];
  plans: MembershipPlan[];
  subscriptions: Subscription[];
  equipmentList: Equipment[];
  complaints: Complaint[];
  loading: boolean;
  busyId: string | null;
  activeMemberCount: number;
  totalRevenue: number;
  openComplaintsCount: number;
  loadData: () => Promise<void>;
  pushToast: (type: ToastItem['type'], message: string, title?: string) => void;
  setBusyId: (id: string | null) => void;
  handleToggleFreeze: (sub: Subscription) => Promise<void>;
  handleGenerateSmartReminder: (sub: Subscription) => Promise<void>;
  openOwnerCheckout: (
    member: { id: string; fullName: string },
    plan: MembershipPlan,
    activeEndDate?: string | null,
  ) => void;
}

export function OwnerLayout() {
  const { gym } = useAuth();
  const [live, setLive] = useState<LiveAttendanceResponse | null>(null);
  const [members, setMembers] = useState<User[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [equipmentList, setEquipmentList] = useState<Equipment[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);

  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reminderModal, setReminderModal] = useState<AiReminderModalState | null>(null);

  const [checkoutTarget, setCheckoutTarget] = useState<{
    memberId: string;
    memberName: string;
    plan: MembershipPlan;
    activeEndDate?: string | null;
  } | null>(null);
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

  const loadData = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    try {
      const results = await Promise.allSettled([
        api.get<LiveAttendanceResponse>('/attendance/live', { signal: controller.signal }),
        api.get<User[]>('/memberships/members', { signal: controller.signal }),
        api.get<MembershipPlan[]>('/memberships/owner/plans', { signal: controller.signal }),
        api.get<Subscription[]>('/memberships/subscriptions', { signal: controller.signal }),
        api.get<Equipment[]>('/facility/equipment', { signal: controller.signal }),
        api.get<Complaint[]>('/facility/complaints', { signal: controller.signal }),
      ]);

      if (controller.signal.aborted) return;

      const [liveRes, membersRes, plansRes, subsRes, eqRes, complaintsRes] = results;
      if (liveRes.status === 'fulfilled') setLive(liveRes.value.data);
      if (membersRes.status === 'fulfilled') setMembers(membersRes.value.data);
      if (plansRes.status === 'fulfilled') setPlans(plansRes.value.data);
      if (subsRes.status === 'fulfilled') setSubscriptions(subsRes.value.data);
      if (eqRes.status === 'fulfilled') setEquipmentList(eqRes.value.data);
      if (complaintsRes.status === 'fulfilled') setComplaints(complaintsRes.value.data);

      const firstRejected = results.find(
        (r) => r.status === 'rejected' && !isCancelledError(r.reason),
      ) as PromiseRejectedResult | undefined;
      if (firstRejected && results.every((r) => r.status === 'rejected')) {
        const msg = getApiErrorMessage(firstRejected.reason, 'Failed to load owner dashboard.');
        setSyncError(msg);
        pushToast('error', msg, 'Sync error');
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
    void loadData();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadData();
      }
    }, 30_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      fetchAbortRef.current?.abort();
    };
  }, [loadData]);

  const activeMemberCount = useMemo(
    () => new Set(subscriptions.filter((s) => s.status === 'ACTIVE').map((s) => s.userId)).size,
    [subscriptions],
  );

  const totalRevenue = useMemo(
    () =>
      subscriptions
        .filter((s) => s.status !== 'PENDING' && s.status !== 'REJECTED')
        .reduce((sum, s) => sum + s.amountPaid, 0),
    [subscriptions],
  );

  const openComplaintsCount = useMemo(
    () => complaints.filter((c) => c.status !== 'RESOLVED').length,
    [complaints],
  );

  const handleToggleFreeze = useCallback(
    async (sub: Subscription) => {
      if (busyId) return;
      setBusyId(sub.id);
      try {
        await api.post(`/memberships/${sub.id}/freeze`);
        pushToast(
          'success',
          sub.status === 'ACTIVE'
            ? 'Subscription frozen.'
            : 'Subscription unfrozen and end date extended.',
          'Status updated',
        );
        await loadData();
      } catch (err) {
        pushToast('error', getApiErrorMessage(err, 'Failed to toggle freeze status.'));
      } finally {
        setBusyId(null);
      }
    },
    [loadData, pushToast],
  );

  const handleGenerateSmartReminder = useCallback(
    async (sub: Subscription) => {
      const matchedMember = members.find((m) => m.id === sub.userId);
      const rawPhone = sub.user?.phone ?? matchedMember?.phone ?? '';
      const fullName = sub.user?.fullName ?? matchedMember?.fullName ?? 'Member';
      const planName = sub.plan?.name ?? 'Membership';
      const gymName = gym?.name ?? sub.gym?.name ?? 'our gym';

      const built = buildSmartRenewalMessage({
        fullName,
        planName,
        gymName,
        endDate: sub.endDate,
        status: sub.status,
      });

      setReminderModal({
        subscription: sub,
        phone: rawPhone,
        tone: built.tone,
        daysRemaining: built.daysRemaining,
        loading: false,
        message: built.message,
        copied: false,
      });
    },
    [gym?.name, members],
  );

  const handleAiRewriteReminder = async () => {
    if (!reminderModal || reminderModal.loading) return;
    const sub = reminderModal.subscription;
    setReminderModal((prev) => (prev ? { ...prev, loading: true, copied: false } : null));
    try {
      const { data } = await api.post<{ message: string }>(
        `/memberships/${sub.id}/ai-reminder`,
      );
      setReminderModal((prev) =>
        prev
          ? {
              ...prev,
              loading: false,
              message: data.message,
              copied: false,
            }
          : null,
      );
    } catch (err) {
      setReminderModal((prev) => (prev ? { ...prev, loading: false } : null));
      pushToast('error', getApiErrorMessage(err, 'Could not rewrite message with AI.'));
    }
  };

  const handleResetReminderTemplate = () => {
    if (!reminderModal) return;
    const sub = reminderModal.subscription;
    const matchedMember = members.find((m) => m.id === sub.userId);
    const built = buildSmartRenewalMessage({
      fullName: sub.user?.fullName ?? matchedMember?.fullName ?? 'Member',
      planName: sub.plan?.name ?? 'Membership',
      gymName: gym?.name ?? sub.gym?.name ?? 'our gym',
      endDate: sub.endDate,
      status: sub.status,
    });
    setReminderModal((prev) =>
      prev
        ? {
            ...prev,
            message: built.message,
            tone: built.tone,
            daysRemaining: built.daysRemaining,
            copied: false,
          }
        : null,
    );
  };

  const handleCopyReminder = async () => {
    if (!reminderModal?.message) return;
    try {
      await navigator.clipboard.writeText(reminderModal.message);
      setReminderModal((prev) => (prev ? { ...prev, copied: true } : null));
      pushToast('success', 'Renewal message copied to clipboard.', 'Copied');
    } catch {
      pushToast('error', 'Clipboard access denied. Please copy manually.');
    }
  };

  const handleConfirmOwnerCheckout = async (paymentMethod: PaymentMethod, amountPaid: number) => {
    if (!checkoutTarget || checkoutSubmitting) return;
    setCheckoutSubmitting(true);
    try {
      await api.post('/memberships/subscribe', {
        userId: checkoutTarget.memberId,
        planId: checkoutTarget.plan.id,
        amountPaid,
        paymentMethod,
      });
      pushToast(
        'success',
        `${checkoutTarget.plan.name} assigned to ${checkoutTarget.memberName} (${formatInr(amountPaid)} · ${paymentMethod}).`,
        'Membership updated',
      );
      setCheckoutTarget(null);
      await loadData();
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Failed to assign subscription.'));
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-x-hidden pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-zinc-100 md:pb-0">
      <img
        src="/gym-hero.jpg"
        alt=""
        aria-hidden="true"
        className="no-print pointer-events-none fixed inset-0 z-0 h-full w-full object-cover object-center opacity-40"
      />
      <div className="no-print pointer-events-none fixed inset-0 z-0 bg-gradient-to-b from-black/75 via-black/50 to-[#09090b]/90" />

      <Navbar />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-3.5 py-4 sm:px-6 sm:py-6">
        {syncError && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-600/15 px-4 py-3 text-xs text-red-200">
            <span>{syncError}</span>
            <button
              type="button"
              onClick={() => void loadData()}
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
              members,
              plans,
              subscriptions,
              equipmentList,
              complaints,
              loading,
              busyId,
              activeMemberCount,
              totalRevenue,
              openComplaintsCount,
              loadData,
              pushToast,
              setBusyId,
              handleToggleFreeze,
              handleGenerateSmartReminder,
              openOwnerCheckout: (member, plan, activeEndDate) =>
                setCheckoutTarget({
                  memberId: member.id,
                  memberName: member.fullName,
                  plan,
                  activeEndDate,
                }),
            } satisfies OwnerPortalContext
          }
        />
      </main>

      <CheckoutModal
        key={checkoutTarget ? `${checkoutTarget.memberId}-${checkoutTarget.plan.id}` : 'closed'}
        isOpen={Boolean(checkoutTarget)}
        plan={checkoutTarget?.plan ?? null}
        memberName={checkoutTarget?.memberName ?? 'Member'}
        existingActiveEndDate={checkoutTarget?.activeEndDate}
        allowEditAmount
        mode="owner"
        submitting={checkoutSubmitting}
        onClose={() => setCheckoutTarget(null)}
        onConfirm={handleConfirmOwnerCheckout}
      />

      {/* Smart Renewal Message Modal */}
      {reminderModal && (() => {
        const normalizedPhone = normalizeIndianPhone(reminderModal.phone);
        const encodedMessage = encodeURIComponent(reminderModal.message);
        const whatsappHref = normalizedPhone
          ? `https://wa.me/${normalizedPhone}?text=${encodedMessage}`
          : undefined;
        const smsHref = normalizedPhone
          ? `sms:+${normalizedPhone}?body=${encodedMessage}`
          : undefined;

        const toneBadge =
          reminderModal.tone === 'EXPIRED'
            ? { label: 'Expired', cls: 'border-red-500/40 bg-red-600/15 text-red-300' }
            : reminderModal.tone === 'EXPIRING_SOON'
              ? {
                  label:
                    reminderModal.daysRemaining === 0
                      ? 'Expires Today'
                      : `${reminderModal.daysRemaining}d Left`,
                  cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
                }
              : reminderModal.tone === 'FROZEN'
                ? { label: 'Frozen', cls: 'border-sky-500/35 bg-sky-500/10 text-sky-300' }
                : {
                    label: `Active · ${reminderModal.daysRemaining}d Left`,
                    cls: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
                  };

        return (
          <div className="no-print fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
            <div className="animate-toast-in my-auto max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-800/80 bg-zinc-900/95 p-4 shadow-2xl sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-lg font-extrabold uppercase italic text-white">
                        Smart Renewal Message
                      </h3>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${toneBadge.cls}`}
                      >
                        {toneBadge.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {reminderModal.subscription.user?.fullName ?? 'Member'} ·{' '}
                      {reminderModal.subscription.plan?.name} ·{' '}
                      {normalizedPhone ? (
                        <span className="tabular-nums text-zinc-300">+{normalizedPhone}</span>
                      ) : (
                        <span className="text-amber-400/90">No phone saved</span>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReminderModal(null)}
                  className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400">Message preview (editable)</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={reminderModal.loading}
                      onClick={handleResetReminderTemplate}
                      className="font-medium text-zinc-400 transition hover:text-white disabled:opacity-50"
                    >
                      Reset Template
                    </button>
                    <button
                      type="button"
                      disabled={reminderModal.loading}
                      onClick={() => void handleAiRewriteReminder()}
                      className="inline-flex items-center gap-1 font-medium text-red-400 transition hover:text-red-300 disabled:opacity-50"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>AI Rewrite</span>
                    </button>
                  </div>
                </div>

                {reminderModal.loading ? (
                  <div className="flex h-28 items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-[#070709] text-xs text-red-400">
                    <Sparkles className="h-4 w-4 animate-spin" />
                    <span>Drafting message variation...</span>
                  </div>
                ) : (
                  <textarea
                    rows={4}
                    value={reminderModal.message}
                    onChange={(e) =>
                      setReminderModal((prev) =>
                        prev ? { ...prev, message: e.target.value, copied: false } : null,
                      )
                    }
                    className="w-full rounded-xl border border-zinc-800 bg-[#070709] p-3.5 text-sm leading-relaxed text-zinc-100 outline-none focus:border-red-600"
                  />
                )}
              </div>

              <div className="mt-4 flex flex-col gap-3 border-t border-zinc-800/80 pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  {whatsappHref && reminderModal.message.trim() && !reminderModal.loading ? (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-600/20 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-emerald-200 transition hover:bg-emerald-600/30 hover:text-white"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send via WhatsApp</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex min-h-[44px] flex-1 cursor-not-allowed items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-zinc-500 opacity-60"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send via WhatsApp</span>
                    </button>
                  )}

                  {smsHref && reminderModal.message.trim() && !reminderModal.loading ? (
                    <a
                      href={smsHref}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-600/15 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-sky-200 transition hover:bg-sky-600/25 hover:text-white"
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      <span>Send via SMS</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex min-h-[44px] flex-1 cursor-not-allowed items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-zinc-500 opacity-60"
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      <span>Send via SMS</span>
                    </button>
                  )}
                </div>

                {!normalizedPhone && (
                  <p className="text-[11px] text-amber-400/90">
                    No phone saved for this member—WhatsApp and SMS direct send are disabled. Use
                    Copy Message below.
                  </p>
                )}

                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setReminderModal(null)}
                    className="min-h-[44px] rounded-lg border border-zinc-800 bg-[#070709] px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={reminderModal.loading || !reminderModal.message}
                    onClick={() => void handleCopyReminder()}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-50"
                  >
                    {reminderModal.copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Message</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <Footer variant="portal" />
    </div>
  );
}

/** /owner — Command Desk & Deep-Link Printable Master QR */
export function OwnerOverviewPage() {
  const { gym } = useAuth();
  const {
    live,
    members,
    subscriptions,
    equipmentList,
    loading,
    activeMemberCount,
    totalRevenue,
    openComplaintsCount,
  } = useOutletContext<OwnerPortalContext>();

  const crowdBadge = live ? getCrowdBadge(live.status, live.activeCount) : null;
  const masterQrDeepLink = buildScanDeepLink(gym?.masterQrCode);
  const todaysCheckIns = useMemo(() => {
    if (!live) return [];
    const todayIstKey = getIstDateKey();
    return live.recentLogs
      .filter((log) => getIstDateKey(log.checkInTime) === todayIstKey)
      .sort((a, b) => new Date(b.checkInTime).getTime() - new Date(a.checkInTime).getTime());
  }, [live]);

  return (
    <div className="space-y-6">
      {/* Subtle Banner */}
      <div className="no-print relative overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/90 shadow-md">
        <img
          src="/gym-weights.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-45"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/75 via-black/50 to-[#09090b]/90" />
        <div className="relative flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-end sm:p-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-red-500">
              YOUR ONLY COMPETITION IS IN THE MIRROR.
            </p>
            <h1 className="font-display mt-1 text-3xl font-black uppercase italic tracking-tight text-white sm:text-4xl">
              Owner Command Center
            </h1>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
            <Link
              to="/owner/members"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-zinc-700/80 bg-[#070709]/90 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-zinc-100 transition hover:border-red-600/40 hover:text-white"
            >
              <span>Members &amp; Billing</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/owner/facility"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-zinc-700/80 bg-[#070709]/90 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-zinc-100 transition hover:border-red-600/40 hover:text-white"
            >
              <span>Facility &amp; Triage</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Circular Live Gauge + KPI Strip + Deep-Link Printable Master QR Standee */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Live Circular Floor Attendance Gauge */}
        <div className="no-print flex flex-col items-center justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6 lg:col-span-4">
          <div className="flex w-full items-center justify-between gap-2">
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-zinc-300">
                Live Floor Occupancy
              </span>
              <span className="text-[11px] text-zinc-400">Real-time floor count</span>
            </div>
            {crowdBadge && (
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${crowdBadge.classes}`}
              >
                {crowdBadge.label}
              </span>
            )}
          </div>

          <div className="my-3">
            {loading || !live ? (
              <Skeleton className="h-44 w-44 rounded-full" />
            ) : (
              <CircularCrowdGauge
                activeCount={live.activeCount}
                maxCapacity={live.maxCapacity}
                occupancyPercent={live.occupancyPercent}
                status={live.status}
                size="lg"
              />
            )}
          </div>

          {loading || !live ? (
            <Skeleton className="h-3.5 w-40" />
          ) : (
            <p className="tabular-nums text-xs text-zinc-400">
              {live.occupancyPercent}% of {live.maxCapacity} floor capacity
            </p>
          )}
        </div>

        {/* 3 Operational KPI Cards */}
        <div className="no-print grid gap-4 sm:grid-cols-3 lg:col-span-4 lg:grid-cols-1">
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-5 shadow-md transition hover:border-red-600/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Active Members
              </span>
              <Users className="h-4 w-4 text-red-500" />
            </div>
            {loading ? (
              <div className="mt-3 space-y-2">
                <Skeleton className="h-8 w-16" />
                <Skeleton className="h-3 w-28" />
              </div>
            ) : (
              <>
                <p className="tabular-nums mt-2 text-3xl font-bold text-white">
                  {activeMemberCount}
                </p>
                <p className="tabular-nums mt-1 text-xs text-zinc-400">
                  {members.length} registered member(s)
                </p>
              </>
            )}
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-5 shadow-md transition hover:border-red-600/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Total Revenue
              </span>
              <IndianRupee className="h-4 w-4 text-amber-400" />
            </div>
            {loading ? (
              <div className="mt-3 space-y-2">
                <Skeleton className="h-8 w-28" />
                <Skeleton className="h-3 w-24" />
              </div>
            ) : (
              <>
                <p className="tabular-nums mt-2 text-3xl font-bold text-amber-400">
                  {formatInr(totalRevenue)}
                </p>
                <p className="tabular-nums mt-1 text-xs text-zinc-400">
                  Across {subscriptions.length} receipt(s)
                </p>
              </>
            )}
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-5 shadow-md transition hover:border-red-600/40">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Open Complaints
              </span>
              <ShieldAlert className="h-4 w-4 text-red-500" />
            </div>
            {loading ? (
              <div className="mt-3 space-y-2">
                <Skeleton className="h-8 w-14" />
                <Skeleton className="h-3 w-28" />
              </div>
            ) : (
              <>
                <p className="tabular-nums mt-2 text-3xl font-bold text-white">
                  {openComplaintsCount}
                </p>
                <p className="tabular-nums mt-1 text-xs text-zinc-400">
                  {equipmentList.length} tracked machine(s)
                </p>
              </>
            )}
          </div>
        </div>

        {/* Printable Deep-Link Master QR Standee */}
        <div className="print-standee flex flex-col items-center justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 text-center shadow-md transition hover:border-red-600/40 sm:p-6 lg:col-span-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-red-500">
              Master Entrance QR
            </p>
            <h2 className="font-display mt-1 text-xl font-extrabold uppercase italic text-white">
              {gym?.name ?? 'GymSpottr Club'}
            </h2>
            <p className="text-xs text-zinc-400">
              Scan with any phone camera to open GymSpottr &amp; check in
            </p>
          </div>

          <div className="my-4 rounded-xl bg-white p-3">
            <QRCodeSVG value={masterQrDeepLink} size={136} level="M" />
          </div>

          <div className="w-full space-y-3">
            <p className="font-mono text-xs font-bold tracking-wider text-amber-400">
              {gym?.masterQrCode}
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Standee</span>
            </button>
          </div>
        </div>
      </div>

      {/* Recent Check-Ins (Today IST) */}
      <RecentCheckInsList
        logs={todaysCheckIns}
        loading={loading}
        subtitle="Today's floor scans (IST)"
        emptyTitle="No check-ins yet today."
        emptySubtitle="Older attendance history is available anytime under Owner Settings → Data & Backups."
        className="no-print"
      />
    </div>
  );
}

const LEDGER_PAGE_SIZE = 10;

const PLAN_PRESETS: Array<{
  label: string;
  name: string;
  billingCycle: BillingCycle;
  price: number;
  freezeDaysAllowed: number;
}> = [
  { label: 'Monthly — ₹1,200', name: 'Monthly', billingCycle: 'MONTHLY', price: 1200, freezeDaysAllowed: 5 },
  { label: 'Quarterly — ₹3,000', name: 'Quarterly', billingCycle: 'QUARTERLY', price: 3000, freezeDaysAllowed: 12 },
  { label: 'Yearly — ₹10,000', name: 'Yearly', billingCycle: 'YEARLY', price: 10000, freezeDaysAllowed: 30 },
];

/** /owner/members — Gym Membership Plans, Assign/Renew & ₹ Billing */
export function OwnerMembersPage() {
  const { gym } = useAuth();
  const {
    members,
    plans,
    subscriptions,
    loading,
    busyId,
    loadData,
    pushToast,
    setBusyId,
    handleToggleFreeze,
    handleGenerateSmartReminder,
    openOwnerCheckout,
  } = useOutletContext<OwnerPortalContext>();

  const [memberSearch, setMemberSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | SubscriptionStatus>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [membersTab, setMembersTab] = useState<'members' | 'plans'>('members');
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [downloadingMembersCsv, setDownloadingMembersCsv] = useState(false);

  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState('');

  // Plans Manager state
  const [showNewPlanForm, setShowNewPlanForm] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanPrice, setNewPlanPrice] = useState('1200');
  const [newPlanCycle, setNewPlanCycle] = useState<BillingCycle>('MONTHLY');
  const [newPlanFreeze, setNewPlanFreeze] = useState('5');
  const [savingNewPlan, setSavingNewPlan] = useState(false);

  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [editPlanName, setEditPlanName] = useState('');
  const [editPlanPrice, setEditPlanPrice] = useState('');
  const [editPlanCycle, setEditPlanCycle] = useState<BillingCycle>('MONTHLY');
  const [editPlanFreeze, setEditPlanFreeze] = useState('');
  const [savingEditPlan, setSavingEditPlan] = useState(false);
  const [pendingDeletePlan, setPendingDeletePlan] = useState<MembershipPlan | null>(null);

  const activePlans = useMemo(() => plans.filter((p) => p.isActive), [plans]);

  useEffect(() => {
    if (!selectedUserId && members[0]?.id) {
      setSelectedUserId(members[0].id);
    }
    if (activePlans.length > 0 && !activePlans.some((p) => p.id === selectedPlanId)) {
      setSelectedPlanId(activePlans[0]?.id ?? '');
    }
  }, [activePlans, members, selectedPlanId, selectedUserId]);

  const pendingSubscriptions = useMemo(
    () => subscriptions.filter((s) => s.status === 'PENDING'),
    [subscriptions],
  );

  const memberLedgerRows = useMemo<MemberLedgerRow[]>(() => {
    const grouped = new Map<string, Subscription[]>();
    for (const sub of subscriptions) {
      if (sub.status === 'PENDING' || sub.status === 'REJECTED') continue;
      const list = grouped.get(sub.userId) ?? [];
      list.push(sub);
      grouped.set(sub.userId, list);
    }

    const rows: MemberLedgerRow[] = [];
    for (const [userId, subs] of grouped.entries()) {
      const sorted = [...subs].sort(
        (a, b) => new Date(b.endDate).getTime() - new Date(a.endDate).getTime(),
      );
      const activeSub =
        sorted.find((s) => s.status === 'ACTIVE') ??
        sorted.find((s) => s.status === 'FROZEN') ??
        sorted[0];

      if (!activeSub) continue;

      const totalPaid = subs.reduce((sum, s) => sum + s.amountPaid, 0);
      const activeEndDate =
        sorted.find((s) => s.status === 'ACTIVE' && new Date(s.endDate) > new Date())?.endDate ??
        null;

      rows.push({
        userId,
        fullName: activeSub.user?.fullName ?? 'Member',
        email: activeSub.user?.email ?? '',
        latestSub: activeSub,
        totalPaid,
        planCount: subs.length,
        activeEndDate,
      });
    }

    return rows.sort(
      (a, b) =>
        new Date(b.latestSub.createdAt).getTime() - new Date(a.latestSub.createdAt).getTime(),
    );
  }, [subscriptions]);

  const filteredLedgerRows = useMemo(() => {
    const query = memberSearch.trim().toLowerCase();
    return memberLedgerRows.filter((row) => {
      if (statusFilter !== 'ALL' && row.latestSub.status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      const haystack = [
        row.fullName,
        row.email,
        row.latestSub.plan?.name ?? '',
        row.latestSub.receiptNumber,
        row.latestSub.status,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [memberLedgerRows, memberSearch, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredLedgerRows.length / LEDGER_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * LEDGER_PAGE_SIZE;
    return filteredLedgerRows.slice(start, start + LEDGER_PAGE_SIZE);
  }, [filteredLedgerRows, safePage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [memberSearch, statusFilter]);

  const handleOpenAssignModal = (e: FormEvent) => {
    e.preventDefault();
    const member = members.find((m) => m.id === selectedUserId);
    const plan = activePlans.find((p) => p.id === selectedPlanId);
    if (!member || !plan) return;
    const existingRow = memberLedgerRows.find((r) => r.userId === member.id);
    setShowAssignForm(false);
    openOwnerCheckout(member, plan, existingRow?.activeEndDate ?? null);
  };

  const handleApprovePendingPayment = async (sub: Subscription) => {
    if (busyId) return;
    setBusyId(sub.id);
    try {
      await api.post(`/memberships/${sub.id}/approve`);
      pushToast(
        'success',
        `Approved ${sub.user?.fullName ?? 'member'}'s ${sub.plan?.name ?? 'membership'} payment.`,
        'Pass activated',
      );
      await loadData();
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Failed to approve payment request.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectPendingPayment = async (sub: Subscription) => {
    if (busyId) return;
    setBusyId(sub.id);
    try {
      await api.post(`/memberships/${sub.id}/reject`);
      pushToast(
        'info',
        `Marked ${sub.user?.fullName ?? 'member'}'s pending request as rejected.`,
        'Request rejected',
      );
      await loadData();
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Failed to reject payment request.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadMembersSheet = async () => {
    setDownloadingMembersCsv(true);
    try {
      const response = await api.get<Blob>('/owner/export/members', {
        responseType: 'blob',
      });
      triggerCsvBlobDownload(response.data, 'gymspottr-members.csv');
      pushToast('success', 'Downloaded gymspottr-members.csv.', 'Export ready');
    } catch (err) {
      const msg = await extractBlobErrorMessage(err, 'Failed to download members CSV.');
      pushToast('error', msg);
    } finally {
      setDownloadingMembersCsv(false);
    }
  };

  const applyPreset = (preset: (typeof PLAN_PRESETS)[number]) => {
    setNewPlanName(preset.name);
    setNewPlanPrice(String(preset.price));
    setNewPlanCycle(preset.billingCycle);
    setNewPlanFreeze(String(preset.freezeDaysAllowed));
  };

  const handleCreatePlan = async (e: FormEvent) => {
    e.preventDefault();
    if (savingNewPlan) return;
    setSavingNewPlan(true);
    try {
      const cycleLabel = getBillingCycleLabel(newPlanCycle);
      const trimmedName = newPlanName.trim() || cycleLabel;
      await api.post('/memberships/owner/plans', {
        name: trimmedName,
        billingCycle: newPlanCycle,
        price: Number(newPlanPrice),
        freezeDaysAllowed: Number(newPlanFreeze),
        isActive: true,
      });
      pushToast('success', `${trimmedName} plan created.`, 'Plan added');
      setShowNewPlanForm(false);
      setNewPlanName('');
      await loadData();
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Failed to create plan.'));
    } finally {
      setSavingNewPlan(false);
    }
  };

  const startEditingPlan = (plan: MembershipPlan) => {
    setEditingPlanId(plan.id);
    setEditPlanName(plan.name);
    setEditPlanPrice(String(plan.price));
    setEditPlanCycle(resolveBillingCycle(plan.billingCycle, plan.durationDays));
    setEditPlanFreeze(String(plan.maxFreezeDays));
  };

  const handleSavePlanEdit = async (planId: string) => {
    if (savingEditPlan) return;
    setSavingEditPlan(true);
    try {
      await api.patch(`/memberships/owner/plans/${planId}`, {
        name: editPlanName.trim() || getBillingCycleLabel(editPlanCycle),
        billingCycle: editPlanCycle,
        price: Number(editPlanPrice),
        freezeDaysAllowed: Number(editPlanFreeze),
      });
      pushToast('success', 'Membership plan updated.', 'Plan saved');
      setEditingPlanId(null);
      await loadData();
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Failed to update plan.'));
    } finally {
      setSavingEditPlan(false);
    }
  };

  const handleTogglePlanVisibility = async (plan: MembershipPlan) => {
    if (busyId) return;
    setBusyId(plan.id);
    try {
      await api.patch(`/memberships/owner/plans/${plan.id}`, {
        isActive: !plan.isActive,
      });
      pushToast(
        'success',
        plan.isActive
          ? `${plan.name} is now hidden from members.`
          : `${plan.name} is now active for members.`,
        'Plan visibility updated',
      );
      await loadData();
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Failed to toggle plan status.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePlan = async (plan: MembershipPlan) => {
    if (busyId) return;
    setBusyId(plan.id);
    try {
      await api.delete(`/memberships/owner/plans/${plan.id}`);
      pushToast('success', `${plan.name} plan deleted.`, 'Plan removed');
      setPendingDeletePlan(null);
      await loadData();
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Could not delete plan.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-red-500">
          Subscriptions &amp; Billing
        </p>
        <h1 className="font-display mt-1 text-3xl font-black uppercase italic tracking-tight text-white">
          Members, Plans &amp; ₹ Billing
        </h1>
      </div>

      {/* Segmented Members / Plans Tab Bar + Assign / Renew Toggle */}
      <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div
          role="tablist"
          aria-label="Members and plans views"
          className="grid grid-cols-2 rounded-xl border border-zinc-800 bg-zinc-950/90 p-1 sm:inline-flex"
        >
          <button
            type="button"
            role="tab"
            aria-selected={membersTab === 'members'}
            onClick={() => setMembersTab('members')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] uppercase tracking-wider transition sm:min-h-0 sm:px-4 sm:text-xs ${
              membersTab === 'members'
                ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-md shadow-red-700/20'
                : 'font-semibold text-zinc-400 hover:text-white'
            }`}
          >
            <span className="truncate">Members ({memberLedgerRows.length})</span>
            {pendingSubscriptions.length > 0 && (
              <span className="tabular-nums shrink-0 rounded-full bg-amber-400 px-1.5 py-0.5 text-[11px] font-black leading-none text-zinc-950">
                {pendingSubscriptions.length}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={membersTab === 'plans'}
            onClick={() => setMembersTab('plans')}
            className={`inline-flex min-h-[44px] items-center justify-center rounded-lg px-2.5 py-2 text-[11px] uppercase tracking-wider transition sm:min-h-0 sm:px-4 sm:text-xs ${
              membersTab === 'plans'
                ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-md shadow-red-700/20'
                : 'font-semibold text-zinc-400 hover:text-white'
            }`}
          >
            <span className="truncate">Plans ({plans.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setMembersTab('members');
            setShowAssignForm((open) => !open);
          }}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 sm:w-auto"
        >
          {showAssignForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>{showAssignForm ? 'Close Form' : 'Assign / Renew Plan'}</span>
        </button>
      </div>

      {/* Gym Membership Plans Manager */}
      {membersTab === 'plans' && (
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md sm:p-6">
          <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div>
              <h2 className="font-display text-xl font-extrabold uppercase italic tracking-wide text-white">
                Gym Membership Plans
              </h2>
              <p className="text-xs text-zinc-400">
                Active plans appear immediately in your members&apos; Pass &amp; Billing view.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewPlanForm((v) => !v)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 sm:w-auto"
            >
              {showNewPlanForm ? (
                <X className="h-3.5 w-3.5" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>{showNewPlanForm ? 'Close Form' : 'New Plan'}</span>
            </button>
          </div>

        {showNewPlanForm && (
          <form
            onSubmit={handleCreatePlan}
            className="mt-4 space-y-4 rounded-xl border border-zinc-800 bg-[#070709] p-4"
          >
            <div className="space-y-2">
              <p className="text-[11px] font-medium text-zinc-400">Quick Presets</p>
              <div className="flex flex-wrap gap-2">
                {PLAN_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-300 transition hover:border-red-600/50 hover:text-red-300"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Plan Name</label>
                <input
                  type="text"
                  value={newPlanName}
                  onChange={(e) => setNewPlanName(e.target.value)}
                  placeholder="Monthly"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-red-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Price (₹ INR)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={newPlanPrice}
                  onChange={(e) => setNewPlanPrice(e.target.value)}
                  className="tabular-nums w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-red-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Billing Cycle</label>
                <select
                  value={newPlanCycle}
                  onChange={(e) => setNewPlanCycle(e.target.value as BillingCycle)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-red-600"
                >
                  <option value="MONTHLY">Monthly (1 Month)</option>
                  <option value="QUARTERLY">Quarterly (3 Months)</option>
                  <option value="YEARLY">Yearly (12 Months)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Freeze Days Allowed</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={newPlanFreeze}
                  onChange={(e) => setNewPlanFreeze(e.target.value)}
                  className="tabular-nums w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-red-600"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowNewPlanForm(false)}
                className="min-h-[44px] rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingNewPlan}
                className="min-h-[44px] rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-md shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-50"
              >
                {savingNewPlan ? 'Saving...' : 'Create Plan'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="space-y-3 rounded-xl border border-zinc-800 bg-[#070709] p-4"
              >
                <div className="flex justify-between">
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-5 w-9 rounded-full" />
                </div>
                <Skeleton className="h-7 w-20" />
                <Skeleton className="h-3 w-full" />
              </div>
            ))}
          </div>
        ) : plans.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-zinc-800 p-4 text-xs text-zinc-400">
            No membership plans configured yet. Click + New Plan to create one.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => {
              const isEditing = editingPlanId === plan.id;
              const subCount = plan._count?.subscriptions ?? 0;
              const cycleLabel = getBillingCycleLabel(plan.billingCycle, plan.durationDays);
              const cycleSubtitle = getBillingCycleSubtitle(plan.billingCycle, plan.durationDays);

              return (
                <div
                  key={plan.id}
                  className={`rounded-xl border p-4 transition ${
                    plan.isActive
                      ? 'border-zinc-800 bg-[#070709] hover:border-red-600/40'
                      : 'border-zinc-800/60 bg-[#070709]/50 opacity-75'
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={editPlanName}
                        onChange={(e) => setEditPlanName(e.target.value)}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-sm text-white outline-none focus:border-red-600"
                      />
                      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                        <div>
                          <span className="text-[11px] text-zinc-400">₹ Price</span>
                          <input
                            type="number"
                            min={0}
                            value={editPlanPrice}
                            onChange={(e) => setEditPlanPrice(e.target.value)}
                            className="tabular-nums mt-0.5 min-h-[40px] w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-base text-white outline-none sm:min-h-0 sm:text-xs"
                          />
                        </div>
                        <div>
                          <span className="text-[11px] text-zinc-400">Cycle</span>
                          <select
                            value={editPlanCycle}
                            onChange={(e) => setEditPlanCycle(e.target.value as BillingCycle)}
                            className="mt-0.5 min-h-[40px] w-full rounded-lg border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-base text-white outline-none sm:min-h-0 sm:text-xs"
                          >
                            <option value="MONTHLY">Monthly (1 Month)</option>
                            <option value="QUARTERLY">Quarterly (3 Months)</option>
                            <option value="YEARLY">Yearly (12 Months)</option>
                          </select>
                        </div>
                        <div>
                          <span className="text-[11px] text-zinc-400">Freeze</span>
                          <input
                            type="number"
                            min={0}
                            value={editPlanFreeze}
                            onChange={(e) => setEditPlanFreeze(e.target.value)}
                            className="tabular-nums mt-0.5 min-h-[40px] w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-base text-white outline-none sm:min-h-0 sm:text-xs"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingPlanId(null)}
                          className="rounded-md border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={savingEditPlan}
                          onClick={() => void handleSavePlanEdit(plan.id)}
                          className="rounded-md bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white disabled:opacity-50"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-white">{plan.name}</h3>
                            <span className="rounded-md border border-red-600/40 bg-red-600/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-300">
                              {cycleLabel}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                plan.isActive
                                  ? 'border-amber-500/35 bg-amber-500/10 text-amber-400'
                                  : 'border-zinc-700 bg-zinc-800 text-zinc-400'
                              }`}
                            >
                              {plan.isActive ? 'Active' : 'Hidden'}
                            </span>
                          </div>
                          <p className="tabular-nums mt-1 text-lg font-bold text-amber-400">
                            {formatInr(plan.price)}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={busyId === plan.id}
                          onClick={() => void handleTogglePlanVisibility(plan)}
                          aria-label={plan.isActive ? 'Hide plan' : 'Activate plan'}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition ${
                            plan.isActive
                              ? 'border-red-500/60 bg-red-600/25'
                              : 'border-zinc-700 bg-zinc-800'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full transition ${
                              plan.isActive
                                ? 'translate-x-4 bg-red-500'
                                : 'translate-x-0.5 bg-zinc-400'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="tabular-nums mt-3 flex items-center justify-between text-xs text-zinc-400">
                        <span>{cycleSubtitle}</span>
                        <span>{plan.maxFreezeDays} freeze days</span>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-zinc-800/80 pt-3">
                        <span className="tabular-nums text-[11px] text-zinc-500">
                          {subCount} subscription(s)
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditingPlan(plan)}
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:border-red-600/40 hover:text-white"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === plan.id}
                            onClick={() => setPendingDeletePlan(plan)}
                            aria-label={`Delete ${plan.name} plan`}
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] font-medium text-zinc-400 hover:border-red-500/40 hover:text-red-300 disabled:opacity-40"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
        </section>
      )}

      {/* Members & Billing Tab */}
      {membersTab === 'members' && (
        <div className="space-y-6">
          {/* Pending Member Payment Verifications */}
          {pendingSubscriptions.length > 0 && (
            <section className="rounded-2xl border border-amber-500/35 bg-zinc-900/95 p-4 shadow-md sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                    Action Required
                  </p>
                  <h2 className="font-display text-xl font-extrabold uppercase italic tracking-wide text-white">
                    Pending Payment Approvals ({pendingSubscriptions.length})
                  </h2>
                </div>
                <span className="text-xs text-zinc-400">
                  Verify UPI / desk payment before activating pass
                </span>
              </div>

              <div className="space-y-3">
                {pendingSubscriptions.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-zinc-800 bg-[#070709] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-white">
                          {sub.user?.fullName ?? 'Member'}
                        </p>
                        <span className="rounded-full border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                          {sub.paymentMethod ?? 'UPI'} · {formatInr(sub.amountPaid)}
                        </span>
                        {sub.utrReference && (
                          <span className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-zinc-200">
                            UTR: {sub.utrReference}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400">
                        {sub.plan?.name ?? 'Plan'} · Requested {formatIstDateTime12h(sub.createdAt)}
                        {sub.user?.phone ? ` · ${sub.user.phone}` : ''}
                      </p>
                    </div>

                    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0 sm:flex-wrap sm:items-center">
                      <button
                        type="button"
                        disabled={busyId === sub.id}
                        onClick={() => void handleRejectPendingPayment(sub)}
                        className="min-h-[44px] rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-bold uppercase tracking-wider text-zinc-300 transition hover:border-red-500/50 hover:text-red-300 disabled:opacity-50"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busyId === sub.id}
                        onClick={() => void handleApprovePendingPayment(sub)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-green-500 px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-md shadow-emerald-700/20 transition hover:from-emerald-500 hover:to-green-400 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Approve / Mark as Paid</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
          {/* Collapsible Assign or Renew Plan */}
          {showAssignForm && (
            <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-extrabold uppercase italic tracking-wide text-white">
                    Assign or Renew Plan
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Select a member and active plan to open checkout with chained expiry dates.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAssignForm(false)}
                  aria-label="Close assign plan form"
                  className="rounded-lg border border-zinc-800 bg-[#070709] p-1.5 text-zinc-400 hover:border-zinc-700 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {members.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-zinc-800 p-4 text-xs text-zinc-400">
                  No members have registered with{' '}
                  <span className="font-mono text-amber-400">{gym?.masterQrCode}</span> yet.
                </p>
              ) : activePlans.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-zinc-800 p-4 text-xs text-zinc-400">
                  Activate or create at least one membership plan in the Membership Plans tab before
                  assigning memberships.
                </p>
              ) : (
                <form
                  onSubmit={handleOpenAssignModal}
                  className="mt-4 grid gap-3 sm:grid-cols-3 sm:items-end"
                >
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-400">Member</label>
                    <select
                      required
                      value={selectedUserId}
                      onChange={(e) => setSelectedUserId(e.target.value)}
                      className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3 py-2 text-base text-white outline-none focus:border-red-600 sm:text-sm"
                    >
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.fullName} ({m.email})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-400">
                      Active Membership Plan
                    </label>
                    <select
                      required
                      value={selectedPlanId}
                      onChange={(e) => setSelectedPlanId(e.target.value)}
                      className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3 py-2 text-base text-white outline-none focus:border-red-600 sm:text-sm"
                    >
                      {activePlans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({getBillingCycleLabel(p.billingCycle, p.durationDays)} ·{' '}
                          {formatInr(p.price)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 sm:w-auto"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Proceed to Checkout</span>
                  </button>
                </form>
              )}
            </section>
          )}

          {/* Per-Member Subscription Ledger */}
          <section className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/90 shadow-md">
            <div className="flex flex-col justify-between gap-3 border-b border-zinc-800 px-4 py-4 sm:px-6 xl:flex-row xl:items-center">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                  Member Billing Summary
                </h3>
                <p className="tabular-nums text-xs text-zinc-400">
                  {filteredLedgerRows.length} member(s) · Page {safePage} of {totalPages}
                </p>
              </div>

              <div className="flex flex-col items-stretch gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="grid grid-cols-4 rounded-lg border border-zinc-800 bg-[#070709] p-1 text-[11px] sm:inline-flex">
                  {(['ALL', 'ACTIVE', 'FROZEN', 'EXPIRED'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setStatusFilter(status)}
                      className={`min-h-[38px] rounded-md px-2 py-1 font-bold uppercase tracking-wider transition sm:min-h-0 sm:px-2.5 ${
                        statusFilter === status
                          ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="search"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Search member, email, plan..."
                    className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] py-1.5 pl-8 pr-3 text-base text-white placeholder-zinc-500 outline-none focus:border-red-600 sm:min-h-0 sm:text-xs"
                  />
                </div>

                <button
                  type="button"
                  disabled={downloadingMembersCsv}
                  onClick={() => void handleDownloadMembersSheet()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-red-600/45 bg-red-600/15 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-red-200 transition hover:bg-red-600/25 hover:text-white disabled:opacity-50 sm:min-h-0 sm:w-auto"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{downloadingMembersCsv ? 'Downloading...' : 'Download Members Sheet'}</span>
                </button>
              </div>
            </div>

        {loading ? (
          <TableRowsSkeleton rows={5} />
        ) : paginatedRows.length === 0 ? (
          <p className="p-6 text-center text-xs text-zinc-500">
            {memberLedgerRows.length === 0
              ? 'No member subscriptions recorded yet.'
              : 'No matching members found for this filter.'}
          </p>
        ) : (
          <>
            {/* Mobile Member Cards (< md) */}
            <div className="divide-y divide-zinc-800/80 md:hidden">
              {paginatedRows.map((row) => {
                const sub = row.latestSub;
                return (
                  <div key={row.userId} className="space-y-3 p-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">{row.fullName}</p>
                        <p className="truncate text-xs text-zinc-400">{row.email}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${getSubscriptionBadge(sub.status)}`}
                      >
                        {sub.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-zinc-800/80 bg-[#070709]/80 p-3">
                      <div>
                        <p className="text-[11px] text-zinc-500">Plan</p>
                        <p className="mt-0.5 font-medium text-zinc-200">
                          {sub.plan?.name ?? 'Plan'}
                          {row.planCount > 1 ? ` (${row.planCount}x)` : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] text-zinc-500">Total Paid</p>
                        <p className="tabular-nums mt-0.5 font-bold text-amber-400">
                          {formatInr(row.totalPaid)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-zinc-500">Expiry</p>
                        <p className="tabular-nums mt-0.5 text-zinc-300">
                          {new Date(sub.endDate).toLocaleDateString('en-IN')}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] text-zinc-500">Freeze Bank</p>
                        <p className="tabular-nums mt-0.5 text-zinc-300">
                          {sub.freezeDaysUsed} / {sub.plan?.maxFreezeDays ?? 5}d
                        </p>
                      </div>
                    </div>

                    <p className="font-mono text-[11px] text-zinc-500">
                      {sub.receiptNumber} · {sub.paymentMethod ?? 'UPI'}
                    </p>

                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => void handleGenerateSmartReminder(sub)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-[#070709] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-red-600/40 hover:text-red-300"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-red-500" />
                        <span>Smart Renewal Message</span>
                      </button>

                      <div className="grid grid-cols-2 gap-2">
                        {sub.status !== 'EXPIRED' ? (
                          <button
                            type="button"
                            disabled={busyId === sub.id}
                            onClick={() => void handleToggleFreeze(sub)}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-[#070709] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-red-600/40 disabled:opacity-50"
                          >
                            {sub.status === 'ACTIVE' ? (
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
                        ) : (
                          <div />
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            downloadReceiptPdf({
                              subscription: sub,
                              memberName: row.fullName,
                              memberEmail: row.email,
                              gym,
                            })
                          }
                          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-[#070709] px-3 py-2 text-xs font-medium text-amber-400 transition hover:border-red-600/40 ${
                            sub.status === 'EXPIRED' ? 'col-span-2' : ''
                          }`}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>PDF Receipt</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-800 bg-[#070709] text-[11px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-6 py-3">Member</th>
                    <th className="px-6 py-3">Active / Latest Plan</th>
                    <th className="px-6 py-3">Expiry Date</th>
                    <th className="px-6 py-3">Total Paid</th>
                    <th className="px-6 py-3">Freeze Bank</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/80">
                  {paginatedRows.map((row) => {
                    const sub = row.latestSub;
                    return (
                      <tr key={row.userId} className="transition hover:bg-zinc-800/40">
                        <td className="px-6 py-4">
                          <p className="font-medium text-white">{row.fullName}</p>
                          <p className="text-xs text-zinc-400">{row.email}</p>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <span className="text-zinc-200">{sub.plan?.name ?? 'Plan'}</span>
                            {row.planCount > 1 && (
                              <span className="tabular-nums rounded border border-zinc-800 bg-[#070709] px-1.5 py-0.5 text-[11px] text-zinc-300">
                                {row.planCount}x
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-[11px] text-zinc-500">
                            {sub.receiptNumber} · {sub.paymentMethod ?? 'UPI'}
                          </p>
                        </td>
                        <td className="tabular-nums px-6 py-4 text-xs text-zinc-300">
                          {new Date(sub.endDate).toLocaleDateString('en-IN')}
                        </td>
                        <td className="tabular-nums px-6 py-4 font-semibold text-amber-400">
                          {formatInr(row.totalPaid)}
                        </td>
                        <td className="tabular-nums px-6 py-4 text-xs text-zinc-300">
                          {sub.freezeDaysUsed} / {sub.plan?.maxFreezeDays ?? 5}d
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${getSubscriptionBadge(sub.status)}`}
                          >
                            {sub.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => void handleGenerateSmartReminder(sub)}
                              className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-[#070709] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-red-600/40 hover:text-red-300"
                            >
                              <Sparkles className="h-3 w-3 text-red-500" />
                              <span>Smart Renewal Message</span>
                            </button>

                            {sub.status !== 'EXPIRED' && (
                              <button
                                type="button"
                                disabled={busyId === sub.id}
                                onClick={() => void handleToggleFreeze(sub)}
                                className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-[#070709] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-red-600/40 disabled:opacity-50"
                              >
                                {sub.status === 'ACTIVE' ? (
                                  <>
                                    <PauseCircle className="h-3 w-3" />
                                    <span>Freeze</span>
                                  </>
                                ) : (
                                  <>
                                    <PlayCircle className="h-3 w-3" />
                                    <span>Unfreeze</span>
                                  </>
                                )}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                downloadReceiptPdf({
                                  subscription: sub,
                                  memberName: row.fullName,
                                  memberEmail: row.email,
                                  gym,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-[#070709] px-2.5 py-1.5 text-xs font-medium text-amber-400 transition hover:border-red-600/40"
                            >
                              <Download className="h-3 w-3" />
                              <span>PDF</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 bg-[#070709]/70 px-4 py-3 text-xs sm:px-6">
                <span className="tabular-nums text-zinc-400">
                  Showing {(safePage - 1) * LEDGER_PAGE_SIZE + 1}–
                  {Math.min(safePage * LEDGER_PAGE_SIZE, filteredLedgerRows.length)} of{' '}
                  {filteredLedgerRows.length}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 font-medium text-zinc-200 hover:border-zinc-700 disabled:opacity-40 sm:min-h-0 sm:px-3"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 font-medium text-zinc-200 hover:border-zinc-700 disabled:opacity-40 sm:min-h-0 sm:px-3"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
          </section>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingDeletePlan)}
        title="Delete Membership Plan?"
        description={
          pendingDeletePlan
            ? `Delete "${pendingDeletePlan.name}" (${formatInr(pendingDeletePlan.price)})? Plans that already have member subscriptions cannot be deleted and should be marked Hidden instead.`
            : ''
        }
        confirmLabel="Delete Plan"
        confirming={Boolean(pendingDeletePlan && busyId === pendingDeletePlan.id)}
        onConfirm={() => {
          if (pendingDeletePlan) void handleDeletePlan(pendingDeletePlan);
        }}
        onCancel={() => setPendingDeletePlan(null)}
      />
    </div>
  );
}

/** /owner/facility — Equipment Lifecycle & Complaint Triage */
export function OwnerFacilityPage() {
  const { equipmentList, complaints, loading, busyId, loadData, pushToast, setBusyId } =
    useOutletContext<OwnerPortalContext>();

  const [eqName, setEqName] = useState('');
  const [eqCategory, setEqCategory] = useState('Cardio');
  const [eqPurchaseDate, setEqPurchaseDate] = useState('');
  const [eqImageUrl, setEqImageUrl] = useState('');
  const [compressingAddPhoto, setCompressingAddPhoto] = useState(false);
  const [addingEq, setAddingEq] = useState(false);
  const addPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const [editingEqId, setEditingEqId] = useState<string | null>(null);
  const [editEqName, setEditEqName] = useState('');
  const [editEqCategory, setEditEqCategory] = useState('Cardio');
  const [editEqImageUrl, setEditEqImageUrl] = useState('');
  const [compressingEditPhoto, setCompressingEditPhoto] = useState(false);
  const [savingEditEq, setSavingEditEq] = useState(false);
  const editPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const [pendingDeleteEq, setPendingDeleteEq] = useState<Equipment | null>(null);
  const [facilityTab, setFacilityTab] = useState<'equipment' | 'complaints'>('equipment');
  const [showAddEquipmentForm, setShowAddEquipmentForm] = useState(false);
  const [complaintFilter, setComplaintFilter] = useState<'OPEN' | 'ALL'>('OPEN');
  const [expandedAiNoteIds, setExpandedAiNoteIds] = useState<Record<string, boolean>>({});

  const sortedComplaints = useMemo(
    () =>
      [...complaints].sort((a, b) => {
        const aRes = a.status === 'RESOLVED' ? 1 : 0;
        const bRes = b.status === 'RESOLVED' ? 1 : 0;
        if (aRes !== bRes) return aRes - bRes;
        const scoreDiff = (b.priorityScore ?? 50) - (a.priorityScore ?? 50);
        if (scoreDiff !== 0) return scoreDiff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }),
    [complaints],
  );

  const openComplaints = useMemo(
    () => sortedComplaints.filter((c) => c.status !== 'RESOLVED'),
    [sortedComplaints],
  );

  const displayedComplaints = complaintFilter === 'OPEN' ? openComplaints : sortedComplaints;

  const previewImageSrc = getEquipmentImage(eqName, eqImageUrl);

  const handleUploadEquipmentPhoto = async (
    e: ChangeEvent<HTMLInputElement>,
    mode: 'add' | 'edit',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (mode === 'add') {
      setCompressingAddPhoto(true);
    } else {
      setCompressingEditPhoto(true);
    }
    try {
      const compressed = await compressImageFile(file, 800, 0.75);
      if (mode === 'add') {
        setEqImageUrl(compressed);
      } else {
        setEditEqImageUrl(compressed);
      }
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Could not process the selected photo.',
      );
    } finally {
      if (mode === 'add') {
        setCompressingAddPhoto(false);
        if (addPhotoInputRef.current) addPhotoInputRef.current.value = '';
      } else {
        setCompressingEditPhoto(false);
        if (editPhotoInputRef.current) editPhotoInputRef.current.value = '';
      }
    }
  };

  const handleAddEquipment = async (e: FormEvent) => {
    e.preventDefault();
    if (addingEq) return;
    setAddingEq(true);
    try {
      await api.post('/facility/equipment', {
        name: eqName,
        category: eqCategory,
        purchaseDate: eqPurchaseDate || undefined,
        imageUrl: eqImageUrl.trim() || undefined,
      });
      setEqName('');
      setEqPurchaseDate('');
      setEqImageUrl('');
      setShowAddEquipmentForm(false);
      pushToast('success', 'Equipment registered with unique QR code.', 'Inventory added');
      await loadData();
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Failed to add equipment.'));
    } finally {
      setAddingEq(false);
    }
  };

  const startEditingEquipment = (eq: Equipment) => {
    setEditingEqId(eq.id);
    setEditEqName(eq.name);
    setEditEqCategory(eq.category);
    setEditEqImageUrl(eq.imageUrl ?? '');
  };

  const handleSaveEquipmentEdit = async (eqId: string) => {
    if (savingEditEq) return;
    setSavingEditEq(true);
    try {
      await api.patch(`/facility/equipment/${eqId}`, {
        name: editEqName.trim(),
        category: editEqCategory,
        imageUrl: editEqImageUrl.trim() || null,
      });
      pushToast('success', 'Equipment details updated.', 'Inventory saved');
      setEditingEqId(null);
      await loadData();
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Failed to update equipment.'));
    } finally {
      setSavingEditEq(false);
    }
  };

  const handleServiceEquipment = async (eq: Equipment) => {
    if (busyId) return;
    setBusyId(eq.id);
    try {
      await api.patch(`/facility/equipment/${eq.id}/service`);
      pushToast(
        'success',
        `${eq.name} restored to 100% health and open issues resolved.`,
        'Maintenance logged',
      );
      await loadData();
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Failed to mark equipment serviced.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteEquipment = async (eq: Equipment) => {
    if (busyId) return;
    setBusyId(eq.id);
    try {
      await api.delete(`/facility/equipment/${eq.id}`);
      pushToast('success', `${eq.name} removed from floor inventory.`, 'Equipment removed');
      setPendingDeleteEq(null);
      await loadData();
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Failed to remove equipment.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateComplaintStatus = async (
    complaint: Complaint,
    status: Extract<ComplaintStatus, 'IN_PROGRESS' | 'RESOLVED'>,
  ) => {
    if (busyId) return;
    setBusyId(complaint.id);
    try {
      await api.patch(`/facility/complaints/${complaint.id}/status`, { status });
      pushToast(
        'success',
        `Ticket marked ${status.replace(/_/g, ' ').toLowerCase()}.`,
        'Triage updated',
      );
      await loadData();
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Failed to update complaint status.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-red-500">
          Equipment &amp; Maintenance
        </p>
        <h1 className="font-display mt-1 text-3xl font-black uppercase italic tracking-tight text-white">
          Equipment &amp; Facility Triage
        </h1>
      </div>

      {/* Facility Tab Bar + Collapsible Add Equipment Button */}
      <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div
          role="tablist"
          aria-label="Facility views"
          className="grid grid-cols-2 rounded-xl border border-zinc-800 bg-zinc-950/90 p-1 sm:inline-flex"
        >
          <button
            type="button"
            role="tab"
            aria-selected={facilityTab === 'equipment'}
            onClick={() => setFacilityTab('equipment')}
            className={`min-h-[44px] rounded-lg px-2.5 py-2 text-[11px] uppercase tracking-wider transition sm:min-h-0 sm:px-4 sm:text-xs ${
              facilityTab === 'equipment'
                ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-md shadow-red-700/20'
                : 'font-semibold text-zinc-400 hover:text-white'
            }`}
          >
            <span className="truncate">Equipment ({equipmentList.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={facilityTab === 'complaints'}
            onClick={() => setFacilityTab('complaints')}
            className={`min-h-[44px] rounded-lg px-2.5 py-2 text-[11px] uppercase tracking-wider transition sm:min-h-0 sm:px-4 sm:text-xs ${
              facilityTab === 'complaints'
                ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-md shadow-red-700/20'
                : 'font-semibold text-zinc-400 hover:text-white'
            }`}
          >
            <span className="truncate">Triage ({complaints.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setFacilityTab('equipment');
            setShowAddEquipmentForm((open) => !open);
          }}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 sm:w-auto"
        >
          {showAddEquipmentForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>{showAddEquipmentForm ? 'Close Form' : 'Add Equipment'}</span>
        </button>
      </div>

      {/* Collapsible Add Equipment Form */}
      {facilityTab === 'equipment' && showAddEquipmentForm && (
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                Add Floor Equipment
              </h2>
              <p className="text-xs text-zinc-400">
                Thumbnails auto-match the equipment name or you can upload a floor photo.
              </p>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-[#070709] px-3 py-2">
              <img
                src={previewImageSrc}
                alt={eqName || 'Equipment preview'}
                className="h-12 w-12 shrink-0 rounded-lg border border-zinc-700 object-cover"
              />
              <div className="text-xs">
                <p className="font-medium text-white">
                  {eqName.trim() || 'Live Thumbnail Preview'}
                </p>
                <p className="text-[11px] text-amber-400">
                  {eqImageUrl ? 'Custom photo ready' : `Auto-matched · ${previewImageSrc}`}
                </p>
              </div>
              {eqImageUrl && (
                <button
                  type="button"
                  onClick={() => setEqImageUrl('')}
                  className="ml-1 inline-flex items-center gap-1 rounded-md border border-zinc-700 px-2 py-1 text-[11px] text-zinc-300 hover:border-red-500/50 hover:text-red-300"
                >
                  <X className="h-3 w-3" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>

          <form onSubmit={handleAddEquipment} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:items-end">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Equipment Name
                </label>
                <input
                  type="text"
                  required
                  value={eqName}
                  onChange={(e) => setEqName(e.target.value)}
                  placeholder="Commercial Treadmill #1"
                  className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3 py-2 text-base text-white placeholder-zinc-500 outline-none focus:border-red-600 sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">Category</label>
                <select
                  value={eqCategory}
                  onChange={(e) => setEqCategory(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3 py-2 text-base text-white outline-none focus:border-red-600 sm:text-sm"
                >
                  <option value="Cardio">Cardio</option>
                  <option value="Free Weights">Free Weights</option>
                  <option value="Machines">Machines</option>
                  <option value="Racks & Benches">Racks &amp; Benches</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Purchase Date (optional)
                </label>
                <input
                  type="date"
                  value={eqPurchaseDate}
                  onChange={(e) => setEqPurchaseDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3 py-2 text-base text-white outline-none focus:border-red-600 sm:text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={addingEq || compressingAddPhoto}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{addingEq ? 'Adding...' : 'Save Equipment'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-[#070709] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-red-600/50 hover:text-white">
                  <Camera className="h-3.5 w-3.5 text-red-500" />
                  <span>
                    {compressingAddPhoto
                      ? 'Compressing...'
                      : eqImageUrl
                        ? 'Replace Machine Photo'
                        : 'Upload / Take Photo'}
                  </span>
                  <input
                    ref={addPhotoInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => void handleUploadEquipmentPhoto(e, 'add')}
                    className="hidden"
                  />
                </label>
                <span className="text-[11px] text-zinc-500">
                  Optional · Auto-compressed up to 800px before saving
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowAddEquipmentForm(false)}
                className="rounded-lg border border-zinc-800 bg-[#070709] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Equipment Grid */}
      {facilityTab === 'equipment' && (
        <section className="space-y-4">

        {loading ? (
          <FacilityListSkeleton cards={3} />
        ) : equipmentList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center text-xs text-zinc-500">
            No equipment registered yet.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {equipmentList.map((eq) => {
              const isEditing = editingEqId === eq.id;
              return (
                <div
                  key={eq.id}
                  className="flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-5"
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={getEquipmentImage(editEqName, editEqImageUrl)}
                          alt={editEqName || eq.name}
                          className="h-12 w-12 shrink-0 rounded-lg border border-zinc-700 object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <label className="text-[11px] text-zinc-400">Name</label>
                          <input
                            type="text"
                            value={editEqName}
                            onChange={(e) => setEditEqName(e.target.value)}
                            className="w-full rounded-lg border border-zinc-700 bg-[#070709] px-2.5 py-1.5 text-sm text-white outline-none focus:border-red-600"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] text-zinc-400">Category</label>
                        <select
                          value={editEqCategory}
                          onChange={(e) => setEditEqCategory(e.target.value)}
                          className="mt-0.5 w-full rounded-lg border border-zinc-700 bg-[#070709] px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-600"
                        >
                          <option value="Cardio">Cardio</option>
                          <option value="Free Weights">Free Weights</option>
                          <option value="Machines">Machines</option>
                          <option value="Racks & Benches">Racks &amp; Benches</option>
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#070709] px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 transition hover:border-red-600/50 hover:text-white">
                          <Camera className="h-3.5 w-3.5 text-red-500" />
                          <span>
                            {compressingEditPhoto
                              ? 'Compressing...'
                              : editEqImageUrl
                                ? 'Replace Photo'
                                : 'Upload / Take Photo'}
                          </span>
                          <input
                            ref={editPhotoInputRef}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={(e) => void handleUploadEquipmentPhoto(e, 'edit')}
                            className="hidden"
                          />
                        </label>

                        {editEqImageUrl && (
                          <button
                            type="button"
                            onClick={() => setEditEqImageUrl('')}
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-700 px-2 py-1 text-[11px] text-zinc-300 hover:border-red-500/50 hover:text-red-300"
                          >
                            <X className="h-3 w-3" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingEqId(null)}
                          className="rounded-md border border-zinc-700 px-3 py-1 text-xs text-zinc-300"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={savingEditEq || compressingEditPhoto || !editEqName.trim()}
                          onClick={() => void handleSaveEquipmentEdit(eq.id)}
                          className="rounded-md bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white disabled:opacity-50"
                        >
                          {savingEditEq ? 'Saving...' : 'Save'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="flex items-start justify-between gap-2">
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

                        <div className="mt-4 flex items-center gap-4">
                          <div className="rounded-lg bg-white p-1.5">
                            <QRCodeSVG value={eq.qrCode} size={52} />
                          </div>
                          <div className="flex-1 space-y-1.5">
                            <p className="font-mono text-xs text-amber-400">{eq.qrCode}</p>
                            <div className="flex justify-between text-xs">
                              <span className="text-zinc-400">Health</span>
                              <span className="tabular-nums font-medium text-white">
                                {eq.healthScore}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                              <div
                                className={`h-full rounded-full ${getHealthBarClass(eq.healthScore)}`}
                                style={{ width: `${eq.healthScore}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 min-h-[18px] text-[11px] text-zinc-500">
                          {eq.lastServicedAt ? (
                            <span className="tabular-nums">
                              Last serviced:{' '}
                              {new Date(eq.lastServicedAt).toLocaleDateString('en-IN')}
                            </span>
                          ) : (
                            <span>No service history logged</span>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex items-center gap-2 border-t border-zinc-800/70 pt-3">
                        <button
                          type="button"
                          disabled={busyId === eq.id}
                          onClick={() => void handleServiceEquipment(eq)}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-[#070709] px-3 py-2 text-xs font-bold uppercase tracking-wider text-amber-400 transition hover:border-red-600/40 disabled:opacity-50"
                        >
                          <Wrench className="h-3.5 w-3.5" />
                          <span>Mark Serviced</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditingEquipment(eq)}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-zinc-700 bg-[#070709] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-red-600/40 hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === eq.id}
                          onClick={() => setPendingDeleteEq(eq)}
                          aria-label={`Remove ${eq.name}`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-zinc-700 bg-[#070709] px-2.5 py-2 text-xs font-medium text-zinc-400 transition hover:border-red-500/50 hover:text-red-300 disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
        </section>
      )}

      {/* Complaint Triage */}
      {facilityTab === 'complaints' && (
        <section className="space-y-4">
          <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/90 px-4 py-4 shadow-md sm:flex-row sm:flex-wrap sm:items-center sm:px-5">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                Complaint Triage
              </h2>
              <p className="tabular-nums text-xs text-zinc-400">
                {openComplaints.length} open · {complaints.length} total
              </p>
            </div>

            <div className="grid grid-cols-2 rounded-lg border border-zinc-800 bg-[#070709] p-1 text-xs sm:inline-flex">
              <button
                type="button"
                onClick={() => setComplaintFilter('OPEN')}
                className={`min-h-[40px] rounded-md px-3 py-1 font-bold uppercase tracking-wider transition sm:min-h-0 ${
                  complaintFilter === 'OPEN'
                    ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Open ({openComplaints.length})
              </button>
              <button
                type="button"
                onClick={() => setComplaintFilter('ALL')}
                className={`min-h-[40px] rounded-md px-3 py-1 font-bold uppercase tracking-wider transition sm:min-h-0 ${
                  complaintFilter === 'ALL'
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
          ) : displayedComplaints.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center text-xs text-zinc-400">
              {complaintFilter === 'OPEN'
                ? 'All clear — no open complaints right now.'
                : 'No complaints reported yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {displayedComplaints.map((complaint) => {
              const isResolved = complaint.status === 'RESOLVED';
              const hasAiNote = Boolean(complaint.aiReason || complaint.recommendedAction);
              const isAiNoteExpanded = !isResolved || Boolean(expandedAiNoteIds[complaint.id]);
              const aiBorderAccent =
                complaint.severity === 'CRITICAL'
                  ? 'border-l-red-400/60'
                  : complaint.severity === 'HIGH'
                    ? 'border-l-amber-400/55'
                    : 'border-l-indigo-400/50';

              return (
                <div
                  key={complaint.id}
                  className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 shadow-md transition sm:flex-row sm:items-start sm:p-5 ${
                  isResolved
                    ? 'border-zinc-800/55 bg-zinc-900/55 opacity-80 hover:border-zinc-700/80'
                    : 'border-zinc-800/80 bg-zinc-900/90 hover:border-red-600/40'
                }`}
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
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] uppercase tracking-wider ${getSeverityBadge(complaint.severity)}`}
                      >
                        {complaint.severity}
                      </span>
                      <span className="tabular-nums rounded-full border border-zinc-700 bg-[#070709] px-2 py-0.5 text-[11px] font-bold text-zinc-200">
                        {complaint.priorityScore ?? 50}/100
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${getComplaintStatusBadge(complaint.status)}`}
                      >
                        {complaint.status.replace(/_/g, ' ')}
                      </span>
                      <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-[#070709] px-2 py-0.5 text-[11px] font-bold text-red-400">
                        ▲ {complaint.upvoteCount}
                      </span>
                      {complaint.equipment && (
                        <span className="text-xs font-medium text-amber-400">
                          {complaint.equipment.name}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-white">{complaint.title}</h3>
                    <p className="text-xs text-zinc-400">{complaint.description}</p>
                    {hasAiNote && isResolved && (
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAiNoteIds((prev) => ({
                              ...prev,
                              [complaint.id]: !prev[complaint.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 transition hover:text-zinc-200"
                        >
                          <span>{isAiNoteExpanded ? 'Hide AI note' : 'View AI note'}</span>
                        </button>
                      </div>
                    )}
                    {hasAiNote && isAiNoteExpanded && (
                      <div
                        className={`w-full space-y-1.5 rounded-xl border border-zinc-800/80 border-l-2 ${aiBorderAccent} bg-[#070709]/85 p-3 text-xs`}
                      >
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                          ✦ AI Triage Note
                        </p>
                        {complaint.aiReason && (
                          <p className="leading-relaxed text-zinc-300">
                            <span className="font-semibold text-white">Reason:</span>{' '}
                            {complaint.aiReason}
                          </p>
                        )}
                        {complaint.recommendedAction && (
                          <p className="leading-relaxed text-zinc-300">
                            <span className="font-semibold text-white">Action:</span>{' '}
                            {complaint.recommendedAction}
                          </p>
                        )}
                      </div>
                    )}
                    {complaint.imageUrl && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setLightboxImageUrl(complaint.imageUrl ?? null)}
                          className="group inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-[#070709] p-1.5 transition hover:border-red-500/60"
                        >
                          <img
                            src={complaint.imageUrl}
                            alt={`Issue attachment for ${complaint.title}`}
                            loading="lazy"
                            decoding="async"
                            className="h-14 w-14 rounded-md object-cover"
                          />
                          <span className="pr-1.5 text-[11px] font-medium text-zinc-300 group-hover:text-amber-300">
                            Inspect Member Photo →
                          </span>
                        </button>
                      </div>
                    )}
                    <p className="tabular-nums text-[11px] text-zinc-500">
                      Reported by {complaint.reportedBy?.fullName ?? 'Member'} ·{' '}
                      {formatIstDateTime12h(complaint.createdAt, { includeYear: true })}
                    </p>
                  </div>
                </div>

                {!isResolved && (
                  <div className="flex w-full shrink-0 flex-wrap gap-2 sm:w-auto">
                    {complaint.status !== 'IN_PROGRESS' && (
                      <button
                        type="button"
                        disabled={busyId === complaint.id}
                        onClick={() => void handleUpdateComplaintStatus(complaint, 'IN_PROGRESS')}
                        className="min-h-[44px] flex-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-50 sm:min-h-0 sm:flex-initial"
                      >
                        In Progress
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === complaint.id}
                      onClick={() => void handleUpdateComplaintStatus(complaint, 'RESOLVED')}
                      className="min-h-[44px] flex-1 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-sm shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-50 sm:min-h-0 sm:flex-initial"
                    >
                      Resolve
                    </button>
                  </div>
                )}
              </div>
              );
            })}
          </div>
        )}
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
              alt="Member complaint attachment"
              className="max-h-[82vh] w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}
      <ConfirmDialog
        isOpen={Boolean(pendingDeleteEq)}
        title="Remove Equipment?"
        description={
          pendingDeleteEq
            ? `Remove "${pendingDeleteEq.name}" (${pendingDeleteEq.qrCode}) from your club inventory? Existing complaint history will be preserved without a machine link.`
            : ''
        }
        confirmLabel="Remove Equipment"
        confirming={Boolean(pendingDeleteEq && busyId === pendingDeleteEq.id)}
        onConfirm={() => {
          if (pendingDeleteEq) void handleDeleteEquipment(pendingDeleteEq);
        }}
        onCancel={() => setPendingDeleteEq(null)}
      />
    </div>
  );
}

export const OwnerDashboard = OwnerOverviewPage;
