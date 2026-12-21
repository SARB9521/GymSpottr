import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, QrCode, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api, getApiErrorMessage } from '../lib/api.ts';
import { compressImageFile } from '../lib/imageUpload.ts';
import type { Gym } from '../types/index.ts';
import type { ToastItem } from './ToastStack.tsx';

const UPI_ID_REGEX = /^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z0-9.\-_]{2,}$/;

interface OwnerPaymentSettingsCardProps {
  gym: Gym | null;
  onSaved: () => Promise<void>;
  onToast: (type: ToastItem['type'], message: string, title?: string) => void;
}

export function OwnerPaymentSettingsCard({
  gym,
  onSaved,
  onToast,
}: OwnerPaymentSettingsCardProps) {
  const [upiId, setUpiId] = useState(() => gym?.upiId ?? '');
  const [upiPayeeName, setUpiPayeeName] = useState(() => gym?.upiPayeeName ?? '');
  const [paymentInstructions, setPaymentInstructions] = useState(
    () => gym?.paymentInstructions ?? '',
  );
  const [paymentQrUrl, setPaymentQrUrl] = useState(() => gym?.paymentQrUrl ?? '');
  const [compressingQr, setCompressingQr] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState('');
  const qrInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setUpiId(gym?.upiId ?? '');
    setUpiPayeeName(gym?.upiPayeeName ?? '');
    setPaymentInstructions(gym?.paymentInstructions ?? '');
    setPaymentQrUrl(gym?.paymentQrUrl ?? '');
  }, [gym?.upiId, gym?.upiPayeeName, gym?.paymentInstructions, gym?.paymentQrUrl]);

  const handleQrUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingQr(true);
    try {
      const compressed = await compressImageFile(file, 800, 0.8);
      setPaymentQrUrl(compressed);
    } catch (err) {
      onToast(
        'error',
        err instanceof Error ? err.message : 'Could not process the selected QR image.',
      );
    } finally {
      setCompressingQr(false);
      if (qrInputRef.current) qrInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorText('');
    const trimmedUpi = upiId.trim();
    if (trimmedUpi && !UPI_ID_REGEX.test(trimmedUpi)) {
      setErrorText('Enter a valid UPI ID (for example, gymname@okaxis).');
      return;
    }

    setSaving(true);
    try {
      await api.patch('/gym/payment-settings', {
        upiId: trimmedUpi || null,
        upiPayeeName: upiPayeeName.trim() || null,
        paymentInstructions: paymentInstructions.trim() || null,
        paymentQrUrl: paymentQrUrl.trim() || null,
      });
      await onSaved();
      onToast('success', 'Direct UPI & payment settings saved.', 'Settings updated');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to save payment settings.');
      setErrorText(msg);
      onToast('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const trimmedUpiPreview = upiId.trim();
  const isValidUpiPreview = Boolean(trimmedUpiPreview && UPI_ID_REGEX.test(trimmedUpiPreview));
  const previewUpiUri = isValidUpiPreview
    ? `upi://pay?pa=${encodeURIComponent(trimmedUpiPreview)}&pn=${encodeURIComponent(upiPayeeName.trim() || gym?.name || 'Gym')}&cu=INR`
    : '';

  return (
    <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
            <QrCode className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-xl font-extrabold uppercase italic tracking-wide text-white">
              Direct UPI &amp; Payment Settings
            </h2>
            <p className="text-xs text-zinc-400">
              Members pay your UPI ID or gym desk directly with zero gateway fees.
            </p>
          </div>
        </div>
      </div>

      {errorText && (
        <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs text-red-300">
          {errorText}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                UPI ID (VPA)
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g., ironforge@okaxis"
                className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 text-base text-white placeholder-zinc-500 outline-none focus:border-red-600 sm:text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Payee Name
              </label>
              <input
                type="text"
                value={upiPayeeName}
                onChange={(e) => setUpiPayeeName(e.target.value)}
                placeholder={gym?.name ?? 'Gym / Account Holder Name'}
                className="min-h-[44px] w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 text-base text-white placeholder-zinc-500 outline-none focus:border-red-600 sm:text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Payment Instructions (optional)
            </label>
            <textarea
              rows={2}
              value={paymentInstructions}
              onChange={(e) => setPaymentInstructions(e.target.value)}
              placeholder="e.g., Pay via UPI and enter your 12-digit UTR below, or pay cash at the reception desk."
              className="w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-600"
            />
          </div>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 bg-[#070709] px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-red-600/50 hover:text-white">
                <Camera className="h-3.5 w-3.5 text-red-500" />
                <span>
                  {compressingQr
                    ? 'Compressing...'
                    : paymentQrUrl
                      ? 'Replace Static QR'
                      : 'Upload Static UPI QR'}
                </span>
                <input
                  ref={qrInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleQrUpload(e)}
                  className="hidden"
                />
              </label>

              {paymentQrUrl && (
                <button
                  type="button"
                  onClick={() => setPaymentQrUrl('')}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-zinc-700 px-3 py-2 text-xs text-zinc-300 hover:border-red-500/50 hover:text-red-300"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Remove QR</span>
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={saving || compressingQr}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-50 sm:w-auto"
            >
              {saving ? 'Saving...' : 'Save Payment Settings'}
            </button>
          </div>
        </div>

        {/* Live Member QR Preview */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-800 bg-[#070709] p-5 text-center lg:col-span-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Member Scan Preview
          </p>
          {paymentQrUrl ? (
            <div className="mt-3 rounded-xl bg-white p-2.5">
              <img
                src={paymentQrUrl}
                alt="Uploaded club UPI QR"
                className="h-32 w-32 object-contain"
              />
            </div>
          ) : previewUpiUri ? (
            <div className="mt-3 rounded-xl bg-white p-2.5">
              <QRCodeSVG value={previewUpiUri} size={128} level="M" />
            </div>
          ) : (
            <div className="mt-3 flex h-32 w-32 flex-col items-center justify-center rounded-xl border border-dashed border-zinc-700 p-3 text-[11px] text-zinc-500">
              <QrCode className="mb-1.5 h-6 w-6 text-zinc-600" />
              <span>Enter UPI ID or upload QR</span>
            </div>
          )}
          <p className="mt-3 truncate text-xs font-medium text-amber-400">
            {trimmedUpiPreview || 'Desk payments only (no UPI set)'}
          </p>
        </div>
      </form>
    </section>
  );
}
