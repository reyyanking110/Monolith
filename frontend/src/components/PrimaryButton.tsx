import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  loadingLabel?: string;
  children: ReactNode;
}

export function PrimaryButton({
  loading = false,
  loadingLabel,
  children,
  disabled,
  className = '',
  ...rest
}: PrimaryButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={[
        'group relative flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-gradient-to-b from-[#f3f4f6] to-[#d6dae2] px-4 py-2.5 text-sm font-semibold text-[#08090c] shadow-[0_8px_24px_-8px_rgba(255,255,255,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-200',
        'hover:from-[#ffffff] hover:to-[#e3e6ed] active:scale-[0.992]',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c8b89a]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0d11]',
        'disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100',
        className,
      ].join(' ')}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin text-[#08090c]" />}
      <span>{loading && loadingLabel ? loadingLabel : children}</span>
    </button>
  );
}
