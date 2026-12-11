import { motion } from 'framer-motion';
import { ArrowRight, KeyRound, Mail } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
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

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, setAuthenticatedSession, setVisualState } = useAuth();

  const prefilledEmail =
    (location.state as { email?: string; notice?: string } | null)?.email ?? '';
  const initialNotice =
    (location.state as { notice?: string } | null)?.notice ?? '';

  const [email, setEmail] = useState(prefilledEmail);
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (user) {
      navigate('/authenticated', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    setVisualState('idle');
    return () => setVisualState('idle');
  }, [setVisualState]);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!email.trim()) {
      errors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setUnverifiedEmail(null);

    if (!validate()) {
      setVisualState('error');
      return;
    }

    setLoading(true);
    setVisualState('loading');

    try {
      const res = await authApi.login({
        email: email.trim(),
        password,
        rememberMe,
      });
      setAuthenticatedSession(res.data);
      navigate('/authenticated', { replace: true });
    } catch (err) {
      setVisualState('error');
      if (err instanceof ApiError) {
        if (err.code === 'EMAIL_NOT_VERIFIED') {
          setUnverifiedEmail(err.email ?? email.trim());
        }
        if (err.fieldErrors) {
          const mapped: Record<string, string> = {};
          for (const [k, msgs] of Object.entries(err.fieldErrors)) {
            if (msgs[0]) mapped[k] = msgs[0];
          }
          setFieldErrors(mapped);
        }
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to reach authentication server.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      activeView="login"
      title="Sign in to Monolith"
      subtitle="Enter your credentials to establish an encrypted session."
      footer={
        <span>
          New to Monolith?{' '}
          <Link
            to="/register"
            className="font-medium text-[#e4e6eb] underline decoration-white/25 underline-offset-4 transition-colors hover:text-[#c8b89a] hover:decoration-[#c8b89a]"
          >
            Create an account
          </Link>
        </span>
      }
    >
      <motion.form
        onSubmit={handleSubmit}
        noValidate
        variants={staggeredContainerVariants}
        initial="initial"
        animate="animate"
        className="space-y-4"
      >
        {initialNotice && !errorMessage && (
          <AlertBanner variant="success" message={initialNotice} />
        )}

        {errorMessage && (
          <AlertBanner
            variant={unverifiedEmail ? 'warning' : 'error'}
            message={errorMessage}
            action={
              unverifiedEmail ? (
                <button
                  type="button"
                  onClick={() =>
                    navigate('/verify-email', {
                      state: { email: unverifiedEmail },
                    })
                  }
                  className="inline-flex items-center gap-1 font-medium text-[#f0dec0] underline underline-offset-4 hover:text-white"
                >
                  <span>Verify or resend confirmation email</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              ) : undefined
            }
          />
        )}

        <motion.div variants={staggeredItemVariants}>
          <TextField
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: '' }));
              }
            }}
            onFocusChange={(focused) =>
              setVisualState(focused ? 'focus' : 'idle')
            }
            error={fieldErrors.email}
            icon={<Mail className="h-4 w-4" />}
          />
        </motion.div>

        <motion.div variants={staggeredItemVariants}>
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            enablePasswordToggle
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) {
                setFieldErrors((prev) => ({ ...prev, password: '' }));
              }
            }}
            onFocusChange={(focused) =>
              setVisualState(focused ? 'focus' : 'idle')
            }
            error={fieldErrors.password}
            icon={<KeyRound className="h-4 w-4" />}
          />
        </motion.div>

        <motion.div
          variants={staggeredItemVariants}
          className="flex items-center justify-between pt-0.5"
        >
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#a3aab8] select-none hover:text-[#e4e6eb]">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-white/20 bg-[#0d1016] accent-[#c8b89a] focus:ring-1 focus:ring-[#c8b89a]/50"
            />
            <span>Remember me for 30 days</span>
          </label>

          <Link
            to="/forgot-password"
            className="text-xs font-medium text-[#9aa1ae] transition-colors hover:text-[#c8b89a]"
          >
            Forgot password?
          </Link>
        </motion.div>

        <motion.div variants={staggeredItemVariants} className="pt-1">
          <PrimaryButton
            type="submit"
            loading={loading}
            loadingLabel="Authenticating..."
          >
            <span>Sign In</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </PrimaryButton>
        </motion.div>
      </motion.form>
    </AuthLayout>
  );
}
