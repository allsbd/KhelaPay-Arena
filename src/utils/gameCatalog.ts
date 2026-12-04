import {
  ALL_GAME_CATEGORIES,
  ALL_GAME_IDS,
  CommissionMode,
  DEFAULT_GAME_CONFIG,
  DEFAULT_GAME_SETTINGS,
  GameCategory,
  GameControlConfig,
  GameControlSettings,
  GameId
} from '../types';

export const GAME_CATEGORY_LABELS: Record<GameCategory, { en: string; bn: string }> = {
  stall: { en: 'Stall & Carnival', bn: 'স্টল ও মেলা' },
  partnership: { en: 'Partnership Cards', bn: 'পার্টনারশিপ কার্ড' },
  card: { en: 'Classic Cards', bn: 'কার্ড গেমস' },
  board: { en: 'Board & Dice', bn: 'বোর্ড ও ডাইস' },
  puzzle: { en: 'Puzzle & Strategy', bn: 'পাজল ও কৌশল' },
  reflex: { en: 'Speed & Reflex', bn: 'স্পিড ও রিফ্লেক্স' }
};

export interface GameCatalogEntry {
  id: GameId;
  image: string;
  defaultCategory: GameCategory;
  categoryEn: string;
  categoryBn: string;
  defaultNameEn: string;
  defaultNameBn: string;
  defaultMetaEn: string;
  defaultMetaBn: string;
  defaultSortOrder: number;
}

export const GAME_CATALOG: Record<GameId, GameCatalogEntry> = {
  ludo_arena: {
    id: 'ludo_arena',
    image: '/src/assets/images/game_ludo_royal_1795983332478.jpg',
    defaultCategory: 'board',
    categoryEn: 'Board',
    categoryBn: 'বোর্ড গেম',
    defaultNameEn: 'Ludo Arena',
    defaultNameBn: 'লুডু এরিনা',
    defaultMetaEn: 'Royal Board · Up to 2.8x',
    defaultMetaBn: 'রয়্যাল বোর্ড · ২.৮x পর্যন্ত',
    defaultSortOrder: 1
  },
  sholo_guti: {
    id: 'sholo_guti',
    image: '/src/assets/images/game_sholo_guti_1795983332541.jpg',
    defaultCategory: 'board',
    categoryEn: 'Strategy Board',
    categoryBn: 'স্ট্র্যাটেজি বোর্ড',
    defaultNameEn: 'Sholo Guti',
    defaultNameBn: '১৬ গুটি',
    defaultMetaEn: '16 Beads Strategy · Up to 2.4x',
    defaultMetaBn: '১৬ গুটি স্ট্র্যাটেজি · ২.৪x পর্যন্ত',
    defaultSortOrder: 2
  },
  carrom_clash: {
    id: 'carrom_clash',
    image: '/src/assets/images/game_carrom_clash_1795983331946.jpg',
    defaultCategory: 'board',
    categoryEn: 'Board',
    categoryBn: 'বোর্ড গেম',
    defaultNameEn: 'Carrom Clash',
    defaultNameBn: 'ক্যারম ক্লাস',
    defaultMetaEn: 'Striker & Queen · Up to 2.3x',
    defaultMetaBn: 'স্ট্রাইকার ও কুইন · ২.৩x পর্যন্ত',
    defaultSortOrder: 3
  },
  snakes_ladders: {
    id: 'snakes_ladders',
    image: '/src/assets/images/game_snakes_ladders_1795983332550.jpg',
    defaultCategory: 'board',
    categoryEn: 'Board',
    categoryBn: 'বোর্ড গেম',
    defaultNameEn: 'Snakes & Ladders',
    defaultNameBn: 'সাপলুডু',
    defaultMetaEn: '100-Square Race · Up to 2.0x',
    defaultMetaBn: '১০০ ঘর রেস · ২.০x পর্যন্ত',
    defaultSortOrder: 4
  },
  twenty_nine: {
    id: 'twenty_nine',
    image: '/src/assets/images/game_twenty_nine_1796137087744.jpg',
    defaultCategory: 'partnership',
    categoryEn: 'Partnership Cards',
    categoryBn: 'পার্টনারশিপ কার্ড',
    defaultNameEn: '29 Card Partnership',
    defaultNameBn: '২৯ তাস (পার্টনারশিপ)',
    defaultMetaEn: '2v2 Partnership · Hidden Trump · 2.1x',
    defaultMetaBn: '২v২ পার্টনারশিপ · হিডেন ট্রাম্প · ২.১x',
    defaultSortOrder: 5
  },
  call_bridge: {
    id: 'call_bridge',
    image: '/src/assets/images/game_call_bridge_1796137088140.jpg',
    defaultCategory: 'partnership',
    categoryEn: 'Partnership Cards',
    categoryBn: 'পার্টনারশিপ কার্ড',
    defaultNameEn: 'Call Bridge Partnership',
    defaultNameBn: 'কল ব্রিজ পার্টনারশিপ',
    defaultMetaEn: '2v2 Team / 4P Solo · Spades Trump · 2.2x',
    defaultMetaBn: '২v২ টিম / ৪ প্লেয়ার · স্পেডস ট্রাম্প · ২.২x',
    defaultSortOrder: 6
  },
  spades_partner: {
    id: 'spades_partner',
    image: '/src/assets/images/game_spades_partner_1796388008949.jpg',
    defaultCategory: 'partnership',
    categoryEn: 'Partnership Cards',
    categoryBn: 'পার্টনারশিপ কার্ড',
    defaultNameEn: 'Spades Partnership',
    defaultNameBn: 'স্পেডস পার্টনারশিপ',
    defaultMetaEn: '2v2 Team Contract · Nil Bonus · 2.3x–2.8x',
    defaultMetaBn: '২v২ টিম কনট্র্যাক্ট · Nil বোনাস · ২.৩x–২.৮x',
    defaultSortOrder: 7
  },
  court_piece: {
    id: 'court_piece',
    image: '/src/assets/images/game_court_piece_1796388009982.jpg',
    defaultCategory: 'partnership',
    categoryEn: 'Partnership Cards',
    categoryBn: 'পার্টনারশিপ কার্ড',
    defaultNameEn: 'Court Piece (Rang)',
    defaultNameBn: 'কোর্ট পিস / রং পার্টনারশিপ',
    defaultMetaEn: '2v2 7-Trick Race · Kot 2.6x',
    defaultMetaBn: '২v২ ৭-হাত রেস · কোট ২.৬x',
    defaultSortOrder: 8
  },
  mendicot: {
    id: 'mendicot',
    image: '/src/assets/images/game_mendicot_1796388010624.jpg',
    defaultCategory: 'partnership',
    categoryEn: 'Partnership Cards',
    categoryBn: 'পার্টনারশিপ কার্ড',
    defaultNameEn: 'Mendicot (Dehla Pakad)',
    defaultNameBn: 'মেন্দিকোট / দেহলা পাকড়',
    defaultMetaEn: '2v2 Capture 10s · Sweep 2.7x',
    defaultMetaBn: '২v২ দেহলা (১০) দখল · মেন্দিকোট ২.৭x',
    defaultSortOrder: 9
  },
  rummy: {
    id: 'rummy',
    image: '/src/assets/images/game_rummy_royal_1796137085885.jpg',
    defaultCategory: 'card',
    categoryEn: 'Classic Cards',
    categoryBn: 'কার্ড গেমস',
    defaultNameEn: '13-Card Rummy Royal',
    defaultNameBn: 'রামি রয়্যাল (১৩ কার্ড)',
    defaultMetaEn: 'Pure Sequence & Sets · Up to 2.4x',
    defaultMetaBn: 'পিওর সিকোয়েন্স ও সেট · ২.৪x পর্যন্ত',
    defaultSortOrder: 10
  },
  teen_patti: {
    id: 'teen_patti',
    image: '/src/assets/images/game_teen_patti_1796137085569.jpg',
    defaultCategory: 'card',
    categoryEn: 'Classic Cards',
    categoryBn: 'কার্ড গেমস',
    defaultNameEn: 'Teen Patti Classic',
    defaultNameBn: 'তিন পাত্তি ক্লাসিক',
    defaultMetaEn: 'Boot, Blind & Sideshow · Up to 2.5x',
    defaultMetaBn: 'বুট, ব্লাইন্ড ও সাইড শো · ২.৫x পর্যন্ত',
    defaultSortOrder: 11
  },
  hazari: {
    id: 'hazari',
    image: '/src/assets/images/game_hazari_cards_1796137085869.jpg',
    defaultCategory: 'card',
    categoryEn: 'Classic Cards',
    categoryBn: 'কার্ড গেমস',
    defaultNameEn: 'Hazari 9-Card',
    defaultNameBn: 'হাজারী (৯ তাস)',
    defaultMetaEn: '3x3 Set Showdown · Up to 2.4x',
    defaultMetaBn: '৩x৩ সেট শোডাউন · ২.৪x পর্যন্ত',
    defaultSortOrder: 12
  },
  cards21: {
    id: 'cards21',
    image: '/src/assets/images/game_card_felt_1795969515631.jpg',
    defaultCategory: 'card',
    categoryEn: 'Classic Cards',
    categoryBn: 'কার্ড টেবিল',
    defaultNameEn: 'Cards 21',
    defaultNameBn: 'কার্ডস ২১',
    defaultMetaEn: 'Card Table · Up to 2.5x',
    defaultMetaBn: 'কার্ড টেবিল · ২.৫x পর্যন্ত',
    defaultSortOrder: 13
  },
  treasure_grid: {
    id: 'treasure_grid',
    image: '/src/assets/images/game_treasure_grid_1795969515945.jpg',
    defaultCategory: 'puzzle',
    categoryEn: 'Puzzle & Vault',
    categoryBn: 'পাজল ও ভল্ট',
    defaultNameEn: 'Treasure Grid',
    defaultNameBn: 'ট্রেজার গ্রিড',
    defaultMetaEn: '5x5 Grid · Instant Cashout',
    defaultMetaBn: '৫x৫ গ্রিড · ইনস্ট্যান্ট ক্যাশআউট',
    defaultSortOrder: 14
  },
  mosaic_2048: {
    id: 'mosaic_2048',
    image: '/src/assets/images/game_puzzle_mosaic_1795969516682.jpg',
    defaultCategory: 'puzzle',
    categoryEn: 'Puzzle',
    categoryBn: 'পাজল',
    defaultNameEn: 'Mosaic 2048',
    defaultNameBn: 'মোসাইক ২০৪৮',
    defaultMetaEn: 'Skill Puzzle · Up to 2.2x',
    defaultMetaBn: 'স্কিল পাজল · ২.২x পর্যন্ত',
    defaultSortOrder: 15
  },
  memory_flip: {
    id: 'memory_flip',
    image: '/src/assets/images/game_memory_matrix_1795975220485.jpg',
    defaultCategory: 'puzzle',
    categoryEn: 'Memory Puzzle',
    categoryBn: 'মেমোরি পাজল',
    defaultNameEn: 'Memory Flip',
    defaultNameBn: 'মেমোরি ফ্লিপ',
    defaultMetaEn: '4x4 Matrix · Up to 2.2x',
    defaultMetaBn: '৪x৪ মেমোরি · ২.২x পর্যন্ত',
    defaultSortOrder: 16
  },
  dice_duel: {
    id: 'dice_duel',
    image: '/src/assets/images/game_tactical_dice_1795975221910.jpg',
    defaultCategory: 'board',
    categoryEn: 'Dice & Board',
    categoryBn: 'ডাইস ও বোর্ড',
    defaultNameEn: 'Dice Duel',
    defaultNameBn: 'ডাইস ডুয়েল',
    defaultMetaEn: 'Tactical Dice · Up to 3.5x',
    defaultMetaBn: 'ট্যাকটিক্যাল ডাইস · ৩.৫x পর্যন্ত',
    defaultSortOrder: 17
  },
  color_reflex: {
    id: 'color_reflex',
    image: '/src/assets/images/game_chroma_reflex_1795975221718.jpg',
    defaultCategory: 'reflex',
    categoryEn: 'Reflex',
    categoryBn: 'রিফ্লেক্স',
    defaultNameEn: 'Color Reflex',
    defaultNameBn: 'কালার রিফ্লেক্স',
    defaultMetaEn: '25s Reflex · Up to 2.4x',
    defaultMetaBn: '২৫ সে. রিফ্লেক্স · ২.৪x পর্যন্ত',
    defaultSortOrder: 18
  },
  speed_blitz: {
    id: 'speed_blitz',
    image: '/src/assets/images/game_speed_blitz_1795983332983.jpg',
    defaultCategory: 'reflex',
    categoryEn: 'Speed & Reflex',
    categoryBn: 'স্পিড ও রিফ্লেক্স',
    defaultNameEn: 'Speed Blitz',
    defaultNameBn: 'স্পিড ব্লিটজ',
    defaultMetaEn: '30s Sprint · Up to 2.5x',
    defaultMetaBn: '৩০ সে. স্প্রিন্ট · ২.৫x পর্যন্ত',
    defaultSortOrder: 19
  },
  ring_toss: {
    id: 'ring_toss',
    image: '/src/assets/images/game_ring_toss_1796388931243.jpg',
    defaultCategory: 'stall',
    categoryEn: 'Stall & Carnival',
    categoryBn: 'স্টল ও মেলা',
    defaultNameEn: 'Ring Toss Stall',
    defaultNameBn: 'রিং টস স্টল',
    defaultMetaEn: '5 Rings · Up to 2.5x',
    defaultMetaBn: '৫ রিং · ২.৫x পর্যন্ত',
    defaultSortOrder: 20
  },
  can_knockdown: {
    id: 'can_knockdown',
    image: '/src/assets/images/game_can_knockdown_1796388931147.jpg',
    defaultCategory: 'stall',
    categoryEn: 'Stall & Carnival',
    categoryBn: 'স্টল ও মেলা',
    defaultNameEn: 'Can Knockdown',
    defaultNameBn: 'ক্যান নকডাউন',
    defaultMetaEn: '6-Can Pyramid · Up to 2.5x',
    defaultMetaBn: '৬ ক্যান পিরামিড · ২.৫x পর্যন্ত',
    defaultSortOrder: 21
  },
  balloon_dart: {
    id: 'balloon_dart',
    image: '/src/assets/images/game_balloon_dart_1796388932399.jpg',
    defaultCategory: 'stall',
    categoryEn: 'Stall & Carnival',
    categoryBn: 'স্টল ও মেলা',
    defaultNameEn: 'Balloon Dart Pop',
    defaultNameBn: 'বেলুন ডার্ট স্টল',
    defaultMetaEn: '6 Darts · Up to 2.4x',
    defaultMetaBn: '৬ ডার্ট · ২.৪x পর্যন্ত',
    defaultSortOrder: 22
  },
  wheel_fortune: {
    id: 'wheel_fortune',
    image: '/src/assets/images/game_wheel_fortune_1796388933166.jpg',
    defaultCategory: 'stall',
    categoryEn: 'Stall & Carnival',
    categoryBn: 'স্টল ও মেলা',
    defaultNameEn: 'Lucky Fair Wheel',
    defaultNameBn: 'ভাগ্যচক্র স্টল (Wheel)',
    defaultMetaEn: '8-Slice Wheel · Up to 3.0x',
    defaultMetaBn: '৮-ঘর চাকা · ৩.০x পর্যন্ত',
    defaultSortOrder: 23
  },
  cup_shell: {
    id: 'cup_shell',
    image: '/src/assets/images/game_cup_shell_1796388933470.jpg',
    defaultCategory: 'stall',
    categoryEn: 'Stall & Carnival',
    categoryBn: 'স্টল ও মেলা',
    defaultNameEn: 'Three-Cup Shell',
    defaultNameBn: 'তিন বাটি খেলা (Shell)',
    defaultMetaEn: '3 Rounds · Up to 2.8x',
    defaultMetaBn: '৩ রাউন্ড · ২.৮x পর্যন্ত',
    defaultSortOrder: 24
  },
  coin_pusher: {
    id: 'coin_pusher',
    image: '/src/assets/images/game_coin_pusher_1796388933299.jpg',
    defaultCategory: 'stall',
    categoryEn: 'Stall & Carnival',
    categoryBn: 'স্টল ও মেলা',
    defaultNameEn: 'Coin Drop Board',
    defaultNameBn: 'কয়েন ড্রপ বোর্ড (৮/১৬/৩২ লেয়ার)',
    defaultMetaEn: '8 / 16 / 32 Layers · Continuous',
    defaultMetaBn: '৮/১৬/৩২ লেয়ার · কন্টিনিউ',
    defaultSortOrder: 25
  },
  duck_shoot: {
    id: 'duck_shoot',
    image: '/stall/duck_shoot.svg',
    defaultCategory: 'stall',
    categoryEn: 'Stall & Carnival',
    categoryBn: 'স্টল ও মেলা',
    defaultNameEn: 'Duck Shoot Gallery',
    defaultNameBn: 'হাঁস শুটিং গ্যালারি',
    defaultMetaEn: '18s Gallery · Up to 2.4x',
    defaultMetaBn: '১৮ সে. শুটিং · ২.৪x পর্যন্ত',
    defaultSortOrder: 26
  },
  hammer_bell: {
    id: 'hammer_bell',
    image: '/stall/hammer_bell.svg',
    defaultCategory: 'stall',
    categoryEn: 'Stall & Carnival',
    categoryBn: 'স্টল ও মেলা',
    defaultNameEn: 'Hammer Bell Striker',
    defaultNameBn: 'হাতুড়ি বেল স্ট্রাইকার',
    defaultMetaEn: '3 Swings · Up to 2.5x',
    defaultMetaBn: '৩ হাতুড়ি · ২.৫x পর্যন্ত',
    defaultSortOrder: 27
  },
  marble_jar: {
    id: 'marble_jar',
    image: '/stall/marble_jar.svg',
    defaultCategory: 'stall',
    categoryEn: 'Stall & Carnival',
    categoryBn: 'স্টল ও মেলা',
    defaultNameEn: 'Marble Strike Ring',
    defaultNameBn: 'গুলি ও মার্বেল রিং',
    defaultMetaEn: '4 Shots · Up to 2.4x',
    defaultMetaBn: '৪ শট · ২.৪x পর্যন্ত',
    defaultSortOrder: 28
  },
  claw_grabber: {
    id: 'claw_grabber',
    image: '/stall/claw_grabber.svg',
    defaultCategory: 'stall',
    categoryEn: 'Stall & Carnival',
    categoryBn: 'স্টল ও মেলা',
    defaultNameEn: 'Prize Claw Machine',
    defaultNameBn: 'প্রাইজ ক্ল মেশিন',
    defaultMetaEn: '3 Grabs · Up to 2.5x',
    defaultMetaBn: '৩ ট্রাই · ২.৫x পর্যন্ত',
    defaultSortOrder: 29
  },
  hook_duck: {
    id: 'hook_duck',
    image: '/stall/hook_duck.svg',
    defaultCategory: 'stall',
    categoryEn: 'Stall & Carnival',
    categoryBn: 'স্টল ও মেলা',
    defaultNameEn: 'Hook-a-Duck Pond',
    defaultNameBn: 'হাঁস হুকিং পুকুর',
    defaultMetaEn: '3 Hooks · Up to 2.4x',
    defaultMetaBn: '৩ হুক · ২.৪x পর্যন্ত',
    defaultSortOrder: 30
  },
  whack_mole: {
    id: 'whack_mole',
    image: '/stall/whack_mole.svg',
    defaultCategory: 'stall',
    categoryEn: 'Stall & Carnival',
    categoryBn: 'স্টল ও মেলা',
    defaultNameEn: 'Whack-a-Mole Stall',
    defaultNameBn: 'হোয়াক-এ-মোল স্টল',
    defaultMetaEn: '18s Arcade · Up to 2.3x',
    defaultMetaBn: '১৮ সে. আর্কেড · ২.৩x পর্যন্ত',
    defaultSortOrder: 31
  }
};

export function sanitizeGameControlConfig(
  raw: Partial<GameControlConfig> | undefined,
  fallbackSortOrder = 10,
  fallbackCategory: GameCategory = 'board'
): GameControlConfig {
  const rawMinStake = Number(raw?.minStake ?? DEFAULT_GAME_CONFIG.minStake);
  const minStake = Math.max(0, Math.min(10000, Number.isFinite(rawMinStake) ? rawMinStake : 0));
  const rawMaxStake = Number(raw?.maxStake ?? DEFAULT_GAME_CONFIG.maxStake);
  const maxStake = Math.max(
    minStake,
    Math.min(50000, Number.isFinite(rawMaxStake) ? rawMaxStake : 250)
  );
  const rawScale = Number(raw?.payoutMultiplierScale ?? 1);
  const payoutMultiplierScale = Math.max(
    0.1,
    Math.min(5.0, Number((Number.isFinite(rawScale) ? rawScale : 1).toFixed(2)))
  );
  const rawCommission = Number(raw?.adminCommissionPercent ?? DEFAULT_GAME_CONFIG.adminCommissionPercent);
  const adminCommissionPercent = Math.max(
    0,
    Math.min(
      50,
      Number(
        (Number.isFinite(rawCommission) ? rawCommission : DEFAULT_GAME_CONFIG.adminCommissionPercent).toFixed(2)
      )
    )
  );
  const rawBotRate = raw?.botWinRatePercent;
  const botWinRatePercent =
    typeof rawBotRate === 'number' && Number.isFinite(rawBotRate) && rawBotRate >= 0
      ? Math.max(0, Math.min(100, Math.round(rawBotRate)))
      : -1;
  const rawSortOrder = Number(raw?.sortOrder ?? fallbackSortOrder);
  const sortOrder = Math.max(
    0,
    Math.min(999, Math.round(Number.isFinite(rawSortOrder) ? rawSortOrder : fallbackSortOrder))
  );
  const category: GameCategory = ALL_GAME_CATEGORIES.includes(raw?.category as GameCategory)
    ? (raw!.category as GameCategory)
    : fallbackCategory;

  const deleted = Boolean(raw?.deleted);

  return {
    enabled: deleted ? false : raw?.enabled !== undefined ? Boolean(raw.enabled) : true,
    deleted,
    maintenance: Boolean(raw?.maintenance),
    practiceOnly: Boolean(raw?.practiceOnly),
    featured: Boolean(raw?.featured),
    category,
    minStake,
    maxStake,
    payoutMultiplierScale,
    adminCommissionPercent,
    botWinRatePercent,
    allowCustomStakeInput: Boolean(raw?.allowCustomStakeInput),
    customStakePresets: typeof raw?.customStakePresets === 'string' ? raw.customStakePresets.trim().slice(0, 80) : '',
    sortOrder,
    customNameEn: typeof raw?.customNameEn === 'string' ? raw.customNameEn.trim().slice(0, 80) : '',
    customNameBn: typeof raw?.customNameBn === 'string' ? raw.customNameBn.trim().slice(0, 80) : '',
    customDescEn: typeof raw?.customDescEn === 'string' ? raw.customDescEn.trim().slice(0, 260) : '',
    customDescBn: typeof raw?.customDescBn === 'string' ? raw.customDescBn.trim().slice(0, 260) : '',
    customMetaEn: typeof raw?.customMetaEn === 'string' ? raw.customMetaEn.trim().slice(0, 80) : '',
    customMetaBn: typeof raw?.customMetaBn === 'string' ? raw.customMetaBn.trim().slice(0, 80) : '',
    customImageUrl: typeof raw?.customImageUrl === 'string' ? raw.customImageUrl.trim().slice(0, 500) : '',
    bannerNote: typeof raw?.bannerNote === 'string' ? raw.bannerNote.trim().slice(0, 120) : ''
  };
}

export function mergeGameSettings(raw?: Partial<GameControlSettings> | null): GameControlSettings {
  const mergedGames = { ...DEFAULT_GAME_SETTINGS.games };
  ALL_GAME_IDS.forEach((gId) => {
    const base = DEFAULT_GAME_SETTINGS.games[gId];
    const incoming = raw?.games?.[gId];
    mergedGames[gId] = sanitizeGameControlConfig(
      { ...base, ...(incoming || {}) },
      GAME_CATALOG[gId].defaultSortOrder,
      GAME_CATALOG[gId].defaultCategory
    );
  });

  const validModes: CommissionMode[] = ['on_profit', 'on_win_payout', 'on_stake'];
  const commissionMode: CommissionMode = validModes.includes(raw?.commissionMode as CommissionMode)
    ? (raw!.commissionMode as CommissionMode)
    : DEFAULT_GAME_SETTINGS.commissionMode;

  const rawGlobalCommission = Number(
    raw?.globalCommissionPercent ?? DEFAULT_GAME_SETTINGS.globalCommissionPercent
  );
  const globalCommissionPercent = Math.max(
    0,
    Math.min(
      50,
      Number(
        (Number.isFinite(rawGlobalCommission)
          ? rawGlobalCommission
          : DEFAULT_GAME_SETTINGS.globalCommissionPercent
        ).toFixed(2)
      )
    )
  );

  const rawGlobalBotWinRate = raw?.globalBotWinRatePercent;
  const globalBotWinRatePercent =
    typeof rawGlobalBotWinRate === 'number' && Number.isFinite(rawGlobalBotWinRate)
      ? Math.max(0, Math.min(100, Math.round(rawGlobalBotWinRate)))
      : 50;

  return {
    globalMaintenance: Boolean(raw?.globalMaintenance),
    globalNotice: typeof raw?.globalNotice === 'string' ? raw.globalNotice : '',
    globalCommissionPercent,
    globalBotWinRatePercent,
    commissionMode,
    adminCommissionRecipientUid: typeof raw?.adminCommissionRecipientUid === 'string' ? raw.adminCommissionRecipientUid.trim().slice(0, 50) : '',
    games: mergedGames,
    updatedBy: raw?.updatedBy || 'system',
    updatedAt: raw?.updatedAt
  };
}

export function isGameDeleted(
  settings: Pick<GameControlSettings, 'games'> | undefined | null,
  gameId: GameId | string | undefined | null
): boolean {
  if (!settings || !gameId) return false;
  return Boolean(settings.games?.[gameId as GameId]?.deleted);
}

export function getActiveGameIds(
  settings: Pick<GameControlSettings, 'games'> | undefined | null
): GameId[] {
  if (!settings) return [...ALL_GAME_IDS];
  return ALL_GAME_IDS.filter((gId) => !settings.games?.[gId]?.deleted);
}

export function parseCustomStakePresets(
  rawPresets: string,
  minStake: number,
  maxStake: number,
  fallbackPresets: number[]
): number[] {
  const cleaned = rawPresets.trim();
  if (!cleaned) {
    const filtered = fallbackPresets.filter((amt) => amt >= minStake && amt <= maxStake);
    if (filtered.length === 0) return [minStake];
    if (minStake > 0 && !filtered.includes(minStake)) {
      return [minStake, ...filtered].sort((a, b) => a - b);
    }
    return filtered;
  }

  const parsed = Array.from(
    new Set(
      cleaned
        .split(/[\s,;|]+/)
        .map((token) => Number(token.trim()))
        .filter((n) => Number.isFinite(n) && n >= minStake && n <= maxStake)
        .map((n) => Math.round(n))
    )
  ).sort((a, b) => a - b);

  if (parsed.length === 0) {
    return [minStake];
  }
  return parsed.slice(0, 12);
}

export function calculateCommissionSplit(params: {
  stake: number;
  grossPayout: number;
  outcome: 'win' | 'loss' | 'draw' | 'cashed_out';
  commissionPercent: number;
  commissionMode: CommissionMode;
  isPracticeOrTournament?: boolean;
}): { netPayout: number; adminCommission: number; effectiveRate: number } {
  const {
    stake,
    grossPayout,
    outcome,
    commissionPercent,
    commissionMode,
    isPracticeOrTournament
  } = params;

  const rate = Math.max(0, Math.min(50, Number(commissionPercent) || 0));
  if (isPracticeOrTournament || stake <= 0 || rate <= 0) {
    return {
      netPayout: isPracticeOrTournament ? 0 : Number(Math.max(0, grossPayout).toFixed(2)),
      adminCommission: 0,
      effectiveRate: rate
    };
  }

  if (outcome === 'draw' && Math.abs(grossPayout - stake) < 0.01) {
    return {
      netPayout: Number(grossPayout.toFixed(2)),
      adminCommission: 0,
      effectiveRate: rate
    };
  }

  if (commissionMode === 'on_stake') {
    const fee = Number(((stake * rate) / 100).toFixed(2));
    if (grossPayout > 0) {
      const appliedFee = Math.min(grossPayout, fee);
      return {
        netPayout: Number(Math.max(0, grossPayout - appliedFee).toFixed(2)),
        adminCommission: Number(appliedFee.toFixed(2)),
        effectiveRate: rate
      };
    }
    return {
      netPayout: 0,
      adminCommission: fee,
      effectiveRate: rate
    };
  }

  if (commissionMode === 'on_win_payout') {
    if (grossPayout <= 0) {
      return { netPayout: 0, adminCommission: 0, effectiveRate: rate };
    }
    const fee = Number(((grossPayout * rate) / 100).toFixed(2));
    return {
      netPayout: Number(Math.max(0, grossPayout - fee).toFixed(2)),
      adminCommission: fee,
      effectiveRate: rate
    };
  }

  // Default: 'on_profit' (commission only on net profit above stake)
  const profit = Math.max(0, grossPayout - stake);
  if (profit <= 0) {
    return {
      netPayout: Number(Math.max(0, grossPayout).toFixed(2)),
      adminCommission: 0,
      effectiveRate: rate
    };
  }
  const fee = Number(((profit * rate) / 100).toFixed(2));
  return {
    netPayout: Number(Math.max(stake, grossPayout - fee).toFixed(2)),
    adminCommission: fee,
    effectiveRate: rate
  };
}
