import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Store, UserCheck } from 'lucide-react';
import { SplitAuthLayout } from '@/components/marketing/SplitAuthLayout';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { apiRequest } from '@/lib/api';
import { useAuth, type AuthBusiness, type AuthUser } from '@/context/AuthContext';

export function RegisterPage() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [accountType, setAccountType] = useState<'owner' | 'customer'>('owner');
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
          body: JSON.stringify({ credential, accountType }),
        });
        setSession(data);
        navigate(data.redirectTo || (accountType === 'customer' ? '/customer' : '/onboarding'), {
          replace: true,
        });
      } catch (err) {
        setServerError(err instanceof Error ? err.message : 'Google sign-up failed');
      } finally {
        setLoading(false);
      }
    },
    [accountType, navigate, setSession],
  );

  return (
    <SplitAuthLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold text-[#111111]">Get started free.</h1>
          <p className="mt-1.5 text-sm text-[#5F5F59]">
            Create your account in one click with Google.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setAccountType('owner')}
            className={`rounded-2xl border p-3 text-left transition ${
              accountType === 'owner'
                ? 'border-[#111111] bg-[#B8F000] text-[#111111]'
                : 'border-[#E3E3DD] bg-white text-[#5F5F59]'
            }`}
          >
            <Store className="h-4 w-4 text-[#111111]" />
            <p className="mt-1.5 text-xs font-bold text-[#111111]">Business Owner</p>
          </button>
          <button
            type="button"
            onClick={() => setAccountType('customer')}
            className={`rounded-2xl border p-3 text-left transition ${
              accountType === 'customer'
                ? 'border-[#111111] bg-[#B8F000] text-[#111111]'
                : 'border-[#E3E3DD] bg-white text-[#5F5F59]'
            }`}
          >
            <UserCheck className="h-4 w-4 text-[#111111]" />
            <p className="mt-1.5 text-xs font-bold text-[#111111]">Customer</p>
          </button>
        </div>

        <div className="space-y-4 rounded-2xl border border-[#E3E3DD] bg-white p-6">
          <GoogleSignInButton
            onCredential={(cred) => void handleGoogleCredential(cred)}
            onError={setServerError}
            disabled={loading}
          />
          {loading && (
            <p className="text-center text-xs text-[#5F5F59]">Setting up your account…</p>
          )}
          {serverError && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
              {serverError}
            </div>
          )}
        </div>

        <p className="text-center text-xs text-[#5F5F59]">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-[#111111] underline decoration-[#B8F000] decoration-2 underline-offset-4"
          >
            Sign in with Google
          </Link>
        </p>
      </div>
    </SplitAuthLayout>
  );
}
