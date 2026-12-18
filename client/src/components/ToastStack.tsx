import { AlertTriangle, CheckCircle2, Sparkles, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title?: string;
  message: string;
}

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="no-print pointer-events-none fixed right-4 top-20 z-50 flex w-full max-w-sm flex-col gap-2.5 sm:right-6">
      {toasts.map((toast) => {
        const styleMap: Record<ToastItem['type'], string> = {
          success:
            'border-red-500/45 bg-zinc-900/95 text-red-100 shadow-red-950/60',
          info: 'border-amber-500/40 bg-zinc-900/95 text-amber-100 shadow-red-950/50',
          warning:
            'border-amber-500/45 bg-zinc-900/95 text-amber-100 shadow-amber-950/50',
          error: 'border-red-600/50 bg-zinc-900/95 text-red-100 shadow-red-950/60',
        };

        const iconMap: Record<ToastItem['type'], React.ReactNode> = {
          success: <CheckCircle2 className="h-4 w-4 shrink-0 text-red-500" />,
          info: <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />,
          warning: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />,
          error: <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />,
        };

        return (
          <div
            key={toast.id}
            role="status"
            className={`animate-toast-in pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-2xl backdrop-blur-xl ${styleMap[toast.type]}`}
          >
            <div className="mt-0.5">{iconMap[toast.type]}</div>
            <div className="min-w-0 flex-1">
              {toast.title && (
                <p className="text-xs font-semibold tracking-tight text-white">{toast.title}</p>
              )}
              <p className="text-xs leading-relaxed text-zinc-200">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded-lg p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
