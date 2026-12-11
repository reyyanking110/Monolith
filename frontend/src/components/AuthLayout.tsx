import { AnimatePresence, motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { VaultScene, type AuthViewKey } from '../animations/VaultScene';
import { cardTransitionVariants } from '../animations/motionVariants';
import { useAuth } from '../hooks/useAuth';
import { BrandMark } from './BrandMark';
import { SandboxOutboxDrawer } from './SandboxOutboxDrawer';

interface AuthLayoutProps {
  activeView: AuthViewKey;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  outboxRefreshKey?: string;
}

const STATE_LABEL: Record<string, string> = {
  idle: 'STANDBY // VAULT ARMED',
  focus: 'INPUT // CHANNEL LOCKED',
  loading: 'VERIFYING // CRYPTOGRAPHIC HANDSHAKE',
  success: 'GRANTED // SESSION ESTABLISHED',
  error: 'REJECTED // VERIFY CREDENTIALS',
};

export function AuthLayout({
  activeView,
  title,
  subtitle,
  children,
  footer,
  outboxRefreshKey,
}: AuthLayoutProps) {
  const { visualState } = useAuth();

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#07080a] text-[#e4e6eb]">
      {/* Subtle Architectural Grid Backdrop */}
      <div className="hairline-grid pointer-events-none fixed inset-0 opacity-45" />

      {/* Main Split Grid */}
      <div className="relative mx-auto grid min-h-screen max-w-[1440px] grid-cols-1 lg:grid-cols-12">
        {/* Left 3D Visual Stage (Compact header stage on mobile/tablet, full-height stage on desktop) */}
        <section className="relative flex h-[240px] flex-col justify-between overflow-hidden border-b border-white/8 sm:h-[290px] lg:col-span-7 lg:h-auto lg:min-h-screen lg:border-r lg:border-b-0">
          {/* Interactive 3D Canvas */}
          <div className="absolute inset-0">
            <VaultScene visualState={visualState} activeView={activeView} />
          </div>

          {/* Vignette overlays so typography remains effortless to read */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#07080a]/75 via-transparent to-[#07080a]/90" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07080a]/35 via-transparent to-[#07080a]/70 hidden lg:block" />

          {/* Top Bar */}
          <header className="relative z-10 flex items-center justify-between px-6 pt-5 sm:px-8 sm:pt-7">
            <BrandMark />
            <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-[#0c0e13]/75 px-3 py-1 backdrop-blur-md sm:inline-flex">
              <span
                className={[
                  'h-1.5 w-1.5 rounded-full transition-colors duration-300',
                  visualState === 'success'
                    ? 'bg-[#c8b89a]'
                    : visualState === 'error'
                      ? 'bg-[#d68181]'
                      : visualState === 'loading'
                        ? 'animate-pulse bg-[#e4e6eb]'
                        : 'bg-[#7d8594]',
                ].join(' ')}
              />
              <span className="font-mono text-[10px] tracking-[0.14em] text-[#9aa1ae]">
                {STATE_LABEL[visualState] ?? STATE_LABEL.idle}
              </span>
            </div>
          </header>

          {/* Bottom Stage Metadata (desktop) */}
          <div className="relative z-10 hidden items-end justify-between px-8 pb-8 lg:flex">
            <div className="max-w-md space-y-2">
              <p className="font-mono text-[11px] tracking-[0.18em] text-[#c8b89a] uppercase">
                Zero-Trust Session Architecture
              </p>
              <p className="text-sm leading-relaxed text-[#9aa1ae]">
                Hardware-inspired precision identity verification backed by BCrypt
                cost-12 hashing, HttpOnly cryptographic session cookies, and
                single-use signed tokens.
              </p>
            </div>
            <div className="flex items-center gap-4 font-mono text-[11px] tracking-wider text-[#6e7584]">
              <span>BCRYPT-12</span>
              <span className="h-3 w-px bg-white/12" />
              <span>HTTPONLY</span>
              <span className="h-3 w-px bg-white/12" />
              <span>CSRF-HMAC</span>
            </div>
          </div>
        </section>

        {/* Right Authentication Surface */}
        <main className="relative flex flex-col items-center justify-center px-4 py-8 sm:px-8 sm:py-12 lg:col-span-5 lg:px-10">
          <div className="w-full max-w-[420px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                variants={cardTransitionVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="surface-obsidian rounded-2xl p-6 sm:p-8"
              >
                <div className="mb-6 space-y-1.5">
                  <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] text-[#c8b89a] uppercase">
                    <Lock className="h-3 w-3" />
                    <span>Encrypted Gateway</span>
                  </div>
                  <h1 className="text-xl font-semibold tracking-tight text-[#f5f6f8] sm:text-2xl">
                    {title}
                  </h1>
                  <p className="text-sm leading-relaxed text-[#8d95a3]">
                    {subtitle}
                  </p>
                </div>

                {children}

                {footer && (
                  <>
                    <div className="metallic-divider my-6" />
                    <div className="text-center text-xs text-[#8a92a1]">
                      {footer}
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>

            <p className="mt-5 text-center font-mono text-[11px] tracking-wider text-[#585f6d]">
              MONOLITH AUTHENTICATION SYSTEM · TLS · POSTGRESQL
            </p>
          </div>
        </main>
      </div>

      <SandboxOutboxDrawer refreshKey={outboxRefreshKey} />
    </div>
  );
}
