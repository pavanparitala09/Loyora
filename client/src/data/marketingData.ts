import { CARD_TYPE_META, CATEGORY_PRESETS, type CardType } from '@fourthvisit/shared';
import {
  Bell,
  MapPin,
  RefreshCw,
  Gift,
  Star,
  ShieldCheck,
  Users,
  Sparkles,
} from 'lucide-react';

export const MAIN_FEATURES = [
  {
    icon: Bell,
    title: 'Lock-Screen Stamp Updates',
    description:
      'Every scan updates the customer pass inside Apple Wallet or Google Wallet and displays a lock-screen notification automatically.',
  },
  {
    icon: MapPin,
    title: 'Nearby Storefront Reminders',
    description:
      'Attach your shop coordinates so customers receive a gentle pass reminder on their lock screen when passing nearby.',
  },
  {
    icon: RefreshCw,
    title: 'Win-Back on Autopilot',
    description:
      'Track each regular’s natural visit cadence and send a single friendly nudge only when they become overdue.',
  },
  {
    icon: Gift,
    title: 'Halfway & Birthday Perks',
    description:
      'Delight customers with a bonus perk at the midpoint of their card and automated birthday treats.',
  },
  {
    icon: Star,
    title: 'Google Review Routing',
    description:
      'Ask happy regulars for a Google review after N visits while routing less-satisfied feedback privately to the owner.',
  },
  {
    icon: ShieldCheck,
    title: 'Anti-Cheat Counter Station',
    description:
      'Short-lived rotating QR tokens, configurable visit cooldowns, and per-staff audit logs eliminate duplicate stamps.',
  },
  {
    icon: Users,
    title: 'Bring-a-Friend Referrals',
    description:
      'Every pass includes a shareable referral link that rewards both the existing customer and their invited friend.',
  },
  {
    icon: Sparkles,
    title: 'Quiet Hours & Message Caps',
    description:
      'Time-zone-aware delivery windows hold late messages until morning and cap weekly notifications per guest.',
  },
];

export const EIGHT_CARD_TYPES_DETAIL: Array<{
  id: CardType;
  title: string;
  subtitle: string;
  badge: string;
  bestFor: string;
  exampleReward: string;
}> = [
  {
    ...CARD_TYPE_META.stamp,
    bestFor: 'Cafés, Bakeries, Barbers, Nail & Lash Bars',
    exampleReward: 'Buy 7 coffees, get the 8th free',
  },
  {
    ...CARD_TYPE_META.spin_to_win,
    bestFor: 'Dessert Shops, Retail Boutiques, Events',
    exampleReward: 'Spin after every 3 visits for surprise prizes',
  },
  {
    ...CARD_TYPE_META.points,
    bestFor: 'Restaurants, Pet Groomers, Multi-service Salons',
    exampleReward: '10 pts per $1 → 250 pts = $15 off',
  },
  {
    ...CARD_TYPE_META.levels,
    bestFor: 'Fitness Studios, Cocktail Bars, Specialty Retail',
    exampleReward: 'Silver (5 visits) → Gold VIP (15 visits)',
  },
  {
    ...CARD_TYPE_META.prepaid,
    bestFor: 'Coffee Subscriptions, Lunch Spots, Salons',
    exampleReward: 'Load $50, get $55 store balance',
  },
  {
    ...CARD_TYPE_META.membership,
    bestFor: 'Blowout Bars, Car Washes, Gyms, Coworking',
    exampleReward: '8 monthly studio sessions with rollover',
  },
  {
    ...CARD_TYPE_META.visit_pack,
    bestFor: 'Pilates, Doggy Daycare, Barber Packages',
    exampleReward: '10-visit pack valid for 6 months',
  },
  {
    ...CARD_TYPE_META.coupon,
    bestFor: 'Grand Openings, Local Flyers, Win-back Offers',
    exampleReward: '20% off first visit (single-use)',
  },
];

export const FAQ_ITEMS = [
  {
    q: 'Do my customers have to download an app?',
    a: 'Never. Customers scan your counter QR code, enter their first name (and optional contact details), and save their pass directly to Apple Wallet or Google Wallet.',
  },
  {
    q: 'How does the rotating counter QR prevent duplicate stamps?',
    a: 'Counter station QR codes and customer pass QR payloads use server-signed short-lived tokens with a configurable visit cooldown window so a single visit cannot be stamped twice.',
  },
  {
    q: 'Can I switch between card types or edit colors later?',
    a: 'Yes. Each business can configure multiple loyalty programs across all 8 card types and update branding colors, logos, rewards, and locations anytime.',
  },
  {
    q: 'What happens if I hit the 100 free stamp limit?',
    a: 'Your existing customer cards and loyalty data are never deleted or hidden. You can upgrade to Starter or Unlimited at any time to keep issuing new stamps seamlessly.',
  },
  {
    q: 'What if Apple Wallet or Google Wallet credentials are not configured yet?',
    a: 'FourthVisit includes an interactive web loyalty pass and a clearly labeled Wallet Sandbox mode during setup so you can test every workflow immediately before adding production certificates.',
  },
  {
    q: 'How can a customer delete their loyalty card?',
    a: 'Customers can remove the pass from their phone wallet or submit an instant self-service deletion request directly from their web pass page.',
  },
];

export const PRICING_TIERS = [
  {
    id: 'free',
    name: 'Free Trial Allowance',
    monthlyPrice: '$0',
    annualPrice: '$0',
    description: 'Start issuing stamps immediately with all 8 card types unlocked.',
    features: [
      'First 100 stamps completely free',
      'All 8 loyalty card types included',
      'Interactive card builder & printable counter kit',
      'Unlimited customers & 1 location',
      'No credit card required to launch',
    ],
    cta: 'Start Free',
    highlighted: false,
  },
  {
    id: 'starter',
    name: 'Starter',
    monthlyPrice: '$15',
    annualPrice: '$150',
    description: 'Built for growing neighborhood shops issuing steady monthly stamps.',
    features: [
      'Up to 1,500 stamps / month',
      'Up to 3 staff logins & 2 locations',
      'Automated birthday & win-back campaigns',
      'Google Review routing + private feedback',
      'Quiet hours & weekly frequency caps',
    ],
    cta: 'Choose Starter',
    highlighted: false,
  },
  {
    id: 'unlimited',
    name: 'Unlimited',
    monthlyPrice: '$29',
    annualPrice: '$290',
    description: 'Everything unlocked with unlimited stamps, staff, and locations.',
    features: [
      'Unlimited stamps, scans & redemptions',
      'Unlimited locations & staff accounts',
      'Apple Wallet & Google Wallet live pass updates',
      'Custom campaign segmentation & referral rewards',
      'Priority support & done-for-you card design',
    ],
    cta: 'Go Unlimited',
    highlighted: true,
  },
];

export const GUIDE_STEPS = [
  {
    step: '01',
    title: 'Design your digital loyalty card',
    detail:
      'Pick one of our 9 industry presets (Café, Barber, Bakery, Nails, Lashes, Gym, Florist, Pet Grooming, or Custom), upload your logo, set brand colors, and pick any of the 8 card mechanics.',
  },
  {
    step: '02',
    title: 'Print your branded Counter Kit',
    detail:
      'Download a print-ready QR poster, table tent, or Instagram story template in PNG or PDF and place it beside your register.',
  },
  {
    step: '03',
    title: 'Open the tablet Counter Station',
    detail:
      'Load /counter on any iPad, tablet, or spare phone at your till. Invite staff with individual logins so every stamp is logged by staff member.',
  },
  {
    step: '04',
    title: 'Turn walk-ins into regulars on autopilot',
    detail:
      'Enable halfway rewards, birthday bonuses, win-back nudges, and Google Review routing with quiet hours enabled by default.',
  },
];

export { CATEGORY_PRESETS };
