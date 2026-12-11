import { motion } from 'framer-motion';
import {
  BadgeCheck,
  Clock,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  staggeredContainerVariants,
  staggeredItemVariants,
} from '../animations/motionVariants';
import { AlertBanner } from '../components/AlertBanner';
import { AuthLayout } from '../components/AuthLayout';
import { PrimaryButton } from '../components/PrimaryButton';
import { useAuth } from '../hooks/useAuth';

export function AuthSuccessPage() {
  const navigate = useNavigate();
  const {
    user,
    session,
    activeSessionCount,
    initializing,
    refreshSession,
    logout,
    setVisualState,
  } = useAuth();

  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');

  useEffect(() => {
    if (!initializing && !user) {
      navigate('/login', { replace: true });
    }
  }, [initializing, user, navigate]);

  useEffect(() => {
    if (user) {
      setVisualState('success');
    }
    return () => setVisualState('idle');
  }, [user, setVisualState]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setStatusNotice('');
    const ok = await refreshSession();
    setRefreshing(false);
    if (!ok) {
      navigate('/login', { replace: true });
      return;
    }
    setStatusNotice('Session verified against PostgreSQL backend (/api/auth/me).');
  };

  const handleLogout = async () => {
    setSigningOut(true);
    await logout();
    navigate('/login', {
      replace: true,
      state: { notice: 'You have been securely signed out.' },
    });
  };

  if (initializing || !user || !session) {
    return (
      <AuthLayout
        activeView="success"
        title="Verifying session"
        subtitle="Confirming your cryptographic session credentials..."
      >
        <div className="flex items-center justify-center py-10">
          <RefreshCw className="h-6 w-6 animate-spin text-[#c8b89a]" />
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      activeView="success"
      title={`Welcome, ${user.fullName}`}
      subtitle="Your identity is authenticated via an HttpOnly PostgreSQL-backed session."
    >
      <motion.div
        variants={staggeredContainerVariants}
        initial="initial"
        animate="animate"
        className="space-y-4"
      >
        {statusNotice && (
          <AlertBanner variant="success" message={statusNotice} />
        )}

        {/* Identity Card */}
        <motion.div
          variants={staggeredItemVariants}
          className="rounded-xl border border-white/10 bg-[#0b0d12]/90 p-4 space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-[#7c8494]">Authenticated Principal</p>
              <p className="truncate text-sm font-medium text-[#f3f4f6]">
                {user.email}
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#c8b89a]/35 bg-[#c8b89a]/12 px-2.5 py-0.5 font-mono text-[10px] tracking-wider text-[#e7d6b7] uppercase">
              <BadgeCheck className="h-3 w-3" />
              Verified
            </span>
          </div>

          <div className="metallic-divider" />

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-[#7c8494]">
                <KeyRound className="h-3 w-3 text-[#c8b89a]" />
                <span>Session ID</span>
              </div>
              <p className="font-mono text-[11px] text-[#d4d8e1]">
                {session.id.slice(0, 12)}...
              </p>
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-[#7c8494]">
                <ShieldCheck className="h-3 w-3 text-[#c8b89a]" />
                <span>Persistence</span>
              </div>
              <p className="font-mono text-[11px] text-[#d4d8e1]">
                {session.rememberMe ? '30d Extended' : '24h Standard'} ·{' '}
                {activeSessionCount} active
              </p>
            </div>

            <div className="col-span-2 space-y-0.5">
              <div className="flex items-center gap-1.5 text-[#7c8494]">
                <Clock className="h-3 w-3 text-[#c8b89a]" />
                <span>Expires At</span>
              </div>
              <p className="font-mono text-[11px] text-[#b0b7c3]">
                {new Date(session.expiresAt).toLocaleString()}
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          variants={staggeredItemVariants}
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
        >
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/12 bg-[#11151d] px-4 py-2.5 text-xs font-medium text-[#d4d8e1] transition-colors hover:border-white/22 hover:text-white disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
            />
            <span>Verify Session</span>
          </button>

          <PrimaryButton
            type="button"
            loading={signingOut}
            loadingLabel="Revoking..."
            onClick={() => void handleLogout()}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </PrimaryButton>
        </motion.div>
      </motion.div>
    </AuthLayout>
  );
}
