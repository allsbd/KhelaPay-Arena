import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  where
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ActivityLog,
  AdminCommissionRecord,
  AdminPermission,
  AdminRecord,
  ALL_GAME_CATEGORIES,
  ALL_GAME_IDS,
  CommissionMode,
  DEFAULT_GAME_CONFIG,
  DEFAULT_GAME_SETTINGS,
  DEFAULT_PUBLIC_PANEL_SETTINGS,
  GameCategory,
  GameControlConfig,
  GameControlSettings,
  GameId,
  GameRoom,
  GameSessionRecord,
  GatewaySettings,
  Language,
  PublicPanelSettings,
  ROLE_DEFAULT_PERMISSIONS,
  SupportMessage,
  SupportTicket,
  Tournament,
  TransactionRecord,
  UserPrivateInfo,
  UserProfile,
  UserRole
} from '../types';
import { useT } from '../i18n/translations';
import {
  adminAssignRole,
  adminCancelMultiplayerRoom,
  adminCreateTournament,
  adminDeleteSupportTicket,
  adminDeleteTournament,
  adminDistributeTournamentPrizes,
  adminReviewTransaction,
  adminSaveGameSettings,
  adminSaveGatewaySettings,
  adminSavePublicSettings,
  adminSendNotification,
  adminToggleUserBlock,
  adminUpdateTicketStatus,
  adminUpdateTournament,
  adminUpdateTransaction,
  adminUpdateUserProfile,
  fetchUserEmailForAdmin,
  fetchUserPrivateInfoForAdmin,
  listenToAdminCommissions,
  sendSupportMessage,
  subscribeAllGameRooms,
  syncAndReconcileAdminCommission
} from '../services/firestoreService';
import { downloadCsv } from '../utils/exportCsv';
import {
  formatCompactBdt,
  formatCurrencyBdt,
  formatLocalizedDate,
  formatRelativeTimeAgo,
  getLocale
} from '../utils/formatters';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { extractTimestampMillis } from '../utils/offlineCache';
import { AvatarDisplay } from './AvatarDisplay';
import { AdminTrendsChart } from './AdminTrendsChart';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  GAME_CATALOG,
  GAME_CATEGORY_LABELS,
  mergeGameSettings,
  sanitizeGameControlConfig
} from '../utils/gameCatalog';
import {
  clampBotWinRate,
  isBotCapableGame
} from '../utils/botWinRate';
import {
  BarChart3,
  BellRing,
  Bot,
  Check,
  ChevronDown,
  Clock,
  Coins,
  Download,
  Eye,
  FileSpreadsheet,
  Gamepad2,
  Globe,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Pencil,
  Percent,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Settings,
  Shield,
  SlidersHorizontal,
  Swords,
  Trash2,
  TrendingUp,
  Trophy,
  Unlock,
  Users,
  Wallet,
  WifiOff,
  X
} from 'lucide-react';

const AUTO_REFRESH_INTERVAL_SEC = 30;

interface AdminPanelViewProps {
  currentUser: UserProfile;
  adminRecord: AdminRecord;
  tournaments: Tournament[];
  gatewaySettings: GatewaySettings;
  gameSettings: GameControlSettings;
  publicSettings: PublicPanelSettings;
  lang: Language;
  onNotifyToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onSystemSettingsSynced?: (synced: {
    gatewaySettings?: GatewaySettings;
    gameSettings?: GameControlSettings;
    publicSettings?: PublicPanelSettings;
    tournaments?: Tournament[];
  }) => void;
}

type AdminTab =
  | 'analytics'
  | 'payments'
  | 'users'
  | 'games'
  | 'public_panel'
  | 'tournaments'
  | 'notifications'
  | 'support'
  | 'roles'
  | 'settings';

const ALL_PERMISSIONS: AdminPermission[] = [
  'approve_payments',
  'manage_users',
  'manage_games',
  'manage_public_panel',
  'manage_tournaments',
  'send_broadcasts',
  'reply_support',
  'manage_roles',
  'view_analytics'
];

interface VolumeBarDatum {
  key: string;
  label: string;
  value: number;
  count: number;
  sharePct: number;
  latestTxMs: number;
  reportDateMs: number;
  color: string;
}

interface VolumeBarTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: VolumeBarDatum }>;
  lang: Language;
}

const VolumeOverviewTooltip: React.FC<VolumeBarTooltipProps> = ({ active, payload, lang }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  const locale = getLocale(lang);
  const dateContext =
    item.latestTxMs > 0
      ? formatLocalizedDate(item.latestTxMs, lang, 'datetime')
      : formatLocalizedDate(item.reportDateMs, lang, 'full');
  const dateCaption =
    item.latestTxMs > 0
      ? lang === 'bn'
        ? 'সর্বশেষ লেনদেন'
        : 'Latest Tx'
      : lang === 'bn'
      ? 'রিপোর্ট তারিখ'
      : 'As of';

  return (
    <div className="min-w-[220px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm px-3.5 py-3 shadow-xl text-xs">
      <div className="pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
          <span
            className="w-2.5 h-2.5 rounded-sm inline-block shrink-0"
            style={{ backgroundColor: item.color }}
          />
          <span>{item.label}</span>
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
          {dateCaption}: {dateContext}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-6">
          <span className="text-slate-600 dark:text-slate-300">
            {lang === 'bn' ? 'মোট পরিমাণ' : 'Total Amount'}
          </span>
          <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
            {formatCurrencyBdt(item.value, lang, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2
            })}
          </span>
        </div>
        <div className="flex items-center justify-between gap-6 text-[11px] text-slate-500 dark:text-slate-400">
          <span>{lang === 'bn' ? 'লেনদেন সংখ্যা' : 'Transactions'}</span>
          <span className="font-mono tabular-nums">{item.count.toLocaleString(locale)}</span>
        </div>
        <div className="flex items-center justify-between gap-6 text-[11px] text-slate-500 dark:text-slate-400">
          <span>{lang === 'bn' ? 'মোট ভলিউমের অংশ' : 'Volume Share'}</span>
          <span className="font-mono tabular-nums">
            {item.sharePct.toLocaleString(locale, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1
            })}
            %
          </span>
        </div>
      </div>
    </div>
  );
};

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  currentUser,
  adminRecord,
  tournaments,
  gatewaySettings,
  gameSettings,
  publicSettings,
  lang,
  onNotifyToast,
  onSystemSettingsSynced
}) => {
  const t = useT(lang);
  const isOnline = useOnlineStatus();
  const hasPerm = (p: AdminPermission) =>
    adminRecord.role === 'super_admin' || adminRecord.permissions.includes(p);

  const [activeTab, setActiveTab] = useState<AdminTab>(() => {
    if (hasPerm('view_analytics')) return 'analytics';
    if (hasPerm('approve_payments')) return 'payments';
    if (hasPerm('manage_games')) return 'games';
    if (hasPerm('manage_users')) return 'users';
    return 'support';
  });

  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allTx, setAllTx] = useState<TransactionRecord[]>([]);
  const [thirtyDayTx, setThirtyDayTx] = useState<TransactionRecord[]>([]);
  const [trendsUsersLoading, setTrendsUsersLoading] = useState(true);
  const [trendsTxLoading, setTrendsTxLoading] = useState(true);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [allTickets, setAllTickets] = useState<SupportTicket[]>([]);
  const [adminRecords, setAdminRecords] = useState<AdminRecord[]>([]);
  const [gameSessions, setGameSessions] = useState<GameSessionRecord[]>([]);
  const [allRooms, setAllRooms] = useState<GameRoom[]>([]);
  const [cancellingRoomId, setCancellingRoomId] = useState<string | null>(null);
  const [commissionLogs, setCommissionLogs] = useState<AdminCommissionRecord[]>([]);
  const [isCommissionLedgerOpen, setIsCommissionLedgerOpen] = useState(false);
  const [isReconcilingCommissions, setIsReconcilingCommissions] = useState(false);
  const [commFilterSource, setCommFilterSource] = useState<
    'all' | 'game_session' | 'multiplayer_room' | 'transaction' | 'withdrawal_fee'
  >('all');
  const [commSearchTerm, setCommSearchTerm] = useState('');
  const commissionOwnerUid = gameSettings.adminCommissionRecipientUid?.trim() || adminRecord.uid;

  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = localStorage.getItem('kp_admin_auto_refresh');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [autoCountdown, setAutoCountdown] = useState(AUTO_REFRESH_INTERVAL_SEC);
  const [clockTickMs, setClockTickMs] = useState(() => Date.now());
  const refreshInFlightRef = useRef(false);

  // Payment filter & edit modal
  const [txStatusFilter, setTxStatusFilter] = useState<'pending' | 'all'>('pending');
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [txEditTarget, setTxEditTarget] = useState<TransactionRecord | null>(null);
  const [txEditStatus, setTxEditStatus] = useState<TransactionRecord['status']>('completed');
  const [txEditNote, setTxEditNote] = useState('');
  const [savingTxEdit, setSavingTxEdit] = useState(false);

  // Block & Full User Inspect/Edit modal state
  const [blockTarget, setBlockTarget] = useState<UserProfile | null>(null);
  const [blockReason, setBlockReason] = useState('');
  const [selectedActivityUser, setSelectedActivityUser] = useState<string>('all');
  const [userInspectTarget, setUserInspectTarget] = useState<UserProfile | null>(null);
  const [userPrivateInfo, setUserPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [loadingUserPrivate, setLoadingUserPrivate] = useState(false);
  const [savingUserEdit, setSavingUserEdit] = useState(false);
  const [userEditDraft, setUserEditDraft] = useState({
    displayName: '',
    username: '',
    bio: '',
    balance: '0',
    lockedBalance: '0',
    status: 'active' as 'active' | 'blocked',
    blockReason: '',
    activeRoomId: ''
  });

  // Tournament Edit modal state
  const [cupEditTarget, setCupEditTarget] = useState<Tournament | null>(null);
  const [savingCupEdit, setSavingCupEdit] = useState(false);
  const [cupEditDraft, setCupEditDraft] = useState({
    title: '',
    titleBn: '',
    gameId: 'mosaic_2048' as GameId,
    entryFee: '25',
    prizePool: '2500',
    maxParticipants: '100',
    status: 'live' as Tournament['status'],
    rules: '',
    rulesBn: ''
  });

  // Broadcast form
  const [notifTarget, setNotifTarget] = useState<string>('ALL');
  const [notifCategory, setNotifCategory] = useState<'payment' | 'tournament' | 'security' | 'promo' | 'system'>('promo');
  const [notifTitleEn, setNotifTitleEn] = useState('');
  const [notifTitleBn, setNotifTitleBn] = useState('');
  const [notifBodyEn, setNotifBodyEn] = useState('');
  const [notifBodyBn, setNotifBodyBn] = useState('');

  // Support chat state
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [ticketMessages, setTicketMessages] = useState<SupportMessage[]>([]);
  const [staffReply, setStaffReply] = useState('');

  // Role editor state
  const [roleModalUser, setRoleModalUser] = useState<UserProfile | null>(null);
  const [roleTargetEmail, setRoleTargetEmail] = useState('');
  const [roleDraft, setRoleDraft] = useState<UserRole>('moderator');
  const [permsDraft, setPermsDraft] = useState<AdminPermission[]>(ROLE_DEFAULT_PERMISSIONS.moderator);

  // Tournament creation form
  const [cupTitleEn, setCupTitleEn] = useState('');
  const [cupTitleBn, setCupTitleBn] = useState('');
  const [cupGame, setCupGame] = useState<GameId>('mosaic_2048');
  const [cupEntry, setCupEntry] = useState('25');
  const [cupPrize, setCupPrize] = useState('2500');
  const [cupMax, setCupMax] = useState('100');

  // Gateway config form
  type LiveSaveStatus = 'idle' | 'saving' | 'saved' | 'error';

  const [gwForm, setGwForm] = useState({
    bkashMerchant: gatewaySettings.bkashMerchant,
    nagadMerchant: gatewaySettings.nagadMerchant,
    rocketMerchant: gatewaySettings.rocketMerchant,
    minDeposit: String(gatewaySettings.minDeposit),
    minWithdraw: String(gatewaySettings.minWithdraw),
    platformCommissionRate: String(gatewaySettings.platformCommissionRate ?? 0),
    maintenanceMode: gatewaySettings.maintenanceMode
  });
  const [gwSaveStatus, setGwSaveStatus] = useState<LiveSaveStatus>('idle');
  const gwDebounceRef = useRef<number | null>(null);
  const gwLocalGuardUntilRef = useRef<number>(0);
  const gwLatestRef = useRef(gwForm);
  gwLatestRef.current = gwForm;

  useEffect(() => {
    if (Date.now() < gwLocalGuardUntilRef.current || gwDebounceRef.current) return;
    setGwForm({
      bkashMerchant: gatewaySettings.bkashMerchant,
      nagadMerchant: gatewaySettings.nagadMerchant,
      rocketMerchant: gatewaySettings.rocketMerchant,
      minDeposit: String(gatewaySettings.minDeposit),
      minWithdraw: String(gatewaySettings.minWithdraw),
      platformCommissionRate: String(gatewaySettings.platformCommissionRate ?? 0),
      maintenanceMode: gatewaySettings.maintenanceMode
    });
  }, [gatewaySettings]);

  // Game controls form
  const [gameForm, setGameForm] = useState<{
    globalMaintenance: boolean;
    globalNotice: string;
    globalCommissionPercent: number;
    globalBotWinRatePercent: number;
    commissionMode: CommissionMode;
    adminCommissionRecipientUid?: string;
    games: Record<GameId, GameControlConfig>;
  }>(() => {
    const merged = mergeGameSettings(gameSettings);
    return {
      globalMaintenance: merged.globalMaintenance,
      globalNotice: merged.globalNotice,
      globalCommissionPercent: merged.globalCommissionPercent,
      globalBotWinRatePercent: clampBotWinRate(merged.globalBotWinRatePercent ?? 50),
      commissionMode: merged.commissionMode,
      adminCommissionRecipientUid: merged.adminCommissionRecipientUid || '',
      games: merged.games
    };
  });
  const [savingGames, setSavingGames] = useState(false);
  const [gameSaveStatus, setGameSaveStatus] = useState<LiveSaveStatus>('idle');
  const [expandedGameIds, setExpandedGameIds] = useState<Partial<Record<GameId, boolean>>>({});
  const [failedGameIcons, setFailedGameIcons] = useState<Record<string, boolean>>({});
  const [gameDeleteTarget, setGameDeleteTarget] = useState<GameId | null>(null);
  const [deletingGame, setDeletingGame] = useState(false);
  const gameDebounceRef = useRef<number | null>(null);
  const gameLocalGuardUntilRef = useRef<number>(0);
  const gameLatestRef = useRef(gameForm);
  gameLatestRef.current = gameForm;

  const activeGameIds = ALL_GAME_IDS.filter((gId) => !gameForm.games[gId]?.deleted);

  useEffect(() => {
    if (Date.now() < gameLocalGuardUntilRef.current || gameDebounceRef.current) return;
    const merged = mergeGameSettings(gameSettings);
    setGameForm({
      globalMaintenance: merged.globalMaintenance,
      globalNotice: merged.globalNotice,
      globalCommissionPercent: merged.globalCommissionPercent,
      globalBotWinRatePercent: clampBotWinRate(merged.globalBotWinRatePercent ?? 50),
      commissionMode: merged.commissionMode,
      adminCommissionRecipientUid: merged.adminCommissionRecipientUid || '',
      games: merged.games
    });
  }, [gameSettings]);

  useEffect(() => {
    if (gameForm.games[cupGame]?.deleted && activeGameIds.length > 0) {
      setCupGame(activeGameIds[0]);
    }
  }, [activeGameIds, cupGame, gameForm.games]);

  // Public landing panel form
  const [publicForm, setPublicForm] = useState<Omit<PublicPanelSettings, 'updatedBy' | 'updatedAt'>>(() => {
    const { updatedBy: _u, updatedAt: _t, ...rest } = publicSettings;
    return rest;
  });
  const [savingPublic, setSavingPublic] = useState(false);
  const [publicSaveStatus, setPublicSaveStatus] = useState<LiveSaveStatus>('idle');
  const publicDebounceRef = useRef<number | null>(null);
  const publicLocalGuardUntilRef = useRef<number>(0);
  const publicLatestRef = useRef(publicForm);
  publicLatestRef.current = publicForm;

  useEffect(() => {
    if (Date.now() < publicLocalGuardUntilRef.current || publicDebounceRef.current) return;
    const { updatedBy: _u, updatedAt: _t, ...rest } = publicSettings;
    setPublicForm(rest);
  }, [publicSettings]);

  const [finalizingCupId, setFinalizingCupId] = useState<string | null>(null);
  const [unblockingUid, setUnblockingUid] = useState<string | null>(null);

  // Real-time listeners for Admin Console
  useEffect(() => {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setHours(0, 0, 0, 0);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);

    const markSynced = () => {
      setLastUpdatedAt(Date.now());
      setSyncError(false);
    };

    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        setAllUsers(snap.docs.map((d) => d.data() as UserProfile));
        setTrendsUsersLoading(false);
        markSynced();
      },
      (err) => {
        setTrendsUsersLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'users');
      }
    );
    const unsubTx = onSnapshot(
      query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        setAllTx(snap.docs.map((d) => d.data() as TransactionRecord));
        markSynced();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
    );
    const unsubAnalyticsTx = onSnapshot(
      query(
        collection(db, 'transactions'),
        where('createdAt', '>=', Timestamp.fromDate(thirtyDaysAgo)),
        orderBy('createdAt', 'desc'),
        limit(2000)
      ),
      (snap) => {
        setThirtyDayTx(snap.docs.map((d) => d.data() as TransactionRecord));
        setTrendsTxLoading(false);
        markSynced();
      },
      (err) => {
        setTrendsTxLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'transactions');
      }
    );
    const unsubLogs = onSnapshot(
      query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => {
        setActivityLogs(snap.docs.map((d) => d.data() as ActivityLog));
        markSynced();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'activityLogs')
    );
    const canListSupport =
      adminRecord.role === 'super_admin' || adminRecord.role === 'moderator';
    const unsubTickets = canListSupport
      ? onSnapshot(
          query(collection(db, 'supportTickets'), orderBy('updatedAt', 'desc'), limit(60)),
          (snap) => {
            setAllTickets(snap.docs.map((d) => d.data() as SupportTicket));
            markSynced();
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'supportTickets')
        )
      : () => {};
    const unsubAdmins = onSnapshot(
      collection(db, 'admins'),
      (snap) => {
        setAdminRecords(snap.docs.map((d) => d.data() as AdminRecord));
        markSynced();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'admins')
    );
    const unsubSessions = onSnapshot(
      query(collection(db, 'gameSessions'), orderBy('createdAt', 'desc'), limit(200)),
      (snap) => {
        setGameSessions(snap.docs.map((d) => d.data() as GameSessionRecord));
        markSynced();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'gameSessions')
    );
    const unsubCommissions = listenToAdminCommissions(
      commissionOwnerUid,
      (logs) => {
        setCommissionLogs(logs);
        markSynced();
      },
      (err) => {
        console.warn('Commissions sub-collection listener notice:', err);
      }
    );
    const unsubRooms = subscribeAllGameRooms((rooms) => {
      setAllRooms(rooms);
      markSynced();
    });

    return () => {
      unsubUsers();
      unsubTx();
      unsubAnalyticsTx();
      unsubLogs();
      unsubTickets();
      unsubAdmins();
      unsubSessions();
      unsubCommissions();
      unsubRooms();
    };
  }, [adminRecord.role, commissionOwnerUid]);

  useEffect(() => {
    setLastUpdatedAt((prev) => (prev === null ? prev : Date.now()));
  }, [gatewaySettings, gameSettings, publicSettings, tournaments]);

  const handleSyncNow = useCallback(
    async (isAuto = false) => {
      if (!isOnline) {
        if (!isAuto) {
          onNotifyToast(t.admin.sync.offlineNotice, 'error');
        }
        return;
      }
      if (refreshInFlightRef.current) return;

      refreshInFlightRef.current = true;
      setIsRefreshing(true);

      try {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setHours(0, 0, 0, 0);
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);

        const canListSupport =
          adminRecord.role === 'super_admin' || adminRecord.role === 'moderator';

        const [
          usersRes,
          txRes,
          analyticsTxRes,
          logsRes,
          adminsRes,
          sessionsRes,
          ticketsRes,
          tournamentsRes,
          gatewayRes,
          gameCfgRes,
          publicCfgRes
        ] = await Promise.allSettled([
          getDocsFromServer(collection(db, 'users')),
          getDocsFromServer(
            query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(150))
          ),
          getDocsFromServer(
            query(
              collection(db, 'transactions'),
              where('createdAt', '>=', Timestamp.fromDate(thirtyDaysAgo)),
              orderBy('createdAt', 'desc'),
              limit(2000)
            )
          ),
          getDocsFromServer(
            query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(100))
          ),
          getDocsFromServer(collection(db, 'admins')),
          getDocsFromServer(
            query(collection(db, 'gameSessions'), orderBy('createdAt', 'desc'), limit(200))
          ),
          canListSupport
            ? getDocsFromServer(
                query(collection(db, 'supportTickets'), orderBy('updatedAt', 'desc'), limit(60))
              )
            : Promise.resolve(null),
          getDocsFromServer(
            query(collection(db, 'tournaments'), orderBy('createdAt', 'desc'), limit(30))
          ),
          getDocFromServer(doc(db, 'systemConfig', 'gatewaySettings')),
          getDocFromServer(doc(db, 'systemConfig', 'gameSettings')),
          getDocFromServer(doc(db, 'systemConfig', 'publicSettings'))
        ]);

        let fulfilledCount = 0;

        if (usersRes.status === 'fulfilled') {
          setAllUsers(usersRes.value.docs.map((d) => d.data() as UserProfile));
          setTrendsUsersLoading(false);
          fulfilledCount += 1;
        }
        if (txRes.status === 'fulfilled') {
          setAllTx(txRes.value.docs.map((d) => d.data() as TransactionRecord));
          fulfilledCount += 1;
        }
        if (analyticsTxRes.status === 'fulfilled') {
          setThirtyDayTx(analyticsTxRes.value.docs.map((d) => d.data() as TransactionRecord));
          setTrendsTxLoading(false);
          fulfilledCount += 1;
        }
        if (logsRes.status === 'fulfilled') {
          setActivityLogs(logsRes.value.docs.map((d) => d.data() as ActivityLog));
          fulfilledCount += 1;
        }
        if (adminsRes.status === 'fulfilled') {
          setAdminRecords(adminsRes.value.docs.map((d) => d.data() as AdminRecord));
          fulfilledCount += 1;
        }
        if (sessionsRes.status === 'fulfilled') {
          setGameSessions(sessionsRes.value.docs.map((d) => d.data() as GameSessionRecord));
          fulfilledCount += 1;
        }
        if (ticketsRes.status === 'fulfilled' && ticketsRes.value) {
          setAllTickets(ticketsRes.value.docs.map((d) => d.data() as SupportTicket));
          fulfilledCount += 1;
        }

        const syncedSystem: {
          gatewaySettings?: GatewaySettings;
          gameSettings?: GameControlSettings;
          publicSettings?: PublicPanelSettings;
          tournaments?: Tournament[];
        } = {};

        if (tournamentsRes.status === 'fulfilled') {
          syncedSystem.tournaments = tournamentsRes.value.docs.map((d) => d.data() as Tournament);
          fulfilledCount += 1;
        }
        if (gatewayRes.status === 'fulfilled' && gatewayRes.value.exists()) {
          const rawGw = gatewayRes.value.data() as Partial<GatewaySettings>;
          const nextGw: GatewaySettings = {
            bkashMerchant: rawGw.bkashMerchant || '01711-009988',
            nagadMerchant: rawGw.nagadMerchant || '01811-223344',
            rocketMerchant: rawGw.rocketMerchant || '01911-556677',
            minDeposit: typeof rawGw.minDeposit === 'number' ? rawGw.minDeposit : 50,
            minWithdraw: typeof rawGw.minWithdraw === 'number' ? rawGw.minWithdraw : 100,
            platformCommissionRate:
              typeof rawGw.platformCommissionRate === 'number' ? rawGw.platformCommissionRate : 0,
            maintenanceMode: Boolean(rawGw.maintenanceMode),
            updatedBy: rawGw.updatedBy || 'system',
            updatedAt: rawGw.updatedAt
          };
          syncedSystem.gatewaySettings = nextGw;
          if (!isAuto) {
            setGwForm({
              bkashMerchant: nextGw.bkashMerchant,
              nagadMerchant: nextGw.nagadMerchant,
              rocketMerchant: nextGw.rocketMerchant,
              minDeposit: String(nextGw.minDeposit),
              minWithdraw: String(nextGw.minWithdraw),
              platformCommissionRate: String(nextGw.platformCommissionRate),
              maintenanceMode: nextGw.maintenanceMode
            });
          }
          fulfilledCount += 1;
        }
        if (gameCfgRes.status === 'fulfilled' && gameCfgRes.value.exists()) {
          const nextGameCfg = mergeGameSettings(
            gameCfgRes.value.data() as Partial<GameControlSettings>
          );
          syncedSystem.gameSettings = nextGameCfg;
          if (!isAuto) {
            setGameForm({
              globalMaintenance: nextGameCfg.globalMaintenance,
              globalNotice: nextGameCfg.globalNotice,
              globalCommissionPercent: nextGameCfg.globalCommissionPercent,
              globalBotWinRatePercent: clampBotWinRate(nextGameCfg.globalBotWinRatePercent ?? 50),
              commissionMode: nextGameCfg.commissionMode,
              adminCommissionRecipientUid: nextGameCfg.adminCommissionRecipientUid || '',
              games: nextGameCfg.games
            });
          }
          fulfilledCount += 1;
        }
        if (publicCfgRes.status === 'fulfilled' && publicCfgRes.value.exists()) {
          const nextPub: PublicPanelSettings = {
            ...DEFAULT_PUBLIC_PANEL_SETTINGS,
            ...(publicCfgRes.value.data() as Partial<PublicPanelSettings>)
          };
          syncedSystem.publicSettings = nextPub;
          if (!isAuto) {
            const { updatedBy: _u, updatedAt: _t, ...rest } = nextPub;
            setPublicForm(rest);
          }
          fulfilledCount += 1;
        }

        if (fulfilledCount === 0) {
          throw new Error('All server sync requests failed');
        }

        if (onSystemSettingsSynced) {
          onSystemSettingsSynced(syncedSystem);
        }

        const nowMs = Date.now();
        setLastUpdatedAt(nowMs);
        setClockTickMs(nowMs);
        setSyncError(false);
        setAutoCountdown(AUTO_REFRESH_INTERVAL_SEC);

        if (!isAuto) {
          onNotifyToast(t.admin.sync.syncedToast, 'success');
        }
      } catch {
        setSyncError(true);
        if (!isAuto) {
          onNotifyToast(t.admin.sync.syncErrorToast, 'error');
        }
      } finally {
        refreshInFlightRef.current = false;
        setIsRefreshing(false);
      }
    },
    [adminRecord.role, isOnline, onNotifyToast, onSystemSettingsSynced, t.admin.sync]
  );

  const handleToggleAutoRefresh = () => {
    setAutoRefreshEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('kp_admin_auto_refresh', String(next));
      } catch {
        // Ignore storage error
      }
      if (next) {
        setAutoCountdown(AUTO_REFRESH_INTERVAL_SEC);
      }
      return next;
    });
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockTickMs(Date.now());
      if (autoRefreshEnabled && isOnline && !refreshInFlightRef.current) {
        setAutoCountdown((prev) => {
          if (prev <= 1) {
            handleSyncNow(true);
            return AUTO_REFRESH_INTERVAL_SEC;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [autoRefreshEnabled, isOnline, handleSyncNow]);

  useEffect(() => {
    if (!selectedTicket) {
      setTicketMessages([]);
      return;
    }
    const q = query(
      collection(db, 'supportTickets', selectedTicket.id, 'messages'),
      orderBy('createdAt', 'asc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => setTicketMessages(snap.docs.map((d) => d.data() as SupportMessage)),
      (err) => handleFirestoreError(err, OperationType.LIST, `supportTickets/${selectedTicket.id}/messages`)
    );
    return () => unsub();
  }, [selectedTicket?.id]);

  // Analytics Computations
  const depositTxs = allTx.filter((tx) => tx.type === 'deposit' && tx.status === 'approved');
  const withdrawalTxs = allTx.filter((tx) => tx.type === 'withdrawal' && tx.status === 'approved');
  const entryTxs = allTx.filter((tx) => tx.type === 'game_entry' || tx.type === 'tournament_entry');
  const payoutTxs = allTx.filter((tx) => tx.type === 'game_win' || tx.type === 'tournament_prize');

  const totalDeposits = depositTxs.reduce((s, tx) => s + tx.amount, 0);
  const totalWithdrawals = withdrawalTxs.reduce((s, tx) => s + tx.amount, 0);
  const totalGameEntries = entryTxs.reduce((s, tx) => s + tx.amount, 0);
  const totalPayouts = payoutTxs.reduce((s, tx) => s + tx.amount, 0);
  const totalAdminCommission = gameSessions.reduce((s, gs) => s + (gs.adminCommission || 0), 0);
  const totalArenaStaked = gameSessions.reduce((s, gs) => s + gs.stake, 0);
  const totalArenaPaid = gameSessions.reduce((s, gs) => s + gs.payout, 0);

  const activeAdminDoc =
    adminRecords.find((a) => a.uid === commissionOwnerUid) ||
    adminRecords.find((a) => a.uid === adminRecord.uid) ||
    adminRecord;
  const accumulatedFromDoc = Number(activeAdminDoc.accumulatedCommission || 0);
  const totalFromLogs = commissionLogs.reduce((sum, c) => sum + (c.amount || 0), 0);
  const totalCollectedCommission = Math.max(
    accumulatedFromDoc,
    totalFromLogs,
    totalAdminCommission
  );
  const totalCommissionCount =
    activeAdminDoc.commissionCount ??
    Math.max(
      commissionLogs.length,
      gameSessions.filter((gs) => (gs.adminCommission || 0) > 0).length
    );

  const soloGameCommissions = commissionLogs
    .filter((c) => c.sourceType === 'game_session')
    .reduce((s, c) => s + c.amount, 0);
  const multiplayerCommissions = commissionLogs
    .filter((c) => c.sourceType === 'multiplayer_room')
    .reduce((s, c) => s + c.amount, 0);
  const transactionCommissions = commissionLogs
    .filter((c) => c.sourceType === 'transaction' || c.sourceType === 'withdrawal_fee')
    .reduce((s, c) => s + c.amount, 0);

  const pendingRequests = allTx.filter(
    (tx) => tx.status === 'pending' && (tx.type === 'deposit' || tx.type === 'withdrawal')
  );

  const getLatestTxMillis = (list: TransactionRecord[]) =>
    list.reduce((maxMs, tx) => Math.max(maxMs, extractTimestampMillis(tx.createdAt)), 0);

  const totalOverviewVolume = totalDeposits + totalWithdrawals + totalGameEntries + totalPayouts;
  const nowReportMs = lastUpdatedAt ?? clockTickMs;

  const chartSeries: VolumeBarDatum[] = [
    {
      key: 'deposits',
      label: lang === 'bn' ? 'ডিপোজিট' : 'Deposits',
      value: totalDeposits,
      count: depositTxs.length,
      sharePct: totalOverviewVolume > 0 ? (totalDeposits / totalOverviewVolume) * 100 : 0,
      latestTxMs: getLatestTxMillis(depositTxs),
      reportDateMs: nowReportMs,
      color: '#059669'
    },
    {
      key: 'withdrawals',
      label: lang === 'bn' ? 'উইথড্রয়াল' : 'Withdrawals',
      value: totalWithdrawals,
      count: withdrawalTxs.length,
      sharePct: totalOverviewVolume > 0 ? (totalWithdrawals / totalOverviewVolume) * 100 : 0,
      latestTxMs: getLatestTxMillis(withdrawalTxs),
      reportDateMs: nowReportMs,
      color: '#d97706'
    },
    {
      key: 'entries',
      label: lang === 'bn' ? 'গেম এন্ট্রি' : 'Entries',
      value: totalGameEntries,
      count: entryTxs.length,
      sharePct: totalOverviewVolume > 0 ? (totalGameEntries / totalOverviewVolume) * 100 : 0,
      latestTxMs: getLatestTxMillis(entryTxs),
      reportDateMs: nowReportMs,
      color: '#475569'
    },
    {
      key: 'payouts',
      label: lang === 'bn' ? 'পেআউট' : 'Payouts',
      value: totalPayouts,
      count: payoutTxs.length,
      sharePct: totalOverviewVolume > 0 ? (totalPayouts / totalOverviewVolume) * 100 : 0,
      latestTxMs: getLatestTxMillis(payoutTxs),
      reportDateMs: nowReportMs,
      color: '#0ea5e9'
    }
  ];

  const handleReviewTx = async (tx: TransactionRecord, decision: 'approved' | 'rejected') => {
    setReviewingId(tx.txId);
    try {
      await adminReviewTransaction(
        tx,
        decision,
        currentUser.uid,
        `${decision} by ${adminRecord.role} (${currentUser.username})`
      );
      onNotifyToast(
        `${tx.type} ৳${tx.amount} ${decision}!`,
        decision === 'approved' ? 'success' : 'info'
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Action failed', 'error');
    } finally {
      setReviewingId(null);
    }
  };

  const handleConfirmBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockTarget) return;
    try {
      await adminToggleUserBlock(
        blockTarget,
        blockTarget.status === 'active',
        blockReason.trim() || 'Policy violation review',
        currentUser.uid
      );
      setBlockTarget(null);
      setBlockReason('');
      onNotifyToast('User status updated.', 'success');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed', 'error');
    }
  };

  const openRoleModal = async (u: UserProfile) => {
    setRoleModalUser(u);
    const existing = adminRecords.find((a) => a.uid === u.uid);
    setRoleDraft(existing ? existing.role : u.role);
    setPermsDraft(
      existing
        ? existing.permissions
        : u.role === 'user'
        ? []
        : ROLE_DEFAULT_PERMISSIONS[u.role]
    );
    const email = await fetchUserEmailForAdmin(u.uid);
    setRoleTargetEmail(email);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleModalUser) return;
    try {
      await adminAssignRole(roleModalUser, roleTargetEmail, roleDraft, permsDraft, currentUser.uid);
      setRoleModalUser(null);
      onNotifyToast('Role and permissions updated!', 'success');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Role update failed', 'error');
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitleEn.trim() || !notifBodyEn.trim()) return;
    try {
      await adminSendNotification({
        targetUserId: notifTarget,
        title: notifTitleEn.trim(),
        titleBn: notifTitleBn.trim() || notifTitleEn.trim(),
        body: notifBodyEn.trim(),
        bodyBn: notifBodyBn.trim() || notifBodyEn.trim(),
        category: notifCategory,
        adminUid: currentUser.uid
      });
      setNotifTitleEn('');
      setNotifTitleBn('');
      setNotifBodyEn('');
      setNotifBodyBn('');
      onNotifyToast('Notification dispatched!', 'success');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Dispatch failed', 'error');
    }
  };

  const handleCreateCup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cupTitleEn.trim()) return;
    const now = Date.now();
    try {
      await adminCreateTournament(
        {
          title: cupTitleEn.trim(),
          titleBn: cupTitleBn.trim() || cupTitleEn.trim(),
          gameId: cupGame,
          entryFee: Number(cupEntry) || 0,
          prizePool: Number(cupPrize) || 500,
          maxParticipants: Number(cupMax) || 100,
          status: 'live',
          startTime: new Date(now).toISOString(),
          endTime: new Date(now + 48 * 3600 * 1000).toISOString(),
          rules: 'Top 3 highest scores share 50% / 30% / 20% of the prize pool.',
          rulesBn: 'শীর্ষ ৩ জন স্কোরার ৫০% / ৩০% / ২০% প্রাইজ পুল পাবেন।'
        },
        currentUser.uid
      );
      setCupTitleEn('');
      setCupTitleBn('');
      onNotifyToast('Tournament created!', 'success');
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to create tournament', 'error');
    }
  };

  const handleExportReport = () => {
    downloadCsv(
      `khelapay_admin_report_${new Date().toISOString().slice(0, 10)}.csv`,
      ['TxID', 'UserID', 'Username', 'Type', 'Gateway', 'Ref', 'Amount', 'Status', 'Note'],
      allTx.map((tx) => [
        tx.txId,
        tx.userId,
        tx.username,
        tx.type,
        tx.gateway,
        tx.referenceId,
        tx.amount,
        tx.status,
        tx.note
      ])
    );
  };

  const handleReconcileCommissions = async () => {
    if (isReconcilingCommissions) return;
    setIsReconcilingCommissions(true);
    try {
      const res = await syncAndReconcileAdminCommission(commissionOwnerUid);
      onNotifyToast(
        lang === 'bn'
          ? `কমিশন সফলভাবে সিঙ্ক হয়েছে! ${res.syncedCount}টি নতুন এন্ট্রি যুক্ত হয়েছে। মোট: ৳${res.totalAccumulated.toFixed(2)}`
          : `Commission reconciled successfully! ${res.syncedCount} new entries synced. Total: ৳${res.totalAccumulated.toFixed(2)}`,
        'success'
      );
    } catch (err) {
      console.error('Failed to reconcile commissions:', err);
      onNotifyToast(
        lang === 'bn' ? 'কমিশন সিঙ্ক করতে সমস্যা হয়েছে' : 'Failed to reconcile commissions',
        'error'
      );
    } finally {
      setIsReconcilingCommissions(false);
    }
  };

  const handleExportCommissionsCsv = () => {
    downloadCsv(
      `khelapay_admin_commissions_${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'ID',
        'Date',
        'Source Type',
        'Game / Room',
        'User',
        'User ID',
        'Stake (৳)',
        'Rate (%)',
        'Commission (৳)',
        'Accumulated Total (৳)',
        'Note'
      ],
      commissionLogs.map((c) => {
        const ms = extractTimestampMillis(c.createdAt);
        return [
          c.id,
          ms ? formatLocalizedDate(ms, 'en', 'medium') : '—',
          c.sourceType,
          c.gameTitle || c.gameId || '-',
          c.username,
          c.userId,
          c.stake ? c.stake.toFixed(2) : '0.00',
          c.ratePercent ? `${c.ratePercent}%` : '-',
          c.amount.toFixed(2),
          c.accumulatedTotal.toFixed(2),
          c.note
        ];
      })
    );
  };

  const gameNames: Record<GameId, string> = {
    cards21: t.games.cards21.name,
    rummy: t.games.rummy.name,
    teen_patti: t.games.teenPatti.name,
    hazari: t.games.hazari.name,
    twenty_nine: t.games.twentyNine.name,
    call_bridge: t.games.callBridge.name,
    spades_partner: t.games.spadesPartner.name,
    court_piece: t.games.courtPiece.name,
    mendicot: t.games.mendicot.name,
    treasure_grid: t.games.treasureGrid.name,
    mosaic_2048: t.games.mosaic2048.name,
    speed_blitz: t.games.speedBlitz.name,
    memory_flip: t.games.memoryFlip.name,
    dice_duel: t.games.diceDuel.name,
    color_reflex: t.games.colorReflex.name,
    ludo_arena: t.games.ludoArena.name,
    sholo_guti: t.games.sholoGuti.name,
    carrom_clash: t.games.carromClash.name,
    snakes_ladders: t.games.snakesLadders.name,
    ring_toss: t.games.ringToss.name,
    can_knockdown: t.games.canKnockdown.name,
    balloon_dart: t.games.balloonDart.name,
    wheel_fortune: t.games.wheelFortune.name,
    cup_shell: t.games.cupShell.name,
    coin_pusher: t.games.coinPusher.name,
    duck_shoot: t.games.duckShoot.name,
    hammer_bell: t.games.hammerBell.name,
    marble_jar: t.games.marbleJar.name,
    claw_grabber: t.games.clawGrabber.name,
    hook_duck: t.games.hookDuck.name,
    whack_mole: t.games.whackMole.name
  };

  const sanitizeGameDraft = useCallback((draft: typeof gameForm): GameControlSettings => {
    const sanitizedGames = { ...DEFAULT_GAME_SETTINGS.games };
    ALL_GAME_IDS.forEach((gId) => {
      sanitizedGames[gId] = sanitizeGameControlConfig(
        draft.games?.[gId],
        GAME_CATALOG[gId].defaultSortOrder,
        GAME_CATALOG[gId].defaultCategory
      );
    });
    const safeGlobalCommission = Math.max(
      0,
      Math.min(50, Number(Number(draft.globalCommissionPercent || 0).toFixed(2)))
    );
    const safeGlobalBotWinRate = clampBotWinRate(draft.globalBotWinRatePercent ?? 50);
    const safeCommissionMode: CommissionMode =
      draft.commissionMode === 'on_win_payout' || draft.commissionMode === 'on_stake'
        ? draft.commissionMode
        : 'on_profit';
    return {
      globalMaintenance: Boolean(draft.globalMaintenance),
      globalNotice: (draft.globalNotice || '').trim().slice(0, 200),
      globalCommissionPercent: safeGlobalCommission,
      globalBotWinRatePercent: safeGlobalBotWinRate,
      commissionMode: safeCommissionMode,
      adminCommissionRecipientUid: (draft.adminCommissionRecipientUid || '').trim().slice(0, 50),
      games: sanitizedGames,
      updatedBy: currentUser.uid
    };
  }, [currentUser.uid]);

  const persistGameForm = useCallback(
    async (
      nextForm: typeof gameForm,
      opts?: {
        immediate?: boolean;
        skipAuditLog?: boolean;
        toastMsg?: string;
        auditAction?: string;
        auditDetails?: string;
        auditSeverity?: 'info' | 'warning' | 'critical';
      }
    ) => {
      const sanitized = sanitizeGameDraft(nextForm);
      gameLocalGuardUntilRef.current = Date.now() + 2000;
      onSystemSettingsSynced?.({ gameSettings: sanitized });

      if (gameDebounceRef.current) {
        window.clearTimeout(gameDebounceRef.current);
        gameDebounceRef.current = null;
      }

      const executeSave = async () => {
        setGameSaveStatus('saving');
        setSavingGames(true);
        try {
          await adminSaveGameSettings(sanitized, currentUser.uid, currentUser.username, {
            skipAuditLog: opts?.skipAuditLog,
            auditAction: opts?.auditAction,
            auditDetails: opts?.auditDetails,
            auditSeverity: opts?.auditSeverity
          });
          setGameSaveStatus('saved');
          setLastUpdatedAt(Date.now());
          if (opts?.toastMsg) {
            onNotifyToast(opts.toastMsg, 'success');
          }
        } catch (err) {
          setGameSaveStatus('error');
          onNotifyToast(err instanceof Error ? err.message : 'Failed to save game settings', 'error');
        } finally {
          setSavingGames(false);
        }
      };

      if (opts?.immediate) {
        await executeSave();
      } else {
        setGameSaveStatus('saving');
        gameDebounceRef.current = window.setTimeout(() => {
          gameDebounceRef.current = null;
          const latestSanitized = sanitizeGameDraft(gameLatestRef.current);
          gameLocalGuardUntilRef.current = Date.now() + 2000;
          setSavingGames(true);
          adminSaveGameSettings(latestSanitized, currentUser.uid, currentUser.username, {
            skipAuditLog: true
          })
            .then(() => {
              setGameSaveStatus('saved');
              setLastUpdatedAt(Date.now());
            })
            .catch((err) => {
              setGameSaveStatus('error');
              onNotifyToast(
                err instanceof Error ? err.message : 'Failed to save game settings',
                'error'
              );
            })
            .finally(() => {
              setSavingGames(false);
            });
        }, 450);
      }
    },
    [currentUser.uid, currentUser.username, onNotifyToast, onSystemSettingsSynced, sanitizeGameDraft]
  );

  const flushGamePending = useCallback(() => {
    if (gameDebounceRef.current) {
      persistGameForm(gameLatestRef.current, { immediate: true, skipAuditLog: true });
    }
  }, [persistGameForm]);

  const sanitizePublicDraft = useCallback(
    (draft: typeof publicForm): PublicPanelSettings => ({
      ...draft,
      brandName: (draft.brandName || '').trim().slice(0, 40) || 'KhelaPay Arena',
      tournamentHighlights: (draft.tournamentHighlights || [])
        .slice(0, 5)
        .filter((h) => h.titleEn.trim() || h.titleBn.trim())
        .map((h) => ({
          titleEn: (h.titleEn.trim() || h.titleBn.trim() || 'Tournament').slice(0, 100),
          titleBn: (h.titleBn.trim() || h.titleEn.trim() || 'টুর্নামেন্ট').slice(0, 100),
          poolText: (h.poolText.trim() || '৳1,000 Pool').slice(0, 40)
        })),
      updatedBy: currentUser.uid
    }),
    [currentUser.uid]
  );

  const persistPublicForm = useCallback(
    async (
      nextForm: typeof publicForm,
      opts?: { immediate?: boolean; skipAuditLog?: boolean; toastMsg?: string }
    ) => {
      const sanitized = sanitizePublicDraft(nextForm);
      publicLocalGuardUntilRef.current = Date.now() + 2000;
      onSystemSettingsSynced?.({ publicSettings: sanitized });

      if (publicDebounceRef.current) {
        window.clearTimeout(publicDebounceRef.current);
        publicDebounceRef.current = null;
      }

      if (opts?.immediate) {
        setPublicSaveStatus('saving');
        setSavingPublic(true);
        try {
          await adminSavePublicSettings(nextForm, currentUser.uid, currentUser.username, {
            skipAuditLog: opts?.skipAuditLog
          });
          setPublicSaveStatus('saved');
          setLastUpdatedAt(Date.now());
          if (opts?.toastMsg) {
            onNotifyToast(opts.toastMsg, 'success');
          }
        } catch (err) {
          setPublicSaveStatus('error');
          onNotifyToast(
            err instanceof Error ? err.message : 'Failed to save public settings',
            'error'
          );
        } finally {
          setSavingPublic(false);
        }
      } else {
        setPublicSaveStatus('saving');
        publicDebounceRef.current = window.setTimeout(() => {
          publicDebounceRef.current = null;
          publicLocalGuardUntilRef.current = Date.now() + 2000;
          setSavingPublic(true);
          adminSavePublicSettings(publicLatestRef.current, currentUser.uid, currentUser.username, {
            skipAuditLog: true
          })
            .then(() => {
              setPublicSaveStatus('saved');
              setLastUpdatedAt(Date.now());
            })
            .catch((err) => {
              setPublicSaveStatus('error');
              onNotifyToast(
                err instanceof Error ? err.message : 'Failed to save public settings',
                'error'
              );
            })
            .finally(() => {
              setSavingPublic(false);
            });
        }, 450);
      }
    },
    [currentUser.uid, currentUser.username, onNotifyToast, onSystemSettingsSynced, sanitizePublicDraft]
  );

  const flushPublicPending = useCallback(() => {
    if (publicDebounceRef.current) {
      persistPublicForm(publicLatestRef.current, { immediate: true, skipAuditLog: true });
    }
  }, [persistPublicForm]);

  const sanitizeGatewayDraft = useCallback(
    (draft: typeof gwForm): GatewaySettings => {
      const rawRate = Number(draft.platformCommissionRate);
      const platformCommissionRate = Math.max(
        0,
        Math.min(50, Number((Number.isFinite(rawRate) ? rawRate : 0).toFixed(2)))
      );
      return {
        bkashMerchant: (draft.bkashMerchant || '').trim().slice(0, 20),
        nagadMerchant: (draft.nagadMerchant || '').trim().slice(0, 20),
        rocketMerchant: (draft.rocketMerchant || '').trim().slice(0, 20),
        minDeposit: Math.max(10, Math.round(Number(draft.minDeposit) || 50)),
        minWithdraw: Math.max(50, Math.round(Number(draft.minWithdraw) || 100)),
        platformCommissionRate,
        maintenanceMode: Boolean(draft.maintenanceMode),
        updatedBy: currentUser.uid
      };
    },
    [currentUser.uid]
  );

  const persistGatewayForm = useCallback(
    async (
      nextForm: typeof gwForm,
      opts?: { immediate?: boolean; skipAuditLog?: boolean; toastMsg?: string }
    ) => {
      const sanitized = sanitizeGatewayDraft(nextForm);
      gwLocalGuardUntilRef.current = Date.now() + 2000;
      onSystemSettingsSynced?.({ gatewaySettings: sanitized });

      if (gwDebounceRef.current) {
        window.clearTimeout(gwDebounceRef.current);
        gwDebounceRef.current = null;
      }

      if (opts?.immediate) {
        setGwSaveStatus('saving');
        try {
          await adminSaveGatewaySettings(sanitized, currentUser.uid, {
            adminUsername: currentUser.username,
            skipAuditLog: opts?.skipAuditLog
          });
          setGwSaveStatus('saved');
          setLastUpdatedAt(Date.now());
          if (opts?.toastMsg) {
            onNotifyToast(opts.toastMsg, 'success');
          }
        } catch (err) {
          setGwSaveStatus('error');
          onNotifyToast(
            err instanceof Error ? err.message : 'Failed to save gateway settings',
            'error'
          );
        }
      } else {
        setGwSaveStatus('saving');
        gwDebounceRef.current = window.setTimeout(() => {
          gwDebounceRef.current = null;
          const latestSanitized = sanitizeGatewayDraft(gwLatestRef.current);
          gwLocalGuardUntilRef.current = Date.now() + 2000;
          adminSaveGatewaySettings(latestSanitized, currentUser.uid, {
            adminUsername: currentUser.username,
            skipAuditLog: true
          })
            .then(() => {
              setGwSaveStatus('saved');
              setLastUpdatedAt(Date.now());
            })
            .catch((err) => {
              setGwSaveStatus('error');
              onNotifyToast(
                err instanceof Error ? err.message : 'Failed to save gateway settings',
                'error'
              );
            });
        }, 450);
      }
    },
    [currentUser.uid, currentUser.username, onNotifyToast, onSystemSettingsSynced, sanitizeGatewayDraft]
  );

  const flushGatewayPending = useCallback(() => {
    if (gwDebounceRef.current) {
      persistGatewayForm(gwLatestRef.current, { immediate: true, skipAuditLog: true });
    }
  }, [persistGatewayForm]);

  useEffect(() => {
    return () => {
      if (gameDebounceRef.current) {
        window.clearTimeout(gameDebounceRef.current);
        gameDebounceRef.current = null;
        adminSaveGameSettings(
          sanitizeGameDraft(gameLatestRef.current),
          currentUser.uid,
          currentUser.username,
          { skipAuditLog: true }
        ).catch(() => {});
      }
      if (publicDebounceRef.current) {
        window.clearTimeout(publicDebounceRef.current);
        publicDebounceRef.current = null;
        adminSavePublicSettings(
          publicLatestRef.current,
          currentUser.uid,
          currentUser.username,
          { skipAuditLog: true }
        ).catch(() => {});
      }
      if (gwDebounceRef.current) {
        window.clearTimeout(gwDebounceRef.current);
        gwDebounceRef.current = null;
        adminSaveGatewaySettings(sanitizeGatewayDraft(gwLatestRef.current), currentUser.uid, {
          adminUsername: currentUser.username,
          skipAuditLog: true
        }).catch(() => {});
      }
    };
  }, [currentUser.uid, currentUser.username, sanitizeGameDraft, sanitizeGatewayDraft]);

  const handleSavePublicPanel = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistPublicForm(publicForm, {
      immediate: true,
      toastMsg: lang === 'bn' ? 'পাবলিক প্যানেল সেটিংস সংরক্ষিত ও কার্যকর হয়েছে!' : 'Public panel settings saved & live!'
    });
  };

  const updatePublicField = <K extends keyof typeof publicForm>(
    key: K,
    value: (typeof publicForm)[K],
    immediate = false
  ) => {
    const next = { ...publicLatestRef.current, [key]: value };
    publicLatestRef.current = next;
    setPublicForm(next);
    persistPublicForm(next, { immediate, skipAuditLog: !immediate });
  };

  const updateGameControlField = <K extends keyof GameControlConfig>(
    gId: GameId,
    field: K,
    value: GameControlConfig[K],
    immediate = false
  ) => {
    const prev = gameLatestRef.current;
    const next = {
      ...prev,
      games: {
        ...prev.games,
        [gId]: {
          ...prev.games[gId],
          [field]: value
        }
      }
    };
    gameLatestRef.current = next;
    setGameForm(next);
    persistGameForm(next, { immediate, skipAuditLog: !immediate });
  };

  const handleEnableAllGames = (enabled: boolean) => {
    const prev = gameLatestRef.current;
    const nextGames = { ...prev.games };
    ALL_GAME_IDS.forEach((gId) => {
      if (nextGames[gId]?.deleted) return;
      nextGames[gId] = { ...nextGames[gId], enabled };
    });
    const next = { ...prev, games: nextGames };
    gameLatestRef.current = next;
    setGameForm(next);
    persistGameForm(next, {
      immediate: true,
      toastMsg:
        lang === 'bn'
          ? enabled
            ? 'সব গেম তাৎক্ষণিক চালু করা হয়েছে!'
            : 'সব গেম তাৎক্ষণিক বন্ধ করা হয়েছে!'
          : enabled
          ? 'All games enabled immediately!'
          : 'All games disabled immediately!'
    });
  };

  const handleResetSingleGame = (gId: GameId) => {
    const prev = gameLatestRef.current;
    const next = {
      ...prev,
      games: {
        ...prev.games,
        [gId]: {
          ...DEFAULT_GAME_CONFIG,
          deleted: false,
          category: GAME_CATALOG[gId].defaultCategory,
          featured: DEFAULT_GAME_SETTINGS.games[gId].featured,
          sortOrder: GAME_CATALOG[gId].defaultSortOrder
        }
      }
    };
    gameLatestRef.current = next;
    setGameForm(next);
    persistGameForm(next, {
      immediate: true,
      toastMsg:
        lang === 'bn'
          ? `${gameNames[gId]} ডিফল্ট সেটিংসে রিসেট ও কার্যকর হয়েছে`
          : `${gameNames[gId]} reset to defaults & applied`
    });
  };

  const handleConfirmDeleteGame = async () => {
    if (!gameDeleteTarget || deletingGame) return;
    const targetId = gameDeleteTarget;
    const targetTitle =
      (lang === 'bn'
        ? gameLatestRef.current.games[targetId]?.customNameBn?.trim()
        : gameLatestRef.current.games[targetId]?.customNameEn?.trim()) ||
      gameNames[targetId] ||
      GAME_CATALOG[targetId].defaultNameEn;

    setDeletingGame(true);
    try {
      const prev = gameLatestRef.current;
      const next = {
        ...prev,
        games: {
          ...prev.games,
          [targetId]: {
            ...prev.games[targetId],
            deleted: true,
            enabled: false,
            featured: false
          }
        }
      };
      gameLatestRef.current = next;
      setGameForm(next);
      setExpandedGameIds((exp) => {
        const copy = { ...exp };
        delete copy[targetId];
        return copy;
      });
      if (cupGame === targetId) {
        const remaining = ALL_GAME_IDS.filter((id) => id !== targetId && !next.games[id]?.deleted);
        if (remaining.length > 0) setCupGame(remaining[0]);
      }
      await persistGameForm(next, {
        immediate: true,
        auditAction: 'admin_game_deleted',
        auditDetails: `Deleted game "${targetTitle}" (${targetId}) from platform.`,
        auditSeverity: 'warning',
        toastMsg:
          lang === 'bn'
            ? `${targetTitle} সব জায়গা থেকে সম্পূর্ণ ডিলিট করা হয়েছে!`
            : `${targetTitle} permanently deleted from everywhere!`
      });
      setGameDeleteTarget(null);
    } finally {
      setDeletingGame(false);
    }
  };

  const openUserInspectModal = async (u: UserProfile) => {
    setUserInspectTarget(u);
    setUserEditDraft({
      displayName: u.displayName,
      username: u.username,
      bio: u.bio || '',
      balance: String(u.balance),
      lockedBalance: String(u.lockedBalance),
      status: u.status,
      blockReason: u.blockReason || '',
      activeRoomId: u.activeRoomId || ''
    });
    setUserPrivateInfo(null);
    setLoadingUserPrivate(true);
    try {
      const priv = await fetchUserPrivateInfoForAdmin(u.uid);
      setUserPrivateInfo(priv);
    } finally {
      setLoadingUserPrivate(false);
    }
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userInspectTarget) return;
    setSavingUserEdit(true);
    try {
      await adminUpdateUserProfile(
        userInspectTarget.uid,
        {
          displayName: userEditDraft.displayName,
          username: userEditDraft.username,
          bio: userEditDraft.bio,
          balance: Number(userEditDraft.balance),
          lockedBalance: Number(userEditDraft.lockedBalance),
          status: userEditDraft.status,
          blockReason: userEditDraft.blockReason,
          activeRoomId: userEditDraft.activeRoomId
        },
        { uid: currentUser.uid, username: currentUser.username }
      );
      setUserInspectTarget(null);
      onNotifyToast(
        lang === 'bn' ? 'ইউজার প্রোফাইল ও ব্যালেন্স আপডেট হয়েছে!' : 'User profile & wallet updated!',
        'success'
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to update user', 'error');
    } finally {
      setSavingUserEdit(false);
    }
  };

  const handleSaveTxEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txEditTarget) return;
    setSavingTxEdit(true);
    try {
      await adminUpdateTransaction(
        txEditTarget.txId,
        { status: txEditStatus, note: txEditNote },
        { uid: currentUser.uid, username: currentUser.username }
      );
      setTxEditTarget(null);
      onNotifyToast(
        lang === 'bn' ? 'ট্রানজ্যাকশন আপডেট হয়েছে!' : 'Transaction updated!',
        'success'
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to update transaction', 'error');
    } finally {
      setSavingTxEdit(false);
    }
  };

  const handleSaveCupEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cupEditTarget) return;
    setSavingCupEdit(true);
    try {
      await adminUpdateTournament(
        cupEditTarget.id,
        {
          title: cupEditDraft.title,
          titleBn: cupEditDraft.titleBn,
          gameId: cupEditDraft.gameId,
          entryFee: Number(cupEditDraft.entryFee) || 0,
          prizePool: Number(cupEditDraft.prizePool) || 500,
          maxParticipants: Number(cupEditDraft.maxParticipants) || 50,
          status: cupEditDraft.status,
          rules: cupEditDraft.rules,
          rulesBn: cupEditDraft.rulesBn
        },
        { uid: currentUser.uid, username: currentUser.username }
      );
      setCupEditTarget(null);
      onNotifyToast(
        lang === 'bn' ? 'টুর্নামেন্ট আপডেট হয়েছে!' : 'Tournament updated!',
        'success'
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to update tournament', 'error');
    } finally {
      setSavingCupEdit(false);
    }
  };

  const handleApplyGlobalCommissionToAll = (overrideRate?: unknown) => {
    const prev = gameLatestRef.current;
    const rawRate = typeof overrideRate === 'number' ? overrideRate : prev.globalCommissionPercent;
    const rate = Math.max(0, Math.min(50, Number(Number(rawRate || 0).toFixed(2))));
    const nextGames = { ...prev.games };
    ALL_GAME_IDS.forEach((gId) => {
      if (nextGames[gId]?.deleted) return;
      nextGames[gId] = { ...nextGames[gId], adminCommissionPercent: rate };
    });
    const next = { ...prev, globalCommissionPercent: rate, games: nextGames };
    gameLatestRef.current = next;
    setGameForm(next);
    persistGameForm(next, {
      immediate: true,
      toastMsg:
        lang === 'bn'
          ? `সকল গেমে ${rate}% এডমিন কমিশন তাৎক্ষণিক কার্যকর হয়েছে!`
          : `Applied ${rate}% admin commission to all games immediately!`
    });
  };

  const handleApplyBotWinRateToAll = (mode: 'fixed' | 'follow_global', overrideRate?: number) => {
    const prev = gameLatestRef.current;
    const targetRate = clampBotWinRate(
      typeof overrideRate === 'number' ? overrideRate : prev.globalBotWinRatePercent
    );
    const nextGames = { ...prev.games };
    ALL_GAME_IDS.forEach((gId) => {
      if (nextGames[gId]?.deleted) return;
      if (isBotCapableGame(gId)) {
        nextGames[gId] = {
          ...nextGames[gId],
          botWinRatePercent: mode === 'follow_global' ? -1 : targetRate
        };
      }
    });
    const next = { ...prev, globalBotWinRatePercent: targetRate, games: nextGames };
    gameLatestRef.current = next;
    setGameForm(next);
    persistGameForm(next, {
      immediate: true,
      toastMsg:
        mode === 'follow_global'
          ? lang === 'bn'
            ? `সব বট গেমে গ্লোবাল উইন রেট (${targetRate}%) সক্রিয় করা হয়েছে!`
            : `All bot games set to follow Global Win Rate (${targetRate}%)!`
          : lang === 'bn'
            ? `সব বট গেমে ইউজারের জেতার হার ${targetRate}% নির্ধারিত হয়েছে!`
            : `Set ${targetRate}% user win rate vs bots across all bot games!`
    });
  };

  const toggleExpandAllGames = (expand: boolean) => {
    const next: Partial<Record<GameId, boolean>> = {};
    ALL_GAME_IDS.forEach((gId) => {
      if (!gameLatestRef.current.games[gId]?.deleted) {
        next[gId] = expand;
      }
    });
    setExpandedGameIds(next);
  };

  const handleSaveGameControls = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistGameForm(gameForm, {
      immediate: true,
      toastMsg:
        lang === 'bn'
          ? 'গেম কন্ট্রোল ও কমিশন সেটিংস সংরক্ষিত ও কার্যকর হয়েছে!'
          : 'Game controls & commission settings saved & live!'
    });
  };

  const allTabs: { id: AdminTab; label: string; icon: React.ReactNode; visible: boolean }[] = [
    { id: 'analytics', label: t.admin.tabs.analytics, icon: <BarChart3 className="w-4 h-4" />, visible: hasPerm('view_analytics') },
    { id: 'payments', label: `${t.admin.tabs.payments} (${pendingRequests.length})`, icon: <Wallet className="w-4 h-4" />, visible: hasPerm('approve_payments') },
    { id: 'users', label: t.admin.tabs.users, icon: <Users className="w-4 h-4" />, visible: hasPerm('manage_users') },
    { id: 'games', label: t.admin.tabs.games, icon: <Gamepad2 className="w-4 h-4" />, visible: hasPerm('manage_games') },
    { id: 'public_panel', label: t.admin.tabs.publicPanel, icon: <Globe className="w-4 h-4" />, visible: hasPerm('manage_public_panel') },
    { id: 'tournaments', label: t.admin.tabs.tournaments, icon: <Trophy className="w-4 h-4" />, visible: hasPerm('manage_tournaments') },
    { id: 'notifications', label: t.admin.tabs.notifications, icon: <BellRing className="w-4 h-4" />, visible: hasPerm('send_broadcasts') },
    { id: 'support', label: t.admin.tabs.support, icon: <MessageSquare className="w-4 h-4" />, visible: hasPerm('reply_support') },
    { id: 'roles', label: t.admin.tabs.roles, icon: <Shield className="w-4 h-4" />, visible: hasPerm('manage_roles') },
    { id: 'settings', label: t.admin.tabs.settings, icon: <Settings className="w-4 h-4" />, visible: hasPerm('manage_roles') }
  ];
  const tabs = allTabs.filter((tb) => tb.visible);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
            RBAC Role: {adminRecord.role} · {adminRecord.permissions.length} Permissions
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight">{t.admin.title}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.admin.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Visual Last Updated Indicator */}
          <div
            role="status"
            aria-live="polite"
            title={
              lastUpdatedAt
                ? `${t.admin.sync.lastUpdated}: ${formatLocalizedDate(lastUpdatedAt, lang, 'datetime')}`
                : t.admin.sync.waiting
            }
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            {!isOnline ? (
              <WifiOff className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            ) : isRefreshing ? (
              <RefreshCw className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-spin shrink-0" />
            ) : (
              <span className="relative flex h-2 w-2 shrink-0">
                {!syncError && autoRefreshEnabled && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                )}
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    syncError ? 'bg-rose-500' : 'bg-emerald-500'
                  }`}
                />
              </span>
            )}
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              {!isOnline
                ? t.admin.sync.offlineNotice
                : `${t.admin.sync.lastUpdated}:`}
            </span>
            {isOnline && (
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                {lastUpdatedAt ? (
                  <>
                    {formatLocalizedDate(lastUpdatedAt, lang, 'time')}
                    <span className="ml-1.5 font-sans font-normal text-slate-500 dark:text-slate-400">
                      ({formatRelativeTimeAgo(lastUpdatedAt, clockTickMs, lang)})
                    </span>
                  </>
                ) : (
                  t.admin.sync.waiting
                )}
              </span>
            )}
          </div>

          {/* Manual Refresh Button */}
          <button
            type="button"
            onClick={() => handleSyncNow(false)}
            disabled={isRefreshing || !isOnline}
            title={t.admin.sync.manualTooltip}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-emerald-600 dark:text-emerald-400' : ''}`} />
            {isRefreshing ? t.admin.sync.refreshing : t.admin.sync.refresh}
          </button>

          {/* Automatic Refresh Toggle Button */}
          <button
            type="button"
            onClick={handleToggleAutoRefresh}
            aria-pressed={autoRefreshEnabled}
            title={autoRefreshEnabled ? t.admin.sync.autoTooltipOn : t.admin.sync.autoTooltipOff}
            className={`px-3 py-2 rounded-lg border text-xs font-semibold font-mono tabular-nums flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              autoRefreshEnabled
                ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>
              {autoRefreshEnabled
                ? `${t.admin.sync.autoOn} (${autoCountdown.toLocaleString(getLocale(lang))}s)`
                : t.admin.sync.autoOff}
            </span>
          </button>

          <button
            onClick={handleExportReport}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4" />
            {t.common.exportCsv}
          </button>
        </div>
      </div>

      {/* Admin Module Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl overflow-x-auto">
        {tabs.map((tb) => (
          <button
            key={tb.id}
            onClick={() => setActiveTab(tb.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
              activeTab === tb.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tb.icon}
            {tb.label}
          </button>
        ))}
      </div>

      {/* 1. REAL-TIME ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* TOTAL COLLECTED COMMISSION SPOTLIGHT SUMMARY CARD */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 border border-emerald-500/30 p-6 sm:p-7 shadow-xl shadow-emerald-950/20 text-white">
            <div className="absolute top-0 right-0 -mt-10 -mr-10 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 tracking-wide uppercase">
                    <Coins className="w-3.5 h-3.5 text-emerald-400" />
                    {lang === 'bn' ? 'অ্যাডমিন প্রফিট মার্জিন' : 'Admin Revenue Stream'}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-mono text-slate-300 bg-slate-800/80 border border-slate-700/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    /admins/{activeAdminDoc.uid ? `${activeAdminDoc.uid.slice(0, 8)}...` : 'self'}/commissions
                  </span>
                </div>

                <div>
                  <div className="text-xs uppercase tracking-wider text-emerald-300/80 font-medium">
                    {lang === 'bn' ? 'মোট সংগৃহীত অ্যাডমিন কমিশন' : 'Total Collected Admin Commission'}
                  </div>
                  <div className="flex flex-wrap items-baseline gap-3 mt-1">
                    <span className="text-3xl sm:text-4xl md:text-5xl font-mono font-extrabold tracking-tight text-white tabular-nums drop-shadow-sm">
                      ৳{totalCollectedCommission.toLocaleString(getLocale(lang), {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })}
                    </span>
                    <span className="text-xs font-mono text-emerald-400/90 bg-emerald-900/50 px-2 py-0.5 rounded border border-emerald-700/50">
                      ৳ BDT Net
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 max-w-xl">
                    {lang === 'bn'
                      ? 'প্লেয়ারদের গেমিং রাউন্ড, মাল্টিপ্লেয়ার রুম ও লেনদেনের প্ল্যাটফর্ম কমিশন সরাসরি অ্যাডমিন ডকুমেন্টে সঞ্চিত এবং সাব-কালেকশনে রেকর্ডকৃত।'
                      : 'Accumulated commission automatically collected from solo game outcomes, multiplayer match pots, and platform transactions into the admin document & sub-collection.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono bg-emerald-950/80 border border-emerald-700/50 text-emerald-300">
                      {lang === 'bn' ? 'প্ল্যাটফর্ম লেনদেন কমিশন হার:' : 'Platform Tx Commission Rate:'}{' '}
                      <strong className="text-white">
                        {Number(gatewaySettings.platformCommissionRate ?? 0)}%
                      </strong>
                    </span>
                    {hasPerm('manage_roles') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('settings')}
                        className="text-[11px] font-semibold text-emerald-300 hover:text-white underline cursor-pointer"
                      >
                        {lang === 'bn' ? 'হার পরিবর্তন করুন →' : 'Configure Rate →'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-center shrink-0">
                <button
                  type="button"
                  onClick={() => setIsCommissionLedgerOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition cursor-pointer"
                >
                  <Receipt className="w-4 h-4" />
                  {lang === 'bn' ? 'কমিশন লেজার দেখুন' : 'View Commission Ledger'}
                  <span className="px-1.5 py-0.2 rounded-full bg-slate-950/20 text-[10px] font-mono">
                    {commissionLogs.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleReconcileCommissions}
                  disabled={isReconcilingCommissions}
                  title="Reconcile historical commissions with admin counter"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-white font-medium text-xs flex items-center gap-2 border border-slate-700 transition cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      isReconcilingCommissions ? 'animate-spin text-emerald-400' : ''
                    }`}
                  />
                  {isReconcilingCommissions
                    ? lang === 'bn'
                      ? 'রিকনসাইল হচ্ছে...'
                      : 'Reconciling...'
                    : lang === 'bn'
                    ? 'সিঙ্ক ও রিকনসাইল'
                    : 'Reconcile Sync'}
                </button>

                <button
                  type="button"
                  onClick={handleExportCommissionsCsv}
                  disabled={commissionLogs.length === 0}
                  className="px-3 py-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white font-medium text-xs flex items-center gap-1.5 border border-slate-700 transition cursor-pointer disabled:opacity-40"
                  title="Export commissions to CSV"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  CSV
                </button>
              </div>
            </div>

            {/* 4 Mini Breakdown Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6 pt-5 border-t border-slate-800/80">
              <div className="bg-slate-900/60 rounded-xl p-3 border border-slate-800/60">
                <div className="text-[11px] text-slate-400">
                  {lang === 'bn' ? 'মোট কমিশন লেনদেন' : 'Total Transactions'}
                </div>
                <div className="text-lg font-mono font-bold text-white mt-0.5">
                  {totalCommissionCount.toLocaleString(getLocale(lang))}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {commissionLogs.length}{' '}
                  {lang === 'bn' ? 'টি সাব-কালেকশন লগ' : 'subcollection entries'}
                </div>
              </div>

              <div className="bg-slate-900/60 rounded-xl p-3 border border-slate-800/60">
                <div className="text-[11px] text-slate-400">
                  {lang === 'bn' ? 'সোলো গেম রাউন্ড আয়' : 'Solo Game Rounds'}
                </div>
                <div className="text-lg font-mono font-bold text-emerald-400 mt-0.5">
                  ৳{soloGameCommissions.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {commissionLogs.filter((c) => c.sourceType === 'game_session').length}{' '}
                  {lang === 'bn' ? 'টি রাউন্ড' : 'rounds'}
                </div>
              </div>

              <div className="bg-slate-900/60 rounded-xl p-3 border border-slate-800/60">
                <div className="text-[11px] text-slate-400">
                  {lang === 'bn' ? 'মাল্টিপ্লেয়ার রুম পট' : 'Multiplayer Rooms'}
                </div>
                <div className="text-lg font-mono font-bold text-emerald-400 mt-0.5">
                  ৳{multiplayerCommissions.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {commissionLogs.filter((c) => c.sourceType === 'multiplayer_room').length}{' '}
                  {lang === 'bn' ? 'টি রুম' : 'rooms'}
                  {transactionCommissions > 0 ? ` · +৳${transactionCommissions.toFixed(0)} tx` : ''}
                </div>
              </div>

              <div className="bg-slate-900/60 rounded-xl p-3 border border-slate-800/60">
                <div className="text-[11px] text-slate-400">
                  {lang === 'bn' ? 'সর্বশেষ কমিশন প্রাপ্তি' : 'Last Commission'}
                </div>
                <div className="text-xs font-mono font-semibold text-slate-200 mt-1 truncate">
                  {(() => {
                    const lastMs =
                      extractTimestampMillis(activeAdminDoc.lastCommissionAt) ||
                      (commissionLogs[0] ? extractTimestampMillis(commissionLogs[0].createdAt) : 0);
                    return lastMs
                      ? formatRelativeTimeAgo(lastMs, clockTickMs, lang)
                      : lang === 'bn'
                      ? 'অপেক্ষমান'
                      : 'Waiting for rounds';
                  })()}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                  {(() => {
                    const lastMs =
                      extractTimestampMillis(activeAdminDoc.lastCommissionAt) ||
                      (commissionLogs[0] ? extractTimestampMillis(commissionLogs[0].createdAt) : 0);
                    return lastMs
                      ? formatLocalizedDate(lastMs, lang, 'short')
                      : lang === 'bn'
                      ? 'রিয়েল-টাইম ট্র্যাকিং সক্রিয়'
                      : 'Real-time tracking active';
                  })()}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-500">Approved Deposits</div>
              <div className="text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
                ৳{totalDeposits.toFixed(2)}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-500">Approved Withdrawals</div>
              <div className="text-2xl font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-1">
                ৳{totalWithdrawals.toFixed(2)}
              </div>
            </div>
            <div
              onClick={() => setIsCommissionLedgerOpen(true)}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 rounded-xl p-5 cursor-pointer transition group"
            >
              <div className="flex items-center justify-between">
                <div className="text-xs text-slate-500">
                  {lang === 'bn' ? 'সংগৃহীত মোট কমিশন' : 'Total Commission'}
                </div>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 group-hover:underline flex items-center gap-0.5">
                  {lang === 'bn' ? 'লেজার' : 'Ledger'} →
                </span>
              </div>
              <div className="text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
                ৳{totalCollectedCommission.toFixed(2)}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums flex items-center justify-between">
                <span>
                  {totalCommissionCount} {lang === 'bn' ? 'লেনদেন' : 'txns'}
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.2 rounded font-sans">
                  {lang === 'bn' ? 'সঞ্চিত' : 'Accumulated'}
                </span>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-500">Pending Payment Requests</div>
              <div className="text-2xl font-mono font-bold tabular-nums mt-1">{pendingRequests.length}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-500">Registered Users</div>
              <div className="text-2xl font-mono font-bold tabular-nums mt-1">
                {allUsers.length}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({allUsers.filter((u) => u.status === 'blocked').length} blocked)
                </span>
              </div>
            </div>
          </div>

          <AdminTrendsChart
            users={allUsers}
            transactions={thirtyDayTx}
            lang={lang}
            loading={trendsUsersLoading || trendsTxLoading}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display font-semibold text-base">
                  {lang === 'bn'
                    ? 'প্ল্যাটফর্ম ভলিউম ওভারভিউ (৳ টাকা)'
                    : 'Platform Volume Overview (৳ BDT)'}
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {formatLocalizedDate(nowReportMs, lang, 'medium')}
                </span>
              </div>
              <div className="w-full h-56 min-w-0">
                <ResponsiveContainer width="100%" height={224}>
                  <BarChart data={chartSeries} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1', strokeOpacity: 0.4 }}
                    />
                    <YAxis
                      width={66}
                      tickFormatter={(val: number) => formatCompactBdt(val, lang)}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <RechartsTooltip
                      content={<VolumeOverviewTooltip lang={lang} />}
                      cursor={{ fill: '#94a3b8', fillOpacity: 0.1 }}
                    />
                    <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={64}>
                      {chartSeries.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <h2 className="font-display font-semibold text-base">Live Security & Activity Stream</h2>
              <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                {activityLogs.slice(0, 12).map((log) => (
                  <div
                    key={log.id}
                    className="pb-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0 text-xs"
                  >
                    <div className="flex justify-between font-medium">
                      <span>@{log.username} · {log.action}</span>
                      <span
                        className={
                          log.severity === 'critical'
                            ? 'text-rose-600'
                            : log.severity === 'warning'
                            ? 'text-amber-600'
                            : 'text-slate-500'
                        }
                      >
                        {log.severity}
                      </span>
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">{log.details}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. PAYMENT VERIFICATION QUEUE */}
      {activeTab === 'payments' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {(['pending', 'all'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setTxStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  txStatusFilter === st
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                {st === 'pending' ? `Pending (${pendingRequests.length})` : `All Transactions (${allTx.length})`}
              </button>
            ))}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Gateway / Account</th>
                    <th className="py-3 px-4">TrxID / Ref</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(txStatusFilter === 'pending' ? pendingRequests : allTx).map((tx) => (
                    <tr key={tx.txId}>
                      <td className="py-3 px-4 font-medium">@{tx.username}</td>
                      <td className="py-3 px-4 capitalize text-xs">{tx.type.replace('_', ' ')}</td>
                      <td className="py-3 px-4 text-xs font-mono">
                        <div>{tx.gateway.toUpperCase()} {tx.accountNumber ? `· ${tx.accountNumber}` : ''}</div>
                        {tx.note && (
                          <div className="text-[10px] font-sans text-slate-400 truncate max-w-[200px]" title={tx.note}>
                            {tx.note}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">{tx.referenceId}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                        <div>৳{tx.amount.toFixed(2)}</div>
                        {(() => {
                          const effectiveRate =
                            typeof tx.commissionRate === 'number'
                              ? tx.commissionRate
                              : tx.status === 'pending' && (tx.type === 'deposit' || tx.type === 'withdrawal')
                              ? Number(gatewaySettings.platformCommissionRate ?? 0)
                              : 0;
                          const effectiveFee =
                            typeof tx.commissionAmount === 'number'
                              ? tx.commissionAmount
                              : Number(((tx.amount * effectiveRate) / 100).toFixed(2));
                          const effectiveNet =
                            typeof tx.netAmount === 'number'
                              ? tx.netAmount
                              : Number(Math.max(0, tx.amount - effectiveFee).toFixed(2));
                          if (effectiveFee <= 0 || (tx.type !== 'deposit' && tx.type !== 'withdrawal')) {
                            return null;
                          }
                          return (
                            <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                              {lang === 'bn' ? 'ফি' : 'Fee'} ৳{effectiveFee.toFixed(2)} ({effectiveRate}%) ·{' '}
                              {lang === 'bn' ? 'নিট' : 'Net'} ৳{effectiveNet.toFixed(2)}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {tx.status === 'pending' ? (
                            <>
                              <button
                                disabled={reviewingId === tx.txId}
                                onClick={() => handleReviewTx(tx, 'approved')}
                                className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Approve
                              </button>
                              <button
                                disabled={reviewingId === tx.txId}
                                onClick={() => handleReviewTx(tx, 'rejected')}
                                className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <X className="w-3.5 h-3.5" />
                                Reject
                              </button>
                            </>
                          ) : (
                            <span className="text-xs font-semibold capitalize text-slate-500">{tx.status}</span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setTxEditTarget(tx);
                              setTxEditStatus(tx.status);
                              setTxEditNote(tx.note || '');
                            }}
                            title={lang === 'bn' ? 'সম্পাদনা করুন' : 'Edit status / note'}
                            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {(txStatusFilter === 'pending' ? pendingRequests : allTx).length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                        No payment requests in queue.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. USER ACTIVITY MONITORING & BLOCKING */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40">
                    <th className="py-3 px-4">Player</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4 text-right">Balance</th>
                    <th className="py-3 px-4 text-right">Games</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {allUsers.map((u) => (
                    <tr key={u.uid}>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <AvatarDisplay avatarUrl={u.avatarUrl} name={u.displayName} size="sm" />
                          <div>
                            <div className="font-semibold text-xs">{u.displayName}</div>
                            <div className="text-[11px] font-mono text-slate-500">@{u.username}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono">{u.role}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                        <div>৳{u.balance.toFixed(2)}</div>
                        {u.lockedBalance > 0 && (
                          <div className="text-[10px] font-normal text-amber-600 dark:text-amber-400">
                            Locked ৳{u.lockedBalance.toFixed(2)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{u.gamesPlayed}</td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span className={u.status === 'active' ? 'text-emerald-600' : 'text-rose-600'}>
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openUserInspectModal(u)}
                            className="px-2.5 py-1 rounded border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            {lang === 'bn' ? 'দেখুন / এডিট' : 'Inspect & Edit'}
                          </button>
                          <button
                            onClick={() => setSelectedActivityUser(u.uid)}
                            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
                          >
                            Logs
                          </button>
                          {u.uid !== currentUser.uid && (
                            <button
                              disabled={unblockingUid === u.uid}
                              onClick={async () => {
                                if (u.status === 'blocked') {
                                  setUnblockingUid(u.uid);
                                  try {
                                    await adminToggleUserBlock(u, false, '', currentUser.uid);
                                    onNotifyToast(
                                      lang === 'bn'
                                        ? `@${u.username} সচল করা হয়েছে!`
                                        : `@${u.username} unblocked!`,
                                      'success'
                                    );
                                  } catch (err) {
                                    onNotifyToast(
                                      err instanceof Error ? err.message : 'Failed to unblock user',
                                      'error'
                                    );
                                  } finally {
                                    setUnblockingUid(null);
                                  }
                                } else {
                                  setBlockTarget(u);
                                  setBlockReason('');
                                }
                              }}
                              className={`px-2.5 py-1 rounded text-xs font-semibold text-white flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                u.status === 'blocked' ? 'bg-emerald-600' : 'bg-rose-600'
                              }`}
                            >
                              {u.status === 'blocked' ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                              {u.status === 'blocked' ? 'Unblock' : 'Block'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Activity Filter Log */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-sm">User Activity Audit Trail</h3>
              <select
                value={selectedActivityUser}
                onChange={(e) => setSelectedActivityUser(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value="all">All Users</option>
                {allUsers.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    @{u.username}
                  </option>
                ))}
              </select>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto text-xs">
              {activityLogs
                .filter((l) => selectedActivityUser === 'all' || l.userId === selectedActivityUser)
                .map((l) => (
                  <div key={l.id} className="py-2 flex items-center justify-between gap-4">
                    <div>
                      <span className="font-mono font-semibold">@{l.username}</span>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <span className="font-medium">{l.action}</span>
                      <span className="mx-1.5 text-slate-400">—</span>
                      <span className="text-slate-600 dark:text-slate-400">{l.details}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 shrink-0">{l.severity}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* 3.5. GAME CONTROLS & ARENA CONFIGURATION */}
      {activeTab === 'games' && (
        <form onSubmit={handleSaveGameControls} className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-display font-semibold text-base">
                  {lang === 'bn' ? 'গ্লোবাল গেমিং অ্যারেনা ও কমিশন কন্ট্রোল' : 'Global Gaming Arena & Commission Control'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? `সকল ${activeGameIds.length}টি গেমের ক্যাটাগরি, নাম, বিবরণ, আইকন, স্টেক সীমা, পেআউট স্কেল এবং এডমিন কমিশন (%) রিয়েল-টাইমে কাস্টমাইজ করুন।`
                    : `Customize categories, titles, descriptions, icons, stake limits, payout scale, sort order, and admin commission (%) across all ${activeGameIds.length} games in real time.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-xs font-medium px-2.5 py-1.5 rounded-lg border whitespace-nowrap shrink-0 ${
                    gameSaveStatus === 'saving'
                      ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                      : gameSaveStatus === 'error'
                      ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                      : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {gameSaveStatus === 'saving'
                    ? lang === 'bn'
                      ? 'কার্যকর হচ্ছে...'
                      : 'Applying live...'
                    : gameSaveStatus === 'error'
                    ? lang === 'bn'
                      ? 'সংরক্ষণ ত্রুটি'
                      : 'Sync failed'
                    : lang === 'bn'
                    ? 'তাৎক্ষণিক লাইভ সিঙ্ক চালু'
                    : 'Auto-saved & Live'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const preservedGames = { ...DEFAULT_GAME_SETTINGS.games };
                    ALL_GAME_IDS.forEach((gId) => {
                      if (gameLatestRef.current.games[gId]?.deleted) {
                        preservedGames[gId] = {
                          ...DEFAULT_GAME_SETTINGS.games[gId],
                          deleted: true,
                          enabled: false,
                          featured: false
                        };
                      }
                    });
                    const next = {
                      globalMaintenance: DEFAULT_GAME_SETTINGS.globalMaintenance,
                      globalNotice: DEFAULT_GAME_SETTINGS.globalNotice,
                      globalCommissionPercent: DEFAULT_GAME_SETTINGS.globalCommissionPercent,
                      globalBotWinRatePercent: DEFAULT_GAME_SETTINGS.globalBotWinRatePercent ?? 50,
                      commissionMode: DEFAULT_GAME_SETTINGS.commissionMode,
                      adminCommissionRecipientUid: DEFAULT_GAME_SETTINGS.adminCommissionRecipientUid || '',
                      games: preservedGames
                    };
                    gameLatestRef.current = next;
                    setGameForm(next);
                    persistGameForm(next, {
                      immediate: true,
                      toastMsg:
                        lang === 'bn'
                          ? 'সব গেম ডিফল্ট সেটিংসে রিসেট ও কার্যকর হয়েছে!'
                          : 'All games reset to defaults & live!'
                    });
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'ডিফল্ট রিসেট' : 'Reset Defaults'}
                </button>
                <button
                  type="submit"
                  disabled={savingGames}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingGames
                    ? t.common.loading
                    : lang === 'bn'
                    ? 'এখনই সংরক্ষণ'
                    : 'Save Now'}
                </button>
              </div>
            </div>

            {/* Arena Economy Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[11px] text-slate-500">
                  {lang === 'bn' ? 'মোট গেম রাউন্ড' : 'Total Rounds'}
                </div>
                <div className="font-mono text-base font-bold tabular-nums mt-0.5">
                  {gameSessions.length}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">
                  {lang === 'bn' ? 'মোট স্টেক' : 'Total Staked'}
                </div>
                <div className="font-mono text-base font-bold tabular-nums mt-0.5">
                  ৳{totalArenaStaked.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">
                  {lang === 'bn' ? 'মোট পেআউট' : 'Total Payouts'}
                </div>
                <div className="font-mono text-base font-bold tabular-nums mt-0.5">
                  ৳{totalArenaPaid.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">
                  {lang === 'bn' ? 'এডমিন কমিশন আয়' : 'Admin Commission'}
                </div>
                <div className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                  ৳{totalAdminCommission.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">
                  {lang === 'bn' ? 'অ্যারেনা নেট মার্জিন' : 'Net House Margin'}
                </div>
                <div
                  className={`font-mono text-base font-bold tabular-nums mt-0.5 ${
                    totalArenaStaked - totalArenaPaid >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600'
                  }`}
                >
                  ৳{(totalArenaStaked - totalArenaPaid).toFixed(2)}
                </div>
              </div>
            </div>

            {/* Bulk Actions & Global Commission Controls */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 items-end">
              <div className="lg:col-span-3">
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  {lang === 'bn' ? 'ডিফল্ট এডমিন কমিশন (%)' : 'Default Admin Commission (%)'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={50}
                    value={gameForm.globalCommissionPercent}
                    onChange={(e) => {
                      const next = {
                        ...gameLatestRef.current,
                        globalCommissionPercent: Math.max(0, Math.min(50, Number(e.target.value) || 0))
                      };
                      gameLatestRef.current = next;
                      setGameForm(next);
                      persistGameForm(next, { immediate: false, skipAuditLog: true });
                    }}
                    onBlur={flushGamePending}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleApplyGlobalCommissionToAll}
                    className="px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {lang === 'bn' ? 'সব গেমে দিন' : 'Apply to All'}
                  </button>
                </div>
              </div>

              <div className="lg:col-span-4">
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  {lang === 'bn' ? 'কমিশন হিসাব পদ্ধতি' : 'Commission Calculation Mode'}
                </label>
                <select
                  value={gameForm.commissionMode}
                  onChange={(e) => {
                    const next = {
                      ...gameLatestRef.current,
                      commissionMode: e.target.value as CommissionMode
                    };
                    gameLatestRef.current = next;
                    setGameForm(next);
                    persistGameForm(next, { immediate: true });
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  <option value="on_profit">
                    {lang === 'bn'
                      ? 'শুধু জয়ের লাভের ওপর (On Win Profit)'
                      : 'On Win Profit Only (Recommended)'}
                  </option>
                  <option value="on_win_payout">
                    {lang === 'bn'
                      ? 'মোট উইন পেআউটের ওপর (On Gross Payout)'
                      : 'On Total Win Payout'}
                  </option>
                  <option value="on_stake">
                    {lang === 'bn'
                      ? 'প্রতি রাউন্ডের স্টেকের ওপর (On Round Stake)'
                      : 'On Round Stake'}
                  </option>
                </select>
              </div>

              <div className="lg:col-span-5">
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  {t.admin.adminCommissionRecipientUid}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={gameForm.adminCommissionRecipientUid || ''}
                    onChange={(e) => {
                      const next = {
                        ...gameLatestRef.current,
                        adminCommissionRecipientUid: e.target.value.trim().slice(0, 50)
                      };
                      gameLatestRef.current = next;
                      setGameForm(next);
                      persistGameForm(next, { immediate: false, skipAuditLog: true });
                    }}
                    onBlur={flushGamePending}
                    placeholder="e.g. 4PVguqWsUzZETHGriIyXZGZUd6M2"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = {
                        ...gameLatestRef.current,
                        adminCommissionRecipientUid: currentUser.uid
                      };
                      gameLatestRef.current = next;
                      setGameForm(next);
                      persistGameForm(next, {
                        immediate: true,
                        toastMsg: lang === 'bn' ? 'আপনার আইডি অ্যাডমিন কমিশন গ্রহীতা হিসেবে সেট হয়েছে!' : 'Set your account ID as commission recipient!'
                      });
                    }}
                    className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.admin.setMyId}
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-wrap items-center justify-start lg:justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleEnableAllGames(true)}
                  className="px-3 py-2 rounded-lg border border-emerald-500/30 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                >
                  {lang === 'bn' ? 'সব গেম চালু করুন' : 'Enable All'}
                </button>
                <button
                  type="button"
                  onClick={() => handleEnableAllGames(false)}
                  className="px-3 py-2 rounded-lg border border-rose-500/30 text-xs font-semibold text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                >
                  {lang === 'bn' ? 'সব গেম বন্ধ করুন' : 'Disable All'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const anyOpen = activeGameIds.some((id) => expandedGameIds[id]);
                    toggleExpandAllGames(!anyOpen);
                  }}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex items-center gap-1.5"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  {activeGameIds.some((id) => expandedGameIds[id])
                    ? lang === 'bn'
                      ? 'সব কাস্টমাইজার বন্ধ'
                      : 'Collapse All'
                    : lang === 'bn'
                    ? 'সব কাস্টমাইজার খুলুন'
                    : 'Expand All'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="md:col-span-4 flex items-center gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={gameForm.globalMaintenance}
                  onChange={(e) => {
                    const next = {
                      ...gameLatestRef.current,
                      globalMaintenance: e.target.checked
                    };
                    gameLatestRef.current = next;
                    setGameForm(next);
                    persistGameForm(next, { immediate: true });
                  }}
                />
                <div>
                  <div className="text-xs font-semibold">
                    {lang === 'bn' ? 'গ্লোবাল গেম মেইনটেন্যান্স' : 'Global Arena Maintenance'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {lang === 'bn' ? 'চালু করলে সব গেম সাময়িক বন্ধ থাকবে' : 'Pause all gameplay across platform'}
                  </div>
                </div>
              </label>

              <div className="md:col-span-8">
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  {lang === 'bn' ? 'গ্লোবাল গেমিং নোটিশ (ঐচ্ছিক)' : 'Global Arena Notice (Optional)'}
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={gameForm.globalNotice}
                  onChange={(e) => {
                    const next = {
                      ...gameLatestRef.current,
                      globalNotice: e.target.value
                    };
                    gameLatestRef.current = next;
                    setGameForm(next);
                    persistGameForm(next, { immediate: false, skipAuditLog: true });
                  }}
                  onBlur={flushGamePending}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: উইকেন্ড টুর্নামেন্টে ১.২৫x বোনাস চালু আছে...'
                      : 'e.g., Weekend 1.25x payout boost active on featured games'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>

            {/* Bot Match User Win Rate Control System */}
            <div className="p-4 rounded-xl border border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-950/25 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Bot className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                      {lang === 'bn'
                        ? 'প্রতিটি গেমের গ্লোবাল উইন রেট / জেতার হার কন্ট্রোল (%)'
                        : 'Global Game Win Rate / RTP Control (%)'}
                    </h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {lang === 'bn'
                        ? 'সকল গেমে ইউজাররা কত শতাংশ জিতবে বা কত শতাংশ পেআউট পাবে তার গ্লোবাল ডিফল্ট নিয়ন্ত্রণ করুন (0% = হাউজ ফেভারড, 50% = নিরপেক্ষ, 100% = ইউজার জিতবে)।'
                        : 'Control the global default percentage of wins/payouts users get across all games (0% = House favored, 50% = Neutral, 100% = User favored).'}
                    </p>
                  </div>
                </div>
                <div className="font-mono text-lg font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                  {gameForm.globalBotWinRatePercent}%
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                <div className="lg:col-span-5 flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={gameForm.globalBotWinRatePercent}
                    onChange={(e) => {
                      const val = clampBotWinRate(Number(e.target.value));
                      const next = { ...gameLatestRef.current, globalBotWinRatePercent: val };
                      gameLatestRef.current = next;
                      setGameForm(next);
                      persistGameForm(next, { immediate: false, skipAuditLog: true });
                    }}
                    onMouseUp={flushGamePending}
                    onTouchEnd={flushGamePending}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                  <div className="flex items-center gap-1 shrink-0">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={gameForm.globalBotWinRatePercent}
                      onChange={(e) => {
                        const val = clampBotWinRate(Number(e.target.value));
                        const next = { ...gameLatestRef.current, globalBotWinRatePercent: val };
                        gameLatestRef.current = next;
                        setGameForm(next);
                        persistGameForm(next, { immediate: false, skipAuditLog: true });
                      }}
                      onBlur={flushGamePending}
                      className="w-16 px-2.5 py-1.5 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-950 font-mono text-xs font-bold text-center tabular-nums"
                    />
                    <span className="text-xs font-mono font-bold text-slate-500">%</span>
                  </div>
                </div>

                <div className="lg:col-span-4 flex flex-wrap items-center gap-1.5">
                  {[
                    { pct: 25, labelBn: '২৫% কঠিন', labelEn: '25% Hard' },
                    { pct: 40, labelBn: '৪০% হাউস', labelEn: '40% House' },
                    { pct: 50, labelBn: '৫০% সমান', labelEn: '50% Fair' },
                    { pct: 65, labelBn: '৬৫% সহজ', labelEn: '65% Boost' },
                    { pct: 80, labelBn: '৮০% ইজি', labelEn: '80% Easy' }
                  ].map((preset) => (
                    <button
                      key={preset.pct}
                      type="button"
                      onClick={() => {
                        const next = {
                          ...gameLatestRef.current,
                          globalBotWinRatePercent: preset.pct
                        };
                        gameLatestRef.current = next;
                        setGameForm(next);
                        persistGameForm(next, {
                          immediate: true,
                          toastMsg:
                            lang === 'bn'
                              ? `গ্লোবাল বট উইন রেট ${preset.pct}% সেট হয়েছে!`
                              : `Global bot win rate set to ${preset.pct}%!`
                        });
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                        gameForm.globalBotWinRatePercent === preset.pct
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-400'
                      }`}
                    >
                      {lang === 'bn' ? preset.labelBn : preset.labelEn}
                    </button>
                  ))}
                </div>

                <div className="lg:col-span-3 flex flex-wrap items-center lg:justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleApplyBotWinRateToAll('follow_global')}
                    className="px-3 py-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'bn' ? 'সব গেমে গ্লোবাল চালু' : 'Sync All to Global'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyBotWinRateToAll('fixed')}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'bn' ? 'সব বট গেমে ফিক্সড দিন' : 'Lock Fixed % to All'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {activeGameIds.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'কোনো সক্রিয় গেম অবশিষ্ট নেই। সব গেম ডিলিট করা হয়েছে।' : 'No active games remaining.'}
            </div>
          ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
            {[...activeGameIds]
              .sort(
                (a, b) =>
                  (gameForm.games[a]?.sortOrder ?? GAME_CATALOG[a].defaultSortOrder) -
                  (gameForm.games[b]?.sortOrder ?? GAME_CATALOG[b].defaultSortOrder)
              )
              .map((gId) => {
                const cfg = gameForm.games[gId] || DEFAULT_GAME_CONFIG;
                const catalogItem = GAME_CATALOG[gId];
                const gSessions = gameSessions.filter((s) => s.gameId === gId);
                const totalStaked = gSessions.reduce((sum, s) => sum + s.stake, 0);
                const totalPaid = gSessions.reduce((sum, s) => sum + s.payout, 0);
                const gameCommissionEarned = gSessions.reduce(
                  (sum, s) => sum + (s.adminCommission || 0),
                  0
                );
                const houseMargin = totalStaked - totalPaid;
                const displayIconUrl = cfg.customImageUrl?.trim() || catalogItem.image;
                const displayTitle =
                  (lang === 'bn' ? cfg.customNameBn?.trim() : cfg.customNameEn?.trim()) ||
                  (lang === 'bn' ? cfg.customNameEn?.trim() : cfg.customNameBn?.trim()) ||
                  gameNames[gId];
                const isExpanded = Boolean(expandedGameIds[gId]);

                return (
                  <div
                    key={gId}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
                  >
                    {/* Header with Original Game Icon */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-14 h-14 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-800 shrink-0 flex items-center justify-center">
                          {displayIconUrl && !failedGameIcons[`${gId}:${displayIconUrl}`] ? (
                            <img
                              src={displayIconUrl}
                              alt={displayTitle}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedGameIcons((p) => ({
                                  ...p,
                                  [`${gId}:${displayIconUrl}`]: true
                                }))
                              }
                              className={`w-full h-full object-cover ${
                                !cfg.enabled || cfg.maintenance ? 'opacity-50 grayscale' : ''
                              }`}
                            />
                          ) : (
                            <Gamepad2 className="w-6 h-6 text-emerald-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono">{gId}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {lang === 'bn'
                                ? GAME_CATEGORY_LABELS[cfg.category || catalogItem.defaultCategory].bn
                                : GAME_CATEGORY_LABELS[cfg.category || catalogItem.defaultCategory].en}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleResetSingleGame(gId)}
                              className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex items-center gap-1"
                            >
                              <RotateCcw className="w-2.5 h-2.5" />
                              {lang === 'bn' ? 'রিসেট' : 'Reset'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setGameDeleteTarget(gId)}
                              className="px-2 py-0.5 rounded border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/60 cursor-pointer flex items-center gap-1"
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                              {lang === 'bn' ? 'ডিলিট' : 'Delete'}
                            </button>
                          </div>
                          <h4 className="font-display font-semibold text-base mt-0.5 truncate">
                            {displayTitle}
                          </h4>
                          <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                            {lang === 'bn' ? 'এডমিন কমিশন:' : 'Admin Commission:'} ৳
                            {gameCommissionEarned.toFixed(2)} ({cfg.adminCommissionPercent}%)
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                        <div>
                          {gSessions.length} {lang === 'bn' ? 'রাউন্ড' : 'rounds'} · ৳{totalStaked.toFixed(0)}{' '}
                          {lang === 'bn' ? 'স্টেক' : 'staked'}
                        </div>
                        <div
                          className={
                            houseMargin >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'
                          }
                        >
                          {lang === 'bn' ? 'নেট:' : 'Net:'} ৳{houseMargin.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    {/* Category Selector */}
                    <div className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {lang === 'bn' ? 'গেম ক্যাটাগরি' : 'Game Category'}
                      </span>
                      <select
                        value={cfg.category || catalogItem.defaultCategory}
                        onChange={(e) =>
                          updateGameControlField(gId, 'category', e.target.value as GameCategory, true)
                        }
                        className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer"
                      >
                        {ALL_GAME_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {lang === 'bn'
                              ? GAME_CATEGORY_LABELS[cat].bn
                              : GAME_CATEGORY_LABELS[cat].en}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Quick Status Switches */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cfg.enabled}
                          onChange={(e) => updateGameControlField(gId, 'enabled', e.target.checked, true)}
                        />
                        <span>{lang === 'bn' ? 'সক্রিয়' : 'Enabled'}</span>
                      </label>
                      <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cfg.maintenance}
                          onChange={(e) => updateGameControlField(gId, 'maintenance', e.target.checked, true)}
                        />
                        <span>{lang === 'bn' ? 'মেইনটেন্যান্স' : 'Maint.'}</span>
                      </label>
                      <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cfg.practiceOnly}
                          onChange={(e) => updateGameControlField(gId, 'practiceOnly', e.target.checked, true)}
                        />
                        <span>{lang === 'bn' ? 'ফ্রি মোড' : 'Practice'}</span>
                      </label>
                      <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cfg.featured}
                          onChange={(e) => updateGameControlField(gId, 'featured', e.target.checked, true)}
                        />
                        <span>{lang === 'bn' ? 'ফিচার্ড' : 'Featured'}</span>
                      </label>
                    </div>

                    {/* Core Economy & Commission Controls */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">
                          {lang === 'bn' ? 'সর্বনিম্ন স্টেক (৳)' : 'Min Stake (৳)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={cfg.minStake}
                          onChange={(e) =>
                            updateGameControlField(gId, 'minStake', Number(e.target.value) || 0)
                          }
                          onBlur={flushGamePending}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">
                          {lang === 'bn' ? 'সর্বোচ্চ স্টেক (৳)' : 'Max Stake (৳)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={50000}
                          value={cfg.maxStake}
                          onChange={(e) =>
                            updateGameControlField(gId, 'maxStake', Number(e.target.value) || 0)
                          }
                          onBlur={flushGamePending}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">
                          {lang === 'bn' ? 'পেআউট স্কেল (x)' : 'Payout Scale'}
                        </label>
                        <input
                          type="number"
                          step="0.05"
                          min={0.1}
                          max={5.0}
                          value={cfg.payoutMultiplierScale}
                          onChange={(e) =>
                            updateGameControlField(
                              gId,
                              'payoutMultiplierScale',
                              Number(e.target.value) || 1
                            )
                          }
                          onBlur={flushGamePending}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-emerald-600 dark:text-emerald-400 mb-1 flex items-center gap-1">
                          <Percent className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'কমিশন (%)' : 'Commission (%)'}</span>
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          max={50}
                          value={cfg.adminCommissionPercent}
                          onChange={(e) =>
                            updateGameControlField(
                              gId,
                              'adminCommissionPercent',
                              Math.max(0, Math.min(50, Number(e.target.value) || 0))
                            )
                          }
                          onBlur={flushGamePending}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-emerald-400/60 dark:border-emerald-700 bg-white dark:bg-slate-950 font-mono text-xs tabular-nums"
                        />
                      </div>
                    </div>

                    {/* Per-Game User Win Rate / RTP Control (for Every Game) */}
                    {(() => {
                      const hasOverride = typeof cfg.botWinRatePercent === 'number' && cfg.botWinRatePercent >= 0;
                      const effectiveRate = hasOverride
                        ? clampBotWinRate(cfg.botWinRatePercent)
                        : gameForm.globalBotWinRatePercent;
                      return (
                        <div className="p-3 rounded-lg border border-indigo-500/25 bg-indigo-50/60 dark:bg-indigo-950/20 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                              <Percent className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {lang === 'bn'
                                  ? 'এই গেমে ইউজারের জেতার হার / উইন রেট (%)'
                                  : 'User Win Rate / RTP (%)'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  updateGameControlField(
                                    gId,
                                    'botWinRatePercent',
                                    hasOverride ? -1 : gameForm.globalBotWinRatePercent,
                                    true
                                  )
                                }
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                                  hasOverride
                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {hasOverride
                                  ? lang === 'bn'
                                    ? 'কাস্টম (গ্লোবাল করুন)'
                                    : 'Custom (Use Global)'
                                  : lang === 'bn'
                                    ? `গ্লোবাল (${gameForm.globalBotWinRatePercent}%)`
                                    : `Global (${gameForm.globalBotWinRatePercent}%)`}
                              </button>
                              <span className="font-mono text-xs font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
                                {effectiveRate}%
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={1}
                              value={effectiveRate}
                              onChange={(e) =>
                                updateGameControlField(
                                  gId,
                                  'botWinRatePercent',
                                  clampBotWinRate(Number(e.target.value))
                                )
                              }
                              onMouseUp={flushGamePending}
                              onTouchEnd={flushGamePending}
                              className="w-full accent-indigo-600 cursor-pointer"
                            />
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={1}
                              value={effectiveRate}
                              onChange={(e) =>
                                updateGameControlField(
                                  gId,
                                  'botWinRatePercent',
                                  clampBotWinRate(Number(e.target.value))
                                )
                              }
                              onBlur={flushGamePending}
                              className="w-14 px-2 py-1 rounded border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-950 font-mono text-xs text-center tabular-nums"
                            />
                          </div>
                        </div>
                      );
                    })()}

                    {/* Expandable Full Customization Drawer */}
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedGameIds((prev) => ({ ...prev, [gId]: !prev[gId] }))
                        }
                        aria-expanded={isExpanded}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>
                            {lang === 'bn'
                              ? 'সকল কিছু কাস্টমাইজ করুন (নাম, বিবরণ, আইকন, স্টেক ও অর্ডার)'
                              : 'Customize Everything (Title, Description, Icon, Stakes & Order)'}
                          </span>
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {isExpanded && (
                        <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                                {lang === 'bn' ? 'কাস্টম নাম (English)' : 'Custom Name (EN)'}
                              </label>
                                <input
                                  type="text"
                                  maxLength={80}
                                  value={cfg.customNameEn}
                                  onChange={(e) =>
                                    updateGameControlField(gId, 'customNameEn', e.target.value)
                                  }
                                  onBlur={flushGamePending}
                                  placeholder={gameNames[gId]}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                                  {lang === 'bn' ? 'কাস্টম নাম (বাংলা)' : 'Custom Name (বাংলা)'}
                                </label>
                                <input
                                  type="text"
                                  maxLength={80}
                                  value={cfg.customNameBn}
                                  onChange={(e) =>
                                    updateGameControlField(gId, 'customNameBn', e.target.value)
                                  }
                                  onBlur={flushGamePending}
                                  placeholder={gameNames[gId]}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                                  {lang === 'bn' ? 'কাস্টম বিবরণ (English)' : 'Custom Description (EN)'}
                                </label>
                                <textarea
                                  rows={2}
                                  maxLength={260}
                                  value={cfg.customDescEn}
                                  onChange={(e) =>
                                    updateGameControlField(gId, 'customDescEn', e.target.value)
                                  }
                                  onBlur={flushGamePending}
                                  placeholder="Default game description (EN)"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                                  {lang === 'bn' ? 'কাস্টম বিবরণ (বাংলা)' : 'Custom Description (বাংলা)'}
                                </label>
                                <textarea
                                  rows={2}
                                  maxLength={260}
                                  value={cfg.customDescBn}
                                  onChange={(e) =>
                                    updateGameControlField(gId, 'customDescBn', e.target.value)
                                  }
                                  onBlur={flushGamePending}
                                  placeholder="ডিফল্ট গেম বিবরণ (বাংলা)"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                                  {lang === 'bn' ? 'মেটা ট্যাগ (English)' : 'Custom Meta Tag (EN)'}
                                </label>
                                <input
                                  type="text"
                                  maxLength={80}
                                  value={cfg.customMetaEn}
                                  onChange={(e) =>
                                    updateGameControlField(gId, 'customMetaEn', e.target.value)
                                  }
                                  onBlur={flushGamePending}
                                  placeholder={catalogItem.defaultMetaEn}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                                  {lang === 'bn' ? 'মেটা ট্যাগ (বাংলা)' : 'Custom Meta Tag (বাংলা)'}
                                </label>
                                <input
                                  type="text"
                                  maxLength={80}
                                  value={cfg.customMetaBn}
                                  onChange={(e) =>
                                    updateGameControlField(gId, 'customMetaBn', e.target.value)
                                  }
                                  onBlur={flushGamePending}
                                  placeholder={catalogItem.defaultMetaBn}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                                />
                              </div>
                            </div>

                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                                  <ImageIcon className="w-3 h-3" />
                                  <span>
                                    {lang === 'bn'
                                      ? 'আইকন / ইমেজ URL (খালি রাখলে অরজিনাল আইকন দেখাবে)'
                                      : 'Custom Icon / Image URL (Leave blank for original icon)'}
                                  </span>
                                </label>
                                {cfg.customImageUrl && (
                                  <button
                                    type="button"
                                    onClick={() => updateGameControlField(gId, 'customImageUrl', '', true)}
                                    className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                                  >
                                    {lang === 'bn' ? 'অরজিনাল আইকন ফিরিয়ে আনুন' : 'Use Original Icon'}
                                  </button>
                                )}
                              </div>
                              <input
                                type="text"
                                maxLength={500}
                                value={cfg.customImageUrl}
                                onChange={(e) =>
                                  updateGameControlField(gId, 'customImageUrl', e.target.value)
                                }
                                onBlur={flushGamePending}
                                placeholder={catalogItem.image}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                              />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                              <div className="sm:col-span-6">
                                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                                  {lang === 'bn'
                                    ? 'কাস্টম স্টেক প্রিসেট (কমা দিয়ে)'
                                    : 'Custom Stake Presets (Comma-separated)'}
                                </label>
                                <input
                                  type="text"
                                  maxLength={80}
                                  value={cfg.customStakePresets}
                                  onChange={(e) =>
                                    updateGameControlField(gId, 'customStakePresets', e.target.value)
                                  }
                                  onBlur={flushGamePending}
                                  placeholder="0, 10, 25, 50, 100, 250"
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                                  {lang === 'bn' ? 'ক্রম (Order)' : 'Sort Order'}
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={999}
                                  value={cfg.sortOrder}
                                  onChange={(e) =>
                                    updateGameControlField(
                                      gId,
                                      'sortOrder',
                                      Math.max(0, Math.min(999, Number(e.target.value) || 0))
                                    )
                                  }
                                  onBlur={flushGamePending}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs tabular-nums"
                                />
                              </div>
                              <label className="sm:col-span-4 flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={cfg.allowCustomStakeInput}
                                  onChange={(e) =>
                                    updateGameControlField(
                                      gId,
                                      'allowCustomStakeInput',
                                      e.target.checked,
                                      true
                                    )
                                  }
                                />
                                <span className="text-[11px] font-medium">
                                  {lang === 'bn' ? 'ফ্রি স্টেক ইনপুট' : 'Custom Stake Input'}
                                </span>
                              </label>
                            </div>

                            <div>
                              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                                {lang === 'bn' ? 'গেম ব্যানার নোট' : 'Game Banner Note'}
                              </label>
                              <input
                                type="text"
                                maxLength={120}
                                value={cfg.bannerNote}
                                onChange={(e) =>
                                  updateGameControlField(gId, 'bannerNote', e.target.value)
                                }
                                onBlur={flushGamePending}
                                placeholder={
                                  lang === 'bn'
                                    ? 'খেলোয়াড়দের জন্য বিশেষ নোট...'
                                    : 'Optional player notice...'
                                }
                                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                              />
                            </div>
                          </div>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
          )}

          {/* Live Multiplayer Rooms Inspector & Force Cancel */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <Swords className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-semibold text-sm">
                    {lang === 'bn' ? 'লাইভ মাল্টিপ্লেয়ার রুম মনিটর ও নিয়ন্ত্রণ' : 'Live Multiplayer Rooms Monitor & Control'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'সকল ফ্রেন্ড ও মাল্টিপ্লেয়ার রুম দেখুন এবং আটকে যাওয়া রুম বাতিল করে খেলোয়াড়দের স্টেক রিফান্ড করুন।'
                      : 'Inspect all live/recent friend rooms and force-cancel stuck rooms to refund locked player stakes.'}
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono text-slate-500">
                {allRooms.filter((r) => r.status === 'waiting' || r.status === 'playing').length}{' '}
                {lang === 'bn' ? 'সক্রিয় রুম' : 'active'} / {allRooms.length}{' '}
                {lang === 'bn' ? 'মোট' : 'total'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40">
                    <th className="py-2.5 px-3">Code / Game</th>
                    <th className="py-2.5 px-3">Host</th>
                    <th className="py-2.5 px-3">Players</th>
                    <th className="py-2.5 px-3 text-right">Stake / Pot</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {allRooms.slice(0, 20).map((rm) => (
                    <tr key={rm.id}>
                      <td className="py-2.5 px-3 font-mono">
                        <div className="font-bold text-slate-900 dark:text-white">{rm.roomCode}</div>
                        <div className="text-[11px] text-slate-500">{gameNames[rm.gameId] || rm.gameId}</div>
                      </td>
                      <td className="py-2.5 px-3">@{rm.hostUsername}</td>
                      <td className="py-2.5 px-3 font-mono">
                        {rm.seats.length}/{rm.maxPlayers} ({rm.playerUids.length} human)
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        <div>৳{rm.stake}</div>
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400">Pot ৳{rm.totalPot}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded font-semibold uppercase text-[10px] ${
                            rm.status === 'playing'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : rm.status === 'waiting'
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                              : rm.status === 'cancelled'
                              ? 'bg-rose-500/15 text-rose-600'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {rm.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {(rm.status === 'waiting' || rm.status === 'playing') ? (
                          <button
                            type="button"
                            disabled={cancellingRoomId === rm.id}
                            onClick={async () => {
                              setCancellingRoomId(rm.id);
                              try {
                                await adminCancelMultiplayerRoom(rm.id, {
                                  uid: currentUser.uid,
                                  username: currentUser.username
                                });
                                onNotifyToast(
                                  lang === 'bn'
                                    ? `রুম ${rm.roomCode} বাতিল করে স্টেক রিফান্ড করা হয়েছে!`
                                    : `Room ${rm.roomCode} cancelled & stakes refunded!`,
                                  'success'
                                );
                              } catch (err) {
                                onNotifyToast(
                                  err instanceof Error ? err.message : 'Failed to cancel room',
                                  'error'
                                );
                              } finally {
                                setCancellingRoomId(null);
                              }
                            }}
                            className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {cancellingRoomId === rm.id
                              ? '...'
                              : lang === 'bn'
                              ? 'বাতিল ও রিফান্ড'
                              : 'Cancel & Refund'}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-mono">
                            {rm.winnerUsername ? `@${rm.winnerUsername}` : '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {allRooms.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-500">
                        {lang === 'bn' ? 'কোনো মাল্টিপ্লেয়ার রুম পাওয়া যায়নি।' : 'No multiplayer rooms recorded yet.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </form>
      )}

      {/* 3.8. PUBLIC PANEL FULL CONTROL */}
      {activeTab === 'public_panel' && (
        <form onSubmit={handleSavePublicPanel} className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-display font-semibold text-base">
                  {lang === 'bn' ? 'পাবলিক ল্যান্ডিং প্যানেল সম্পূর্ণ কন্ট্রোল' : 'Public Landing Panel Master Control'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? 'লগইন না করা ভিজিটররা হোম পেজে কী দেখবেন—ব্র্যান্ড নাম, ব্যানার, সাইন-ইন অনুমতি, সেকশন ভিজিবিলিটি ও টুর্নামেন্ট হাইলাইট সব নিয়ন্ত্রণ করুন।'
                    : 'Control every visible element on the public landing page including sign-in access, announcement banner, section toggles, copy, and tournament highlights.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border whitespace-nowrap ${
                    publicSaveStatus === 'saving'
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-300'
                      : publicSaveStatus === 'error'
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
                      : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      publicSaveStatus === 'saving'
                        ? 'bg-amber-500 animate-pulse'
                        : publicSaveStatus === 'error'
                        ? 'bg-rose-500'
                        : 'bg-emerald-500'
                    }`}
                  />
                  {publicSaveStatus === 'saving'
                    ? lang === 'bn'
                      ? 'সিঙ্ক হচ্ছে...'
                      : 'Syncing...'
                    : publicSaveStatus === 'error'
                    ? lang === 'bn'
                      ? 'সিঙ্ক ব্যর্থ'
                      : 'Sync failed'
                    : lang === 'bn'
                    ? 'লাইভ ও তাৎক্ষণিক কার্যকর'
                    : 'Live · Auto-saved'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const { updatedBy: _u, updatedAt: _t, ...rest } = DEFAULT_PUBLIC_PANEL_SETTINGS;
                    publicLatestRef.current = rest;
                    setPublicForm(rest);
                    persistPublicForm(rest, {
                      immediate: true,
                      toastMsg:
                        lang === 'bn'
                          ? 'পাবলিক প্যানেল ডিফল্টে রিসেট ও কার্যকর হয়েছে!'
                          : 'Public panel reset to defaults and live!'
                    });
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'ডিফল্ট রিসেট' : 'Reset Defaults'}
                </button>
                <button
                  type="submit"
                  disabled={savingPublic}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingPublic
                    ? t.common.loading
                    : lang === 'bn'
                    ? 'এখনই সংরক্ষণ'
                    : 'Save Now'}
                </button>
              </div>
            </div>

            {/* Visibility & Gate Switches */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              {(
                [
                  ['publicSignInEnabled', lang === 'bn' ? 'পাবলিক সাইন-ইন / রেজিস্ট্রেশন চালু' : 'Public Google Sign-In Enabled'],
                  ['maintenanceBannerEnabled', lang === 'bn' ? 'টপ ঘোষণা / মেইনটেন্যান্স ব্যানার' : 'Top Announcement / Maint. Banner'],
                  ['showStarterBonus', lang === 'bn' ? '৳১০০ স্টার্টার বোনাস দেখান' : 'Show ৳100 Starter Bonus CTA'],
                  ['showCapabilitiesStrip', lang === 'bn' ? 'সুবিধা স্ট্রিপ সেকশন' : 'Show Capabilities Strip'],
                  ['showGamesSection', lang === 'bn' ? 'পাবলিক গেমস শোকেস সেকশন' : 'Show Games Showcase Section'],
                  ['showTournamentsSection', lang === 'bn' ? 'টুর্নামেন্ট হাইলাইট সেকশন' : 'Show Tournaments Section'],
                  ['showPaymentsSection', lang === 'bn' ? 'পেমেন্ট গেটওয়ে সেকশন' : 'Show Payments Section'],
                  ['showHelpSection', lang === 'bn' ? 'সাপোর্ট ও হেল্প নোট' : 'Show Help / Support Note'],
                  ['showFooter', lang === 'bn' ? 'পাবলিক ফুটার দেখান' : 'Show Public Footer'],
                  ['showBkashBadge', lang === 'bn' ? 'bKash ব্যাজ ও কার্ড' : 'Show bKash Badge & Card'],
                  ['showNagadBadge', lang === 'bn' ? 'Nagad ব্যাজ ও কার্ড' : 'Show Nagad Badge & Card'],
                  ['showRocketBadge', lang === 'bn' ? 'Rocket ব্যাজ ও কার্ড' : 'Show Rocket Badge & Card'],
                  ['show2faBadge', lang === 'bn' ? 'TOTP 2FA ট্রাস্ট ব্যাজ' : 'Show TOTP 2FA Trust Badge']
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 text-xs font-medium cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(publicForm[key])}
                    onChange={(e) => updatePublicField(key, e.target.checked, true)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Branding & Top Banner Copy */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h4 className="font-display font-semibold text-sm">
              {lang === 'bn' ? 'ব্র্যান্ডিং ও ঘোষণা ব্যানার' : 'Brand Identity & Announcement Banner'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Brand Name (max 40)</label>
                <input
                  type="text"
                  maxLength={40}
                  required
                  value={publicForm.brandName}
                  onChange={(e) => updatePublicField('brandName', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Banner Message (English)</label>
                <input
                  type="text"
                  maxLength={200}
                  value={publicForm.maintenanceBannerTextEn}
                  onChange={(e) => updatePublicField('maintenanceBannerTextEn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Banner Message (বাংলা)</label>
                <input
                  type="text"
                  maxLength={200}
                  value={publicForm.maintenanceBannerTextBn}
                  onChange={(e) => updatePublicField('maintenanceBannerTextBn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Hero Section Copy */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h4 className="font-display font-semibold text-sm">
              {lang === 'bn' ? 'হিরো সেকশন ও কল-টু-অ্যাকশন টেক্সট' : 'Hero Section & Call-To-Action Copy'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Hero Kicker (EN)</label>
                <input
                  type="text"
                  maxLength={120}
                  value={publicForm.heroKickerEn}
                  onChange={(e) => updatePublicField('heroKickerEn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Hero Kicker (বাংলা)</label>
                <input
                  type="text"
                  maxLength={120}
                  value={publicForm.heroKickerBn}
                  onChange={(e) => updatePublicField('heroKickerBn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Hero Title (EN)</label>
                <input
                  type="text"
                  maxLength={140}
                  value={publicForm.heroTitleEn}
                  onChange={(e) => updatePublicField('heroTitleEn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Hero Title (বাংলা)</label>
                <input
                  type="text"
                  maxLength={140}
                  value={publicForm.heroTitleBn}
                  onChange={(e) => updatePublicField('heroTitleBn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Hero Subtitle (EN)</label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={publicForm.heroSubtitleEn}
                  onChange={(e) => updatePublicField('heroSubtitleEn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Hero Subtitle (বাংলা)</label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={publicForm.heroSubtitleBn}
                  onChange={(e) => updatePublicField('heroSubtitleBn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Primary CTA Button (EN)</label>
                <input
                  type="text"
                  maxLength={80}
                  value={publicForm.heroPrimaryCtaEn}
                  onChange={(e) => updatePublicField('heroPrimaryCtaEn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Primary CTA Button (বাংলা)</label>
                <input
                  type="text"
                  maxLength={80}
                  value={publicForm.heroPrimaryCtaBn}
                  onChange={(e) => updatePublicField('heroPrimaryCtaBn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Secondary CTA (EN)</label>
                <input
                  type="text"
                  maxLength={60}
                  value={publicForm.heroSecondaryCtaEn}
                  onChange={(e) => updatePublicField('heroSecondaryCtaEn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Secondary CTA (বাংলা)</label>
                <input
                  type="text"
                  maxLength={60}
                  value={publicForm.heroSecondaryCtaBn}
                  onChange={(e) => updatePublicField('heroSecondaryCtaBn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Hero Image Tag (EN)</label>
                <input
                  type="text"
                  maxLength={80}
                  value={publicForm.heroBannerTagEn}
                  onChange={(e) => updatePublicField('heroBannerTagEn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Hero Image Tag (বাংলা)</label>
                <input
                  type="text"
                  maxLength={80}
                  value={publicForm.heroBannerTagBn}
                  onChange={(e) => updatePublicField('heroBannerTagBn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Hero Image Title (EN)</label>
                <input
                  type="text"
                  maxLength={140}
                  value={publicForm.heroBannerTitleEn}
                  onChange={(e) => updatePublicField('heroBannerTitleEn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Hero Image Title (বাংলা)</label>
                <input
                  type="text"
                  maxLength={140}
                  value={publicForm.heroBannerTitleBn}
                  onChange={(e) => updatePublicField('heroBannerTitleBn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Section Headings, Payments, Support & Footer */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h4 className="font-display font-semibold text-sm">
              {lang === 'bn' ? 'গেমস, পেমেন্ট ও ফুটার টেক্সট' : 'Games, Payments, Help & Footer Copy'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Games Section Title (EN)</label>
                <input
                  type="text"
                  maxLength={120}
                  value={publicForm.gamesTitleEn}
                  onChange={(e) => updatePublicField('gamesTitleEn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Games Section Title (বাংলা)</label>
                <input
                  type="text"
                  maxLength={120}
                  value={publicForm.gamesTitleBn}
                  onChange={(e) => updatePublicField('gamesTitleBn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Games Subtitle (EN)</label>
                <input
                  type="text"
                  maxLength={300}
                  value={publicForm.gamesSubtitleEn}
                  onChange={(e) => updatePublicField('gamesSubtitleEn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Games Subtitle (বাংলা)</label>
                <input
                  type="text"
                  maxLength={300}
                  value={publicForm.gamesSubtitleBn}
                  onChange={(e) => updatePublicField('gamesSubtitleBn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Payments Title (EN)</label>
                <input
                  type="text"
                  maxLength={120}
                  value={publicForm.paymentsTitleEn}
                  onChange={(e) => updatePublicField('paymentsTitleEn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Payments Title (বাংলা)</label>
                <input
                  type="text"
                  maxLength={120}
                  value={publicForm.paymentsTitleBn}
                  onChange={(e) => updatePublicField('paymentsTitleBn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Payments Subtitle (EN)</label>
                <input
                  type="text"
                  maxLength={300}
                  value={publicForm.paymentsSubtitleEn}
                  onChange={(e) => updatePublicField('paymentsSubtitleEn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Payments Subtitle (বাংলা)</label>
                <input
                  type="text"
                  maxLength={300}
                  value={publicForm.paymentsSubtitleBn}
                  onChange={(e) => updatePublicField('paymentsSubtitleBn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Help Note (EN)</label>
                <input
                  type="text"
                  maxLength={300}
                  value={publicForm.helpSubtitleEn}
                  onChange={(e) => updatePublicField('helpSubtitleEn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Help Note (বাংলা)</label>
                <input
                  type="text"
                  maxLength={300}
                  value={publicForm.helpSubtitleBn}
                  onChange={(e) => updatePublicField('helpSubtitleBn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Footer Note (EN)</label>
                <input
                  type="text"
                  maxLength={200}
                  value={publicForm.footerNoteEn}
                  onChange={(e) => updatePublicField('footerNoteEn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Footer Note (বাংলা)</label>
                <input
                  type="text"
                  maxLength={200}
                  value={publicForm.footerNoteBn}
                  onChange={(e) => updatePublicField('footerNoteBn', e.target.value)}
                  onBlur={flushPublicPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Public Tournament Highlights Editor */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h4 className="font-display font-semibold text-sm">
                  {lang === 'bn' ? 'পাবলিক টুর্নামেন্ট হাইলাইট তালিকা (সর্বোচ্চ ৫টি)' : 'Public Tournament Highlights (Max 5)'}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === 'bn' ? 'পাবলিক পেজের টুর্নামেন্ট কার্ডে প্রদর্শিত আইটেমগুলো সম্পাদনা করুন।' : 'Edit the featured cup rows displayed on the landing page.'}
                </p>
              </div>
              {publicForm.tournamentHighlights.length < 5 && (
                <button
                  type="button"
                  onClick={() => {
                    const prev = publicLatestRef.current;
                    const next = {
                      ...prev,
                      tournamentHighlights: [
                        ...prev.tournamentHighlights,
                        { titleEn: 'New Skill Cup', titleBn: 'নতুন স্কিল কাপ', poolText: '৳2,000 Pool' }
                      ]
                    };
                    publicLatestRef.current = next;
                    setPublicForm(next);
                    persistPublicForm(next, { immediate: true, skipAuditLog: true });
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'যোগ করুন' : 'Add Row'}
                </button>
              )}
            </div>

            <div className="space-y-3">
              {publicForm.tournamentHighlights.map((item, idx) => (
                <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40">
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="Title (EN)"
                    value={item.titleEn}
                    onChange={(e) => {
                      const prev = publicLatestRef.current;
                      const next = {
                        ...prev,
                        tournamentHighlights: prev.tournamentHighlights.map((h, i) =>
                          i === idx ? { ...h, titleEn: e.target.value } : h
                        )
                      };
                      publicLatestRef.current = next;
                      setPublicForm(next);
                      persistPublicForm(next, { immediate: false, skipAuditLog: true });
                    }}
                    onBlur={flushPublicPending}
                    className="md:col-span-4 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="Title (বাংলা)"
                    value={item.titleBn}
                    onChange={(e) => {
                      const prev = publicLatestRef.current;
                      const next = {
                        ...prev,
                        tournamentHighlights: prev.tournamentHighlights.map((h, i) =>
                          i === idx ? { ...h, titleBn: e.target.value } : h
                        )
                      };
                      publicLatestRef.current = next;
                      setPublicForm(next);
                      persistPublicForm(next, { immediate: false, skipAuditLog: true });
                    }}
                    onBlur={flushPublicPending}
                    className="md:col-span-4 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                  <input
                    type="text"
                    maxLength={40}
                    placeholder="Pool e.g. ৳5,000 Pool"
                    value={item.poolText}
                    onChange={(e) => {
                      const prev = publicLatestRef.current;
                      const next = {
                        ...prev,
                        tournamentHighlights: prev.tournamentHighlights.map((h, i) =>
                          i === idx ? { ...h, poolText: e.target.value } : h
                        )
                      };
                      publicLatestRef.current = next;
                      setPublicForm(next);
                      persistPublicForm(next, { immediate: false, skipAuditLog: true });
                    }}
                    onBlur={flushPublicPending}
                    className="md:col-span-3 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const prev = publicLatestRef.current;
                      const next = {
                        ...prev,
                        tournamentHighlights: prev.tournamentHighlights.filter((_, i) => i !== idx)
                      };
                      publicLatestRef.current = next;
                      setPublicForm(next);
                      persistPublicForm(next, { immediate: true, skipAuditLog: true });
                    }}
                    className="md:col-span-1 p-2 rounded-lg text-rose-500 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer"
                    aria-label="Remove highlight"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </form>
      )}

      {/* 4. TOURNAMENT MANAGER */}
      {activeTab === 'tournaments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateCup}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
          >
            <h3 className="font-display font-semibold text-base">Create Tournament</h3>
            <input
              type="text"
              placeholder="Title (English)"
              value={cupTitleEn}
              onChange={(e) => setCupTitleEn(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <input
              type="text"
              placeholder="Title (বাংলা)"
              value={cupTitleBn}
              onChange={(e) => setCupTitleBn(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <select
              value={cupGame}
              onChange={(e) => setCupGame(e.target.value as GameId)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              {activeGameIds.map((gId) => (
                <option key={gId} value={gId}>
                  {gameNames[gId] || GAME_CATALOG[gId].defaultNameEn}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                placeholder="Entry ৳"
                value={cupEntry}
                onChange={(e) => setCupEntry(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
              />
              <input
                type="number"
                placeholder="Pool ৳"
                value={cupPrize}
                onChange={(e) => setCupPrize(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
              />
              <input
                type="number"
                placeholder="Max Players"
                value={cupMax}
                onChange={(e) => setCupMax(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={activeGameIds.length === 0}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              Launch Tournament
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="font-display font-semibold text-base">Manage Tournaments</h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {tournaments
                .filter((cup) => !gameForm.games[cup.gameId]?.deleted)
                .map((cup) => {
                const cupImg =
                  gameForm.games[cup.gameId]?.customImageUrl?.trim() ||
                  GAME_CATALOG[cup.gameId]?.image;
                return (
                  <div key={cup.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-800 shrink-0 flex items-center justify-center">
                        {cupImg && !failedGameIcons[`cup:${cup.id}`] ? (
                          <img
                            src={cupImg}
                            alt={cup.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedGameIcons((p) => ({ ...p, [`cup:${cup.id}`]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Trophy className="w-4 h-4 text-amber-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">{cup.title}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          Pool ৳{cup.prizePool} · Entry ৳{cup.entryFee} · {cup.participantCount}/{cup.maxParticipants} · {cup.status}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCupEditTarget(cup);
                          setCupEditDraft({
                            title: cup.title,
                            titleBn: cup.titleBn,
                            gameId: cup.gameId,
                            entryFee: String(cup.entryFee),
                            prizePool: String(cup.prizePool),
                            maxParticipants: String(cup.maxParticipants),
                            status: cup.status,
                            rules: cup.rules,
                            rulesBn: cup.rulesBn
                          });
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        {lang === 'bn' ? 'এডিট' : 'Edit'}
                      </button>
                      {cup.status !== 'completed' && (
                        <button
                          type="button"
                          disabled={finalizingCupId === cup.id}
                          onClick={async () => {
                            setFinalizingCupId(cup.id);
                            try {
                              await adminDistributeTournamentPrizes(cup, currentUser.uid);
                              onNotifyToast(
                                lang === 'bn'
                                  ? 'টুর্নামেন্ট পুরস্কার তাৎক্ষণিক বিতরণ করা হয়েছে!'
                                  : 'Tournament finalized & Top 3 prizes awarded!',
                                'success'
                              );
                            } catch (err) {
                              onNotifyToast(
                                err instanceof Error ? err.message : 'Failed to finalize tournament',
                                'error'
                              );
                            } finally {
                              setFinalizingCupId(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {finalizingCupId === cup.id
                            ? t.common.loading
                            : lang === 'bn'
                            ? 'চূড়ান্ত ও পুরস্কার দিন'
                            : 'Finalize & Award Top 3'}
                        </button>
                      )}
                      {adminRecord.role === 'super_admin' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await adminDeleteTournament(cup.id, cup.title, {
                                uid: currentUser.uid,
                                username: currentUser.username
                              });
                              onNotifyToast(
                                lang === 'bn' ? 'টুর্নামেন্ট মুছে ফেলা হয়েছে।' : 'Tournament deleted.',
                                'info'
                              );
                            } catch (err) {
                              onNotifyToast(
                                err instanceof Error ? err.message : 'Delete failed',
                                'error'
                              );
                            }
                          }}
                          title={lang === 'bn' ? 'মুছে ফেলুন' : 'Delete tournament'}
                          className="p-1.5 rounded-lg border border-rose-500/30 text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 5. SEND NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <form
          onSubmit={handleSendBroadcast}
          className="max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <h3 className="font-display font-semibold text-base">Send User or Platform-Wide Notification</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <select
              value={notifTarget}
              onChange={(e) => setNotifTarget(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="ALL">All Users (Global Broadcast)</option>
              {allUsers.map((u) => (
                <option key={u.uid} value={u.uid}>
                  @{u.username} ({u.displayName})
                </option>
              ))}
            </select>
            <select
              value={notifCategory}
              onChange={(e) => setNotifCategory(e.target.value as typeof notifCategory)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="promo">Promo / Bonus</option>
              <option value="tournament">Tournament</option>
              <option value="payment">Payment</option>
              <option value="security">Security Alert</option>
              <option value="system">System Notice</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Title (English)"
              value={notifTitleEn}
              onChange={(e) => setNotifTitleEn(e.target.value)}
              required
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <input
              type="text"
              placeholder="Title (বাংলা)"
              value={notifTitleBn}
              onChange={(e) => setNotifTitleBn(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Message (English)"
            value={notifBodyEn}
            onChange={(e) => setNotifBodyEn(e.target.value)}
            required
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Message (বাংলা)"
            value={notifBodyBn}
            onChange={(e) => setNotifBodyBn(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
          >
            Send Notification
          </button>
        </form>
      )}

      {/* 6. ADMIN LIVE SUPPORT CONSOLE */}
      {activeTab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-[440px] overflow-y-auto">
            {allTickets.map((tk) => (
              <button
                key={tk.id}
                onClick={() => setSelectedTicket(tk)}
                className={`w-full text-left p-4 cursor-pointer ${
                  selectedTicket?.id === tk.id ? 'bg-emerald-50/60 dark:bg-emerald-950/30' : ''
                }`}
              >
                <div className="flex justify-between text-xs text-slate-500">
                  <span>@{tk.username}</span>
                  <span className="capitalize font-semibold">{tk.status}</span>
                </div>
                <div className="font-semibold text-sm mt-1 truncate">{tk.subject}</div>
                <div className="text-xs text-slate-500 truncate">{tk.lastMessage}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[440px]">
            {selectedTicket ? (() => {
              const liveTicket =
                allTickets.find((tk) => tk.id === selectedTicket.id) || selectedTicket;
              return (
                <>
                  <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm">{liveTicket.subject}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-2">
                        <span>@{liveTicket.username}</span>
                        <span className="uppercase font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                          {liveTicket.status}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {liveTicket.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await adminUpdateTicketStatus(liveTicket.id, 'resolved');
                              setSelectedTicket({ ...liveTicket, status: 'resolved' });
                              onNotifyToast(
                                lang === 'bn' ? 'টিকেট সমাধানকৃত হিসেবে চিহ্নিত হয়েছে।' : 'Ticket marked as resolved!',
                                'success'
                              );
                            } catch (err) {
                              onNotifyToast(
                                err instanceof Error ? err.message : 'Failed to resolve ticket',
                                'error'
                              );
                            }
                          }}
                          className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Mark Resolved
                        </button>
                      )}
                      {adminRecord.role === 'super_admin' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await adminDeleteSupportTicket(liveTicket.id, {
                                uid: currentUser.uid,
                                username: currentUser.username
                              });
                              setSelectedTicket(null);
                              onNotifyToast(
                                lang === 'bn' ? 'টিকেট মুছে ফেলা হয়েছে।' : 'Ticket deleted.',
                                'info'
                              );
                            } catch (err) {
                              onNotifyToast(
                                err instanceof Error ? err.message : 'Failed to delete ticket',
                                'error'
                              );
                            }
                          }}
                          className="p-1.5 rounded border border-rose-500/30 text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                          title={lang === 'bn' ? 'টিকেট মুছুন' : 'Delete ticket'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex-1 p-4 overflow-y-auto space-y-3">
                    {ticketMessages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex flex-col ${m.senderRole === 'staff' ? 'items-end' : 'items-start'}`}
                      >
                        <span className="text-[11px] text-slate-400 mb-0.5">{m.senderName}</span>
                        <div
                          className={`px-3.5 py-2 rounded-xl text-sm max-w-[80%] ${
                            m.senderRole === 'staff'
                              ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800'
                          }`}
                        >
                          {m.text}
                        </div>
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!staffReply.trim()) return;
                      const txt = staffReply;
                      setStaffReply('');
                      try {
                        await sendSupportMessage(
                          liveTicket,
                          currentUser.uid,
                          currentUser.displayName,
                          'staff',
                          txt
                        );
                      } catch (err) {
                        setStaffReply(txt);
                        onNotifyToast(
                          err instanceof Error ? err.message : 'Failed to send reply',
                          'error'
                        );
                      }
                    }}
                    className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2"
                  >
                    <input
                      type="text"
                      value={staffReply}
                      onChange={(e) => setStaffReply(e.target.value)}
                      placeholder="Reply as support staff..."
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      Reply
                    </button>
                  </form>
                </>
              );
            })() : (
              <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
                Select a ticket to reply.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 7. MULTI-LEVEL ROLES & ACCESS CONTROL MODULE */}
      {activeTab === 'roles' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 dark:border-slate-800">
            <h3 className="font-display font-semibold text-base">Multi-Level RBAC Role & Permission Matrix</h3>
            <p className="text-xs text-slate-500 mt-1">
              Assign Super Admin, Finance Admin, Moderator, or Player roles with granular module permissions.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Permissions</th>
                  <th className="py-3 px-4 text-right">Configure</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {allUsers.map((u) => {
                  const rec = adminRecords.find((a) => a.uid === u.uid);
                  return (
                    <tr key={u.uid}>
                      <td className="py-3 px-4 font-medium">
                        {u.displayName} <span className="font-mono text-xs text-slate-500">(@{u.username})</span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">{rec?.role || u.role}</td>
                      <td className="py-3 px-4 text-xs font-mono text-slate-500">
                        {rec ? rec.permissions.join(' · ') : 'standard_player'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => openRoleModal(u)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          Edit Access
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. GATEWAY SETTINGS */}
      {activeTab === 'settings' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await persistGatewayForm(gwForm, {
              immediate: true,
              toastMsg:
                lang === 'bn'
                  ? 'পেমেন্ট গেটওয়ে সেটিংস সংরক্ষিত ও কার্যকর হয়েছে!'
                  : 'Gateway settings saved & live!'
            });
          }}
          className="max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display font-semibold text-base">Payment Gateway Merchant Configuration</h3>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap ${
                gwSaveStatus === 'saving'
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-300'
                  : gwSaveStatus === 'error'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  gwSaveStatus === 'saving'
                    ? 'bg-amber-500 animate-pulse'
                    : gwSaveStatus === 'error'
                    ? 'bg-rose-500'
                    : 'bg-emerald-500'
                }`}
              />
              {gwSaveStatus === 'saving'
                ? lang === 'bn'
                  ? 'সিঙ্ক হচ্ছে...'
                  : 'Syncing...'
                : gwSaveStatus === 'error'
                ? lang === 'bn'
                  ? 'সিঙ্ক ব্যর্থ'
                  : 'Sync failed'
                : lang === 'bn'
                ? 'লাইভ ও তাৎক্ষণিক কার্যকর'
                : 'Live · Auto-saved'}
            </span>
          </div>

          <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'পেমেন্ট গেটওয়ে মেইনটেন্যান্স মোড' : 'Payment Gateway Maintenance Mode'}
              </div>
              <div className="text-[11px] text-slate-500">
                {lang === 'bn'
                  ? 'চালু করলে ওয়ালেটে নতুন ডিপোজিট ও উইথড্রয়াল তাৎক্ষণিক স্থগিত হবে।'
                  : 'Immediately pauses new deposits and withdrawals in the Wallet.'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={gwForm.maintenanceMode}
              onChange={(e) => {
                const next = { ...gwLatestRef.current, maintenanceMode: e.target.checked };
                gwLatestRef.current = next;
                setGwForm(next);
                persistGatewayForm(next, { immediate: true });
              }}
              className="w-4 h-4 accent-amber-500 cursor-pointer"
            />
          </label>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">bKash Merchant / Agent</label>
              <input
                type="text"
                maxLength={20}
                value={gwForm.bkashMerchant}
                onChange={(e) => {
                  const next = { ...gwLatestRef.current, bkashMerchant: e.target.value };
                  gwLatestRef.current = next;
                  setGwForm(next);
                  persistGatewayForm(next, { immediate: false, skipAuditLog: true });
                }}
                onBlur={flushGatewayPending}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Nagad Merchant / Agent</label>
              <input
                type="text"
                maxLength={20}
                value={gwForm.nagadMerchant}
                onChange={(e) => {
                  const next = { ...gwLatestRef.current, nagadMerchant: e.target.value };
                  gwLatestRef.current = next;
                  setGwForm(next);
                  persistGatewayForm(next, { immediate: false, skipAuditLog: true });
                }}
                onBlur={flushGatewayPending}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Rocket Agent</label>
              <input
                type="text"
                maxLength={20}
                value={gwForm.rocketMerchant}
                onChange={(e) => {
                  const next = { ...gwLatestRef.current, rocketMerchant: e.target.value };
                  gwLatestRef.current = next;
                  setGwForm(next);
                  persistGatewayForm(next, { immediate: false, skipAuditLog: true });
                }}
                onBlur={flushGatewayPending}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Min Deposit (৳)</label>
                <input
                  type="number"
                  min={10}
                  value={gwForm.minDeposit}
                  onChange={(e) => {
                    const next = { ...gwLatestRef.current, minDeposit: e.target.value };
                    gwLatestRef.current = next;
                    setGwForm(next);
                    persistGatewayForm(next, { immediate: false, skipAuditLog: true });
                  }}
                  onBlur={flushGatewayPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Min Withdraw (৳)</label>
                <input
                  type="number"
                  min={50}
                  value={gwForm.minWithdraw}
                  onChange={(e) => {
                    const next = { ...gwLatestRef.current, minWithdraw: e.target.value };
                    gwLatestRef.current = next;
                    setGwForm(next);
                    persistGatewayForm(next, { immediate: false, skipAuditLog: true });
                  }}
                  onBlur={flushGatewayPending}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
                />
              </div>
            </div>

            {/* Platform-Wide Commission Rate */}
            <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label
                    htmlFor="platform-commission-rate-input"
                    className="block text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    {lang === 'bn'
                      ? 'প্ল্যাটফর্ম-ব্যাপী কমিশন হার (%)'
                      : 'Platform-Wide Commission Rate (%)'}
                  </label>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    {lang === 'bn'
                      ? 'systemConfig/gatewaySettings ডকুমেন্টে সংরক্ষিত হয় এবং ভবিষ্যতের সকল ডিপোজিট ও উইথড্রয়াল লেনদেনে স্বয়ংক্রিয়ভাবে প্রযোজ্য হয় (০% – ৫০%)।'
                      : 'Saved to systemConfig/gatewaySettings and applied automatically to all future deposits & withdrawals (0% – 50%).'}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 font-mono text-xs font-bold tabular-nums">
                  {(() => {
                    const n = Number(gwForm.platformCommissionRate);
                    const safe = Math.max(0, Math.min(50, Number.isFinite(n) ? n : 0));
                    return `${safe.toFixed(safe % 1 === 0 ? 0 : 2)}%`;
                  })()}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-36">
                  <input
                    id="platform-commission-rate-input"
                    type="number"
                    min={0}
                    max={50}
                    step="0.1"
                    value={gwForm.platformCommissionRate}
                    onChange={(e) => {
                      const next = {
                        ...gwLatestRef.current,
                        platformCommissionRate: e.target.value
                      };
                      gwLatestRef.current = next;
                      setGwForm(next);
                      persistGatewayForm(next, { immediate: false, skipAuditLog: true });
                    }}
                    onBlur={flushGatewayPending}
                    className="w-full pl-3 pr-7 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400 pointer-events-none">
                    %
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[0, 1.5, 2.5, 5, 10].map((preset) => {
                    const isActive = Number(gwForm.platformCommissionRate) === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          const next = {
                            ...gwLatestRef.current,
                            platformCommissionRate: String(preset)
                          };
                          gwLatestRef.current = next;
                          setGwForm(next);
                          persistGatewayForm(next, { immediate: true });
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold cursor-pointer transition ${
                          isActive
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {preset}%
                      </button>
                    );
                  })}
                </div>
              </div>

              {(() => {
                const rawRate = Number(gwForm.platformCommissionRate);
                const rate = Math.max(
                  0,
                  Math.min(50, Number((Number.isFinite(rawRate) ? rawRate : 0).toFixed(2)))
                );
                const sampleGross = 1000;
                const sampleFee = Number(((sampleGross * rate) / 100).toFixed(2));
                const sampleNet = Number((sampleGross - sampleFee).toFixed(2));
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200/70 dark:border-emerald-900/50 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                    <span>
                      {lang === 'bn'
                        ? `উদাহরণ (৳১,০০০ লেনদেন): ফি ৳${sampleFee.toFixed(2)} · নিট ৳${sampleNet.toFixed(2)}`
                        : `Preview (৳1,000 tx): Fee ৳${sampleFee.toFixed(2)} · Net ৳${sampleNet.toFixed(2)}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        handleApplyGlobalCommissionToAll(rate);
                      }}
                      className="font-sans font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                    >
                      {lang === 'bn'
                        ? `সব ${activeGameIds.length}টি গেমেও এই হার প্রয়োগ করুন →`
                        : `Also sync rate to all ${activeGameIds.length} games →`}
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
          >
            {lang === 'bn' ? 'এখনই সংরক্ষণ করুন' : 'Save Gateway Settings'}
          </button>
        </form>
      )}

      {/* User Full Inspect & Edit Modal */}
      {userInspectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveUserEdit}
            className="max-w-xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 my-auto shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-display font-bold text-base">
                  {lang === 'bn' ? 'খেলোয়াড় পরিদর্শন ও সম্পাদনা' : 'Inspect & Edit Player'} — @{userInspectTarget.username}
                </h3>
                <div className="text-[11px] font-mono text-slate-500 mt-0.5">UID: {userInspectTarget.uid}</div>
              </div>
              <button
                type="button"
                onClick={() => setUserInspectTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Private PII & Account Telemetry Panel */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="font-semibold text-slate-700 dark:text-slate-200">
                {lang === 'bn' ? 'ব্যক্তিগত ও পেমেন্ট তথ্য (PII)' : 'Private & Payment Information (PII)'}
              </div>
              {loadingUserPrivate ? (
                <div className="text-slate-500">{t.common.loading}</div>
              ) : userPrivateInfo ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                  <div>Email: <span className="text-slate-900 dark:text-white">{userPrivateInfo.email}</span></div>
                  <div>2FA: <span className="text-slate-900 dark:text-white">{userPrivateInfo.twoFactorEnabled ? 'Enabled' : 'Disabled'}</span></div>
                  <div>bKash: <span className="text-slate-900 dark:text-white">{userPrivateInfo.bkashNumber || '—'}</span></div>
                  <div>Nagad: <span className="text-slate-900 dark:text-white">{userPrivateInfo.nagadNumber || '—'}</span></div>
                  <div>Rocket: <span className="text-slate-900 dark:text-white">{userPrivateInfo.rocketNumber || '—'}</span></div>
                  <div>Referral: <span className="text-slate-900 dark:text-white">{userInspectTarget.referralCode || '—'} ({userInspectTarget.referralCount || 0})</span></div>
                </div>
              ) : (
                <div className="text-slate-500">Private info document unavailable.</div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-500 mb-1">Display Name</label>
                <input
                  type="text"
                  maxLength={60}
                  value={userEditDraft.displayName}
                  onChange={(e) => setUserEditDraft((d) => ({ ...d, displayName: e.target.value }))}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Username</label>
                <input
                  type="text"
                  maxLength={30}
                  value={userEditDraft.username}
                  onChange={(e) => setUserEditDraft((d) => ({ ...d, username: e.target.value }))}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Wallet Balance (৳)</label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={10000000}
                  value={userEditDraft.balance}
                  onChange={(e) => setUserEditDraft((d) => ({ ...d, balance: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Locked Balance (৳)</label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={10000000}
                  value={userEditDraft.lockedBalance}
                  onChange={(e) => setUserEditDraft((d) => ({ ...d, lockedBalance: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Account Status</label>
                <select
                  value={userEditDraft.status}
                  onChange={(e) =>
                    setUserEditDraft((d) => ({ ...d, status: e.target.value as 'active' | 'blocked' }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="active">Active</option>
                  <option value="blocked">Blocked</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Active Room ID</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={userEditDraft.activeRoomId}
                    onChange={(e) => setUserEditDraft((d) => ({ ...d, activeRoomId: e.target.value }))}
                    placeholder="Empty"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                  {userEditDraft.activeRoomId && (
                    <button
                      type="button"
                      onClick={() => setUserEditDraft((d) => ({ ...d, activeRoomId: '' }))}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {userEditDraft.status === 'blocked' && (
              <div className="text-xs">
                <label className="block font-medium text-slate-500 mb-1">Block Reason</label>
                <input
                  type="text"
                  maxLength={200}
                  value={userEditDraft.blockReason}
                  onChange={(e) => setUserEditDraft((d) => ({ ...d, blockReason: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            )}

            <div className="text-xs">
              <label className="block font-medium text-slate-500 mb-1">Bio</label>
              <input
                type="text"
                maxLength={240}
                value={userEditDraft.bio}
                onChange={(e) => setUserEditDraft((d) => ({ ...d, bio: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUserInspectTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={savingUserEdit}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingUserEdit ? t.common.loading : lang === 'bn' ? 'পরিবর্তন সংরক্ষণ' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Transaction Edit Modal */}
      {txEditTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveTxEdit}
            className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <h3 className="font-display font-bold text-base">
              {lang === 'bn' ? 'লেনদেন সম্পাদনা' : 'Edit Transaction'}: {txEditTarget.referenceId}
            </h3>
            <div className="text-xs font-mono text-slate-500">
              @{txEditTarget.username} · {txEditTarget.type} · ৳{txEditTarget.amount.toFixed(2)}
            </div>
            <div className="text-xs">
              <label className="block font-medium text-slate-500 mb-1">Status</label>
              <select
                value={txEditStatus}
                onChange={(e) => setTxEditStatus(e.target.value as TransactionRecord['status'])}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="pending">pending</option>
                <option value="approved">approved</option>
                <option value="rejected">rejected</option>
                <option value="completed">completed</option>
              </select>
            </div>
            <div className="text-xs">
              <label className="block font-medium text-slate-500 mb-1">Admin Note</label>
              <textarea
                rows={3}
                maxLength={240}
                value={txEditNote}
                onChange={(e) => setTxEditNote(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTxEditTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingTxEdit}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingTxEdit ? t.common.loading : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tournament Edit Modal */}
      {cupEditTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveCupEdit}
            className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3 my-auto"
          >
            <h3 className="font-display font-bold text-base">
              {lang === 'bn' ? 'টুর্নামেন্ট সম্পাদনা' : 'Edit Tournament'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-500 mb-1">Title (EN)</label>
                <input
                  type="text"
                  maxLength={100}
                  value={cupEditDraft.title}
                  onChange={(e) => setCupEditDraft((d) => ({ ...d, title: e.target.value }))}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Title (বাংলা)</label>
                <input
                  type="text"
                  maxLength={100}
                  value={cupEditDraft.titleBn}
                  onChange={(e) => setCupEditDraft((d) => ({ ...d, titleBn: e.target.value }))}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Game</label>
                <select
                  value={cupEditDraft.gameId}
                  onChange={(e) => setCupEditDraft((d) => ({ ...d, gameId: e.target.value as GameId }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {activeGameIds.map((gId) => (
                    <option key={gId} value={gId}>
                      {gameNames[gId] || GAME_CATALOG[gId].defaultNameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Status</label>
                <select
                  value={cupEditDraft.status}
                  onChange={(e) =>
                    setCupEditDraft((d) => ({ ...d, status: e.target.value as Tournament['status'] }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="upcoming">upcoming</option>
                  <option value="live">live</option>
                  <option value="completed">completed</option>
                  <option value="cancelled">cancelled</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="block font-medium text-slate-500 mb-1">Entry ৳</label>
                <input
                  type="number"
                  min={0}
                  value={cupEditDraft.entryFee}
                  onChange={(e) => setCupEditDraft((d) => ({ ...d, entryFee: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Prize Pool ৳</label>
                <input
                  type="number"
                  min={1}
                  value={cupEditDraft.prizePool}
                  onChange={(e) => setCupEditDraft((d) => ({ ...d, prizePool: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-500 mb-1">Max Players</label>
                <input
                  type="number"
                  min={2}
                  max={500}
                  value={cupEditDraft.maxParticipants}
                  onChange={(e) => setCupEditDraft((d) => ({ ...d, maxParticipants: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
            </div>
            <div className="text-xs">
              <label className="block font-medium text-slate-500 mb-1">Rules (EN)</label>
              <textarea
                rows={2}
                maxLength={500}
                value={cupEditDraft.rules}
                onChange={(e) => setCupEditDraft((d) => ({ ...d, rules: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="text-xs">
              <label className="block font-medium text-slate-500 mb-1">Rules (বাংলা)</label>
              <textarea
                rows={2}
                maxLength={500}
                value={cupEditDraft.rulesBn}
                onChange={(e) => setCupEditDraft((d) => ({ ...d, rulesBn: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCupEditTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCupEdit}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingCupEdit ? t.common.loading : 'Save Tournament'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Block User Modal */}
      {blockTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmBlock}
            className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <h3 className="font-display font-bold text-base">Block @{blockTarget.username}</h3>
            <input
              type="text"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="Reason for blocking account..."
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBlockTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Block
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Role & Permission Modal */}
      {roleModalUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveRole}
            className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <h3 className="font-display font-bold text-base">Access Control: @{roleModalUser.username}</h3>
            <select
              value={roleDraft}
              onChange={(e) => {
                const r = e.target.value as UserRole;
                setRoleDraft(r);
                setPermsDraft(r === 'user' ? [] : ROLE_DEFAULT_PERMISSIONS[r]);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="user">Player (Standard User)</option>
              <option value="moderator">Moderator</option>
              <option value="finance_admin">Finance Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>

            {roleDraft !== 'user' && (
              <div className="space-y-2 pt-2">
                <div className="text-xs font-medium text-slate-500">Granular Module Permissions</div>
                <div className="grid grid-cols-1 gap-1.5">
                  {ALL_PERMISSIONS.map((perm) => (
                    <label key={perm} className="flex items-center gap-2 text-xs font-mono cursor-pointer">
                      <input
                        type="checkbox"
                        checked={permsDraft.includes(perm)}
                        onChange={(e) => {
                          if (e.target.checked) setPermsDraft([...permsDraft, perm]);
                          else setPermsDraft(permsDraft.filter((p) => p !== perm));
                        }}
                      />
                      {perm}
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRoleModalUser(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                Save Permissions
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Game Confirmation Modal */}
      {gameDeleteTarget && (() => {
        const targetCfg = gameForm.games[gameDeleteTarget];
        const targetCatalog = GAME_CATALOG[gameDeleteTarget];
        const targetTitle =
          (lang === 'bn' ? targetCfg?.customNameBn?.trim() : targetCfg?.customNameEn?.trim()) ||
          (lang === 'bn' ? targetCfg?.customNameEn?.trim() : targetCfg?.customNameBn?.trim()) ||
          gameNames[gameDeleteTarget] ||
          targetCatalog.defaultNameEn;
        const targetImg = targetCfg?.customImageUrl?.trim() || targetCatalog.image;
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-2xl p-6 space-y-4 shadow-2xl">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-800 shrink-0 flex items-center justify-center">
                  {targetImg ? (
                    <img
                      src={targetImg}
                      alt={targetTitle}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Trash2 className="w-5 h-5 text-rose-500" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                    {lang === 'bn' ? 'গেম ডিলিট নিশ্চিত করুন' : 'Confirm Game Deletion'}
                  </h3>
                  <div className="text-xs font-mono text-slate-500 truncate">
                    {targetTitle} ({gameDeleteTarget})
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'bn'
                  ? `আপনি কি নিশ্চিতভাবে "${targetTitle}" গেমটি ডিলিট করতে চান? ডিলিট করলে এটি হোম পেজ, ড্যাশবোর্ড, গেমস হাব, টুর্নামেন্ট এবং অ্যাডমিন তালিকা—সব জায়গা থেকে সম্পূর্ণ মুছে যাবে।`
                  : `Are you sure you want to delete "${targetTitle}"? It will be completely removed from the Landing page, Dashboard, Games Hub, Tournaments, and Admin lists everywhere.`}
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={deletingGame}
                  onClick={() => setGameDeleteTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={deletingGame}
                  onClick={() => void handleConfirmDeleteGame()}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {deletingGame
                      ? t.common.loading
                      : lang === 'bn'
                      ? 'হ্যাঁ, সম্পূর্ণ ডিলিট করুন'
                      : 'Yes, Delete Completely'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Commission Ledger Modal */}
      {isCommissionLedgerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="max-w-4xl w-full max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 bg-slate-50 dark:bg-slate-900/60">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                      {lang === 'bn' ? 'অ্যাডমিন কমিশন লেজার ও অডিট ট্রেইল' : 'Admin Commission Ledger & Audit Trail'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      Firestore Sub-collection:{' '}
                      <span className="text-emerald-600 dark:text-emerald-400">
                        /admins/{commissionOwnerUid}/commissions
                      </span>
                    </p>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCommissionLedgerOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                title="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick KPI Strip inside modal */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-100/70 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 text-xs">
              <div>
                <span className="text-slate-500 text-[11px] block">
                  {lang === 'bn' ? 'মোট সঞ্চিত কমিশন' : 'Total Accumulated'}
                </span>
                <span className="font-mono font-bold text-base text-emerald-600 dark:text-emerald-400">
                  ৳{totalCollectedCommission.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] block">
                  {lang === 'bn' ? 'ডকুমেন্ট ফিল্ড ব্যালেন্স' : 'Admin Doc Field'}
                </span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  ৳{accumulatedFromDoc.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] block">
                  {lang === 'bn' ? 'মোট লেনদেন গণনা' : 'Transaction Count'}
                </span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {totalCommissionCount} ({commissionLogs.length} logged)
                </span>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] block">
                  {lang === 'bn' ? 'সঞ্চয়ের উৎস' : 'Primary Source'}
                </span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  Solo & Match Rooms
                </span>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                <input
                  type="text"
                  value={commSearchTerm}
                  onChange={(e) => setCommSearchTerm(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'ইউজারনেম, গেম বা আইডি দিয়ে খুঁজুন...'
                      : 'Search by username, game, or ID...'
                  }
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs flex-1 max-w-sm"
                />
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCommFilterSource('all')}
                    className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition ${
                      commFilterSource === 'all'
                        ? 'bg-white dark:bg-slate-900 shadow-sm text-slate-900 dark:text-white font-semibold'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {lang === 'bn' ? 'সব' : 'All'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommFilterSource('game_session')}
                    className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition ${
                      commFilterSource === 'game_session'
                        ? 'bg-white dark:bg-slate-900 shadow-sm text-slate-900 dark:text-white font-semibold'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {lang === 'bn' ? 'সোলো গেম' : 'Solo Games'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommFilterSource('multiplayer_room')}
                    className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition ${
                      commFilterSource === 'multiplayer_room'
                        ? 'bg-white dark:bg-slate-900 shadow-sm text-slate-900 dark:text-white font-semibold'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {lang === 'bn' ? 'মাল্টিপ্লেয়ার রুম' : 'Rooms'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommFilterSource('transaction')}
                    className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition ${
                      commFilterSource === 'transaction'
                        ? 'bg-white dark:bg-slate-900 shadow-sm text-slate-900 dark:text-white font-semibold'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {lang === 'bn' ? 'লেনদেন' : 'Transactions'}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleReconcileCommissions}
                  disabled={isReconcilingCommissions}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title="Reconcile missing transactions into sub-collection"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      isReconcilingCommissions ? 'animate-spin text-emerald-500' : ''
                    }`}
                  />
                  {isReconcilingCommissions ? 'Syncing...' : lang === 'bn' ? 'সিঙ্ক' : 'Reconcile'}
                </button>
                <button
                  type="button"
                  onClick={handleExportCommissionsCsv}
                  disabled={commissionLogs.length === 0}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'CSV ডাউনলোড' : 'Export CSV'}
                </button>
              </div>
            </div>

            {/* Table of Entries */}
            <div className="flex-1 overflow-y-auto max-h-[50vh] p-0">
              {(() => {
                const filtered = commissionLogs.filter((log) => {
                  if (commFilterSource !== 'all') {
                    if (commFilterSource === 'transaction') {
                      if (log.sourceType !== 'transaction' && log.sourceType !== 'withdrawal_fee') {
                        return false;
                      }
                    } else if (log.sourceType !== commFilterSource) {
                      return false;
                    }
                  }
                  if (commSearchTerm.trim()) {
                    const q = commSearchTerm.trim().toLowerCase();
                    const matchUser =
                      (log.username || '').toLowerCase().includes(q) ||
                      (log.userId || '').toLowerCase().includes(q);
                    const matchGame =
                      (log.gameTitle || '').toLowerCase().includes(q) ||
                      (log.gameId || '').toLowerCase().includes(q);
                    const matchNote = (log.note || '').toLowerCase().includes(q);
                    const matchId = (log.id || '').toLowerCase().includes(q);
                    if (!matchUser && !matchGame && !matchNote && !matchId) return false;
                  }
                  return true;
                });

                if (filtered.length === 0) {
                  return (
                    <div className="py-12 text-center text-slate-500 text-xs space-y-2">
                      <Receipt className="w-8 h-8 mx-auto text-slate-400 opacity-60" />
                      <p>
                        {commissionLogs.length === 0
                          ? lang === 'bn'
                            ? 'কোনো কমিশন রেকর্ড পাওয়া যায়নি। নতুন গেম রাউন্ড খেললে বা "সিঙ্ক ও রিকনসাইল" বাটনে চাপলে স্বয়ংক্রিয়ভাবে জমা হবে।'
                            : 'No commission records found yet. Click "Reconcile" or play games to accumulate.'
                          : lang === 'bn'
                          ? 'খোঁজার সাথে মেলেনি এমন কোনো রেকর্ড পাওয়া যায়নি।'
                          : 'No matching commission records found.'}
                      </p>
                      {commissionLogs.length === 0 && (
                        <button
                          type="button"
                          onClick={handleReconcileCommissions}
                          disabled={isReconcilingCommissions}
                          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-medium text-xs cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          {lang === 'bn'
                            ? 'অতীতের গেম সেশন থেকে রিকনসাইল করুন'
                            : 'Reconcile Past Rounds Now'}
                        </button>
                      )}
                    </div>
                  );
                }

                return (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 sticky top-0 uppercase tracking-wider">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">Date & Time</th>
                          <th className="py-2.5 px-3 font-semibold">Source</th>
                          <th className="py-2.5 px-3 font-semibold">Game / Room</th>
                          <th className="py-2.5 px-3 font-semibold">Player</th>
                          <th className="py-2.5 px-3 font-semibold text-right">Stake</th>
                          <th className="py-2.5 px-3 font-semibold text-right">Rate</th>
                          <th className="py-2.5 px-3 font-semibold text-right text-emerald-600 dark:text-emerald-400">
                            Commission
                          </th>
                          <th className="py-2.5 px-3 font-semibold text-right">Total Balance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                        {filtered.map((log) => {
                          const createdMs = extractTimestampMillis(log.createdAt);
                          return (
                          <tr
                            key={log.id}
                            className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition"
                          >
                            <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                              {createdMs ? formatLocalizedDate(createdMs, lang, 'short') : '—'}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap font-sans">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                                  log.sourceType === 'game_session'
                                    ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900'
                                    : log.sourceType === 'multiplayer_room'
                                    ? 'bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-900'
                                    : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900'
                                }`}
                              >
                                {log.sourceType === 'game_session'
                                  ? 'Solo Round'
                                  : log.sourceType === 'multiplayer_room'
                                  ? 'Match Room'
                                  : log.sourceType === 'withdrawal_fee'
                                  ? 'Withdrawal Fee'
                                  : log.sourceType === 'transaction'
                                  ? 'Deposit Fee'
                                  : log.sourceType}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-800 dark:text-slate-200 font-sans font-medium whitespace-nowrap">
                              {log.gameTitle ||
                                log.gameId ||
                                (log.sourceType === 'withdrawal_fee'
                                  ? 'Withdrawal Fee'
                                  : log.sourceType === 'transaction'
                                  ? 'Deposit Fee'
                                  : 'Arena Match')}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 font-sans whitespace-nowrap">
                              @{log.username}
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {log.stake ? `৳${log.stake.toFixed(2)}` : '-'}
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-500 whitespace-nowrap">
                              {log.ratePercent ? `${log.ratePercent}%` : '-'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                              +৳{log.amount.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              ৳{log.accumulatedTotal.toFixed(2)}
                            </td>
                          </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-slate-500">
                {lang === 'bn'
                  ? `মোট ${commissionLogs.length}টি কমিশন এন্ট্রি নিবন্ধিত`
                  : `Showing real-time records from /admins/${commissionOwnerUid}/commissions`}
              </span>
              <button
                type="button"
                onClick={() => setIsCommissionLedgerOpen(false)}
                className="px-4 py-2 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium hover:bg-slate-300 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
