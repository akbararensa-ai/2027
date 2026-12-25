import { forwardRef, useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { getMedia } from '../utils/idb';

export function Card({
  children,
  className = '',
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const interactive = Boolean(onClick);
  return (
    <div
      onClick={onClick}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      className={`bg-white dark:bg-[#142029] rounded-2xl border border-[#14232c]/[0.07] dark:border-white/[0.08] p-5 transition-colors ${
        interactive ? 'cursor-pointer hover:border-[var(--accent)]/40 active:scale-[0.995]' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function BackHeader({
  title,
  subtitle,
  onBack,
  action,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 mb-5">
      <div className="flex items-center gap-3 min-w-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-white dark:bg-[#142029] border border-[#14232c]/[0.08] dark:border-white/[0.09] text-[#14232c] dark:text-[#e8eef2] hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35] transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#14232c] dark:text-[#e8eef2] truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm text-[#526673] dark:text-[#9fb2be] mt-0.5 truncate">{subtitle}</p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  disabled,
  onClick,
  title,
}: {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  onClick?: () => void;
  title?: string;
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98]';
  const sizes = {
    sm: 'text-xs px-3 py-2 min-h-[38px]',
    md: 'text-sm px-4 py-2.5 min-h-[44px]',
    lg: 'text-sm px-5 py-3 min-h-[48px] font-semibold',
  };
  const variants = {
    primary: 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white',
    secondary:
      'bg-[#e9eff2] dark:bg-[#1b2a35] hover:bg-[#dce5e9] dark:hover:bg-[#243643] text-[#14232c] dark:text-[#e8eef2]',
    ghost:
      'bg-transparent hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35] text-[#526673] dark:text-[#9fb2be]',
    danger:
      'bg-[#fae8e8] dark:bg-[#3a1f22] hover:bg-[#f4d4d4] dark:hover:bg-[#492529] text-[#9b2c2c] dark:text-[#fca5a5]',
  };
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      title={title}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Input({
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#f7f9fa] dark:bg-[#0f1920] border border-[#14232c]/12 dark:border-white/12 text-sm text-[#14232c] dark:text-[#e8eef2] placeholder:text-[#6c808c] focus:border-[var(--accent)] focus:ring-0 transition-colors ${className}`}
    />
  );
}

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className = '', ...props }, ref) {
  return (
    <textarea
      ref={ref}
      {...props}
      className={`w-full min-h-[96px] px-3.5 py-2.5 rounded-xl bg-[#f7f9fa] dark:bg-[#0f1920] border border-[#14232c]/12 dark:border-white/12 text-sm text-[#14232c] dark:text-[#e8eef2] placeholder:text-[#6c808c] focus:border-[var(--accent)] focus:ring-0 transition-colors resize-y ${className}`}
    />
  );
});

export function Select({
  className = '',
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#f7f9fa] dark:bg-[#0f1920] border border-[#14232c]/12 dark:border-white/12 text-sm text-[#14232c] dark:text-[#e8eef2] focus:border-[var(--accent)] focus:ring-0 transition-colors ${className}`}
    >
      {children}
    </select>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#3c505c] dark:text-[#b2c4cf]">{label}</span>
        {hint && <span className="text-xs text-[#6c808c]">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

export function ProgressBar({
  value,
  max = 100,
  color,
  height = 'h-2',
}: {
  value: number;
  max?: number;
  color?: string;
  height?: string;
}) {
  const pct = max <= 0 ? 0 : Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className={`w-full ${height} rounded-full bg-[#e4ecef] dark:bg-[#1e2e3a] overflow-hidden`}>
      <div
        className="h-full rounded-full transition-all duration-300"
        style={{ width: `${pct}%`, backgroundColor: color || 'var(--accent)' }}
      />
    </div>
  );
}

export function DemoLabel() {
  return (
    <span className="text-[11px] font-medium text-[#b45309] dark:text-[#fbbf24]">
      Demo
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="py-10 px-4 text-center">
      <p className="font-display font-semibold text-[#14232c] dark:text-[#e8eef2]">{title}</p>
      <p className="text-sm text-[#526673] dark:text-[#9fb2be] mt-1 max-w-sm mx-auto">{description}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${maxWidth} max-h-[92vh] flex flex-col bg-white dark:bg-[#142029] rounded-t-3xl sm:rounded-2xl border border-[#14232c]/10 dark:border-white/10 shadow-2xl overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#14232c]/[0.07] dark:border-white/[0.08] shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#14232c] dark:text-[#e8eef2] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#526673] dark:text-[#9fb2be] mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="min-w-[40px] min-h-[40px] -mr-2 rounded-xl flex items-center justify-center text-[#526673] dark:text-[#9fb2be] hover:bg-[#e9eff2] dark:hover:bg-[#1b2a35] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  danger = false,
  onConfirm,
  onCancel,
  secondaryAction,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  secondaryAction?: { label: string; onClick: () => void };
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <p className="text-sm text-[#3c505c] dark:text-[#b2c4cf] leading-relaxed">{message}</p>
      <div className="flex flex-wrap items-center justify-end gap-2 mt-6">
        <Button variant="ghost" onClick={onCancel}>
          {cancelLabel}
        </Button>
        {secondaryAction && (
          <Button variant="secondary" onClick={secondaryAction.onClick}>
            {secondaryAction.label}
          </Button>
        )}
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function Toast({ message, onClose }: { message: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, 3200);
    return () => clearTimeout(t);
  }, [message, onClose]);

  if (!message) return null;
  return (
    <div className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-[60] max-w-[90vw] px-4 py-2.5 rounded-xl bg-[#14232c] dark:bg-[#e8eef2] text-white dark:text-[#14232c] text-sm font-medium shadow-xl">
      {message}
    </div>
  );
}

export function PhotoThumb({
  mediaKey,
  alt,
  className = 'w-full h-44 object-cover rounded-xl',
}: {
  mediaKey: string;
  alt: string;
  className?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getMedia(mediaKey).then((val) => {
      if (active) setSrc(val);
    });
    return () => {
      active = false;
    };
  }, [mediaKey]);

  if (!src) {
    return (
      <div className={`${className} bg-[#e9eff2] dark:bg-[#1b2a35] flex items-center justify-center text-xs text-[#6c808c]`}>
        Memuat foto...
      </div>
    );
  }
  return <img src={src} alt={alt} referrerPolicy="no-referrer" className={className} />;
}
