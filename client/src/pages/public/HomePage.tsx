import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { HeroPhoneMockup } from '@/components/marketing/HeroPhoneMockup';
import { FeaturesCarousel } from '@/components/marketing/FeaturesCarousel';
import { CardCoverflow } from '@/components/marketing/CardCoverflow';
import { PricingSection } from '@/components/marketing/PricingSection';
import { FaqSection } from '@/components/marketing/FaqSection';
import { BottomCtaSection } from '@/components/marketing/BottomCtaSection';
import { CloverLogo } from '@/components/marketing/CloverLogo';

const HOW_STEPS = [
  {
    num: '1',
    title: 'SCAN OR TAP',
    body: 'Customers scan the poster on your counter, or tap their phone on a tap stand.',
  },
  {
    num: '2',
    title: 'JOIN',
    body: 'They fill in a few details, such as their name. There is no app to download and no account to make.',
  },
  {
    num: '3',
    title: 'SAVE',
    body: 'The card goes into Apple Wallet on iPhone or Google Wallet on Android.',
  },
  {
    num: '4',
    title: 'COME BACK',
    body: 'You stamp it at each visit, and a full card earns the reward.',
  },
];

const COUNTER_KIT_ITEMS = [
  {
    img: '/assets/counter/counter-poster.jpg',
    alt: 'Counter poster on a bakery counter scanned by a customer smartphone',
    title: 'COUNTER POSTER',
    body: 'Customers scan it with their camera.',
  },
  {
    img: '/assets/counter/tap-stand.jpg',
    alt: 'NFC tap stand on a barber shop counter next to a QR sign',
    title: 'TAP STAND',
    body: 'Customers hold their phone on it to join. No camera needed.',
  },
  {
    img: '/assets/counter/counter-station.jpg',
    alt: 'Tablet counter station showing a rotating check-in QR code at a nail salon',
    title: 'COUNTER STATION',
    body: 'Any old tablet or phone with a browser shows a code to scan for each stamp.',
  },
];

export function HomePage() {
  return (
    <div className="mk-root">
      {/* SECTION 1: Hero */}
      <section aria-labelledby="hero-title" className="bg-white pt-32 pb-24">
        <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
          <div className="min-w-0">
            <p className="mk-eyebrow">
              STAMP CARDS FOR APPLE WALLET AND GOOGLE WALLET
            </p>

            <h1
              id="hero-title"
              className="mk-display mt-4 max-w-[898px] text-[clamp(3.25rem,10vw,6.9rem)] text-[#111111]"
            >
              <div className="mk-thin">TURN NOW</div>
              <div className="mk-thin">AND THEN</div>
              <div className="mk-black">INTO AGAIN</div>
              <div className="mk-black">AND AGAIN.</div>
            </h1>

            <p className="mt-6 max-w-[540px] text-[19px] leading-[1.625] text-[#5F5F59]">
              Fourth Visit is the stamp card your customers keep on their phone. They scan or tap
              once at your counter, you stamp each visit, and their lock screen brings them back.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link to="/signup" className="mk-btn mk-btn-primary">
                Start free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#how" className="mk-btn mk-btn-ghost">
                See how it works
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm font-medium text-[#111111]">
              {['100 stamps free', 'No card needed', 'Ready in minutes'].map((badge) => (
                <span key={badge} className="inline-flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#B8F000] text-[#111111]">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                  <span>{badge}</span>
                </span>
              ))}
            </div>

            <p className="mt-5 text-sm text-[#5F5F59]">
              Rather not set it up yourself?{' '}
              <Link
                to="/design"
                className="font-semibold text-[#111111] underline decoration-[#B8F000] decoration-2 underline-offset-4 hover:bg-[#B8F000]/25"
              >
                We’ll design your card for free.
              </Link>
            </p>
          </div>

          <div className="flex justify-center">
            <HeroPhoneMockup />
          </div>
        </div>
      </section>

      {/* SECTION 2: Features Sticky Horizontal Carousel */}
      <FeaturesCarousel />

      {/* SECTION 3: How It Works */}
      <section
        id="how"
        aria-labelledby="how-title"
        className="scroll-mt-24 bg-[#F1F1ED] py-16"
      >
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <p className="mk-eyebrow">How it works</p>
          <h2
            id="how-title"
            className="mk-display mt-2 max-w-[980px] text-[48px] text-[#111111] sm:text-[78px] lg:text-[99px]"
          >
            <span className="mk-black">ONE SCAN AT THE COUNTER.</span>{' '}
            <span className="mk-thin">THEN THEY COME BACK.</span>
          </h2>

          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {HOW_STEPS.map((step) => (
              <div
                key={step.num}
                className="rounded-2xl border border-[#E3E3DD] bg-white p-6"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#B8F000] text-sm font-extrabold text-[#111111]">
                  {step.num}
                </div>
                <h3 className="mk-display mt-5 text-[30px] font-black text-[#111111]">
                  {step.title}
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-[#5F5F59]">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4: Make Your Card (3D Coverflow of 9 Card Types) */}
      <CardCoverflow />

      {/* SECTION 5: The Dashboard */}
      <section aria-labelledby="dashboard-title" className="bg-white py-20">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <p className="mk-eyebrow">The dashboard</p>
          <h2
            id="dashboard-title"
            className="mk-display mt-2 max-w-[980px] text-[46px] text-[#111111] sm:text-[72px]"
          >
            <div className="mk-black">SEE WHO CAME BACK</div>
            <div className="mk-thin">AND WHAT IT WAS WORTH.</div>
          </h2>
          <p className="mt-4 max-w-[560px] text-base leading-relaxed text-[#5F5F59]">
            Your dashboard opens on four numbers: new regulars, money from customers you won back,
            visits and rewards.
          </p>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl bg-[#B8F000] p-6 text-[#111111]">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#111111]">
                  <CloverLogo className="h-3.5 w-3.5" leafColor="#FFFFFF" accentColor="#B8F000" />
                </span>
                <span>New regulars</span>
              </div>
              <p className="mk-display mt-4 text-[56px] font-black leading-none">38</p>
              <p className="mt-2 text-sm text-[#111111]/80">reached their fourth visit</p>
            </div>

            {[
              { label: 'Brought back', value: '$4,860', sub: 'spent by customers you won back' },
              { label: 'Visits', value: '1,214', sub: 'stamps at the counter' },
              { label: 'Rewards', value: '96', sub: 'free treats handed over' },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl border border-[#E3E3DD] bg-white p-6 text-[#111111]"
              >
                <p className="text-sm font-medium text-[#5F5F59]">{kpi.label}</p>
                <p className="mk-display mt-4 text-[56px] font-black leading-none text-[#111111]">
                  {kpi.value}
                </p>
                <p className="mt-2 text-sm text-[#5F5F59]">{kpi.sub}</p>
              </div>
            ))}
          </div>

          <p className="mt-4 text-xs text-[#5F5F59]">
            Example numbers for a demo shop over 30 days. Yours fill in from your first stamp.
          </p>
        </div>
      </section>

      {/* SECTION 6: The Counter Kit */}
      <section aria-labelledby="counter-kit-title" className="bg-[#F1F1ED] py-20">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <p className="mk-eyebrow">The counter kit</p>
          <h2
            id="counter-kit-title"
            className="mk-display mt-2 max-w-[820px] text-[48px] text-[#111111] sm:text-[78px]"
          >
            <span className="mk-black">PRINT IT.</span>{' '}
            <span className="mk-thin">TAP IT.</span>{' '}
            <span className="mk-black">WATCH THEM JOIN.</span>
          </h2>
          <p className="mt-4 max-w-[600px] text-base leading-relaxed text-[#5F5F59]">
            Every shop gets a counter poster and a table tent in its colors. Add a tap stand so
            customers can join with one tap, and stamp from any old tablet or phone.
          </p>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {COUNTER_KIT_ITEMS.map((item) => (
              <div key={item.title} className="space-y-4">
                <div className="aspect-[4/5] w-full overflow-hidden rounded-2xl border border-[#E3E3DD] bg-white">
                  <img
                    src={item.img}
                    alt={item.alt}
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                  />
                </div>
                <div>
                  <h3 className="mk-display text-[28px] font-black text-[#111111]">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#5F5F59]">{item.body}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Want a Tap Stand Banner */}
          <div className="mt-12 flex flex-col justify-between gap-6 rounded-2xl border border-[#E3E3DD] bg-white p-7 sm:flex-row sm:items-center sm:p-9">
            <div>
              <h3 className="mk-display text-[30px] font-black text-[#111111]">
                WANT A TAP STAND?
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#5F5F59]">
                Order one from us and it arrives set up with your shop’s join page. Prop it next to
                the till and customers join with one tap.
              </p>
            </div>
            <a
              href="mailto:hello@fourthvisit.com?subject=Tap%20stand%20order"
              className="mk-btn mk-btn-dark shrink-0"
            >
              Order a tap stand
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>

      {/* SECTION 7: Pricing */}
      <PricingSection />

      {/* SECTION 8: FAQ */}
      <FaqSection />

      {/* SECTION 9: Bottom Lime CTA */}
      <BottomCtaSection />
    </div>
  );
}
