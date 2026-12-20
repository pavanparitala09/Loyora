import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { SplitAuthLayout } from '@/components/marketing/SplitAuthLayout';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { apiRequest } from '@/lib/api';
import { useAuth, type AuthBusiness, type AuthUser } from '@/context/AuthContext';

export function LoginPage() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGoogleCredential = useCallback(
    async (credential: string) => {
      setServerError(null);
      setLoading(true);
      try {
        const data = await apiRequest<{
          accessToken: string;
          user: AuthUser;
          business: AuthBusiness | null;
          businesses: AuthBusiness[];
          redirectTo: string;
        }>('/auth/google', {
          method: 'POST',
          body: JSON.stringify({ credential }),
        });
        setSession(data);
        navigate(data.redirectTo || '/dashboard', { replace: true });
      } catch (err) {
        setServerError(err instanceof Error ? err.message : 'Google sign-in failed');
      } finally {
        setLoading(false);
      }
    },
    [navigate, setSession],
  );

  return (
    <SplitAuthLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold text-[#111111]">Welcome back.</h1>
          <p className="mt-1.5 text-sm text-[#5F5F59]">
            Sign in with your Google account to access your business dashboard, customer loyalty
            cards, or admin portal.
          </p>
        </div>

        <div className="space-y-4 rounded-2xl border border-[#E3E3DD] bg-white p-6">
          <GoogleSignInButton
            onCredential={(cred) => void handleGoogleCredential(cred)}
            onError={setServerError}
            disabled={loading}
          />

          {loading && (
            <p className="text-center text-xs font-medium text-[#5F5F59]">
              Verifying Google account securely…
            </p>
          )}

          {serverError && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
              {serverError}
            </div>
          )}

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#5F5F59]">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Protected with Google OAuth 2.0 verification
          </p>
        </div>

        <p className="text-center text-xs text-[#5F5F59]">
          New to Loyora?{' '}
          <Link
            to="/signup"
            className="font-semibold text-[#111111] underline decoration-[#B8F000] decoration-2 underline-offset-4"
          >
            Make your loyalty card
          </Link>
        </p>
      </div>
    </SplitAuthLayout>
  );
}
