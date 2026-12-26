import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth.api';
import { Badge, Button, Card, Input } from '../components/ui';
import { PasswordChecklist } from '../components/ui/PasswordChecklist';
import { useToast } from '../context/ToastContext';
import { evaluatePasswordRules, isGmailAddress } from '../utils/passwordRules';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [step, setStep] = useState('request'); // 'request' | 'reset'
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [infoMsg, setInfoMsg] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!isGmailAddress(cleanEmail)) {
      setError('Please enter a valid @gmail.com address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authApi.forgotPassword(cleanEmail);
      setInfoMsg(res.message);
      setStep('reset');
      setCooldown(60);
      toast({ type: 'info', title: 'Reset code sent', message: res.message });
    } catch (err) {
      setError(err.message || 'Unable to process request right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    const cleanCode = code.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Enter the 6-digit numeric reset code.');
      return;
    }

    const pw = evaluatePasswordRules(newPassword);
    if (!pw.allPassed) {
      setError(pw.firstError);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authApi.resetPassword({
        email: email.trim().toLowerCase(),
        code: cleanCode,
        newPassword,
      });

      toast({
        type: 'success',
        title: 'Password reset',
        message: 'All previous sessions were signed out. Please sign in.',
      });
      navigate('/login', { replace: true });
      return res;
    } catch (err) {
      setError(err.message || 'Could not reset password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setIsSubmitting(true);
    try {
      const res = await authApi.forgotPassword(email.trim().toLowerCase());
      setCooldown(60);
      setInfoMsg(res.message);
    } catch (err) {
      setError(err.message || 'Unable to resend right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <Card padding="lg" className="space-y-5 border-glass-border-strong">
          <div className="space-y-1">
            <Badge tone="accent" size="sm">
              Password recovery
            </Badge>
            <h1 className="pt-1 text-2xl font-bold text-text">
              {step === 'request' ? 'Forgot password?' : 'Set a new password'}
            </h1>
            <p className="text-sm text-muted">
              {step === 'request'
                ? 'Enter your registered @gmail.com address to receive a 6-digit reset code.'
                : `Enter the 6-digit code sent to ${email} and choose a strong new password.`}
            </p>
          </div>

          {infoMsg && (
            <div className="rounded-xl border border-accent/35 bg-accent/10 px-3.5 py-2.5 text-xs text-cyan-100">
              {infoMsg}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-sm text-red-200"
            >
              {error}
            </div>
          )}

          {step === 'request' ? (
            <form onSubmit={handleRequestOtp} noValidate className="space-y-4">
              <Input
                id="reset-email"
                type="email"
                label="Registered Gmail address"
                placeholder="you@gmail.com"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                required
              />
              <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
                Send reset code
              </Button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} noValidate className="space-y-4">
              <Input
                id="reset-code"
                label="6-digit reset code"
                placeholder="123456"
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setError('');
                }}
                className="text-center text-lg font-semibold tracking-[0.4em]"
                required
              />

              <div className="space-y-2">
                <Input
                  id="new-password"
                  type="password"
                  label="New password"
                  placeholder="Create a strong new password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setError('');
                  }}
                  required
                />
                <PasswordChecklist password={newPassword} />
              </div>

              <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
                Reset password & sign out sessions
              </Button>

              <div className="flex items-center justify-between text-xs text-muted">
                <button
                  type="button"
                  disabled={cooldown > 0 || isSubmitting}
                  onClick={handleResend}
                  className="font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('request');
                    setCode('');
                    setError('');
                  }}
                  className="hover:text-text"
                >
                  Change Gmail
                </button>
              </div>
            </form>
          )}

          <p className="border-t border-glass-border pt-4 text-center text-xs text-muted">
            Remembered your password?{' '}
            <Link to="/login" className="font-medium text-accent hover:underline">
              Back to sign in
            </Link>
          </p>
        </Card>
      </motion.div>
    </div>
  );
}
