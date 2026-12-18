import { useSearchParams } from 'react-router-dom';
import { CreditCard, MapPin, UserCog } from 'lucide-react';
import { LocationsPage } from '@/pages/dashboard/LocationsPage';
import { StaffPage } from '@/pages/dashboard/StaffPage';
import { BillingPage } from '@/pages/dashboard/BillingPage';
import { cn } from '@/lib/cn';

type ShopTab = 'locations' | 'staff' | 'billing';

export function ShopSettingsPage({ defaultTab = 'locations' }: { defaultTab?: ShopTab }) {
  const [params, setParams] = useSearchParams();
  const rawTab = params.get('tab') as ShopTab | null;
  const activeTab: ShopTab =
    rawTab === 'staff' || rawTab === 'billing' || rawTab === 'locations' ? rawTab : defaultTab;

  function setTab(next: ShopTab) {
    const nextParams = new URLSearchParams();
    nextParams.set('tab', next);
    setParams(nextParams);
  }

  const tabs: Array<{ id: ShopTab; label: string; icon: typeof MapPin }> = [
    { id: 'locations', label: 'Locations', icon: MapPin },
    { id: 'staff', label: 'Team & Staff', icon: UserCog },
    { id: 'billing', label: 'Plan & Billing', icon: CreditCard },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            Shop Settings
          </h1>
          <p className="mt-1 text-sm text-[#5F5F59]">
            Manage shop locations, team logins, and your subscription plan in one place.
          </p>
        </div>

        <div className="inline-flex flex-wrap gap-1.5 rounded-2xl bg-[#F4F3EE] p-1.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors',
                  active ? 'bg-[#B8F000] text-[#111111] shadow-xs' : 'text-[#5F5F59] hover:text-[#111111]',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'locations' && <LocationsPage embedded />}
      {activeTab === 'staff' && <StaffPage embedded />}
      {activeTab === 'billing' && <BillingPage embedded />}
    </div>
  );
}
