import { useSearchParams } from 'react-router-dom';
import { CreditCard, Palette, Printer } from 'lucide-react';
import { CardDesignerPage } from '@/pages/dashboard/CardDesignerPage';
import { CounterKitPage } from '@/pages/dashboard/CounterKitPage';
import { ProgramsPage } from '@/pages/dashboard/ProgramsPage';
import { cn } from '@/lib/cn';

type CardTab = 'design' | 'kit' | 'programs';

export function CardHubPage({ defaultTab = 'design' }: { defaultTab?: CardTab }) {
  const [params, setParams] = useSearchParams();
  const rawTab = params.get('tab') as CardTab | null;
  const activeTab: CardTab =
    rawTab === 'kit' || rawTab === 'programs' || rawTab === 'design' ? rawTab : defaultTab;
  const programId = params.get('programId') ?? undefined;

  function setTab(next: CardTab, nextProgramId?: string) {
    const nextParams = new URLSearchParams();
    nextParams.set('tab', next);
    if (nextProgramId) nextParams.set('programId', nextProgramId);
    setParams(nextParams);
  }

  const tabs: Array<{ id: CardTab; label: string; icon: typeof Palette }> = [
    { id: 'design', label: 'Design & Rules', icon: Palette },
    { id: 'kit', label: 'Counter Kit & QR', icon: Printer },
    { id: 'programs', label: 'All Cards', icon: CreditCard },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-[#E3E3DD] bg-white p-5 sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            Your Loyalty Card
          </h1>
          <p className="mt-1 text-sm text-[#5F5F59]">
            Design your customer card, download printable counter posters, or manage programs.
          </p>
        </div>

        <div className="flex w-full flex-nowrap gap-1.5 overflow-x-auto rounded-2xl bg-[#F4F3EE] p-1.5 sm:w-auto sm:inline-flex">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors sm:px-4',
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

      {activeTab === 'design' && <CardDesignerPage embedded initialProgramId={programId} />}
      {activeTab === 'kit' && <CounterKitPage embedded />}
      {activeTab === 'programs' && (
        <ProgramsPage embedded onEditProgram={(id) => setTab('design', id)} />
      )}
    </div>
  );
}
