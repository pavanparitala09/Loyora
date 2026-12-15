import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { BottomCtaSection } from '@/components/marketing/BottomCtaSection';

const ALL_NINETEEN_FEATURES = [
  {
    group: 'THE CARD',
    title: 'In Apple Wallet and Google Wallet',
    body: 'Customers add your card from a scan or tap. No app download, no password, no clutter.',
  },
  {
    group: 'THE CARD',
    title: 'Your colors and a photo',
    body: 'Use your logo, brand palette, and storefront photo so the pass feels unmistakably yours.',
  },
  {
    group: 'THE CARD',
    title: 'Nine kinds of card',
    body: 'Stamps, challenge, spin to win, points, levels, prepaid balance, membership, visit pack, or coupon.',
  },
  {
    group: 'THE CARD',
    title: 'A note on every stamp',
    body: 'Every visit pushes a fresh lock-screen update telling them how close they are to their reward.',
  },
  {
    group: 'THE CARD',
    title: 'Shows up near your shop',
    body: 'Add your address and coordinates so their pass pops up automatically when walking past.',
  },
  {
    group: 'AT THE COUNTER',
    title: 'One stamp per visit',
    body: 'Rotating 20-second QR codes and configurable visit cooldowns stop duplicate scans.',
  },
  {
    group: 'AT THE COUNTER',
    title: 'Runs on any old tablet',
    body: 'Open the full-screen Counter Station in any browser on a spare iPad, tablet, or phone.',
  },
  {
    group: 'AT THE COUNTER',
    title: 'A login for every staff member',
    body: 'Create individual logins by location and audit every stamp and redemption by staff member.',
  },
  {
    group: 'BRINGING THEM BACK',
    title: 'A gift at halfway',
    body: 'Turn on a small surprise perk halfway through a card to accelerate repeat visits.',
  },
  {
    group: 'BRINGING THEM BACK',
    title: 'Win-back on autopilot',
    body: 'Spots regulars who are overdue based on their own cadence and sends a friendly nudge.',
  },
  {
    group: 'BRINGING THEM BACK',
    title: 'Birthday bonus',
    body: 'Collect optional birthday month & day at join and automatically reward them on their day.',
  },
  {
    group: 'BRINGING THEM BACK',
    title: 'Bring a friend',
    body: 'Every pass has a personal invite link that rewards both the referrer and their friend.',
  },
  {
    group: 'BRINGING THEM BACK',
    title: 'More Google reviews',
    body: 'Prompts happy regulars for a Google review after N visits while routing lower ratings privately.',
  },
  {
    group: 'CAMPAIGNS',
    title: 'Messages to the right group',
    body: 'Target all members, regulars, guests close to a reward, or inactive visitors.',
  },
  {
    group: 'CAMPAIGNS',
    title: 'Offers that end on a date',
    body: 'Schedule time-boxed campaigns and track targeted, delivered, and converted metrics.',
  },
  {
    group: 'CAMPAIGNS',
    title: 'Quiet hours',
    body: 'Time-zone-aware delivery windows hold late messages until morning and cap weekly sends.',
  },
  {
    group: 'COUNTER KIT & DATA',
    title: 'Posters, table tents and a story',
    body: 'Download print-ready PNG and PDF signage branded with your shop colors and joining QR.',
  },
  {
    group: 'COUNTER KIT & DATA',
    title: 'Numbers that matter',
    body: 'Track new regulars, recovered revenue, total visits, and rewards redeemed from live DB queries.',
  },
  {
    group: 'COUNTER KIT & DATA',
    title: 'Customer data stays with your shop',
    body: 'Tenant-isolated records per business with instant customer-requested card deletion.',
  },
];

export function FeaturesPage() {
  return (
    <div className="mk-root pt-24">
      <section className="bg-white py-16">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <p className="mk-eyebrow">Features</p>
          <h1 className="mk-display mt-3 max-w-[960px] text-[48px] text-[#111111] sm:text-[84px]">
            <span className="mk-black">EVERYTHING A LOYALTY CARD</span>{' '}
            <span className="mk-thin">SHOULD DO.</span>
          </h1>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/signup" className="mk-btn mk-btn-primary">
              Start free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/cards" className="mk-btn mk-btn-ghost">
              See all 9 card types
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {ALL_NINETEEN_FEATURES.map((feat, idx) => (
              <div
                key={feat.title}
                className="rounded-2xl border border-[#E3E3DD] bg-[#F1F1ED] p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="mk-eyebrow text-[#5F5F59]">{feat.group}</span>
                  <span className="font-mono text-xs text-[#5F5F59]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </div>
                <h2 className="mt-3 text-lg font-bold text-[#111111]">{feat.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5F5F59]">{feat.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <BottomCtaSection />
    </div>
  );
}
