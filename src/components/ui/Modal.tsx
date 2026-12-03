import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  compactMobile?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  compactMobile = false,
  children,
  footer,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/40 backdrop-blur-[2px] no-print ${
        compactMobile ? 'p-1.5 sm:p-4' : 'p-4'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidthClass} bg-white border border-[#E6E0D6] rounded-lg shadow-lg flex flex-col ${
          compactMobile ? 'max-h-[95vh] sm:max-h-[90vh]' : 'max-h-[90vh]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-start justify-between gap-3 border-b border-[#E6E0D6] ${
            compactMobile ? 'px-3.5 py-3 sm:px-6 sm:py-5' : 'px-6 py-5 gap-4'
          }`}
        >
          <div className="min-w-0">
            <h2
              id="modal-title"
              className={`font-serif font-semibold text-[#1C1917] leading-tight ${
                compactMobile ? 'text-lg sm:text-2xl' : 'text-2xl'
              }`}
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 sm:mt-1 text-xs text-[#6B6560] leading-relaxed">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela"
            className="p-2 text-[#6B6560] hover:text-[#1C1917] hover:bg-[#FAF8F5] rounded-md transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className={`overflow-y-auto flex-1 ${
            compactMobile ? 'px-2.5 py-3 sm:px-6 sm:py-5' : 'px-6 py-5'
          }`}
        >
          {children}
        </div>

        {footer && (
          <div
            className={`border-t border-[#E6E0D6] bg-[#FAF8F5]/60 flex items-center justify-end gap-3 rounded-b-lg ${
              compactMobile ? 'px-3 py-2.5 sm:px-6 sm:py-4' : 'px-6 py-4'
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
