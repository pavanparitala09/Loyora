import { useEffect, useState } from 'react';
import { CloverLogo } from './CloverLogo';

export interface StorefrontWalkbyAnimationProps {
  shopName: string;
  accentColor: string;
  logoText: string;
  logoUrl?: string;
  notificationText: string;
}

/**
 * Continuous animated storefront walk-by preview matching the reference Step 8/9 scene.
 * Plays an 8-second loop: customer strolls across the sidewalk past the shopfront,
 * triggering a lock-screen notification drop-in once they cross the shop entrance.
 */
export function StorefrontWalkbyAnimation({
  shopName,
  accentColor,
  logoText,
  logoUrl,
  notificationText,
}: StorefrontWalkbyAnimationProps) {
  const [phase, setPhase] = useState(0); // 0..100 continuous animation progress

  useEffect(() => {
    let frame = 0;
    let start = performance.now();
    const duration = 7000;

    const tick = (now: number) => {
      const elapsed = (now - start) % duration;
      setPhase((elapsed / duration) * 100);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  // Customer walks from x=12% to x=82%
  const walkerX = 12 + (phase / 100) * 68;
  const legSwing = Math.sin((phase / 100) * Math.PI * 12) * 14;
  // Lock screen notification slides in between phase 28% and 88%
  const showNotification = phase >= 26 && phase <= 90;
  const phoneGlow = phase >= 26 && phase <= 90;

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-[360px] w-[332px] overflow-hidden rounded-[22px] bg-[#A3573A] shadow-[0_24px_54px_rgba(17,17,17,0.18)] select-none">
        {/* Upper brick building facade */}
        <div className="absolute inset-x-0 top-0 h-[155px] bg-gradient-to-b from-[#9E5236] to-[#AD5C3E]">
          {/* 3 upper windows */}
          <div className="mx-6 mt-5 grid grid-cols-3 gap-4">
            {[0, 1, 2].map((w) => (
              <div
                key={w}
                className="h-[68px] rounded-t-sm border-[3px] border-[#D8D4C8] bg-[#96A7A3] shadow-inner"
              >
                <div className="h-full w-full grid grid-cols-2 divide-x divide-[#D8D4C8]">
                  <div className={w === 1 ? 'bg-[#F5E0A3]/75' : 'bg-[#8EA19E]'} />
                  <div className={w === 1 ? 'bg-[#F5E0A3]/75' : 'bg-[#7F9491]'} />
                </div>
              </div>
            ))}
          </div>

          {/* 3 gooseneck hanging lamps */}
          <div className="mx-9 mt-3 flex justify-between">
            {[0, 1, 2].map((l) => (
              <div key={l} className="flex flex-col items-center">
                <div className="h-2.5 w-0.5 bg-[#1F1F1D]" />
                <div className="h-2.5 w-4 rounded-t-full bg-[#1F1F1D]" />
              </div>
            ))}
          </div>
        </div>

        {/* Shop Signboard */}
        <div className="absolute inset-x-0 top-[148px] z-10 flex h-[44px] items-center justify-center gap-2 border-y border-[#D7D2C5] bg-[#EFECE3] px-4 shadow-sm">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={shopName}
              className="h-6 w-6 rounded-full object-cover"
            />
          ) : (
            <div
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-extrabold text-white shadow-sm"
              style={{ backgroundColor: accentColor }}
            >
              {logoText}
            </div>
          )}
          <span className="truncate font-sans text-[15px] font-extrabold tracking-tight text-[#111111]">
            {shopName || 'Your Shop'}
          </span>
        </div>

        {/* Lower Ground Floor: Striped Awning, Display Window & Door */}
        <div className="absolute inset-x-0 top-[192px] bottom-[44px] bg-[#E8E2D4]">
          {/* Striped Awning */}
          <div className="relative z-10 flex h-[30px] w-[225px] overflow-hidden rounded-br-md shadow-md">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="flex-1"
                style={{
                  backgroundColor: idx % 2 === 0 ? accentColor : '#F7F5EE',
                }}
              />
            ))}
          </div>

          {/* Shop Display Window */}
          <div className="absolute left-3 top-[38px] h-[72px] w-[198px] overflow-hidden rounded border-[3px] border-[#D3CCB9] bg-[#FAF7EE] p-2">
            {/* Interior shelf items */}
            <div className="flex items-end gap-2 border-b-2 border-[#D8C5A3] pb-1">
              <span className="h-4 w-3 rounded-t bg-[#C4513B]" />
              <span className="h-5 w-3.5 rounded-t bg-[#E5B869]" />
              <span className="h-3.5 w-3 rounded-t bg-[#5B8A72]" />
              <span className="h-5 w-3 rounded-t bg-[#D97757]" />
              <span className="h-4 w-4 rounded-t bg-[#8C6D53]" />
            </div>
            <div className="mt-2 flex items-end gap-2.5 border-b-2 border-[#D8C5A3] pb-1">
              <span className="h-4 w-4 rounded-t bg-[#E5B869]" />
              <span className="h-5 w-3 rounded-t bg-[#C4513B]" />
              <span className="h-4 w-3.5 rounded-t bg-[#5B8A72]" />
            </div>
          </div>

          {/* Shop Door */}
          <div className="absolute right-6 top-[16px] bottom-0 w-[64px] rounded-t border-[3px] border-[#D3CCB9] bg-[#F5F2E8] p-1.5">
            <div className="h-full w-full rounded-sm border border-[#DFD8C5] bg-[#E9E2CE]" />
            <div
              className="absolute left-2.5 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
          </div>

          {/* Potted Plants */}
          <div className="absolute right-[92px] bottom-0 flex flex-col items-center">
            <div className="h-6 w-6 rounded-full bg-[#6E8F4E]" />
            <div className="h-4 w-4 rounded-b bg-[#C4B89B]" />
          </div>
          <div className="absolute right-1 bottom-0 flex flex-col items-center">
            <div className="h-6 w-6 rounded-full bg-[#6E8F4E]" />
            <div className="h-4 w-4 rounded-b bg-[#C4B89B]" />
          </div>
        </div>

        {/* Sidewalk */}
        <div className="absolute inset-x-0 bottom-0 h-[44px] border-t border-[#C9C2B2] bg-[#D6D0C2]" />

        {/* Animated Walking Customer Holding Phone */}
        <div
          className="absolute bottom-[18px] z-20 flex flex-col items-center transition-none"
          style={{ left: `${walkerX}%`, transform: 'translateX(-50%)' }}
        >
          {/* Head & Hair */}
          <div className="relative h-6 w-6 rounded-full bg-[#C68B66]">
            <div className="absolute -top-1 inset-x-0 h-3.5 rounded-t-full bg-[#4A3123]" />
          </div>
          {/* Torso + Arm with Phone */}
          <div className="relative -mt-0.5 h-10 w-6 rounded-t-lg bg-[#E66524]">
            {/* Phone in hand */}
            <div
              className={`absolute -right-2.5 top-3 h-4 w-2.5 rounded-[2px] border border-black/40 transition-colors ${
                phoneGlow ? 'bg-[#B8F000] shadow-[0_0_10px_#B8F000]' : 'bg-[#1F2937]'
              }`}
            />
          </div>
          {/* Walking Legs */}
          <div className="relative h-8 w-5">
            <div
              className="absolute left-1 top-0 h-8 w-1.5 origin-top rounded-full bg-[#1E3A5F]"
              style={{ transform: `rotate(${legSwing}deg)` }}
            />
            <div
              className="absolute right-1 top-0 h-8 w-1.5 origin-top rounded-full bg-[#162C47]"
              style={{ transform: `rotate(${-legSwing}deg)` }}
            />
          </div>
        </div>

        {/* Floating iOS Lock Screen Notification Banner */}
        <div
          className={`absolute inset-x-3 top-3 z-30 rounded-2xl border border-white/60 bg-white/92 p-2.5 shadow-lg backdrop-blur-md transition-all duration-500 ${
            showNotification
              ? 'translate-y-0 opacity-100'
              : '-translate-y-4 opacity-0 pointer-events-none'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {logoUrl ? (
              <img src={logoUrl} alt="" className="h-7 w-7 shrink-0 rounded-lg object-cover" />
            ) : (
              <div
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white"
                style={{ backgroundColor: accentColor }}
              >
                {logoText === 'YB' ? (
                  <CloverLogo className="h-4 w-4" leafColor="#FFFFFF" accentColor="#B8F000" />
                ) : (
                  logoText
                )}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="truncate font-bold text-[#111111]">
                  {shopName || 'Your Shop'}
                </span>
                <span className="text-[#5F5F59]">now</span>
              </div>
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#27272A]">
                {notificationText}
              </p>
            </div>
          </div>
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-[#5F5F59]">
        What a customer’s phone shows outside your shop.
      </p>
    </div>
  );
}
