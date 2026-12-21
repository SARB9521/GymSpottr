import { useEffect, useState, type FormEvent } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Check,
  Clock,
  Copy,
  Database,
  QrCode,
  User as UserIcon,
} from 'lucide-react';
import { ChangePasswordCard, ProfileDetailsCard } from '../components/AccountSettingsCards.tsx';
import { ExportDataCard } from '../components/ExportDataCard.tsx';
import { OwnerPaymentSettingsCard } from '../components/OwnerPaymentSettingsCard.tsx';
import { formatSchedulePreview } from '../components/PeakHoursChart.tsx';
import { TimePicker12h } from '../components/TimePicker12h.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, getApiErrorMessage } from '../lib/api.ts';
import { buildScanDeepLink } from '../lib/format.ts';
import type { OwnerPortalContext } from './OwnerDashboard.tsx';
import type { WeekdayCode } from '../types/index.ts';

type SettingsTab = 'profile' | 'workspace' | 'hours' | 'payments' | 'backups';

const VALID_TABS = new Set<SettingsTab>([
  'profile',
  'workspace',
  'hours',
  'payments',
  'backups',
]);

const WEEKDAY_CHIPS: WeekdayCode[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export function OwnerSettingsPage() {
  const { user, gym, refreshProfile } = useAuth();
  const { loadData, pushToast } = useOutletContext<OwnerPortalContext>();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTabParam = searchParams.get('tab') as SettingsTab | null;
  const [activeTab, setActiveTab] = useState<SettingsTab>(
    initialTabParam && VALID_TABS.has(initialTabParam) ? initialTabParam : 'profile',
  );

  // 2. Gym Workspace state
  const [gymName, setGymName] = useState(() => gym?.name ?? '');
  const [gymAddress, setGymAddress] = useState(() => gym?.address ?? '');
  const [maxCapacity, setMaxCapacity] = useState(() => String(gym?.maxCapacity ?? 60));
  const [savingWorkspace, setSavingWorkspace] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedDeepLink, setCopiedDeepLink] = useState(false);

  // 3. Hours & Closed Days state
  const [isSplitShift, setIsSplitShift] = useState(() => gym?.isSplitShift ?? false);
  const [openTime, setOpenTime] = useState(() => gym?.openTime ?? '06:00');
  const [closeTime, setCloseTime] = useState(() => gym?.closeTime ?? '22:00');
  const [morningOpen, setMorningOpen] = useState(() => gym?.morningOpen ?? '06:00');
  const [morningClose, setMorningClose] = useState(() => gym?.morningClose ?? '12:00');
  const [eveningOpen, setEveningOpen] = useState(() => gym?.eveningOpen ?? '16:00');
  const [eveningClose, setEveningClose] = useState(() => gym?.eveningClose ?? '22:00');
  const [closedDays, setClosedDays] = useState<WeekdayCode[]>(
    () => gym?.closedDays ?? ['SUN'],
  );
  const [savingTimings, setSavingTimings] = useState(false);

  useEffect(() => {
    if (!gym) return;
    setGymName(gym.name);
    setGymAddress(gym.address);
    setMaxCapacity(String(gym.maxCapacity));
    setIsSplitShift(gym.isSplitShift ?? false);
    setOpenTime(gym.openTime ?? '06:00');
    setCloseTime(gym.closeTime ?? '22:00');
    setMorningOpen(gym.morningOpen ?? '06:00');
    setMorningClose(gym.morningClose ?? '12:00');
    setEveningOpen(gym.eveningOpen ?? '16:00');
    setEveningClose(gym.eveningClose ?? '22:00');
    setClosedDays(gym.closedDays ?? ['SUN']);
  }, [gym]);

  const selectTab = (tab: SettingsTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'profile' ? {} : { tab }, { replace: true });
  };

  const handleSaveWorkspace = async (e: FormEvent) => {
    e.preventDefault();
    const parsedCap = Number(maxCapacity);
    if (!Number.isFinite(parsedCap) || parsedCap < 1 || parsedCap > 10000) {
      pushToast('error', 'Max capacity must be between 1 and 10,000.');
      return;
    }

    setSavingWorkspace(true);
    try {
      await api.patch('/gym/workspace', {
        name: gymName.trim(),
        address: gymAddress.trim(),
        maxCapacity: Math.floor(parsedCap),
      });
      await Promise.all([refreshProfile(), loadData()]);
      pushToast('success', 'Gym workspace details updated.', 'Workspace saved');
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Failed to update workspace details.'));
    } finally {
      setSavingWorkspace(false);
    }
  };

  const toggleClosedDay = (day: WeekdayCode) => {
    setClosedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  const handleSaveTimings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingTimings(true);
    try {
      await api.patch('/gym/timings', {
        isSplitShift,
        openTime,
        closeTime,
        morningOpen,
        morningClose,
        eveningOpen,
        eveningClose,
        closedDays,
      });
      await Promise.all([refreshProfile(), loadData()]);
      pushToast('success', 'Operating hours and closed days updated.', 'Schedule saved');
    } catch (err) {
      pushToast('error', getApiErrorMessage(err, 'Failed to save gym timings.'));
    } finally {
      setSavingTimings(false);
    }
  };

  const handleCopyText = async (value: string, which: 'code' | 'link') => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      if (which === 'code') {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 2000);
      } else {
        setCopiedDeepLink(true);
        window.setTimeout(() => setCopiedDeepLink(false), 2000);
      }
      pushToast('success', 'Copied to clipboard.', 'Copied');
    } catch {
      pushToast('error', 'Clipboard access denied.');
    }
  };

  const schedulePreview = formatSchedulePreview({
    isSplitShift,
    openTime,
    closeTime,
    morningOpen,
    morningClose,
    eveningOpen,
    eveningClose,
    closedDays,
  });

  const joinDeepLink = gym ? buildScanDeepLink(gym.masterQrCode) : '';

  const tabs: Array<{ id: SettingsTab; label: string; icon: typeof UserIcon }> = [
    { id: 'profile', label: 'Profile', icon: UserIcon },
    { id: 'workspace', label: 'Gym Workspace', icon: Building2 },
    { id: 'hours', label: 'Hours & Closed Days', icon: Clock },
    { id: 'payments', label: 'Payment Details', icon: QrCode },
    { id: 'backups', label: 'Data & Backups', icon: Database },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-red-500">
          Owner Account &amp; Club Configuration
        </p>
        <h1 className="font-display mt-1 text-3xl font-black uppercase italic tracking-tight text-white">
          Owner Profile &amp; Settings
        </h1>
      </div>

      {/* Clean Segmented Tab Bar */}
      <div
        role="tablist"
        aria-label="Owner settings sections"
        className="flex gap-1.5 overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950/90 p-1.5 sm:flex-wrap"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => selectTab(tab.id)}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs uppercase tracking-wider transition sm:min-h-0 ${
                isActive
                  ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-md shadow-red-700/20'
                  : 'font-semibold text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. Profile Tab */}
      {activeTab === 'profile' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <ProfileDetailsCard
              user={user}
              subtitle="Update your owner display name and mobile number"
              onSaved={refreshProfile}
              onToast={pushToast}
            />
          </div>
          <div className="lg:col-span-6">
            <ChangePasswordCard onToast={pushToast} />
          </div>
        </div>
      )}

      {/* 2. Gym Workspace Tab */}
      {activeTab === 'workspace' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md sm:p-6 lg:col-span-7">
            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-xl font-extrabold uppercase italic text-white">
                  Club Details &amp; Capacity
                </h2>
                <p className="text-xs text-zinc-400">
                  Manage your club identity and floor occupancy limit
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveWorkspace} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">Gym Name</label>
                <input
                  type="text"
                  required
                  value={gymName}
                  onChange={(e) => setGymName(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 text-base text-white outline-none focus:border-red-600 sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">Address</label>
                <textarea
                  rows={2}
                  required
                  value={gymAddress}
                  onChange={(e) => setGymAddress(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 text-base text-white outline-none focus:border-red-600 sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Max Floor Capacity (members)
                </label>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  required
                  value={maxCapacity}
                  onChange={(e) => setMaxCapacity(e.target.value)}
                  className="tabular-nums min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 text-base text-white outline-none focus:border-red-600 sm:max-w-xs sm:text-sm"
                />
                <p className="mt-1 text-[11px] text-zinc-500">
                  Used to calculate Live Floor Occupancy percentages and Peak-Hour labels.
                </p>
              </div>

              <button
                type="submit"
                disabled={savingWorkspace}
                className="min-h-[44px] w-full rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-50 sm:w-auto"
              >
                {savingWorkspace ? 'Saving...' : 'Save Workspace Details'}
              </button>
            </form>
          </section>

          <section className="flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md sm:p-6 lg:col-span-5">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
                  <QrCode className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-extrabold uppercase italic text-white">
                    Gym Join Code &amp; Contact
                  </h2>
                  <p className="text-xs text-zinc-400">Share this code when new members sign up</p>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-[#070709] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Master Join / Check-In Code
                </p>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <span className="font-mono text-lg font-extrabold tracking-wider text-amber-400">
                    {gym?.masterQrCode ?? '—'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyText(gym?.masterQrCode ?? '', 'code')}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-zinc-200 transition hover:border-red-600/50 hover:text-white"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Code</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {joinDeepLink && (
                <div className="rounded-xl border border-zinc-800 bg-[#070709] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    QR Check-In Deep Link
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-[11px] text-zinc-300">
                      {joinDeepLink}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyText(joinDeepLink, 'link')}
                      className="shrink-0 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:border-red-600/40 hover:text-white"
                    >
                      {copiedDeepLink ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-zinc-800 bg-[#070709] p-4 text-xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Club Owner Contact Info
                </p>
                <p className="mt-2 text-zinc-200">{user?.fullName}</p>
                <p className="tabular-nums mt-0.5 text-zinc-400">{user?.phone}</p>
                <p className="mt-0.5 text-zinc-400">{user?.email}</p>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* 3. Hours & Closed Days Tab */}
      {activeTab === 'hours' && (
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md sm:p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-xl font-extrabold uppercase italic text-white">
                Operating Hours &amp; Weekly Closed Days
              </h2>
              <p className="text-xs text-zinc-400">
                Configure single continuous hours or split morning &amp; evening shifts (IST)
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveTimings} className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-zinc-800 bg-[#070709] p-1">
                <button
                  type="button"
                  onClick={() => setIsSplitShift(false)}
                  className={`rounded-md py-2 text-xs uppercase tracking-wider transition ${
                    !isSplitShift
                      ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-sm'
                      : 'bg-zinc-900 font-semibold text-zinc-400 hover:text-white'
                  }`}
                >
                  Continuous Hours
                </button>
                <button
                  type="button"
                  onClick={() => setIsSplitShift(true)}
                  className={`rounded-md py-2 text-xs uppercase tracking-wider transition ${
                    isSplitShift
                      ? 'bg-gradient-to-r from-red-700 via-red-600 to-red-500 font-extrabold text-white shadow-sm'
                      : 'bg-zinc-900 font-semibold text-zinc-400 hover:text-white'
                  }`}
                >
                  Split Shift (Morning &amp; Evening)
                </button>
              </div>

              {isSplitShift ? (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TimePicker12h
                      label="Morning Open"
                      value={morningOpen}
                      onChange={setMorningOpen}
                    />
                    <TimePicker12h
                      label="Morning Close"
                      value={morningClose}
                      onChange={setMorningClose}
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <TimePicker12h
                      label="Evening Open"
                      value={eveningOpen}
                      onChange={setEveningOpen}
                    />
                    <TimePicker12h
                      label="Evening Close"
                      value={eveningClose}
                      onChange={setEveningClose}
                    />
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <TimePicker12h
                    label="Open Time"
                    value={openTime}
                    onChange={setOpenTime}
                  />
                  <TimePicker12h
                    label="Close Time"
                    value={closeTime}
                    onChange={setCloseTime}
                  />
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-400">Weekly Closed Days</span>
                  <span className="text-[11px] text-zinc-500">Tap to toggle closed</span>
                </div>
                <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                  {WEEKDAY_CHIPS.map((day) => {
                    const isClosed = closedDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleClosedDay(day)}
                        aria-pressed={isClosed}
                        className={`min-h-[44px] rounded-md border py-2 text-[11px] font-bold uppercase tracking-wider transition sm:min-h-[38px] ${
                          isClosed
                            ? 'border-red-500/70 bg-red-600/25 text-red-200'
                            : 'border-zinc-800 bg-[#070709] text-zinc-400 hover:border-zinc-700 hover:text-white'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={savingTimings}
                className="min-h-[44px] w-full rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-50 sm:w-auto"
              >
                {savingTimings ? 'Saving Timings...' : 'Save Gym Timings'}
              </button>
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-zinc-800/90 bg-[#070709] p-4 text-xs">
                <p className="font-bold uppercase tracking-wider text-zinc-500">
                  Member Schedule Preview
                </p>
                <p className="mt-1.5 leading-relaxed text-amber-400">{schedulePreview}</p>
              </div>

              <div className="rounded-xl border border-zinc-800/90 bg-[#070709] p-4 text-xs">
                <p className="font-bold uppercase tracking-wider text-red-400">
                  Automatic Shift-End &amp; Day-End Checkouts
                </p>
                <p className="mt-1.5 leading-relaxed text-zinc-400">
                  QR check-ins are automatically blocked on weekly closed days and between split
                  shifts. Any open member session is automatically checked out when its shift ends,
                  after 3 hours, or during the 11:59 PM IST end-of-day reset so floor occupancy
                  stays accurate.
                </p>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* 4. Payment Details Tab */}
      {activeTab === 'payments' && (
        <OwnerPaymentSettingsCard gym={gym} onSaved={refreshProfile} onToast={pushToast} />
      )}

      {/* 5. Data & Backups Tab */}
      {activeTab === 'backups' && <ExportDataCard onToast={pushToast} />}
    </div>
  );
}
