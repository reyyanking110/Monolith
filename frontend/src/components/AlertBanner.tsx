import { AlertCircle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';

type AlertVariant = 'error' | 'success' | 'warning' | 'info';

const VARIANT_STYLES: Record<
  AlertVariant,
  { container: string; icon: ReactNode }
> = {
  error: {
    container: 'border-[#b96868]/35 bg-[#201113]/80 text-[#f1b8b8]',
    icon: <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#e08b8b]" />,
  },
  success: {
    container: 'border-[#c8b89a]/35 bg-[#191611]/80 text-[#ebe2d0]',
    icon: <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#c8b89a]" />,
  },
  warning: {
    container: 'border-[#c8a974]/35 bg-[#1b1710]/80 text-[#ead6b2]',
    icon: <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#d8b478]" />,
  },
  info: {
    container: 'border-white/15 bg-[#12161e]/80 text-[#d4d8e1]',
    icon: <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9aa1ae]" />,
  },
};

export function AlertBanner({
  variant,
  message,
  action,
}: {
  variant: AlertVariant;
  message: string;
  action?: ReactNode;
}) {
  const styles = VARIANT_STYLES[variant];

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-xs leading-relaxed ${styles.container}`}
    >
      {styles.icon}
      <div className="flex-1 space-y-1.5">
        <p>{message}</p>
        {action}
      </div>
    </div>
  );
}
