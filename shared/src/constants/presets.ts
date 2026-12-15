export type BusinessCategory =
  | 'cafe'
  | 'barber'
  | 'bakery'
  | 'nails'
  | 'lashes'
  | 'gym'
  | 'florist'
  | 'pet_grooming'
  | 'custom';

export interface CategoryPreset {
  id: BusinessCategory;
  label: string;
  defaultShopName: string;
  defaultRewardName: string;
  defaultStamps: number;
  primaryColor: string;
  secondaryColor: string;
  tagline: string;
}

export const CATEGORY_PRESETS: Record<BusinessCategory, CategoryPreset> = {
  cafe: {
    id: 'cafe',
    label: 'Café',
    defaultShopName: 'Nocturne Roasters',
    defaultRewardName: 'Free Artisanal Coffee',
    defaultStamps: 8,
    primaryColor: '#1E1B4B',
    secondaryColor: '#F59E0B',
    tagline: 'Every 8th cup is on the house',
  },
  barber: {
    id: 'barber',
    label: 'Barber',
    defaultShopName: 'Crown & Blade Studio',
    defaultRewardName: 'Free Signature Cut & Hot Towel',
    defaultStamps: 6,
    primaryColor: '#0F172A',
    secondaryColor: '#38BDF8',
    tagline: 'Sharp cuts, sharper rewards',
  },
  bakery: {
    id: 'bakery',
    label: 'Bakery',
    defaultShopName: 'Crumb & Hearth',
    defaultRewardName: 'Free Box of 4 Pastries',
    defaultStamps: 8,
    primaryColor: '#451A03',
    secondaryColor: '#FBBF24',
    tagline: 'Fresh from the oven to your wallet',
  },
  nails: {
    id: 'nails',
    label: 'Nails',
    defaultShopName: 'Velvet Coat Nail Bar',
    defaultRewardName: '50% Off Gel Manicure',
    defaultStamps: 5,
    primaryColor: '#4C0519',
    secondaryColor: '#FB7185',
    tagline: 'Treat yourself on your 6th visit',
  },
  lashes: {
    id: 'lashes',
    label: 'Lashes',
    defaultShopName: 'Luxe Lash Lounge',
    defaultRewardName: 'Free Express Lash Fill',
    defaultStamps: 5,
    primaryColor: '#2E1065',
    secondaryColor: '#E879F9',
    tagline: 'Glow rewards after every appointment',
  },
  gym: {
    id: 'gym',
    label: 'Gym',
    defaultShopName: 'Pulse Athletics Club',
    defaultRewardName: 'Free Personal Training Session',
    defaultStamps: 10,
    primaryColor: '#064E3B',
    secondaryColor: '#34D399',
    tagline: 'Consistency pays off every check-in',
  },
  florist: {
    id: 'florist',
    label: 'Florist',
    defaultShopName: 'Wildstem Botanicals',
    defaultRewardName: 'Complimentary Seasonal Bouquet',
    defaultStamps: 6,
    primaryColor: '#14532D',
    secondaryColor: '#F472B6',
    tagline: 'Collect stems toward a free bouquet',
  },
  pet_grooming: {
    id: 'pet_grooming',
    label: 'Pet Grooming',
    defaultShopName: 'Paws & Suds Salon',
    defaultRewardName: 'Free Full Wash & Trim',
    defaultStamps: 6,
    primaryColor: '#164E63',
    secondaryColor: '#22D3EE',
    tagline: 'Happy tails, rewarded visits',
  },
  custom: {
    id: 'custom',
    label: 'Custom',
    defaultShopName: 'Your Brand Studio',
    defaultRewardName: 'Free Signature Reward',
    defaultStamps: 8,
    primaryColor: '#1E293B',
    secondaryColor: '#8B5CF6',
    tagline: 'Custom loyalty experience',
  },
};

export const CATEGORY_PRESET_LIST: CategoryPreset[] = Object.values(CATEGORY_PRESETS);
