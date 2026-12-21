import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, QrCode } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, getApiErrorMessage } from '../lib/api.ts';
import { formatIstTime12h } from '../lib/timeFormat.ts';
import type { AttendanceLog } from '../types/index.ts';

function parseQrCodeParam(raw: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (trimmed.includes('code=')) {
    try {
      const parsed = new URL(trimmed);
      const inner = parsed.searchParams.get('code');
      if (inner) return inner.trim();
    } catch {
      const match = /[?&]code=([^&]+)/i.exec(trimmed);
      if (match?.[1]) return decodeURIComponent(match[1]).trim();
    }
  }
  return trimmed;
}

export function ScanRedirectPage() {
  const { user, token, loading } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const rawParam = searchParams.get('code');
  const qrCode = parseQrCodeParam(rawParam);

  const [status, setStatus] = useState<'scanning' | 'success' | 'error'>('scanning');
  const [result, setResult] = useState<{
    action: 'CHECK_IN' | 'CHECK_OUT';
    log: AttendanceLog;
    liveCount: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const triggeredRef = useRef(false);

  useEffect(() => {
    if (loading || !user || !token || triggeredRef.current) return;

    if (!qrCode) {
      setStatus('error');
      setErrorMsg('No gym QR code found in the scan link.');
      return;
    }

    triggeredRef.current = true;
    void (async () => {
      try {
        const { data } = await api.post<{
          action: 'CHECK_IN' | 'CHECK_OUT';
          log: AttendanceLog;
          liveCount: number;
        }>('/attendance/scan', { qrCode });
        setResult(data);
        setStatus('success');
      } catch (err) {
        setStatus('error');
        setErrorMsg(getApiErrorMessage(err, 'Could not complete QR attendance scan.'));
      }
    })();
  }, [loading, qrCode, token, user]);

  if (!loading && (!user || !token)) {
    const returnUrl = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(returnUrl)}`} replace />;
  }

  const portalHome = user?.role === 'OWNER' ? '/owner' : '/member';

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#070709] px-3.5 py-8 pb-safe text-zinc-100 sm:px-4 sm:py-10">
      <div className="mb-8">
        <BrandLogo size="lg" />
      </div>

      <div className="w-full max-w-md rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 text-center shadow-2xl sm:p-8">
        {loading || status === 'scanning' ? (
          <div className="space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-red-600/35 bg-red-600/10 text-red-500">
              <QrCode className="h-6 w-6 animate-pulse" />
            </div>
            <h1 className="font-display text-2xl font-extrabold uppercase italic text-white">
              Verifying QR Pass
            </h1>
            <p className="font-mono text-xs text-zinc-400">{qrCode || 'Reading code...'}</p>
          </div>
        ) : status === 'success' && result ? (
          <div className="space-y-5">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-red-600/40 bg-red-600/15 text-red-500">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-red-400">
                {result.action === 'CHECK_IN' ? 'Check-in confirmed' : 'Check-out confirmed'}
              </p>
              <h1 className="font-display mt-1 text-3xl font-black uppercase italic text-white">
                {result.action === 'CHECK_IN' ? 'Checked In' : 'Checked Out'}
              </h1>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-[#070709] p-4 text-xs">
              <div className="flex justify-between py-1">
                <span className="text-zinc-400">Time</span>
                <span className="tabular-nums font-medium text-white">
                  {formatIstTime12h(
                    result.action === 'CHECK_IN'
                      ? result.log.checkInTime
                      : (result.log.checkOutTime ?? result.log.checkInTime),
                  )}
                </span>
              </div>
              {result.action === 'CHECK_OUT' && (
                <div className="flex justify-between py-1">
                  <span className="text-zinc-400">Duration</span>
                  <span className="tabular-nums font-medium text-amber-400">
                    {result.log.durationMinutes ?? 0} mins
                  </span>
                </div>
              )}
              <div className="flex justify-between py-1">
                <span className="text-zinc-400">Live Floor Occupancy</span>
                <span className="tabular-nums font-semibold text-amber-400">
                  {result.liveCount}
                </span>
              </div>
            </div>

            <Link
              to={portalHome}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400"
            >
              <span>Enter Gym Portal</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-600/15 text-red-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold uppercase italic text-white">
                Scan Blocked
              </h1>
              <p className="mt-2 text-xs text-red-300">{errorMsg}</p>
            </div>
            <Link
              to={portalHome}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-[#070709] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:border-red-600/40"
            >
              <span>Return to Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
