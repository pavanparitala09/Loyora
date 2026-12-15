import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SplitAuthLayout } from '@/components/marketing/SplitAuthLayout';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { apiRequest } from '@/lib/api';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setStatus('If an account exists for that email, a password reset link has been sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset link');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SplitAuthLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold text-[#111111]">Forgot your password?</h1>
          <p className="mt-1.5 text-sm text-[#5F5F59]">
            Enter your email and we’ll send you a reset link.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email"
            type="email"
            placeholder="you@shop.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {status && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-800">
              {status}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="mk-btn mk-btn-primary w-full rounded-full"
          >
            {loading ? 'Sending…' : 'Email me a link'}
          </button>
        </form>

        <p className="text-center text-xs text-[#5F5F59]">
          Remembered it?{' '}
          <Link
            to="/login"
            className="font-semibold text-[#111111] underline decoration-[#B8F000] decoration-2 underline-offset-4"
          >
            Sign in
          </Link>
        </p>
      </div>
    </SplitAuthLayout>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SplitAuthLayout>
      <div className="space-y-6">
        <h1 className="text-3xl font-extrabold text-[#111111]">Choose a new password</h1>
        {done ? (
          <div className="space-y-4">
            <p className="text-sm text-emerald-700">Password updated successfully.</p>
            <Link to="/login" className="mk-btn mk-btn-primary w-full rounded-full">
              Sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="New Password"
              type="password"
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {error && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
                {error}
              </div>
            )}
            <Button type="submit" className="w-full" isLoading={loading}>
              Update Password
            </Button>
          </form>
        )}
      </div>
    </SplitAuthLayout>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [state, setState] = useState<'verifying' | 'ok' | 'error'>('verifying');

  useEffect(() => {
    if (!token) {
      setState('error');
      return;
    }
    apiRequest('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    })
      .then(() => setState('ok'))
      .catch(() => setState('error'));
  }, [token]);

  return (
    <div className="mx-auto max-w-md px-4 py-28 text-center">
      <Card className="p-8">
        <h1 className="mk-display text-3xl font-black text-[#111111]">EMAIL VERIFICATION</h1>
        {state === 'verifying' && <p className="mt-3 text-sm text-[#5F5F59]">Verifying token…</p>}
        {state === 'ok' && (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-emerald-700">Your email has been verified!</p>
            <Link to="/dashboard">
              <Button className="w-full">Go to Dashboard</Button>
            </Link>
          </div>
        )}
        {state === 'error' && (
          <p className="mt-3 text-sm text-rose-600">Verification token is invalid or expired.</p>
        )}
      </Card>
    </div>
  );
}
