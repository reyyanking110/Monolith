import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import {
  staggeredContainerVariants,
  staggeredItemVariants,
} from '../animations/motionVariants';
import { AlertBanner } from '../components/AlertBanner';
import { AuthLayout } from '../components/AuthLayout';
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../services/apiClient';
import { authApi } from '../services/authApi';

export function EmailVerificationPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { setVisualState } = useAuth();

  const state = location.state as {
    email?: string;
    justRegistered?: boolean;
  } | null;

  const token = searchParams.get('token');
  const [email, setEmail] = useState(state?.email ?? '');
  const [verifying, setVerifying] = useState(Boolean(token));
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const [resendError, setResendError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [outboxRefreshKey, setOutboxRefreshKey] = useState('');
  const attemptedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!token || attemptedTokenRef.current === token) {
      return;
    }
    attemptedTokenRef.current = token;

    let active = true;
    (async () => {
      setVerifying(true);
      setVerifyError('');
      setVisualState('loading');
      try {
        const res = await authApi.verifyEmail({ token });
        if (!active) return;
        setVerifiedEmail(res.data.email || state?.email || '');
        setVisualState('success');
      } catch (err) {
        if (!active) return;
        setVisualState('error');
        setVerifyError(
          err instanceof ApiError
            ? err.message
            : 'Unable to verify email token.',
        );
      } finally {
        if (active) setVerifying(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [token, state?.email, setVisualState]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleResend = async (e: FormEvent) => {
    e.preventDefault();
    setResendError('');
    setResendMessage('');

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setResendError('Please enter a valid email address.');
      return;
    }

    setResendLoading(true);
    setVisualState('loading');

    try {
      const res = await authApi.resendVerification({ email: email.trim() });
      setResendMessage(res.message);
      setCooldown(30);
      setVisualState('idle');
      setOutboxRefreshKey(String(Date.now()));
    } catch (err) {
      setVisualState('error');
      setResendError(
        err instanceof ApiError
          ? err.message
          : 'Unable to resend verification email.',
      );
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <AuthLayout
      activeView="verify"
      title={verifiedEmail ? 'Email confirmed' : 'Verify your email'}
      subtitle={
        verifiedEmail
          ? 'Your Monolith ID email address is verified and ready for authentication.'
          : 'Confirm your email address using the single-use verification link sent to your inbox.'
      }
      outboxRefreshKey={outboxRefreshKey}
      footer={
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-medium text-[#b0b7c3] transition-colors hover:text-[#e4e6eb]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to sign in</span>
        </Link>
      }
    >
      {verifying ? (
        <div className="flex flex-col items-center justify-center space-y-3 py-8 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-[#c8b89a]" />
          <p className="text-sm text-[#b0b7c3]">
            Validating cryptographic verification token...
          </p>
        </div>
      ) : verifiedEmail !== null ? (
        <div className="space-y-5">
          <AlertBanner
            variant="success"
            message={`Verification complete${verifiedEmail ? ` for ${verifiedEmail}` : ''}. You may now sign in to your account.`}
          />
          <PrimaryButton
            type="button"
            onClick={() =>
              navigate('/login', {
                state: {
                  email: verifiedEmail || undefined,
                  notice: 'Email verified. Enter your password to sign in.',
                },
              })
            }
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Proceed to Sign In</span>
          </PrimaryButton>
        </div>
      ) : (
        <motion.form
          onSubmit={handleResend}
          noValidate
          variants={staggeredContainerVariants}
          initial="initial"
          animate="animate"
          className="space-y-4"
        >
          {state?.justRegistered && !verifyError && !resendMessage && (
            <AlertBanner
              variant="info"
              message={`A verification link has been dispatched to ${state.email}. In sandbox mode, open Sandbox Mail in the bottom corner to click the link directly.`}
            />
          )}

          {verifyError && <AlertBanner variant="error" message={verifyError} />}
          {resendError && <AlertBanner variant="error" message={resendError} />}
          {resendMessage && (
            <AlertBanner
              variant="success"
              message={`${resendMessage} Check Sandbox Mail if testing locally.`}
            />
          )}

          <motion.div variants={staggeredItemVariants}>
            <TextField
              label="Account email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onFocusChange={(focused) =>
                setVisualState(focused ? 'focus' : 'idle')
              }
              icon={<Mail className="h-4 w-4" />}
            />
          </motion.div>

          <motion.div variants={staggeredItemVariants} className="pt-1">
            <PrimaryButton
              type="submit"
              loading={resendLoading}
              disabled={cooldown > 0}
              loadingLabel="Sending verification..."
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>
                {cooldown > 0
                  ? `Resend available in ${cooldown}s`
                  : 'Resend Verification Email'}
              </span>
            </PrimaryButton>
          </motion.div>
        </motion.form>
      )}
    </AuthLayout>
  );
}
