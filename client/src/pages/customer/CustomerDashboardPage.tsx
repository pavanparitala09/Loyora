import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, LogOut, Phone } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { CloverLogo } from '@/components/marketing/CloverLogo';
import { apiRequest } from '@/lib/api';
import { useAuth, type AuthBusiness, type AuthUser } from '@/context/AuthContext';

interface CustomerCardSummary {
  _id: string;
  publicToken: string;
  serialNumber: string;
  cardType: string;
  currentStamps: number;
  pointsBalance: number;
  businessId?: { name: string; slug: string; category: string };
  programId?: { name: string; stampConfig?: { totalStamps?: number; rewardName?: string } };
}

export function CustomerDashboardPage() {
  const { user, setSession, logout } = useAuth();
  const queryClient = useQueryClient();
  const [phoneInput, setPhoneInput] = useState(user?.phone ?? '');
  const [savingPhone, setSavingPhone] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const { data: cards = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ['my-loyalty-cards', user?.id ?? 'anonymous'],
    queryFn: () => apiRequest<CustomerCardSummary[]>('/auth/my-loyalty-cards'),
    enabled: Boolean(user?.id),
  });

  async function savePhone(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = phoneInput.trim();
    if (!/^\d{10}$/.test(cleaned)) {
      setPhoneError('Enter a valid 10-digit mobile number.');
      return;
    }
    setSavingPhone(true);
    setPhoneError(null);
    try {
      const res = await apiRequest<{
        user: AuthUser;
        business: AuthBusiness | null;
        businesses: AuthBusiness[];
      }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ phone: cleaned }),
      });
      setSession(res);
      await queryClient.invalidateQueries({ queryKey: ['my-loyalty-cards'] });
    } catch (err) {
      setPhoneError(err instanceof Error ? err.message : 'Unable to save mobile number');
    } finally {
      setSavingPhone(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F3EE] text-[#111111]">
      <header className="border-b border-[#E3E3DD] bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <CloverLogo leafColor="#111111" accentColor="#B8F000" className="h-6 w-6" />
            <span className="font-display text-lg font-extrabold">My Loyalty Cards</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs font-medium text-[#5F5F59] sm:inline">
              {user?.email}
            </span>
            <Button variant="outline" size="sm" onClick={() => void logout()}>
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
            Welcome back, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-[#5F5F59]">
            All digital loyalty cards linked to {user?.phone ? `${user.phone} & ` : ''}
            {user?.email}.
          </p>
        </div>

        {!user?.phone && (
          <Card className="border-[#111111]/20 bg-[#B8F000]/15 p-5">
            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[#111111]" />
              <div className="flex-1">
                <h2 className="font-display text-base font-bold text-[#111111]">
                  Add your mobile number
                </h2>
                <p className="mt-0.5 text-xs text-[#5F5F59]">
                  Google Sign-In doesn’t share your phone number automatically. Save it here to keep
                  your contact details up to date (cards linked to your phone appear only after your
                  number is verified).
                </p>
                <form onSubmit={savePhone} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <Input
                      label="Mobile Number *"
                      type="tel"
                      inputMode="numeric"
                      required
                      minLength={10}
                      maxLength={10}
                      pattern="[0-9]{10}"
                      title="Enter a valid 10-digit mobile number"
                      placeholder="9876543210"
                      hint="10-digit mobile number"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    />
                  </div>
                  <Button type="submit" variant="primary" isLoading={savingPhone}>
                    Save Number
                  </Button>
                </form>
                {phoneError && <p className="mt-2 text-xs text-rose-700">{phoneError}</p>}
              </div>
            </div>
          </Card>
        )}

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-40 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        ) : isError ? (
          <Card className="space-y-3 border-rose-200 bg-rose-50 p-6 text-center">
            <p className="text-sm font-semibold text-rose-800">
              {error instanceof Error ? error.message : 'Unable to load your loyalty cards.'}
            </p>
            <div>
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                Retry
              </Button>
            </div>
          </Card>
        ) : cards.length === 0 ? (
          <Card className="p-8 text-center">
            <CreditCard className="mx-auto h-10 w-10 text-[#5F5F59]" />
            <h2 className="mt-3 font-display text-lg font-bold">No loyalty cards yet</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-[#5F5F59]">
              Scan any participating shop’s counter QR code to add your first digital loyalty card.
            </p>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => {
              const target = card.programId?.stampConfig?.totalStamps ?? 8;
              return (
                <Link key={card._id} to={`/card/${card.publicToken}`}>
                  <Card className="flex h-full flex-col justify-between p-5 transition hover:border-[#111111]">
                    <div>
                      <Badge variant="primary">
                        {card.cardType.replace(/_/g, ' ').toUpperCase()}
                      </Badge>
                      <h2 className="mt-2 font-display text-lg font-bold text-[#111111]">
                        {card.businessId?.name || 'Local Shop'}
                      </h2>
                      <p className="text-xs text-[#5F5F59]">
                        {card.programId?.name || 'Loyalty Card'}
                      </p>
                    </div>
                    <div className="mt-4 flex items-end justify-between border-t border-[#E3E3DD] pt-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase text-[#5F5F59]">Progress</p>
                        <p className="font-display text-2xl font-extrabold">
                          {card.cardType === 'points'
                            ? `${card.pointsBalance} pts`
                            : `${card.currentStamps} / ${target}`}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#B8F000] px-3 py-1 text-xs font-bold text-[#111111]">
                        Open Card →
                      </span>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
