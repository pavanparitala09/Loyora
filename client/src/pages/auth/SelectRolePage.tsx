import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, UserCheck } from 'lucide-react';
import { CATEGORY_PRESET_LIST, type BusinessCategory } from '@fourthvisit/shared';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { apiRequest } from '@/lib/api';
import { useAuth, type AuthBusiness, type AuthUser } from '@/context/AuthContext';

export function SelectRolePage() {
  const navigate = useNavigate();
  const { user, setSession } = useAuth();
  const [accountType, setAccountType] = useState<'owner' | 'customer'>('owner');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState<BusinessCategory>('cafe');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleContinue(e: React.FormEvent) {
    e.preventDefault();
    const cleanPhone = phone.trim();
    if (accountType === 'customer' && !/^\d{10}$/.test(cleanPhone)) {
      setError('Please enter a valid 10-digit mobile number to continue as a customer.');
      return;
    }
    if (accountType === 'owner' && cleanPhone && !/^\d{10}$/.test(cleanPhone)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (accountType === 'owner' && businessName.trim().length < 2) {
      setError('Business / Shop name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await apiRequest<{
        accessToken: string;
        user: AuthUser;
        business: AuthBusiness | null;
        businesses: AuthBusiness[];
        redirectTo: string;
      }>('/auth/complete-role', {
        method: 'POST',
        body: JSON.stringify({
          accountType,
          phone: cleanPhone || undefined,
          businessName: accountType === 'owner' ? businessName.trim() || undefined : undefined,
          category: accountType === 'owner' ? category : undefined,
        }),
      });
      setSession(res);
      navigate(res.redirectTo || (accountType === 'customer' ? '/customer' : '/onboarding'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete setup');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F4F3EE] px-4 py-12">
      <Card className="w-full max-w-lg space-y-6 p-6 sm:p-8">
        <div className="text-center">
          <h1 className="font-display text-2xl font-extrabold text-[#111111] sm:text-3xl">
            Welcome, {user?.name || 'there'}!
          </h1>
          <p className="mt-1.5 text-sm text-[#5F5F59]">
            How will you use Loyora with your Google account ({user?.email})?
          </p>
        </div>

        <form onSubmit={handleContinue} className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setAccountType('owner')}
              className={`rounded-2xl border p-4 text-left transition ${
                accountType === 'owner'
                  ? 'border-[#111111] bg-[#B8F000] text-[#111111]'
                  : 'border-[#E3E3DD] bg-white text-[#5F5F59]'
              }`}
            >
              <Store className="h-5 w-5 text-[#111111]" />
              <p className="mt-2 font-bold text-[#111111]">Business Owner</p>
              <p className="mt-0.5 text-xs">Create loyalty cards, events & scan customers.</p>
            </button>

            <button
              type="button"
              onClick={() => setAccountType('customer')}
              className={`rounded-2xl border p-4 text-left transition ${
                accountType === 'customer'
                  ? 'border-[#111111] bg-[#B8F000] text-[#111111]'
                  : 'border-[#E3E3DD] bg-white text-[#5F5F59]'
              }`}
            >
              <UserCheck className="h-5 w-5 text-[#111111]" />
              <p className="mt-2 font-bold text-[#111111]">Customer</p>
              <p className="mt-0.5 text-xs">View your saved loyalty cards & rewards.</p>
            </button>
          </div>

          <div className="space-y-1">
            <Input
              label={accountType === 'customer' ? 'Mobile Number *' : 'Mobile / WhatsApp Number (optional)'}
              type="tel"
              inputMode="numeric"
              required={accountType === 'customer'}
              minLength={10}
              maxLength={10}
              pattern="[0-9]{10}"
              title="Enter a valid 10-digit mobile number"
              placeholder="9876543210"
              hint="10-digit mobile number"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            />
            <p className="text-[11px] text-[#5F5F59]">
              Google Sign-In doesn’t share your phone number automatically — please enter it here.
            </p>
          </div>

          {accountType === 'owner' && (
            <div className="space-y-3 rounded-2xl border border-[#E3E3DD] bg-[#F4F3EE] p-4">
              <Input
                label="Business / Shop Name *"
                required
                minLength={2}
                maxLength={100}
                placeholder="e.g. Northside Coffee"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
              />
              <Select
                label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value as BusinessCategory)}
                options={CATEGORY_PRESET_LIST.map((p) => ({ value: p.id, label: p.label }))}
              />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <Button type="submit" variant="primary" isLoading={saving} className="w-full">
            Continue
          </Button>
        </form>
      </Card>
    </div>
  );
}
