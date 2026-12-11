import { Check } from 'lucide-react';

export interface PasswordCheck {
  label: string;
  met: boolean;
}

export function evaluatePassword(password: string): {
  score: number;
  checks: PasswordCheck[];
  isValid: boolean;
} {
  const checks: PasswordCheck[] = [
    { label: '8+ chars', met: password.length >= 8 },
    { label: 'Uppercase', met: /[A-Z]/.test(password) },
    { label: 'Lowercase', met: /[a-z]/.test(password) },
    { label: 'Number', met: /[0-9]/.test(password) },
    { label: 'Symbol', met: /[^A-Za-z0-9]/.test(password) },
  ];

  const score = checks.filter((c) => c.met).length;
  return { score, checks, isValid: score === checks.length };
}

export function PasswordStrength({ password }: { password: string }) {
  const { score, checks } = evaluatePassword(password);

  if (!password) return null;

  const label =
    score <= 2 ? 'Weak' : score <= 4 ? 'Moderate' : 'Strong';

  return (
    <div className="space-y-2 rounded-lg border border-white/7 bg-[#0a0c10]/80 p-3">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[#8a92a1]">Entropy check</span>
        <span
          className={
            score === 5
              ? 'font-mono text-[#c8b89a]'
              : score >= 3
                ? 'font-mono text-[#b6bcc8]'
                : 'font-mono text-[#d68181]'
          }
        >
          {label} ({score}/5)
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {checks.map((_, idx) => {
          const active = idx < score;
          return (
            <div
              key={idx}
              className={[
                'h-1 rounded-full transition-colors duration-200',
                active
                  ? score === 5
                    ? 'bg-[#c8b89a]'
                    : score >= 3
                      ? 'bg-[#b6bcc8]'
                      : 'bg-[#c97a7a]'
                  : 'bg-white/8',
              ].join(' ')}
            />
          );
        })}
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5">
        {checks.map((check) => (
          <span
            key={check.label}
            className={[
              'inline-flex items-center gap-1 text-[11px] transition-colors',
              check.met ? 'text-[#d4d8e1]' : 'text-[#5d6473]',
            ].join(' ')}
          >
            <Check
              className={[
                'h-3 w-3',
                check.met ? 'text-[#c8b89a]' : 'opacity-30',
              ].join(' ')}
            />
            {check.label}
          </span>
        ))}
      </div>
    </div>
  );
}
