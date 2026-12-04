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
    defaultSortOrder: 7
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
    defaultSortOrder: 8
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
    defaultSortOrder: 9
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
    defaultSortOrder: 10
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
    defaultSortOrder: 11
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
    defaultSortOrder: 12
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
    defaultSortOrder: 13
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
    defaultSortOrder: 14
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
    defaultSortOrder: 15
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
    defaultSortOrder: 16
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

  return {
    enabled: raw?.enabled !== undefined ? Boolean(raw.enabled) : true,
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
