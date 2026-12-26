import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../api/auth.api';
import { Badge, Button, Card, Input, ScoreRing } from '../components/ui';
import { PasswordChecklist } from '../components/ui/PasswordChecklist';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { evaluatePasswordRules, isGmailAddress } from '../utils/passwordRules';

export function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, register, verifyEmail } = useAuth();
  const { toast } = useToast();

  const [step, setStep] = useState(
    searchParams.get('verify') ? 'verify' : 'form'
  );
  const [form, setForm] = useState({
    name: '',
    email: searchParams.get('email') || '',
    password: '',
    role: 'candidate',
  });
  const [otpCode, setOtpCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);

  // Reset step cleanly when switching between /login and /register
  useEffect(() => {
    setError('');
    setInfoMsg('');
    setFieldErrors({});
    setOtpCode('');
    setStep(searchParams.get('verify') ? 'verify' : 'form');
  }, [mode, searchParams]);

  // Countdown timer for resend OTP button
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setError('');
  };

  const validateClient = () => {
    const errs = {};
    const emailTrimmed = form.email.trim();

    if (isRegister) {
      if (form.name.trim().length < 2) {
        errs.name = 'Name must be at least 2 characters';
      }
      if (!isGmailAddress(emailTrimmed)) {
        errs.email = 'Only @gmail.com email addresses are allowed';
      }
      const pw = evaluatePasswordRules(form.password);
      if (!pw.allPassed) {
        errs.password = pw.firstError;
      }
    } else {
      if (!/^\S+@\S+\.\S+$/.test(emailTrimmed)) {
        errs.email = 'Please enter a valid email address';
      }
      if (!form.password) {
        errs.password = 'Password is required';
      }
    }
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setFieldErrors({});

    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      if (isRegister) {
        const res = await register({
          ...form,
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
        });
        setStep('verify');
        setCooldown(60);
        setInfoMsg(res.message || 'Enter the 6-digit code sent to your Gmail.');
        toast({
          type: 'success',
          title: 'Verification code sent',
          message: 'Check your Gmail inbox for the 6-digit OTP.',
        });
      } else {
        const user = await login({
          email: form.email.trim().toLowerCase(),
          password: form.password,
        });
        toast({
          type: 'success',
          title: 'Welcome back',
          message: `Signed in as ${user.name} (${user.role}).`,
        });
        navigate(
          user.role === 'recruiter'
            ? '/recruiter/dashboard'
            : '/candidate/dashboard',
          { replace: true }
        );
      }
    } catch (err) {
      if (err.status === 403 && isGmailAddress(form.email)) {
        setStep('verify');
        setInfoMsg('Your Gmail is not verified yet. Enter your 6-digit code or click Resend.');
        return;
      }

      setError(err.message || 'Authentication failed');
      if (Array.isArray(err.details)) {
        const mapped = {};
        for (const item of err.details) {
          mapped[item.field] = item.message;
        }
        setFieldErrors(mapped);
      }
      toast({
        type: 'error',
        title: isRegister ? 'Registration failed' : 'Sign in failed',
        message: err.message || 'Please check your details and try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    const cleanCode = otpCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Please enter the 6-digit numeric code from your Gmail.');
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await verifyEmail({
        email: form.email.trim().toLowerCase(),
        code: cleanCode,
      });

      toast({
        type: 'success',
        title: 'Gmail verified',
        message: data.message || 'Your account is now active!',
      });

      if (data.user) {
        navigate(
          data.user.role === 'recruiter'
            ? '/recruiter/dashboard'
            : '/candidate/dashboard',
          { replace: true }
        );
      } else {
        navigate('/login', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Invalid verification code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setError('');
    setInfoMsg('');
    setIsResending(true);
    try {
      const res = await authApi.resendVerification(form.email.trim().toLowerCase());
      setCooldown(60);
      setInfoMsg(res.message);
      toast({ type: 'info', title: 'Code requested', message: res.message });
    } catch (err) {
      setError(err.message || 'Could not resend code right now.');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl items-center gap-8 py-4 lg:grid-cols-12 lg:py-8">
      {/* Left context panel (desktop) */}
      <motion.div
        initial={{ opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.35 }}
        className="hidden space-y-6 lg:col-span-5 lg:block"
      >
        <Badge tone="accent" dot>
          Gmail OTP · Role-Based · Explainable
        </Badge>
        <h1 className="text-3xl font-bold leading-tight text-text">
          {step === 'verify'
            ? 'Verify your Gmail to unlock TalentLens.'
            : isRegister
            ? 'Start matching with full transparency.'
            : 'Pick up right where you left off.'}
        </h1>
        <p className="text-sm leading-relaxed text-muted">
          Accounts require a verified <span className="text-text">@gmail.com</span>{' '}
          address, strong passwords hashed with bcrypt, short-lived in-memory
          access tokens, and rotating <span className="text-text">httpOnly</span>{' '}
          refresh cookies.
        </p>

        <Card variant="subtle" className="flex items-center gap-4">
          <ScoreRing score={78} size="sm" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-text">50 / 35 / 15 Formula</p>
            <p className="text-xs text-muted">
              Skill overlap, embedding similarity, and experience fit — every
              component visible.
            </p>
          </div>
        </Card>
      </motion.div>

      {/* Right auth card */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mx-auto w-full max-w-md lg:col-span-7 lg:max-w-lg"
      >
        <Card padding="lg" className="space-y-6 border-glass-border-strong">
          {step === 'verify' ? (
            <form onSubmit={handleVerifyOtp} noValidate className="space-y-5">
              <div className="space-y-1">
                <Badge tone="accent" size="sm">
                  Email verification
                </Badge>
                <h2 className="pt-1 text-2xl font-bold text-text">
                  Enter your 6-digit OTP
                </h2>
                <p className="text-sm text-muted">
                  Sent to <span className="font-medium text-text">{form.email}</span>.
                  Expires in 10 minutes and can only be used once.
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

              <Input
                id="otpCode"
                name="otpCode"
                label="6-digit verification code"
                placeholder="123456"
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                value={otpCode}
                onChange={(e) => {
                  setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setError('');
                }}
                className="text-center text-lg font-semibold tracking-[0.4em]"
                required
              />

              <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
                Verify Gmail & Continue
              </Button>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <button
                  type="button"
                  disabled={cooldown > 0 || isResending}
                  onClick={handleResendOtp}
                  className="font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('form');
                    setError('');
                    setInfoMsg('');
                  }}
                  className="hover:text-text"
                >
                  ← Back to form
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Mode switcher */}
              <div
                className="grid grid-cols-2 rounded-xl border border-glass-border bg-white/[0.03] p-1"
                role="tablist"
                aria-label="Authentication mode"
              >
                <Link
                  to="/login"
                  role="tab"
                  aria-selected={!isRegister}
                  className={`rounded-lg py-2 text-center text-sm font-medium transition-all duration-subtle ${
                    !isRegister
                      ? 'bg-primary text-on-primary shadow-md shadow-teal-500/20'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  role="tab"
                  aria-selected={isRegister}
                  className={`rounded-lg py-2 text-center text-sm font-medium transition-all duration-subtle ${
                    isRegister
                      ? 'bg-primary text-on-primary shadow-md shadow-teal-500/20'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  Create account
                </Link>
              </div>

              <div className="space-y-1">
                <h2 className="text-2xl font-bold text-text">
                  {isRegister ? 'Create your TalentLens account' : 'Welcome back'}
                </h2>
                <p className="text-sm text-muted">
                  {isRegister
                    ? 'Register with a @gmail.com address to receive your verification OTP.'
                    : 'Sign in with your verified Gmail account.'}
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-sm text-red-200"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {isRegister && (
                  <>
                    <Input
                      id="name"
                      name="name"
                      label="Full name"
                      placeholder="Aarav Sharma"
                      autoComplete="name"
                      value={form.name}
                      onChange={handleChange}
                      error={fieldErrors.name}
                      required
                    />

                    <fieldset className="space-y-2">
                      <legend className="text-sm font-medium text-text">
                        I am joining as
                      </legend>
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          {
                            value: 'candidate',
                            title: 'Candidate',
                            desc: 'Upload resume & track matches',
                          },
                          {
                            value: 'recruiter',
                            title: 'Recruiter',
                            desc: 'Post jobs & rank applicants',
                          },
                        ].map((opt) => {
                          const active = form.role === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({ ...prev, role: opt.value }))
                              }
                              className={`rounded-xl border p-3 text-left transition-all duration-subtle ${
                                active
                                  ? 'border-primary bg-primary/20 text-white'
                                  : 'border-glass-border bg-white/5 text-muted hover:border-glass-border-strong hover:text-text'
                              }`}
                            >
                              <p className="text-sm font-semibold">{opt.title}</p>
                              <p className="mt-0.5 text-[11px] opacity-80">
                                {opt.desc}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                      {fieldErrors.role && (
                        <p className="text-xs text-red-300">{fieldErrors.role}</p>
                      )}
                    </fieldset>
                  </>
                )}

                <Input
                  id="email"
                  name="email"
                  type="email"
                  label={isRegister ? 'Gmail address (@gmail.com only)' : 'Email address'}
                  placeholder="you@gmail.com"
                  autoComplete="email"
                  value={form.email}
                  onChange={handleChange}
                  error={fieldErrors.email}
                  helperText={isRegister ? 'Only @gmail.com addresses are accepted.' : undefined}
                  required
                />

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="password" className="block text-sm font-medium text-text">
                      Password
                    </label>
                    {!isRegister && (
                      <Link
                        to="/forgot-password"
                        className="text-xs font-medium text-accent hover:underline"
                      >
                        Forgot password?
                      </Link>
                    )}
                  </div>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    placeholder={
                      isRegister ? 'Create a strong password' : 'Enter password'
                    }
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    value={form.password}
                    onChange={handleChange}
                    error={fieldErrors.password}
                    required
                  />

                  {isRegister && <PasswordChecklist password={form.password} />}
                </div>

                <Button type="submit" isLoading={isSubmitting} className="w-full" size="lg">
                  {isRegister ? 'Create account & send OTP' : 'Sign in'}
                </Button>
              </form>
            </>
          )}
        </Card>
      </motion.div>
    </div>
  );
}
