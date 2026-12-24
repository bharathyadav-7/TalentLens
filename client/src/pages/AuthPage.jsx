import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';
import { Input } from '../components/ui/Input';

export function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const navigate = useNavigate();
  const { login, register } = useAuth();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'candidate',
  });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const user = isRegister
        ? await register(form)
        : await login({ email: form.email, password: form.password });

      navigate(
        user.role === 'recruiter'
          ? '/recruiter/dashboard'
          : '/candidate/dashboard',
        { replace: true }
      );
    } catch (err) {
      setError(err.message || 'Authentication failed');
      if (Array.isArray(err.details)) {
        const mapped = {};
        for (const item of err.details) {
          mapped[item.field] = item.message;
        }
        setFieldErrors(mapped);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-6">
      <GlassCard className="space-y-6">
        <div className="space-y-1.5 text-center">
          <h1 className="text-2xl font-bold text-text">
            {isRegister ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="text-sm text-muted">
            {isRegister
              ? 'Join TalentLens as a candidate or recruiter.'
              : 'Sign in with your TalentLens account.'}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <>
              <Input
                id="name"
                name="name"
                label="Full name"
                placeholder="Aarav Sharma"
                value={form.name}
                onChange={handleChange}
                error={fieldErrors.name}
                required
              />

              <fieldset className="space-y-1.5">
                <legend className="text-sm font-medium text-text">
                  I am joining as
                </legend>
                <div className="grid grid-cols-2 gap-3">
                  {['candidate', 'recruiter'].map((role) => {
                    const active = form.role === role;
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, role }))}
                        className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium capitalize transition-all duration-subtle ${
                          active
                            ? 'border-primary bg-primary/20 text-white'
                            : 'border-glass-border bg-white/5 text-muted hover:text-text'
                        }`}
                      >
                        {role}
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
            label="Email address"
            placeholder="you@example.com"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            error={fieldErrors.email}
            required
          />

          <Input
            id="password"
            name="password"
            type="password"
            label="Password"
            placeholder={
              isRegister ? 'Min 8 chars, letters + numbers' : 'Enter password'
            }
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            value={form.password}
            onChange={handleChange}
            error={fieldErrors.password}
            required
          />

          <Button type="submit" isLoading={isSubmitting} className="w-full">
            {isRegister ? 'Create account' : 'Sign in'}
          </Button>
        </form>

        <p className="text-center text-sm text-muted">
          {isRegister ? 'Already have an account? ' : 'New to TalentLens? '}
          <Link
            to={isRegister ? '/login' : '/register'}
            className="font-medium text-accent hover:underline"
          >
            {isRegister ? 'Sign in' : 'Create one'}
          </Link>
        </p>
      </GlassCard>
    </div>
  );
}
