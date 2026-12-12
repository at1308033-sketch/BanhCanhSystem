import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, Info, AlertTriangle, AlertCircle, X } from 'lucide-react';

export interface Toast {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title?: string;
}

interface ToasterProps {
  toasts: Toast[];
  onClose: (id: string) => void;
}

const TOAST_STYLES: Record<
  Toast['type'],
  {
    Icon: React.ComponentType<{ className?: string }>;
    accentBar: string;
    iconBadge: string;
    progressBar: string;
    titleColor: string;
    defaultTitle: string;
  }
> = {
  success: {
    Icon: CheckCircle2,
    accentBar: 'bg-emerald-600 dark:bg-emerald-500',
    iconBadge: 'bg-emerald-600/12 text-emerald-700 dark:bg-emerald-500/18 dark:text-emerald-300 border-emerald-600/25',
    progressBar: 'bg-emerald-600 dark:bg-emerald-400',
    titleColor: 'text-emerald-900 dark:text-emerald-200',
    defaultTitle: 'Thành công',
  },
  info: {
    Icon: Info,
    accentBar: 'bg-[#9A5B13] dark:bg-[#E3B463]',
    iconBadge: 'bg-[#9A5B13]/12 text-[#8A4E0F] dark:bg-[#E3B463]/18 dark:text-[#E3B463] border-[#C88A2E]/35',
    progressBar: 'bg-[#C88A2E] dark:bg-[#E3B463]',
    titleColor: 'text-[#2B170E] dark:text-[#FAF3E6]',
    defaultTitle: 'Thông báo',
  },
  warning: {
    Icon: AlertTriangle,
    accentBar: 'bg-amber-600 dark:bg-amber-500',
    iconBadge: 'bg-amber-600/12 text-amber-800 dark:bg-amber-500/18 dark:text-amber-300 border-amber-600/30',
    progressBar: 'bg-amber-600 dark:bg-amber-400',
    titleColor: 'text-amber-950 dark:text-amber-200',
    defaultTitle: 'Lưu ý',
  },
  error: {
    Icon: AlertCircle,
    accentBar: 'bg-[#A82A1D] dark:bg-red-500',
    iconBadge: 'bg-[#A82A1D]/12 text-[#A82A1D] dark:bg-red-500/20 dark:text-red-300 border-[#A82A1D]/30',
    progressBar: 'bg-[#A82A1D] dark:bg-red-400',
    titleColor: 'text-[#7F1D1D] dark:text-red-200',
    defaultTitle: 'Có lỗi xảy ra',
  },
};

export function Toaster({ toasts, onClose }: ToasterProps) {
  return (
    <div
      aria-live="polite"
      aria-label="Thông báo hệ thống"
      className="fixed top-20 left-1/2 -translate-x-1/2 z-[200] flex flex-col gap-2.5 max-w-[380px] w-[calc(100vw-2rem)] pointer-events-none select-none"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
          const Icon = style.Icon;
          const isAlert = toast.type === 'error' || toast.type === 'warning';

          return (
            <motion.div
              key={toast.id}
              layout
              role={isAlert ? 'alert' : 'status'}
              initial={{ opacity: 0, x: 40, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 32, scale: 0.94, transition: { duration: 0.18 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="pointer-events-auto relative overflow-hidden rounded-xl border border-[#D4BC96] dark:border-[#C88A2E]/40 bg-[#FDF8EF]/95 dark:bg-[#1E120C]/95 backdrop-blur-md shadow-[0_14px_34px_-10px_rgba(32,16,8,0.45)] flex items-start gap-3 pl-4 pr-3 py-3.5"
            >
              {/* Left lacquer accent bar */}
              <span
                aria-hidden="true"
                className={`absolute inset-y-0 left-0 w-1 ${style.accentBar}`}
              />

              {/* Icon badge */}
              <div
                className={`mt-0.5 w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${style.iconBadge}`}
              >
                <Icon className="w-4 h-4" />
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0 text-left pr-1">
                <h5 className={`font-serif font-bold text-[13px] leading-snug ${style.titleColor}`}>
                  {toast.title || style.defaultTitle}
                </h5>
                <p className="text-xs text-[#4F3727] dark:text-[#DFCBB2] leading-relaxed mt-0.5 font-medium break-words">
                  {toast.message}
                </p>
              </div>

              {/* Dismiss button */}
              <button
                type="button"
                onClick={() => onClose(toast.id)}
                aria-label="Đóng thông báo"
                className="shrink-0 p-1.5 rounded-lg text-[#7A614A] dark:text-[#B89D7A] hover:text-[#2B170E] dark:hover:text-[#FAF3E6] hover:bg-[#EFE3CE] dark:hover:bg-[#2F1B12] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>

              {/* Bottom progress countdown bar */}
              <div className="absolute bottom-0 left-1 right-0 h-[2.5px] bg-[#D4BC96]/35 dark:bg-white/10">
                <motion.div
                  initial={{ width: '100%' }}
                  animate={{ width: '0%' }}
                  transition={{ duration: 4, ease: 'linear' }}
                  className={`h-full ${style.progressBar}`}
                />
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
