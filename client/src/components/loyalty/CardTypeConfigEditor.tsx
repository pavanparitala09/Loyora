import {
  SPIN_SLICE_COLORS,
  resizeSpinPrizes,
  type CardType,
  type CouponConfig,
  type LevelsConfig,
  type MembershipConfig,
  type PointsConfig,
  type PrepaidConfig,
  type SpinToWinConfig,
  type StampConfig,
  type VisitPackConfig,
} from '@fourthvisit/shared';
import { Plus, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { SpinWheel } from './SpinWheel';

export interface AllCardConfigs {
  stampConfig: StampConfig;
  spinToWinConfig: SpinToWinConfig;
  pointsConfig: PointsConfig;
  levelsConfig: LevelsConfig;
  prepaidConfig: PrepaidConfig;
  membershipConfig: MembershipConfig;
  visitPackConfig: VisitPackConfig;
  couponConfig: CouponConfig;
}

export function CardTypeConfigEditor({
  cardType,
  configs,
  onChange,
  compact = false,
}: {
  cardType: CardType;
  configs: AllCardConfigs;
  onChange: (next: Partial<AllCardConfigs>) => void;
  compact?: boolean;
}) {
  if (cardType === 'stamp') {
    const cfg = configs.stampConfig;
    const sliderMin = compact ? 4 : 2;
    const sliderMax = compact ? 15 : 20;
    const displayVal = Math.max(sliderMin, Math.min(sliderMax, cfg.totalStamps));
    const ticks = compact
      ? Array.from({ length: 12 }, (_, idx) => idx + 4)
      : [2, 4, 6, 8, 10, 12, 15, 18, 20];

    return (
      <div className="space-y-4">
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#5F5F59]">
              Stamps to fill card ({sliderMin}–{sliderMax})
            </label>
            <span className="font-display text-2xl font-black text-[#111111] tabular-nums">
              {cfg.totalStamps}{' '}
              <span className="text-xs font-medium text-[#5F5F59]">stamps</span>
            </span>
          </div>
          <input
            type="range"
            min={sliderMin}
            max={sliderMax}
            step={1}
            aria-label="Stamps to fill card"
            value={displayVal}
            onChange={(e) =>
              onChange({ stampConfig: { ...cfg, totalStamps: Number(e.target.value) } })
            }
            className="fv-stamp-slider w-full"
            style={{
              background: `linear-gradient(to right, #111111 ${((displayVal - sliderMin) / (sliderMax - sliderMin)) * 100}%, #E3E3DD ${((displayVal - sliderMin) / (sliderMax - sliderMin)) * 100}%)`,
            }}
          />
          <div className="flex items-center justify-between px-0.5 text-[11px]">
            {ticks.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => onChange({ stampConfig: { ...cfg, totalStamps: num } })}
                className={
                  cfg.totalStamps === num
                    ? 'font-extrabold text-[#111111]'
                    : 'text-[#5F5F59] hover:text-[#111111]'
                }
              >
                {num}
              </button>
            ))}
          </div>
        </div>

        <Input
          label="Reward when full"
          required
          minLength={2}
          maxLength={120}
          placeholder="e.g. Free Signature Coffee"
          value={cfg.rewardName}
          onChange={(e) => onChange({ stampConfig: { ...cfg, rewardName: e.target.value } })}
        />

        {!compact && (
          <>
            <label className="flex items-center gap-2 text-xs text-[#5F5F59]">
              <input
                type="checkbox"
                checked={cfg.halfwayRewardEnabled}
                onChange={(e) =>
                  onChange({
                    stampConfig: { ...cfg, halfwayRewardEnabled: e.target.checked },
                  })
                }
                className="accent-[#111111]"
              />
              Enable halfway bonus reward
            </label>
            {cfg.halfwayRewardEnabled && (
              <Input
                label="Halfway gift name"
                placeholder="e.g. Free Cookie at Halfway"
                value={cfg.halfwayRewardName ?? ''}
                onChange={(e) =>
                  onChange({
                    stampConfig: { ...cfg, halfwayRewardName: e.target.value },
                  })
                }
              />
            )}
          </>
        )}
      </div>
    );
  }

  if (cardType === 'spin_to_win') {
    const cfg = configs.spinToWinConfig;
    const totalWeight = cfg.prizes.reduce((sum, p) => sum + Math.max(1, p.probabilityWeight), 0);

    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1 space-y-3">
            <Input
              label="Stamps required to spin the wheel"
              type="number"
              min={1}
              max={20}
              value={cfg.visitsRequiredPerSpin}
              onChange={(e) =>
                onChange({
                  spinToWinConfig: {
                    ...cfg,
                    visitsRequiredPerSpin: Math.max(1, Math.min(20, Number(e.target.value) || 1)),
                  },
                })
              }
            />

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#5F5F59]">
                  Number of options on wheel
                </label>
                <span className="text-sm font-extrabold text-[#111111] tabular-nums">
                  {cfg.prizes.length} slices
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[2, 4, 5, 6, 8, 10, 12].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() =>
                      onChange({
                        spinToWinConfig: {
                          ...cfg,
                          prizes: resizeSpinPrizes(cfg.prizes, count),
                        },
                      })
                    }
                    className={`h-8 min-w-[2.25rem] rounded-lg border px-2 text-xs font-bold transition ${
                      cfg.prizes.length === count
                        ? 'border-[#111111] bg-[#B8F000] text-[#111111]'
                        : 'border-[#E3E3DD] bg-white text-[#5F5F59] hover:border-[#111111]/40'
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-center">
            <SpinWheel prizes={cfg.prizes} size="sm" />
            <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[#5F5F59]">
              Wheel preview
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5F5F59]">
              Wheel Prizes & Odds
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={cfg.prizes.length >= 12}
              onClick={() =>
                onChange({
                  spinToWinConfig: {
                    ...cfg,
                    prizes: resizeSpinPrizes(cfg.prizes, cfg.prizes.length + 1),
                  },
                })
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Add Option
            </Button>
          </div>

          <div className="max-h-[320px] space-y-2 overflow-y-auto pr-1">
            {cfg.prizes.map((prize, idx) => {
              const chancePct = Math.round((Math.max(1, prize.probabilityWeight) / totalWeight) * 100);
              return (
                <div
                  key={prize.id}
                  className="grid grid-cols-12 items-center gap-2 rounded-xl border border-[#E3E3DD] bg-white p-2.5"
                >
                  <div className="col-span-2 flex items-center gap-1.5 sm:col-span-1">
                    <input
                      type="color"
                      aria-label={`Color for option ${idx + 1}`}
                      value={prize.color || SPIN_SLICE_COLORS[idx % SPIN_SLICE_COLORS.length]}
                      onChange={(e) => {
                        const next = cfg.prizes.map((item, i) =>
                          i === idx ? { ...item, color: e.target.value } : item,
                        );
                        onChange({ spinToWinConfig: { ...cfg, prizes: next } });
                      }}
                      className="h-8 w-8 shrink-0 cursor-pointer rounded-md border border-[#E3E3DD] bg-transparent p-0.5"
                    />
                  </div>
                  <div className="col-span-10 sm:col-span-5">
                    <input
                      type="text"
                      required
                      maxLength={80}
                      placeholder={`Prize ${idx + 1}`}
                      aria-label={`Label for option ${idx + 1}`}
                      value={prize.label}
                      onChange={(e) => {
                        const next = cfg.prizes.map((item, i) =>
                          i === idx ? { ...item, label: e.target.value } : item,
                        );
                        onChange({ spinToWinConfig: { ...cfg, prizes: next } });
                      }}
                      className="h-9 w-full rounded-lg border border-[#E3E3DD] bg-[#F4F3EE] px-2.5 text-xs font-medium text-[#111111] focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-2">
                    <div className="relative">
                      <input
                        type="number"
                        min={1}
                        max={1000}
                        title="Probability weight (higher = lands more often)"
                        aria-label={`Weight for option ${idx + 1}`}
                        value={prize.probabilityWeight}
                        onChange={(e) => {
                          const w = Math.max(1, Math.min(1000, Math.round(Number(e.target.value) || 1)));
                          const next = cfg.prizes.map((item, i) =>
                            i === idx ? { ...item, probabilityWeight: w } : item,
                          );
                          onChange({ spinToWinConfig: { ...cfg, prizes: next } });
                        }}
                        className="h-9 w-full rounded-lg border border-[#E3E3DD] bg-[#F4F3EE] px-2 pr-8 text-xs font-semibold tabular-nums text-[#111111] focus:border-[#111111] focus:outline-none"
                      />
                      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#5F5F59]">
                        {chancePct}%
                      </span>
                    </div>
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <input
                      type="number"
                      min={0}
                      placeholder="Stock (∞)"
                      title="Leave blank for unlimited stock"
                      aria-label={`Stock limit for option ${idx + 1}`}
                      value={prize.inventory === null ? '' : prize.inventory}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        const inv = raw === '' ? null : Math.max(0, Math.round(Number(raw) || 0));
                        const next = cfg.prizes.map((item, i) =>
                          i === idx ? { ...item, inventory: inv } : item,
                        );
                        onChange({ spinToWinConfig: { ...cfg, prizes: next } });
                      }}
                      className="h-9 w-full rounded-lg border border-[#E3E3DD] bg-[#F4F3EE] px-2.5 text-xs text-[#111111] placeholder:text-[#8E8E86] focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <div className="col-span-2 flex justify-end sm:col-span-1">
                    <button
                      type="button"
                      disabled={cfg.prizes.length <= 2}
                      aria-label={`Remove option ${idx + 1}`}
                      onClick={() => {
                        if (cfg.prizes.length <= 2) return;
                        onChange({
                          spinToWinConfig: {
                            ...cfg,
                            prizes: cfg.prizes.filter((_, i) => i !== idx),
                          },
                        });
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5F5F59] hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-[#5F5F59]">
            Percentages are calculated automatically from each option&apos;s weight. Leave stock blank
            for unlimited wins.
          </p>
        </div>
      </div>
    );
  }

  if (cardType === 'points') {
    const cfg = configs.pointsConfig;
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            label="Points per visit"
            type="number"
            min={0}
            value={cfg.pointsPerVisit}
            onChange={(e) =>
              onChange({
                pointsConfig: { ...cfg, pointsPerVisit: Math.max(0, Math.round(Number(e.target.value) || 0)) },
              })
            }
          />
          <Input
            label="Points per ₹1 spent"
            type="number"
            min={0}
            step="0.5"
            value={cfg.pointsPerDollar}
            onChange={(e) =>
              onChange({
                pointsConfig: { ...cfg, pointsPerDollar: Math.max(0, Number(e.target.value) || 0) },
              })
            }
          />
          <Input
            label="Expiry days (optional)"
            type="number"
            min={0}
            placeholder="Never"
            value={cfg.expirationDays ?? ''}
            onChange={(e) => {
              const raw = e.target.value.trim();
              onChange({
                pointsConfig: {
                  ...cfg,
                  expirationDays: raw === '' ? null : Math.max(0, Math.round(Number(raw) || 0)),
                },
              });
            }}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5F5F59]">
              Reward Thresholds
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const maxPts = cfg.thresholds.reduce((m, t) => Math.max(m, t.pointsRequired), 0);
                onChange({
                  pointsConfig: {
                    ...cfg,
                    thresholds: [
                      ...cfg.thresholds,
                      {
                        id: `t_${Date.now().toString(36)}`,
                        pointsRequired: maxPts + 100,
                        rewardName: 'Special Reward',
                      },
                    ],
                  },
                });
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Reward
            </Button>
          </div>
          <div className="space-y-2">
            {cfg.thresholds.map((t, idx) => (
              <div
                key={t.id}
                className="grid grid-cols-12 items-center gap-2 rounded-xl border border-[#E3E3DD] bg-white p-2.5"
              >
                <div className="col-span-4">
                  <input
                    type="number"
                    min={1}
                    aria-label={`Points required for reward ${idx + 1}`}
                    value={t.pointsRequired}
                    onChange={(e) => {
                      const next = cfg.thresholds.map((item, i) =>
                        i === idx
                          ? { ...item, pointsRequired: Math.max(1, Math.round(Number(e.target.value) || 1)) }
                          : item,
                      );
                      onChange({ pointsConfig: { ...cfg, thresholds: next } });
                    }}
                    className="h-9 w-full rounded-lg border border-[#E3E3DD] bg-[#F4F3EE] px-2.5 text-xs font-bold tabular-nums"
                  />
                </div>
                <div className="col-span-7">
                  <input
                    type="text"
                    required
                    placeholder="Reward name (e.g. ₹100 Off)"
                    aria-label={`Reward name ${idx + 1}`}
                    value={t.rewardName}
                    onChange={(e) => {
                      const next = cfg.thresholds.map((item, i) =>
                        i === idx ? { ...item, rewardName: e.target.value } : item,
                      );
                      onChange({ pointsConfig: { ...cfg, thresholds: next } });
                    }}
                    className="h-9 w-full rounded-lg border border-[#E3E3DD] bg-[#F4F3EE] px-2.5 text-xs font-medium"
                  />
                </div>
                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    disabled={cfg.thresholds.length <= 1}
                    onClick={() =>
                      onChange({
                        pointsConfig: {
                          ...cfg,
                          thresholds: cfg.thresholds.filter((_, i) => i !== idx),
                        },
                      })
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5F5F59] hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (cardType === 'levels') {
    const cfg = configs.levelsConfig;
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#5F5F59]">
            VIP Tiers ({cfg.tiers.length})
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={cfg.tiers.length >= 8}
            onClick={() => {
              const maxVisits = cfg.tiers.reduce((m, t) => Math.max(m, t.minVisits), 0);
              onChange({
                levelsConfig: {
                  ...cfg,
                  tiers: [
                    ...cfg.tiers,
                    {
                      id: `tier_${Date.now().toString(36)}`,
                      name: `Tier ${cfg.tiers.length + 1}`,
                      minVisits: maxVisits + 10,
                      benefit: 'Exclusive member perk',
                      color: SPIN_SLICE_COLORS[cfg.tiers.length % SPIN_SLICE_COLORS.length],
                    },
                  ],
                },
              });
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Tier
          </Button>
        </div>

        <div className="space-y-2">
          {cfg.tiers.map((tier, idx) => (
            <div
              key={tier.id}
              className="grid grid-cols-12 items-center gap-2 rounded-xl border border-[#E3E3DD] bg-white p-2.5"
            >
              <div className="col-span-2 sm:col-span-1">
                <input
                  type="color"
                  value={tier.color}
                  onChange={(e) => {
                    const next = cfg.tiers.map((t, i) =>
                      i === idx ? { ...t, color: e.target.value } : t,
                    );
                    onChange({ levelsConfig: { ...cfg, tiers: next } });
                  }}
                  className="h-8 w-8 cursor-pointer rounded-md border border-[#E3E3DD] p-0.5"
                />
              </div>
              <div className="col-span-6 sm:col-span-3">
                <input
                  type="text"
                  required
                  placeholder="Tier name"
                  value={tier.name}
                  onChange={(e) => {
                    const next = cfg.tiers.map((t, i) =>
                      i === idx ? { ...t, name: e.target.value } : t,
                    );
                    onChange({ levelsConfig: { ...cfg, tiers: next } });
                  }}
                  className="h-9 w-full rounded-lg border border-[#E3E3DD] bg-[#F4F3EE] px-2.5 text-xs font-semibold"
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <input
                  type="number"
                  min={0}
                  title="Minimum visits"
                  placeholder="Visits"
                  value={tier.minVisits}
                  onChange={(e) => {
                    const next = cfg.tiers.map((t, i) =>
                      i === idx ? { ...t, minVisits: Math.max(0, Math.round(Number(e.target.value) || 0)) } : t,
                    );
                    onChange({ levelsConfig: { ...cfg, tiers: next } });
                  }}
                  className="h-9 w-full rounded-lg border border-[#E3E3DD] bg-[#F4F3EE] px-2 text-xs font-bold tabular-nums"
                />
              </div>
              <div className="col-span-10 sm:col-span-5">
                <input
                  type="text"
                  required
                  placeholder="Perk (e.g. 15% off every Tuesday)"
                  value={tier.benefit}
                  onChange={(e) => {
                    const next = cfg.tiers.map((t, i) =>
                      i === idx ? { ...t, benefit: e.target.value } : t,
                    );
                    onChange({ levelsConfig: { ...cfg, tiers: next } });
                  }}
                  className="h-9 w-full rounded-lg border border-[#E3E3DD] bg-[#F4F3EE] px-2.5 text-xs"
                />
              </div>
              <div className="col-span-2 flex justify-end sm:col-span-1">
                <button
                  type="button"
                  disabled={cfg.tiers.length <= 2}
                  onClick={() =>
                    onChange({
                      levelsConfig: { ...cfg, tiers: cfg.tiers.filter((_, i) => i !== idx) },
                    })
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5F5F59] hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <label className="flex items-center gap-2 text-xs text-[#5F5F59]">
          <input
            type="checkbox"
            checked={cfg.allowDowngrade}
            onChange={(e) =>
              onChange({ levelsConfig: { ...cfg, allowDowngrade: e.target.checked } })
            }
            className="accent-[#111111]"
          />
          Allow automatic tier downgrade if criteria drop
        </label>
      </div>
    );
  }

  if (cardType === 'prepaid') {
    const cfg = configs.prepaidConfig;
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Top-up bonus (%)"
            type="number"
            min={0}
            max={100}
            value={cfg.topUpBonusPercent}
            onChange={(e) =>
              onChange({
                prepaidConfig: {
                  ...cfg,
                  topUpBonusPercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                },
              })
            }
          />
          <Input
            label="Minimum top-up (₹)"
            type="number"
            min={1}
            value={Math.round(cfg.minTopUpCents / 100)}
            onChange={(e) =>
              onChange({
                prepaidConfig: {
                  ...cfg,
                  minTopUpCents: Math.max(100, Math.round((Number(e.target.value) || 1) * 100)),
                },
              })
            }
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-[#5F5F59]">
          <input
            type="checkbox"
            checked={cfg.allowNegativeBalance}
            onChange={(e) =>
              onChange({
                prepaidConfig: { ...cfg, allowNegativeBalance: e.target.checked },
              })
            }
            className="accent-[#111111]"
          />
          Allow balance to go negative during checkout
        </label>
      </div>
    );
  }

  if (cardType === 'membership') {
    const cfg = configs.membershipConfig;
    return (
      <div className="space-y-4">
        <Input
          label="Membership plan label"
          required
          minLength={2}
          maxLength={80}
          placeholder="e.g. Studio Club"
          value={cfg.planLabel}
          onChange={(e) => onChange({ membershipConfig: { ...cfg, planLabel: e.target.value } })}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Renewal cadence"
            value={cfg.cadence}
            onChange={(e) =>
              onChange({
                membershipConfig: { ...cfg, cadence: e.target.value as 'weekly' | 'monthly' },
              })
            }
            options={[
              { value: 'weekly', label: 'Weekly' },
              { value: 'monthly', label: 'Monthly' },
            ]}
          />
          <Input
            label="Visits per period"
            type="number"
            min={1}
            max={100}
            value={cfg.allowanceVisits}
            onChange={(e) =>
              onChange({
                membershipConfig: {
                  ...cfg,
                  allowanceVisits: Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 1))),
                },
              })
            }
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-[#5F5F59]">
          <input
            type="checkbox"
            checked={cfg.rolloverEnabled}
            onChange={(e) =>
              onChange({ membershipConfig: { ...cfg, rolloverEnabled: e.target.checked } })
            }
            className="accent-[#111111]"
          />
          Allow unused visits to roll over
        </label>
        {cfg.rolloverEnabled && (
          <Input
            label="Max rollover visits"
            type="number"
            min={0}
            max={50}
            value={cfg.maxRolloverVisits}
            onChange={(e) =>
              onChange({
                membershipConfig: {
                  ...cfg,
                  maxRolloverVisits: Math.max(0, Math.min(50, Math.round(Number(e.target.value) || 0))),
                },
              })
            }
          />
        )}
      </div>
    );
  }

  if (cardType === 'visit_pack') {
    const cfg = configs.visitPackConfig;
    return (
      <div className="space-y-4">
        <Input
          label="Pack name"
          required
          minLength={2}
          maxLength={80}
          placeholder="e.g. 10-Visit Yoga Bundle"
          value={cfg.packName}
          onChange={(e) => onChange({ visitPackConfig: { ...cfg, packName: e.target.value } })}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Visits in pack"
            type="number"
            min={2}
            max={100}
            value={cfg.packSize}
            onChange={(e) =>
              onChange({
                visitPackConfig: {
                  ...cfg,
                  packSize: Math.max(2, Math.min(100, Math.round(Number(e.target.value) || 2))),
                },
              })
            }
          />
          <Input
            label="Pack price (₹)"
            type="number"
            min={0}
            value={Math.round(cfg.packPriceCents / 100)}
            onChange={(e) =>
              onChange({
                visitPackConfig: {
                  ...cfg,
                  packPriceCents: Math.max(0, Math.round((Number(e.target.value) || 0) * 100)),
                },
              })
            }
          />
          <Input
            label="Validity (days)"
            type="number"
            min={1}
            max={1095}
            value={cfg.validityDays}
            onChange={(e) =>
              onChange({
                visitPackConfig: {
                  ...cfg,
                  validityDays: Math.max(1, Math.min(1095, Math.round(Number(e.target.value) || 30))),
                },
              })
            }
          />
        </div>
      </div>
    );
  }

  // Coupon
  const cfg = configs.couponConfig;
  return (
    <div className="space-y-4">
      <Input
        label="Coupon offer title"
        required
        minLength={2}
        maxLength={120}
        placeholder="e.g. 20% Off Next Visit"
        value={cfg.couponTitle}
        onChange={(e) => onChange({ couponConfig: { ...cfg, couponTitle: e.target.value } })}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Select
          label="Discount type"
          value={cfg.discountType}
          onChange={(e) =>
            onChange({
              couponConfig: {
                ...cfg,
                discountType: e.target.value as 'percentage' | 'fixed_cents' | 'free_item',
              },
            })
          }
          options={[
            { value: 'percentage', label: 'Percentage (%)' },
            { value: 'fixed_cents', label: 'Fixed Amount (₹)' },
            { value: 'free_item', label: 'Free Item' },
          ]}
        />
        {cfg.discountType !== 'free_item' && (
          <Input
            label={cfg.discountType === 'percentage' ? 'Discount (%)' : 'Discount (₹)'}
            type="number"
            min={1}
            max={cfg.discountType === 'percentage' ? 100 : 100000}
            value={
              cfg.discountType === 'fixed_cents'
                ? Math.round(cfg.discountValue / 100)
                : cfg.discountValue
            }
            onChange={(e) => {
              const raw = Math.max(0, Number(e.target.value) || 0);
              onChange({
                couponConfig: {
                  ...cfg,
                  discountValue: cfg.discountType === 'fixed_cents' ? Math.round(raw * 100) : raw,
                },
              });
            }}
          />
        )}
        <Input
          label="Valid for (days)"
          type="number"
          min={1}
          max={365}
          value={cfg.validityDays}
          onChange={(e) =>
            onChange({
              couponConfig: {
                ...cfg,
                validityDays: Math.max(1, Math.min(365, Math.round(Number(e.target.value) || 1))),
              },
            })
          }
        />
      </div>
      <label className="flex items-center gap-2 text-xs text-[#5F5F59]">
        <input
          type="checkbox"
          checked={cfg.singleUse}
          onChange={(e) => onChange({ couponConfig: { ...cfg, singleUse: e.target.checked } })}
          className="accent-[#111111]"
        />
        Single-use coupon (locks automatically after scan)
      </label>
    </div>
  );
}
