import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, ShieldAlert, X } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#F47721] text-white border border-[#E06816] hover:bg-[#DC6412] hover:border-[#C95A0E] active:bg-[#C4550C]',
  secondary:
    'bg-[#FFFFFF] text-[#1C2026] border border-[#E5E2DC] hover:bg-[#FAF9F7] hover:border-[#CFCBC2] active:bg-[#F4F2EE]',
  tertiary:
    'bg-transparent text-[#4B5260] border border-transparent hover:text-[#1C2026] hover:bg-[#F4F2EE] active:bg-[#EAE7E1]',
  danger:
    'bg-[#FEF3F3] text-[#B91C1C] border border-[#B91C1C]/30 hover:bg-[#B91C1C] hover:text-white active:bg-[#991B1B]',
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-md',
  md: 'h-9 px-4 text-[14px] gap-2 rounded-md',
  lg: 'h-10 px-5 text-[14.5px] gap-2 rounded-md',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium whitespace-nowrap shrink-0 cursor-pointer transition-[background-color,border-color,color] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F7] disabled:opacity-55 disabled:pointer-events-none ${VARIANT_STYLES[variant]} ${SIZE_STYLES[size]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

type BannerTone = 'success' | 'warning' | 'error' | 'info';

interface BannerProps {
  tone: BannerTone;
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const BANNER_STYLES: Record<BannerTone, { box: string; iconColor: string; Icon: typeof Info }> = {
  success: {
    box: 'bg-[#F1F8F4] border-[#157347]/25 text-[#125535]',
    iconColor: 'text-[#157347]',
    Icon: CheckCircle2,
  },
  warning: {
    box: 'bg-[#FEF9EE] border-[#A16207]/25 text-[#7C4A05]',
    iconColor: 'text-[#A16207]',
    Icon: AlertTriangle,
  },
  error: {
    box: 'bg-[#FEF3F3] border-[#B91C1C]/25 text-[#8E1919]',
    iconColor: 'text-[#B91C1C]',
    Icon: ShieldAlert,
  },
  info: {
    box: 'bg-[#FFF8F3] border-[#F47721]/30 text-[#1C2026]',
    iconColor: 'text-[#F47721]',
    Icon: Info,
  },
};

export function Banner({ tone, title, children, onDismiss, className = '' }: BannerProps) {
  const { box, iconColor, Icon } = BANNER_STYLES[tone];
  return (
    <div
      role={tone === 'error' || tone === 'warning' ? 'alert' : 'status'}
      className={`rounded-lg border px-4 py-3 text-[13.5px] leading-[1.5] flex items-start justify-between gap-3 ${box} ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} aria-hidden="true" />
        <div className="min-w-0">
          {title && <p className="font-semibold mb-0.5">{title}</p>}
          <div>{children}</div>
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-1 -m-1 rounded opacity-70 hover:opacity-100 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721]"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-md bg-[#EAE7E1] animate-pulse ${className}`}
    />
  );
}

interface ModalDialogProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  maxWidthClass?: string;
}

export function ModalDialog({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'max-w-2xl',
}: ModalDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wc-modal-title"
    >
      <div
        className="fixed inset-0 bg-[#1C2026]/40 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 w-full ${maxWidthClass} max-h-[90vh] flex flex-col bg-[#FFFFFF] border border-[#E5E2DC] rounded-lg shadow-[0_16px_40px_-12px_rgba(28,32,38,0.18)] overflow-hidden wc-modal-enter`}
      >
        <div className="px-6 py-4 border-b border-[#E5E2DC] flex items-start justify-between gap-4 bg-[#FAF9F7]">
          <div className="min-w-0">
            <h2
              id="wc-modal-title"
              className="font-display text-[17px] font-bold tracking-tight text-[#1C2026] truncate"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-[12.5px] text-[#666E7A]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-md text-[#666E7A] hover:text-[#1C2026] hover:bg-[#EAE7E1]/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}
