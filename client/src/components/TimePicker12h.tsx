import { useEffect, useId, useRef, useState } from 'react';
import { parseHhmmTo12h, to24hHhmm, type Meridiem } from '../lib/timeFormat.ts';

interface TimePicker12hProps {
  label: string;
  value: string;
  onChange: (hhmm: string) => void;
  disabled?: boolean;
}

export function TimePicker12h({
  label,
  value,
  onChange,
  disabled = false,
}: TimePicker12hProps) {
  const baseId = useId();
  const { hour12, minute, period } = parseHhmmTo12h(value);

  const [hourDraft, setHourDraft] = useState(() => String(hour12));
  const [minuteDraft, setMinuteDraft] = useState(() => String(minute).padStart(2, '0'));
  const hourFocusedRef = useRef(false);
  const minuteFocusedRef = useRef(false);

  useEffect(() => {
    if (!hourFocusedRef.current) {
      setHourDraft(String(hour12));
    }
    if (!minuteFocusedRef.current) {
      setMinuteDraft(String(minute).padStart(2, '0'));
    }
  }, [hour12, minute]);

  const handleHourChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setHourDraft(digits);
    if (digits !== '') {
      const parsed = Number(digits);
      if (parsed >= 1 && parsed <= 12) {
        onChange(to24hHhmm(parsed, minute, period));
      }
    }
  };

  const handleHourBlur = () => {
    hourFocusedRef.current = false;
    const parsed = Number(hourDraft);
    const validHour =
      hourDraft === '' || !Number.isFinite(parsed) || parsed < 1
        ? 12
        : Math.min(12, parsed);
    setHourDraft(String(validHour));
    onChange(to24hHhmm(validHour, minute, period));
  };

  const handleMinuteChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setMinuteDraft(digits);
    if (digits !== '') {
      const parsed = Number(digits);
      if (parsed >= 0 && parsed <= 59) {
        onChange(to24hHhmm(hour12, parsed, period));
      }
    }
  };

  const handleMinuteBlur = () => {
    minuteFocusedRef.current = false;
    const parsed = Number(minuteDraft);
    const validMinute =
      minuteDraft === '' || !Number.isFinite(parsed)
        ? 0
        : Math.min(59, Math.max(0, parsed));
    setMinuteDraft(String(validMinute).padStart(2, '0'));
    onChange(to24hHhmm(hour12, validMinute, period));
  };

  const handlePeriodChange = (nextPeriod: Meridiem) => {
    if (nextPeriod === period) return;
    onChange(to24hHhmm(hour12, minute, nextPeriod));
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={`${baseId}-hour`} className="block text-xs font-medium text-zinc-400">
        {label}
      </label>
      <div className="inline-flex w-fit max-w-full items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#070709] px-2 py-1.5 transition focus-within:border-red-600/80 focus-within:ring-1 focus-within:ring-red-600/30">
        <input
          id={`${baseId}-hour`}
          type="text"
          inputMode="numeric"
          maxLength={2}
          aria-label={`${label} hour`}
          disabled={disabled}
          value={hourDraft}
          onFocus={(e) => {
            hourFocusedRef.current = true;
            e.target.select();
          }}
          onChange={(e) => handleHourChange(e.target.value)}
          onBlur={handleHourBlur}
          placeholder="12"
          className="tabular-nums min-h-[38px] w-12 rounded-md border border-zinc-800/90 bg-zinc-900/90 py-1.5 text-center text-base font-bold text-white placeholder:text-zinc-600 outline-none transition focus:border-red-500 focus:bg-zinc-900 disabled:opacity-50 sm:min-h-0 sm:w-11 sm:text-xs"
        />

        <span className="text-xs font-bold text-zinc-500 select-none" aria-hidden="true">
          :
        </span>

        <input
          id={`${baseId}-minute`}
          type="text"
          inputMode="numeric"
          maxLength={2}
          aria-label={`${label} minute`}
          disabled={disabled}
          value={minuteDraft}
          onFocus={(e) => {
            minuteFocusedRef.current = true;
            e.target.select();
          }}
          onChange={(e) => handleMinuteChange(e.target.value)}
          onBlur={handleMinuteBlur}
          placeholder="00"
          className="tabular-nums min-h-[38px] w-12 rounded-md border border-zinc-800/90 bg-zinc-900/90 py-1.5 text-center text-base font-bold text-white placeholder:text-zinc-600 outline-none transition focus:border-red-500 focus:bg-zinc-900 disabled:opacity-50 sm:min-h-0 sm:w-11 sm:text-xs"
        />

        <span className="mx-0.5 h-5 w-px bg-zinc-800" aria-hidden="true" />

        <div
          role="group"
          aria-label={`${label} AM or PM`}
          className="grid grid-cols-2 gap-0.5 rounded-lg border border-zinc-800 bg-zinc-950 p-0.5"
        >
          {(['AM', 'PM'] as const).map((meridiem) => {
            const isSelected = period === meridiem;
            return (
              <button
                key={meridiem}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                onClick={() => handlePeriodChange(meridiem)}
                className={`min-h-[36px] rounded px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider transition disabled:opacity-50 sm:min-h-0 sm:px-2 ${
                  isSelected
                    ? 'bg-gradient-to-r from-red-700 to-red-500 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {meridiem}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
