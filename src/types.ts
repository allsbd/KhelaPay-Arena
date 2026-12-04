export type Language = 'bn' | 'en';
export type ThemeMode = 'light' | 'dark';
export type UserRole = 'user' | 'moderator' | 'finance_admin' | 'super_admin';
export type AccountStatus = 'active' | 'blocked';

export type AdminPermission =
  | 'approve_payments'
  | 'manage_users'
  | 'manage_tournaments'
  | 'manage_games'
  | 'manage_public_panel'
  | 'send_broadcasts'
  | 'reply_support'
  | 'manage_roles'
  | 'view_analytics';

export type PaymentGateway = 'bkash' | 'nagad' | 'rocket' | 'bank_card' | 'wallet';
export type TransactionType =
  | 'deposit'
  | 'withdrawal'
  | 'game_win'
  | 'game_entry'
  | 'tournament_entry'
  | 'tournament_prize'
  | 'bonus'
  | 'refund';
export type TransactionStatus = 'pending' | 'approved' | 'rejected' | 'completed';

export type GameCategory = 'card' | 'partnership' | 'board' | 'puzzle' | 'reflex' | 'stall';

export const ALL_GAME_CATEGORIES: GameCategory[] = [
  'stall',
  'partnership',
  'card',
  'board',
  'puzzle',
  'reflex'
];

export type GameId =
  | 'cards21'
  | 'rummy'
  | 'teen_patti'
  | 'hazari'
  | 'twenty_nine'
  | 'call_bridge'
  | 'spades_partner'
  | 'court_piece'
  | 'mendicot'
  | 'treasure_grid'
  | 'mosaic_2048'
  | 'speed_blitz'
  | 'memory_flip'
  | 'dice_duel'
  | 'color_reflex'
  | 'ludo_arena'
  | 'sholo_guti'
  | 'carrom_clash'
  | 'snakes_ladders'
  | 'ring_toss'
  | 'can_knockdown'
  | 'balloon_dart'
  | 'wheel_fortune'
  | 'cup_shell'
  | 'coin_pusher'
  | 'duck_shoot'
  | 'hammer_bell'
  | 'marble_jar'
  | 'claw_grabber'
  | 'hook_duck'
  | 'whack_mole';

export const ALL_GAME_IDS: GameId[] = [
  'ludo_arena',
  'sholo_guti',
  'carrom_clash',
  'snakes_ladders',
  'twenty_nine',
  'call_bridge',
  'spades_partner',
  'court_piece',
  'mendicot',
  'rummy',
  'teen_patti',
  'hazari',
  'cards21',
  'treasure_grid',
  'mosaic_2048',
  'memory_flip',
  'dice_duel',
  'color_reflex',
  'speed_blitz',
  'ring_toss',
  'can_knockdown',
  'balloon_dart',
  'wheel_fortune',
  'cup_shell',
  'coin_pusher',
  'duck_shoot',
  'hammer_bell',
  'marble_jar',
  'claw_grabber',
  'hook_duck',
  'whack_mole'
];

export type MultiplayerGameId =
  | 'ludo_arena'
  | 'snakes_ladders'
  | 'carrom_clash'
  | 'cards21'
  | 'rummy'
  | 'teen_patti'
  | 'hazari'
  | 'twenty_nine'
  | 'call_bridge'
  | 'spades_partner'
  | 'court_piece'
  | 'mendicot'
  | 'dice_duel'
  | 'sholo_guti';

export const MULTIPLAYER_GAME_CAPS: Record<
  GameId,
  { minPlayers: number; maxPlayers: number; supportsFriends: boolean }
> = {
  ludo_arena: { minPlayers: 2, maxPlayers: 4, supportsFriends: true },
  snakes_ladders: { minPlayers: 2, maxPlayers: 4, supportsFriends: true },
  carrom_clash: { minPlayers: 2, maxPlayers: 4, supportsFriends: true },
  cards21: { minPlayers: 2, maxPlayers: 4, supportsFriends: true },
  rummy: { minPlayers: 2, maxPlayers: 4, supportsFriends: true },
  teen_patti: { minPlayers: 2, maxPlayers: 4, supportsFriends: true },
  hazari: { minPlayers: 2, maxPlayers: 4, supportsFriends: true },
  twenty_nine: { minPlayers: 4, maxPlayers: 4, supportsFriends: true },
  call_bridge: { minPlayers: 4, maxPlayers: 4, supportsFriends: true },
  spades_partner: { minPlayers: 4, maxPlayers: 4, supportsFriends: true },
  court_piece: { minPlayers: 4, maxPlayers: 4, supportsFriends: true },
  mendicot: { minPlayers: 4, maxPlayers: 4, supportsFriends: true },
  dice_duel: { minPlayers: 2, maxPlayers: 4, supportsFriends: true },
  sholo_guti: { minPlayers: 2, maxPlayers: 2, supportsFriends: true },
  treasure_grid: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  mosaic_2048: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  speed_blitz: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  memory_flip: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  color_reflex: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  ring_toss: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  can_knockdown: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  balloon_dart: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  wheel_fortune: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  cup_shell: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  coin_pusher: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  duck_shoot: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  hammer_bell: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  marble_jar: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  claw_grabber: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  hook_duck: { minPlayers: 1, maxPlayers: 1, supportsFriends: false },
  whack_mole: { minPlayers: 1, maxPlayers: 1, supportsFriends: false }
};

export type SeatColor = 'emerald' | 'amber' | 'rose' | 'sky';
export type GameRoomStatus = 'waiting' | 'playing' | 'completed' | 'cancelled';

export interface PlayerDirectoryEntry {
  uid: string;
  username: string;
  usernameLower: string;
  displayName: string;
  displayNameLower: string;
  avatarUrl: string;
  gamesPlayed: number;
  updatedAt?: unknown;
}

export interface GameRoomSeat {
  seatIndex: number;
  uid: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  isBot: boolean;
  color: SeatColor;
  stakeLocked: number;
}

export interface GameRoom {
  id: string;
  roomCode: string;
  gameId: GameId;
  hostUid: string;
  hostUsername: string;
  stake: number;
  maxPlayers: number;
  status: GameRoomStatus;
  invitedUids: string[];
  playerUids: string[];
  seats: GameRoomSeat[];
  totalPot: number;
  commissionRate: number;
  commissionMode: CommissionMode;
  adminCommission: number;
  winnerUid: string;
  winnerUsername: string;
  winnerSeatIndex: number;
  winnerPayout: number;
  turnSeat: number;
  turnSeq: number;
  gameState: Record<string, unknown>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GameRoomCode {
  roomCode: string;
  roomId: string;
  gameId: GameId;
  hostUid: string;
  status: GameRoomStatus;
  createdAt?: unknown;
}

export interface MultiplayerMatchBridge {
  room: GameRoom;
  currentUid: string;
  mySeatIndex: number;
  isHost: boolean;
  onSyncMove: (nextGameState: Record<string, unknown>, nextTurnSeat: number) => Promise<void>;
  onCompleteRoom: (params: {
    winnerSeatIndex: number;
    finalGameState: Record<string, unknown>;
    playerScores?: Record<string, number>;
    note?: string;
  }) => Promise<void>;
  onForfeitRoom: () => Promise<void>;
}

export interface ActiveMatchLaunchParams {
  gameId: GameId;
  stake: number;
  extraStake?: number;
  perDropBet?: number;
  isContinuousDrop?: boolean;
  sessionId: string;
  isPractice: boolean;
  mode: 'bot' | 'friends';
  botCount: number;
}

export type CommissionMode = 'on_profit' | 'on_win_payout' | 'on_stake';

export interface GameControlConfig {
  enabled: boolean;
  deleted?: boolean;
  maintenance: boolean;
  practiceOnly: boolean;
  featured: boolean;
  category?: GameCategory;
  minStake: number;
  maxStake: number;
  payoutMultiplierScale: number;
  adminCommissionPercent: number;
  botWinRatePercent?: number;
  allowCustomStakeInput: boolean;
  customStakePresets: string;
  sortOrder: number;
  customNameEn: string;
  customNameBn: string;
  customDescEn: string;
  customDescBn: string;
  customMetaEn: string;
  customMetaBn: string;
  customImageUrl: string;
  bannerNote: string;
}

export interface GameControlSettings {
  globalMaintenance: boolean;
  globalNotice: string;
  globalCommissionPercent: number;
  globalBotWinRatePercent?: number;
  commissionMode: CommissionMode;
  adminCommissionRecipientUid?: string;
  games: Record<GameId, GameControlConfig>;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface PublicTournamentHighlight {
  titleEn: string;
  titleBn: string;
  poolText: string;
}

export interface PublicPanelSettings {
  brandName: string;
  publicSignInEnabled: boolean;
  maintenanceBannerEnabled: boolean;
  maintenanceBannerTextEn: string;
  maintenanceBannerTextBn: string;
  showCapabilitiesStrip: boolean;
  showGamesSection: boolean;
  showTournamentsSection: boolean;
  showPaymentsSection: boolean;
  showHelpSection: boolean;
  showFooter: boolean;
  showStarterBonus: boolean;
  showBkashBadge: boolean;
  showNagadBadge: boolean;
  showRocketBadge: boolean;
  show2faBadge: boolean;
  heroKickerEn: string;
  heroKickerBn: string;
  heroTitleEn: string;
  heroTitleBn: string;
  heroSubtitleEn: string;
  heroSubtitleBn: string;
  heroPrimaryCtaEn: string;
  heroPrimaryCtaBn: string;
  heroSecondaryCtaEn: string;
  heroSecondaryCtaBn: string;
  heroBannerTagEn: string;
  heroBannerTagBn: string;
  heroBannerTitleEn: string;
  heroBannerTitleBn: string;
  gamesTitleEn: string;
  gamesTitleBn: string;
  gamesSubtitleEn: string;
  gamesSubtitleBn: string;
  paymentsTitleEn: string;
  paymentsTitleBn: string;
  paymentsSubtitleEn: string;
  paymentsSubtitleBn: string;
  helpSubtitleEn: string;
  helpSubtitleBn: string;
  footerNoteEn: string;
  footerNoteBn: string;
  tournamentHighlights: PublicTournamentHighlight[];
  updatedBy: string;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  bio?: string;
  language: Language;
  theme: ThemeMode;
  role: UserRole;
  status: AccountStatus;
  blockReason?: string;
  balance: number;
  lockedBalance: number;
  totalDeposited: number;
  totalWithdrawn: number;
  totalGameWins: number;
  totalTournamentPrizes: number;
  totalReferralBonus: number;
  gamesPlayed: number;
  currentWinStreak: number;
  bestWinStreak: number;
  twoFactorEnabled: boolean;
  lastReadBroadcastMs?: number;
  lastCheckInAt?: unknown;
  checkInStreak?: number;
  referralCode?: string;
  referredBy?: string;
  referredByCode?: string;
  referralCount?: number;
  activeRoomId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const DAILY_CHECKIN_REWARDS = [5, 7, 9, 11, 13, 15, 20] as const;
export const CHECKIN_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const REFERRER_BONUS_BDT = 50;
export const INVITEE_BONUS_BDT = 25;

export interface ReferralRecord {
  id: string;
  referrerUid: string;
  referrerCode: string;
  referrerUsername: string;
  inviteeUid: string;
  inviteeUsername: string;
  referrerBonus: number;
  inviteeBonus: number;
  status: 'completed';
  createdAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  bkashNumber?: string;
  nagadNumber?: string;
  rocketNumber?: string;
  twoFactorSecret?: string;
  twoFactorEnabled: boolean;
  backupCodes?: string[];
  updatedAt?: unknown;
}

export interface AdminRecord {
  uid: string;
  email: string;
  displayName: string;
  role: Exclude<UserRole, 'user'>;
  permissions: AdminPermission[];
  assignedBy: string;
  accumulatedCommission?: number;
  commissionCount?: number;
  lastCommissionAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminCommissionRecord {
  id: string;
  adminUid: string;
  amount: number;
  accumulatedTotal: number;
  sourceType: 'game_session' | 'multiplayer_room' | 'transaction' | 'withdrawal_fee';
  sourceId: string;
  userId: string;
  username: string;
  gameId?: GameId;
  gameTitle?: string;
  ratePercent?: number;
  stake?: number;
  note: string;
  createdAt?: unknown;
}

export interface TransactionRecord {
  txId: string;
  userId: string;
  username: string;
  type: TransactionType;
  amount: number;
  gateway: PaymentGateway;
  accountNumber?: string;
  referenceId: string;
  status: TransactionStatus;
  balanceBefore: number;
  balanceAfter: number;
  commissionRate?: number;
  commissionAmount?: number;
  netAmount?: number;
  note: string;
  reviewedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Tournament {
  id: string;
  title: string;
  titleBn: string;
  gameId: GameId;
  entryFee: number;
  prizePool: number;
  maxParticipants: number;
  participantCount: number;
  status: 'upcoming' | 'live' | 'completed' | 'cancelled';
  startTime: string;
  endTime: string;
  rules: string;
  rulesBn: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TournamentParticipant {
  uid: string;
  tournamentId: string;
  username: string;
  avatarUrl: string;
  bestScore: number;
  matchesPlayed: number;
  prizeAwarded: number;
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface GameSessionRecord {
  id: string;
  userId: string;
  gameId: GameId;
  stake: number;
  payout: number;
  grossPayout?: number;
  adminCommission?: number;
  commissionRate?: number;
  netResult: number;
  score: number;
  outcome: 'win' | 'loss' | 'draw' | 'cashed_out';
  tournamentId?: string;
  roomId?: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  targetUserId: string;
  title: string;
  titleBn: string;
  body: string;
  bodyBn: string;
  category: 'payment' | 'tournament' | 'security' | 'promo' | 'system';
  isRead: boolean;
  createdBy: string;
  createdAt?: unknown;
}

export interface SupportTicket {
  id: string;
  userId: string;
  username: string;
  subject: string;
  category: 'payment' | 'account' | 'tournament' | 'security' | 'other';
  status: 'open' | 'in_progress' | 'resolved';
  lastMessage: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupportMessage {
  id: string;
  ticketId: string;
  ticketOwnerId: string;
  senderId: string;
  senderName: string;
  senderRole: 'user' | 'staff';
  text: string;
  createdAt?: unknown;
}

export interface ActivityLog {
  id: string;
  userId: string;
  username: string;
  action: string;
  details: string;
  severity: 'info' | 'warning' | 'critical';
  createdAt?: unknown;
}

export interface GatewaySettings {
  bkashMerchant: string;
  nagadMerchant: string;
  rocketMerchant: string;
  minDeposit: number;
  minWithdraw: number;
  platformCommissionRate: number;
  maintenanceMode: boolean;
  updatedBy: string;
  updatedAt?: unknown;
}

export type AppView =
  | 'dashboard'
  | 'daily_account'
  | 'games'
  | 'tournaments'
  | 'wallet'
  | 'transactions'
  | 'referral'
  | 'profile'
  | 'support'
  | 'admin';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'allservicebd1178@gmail.com';

export const ROLE_DEFAULT_PERMISSIONS: Record<Exclude<UserRole, 'user'>, AdminPermission[]> = {
  super_admin: [
    'approve_payments',
    'manage_users',
    'manage_tournaments',
    'manage_games',
    'manage_public_panel',
    'send_broadcasts',
    'reply_support',
    'manage_roles',
    'view_analytics'
  ],
  finance_admin: ['approve_payments', 'view_analytics'],
  moderator: [
    'manage_users',
    'manage_tournaments',
    'manage_games',
    'manage_public_panel',
    'send_broadcasts',
    'reply_support',
    'view_analytics'
  ]
};

export const DEFAULT_GAME_CONFIG: GameControlConfig = {
  enabled: true,
  deleted: false,
  maintenance: false,
  practiceOnly: false,
  featured: false,
  category: 'board',
  minStake: 0,
  maxStake: 250,
  payoutMultiplierScale: 1,
  adminCommissionPercent: 5,
  botWinRatePercent: -1,
  allowCustomStakeInput: false,
  customStakePresets: '',
  sortOrder: 10,
  customNameEn: '',
  customNameBn: '',
  customDescEn: '',
  customDescBn: '',
  customMetaEn: '',
  customMetaBn: '',
  customImageUrl: '',
  bannerNote: ''
};

export const DEFAULT_GAME_SETTINGS: GameControlSettings = {
  globalMaintenance: false,
  globalNotice: '',
  globalCommissionPercent: 5,
  globalBotWinRatePercent: 50,
  commissionMode: 'on_profit',
  adminCommissionRecipientUid: '',
  games: {
    ludo_arena: { ...DEFAULT_GAME_CONFIG, category: 'board', featured: true, sortOrder: 1 },
    sholo_guti: { ...DEFAULT_GAME_CONFIG, category: 'board', featured: true, sortOrder: 2 },
    carrom_clash: { ...DEFAULT_GAME_CONFIG, category: 'board', featured: true, sortOrder: 3 },
    snakes_ladders: { ...DEFAULT_GAME_CONFIG, category: 'board', sortOrder: 4 },
    twenty_nine: { ...DEFAULT_GAME_CONFIG, category: 'partnership', featured: true, sortOrder: 5 },
    call_bridge: { ...DEFAULT_GAME_CONFIG, category: 'partnership', featured: true, sortOrder: 6 },
    spades_partner: { ...DEFAULT_GAME_CONFIG, category: 'partnership', featured: true, sortOrder: 7 },
    court_piece: { ...DEFAULT_GAME_CONFIG, category: 'partnership', featured: true, sortOrder: 8 },
    mendicot: { ...DEFAULT_GAME_CONFIG, category: 'partnership', featured: true, sortOrder: 9 },
    rummy: { ...DEFAULT_GAME_CONFIG, category: 'card', featured: true, sortOrder: 10 },
    teen_patti: { ...DEFAULT_GAME_CONFIG, category: 'card', featured: true, sortOrder: 11 },
    hazari: { ...DEFAULT_GAME_CONFIG, category: 'card', featured: true, sortOrder: 12 },
    cards21: { ...DEFAULT_GAME_CONFIG, category: 'card', featured: true, sortOrder: 13 },
    treasure_grid: { ...DEFAULT_GAME_CONFIG, category: 'puzzle', featured: true, sortOrder: 14 },
    mosaic_2048: { ...DEFAULT_GAME_CONFIG, category: 'puzzle', featured: true, sortOrder: 15 },
    memory_flip: { ...DEFAULT_GAME_CONFIG, category: 'puzzle', featured: true, sortOrder: 16 },
    dice_duel: { ...DEFAULT_GAME_CONFIG, category: 'board', sortOrder: 17 },
    color_reflex: { ...DEFAULT_GAME_CONFIG, category: 'reflex', sortOrder: 18 },
    speed_blitz: { ...DEFAULT_GAME_CONFIG, category: 'reflex', sortOrder: 19 },
    ring_toss: { ...DEFAULT_GAME_CONFIG, category: 'stall', featured: true, sortOrder: 20 },
    can_knockdown: { ...DEFAULT_GAME_CONFIG, category: 'stall', featured: true, sortOrder: 21 },
    balloon_dart: { ...DEFAULT_GAME_CONFIG, category: 'stall', featured: true, sortOrder: 22 },
    wheel_fortune: { ...DEFAULT_GAME_CONFIG, category: 'stall', featured: true, sortOrder: 23 },
    cup_shell: { ...DEFAULT_GAME_CONFIG, category: 'stall', featured: true, sortOrder: 24 },
    coin_pusher: { ...DEFAULT_GAME_CONFIG, category: 'stall', featured: true, sortOrder: 25 },
    duck_shoot: { ...DEFAULT_GAME_CONFIG, category: 'stall', sortOrder: 26 },
    hammer_bell: { ...DEFAULT_GAME_CONFIG, category: 'stall', sortOrder: 27 },
    marble_jar: { ...DEFAULT_GAME_CONFIG, category: 'stall', sortOrder: 28 },
    claw_grabber: { ...DEFAULT_GAME_CONFIG, category: 'stall', sortOrder: 29 },
    hook_duck: { ...DEFAULT_GAME_CONFIG, category: 'stall', sortOrder: 30 },
    whack_mole: { ...DEFAULT_GAME_CONFIG, category: 'stall', sortOrder: 31 }
  },
  updatedBy: 'system'
};

export const DEFAULT_PUBLIC_PANEL_SETTINGS: PublicPanelSettings = {
  brandName: 'KhelaPay Arena',
  publicSignInEnabled: true,
  maintenanceBannerEnabled: false,
  maintenanceBannerTextEn: 'Scheduled maintenance is active. Some features may be temporarily limited.',
  maintenanceBannerTextBn: 'প্ল্যাটফর্মে নির্ধারিত রক্ষণাবেক্ষণ কাজ চলছে। কিছু ফিচার সাময়িকভাবে সীমিত থাকতে পারে।',
  showCapabilitiesStrip: true,
  showGamesSection: true,
  showTournamentsSection: true,
  showPaymentsSection: true,
  showHelpSection: true,
  showFooter: true,
  showStarterBonus: true,
  showBkashBadge: true,
  showNagadBadge: true,
  showRocketBadge: true,
  show2faBadge: true,
  heroKickerEn: 'Skill-Based Gaming & Tournament Platform',
  heroKickerBn: 'দক্ষতা-ভিত্তিক গেমিং ও টুর্নামেন্ট প্ল্যাটফর্ম',
  heroTitleEn: 'Play with Skill, Cash Out Fast via bKash & Nagad',
  heroTitleBn: 'দক্ষতার সাথে খেলুন, বিকাশ ও নগদে দ্রুত পেমেন্ট নিন',
  heroSubtitleEn:
    'Competitive browser games, structured tournaments, transparent transaction logs, TOTP two-factor security, and real-time in-app support.',
  heroSubtitleBn:
    'প্রফেশনাল স্কিল গেমস, লাইভ টুর্নামেন্ট, স্বচ্ছ ট্রানজ্যাকশন লেজার, টু-ফ্যাক্টর সিকিউরিটি এবং ২৪/৭ ইন-অ্যাপ সাপোর্ট—সবকিছু এক প্ল্যাটফর্মে।',
  heroPrimaryCtaEn: 'Get Started (৳100 Starter Bonus)',
  heroPrimaryCtaBn: 'এখনই অ্যাকাউন্ট খুলুন (৳১০০ বোনাস)',
  heroSecondaryCtaEn: 'Explore Games',
  heroSecondaryCtaBn: 'লাইভ গেমস দেখুন',
  heroBannerTagEn: 'Active Tournament Pools',
  heroBannerTagBn: 'লাইভ টুর্নামেন্ট প্রাইজ পুল',
  heroBannerTitleEn: 'Daily Skill Cups & Instant Settlement',
  heroBannerTitleBn: 'প্রতিদিন নতুন স্কিল কাপ ও দ্রুত ক্যাশআউট',
  gamesTitleEn: 'Competitive Games & Tournaments',
  gamesTitleBn: 'প্রফেশনাল গেমস ও টুর্নামেন্ট',
  gamesSubtitleEn: 'Every match result and payout is recorded immediately in your wallet and transparent ledger.',
  gamesSubtitleBn: 'প্রতিটি রাউন্ডের ফলাফল এবং পেআউট তাৎক্ষণিকভাবে আপনার ওয়ালেট ও স্বচ্ছ লেজারে সংরক্ষিত হয়।',
  paymentsTitleEn: 'Verified Gateways & Multi-Layer Security',
  paymentsTitleBn: 'নিরাপদ পেমেন্ট ও রিয়েল-টাইম সুরক্ষা',
  paymentsSubtitleEn: 'Merchant TrxID verification for bKash and Nagad paired with TOTP two-factor protection.',
  paymentsSubtitleBn: 'বিকাশ ও নগদ মার্চেন্ট ভেরিফিকেশন, ট্রানজ্যাকশন আইডি ট্র্যাকিং এবং ২এফএ সুরক্ষা।',
  helpSubtitleEn: 'Reach our support team inside the app anytime for payment verification or tournament assistance.',
  helpSubtitleBn: 'যেকোনো ডিপোজিট, উইথড্রয়াল বা টুর্নামেন্ট প্রশ্নে ইন-অ্যাপ লাইভ চ্যাট সাপোর্ট ব্যবহার করুন।',
  footerNoteEn: 'Skill-Based Gaming · Transparent Ledger · 2FA Protected',
  footerNoteBn: 'দক্ষতা-ভিত্তিক গেমিং · স্বচ্ছ লেজার · ২এফএ সুরক্ষা',
  tournamentHighlights: [
    {
      titleEn: 'Dhaka Tile 2048 Championship',
      titleBn: 'ঢাকা টাইল ২০৪৮ চ্যাম্পিয়নশিপ',
      poolText: '৳2,500 Pool'
    },
    {
      titleEn: 'Royal Ludo & Sholo Guti Cup',
      titleBn: 'রয়্যাল লুডু ও ১৬ গুটি কাপ',
      poolText: '৳5,000 Pool'
    },
    {
      titleEn: 'Carrom & Rapid Blitz Sprint',
      titleBn: 'ক্যারম ও র‍্যাপিড ব্লিটজ স্প্রিন্ট',
      poolText: 'Free · ৳1,500 Pool'
    }
  ],
  updatedBy: 'system'
};

export const AVATAR_PRESETS = [
  '/src/assets/images/avatar_champion_pro_1795969517354.jpg',
  'preset:emerald',
  'preset:slate',
  'preset:amber'
];
