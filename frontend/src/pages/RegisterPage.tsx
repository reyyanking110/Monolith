import { motion } from 'framer-motion';
import { ArrowRight, KeyRound, Mail, User } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  staggeredContainerVariants,
  staggeredItemVariants,
} from '../animations/motionVariants';
import { AlertBanner } from '../components/AlertBanner';
import { AuthLayout } from '../components/AuthLayout';
import {
  PasswordStrength,
  evaluatePassword,
} from '../components/PasswordStrength';
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../services/apiClient';
import { authApi } from '../services/authApi';

export function RegisterPage() {
  const navigate = useNavigate();
  const { user, setVisualState } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [outboxRefreshKey, setOutboxRefreshKey] = useState('');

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
    if (fullName.trim().length < 2) {
      errors.fullName = 'Full name must be at least 2 characters.';
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    const { isValid } = evaluatePassword(password);
    if (!isValid) {
      errors.password =
        'Password must meet all 5 complexity requirements below.';
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!validate()) {
      setVisualState('error');
      return;
    }

    setLoading(true);
    setVisualState('loading');

    try {
      const res = await authApi.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });
      setVisualState('success');
      setOutboxRefreshKey(String(Date.now()));
      navigate('/verify-email', {
        state: {
          email: res.data.user.email,
          justRegistered: true,
        },
      });
    } catch (err) {
      setVisualState('error');
      if (err instanceof ApiError) {
        if (err.fieldErrors) {
          const mapped: Record<string, string> = {};
          for (const [k, msgs] of Object.entries(err.fieldErrors)) {
            if (msgs[0]) mapped[k] = msgs[0];
          }
          setFieldErrors(mapped);
        }
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to complete registration.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      activeView="register"
      title="Create your Monolith ID"
      subtitle="Provision a verified identity backed by PostgreSQL and BCrypt."
      outboxRefreshKey={outboxRefreshKey}
      footer={
        <span>
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-medium text-[#e4e6eb] underline decoration-white/25 underline-offset-4 transition-colors hover:text-[#c8b89a] hover:decoration-[#c8b89a]"
          >
            Sign in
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
        {errorMessage && <AlertBanner variant="error" message={errorMessage} />}

        <motion.div variants={staggeredItemVariants}>
          <TextField
            label="Full name"
            type="text"
            autoComplete="name"
            placeholder="Elena Vance"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (fieldErrors.fullName) {
                setFieldErrors((prev) => ({ ...prev, fullName: '' }));
              }
            }}
            onFocusChange={(focused) =>
              setVisualState(focused ? 'focus' : 'idle')
            }
            error={fieldErrors.fullName}
            icon={<User className="h-4 w-4" />}
          />
        </motion.div>

        <motion.div variants={staggeredItemVariants}>
          <TextField
            label="Work or personal email"
            type="email"
            autoComplete="email"
            placeholder="elena@company.com"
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

        <motion.div variants={staggeredItemVariants} className="space-y-2.5">
          <TextField
            label="Password"
            type="password"
            autoComplete="new-password"
            placeholder="Create a strong password"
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
          <PasswordStrength password={password} />
        </motion.div>

        <motion.div variants={staggeredItemVariants}>
          <TextField
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            placeholder="Repeat your password"
            enablePasswordToggle
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (fieldErrors.confirmPassword) {
                setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
              }
            }}
            onFocusChange={(focused) =>
              setVisualState(focused ? 'focus' : 'idle')
            }
            error={fieldErrors.confirmPassword}
            icon={<KeyRound className="h-4 w-4" />}
          />
        </motion.div>

        <motion.div variants={staggeredItemVariants} className="pt-1">
          <PrimaryButton
            type="submit"
            loading={loading}
            loadingLabel="Creating account..."
          >
            <span>Create Account</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </PrimaryButton>
        </motion.div>
      </motion.form>
    </AuthLayout>
  );
}
