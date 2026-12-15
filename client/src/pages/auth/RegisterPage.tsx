import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CATEGORY_PRESET_LIST,
  registerSchema,
  type RegisterInput,
} from '@fourthvisit/shared';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { apiRequest } from '@/lib/api';
import { useAuth, type AuthBusiness, type AuthUser } from '@/context/AuthContext';

export function RegisterPage() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { category: 'cafe' },
  });

  async function onSubmit(values: RegisterInput) {
    setServerError(null);
    try {
      const data = await apiRequest<{
        accessToken: string;
        user: AuthUser;
        business: AuthBusiness;
        businesses: AuthBusiness[];
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setSession(data);
      navigate('/onboarding');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Registration failed');
    }
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col justify-center px-4 py-14">
      <Card className="p-8">
        <div className="mb-6 text-center">
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">
            Launch your loyalty program
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Includes 100 free stamps with all 8 loyalty card types unlocked
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Your Name"
              placeholder="Maya Patel"
              {...register('name')}
              error={errors.name?.message}
            />
            <Input
              label="Shop Name"
              placeholder="Nocturne Roasters"
              {...register('businessName')}
              error={errors.businessName?.message}
            />
          </div>

          <Select
            label="Business Category"
            options={CATEGORY_PRESET_LIST.map((p) => ({ value: p.id, label: p.label }))}
            {...register('category')}
            error={errors.category?.message}
          />

          <Input
            label="Work Email"
            type="email"
            placeholder="maya@nocturneroasters.com"
            {...register('email')}
            error={errors.email?.message}
          />

          <Input
            label="Password"
            type="password"
            placeholder="Minimum 8 characters"
            {...register('password')}
            error={errors.password?.message}
          />

          {serverError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              {serverError}
            </div>
          )}

          <Button type="submit" variant="primary" className="w-full" isLoading={isSubmitting}>
            Create Free Account
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#94A3B8]">
          Already registered?{' '}
          <Link to="/login" className="font-medium text-[#06B6D4] hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
