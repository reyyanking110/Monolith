import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setVisualState } = useAuth();

  const tokenFromUrl = searchParams.get('token') ?? '';
  const [token, setToken] = useState(tokenFromUrl);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [completed, setCompleted] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (tokenFromUrl) {
      setToken(tokenFromUrl);
    }
  }, [tokenFromUrl]);

  useEffect(() => {
    setVisualState('idle');
    return () => setVisualState('idle');
  }, [setVisualState]);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!token.trim() || token.trim().length < 16) {
      errors.token = 'A valid recovery token is required.';
    }
    if (!evaluatePassword(newPassword).isValid) {
      errors.newPassword =
        'New password must satisfy all complexity requirements.';
    }
    if (confirmPassword !== newPassword) {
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
      await authApi.resetPassword({
        token: token.trim(),
        newPassword,
      });
      setCompleted(true);
      setVisualState('success');
    } catch (err) {
      setVisualState('error');
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to reset password.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      activeView="reset"
      title="Set a new password"
      subtitle="Completing a reset invalidates all existing active sessions for your security."
      footer={
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-medium text-[#b0b7c3] transition-colors hover:text-[#e4e6eb]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Return to sign in</span>
        </Link>
      }
    >
      {completed ? (
        <div className="space-y-5">
          <AlertBanner
            variant="success"
            message="Your password has been updated and all prior sessions were revoked."
          />
          <PrimaryButton
            type="button"
            onClick={() =>
              navigate('/login', {
                state: {
                  notice:
                    'Password updated successfully. Sign in with your new credentials.',
                },
              })
            }
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Continue to Sign In</span>
          </PrimaryButton>
        </div>
      ) : (
        <motion.form
          onSubmit={handleSubmit}
          noValidate
          variants={staggeredContainerVariants}
          initial="initial"
          animate="animate"
          className="space-y-4"
        >
          {errorMessage && (
            <AlertBanner variant="error" message={errorMessage} />
          )}

          {!tokenFromUrl && (
            <motion.div variants={staggeredItemVariants}>
              <TextField
                label="Recovery token"
                type="text"
                placeholder="Paste token from recovery email"
                value={token}
                onChange={(e) => {
                  setToken(e.target.value);
                  if (fieldErrors.token) {
                    setFieldErrors((prev) => ({ ...prev, token: '' }));
                  }
                }}
                error={fieldErrors.token}
                icon={<ShieldCheck className="h-4 w-4" />}
              />
            </motion.div>
          )}

          <motion.div variants={staggeredItemVariants} className="space-y-2.5">
            <TextField
              label="New password"
              type="password"
              autoComplete="new-password"
              placeholder="Enter new password"
              enablePasswordToggle
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (fieldErrors.newPassword) {
                  setFieldErrors((prev) => ({ ...prev, newPassword: '' }));
                }
              }}
              onFocusChange={(focused) =>
                setVisualState(focused ? 'focus' : 'idle')
              }
              error={fieldErrors.newPassword}
              icon={<KeyRound className="h-4 w-4" />}
            />
            <PasswordStrength password={newPassword} />
          </motion.div>

          <motion.div variants={staggeredItemVariants}>
            <TextField
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              placeholder="Repeat new password"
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
              loadingLabel="Updating credentials..."
            >
              <span>Update Password</span>
            </PrimaryButton>
          </motion.div>
        </motion.form>
      )}
    </AuthLayout>
  );
}
