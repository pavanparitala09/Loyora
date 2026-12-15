import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Coffee, Gift, Wifi, Battery } from 'lucide-react';
import { CloverLogo } from './CloverLogo';

export function HeroPhoneMockup() {
  const [stamps, setStamps] = useState(5);
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    QRCode.toDataURL('https://fourthvisit.local/pass/northside-coffee/Q7K2ZD', {
      width: 140,
      margin: 1,
      color: { dark: '#111111', light: '#FFFFFF' },
    })
      .then(setQrUrl)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setStamps((s) => (s === 5 ? 8 : s === 8 ? 5 : 5));
    }, 3400);
    return () => clearInterval(id);
  }, []);

  const stackedPasses = [
    { name: 'Crumb Bakery', label: 'STAMPS', value: '7/10', bg: '#F59E0B', text: '#111827' },
    { name: 'Fade & Co Barbers', label: 'STAMPS', value: '4/6', bg: '#111111', text: '#FFFFFF' },
    { name: 'Lumen Nails', label: 'STAMPS', value: '5/8', bg: '#3B0764', text: '#FFFFFF' },
  ];

  return (
    <div className="mk-phone mx-auto select-none">
      <div className="mk-phone-screen flex flex-col bg-[#F2F2F7] text-[#111111]">
        {/* Status bar & Dynamic Island */}
        <div className="flex items-center justify-between px-5 pt-3 pb-2 text-[11px] font-semibold text-[#111111]">
          <span>9:41</span>
          <div className="h-[22px] w-[78px] rounded-full bg-[#111111]" />
          <div className="flex items-center gap-1">
            <Wifi className="h-3 w-3" />
            <Battery className="h-3.5 w-3.5" />
          </div>
        </div>

        {/* Lock screen notification banner */}
        <div className="mx-2.5 mt-1 rounded-2xl border border-black/10 bg-white/95 p-2.5 text-[#111111] shadow-md">
          <div className="flex items-start gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#111111] text-white">
              <CloverLogo className="h-4 w-4" leafColor="#FFFFFF" accentColor="#B8F000" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold">Northside Coffee</span>
                <span className="text-[#5F5F59]">now</span>
              </div>
              <p className="mt-0.5 text-[10.5px] leading-snug text-[#27272A]">
                {stamps === 8
                  ? 'Card full! Show this pass for your free flat white.'
                  : `Stamp added. ${8 - stamps} more and your next flat white is on us.`}
              </p>
            </div>
          </div>
        </div>

        {/* Stacked Apple Wallet passes */}
        <div className="mt-2.5 flex-1 space-y-[-8px] px-2.5 pb-2">
          {stackedPasses.map((p) => (
            <div
              key={p.name}
              className="flex items-center justify-between rounded-t-2xl px-3.5 py-2.5 shadow-sm"
              style={{ backgroundColor: p.bg, color: p.text }}
            >
              <div className="flex items-center gap-2">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-[9px] font-bold">
                  {p.name.slice(0, 2).toUpperCase()}
                </div>
                <span className="text-[12px] font-bold">{p.name}</span>
              </div>
              <div className="text-right leading-tight">
                <p className="text-[7px] font-bold uppercase opacity-75">{p.label}</p>
                <p className="text-[11px] font-bold">{p.value}</p>
              </div>
            </div>
          ))}

          {/* Active front card (Northside Coffee - Reference Lime) */}
          <div
            onClick={() => setStamps((s) => (s === 5 ? 8 : 5))}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') setStamps((s) => (s === 5 ? 8 : 5));
            }}
            aria-label="Toggle demo stamp on Northside Coffee card"
            className="relative cursor-pointer rounded-2xl bg-[#B8F000] p-3.5 text-[#111111] shadow-xl transition-transform hover:scale-[1.01]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#111111] text-[#B8F000]">
                  <Coffee className="h-3.5 w-3.5" />
                </div>
                <span className="text-[12.5px] font-bold">Northside Coffee</span>
              </div>
              <div className="text-right leading-tight">
                <p className="text-[7px] font-bold uppercase opacity-70">STAMPS</p>
                <p className="text-[12px] font-bold">{stamps}/8</p>
              </div>
            </div>

            {/* 8 stamp circles */}
            <div className="my-3 grid grid-cols-4 gap-2">
              {Array.from({ length: 8 }).map((_, i) => {
                const filled = i < stamps;
                const isLast = i === 7;
                return (
                  <div
                    key={i}
                    className={`flex aspect-square items-center justify-center rounded-full border transition-all duration-300 ${
                      filled
                        ? 'border-[#111111] bg-[#111111] text-[#B8F000]'
                        : 'border-[#111111]/30 bg-[#111111]/10 text-[#111111]/70'
                    }`}
                  >
                    {isLast ? (
                      <Gift className="h-3.5 w-3.5" />
                    ) : filled ? (
                      <Coffee className="h-3.5 w-3.5" />
                    ) : (
                      <span className="text-[10px] font-bold">{i + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mb-3 grid grid-cols-3 gap-1 text-[9.5px]">
              <div>
                <p className="text-[7px] font-bold uppercase opacity-65">REWARD</p>
                <p className="truncate font-semibold">A free flat white</p>
              </div>
              <div>
                <p className="text-[7px] font-bold uppercase opacity-65">TO GO</p>
                <p className="font-semibold">
                  {8 - stamps === 0 ? 'Ready!' : `${8 - stamps} to go`}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[7px] font-bold uppercase opacity-65">MEMBER</p>
                <p className="font-semibold">Ana R.</p>
              </div>
            </div>

            <div className="mx-auto w-[108px] rounded-xl bg-white p-2 text-center text-[#111111] shadow-sm">
              {qrUrl ? (
                <img src={qrUrl} alt="Northside Coffee Pass QR" className="mx-auto h-20 w-20" />
              ) : (
                <div className="h-20 w-20 bg-slate-100" />
              )}
              <p className="mt-1 font-mono text-[8px] font-bold text-slate-600">Q7K2ZD</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
