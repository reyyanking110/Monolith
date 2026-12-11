import { Eye, EyeOff } from 'lucide-react';
import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';

interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string;
  error?: string;
  hint?: string;
  icon?: ReactNode;
  enablePasswordToggle?: boolean;
  onFocusChange?: (focused: boolean) => void;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(
  function TextField(
    {
      label,
      error,
      hint,
      icon,
      type = 'text',
      enablePasswordToggle = false,
      onFocusChange,
      className = '',
      onFocus,
      onBlur,
      ...rest
    },
    ref,
  ) {
    const id = useId();
    const [showPassword, setShowPassword] = useState(false);

    const isPassword = type === 'password' && enablePasswordToggle;
    const effectiveType = isPassword ? (showPassword ? 'text' : 'password') : type;

    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor={id}
            className="text-xs font-medium tracking-wide text-[#b0b7c3]"
          >
            {label}
          </label>
          {hint && <span className="text-[11px] text-[#6d7482]">{hint}</span>}
        </div>

        <div className="relative">
          {icon && (
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#6f7785]">
              {icon}
            </span>
          )}

          <input
            ref={ref}
            id={id}
            type={effectiveType}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            onFocus={(e) => {
              onFocusChange?.(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              onFocusChange?.(false);
              onBlur?.(e);
            }}
            className={[
              'w-full rounded-lg border bg-[#0c0e13]/90 py-2.5 text-sm text-[#f3f4f6] placeholder-[#565d6b] transition-all duration-200 outline-none',
              icon ? 'pl-10' : 'pl-3.5',
              isPassword ? 'pr-11' : 'pr-3.5',
              error
                ? 'border-[#b96868]/70 focus:border-[#d68181] focus:ring-2 focus:ring-[#d68181]/15'
                : 'border-white/10 hover:border-white/18 focus:border-[#c8b89a]/65 focus:ring-2 focus:ring-[#c8b89a]/15',
              className,
            ].join(' ')}
            {...rest}
          />

          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1.5 text-[#798190] transition-colors hover:bg-white/6 hover:text-[#e4e6eb] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c8b89a]/50"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {error && (
          <p
            id={`${id}-error`}
            role="alert"
            className="text-xs text-[#e08b8b]"
          >
            {error}
          </p>
        )}
      </div>
    );
  },
);
