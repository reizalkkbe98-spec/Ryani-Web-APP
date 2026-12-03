import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useStore();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-5 sm:right-5 z-[60] flex flex-col gap-2.5 sm:max-w-sm sm:w-full pointer-events-none no-print"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-[#9F5A62] shrink-0 mt-0.5" />
          ) : toast.type === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-[#B08D57] shrink-0 mt-0.5" />
          );

        const borderClass =
          toast.type === 'error'
            ? 'border-[#EBCFD1]'
            : toast.type === 'warning'
            ? 'border-[#FDE68A]'
            : 'border-[#E6E0D6]';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto bg-[#FFFCF7] border ${borderClass} rounded-lg shadow-md px-4 py-3.5 flex items-start gap-3 transition-all`}
          >
            {icon}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#1C1917] leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-[#6B6560] mt-0.5 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Tutup notifikasi"
              className="p-1 text-[#6B6560] hover:text-[#1C1917] rounded transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
