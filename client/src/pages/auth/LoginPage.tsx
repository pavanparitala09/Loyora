import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight } from 'lucide-react';
import { loginSchema, type LoginInput } from '@fourthvisit/shared';
import { SplitAuthLayout } from '@/components/marketing/SplitAuthLayout';
import { Input } from '@/components/ui/Input';
import { apiRequest } from '@/lib/api';
import { useAuth, type AuthBusiness, type AuthUser } from '@/context/AuthContext';

export function LoginPage() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginInput) {
    setServerError(null);
    try {
      const data = await apiRequest<{
        accessToken: string;
        user: AuthUser;
        business: AuthBusiness | null;
        businesses: AuthBusiness[];
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setSession(data);
      if (data.business && !data.business.onboardingCompleted) {
        navigate('/onboarding');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Login failed');
    }
  }

  return (
    <SplitAuthLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold text-[#111111]">Welcome back.</h1>
          <p className="mt-1.5 text-sm text-[#5F5F59]">
            Sign in to stamp cards and see who came back.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Email"
            type="email"
            placeholder="you@shop.com"
            {...register('email')}
            error={errors.email?.message}
          />
          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            {...register('password')}
            error={errors.password?.message}
          />

          <div className="flex justify-end">
            <Link to="/forgot" className="text-xs text-[#5F5F59] hover:text-[#111111]">
              Forgot your password?
            </Link>
          </div>

          {serverError && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
              {serverError}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mk-btn mk-btn-primary w-full rounded-full"
          >
            {isSubmitting ? 'Signing in…' : 'Sign in'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="text-center text-xs text-[#5F5F59]">
          New to Fourth Visit?{' '}
          <Link
            to="/signup"
            className="font-semibold text-[#111111] underline decoration-[#B8F000] decoration-2 underline-offset-4"
          >
            Make your card
          </Link>
        </p>
      </div>
    </SplitAuthLayout>
  );
}
