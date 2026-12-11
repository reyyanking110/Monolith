import { motion } from 'framer-motion';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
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

export function ForgotPasswordPage() {
  const { setVisualState } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [outboxRefreshKey, setOutboxRefreshKey] = useState('');

  useEffect(() => {
    setVisualState('idle');
    return () => setVisualState('idle');
  }, [setVisualState]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setFieldError('');

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFieldError('Please enter a valid email address.');
      setVisualState('error');
      return;
    }

    setLoading(true);
    setVisualState('loading');

    try {
      const res = await authApi.forgotPassword({ email: email.trim() });
      setSuccessMessage(res.message);
      setVisualState('success');
      setOutboxRefreshKey(String(Date.now()));
    } catch (err) {
      setVisualState('error');
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to process password reset request.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      activeView="forgot"
      title="Reset your password"
      subtitle="We will issue a single-use, time-limited recovery link to your verified email."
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
      <motion.form
        onSubmit={handleSubmit}
        noValidate
        variants={staggeredContainerVariants}
        initial="initial"
        animate="animate"
        className="space-y-4"
      >
        {errorMessage && <AlertBanner variant="error" message={errorMessage} />}
        {successMessage && (
          <AlertBanner
            variant="success"
            message={`${successMessage} If running in sandbox mode, open Sandbox Mail in the bottom corner to inspect the recovery link.`}
          />
        )}

        <motion.div variants={staggeredItemVariants}>
          <TextField
            label="Account email"
            type="email"
            autoComplete="email"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldError) setFieldError('');
            }}
            onFocusChange={(focused) =>
              setVisualState(focused ? 'focus' : 'idle')
            }
            error={fieldError}
            icon={<Mail className="h-4 w-4" />}
          />
        </motion.div>

        <motion.div variants={staggeredItemVariants} className="pt-1">
          <PrimaryButton
            type="submit"
            loading={loading}
            loadingLabel="Dispatching link..."
          >
            <Send className="h-3.5 w-3.5" />
            <span>Send Recovery Link</span>
          </PrimaryButton>
        </motion.div>
      </motion.form>
    </AuthLayout>
  );
}
