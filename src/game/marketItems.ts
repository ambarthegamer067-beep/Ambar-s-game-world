export interface MarketItem {
  id: string;
  name: string;
  stall: string;
  price: number;
  icon: string;
  category: 'food' | 'veggies' | 'car' | 'style';
  effectLabel: string;
  effectKind: 'nitro' | 'xp' | 'speed' | 'cash_perk' | 'bail_pass';
  effectValue: number;
  description: string;
  vendorLine: string;
}

export const SHAHDOL_MARKET_ITEMS: MarketItem[] = [
  {
    id: 'chai_samosa',
    name: 'Garama-garam Chai & Samosa',
    stall: 'Chai & Snacks Corner',
    price: 500,
    icon: '☕',
    category: 'food',
    effectLabel: '+100% Nitro Charge',
    effectKind: 'nitro',
    effectValue: 100,
    description: 'Crispy Shahdol samosa aur kulhad wali chai — full energy boost!',
    vendorLine: 'Bhaiya ek plate samosa aur adrak chai ready hai!',
  },
  {
    id: 'fresh_sabji',
    name: 'Taaza Sabji Tokri',
    stall: 'New Market Sabji Thela',
    price: 1200,
    icon: '🥬',
    category: 'veggies',
    effectLabel: '+250 Empire XP',
    effectKind: 'xp',
    effectValue: 250,
    description: 'Aaloo, pyaaz, tamatar, palak aur hari mirch fresh farm se.',
    vendorLine: 'Taaza sabji le lo bhaiya, bilkul khet se aayi hai!',
  },
  {
    id: 'shahdol_mithai',
    name: 'Shahdol Sweets Mithai Box',
    stall: 'Shahdol Sweets',
    price: 3500,
    icon: '🍬',
    category: 'food',
    effectLabel: '+500 Empire XP',
    effectKind: 'xp',
    effectValue: 500,
    description: 'Shahi kaju katli & gulab jamun box to celebrate your BMW empire.',
    vendorLine: 'Shubh din bhaiya, shuddh ghee ki mithai!',
  },
  {
    id: 'cold_lassi',
    name: 'Kesariya Kulhad Lassi',
    stall: 'Juice & Lassi Bar',
    price: 900,
    icon: '🥛',
    category: 'food',
    effectLabel: '+100% Nitro + Drift Surge',
    effectKind: 'speed',
    effectValue: 100,
    description: 'Thick chilled kesar-badam lassi for blazing speed bursts.',
    vendorLine: 'Thandi-thandi lassi pi lo, garmi bhagao!',
  },
  {
    id: 'bmw_perfume',
    name: 'M-Motorsport Cabin Perfume',
    stall: 'Auto Spares & Accessories',
    price: 8500,
    icon: '✨',
    category: 'car',
    effectLabel: '+800 Empire XP',
    effectKind: 'xp',
    effectValue: 800,
    description: 'Luxury sandalwood & ocean mist diffuser for every BMW cabin.',
    vendorLine: 'Sir gaadi ke liye original German fragrance!',
  },
  {
    id: 'octane_additive',
    name: 'High-Octane 98 Fuel Can',
    stall: 'Shahdol Fuel & Spares',
    price: 15000,
    icon: '⛽',
    category: 'car',
    effectLabel: 'Turbo Overdrive Boost',
    effectKind: 'speed',
    effectValue: 100,
    description: 'Instant twin-turbo octane surge with extended nitro duration.',
    vendorLine: 'NH-43 pe uddne ke liye best octane boost!',
  },
  {
    id: 'aviator_shades',
    name: 'Maikal Designer Shades',
    stall: 'Maikal Garments',
    price: 22000,
    icon: '🕶️',
    category: 'style',
    effectLabel: '+₹50,000 Dealership Reputation Bonus',
    effectKind: 'cash_perk',
    effectValue: 50000,
    description: 'Look like a Shahdol billionaire stepping out of your BMW.',
    vendorLine: 'Bhaiya ekdum VIP look lagega BMW ke saath!',
  },
  {
    id: 'gold_watch',
    name: 'Sohagpur Royal Gold Watch',
    stall: 'Sohagpur Jewels',
    price: 65000,
    icon: '⌚',
    category: 'style',
    effectLabel: 'Free Bail Pass ×1',
    effectKind: 'bail_pass',
    effectValue: 1,
    description: 'VIP status in Shahdol — get released free from Central Jail once!',
    vendorLine: 'Sohagpur ki shaan, pure VIP prestige!',
  },
];
