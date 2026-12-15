import { useEffect, useRef, useState } from 'react';
import { Bell, MapPin, Star, Users, Coffee, Wifi, Battery } from 'lucide-react';
import { CloverLogo } from './CloverLogo';

interface FeatureSlide {
  id: string;
  tabLabel: string;
  counter: string;
  title: string;
  description: string;
  phoneTitle: string;
  phoneBadge: string;
  phoneBody: string;
  accent: string;
  accentText: string;
}

const FEATURE_SLIDES: FeatureSlide[] = [
  {
    id: 'stamp-card',
    tabLabel: 'Stamp card',
    counter: '1 OF 5',
    title: 'LOYALTY STAMP CARD',
    description:
      'A loyalty pass in Apple Wallet or Google Wallet, with your logo and colours. You add a stamp at each visit, and a full card earns the reward.',
    phoneTitle: 'Northside Coffee',
    phoneBadge: '7/8 stamps',
    phoneBody: 'Wallet pass updates live the moment your staff scans.',
    accent: '#B8F000',
    accentText: '#111111',
  },
  {
    id: 'messages',
    tabLabel: 'Messages',
    counter: '2 OF 5',
    title: 'LOCK SCREEN MESSAGES',
    description:
      'Send an offer and it lands on their lock screen, with no app, email list or texts. Win-back and birthday messages go out on their own.',
    phoneTitle: 'Crumb Bakery',
    phoneBadge: 'Lock Screen',
    phoneBody: 'Happy Birthday! Stop by today for a free cinnamon bun on us.',
    accent: '#111111',
    accentText: '#FFFFFF',
  },
  {
    id: 'nearby',
    tabLabel: 'Nearby',
    counter: '3 OF 5',
    title: 'NEARBY REMINDERS',
    description:
      'Add your shop’s address. When someone with your card walks past, the card can come up on their lock screen with your offer, on iPhone and Android.',
    phoneTitle: 'Fade & Co Barbers',
    phoneBadge: 'Nearby · 100m',
    phoneBody: 'You’re walking past Fade & Co — 2 stamps away from a free trim.',
    accent: '#B8F000',
    accentText: '#111111',
  },
  {
    id: 'reviews',
    tabLabel: 'Google reviews',
    counter: '4 OF 5',
    title: 'MORE GOOGLE REVIEWS',
    description:
      'After the number of visits you choose, the card asks for a Google review with your link. Customers can also rate a visit privately, so a problem reaches you first.',
    phoneTitle: 'Lumen Nails',
    phoneBadge: 'Visit #4',
    phoneBody: 'Loved your visit? Leave us a quick 5-star review on Google.',
    accent: '#3B0764',
    accentText: '#FFFFFF',
  },
  {
    id: 'referral',
    tabLabel: 'Bring a friend',
    counter: '5 OF 5',
    title: 'BRING A FRIEND',
    description:
      'Customers share an invite link from their card. When the friend joins and comes in, both of them get a bonus stamp.',
    phoneTitle: 'Common Grounds',
    phoneBadge: '+1 Stamp Each',
    phoneBody: 'Mia joined from your invite link — +1 bonus stamp added!',
    accent: '#0F172A',
    accentText: '#FFFFFF',
  },
];

export function FeaturesCarousel() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const mobileTrackRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const el = sectionRef.current;
      if (!el || window.innerWidth < 1024) return;
      const rect = el.getBoundingClientRect();
      const scrollable = el.offsetHeight - window.innerHeight;
      if (scrollable <= 0) return;
      const raw = Math.min(1, Math.max(0, -rect.top / scrollable));
      setProgress(raw);
      const idx = Math.min(
        FEATURE_SLIDES.length - 1,
        Math.floor(raw * FEATURE_SLIDES.length),
      );
      setActiveIndex(idx);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  function jumpToSlide(idx: number) {
    setActiveIndex(idx);
    if (window.innerWidth >= 1024 && sectionRef.current) {
      const el = sectionRef.current;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const scrollable = el.offsetHeight - window.innerHeight;
      const targetProgress = (idx + 0.05) / FEATURE_SLIDES.length;
      window.scrollTo({
        top: top + scrollable * targetProgress,
        behavior: 'smooth',
      });
    } else if (mobileTrackRef.current) {
      const child = mobileTrackRef.current.children[idx] as HTMLElement | undefined;
      child?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
    }
  }

  return (
    <section
      id="features"
      ref={sectionRef}
      aria-labelledby="features-title"
      className="relative bg-white lg:h-[520vh]"
    >
      <div className="lg:sticky lg:top-[68px] lg:flex lg:h-[calc(100vh-68px)] lg:flex-col lg:justify-center lg:overflow-hidden">
        <div className="mx-auto w-full max-w-[1320px] px-4 py-12 sm:px-6 lg:py-8">
          {/* Header row + 5 progress tabs */}
          <div className="mb-8 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="mk-eyebrow">What your card does</p>
              <h2
                id="features-title"
                className="mk-display mt-2 text-[34px] text-[#111111] sm:text-[40px]"
              >
                <span className="mk-black">A LOYALTY PASS</span>{' '}
                <span className="mk-thin">THAT BRINGS THEM BACK.</span>
              </h2>
            </div>

            <div className="grid grid-cols-5 gap-2 sm:gap-3 lg:w-[560px]">
              {FEATURE_SLIDES.map((slide, idx) => {
                const isActive = activeIndex === idx;
                const segStart = idx / FEATURE_SLIDES.length;
                const segSize = 1 / FEATURE_SLIDES.length;
                const segFill =
                  progress >= segStart + segSize
                    ? 100
                    : progress <= segStart
                      ? 0
                      : ((progress - segStart) / segSize) * 100;

                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => jumpToSlide(idx)}
                    className="text-left focus:outline-none"
                  >
                    <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#E3E3DD]">
                      <div
                        className="h-full bg-[#111111] transition-all duration-150"
                        style={{
                          width: `${
                            typeof window !== 'undefined' && window.innerWidth >= 1024
                              ? segFill
                              : isActive
                                ? 100
                                : 0
                          }%`,
                        }}
                      />
                    </div>
                    <p
                      className={`mt-2 truncate text-xs font-semibold transition-colors ${
                        isActive ? 'text-[#111111]' : 'text-[#5F5F59] hover:text-[#111111]'
                      }`}
                    >
                      {slide.tabLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Horizontal Slide Track */}
          <div className="overflow-x-auto lg:overflow-visible">
            <div
              ref={mobileTrackRef}
              className="flex snap-x snap-mandatory gap-6 transition-transform duration-150 ease-out lg:snap-none"
              style={{
                transform:
                  typeof window !== 'undefined' && window.innerWidth >= 1024
                    ? `translateX(-${progress * (FEATURE_SLIDES.length - 1) * 76}%)`
                    : undefined,
              }}
            >
              {FEATURE_SLIDES.map((slide, idx) => (
                <article
                  key={slide.id}
                  className="grid w-[88vw] shrink-0 snap-start items-center gap-8 rounded-[28px] bg-[#F1F1ED] p-6 sm:p-10 lg:w-[74%] lg:grid-cols-12"
                >
                  <div className="space-y-4 lg:col-span-6">
                    <span className="mk-eyebrow">{slide.counter}</span>
                    <h3 className="mk-display text-[36px] text-[#111111] sm:text-[48px]">
                      <span className="mk-black">{slide.title}</span>
                    </h3>
                    <p className="max-w-md text-base leading-relaxed text-[#5F5F59]">
                      {slide.description}
                    </p>
                  </div>

                  <div className="relative flex justify-center lg:col-span-6">
                    {/* Circular stone halo matching reference */}
                    <div className="absolute inset-0 m-auto h-[320px] w-[320px] rounded-full bg-[#E3E3DD]" />

                    {/* Compact feature phone frame */}
                    <div className="relative w-[250px] rounded-[40px] border-[4px] border-[#111111] bg-white p-2.5 shadow-2xl">
                      <div className="rounded-[31px] bg-[#F4F4F6] p-3.5 text-[#111111]">
                        <div className="flex items-center justify-between text-[10px] font-semibold text-[#111111]">
                          <span>9:41</span>
                          <div className="h-4 w-16 rounded-full bg-[#111111]" />
                          <div className="flex items-center gap-1">
                            <Wifi className="h-3 w-3" />
                            <Battery className="h-3 w-3" />
                          </div>
                        </div>

                        {idx === 0 && (
                          <div className="mt-3 flex items-center justify-between px-0.5 text-sm font-bold text-[#111111]">
                            <span>Wallet</span>
                            <span className="text-xs text-[#5F5F59]">+ ···</span>
                          </div>
                        )}
                        {idx === 1 && (
                          <div className="mt-3 text-center">
                            <p className="text-[10px] text-[#5F5F59]">Tuesday, 12 Dec</p>
                            <p className="font-sans text-3xl font-bold tracking-tight text-[#111111]">
                              10:12
                            </p>
                          </div>
                        )}

                        <div className="mt-3 rounded-2xl border border-[#E3E3DD] bg-white p-3.5 shadow-sm">
                          <div className="flex items-center gap-2">
                            <div
                              className="flex h-7 w-7 items-center justify-center rounded-lg"
                              style={{ backgroundColor: slide.accent, color: slide.accentText }}
                            >
                              {idx === 0 && <Coffee className="h-4 w-4" />}
                              {idx === 1 && <Bell className="h-4 w-4" />}
                              {idx === 2 && <MapPin className="h-4 w-4" />}
                              {idx === 3 && <Star className="h-4 w-4" />}
                              {idx === 4 && <Users className="h-4 w-4" />}
                            </div>
                            <div>
                              <p className="text-xs font-bold">{slide.phoneTitle}</p>
                              <p className="text-[10px] text-[#5F5F59]">{slide.phoneBadge}</p>
                            </div>
                          </div>
                          <p className="mt-2.5 text-xs leading-relaxed text-[#27272A]">
                            {slide.phoneBody}
                          </p>
                        </div>

                        <div
                          className="mt-3 rounded-2xl p-4 shadow-sm"
                          style={{ backgroundColor: slide.accent, color: slide.accentText }}
                        >
                          <div className="flex items-center justify-between">
                            <CloverLogo
                              className="h-5 w-5"
                              leafColor={slide.accentText}
                              accentColor={slide.accent === '#B8F000' ? '#111111' : '#B8F000'}
                            />
                            <span className="text-[10px] font-bold uppercase tracking-wider">
                              Wallet Pass
                            </span>
                          </div>
                          <p className="mt-5 text-sm font-bold">{slide.phoneTitle}</p>
                          <p className="text-[11px] opacity-85">{slide.phoneBadge}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
