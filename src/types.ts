export type Language = 'bn' | 'en';
export type ThemeMode = 'light' | 'dark';
export type UserRole = 'user' | 'moderator' | 'finance_admin' | 'super_admin';
export type AccountStatus = 'active' | 'blocked';

export type AdminPermission =
  | 'approve_payments'
  | 'manage_users'
  | 'manage_tournaments'
  | 'manage_games'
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

export type GameId =
  | 'cards21'
  | 'treasure_grid'
  | 'mosaic_2048'
  | 'speed_blitz'
  | 'memory_flip'
  | 'dice_duel'
  | 'color_reflex';

export const ALL_GAME_IDS: GameId[] = [
  'cards21',
  'treasure_grid',
  'mosaic_2048',
  'speed_blitz',
  'memory_flip',
  'dice_duel',
  'color_reflex'
];

export interface GameControlConfig {
  enabled: boolean;
  maintenance: boolean;
  practiceOnly: boolean;
  featured: boolean;
  minStake: number;
  maxStake: number;
  payoutMultiplierScale: number;
  bannerNote: string;
}

export interface GameControlSettings {
  globalMaintenance: boolean;
  globalNotice: string;
  games: Record<GameId, GameControlConfig>;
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
  twoFactorEnabled: boolean;
  lastReadBroadcastMs?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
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
  createdAt?: unknown;
  updatedAt?: unknown;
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
  netResult: number;
  score: number;
  outcome: 'win' | 'loss' | 'draw' | 'cashed_out';
  tournamentId?: string;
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
  maintenanceMode: boolean;
  updatedBy: string;
  updatedAt?: unknown;
}

export type AppView =
  | 'dashboard'
  | 'games'
  | 'tournaments'
  | 'wallet'
  | 'transactions'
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
    'send_broadcasts',
    'reply_support',
    'view_analytics'
  ]
};

export const DEFAULT_GAME_CONFIG: GameControlConfig = {
  enabled: true,
  maintenance: false,
  practiceOnly: false,
  featured: false,
  minStake: 0,
  maxStake: 250,
  payoutMultiplierScale: 1,
  bannerNote: ''
};

export const DEFAULT_GAME_SETTINGS: GameControlSettings = {
  globalMaintenance: false,
  globalNotice: '',
  games: {
    cards21: { ...DEFAULT_GAME_CONFIG, featured: true },
    treasure_grid: { ...DEFAULT_GAME_CONFIG, featured: true },
    mosaic_2048: { ...DEFAULT_GAME_CONFIG, featured: true },
    speed_blitz: { ...DEFAULT_GAME_CONFIG },
    memory_flip: { ...DEFAULT_GAME_CONFIG, featured: true },
    dice_duel: { ...DEFAULT_GAME_CONFIG },
    color_reflex: { ...DEFAULT_GAME_CONFIG }
  },
  updatedBy: 'system'
};

export const AVATAR_PRESETS = [
  '/src/assets/images/avatar_champion_pro_1795969517354.jpg',
  'preset:emerald',
  'preset:slate',
  'preset:amber'
];
