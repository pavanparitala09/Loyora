import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { CATEGORY_PRESET_LIST } from '@fourthvisit/shared';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface OnboardingForm {
  name: string;
  category: string;
  address: string;
  contactPhone: string;
  websiteUrl: string;
  timezone: string;
  averageTicketDollars: number;
  googleReviewUrl: string;
  googleReviewThresholdVisits: number;
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const { business, refreshSession } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<OnboardingForm>({
    defaultValues: {
      name: business?.name ?? '',
      category: business?.category ?? 'cafe',
      address: '',
      contactPhone: '',
      websiteUrl: '',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York',
      averageTicketDollars: 12,
      googleReviewUrl: '',
      googleReviewThresholdVisits: 3,
    },
  });

  async function onSubmit(values: OnboardingForm) {
    setError(null);
    try {
      await apiRequest('/businesses/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          name: values.name,
          category: values.category,
          address: values.address,
          contactPhone: values.contactPhone,
          websiteUrl: values.websiteUrl,
          timezone: values.timezone,
          averageTicketCents: Math.round((Number(values.averageTicketDollars) || 12) * 100),
          googleReviewUrl: values.googleReviewUrl,
          googleReviewThresholdVisits: Number(values.googleReviewThresholdVisits) || 3,
        }),
      });
      await refreshSession();
      navigate('/dashboard/designer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Onboarding failed');
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <Card className="p-8">
        <Badge variant="primary">Business Onboarding</Badge>
        <h1 className="mt-3 font-display text-3xl font-bold">Complete your shop profile</h1>
        <p className="mt-1 text-sm text-[#5F5F59]">
          Set your primary location, timezone for quiet hours, and optional Google Review prompt.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Shop Name *" required {...register('name')} />
            <Select
              label="Category *"
              options={CATEGORY_PRESET_LIST.map((p) => ({ value: p.id, label: p.label }))}
              {...register('category')}
            />
          </div>

          <Input
            label="Primary Shop Address *"
            required
            placeholder="248 Mercer St, New York, NY"
            {...register('address')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Contact Phone" placeholder="+1 555-0192" {...register('contactPhone')} />
            <Input label="Website URL" placeholder="https://yourshop.com" {...register('websiteUrl')} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Timezone" {...register('timezone')} />
            <Input
              label="Avg. Order Value ($)"
              type="number"
              min={1}
              step="0.5"
              {...register('averageTicketDollars', { valueAsNumber: true })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Google Review Link (Optional)"
              placeholder="https://g.page/r/..."
              {...register('googleReviewUrl')}
            />
            <Input
              label="Ask for Review After Visits"
              type="number"
              min={1}
              max={20}
              {...register('googleReviewThresholdVisits', { valueAsNumber: true })}
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button type="submit" variant="primary" size="lg" isLoading={isSubmitting}>
              Save & Design Loyalty Card
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
