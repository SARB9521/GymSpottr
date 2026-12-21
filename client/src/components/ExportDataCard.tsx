import { useState } from 'react';
import { Download, FileSpreadsheet, Users } from 'lucide-react';
import { api } from '../lib/api.ts';
import { extractBlobErrorMessage, triggerCsvBlobDownload } from '../lib/csvDownload.ts';
import type { ToastItem } from './ToastStack.tsx';

type DatePreset = 'TODAY' | 'LAST_7_DAYS' | 'THIS_MONTH' | 'CUSTOM';

const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function toIstDateInput(date: Date): string {
  return IST_DATE_FORMATTER.format(date);
}

function getPresetRange(preset: Exclude<DatePreset, 'CUSTOM'>): { start: string; end: string } {
  const todayKey = toIstDateInput(new Date());
  const [y, m, d] = todayKey.split('-').map(Number);

  if (preset === 'TODAY') {
    return { start: todayKey, end: todayKey };
  }

  if (preset === 'LAST_7_DAYS') {
    const startDt = new Date(Date.UTC(y!, m! - 1, d! - 6));
    return { start: startDt.toISOString().slice(0, 10), end: todayKey };
  }

  const monthStart = `${todayKey.slice(0, 8)}01`;
  return { start: monthStart, end: todayKey };
}

interface ExportDataCardProps {
  onToast: (type: ToastItem['type'], message: string, title?: string) => void;
}

export function ExportDataCard({ onToast }: ExportDataCardProps) {
  const initialRange = getPresetRange('LAST_7_DAYS');
  const [preset, setPreset] = useState<DatePreset>('LAST_7_DAYS');
  const [startDate, setStartDate] = useState<string>(initialRange.start);
  const [endDate, setEndDate] = useState<string>(initialRange.end);
  const [downloadingMembers, setDownloadingMembers] = useState(false);
  const [downloadingCheckins, setDownloadingCheckins] = useState(false);
  const [errorText, setErrorText] = useState<string>('');

  const applyPreset = (nextPreset: Exclude<DatePreset, 'CUSTOM'>) => {
    const range = getPresetRange(nextPreset);
    setPreset(nextPreset);
    setStartDate(range.start);
    setEndDate(range.end);
    setErrorText('');
  };

  const handleDownloadMembers = async () => {
    setErrorText('');
    setDownloadingMembers(true);
    try {
      const response = await api.get<Blob>('/owner/export/members', {
        responseType: 'blob',
      });
      triggerCsvBlobDownload(response.data, 'gymspottr-members.csv');
      onToast('success', 'Downloaded gymspottr-members.csv.', 'Export ready');
    } catch (err) {
      const message = await extractBlobErrorMessage(err, 'Failed to download members CSV.');
      setErrorText(message);
      onToast('error', message);
    } finally {
      setDownloadingMembers(false);
    }
  };

  const handleDownloadCheckins = async () => {
    setErrorText('');
    if (startDate && endDate && startDate > endDate) {
      const msg = '"From" date cannot be later than "To" date.';
      setErrorText(msg);
      onToast('error', msg);
      return;
    }

    setDownloadingCheckins(true);
    try {
      const params: Record<string, string> = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const response = await api.get<Blob>('/owner/export/checkins', {
        params,
        responseType: 'blob',
      });
      triggerCsvBlobDownload(response.data, 'gymspottr-checkins.csv');
      onToast('success', 'Downloaded gymspottr-checkins.csv.', 'Export ready');
    } catch (err) {
      const message = await extractBlobErrorMessage(err, 'Failed to download check-in CSV.');
      setErrorText(message);
      onToast('error', message);
    } finally {
      setDownloadingCheckins(false);
    }
  };

  return (
    <section className="no-print rounded-2xl border border-zinc-800/80 bg-zinc-900/90 p-4 shadow-md transition hover:border-red-600/40 sm:p-6">
      <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-600/35 bg-red-600/10 text-red-500">
            <FileSpreadsheet className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-white">
              Export Data (CSV)
            </h2>
            <p className="text-xs text-zinc-400">
              Download UTF-8 spreadsheets for Excel or Google Sheets.
            </p>
          </div>
        </div>
      </div>

      {errorText && (
        <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs text-red-300">
          {errorText}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Members Sheet */}
        <div className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-[#070709] p-4 lg:col-span-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white">
              <Users className="h-3.5 w-3.5 text-red-500" />
              <span>Members Directory</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Includes name, email, phone, active plan, status, join &amp; expiry dates, current
              streak, and total INR paid.
            </p>
          </div>

          <button
            type="button"
            disabled={downloadingMembers}
            onClick={() => void handleDownloadMembers()}
            className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloadingMembers ? 'Downloading...' : 'Download Members Sheet'}</span>
          </button>
        </div>

        {/* Check-In Logs Sheet */}
        <div className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-[#070709] p-4 lg:col-span-7">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-white">
                Check-In Attendance Sheet
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'TODAY', label: 'Today' },
                    { id: 'LAST_7_DAYS', label: 'Last 7 Days' },
                    { id: 'THIS_MONTH', label: 'This Month' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => applyPreset(item.id)}
                    className={`min-h-[38px] rounded-md border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition sm:min-h-0 ${
                      preset === item.id
                        ? 'border-red-500/70 bg-red-600/20 text-red-200'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">From</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setPreset('CUSTOM');
                    setStartDate(e.target.value);
                  }}
                  className="tabular-nums min-h-[44px] w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-base text-white outline-none focus:border-red-600 sm:min-h-0 sm:text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">To</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setPreset('CUSTOM');
                    setEndDate(e.target.value);
                  }}
                  className="tabular-nums min-h-[44px] w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-base text-white outline-none focus:border-red-600 sm:min-h-0 sm:text-xs"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={downloadingCheckins}
            onClick={() => void handleDownloadCheckins()}
            className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-red-600/45 bg-red-600/15 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-red-200 transition hover:bg-red-600/25 hover:text-white disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloadingCheckins ? 'Downloading...' : 'Download Check-In Sheet'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
