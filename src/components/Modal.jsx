import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-lg',
  children,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/50 backdrop-blur-sm transition-all duration-200">
      <div className="fixed inset-0" onClick={onClose} />
      <div
        className={`relative z-10 w-full ${maxWidth} bg-white dark:bg-[#131C31] rounded-t-3xl sm:rounded-2xl shadow-2xl border border-blue-100 dark:border-[#1E3A8A] overflow-hidden flex flex-col max-h-[82vh] sm:max-h-[90vh] transition-all duration-200`}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-blue-200 dark:bg-blue-900 mx-auto mt-3" />
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-blue-100/80 dark:border-[#1E3A8A] bg-gradient-to-r from-[#F8FBFF] to-white dark:from-[#0B1120]/60 dark:to-[#131C31]">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            aria-label="Tutup modal"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="p-5 pb-24 sm:pb-5 overflow-y-auto text-slate-800 dark:text-slate-100">
          {children}
        </div>
      </div>
    </div>
  );
}
