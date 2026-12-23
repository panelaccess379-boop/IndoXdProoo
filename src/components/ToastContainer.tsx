import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastItem } from '../types/vpn';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({
  toasts,
  onDismiss,
}) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-5 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 sm:right-6"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const iconMap = {
          success: <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />,
          error: <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />,
          info: <Info className="h-4 w-4 shrink-0 text-blue-300" aria-hidden="true" />,
        };

        const borderMap = {
          success: 'border-cyan-400/35',
          error: 'border-rose-400/40',
          info: 'border-blue-400/35',
        };

        return (
          <div
            key={toast.id}
            role="status"
            className={`animate-nova-toast pointer-events-auto flex items-start gap-3 rounded-xl border bg-[#091224]/95 p-3.5 shadow-2xl shadow-black/50 backdrop-blur-xl ${borderMap[toast.type]}`}
          >
            <span className="mt-0.5">{iconMap[toast.type]}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-100">
                {toast.title}
              </p>
              {toast.description ? (
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  {toast.description}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded-md p-1 text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
