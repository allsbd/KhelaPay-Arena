import React, { useState, useEffect } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ActivityLog,
  AdminPermission,
  AdminRecord,
  ALL_GAME_IDS,
  DEFAULT_GAME_SETTINGS,
  GameControlConfig,
  GameControlSettings,
  GameId,
  GameSessionRecord,
  GatewaySettings,
  Language,
  ROLE_DEFAULT_PERMISSIONS,
  SupportMessage,
  SupportTicket,
  Tournament,
  TransactionRecord,
  UserProfile,
  UserRole
} from '../types';
import { useT } from '../i18n/translations';
import {
  adminAssignRole,
  adminCreateTournament,
  adminDistributeTournamentPrizes,
  adminReviewTransaction,
  adminSaveGameSettings,
  adminSaveGatewaySettings,
  adminSendNotification,
  adminToggleUserBlock,
  adminUpdateTicketStatus,
  fetchUserEmailForAdmin,
  sendSupportMessage
} from '../services/firestoreService';
import { downloadCsv } from '../utils/exportCsv';
import { AvatarDisplay } from './AvatarDisplay';
import {
  BarChart3,
  BellRing,
  Check,
  Download,
  Gamepad2,
  Lock,
  MessageSquare,
  RotateCcw,
  Save,
  Send,
  Settings,
  Shield,
  Trophy,
  Unlock,
  Users,
  Wallet,
  X
} from 'lucide-react';

interface AdminPanelViewProps {
  currentUser: UserProfile;
  adminRecord: AdminRecord;
  tournaments: Tournament[];
  gatewaySettings: GatewaySettings;
  gameSettings: GameControlSettings;
  lang: Language;
  onNotifyToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

type AdminTab =
  | 'analytics'
  | 'payments'
  | 'users'
  | 'games'
  | 'tournaments'
  | 'notifications'
  | 'support'
  | 'roles'
  | 'settings';

const ALL_PERMISSIONS: AdminPermission[] = [
  'approve_payments',
  'manage_users',
  'manage_games',
  'manage_tournaments',
  'send_broadcasts',
  'reply_support',
  'manage_roles',
  'view_analytics'
];

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  currentUser,
  adminRecord,
  tournaments,
  gatewaySettings,
  gameSettings,
  lang,
  onNotifyToast
}) => {
  const t = useT(lang);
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
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [allTickets, setAllTickets] = useState<SupportTicket[]>([]);
  const [adminRecords, setAdminRecords] = useState<AdminRecord[]>([]);
  const [gameSessions, setGameSessions] = useState<GameSessionRecord[]>([]);

  // Payment filter & review note
  const [txStatusFilter, setTxStatusFilter] = useState<'pending' | 'all'>('pending');
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  // Block modal state
  const [blockTarget, setBlockTarget] = useState<UserProfile | null>(null);
  const [blockReason, setBlockReason] = useState('');
  const [selectedActivityUser, setSelectedActivityUser] = useState<string>('all');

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
  const [gwForm, setGwForm] = useState({
    bkashMerchant: gatewaySettings.bkashMerchant,
    nagadMerchant: gatewaySettings.nagadMerchant,
    rocketMerchant: gatewaySettings.rocketMerchant,
    minDeposit: String(gatewaySettings.minDeposit),
    minWithdraw: String(gatewaySettings.minWithdraw),
    maintenanceMode: gatewaySettings.maintenanceMode
  });

  useEffect(() => {
    setGwForm({
      bkashMerchant: gatewaySettings.bkashMerchant,
      nagadMerchant: gatewaySettings.nagadMerchant,
      rocketMerchant: gatewaySettings.rocketMerchant,
      minDeposit: String(gatewaySettings.minDeposit),
      minWithdraw: String(gatewaySettings.minWithdraw),
      maintenanceMode: gatewaySettings.maintenanceMode
    });
  }, [gatewaySettings]);

  // Game controls form
  const [gameForm, setGameForm] = useState<{
    globalMaintenance: boolean;
    globalNotice: string;
    games: Record<GameId, GameControlConfig>;
  }>({
    globalMaintenance: gameSettings.globalMaintenance,
    globalNotice: gameSettings.globalNotice,
    games: gameSettings.games
  });
  const [savingGames, setSavingGames] = useState(false);

  useEffect(() => {
    setGameForm({
      globalMaintenance: gameSettings.globalMaintenance,
      globalNotice: gameSettings.globalNotice,
      games: gameSettings.games
    });
  }, [gameSettings]);

  // Real-time listeners for Admin Console
  useEffect(() => {
    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snap) => setAllUsers(snap.docs.map((d) => d.data() as UserProfile)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );
    const unsubTx = onSnapshot(
      query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => setAllTx(snap.docs.map((d) => d.data() as TransactionRecord)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
    );
    const unsubLogs = onSnapshot(
      query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => setActivityLogs(snap.docs.map((d) => d.data() as ActivityLog)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'activityLogs')
    );
    const unsubTickets = onSnapshot(
      query(collection(db, 'supportTickets'), orderBy('updatedAt', 'desc'), limit(60)),
      (snap) => setAllTickets(snap.docs.map((d) => d.data() as SupportTicket)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'supportTickets')
    );
    const unsubAdmins = onSnapshot(
      collection(db, 'admins'),
      (snap) => setAdminRecords(snap.docs.map((d) => d.data() as AdminRecord)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'admins')
    );
    const unsubSessions = onSnapshot(
      query(collection(db, 'gameSessions'), orderBy('createdAt', 'desc'), limit(200)),
      (snap) => setGameSessions(snap.docs.map((d) => d.data() as GameSessionRecord)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'gameSessions')
    );

    return () => {
      unsubUsers();
      unsubTx();
      unsubLogs();
      unsubTickets();
      unsubAdmins();
      unsubSessions();
    };
  }, []);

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
  const totalDeposits = allTx
    .filter((tx) => tx.type === 'deposit' && tx.status === 'approved')
    .reduce((s, tx) => s + tx.amount, 0);
  const totalWithdrawals = allTx
    .filter((tx) => tx.type === 'withdrawal' && tx.status === 'approved')
    .reduce((s, tx) => s + tx.amount, 0);
  const totalGameEntries = allTx
    .filter((tx) => tx.type === 'game_entry' || tx.type === 'tournament_entry')
    .reduce((s, tx) => s + tx.amount, 0);
  const totalPayouts = allTx
    .filter((tx) => tx.type === 'game_win' || tx.type === 'tournament_prize')
    .reduce((s, tx) => s + tx.amount, 0);

  const pendingRequests = allTx.filter(
    (tx) => tx.status === 'pending' && (tx.type === 'deposit' || tx.type === 'withdrawal')
  );

  const chartSeries = [
    { label: 'Deposits', value: totalDeposits, color: '#059669' },
    { label: 'Withdrawals', value: totalWithdrawals, color: '#d97706' },
    { label: 'Entries', value: totalGameEntries, color: '#334155' },
    { label: 'Payouts', value: totalPayouts, color: '#0ea5e9' }
  ];
  const maxChartVal = Math.max(100, ...chartSeries.map((c) => c.value));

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

  const gameNames: Record<GameId, string> = {
    cards21: t.games.cards21.name,
    treasure_grid: t.games.treasureGrid.name,
    mosaic_2048: t.games.mosaic2048.name,
    speed_blitz: t.games.speedBlitz.name,
    memory_flip: t.games.memoryFlip.name,
    dice_duel: t.games.diceDuel.name,
    color_reflex: t.games.colorReflex.name
  };

  const updateGameControlField = <K extends keyof GameControlConfig>(
    gId: GameId,
    field: K,
    value: GameControlConfig[K]
  ) => {
    setGameForm((prev) => ({
      ...prev,
      games: {
        ...prev.games,
        [gId]: {
          ...prev.games[gId],
          [field]: value
        }
      }
    }));
  };

  const handleSaveGameControls = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGames(true);
    try {
      const sanitizedGames = { ...gameForm.games };
      ALL_GAME_IDS.forEach((gId) => {
        const cur = sanitizedGames[gId];
        const minStake = Math.max(0, Math.min(1000, Number(cur.minStake) || 0));
        const maxStake = Math.max(minStake, Math.min(10000, Number(cur.maxStake) || 250));
        const payoutMultiplierScale = Math.max(
          0.5,
          Math.min(2.0, Number(Number(cur.payoutMultiplierScale || 1).toFixed(2)))
        );
        sanitizedGames[gId] = {
          enabled: Boolean(cur.enabled),
          maintenance: Boolean(cur.maintenance),
          practiceOnly: Boolean(cur.practiceOnly),
          featured: Boolean(cur.featured),
          minStake,
          maxStake,
          payoutMultiplierScale,
          bannerNote: (cur.bannerNote || '').trim().slice(0, 120)
        };
      });

      await adminSaveGameSettings(
        {
          globalMaintenance: gameForm.globalMaintenance,
          globalNotice: gameForm.globalNotice.trim().slice(0, 200),
          games: sanitizedGames
        },
        currentUser.uid,
        currentUser.username
      );
      onNotifyToast(
        lang === 'bn' ? 'গেম কন্ট্রোল সেটিংস সংরক্ষিত হয়েছে!' : 'Game control settings saved!',
        'success'
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to save game settings', 'error');
    } finally {
      setSavingGames(false);
    }
  };

  const allTabs: { id: AdminTab; label: string; icon: React.ReactNode; visible: boolean }[] = [
    { id: 'analytics', label: t.admin.tabs.analytics, icon: <BarChart3 className="w-4 h-4" />, visible: hasPerm('view_analytics') },
    { id: 'payments', label: `${t.admin.tabs.payments} (${pendingRequests.length})`, icon: <Wallet className="w-4 h-4" />, visible: hasPerm('approve_payments') },
    { id: 'users', label: t.admin.tabs.users, icon: <Users className="w-4 h-4" />, visible: hasPerm('manage_users') },
    { id: 'games', label: t.admin.tabs.games, icon: <Gamepad2 className="w-4 h-4" />, visible: hasPerm('manage_games') },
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

        <button
          onClick={handleExportReport}
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          {t.common.exportCsv}
        </button>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <h2 className="font-display font-semibold text-base">Platform Volume Overview (৳ BDT)</h2>
              <svg viewBox="0 0 480 200" className="w-full h-52">
                {chartSeries.map((bar, i) => {
                  const barH = Math.max(8, Math.round((bar.value / maxChartVal) * 140));
                  const x = 35 + i * 110;
                  const y = 160 - barH;
                  return (
                    <g key={bar.label}>
                      <rect x={x} y={y} width={60} height={barH} rx={6} fill={bar.color} />
                      <text
                        x={x + 30}
                        y={y - 8}
                        textAnchor="middle"
                        className="fill-slate-700 dark:fill-slate-300 text-[11px] font-mono font-semibold"
                      >
                        ৳{Math.round(bar.value)}
                      </text>
                      <text
                        x={x + 30}
                        y={184}
                        textAnchor="middle"
                        className="fill-slate-500 text-[11px]"
                      >
                        {bar.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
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
                        {tx.gateway.toUpperCase()} {tx.accountNumber ? `· ${tx.accountNumber}` : ''}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">{tx.referenceId}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                        ৳{tx.amount.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {tx.status === 'pending' ? (
                          <div className="inline-flex items-center gap-2">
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
                          </div>
                        ) : (
                          <span className="text-xs font-semibold capitalize text-slate-500">{tx.status}</span>
                        )}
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
                        ৳{u.balance.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{u.gamesPlayed}</td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span className={u.status === 'active' ? 'text-emerald-600' : 'text-rose-600'}>
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => setSelectedActivityUser(u.uid)}
                            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
                          >
                            Logs
                          </button>
                          {u.uid !== currentUser.uid && (
                            <button
                              onClick={() => {
                                if (u.status === 'blocked') {
                                  adminToggleUserBlock(u, false, '', currentUser.uid);
                                } else {
                                  setBlockTarget(u);
                                  setBlockReason('');
                                }
                              }}
                              className={`px-2.5 py-1 rounded text-xs font-semibold text-white flex items-center gap-1 cursor-pointer ${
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
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-display font-semibold text-base">
                  {lang === 'bn' ? 'গ্লোবাল গেমিং অ্যারেনা কন্ট্রোল' : 'Global Gaming Arena Switch'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? 'সকল গেম চালু/বন্ধ, মেইনটেন্যান্স নোটিশ, স্টেক সীমা এবং পেআউট স্কেল রিয়েল-টাইমে নিয়ন্ত্রণ করুন।'
                    : 'Control game availability, maintenance locks, stake caps, and payout scaling across all 7 games in real time.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setGameForm({
                      globalMaintenance: DEFAULT_GAME_SETTINGS.globalMaintenance,
                      globalNotice: DEFAULT_GAME_SETTINGS.globalNotice,
                      games: DEFAULT_GAME_SETTINGS.games
                    })
                  }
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
                    ? 'সব গেম সেটিংস সংরক্ষণ করুন'
                    : 'Save All Game Controls'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="md:col-span-4 flex items-center gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={gameForm.globalMaintenance}
                  onChange={(e) =>
                    setGameForm((prev) => ({ ...prev, globalMaintenance: e.target.checked }))
                  }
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
                  onChange={(e) =>
                    setGameForm((prev) => ({ ...prev, globalNotice: e.target.value }))
                  }
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: উইকেন্ড টুর্নামেন্টে ১.২৫x বোনাস চালু আছে...'
                      : 'e.g., Weekend 1.25x payout boost active on featured games'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {ALL_GAME_IDS.map((gId) => {
              const cfg = gameForm.games[gId];
              const gSessions = gameSessions.filter((s) => s.gameId === gId);
              const totalStaked = gSessions.reduce((sum, s) => sum + s.stake, 0);
              const totalPaid = gSessions.reduce((sum, s) => sum + s.payout, 0);
              const houseMargin = totalStaked - totalPaid;

              return (
                <div
                  key={gId}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono text-slate-500">{gId}</div>
                      <h4 className="font-display font-semibold text-base">{gameNames[gId]}</h4>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      <div>
                        {gSessions.length} {lang === 'bn' ? 'রাউন্ড' : 'rounds'} · ৳{totalStaked.toFixed(0)} {lang === 'bn' ? 'স্টেক' : 'staked'}
                      </div>
                      <div className={houseMargin >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}>
                        {lang === 'bn' ? 'নেট:' : 'Net:'} ৳{houseMargin.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cfg.enabled}
                        onChange={(e) => updateGameControlField(gId, 'enabled', e.target.checked)}
                      />
                      <span>{lang === 'bn' ? 'সক্রিয়' : 'Enabled'}</span>
                    </label>
                    <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cfg.maintenance}
                        onChange={(e) => updateGameControlField(gId, 'maintenance', e.target.checked)}
                      />
                      <span>{lang === 'bn' ? 'মেইনটেন্যান্স' : 'Maint.'}</span>
                    </label>
                    <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cfg.practiceOnly}
                        onChange={(e) => updateGameControlField(gId, 'practiceOnly', e.target.checked)}
                      />
                      <span>{lang === 'bn' ? 'ফ্রি মোড' : 'Practice'}</span>
                    </label>
                    <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cfg.featured}
                        onChange={(e) => updateGameControlField(gId, 'featured', e.target.checked)}
                      />
                      <span>{lang === 'bn' ? 'ফিচার্ড' : 'Featured'}</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        {lang === 'bn' ? 'সর্বনিম্ন স্টেক (৳)' : 'Min Stake (৳)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        value={cfg.minStake}
                        onChange={(e) =>
                          updateGameControlField(gId, 'minStake', Number(e.target.value) || 0)
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        {lang === 'bn' ? 'সর্বোচ্চ স্টেক (৳)' : 'Max Stake (৳)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        value={cfg.maxStake}
                        onChange={(e) =>
                          updateGameControlField(gId, 'maxStake', Number(e.target.value) || 0)
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        {lang === 'bn' ? 'পেআউট স্কেল (x)' : 'Payout Scale'}
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        min={0.5}
                        max={2.0}
                        value={cfg.payoutMultiplierScale}
                        onChange={(e) =>
                          updateGameControlField(
                            gId,
                            'payoutMultiplierScale',
                            Number(e.target.value) || 1
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      {lang === 'bn' ? 'গেম ব্যানার নোট' : 'Game Banner Note'}
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={cfg.bannerNote}
                      onChange={(e) => updateGameControlField(gId, 'bannerNote', e.target.value)}
                      placeholder={
                        lang === 'bn' ? 'খেলোয়াড়দের জন্য বিশেষ নোট...' : 'Optional player notice...'
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                  </div>
                </div>
              );
            })}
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
              <option value="mosaic_2048">Tile 2048 Clash</option>
              <option value="cards21">Royal 21 Card Duel</option>
              <option value="treasure_grid">Emerald Vault Grid</option>
              <option value="speed_blitz">Speed Math Blitz</option>
              <option value="memory_flip">Pattern Memory Matrix</option>
              <option value="dice_duel">Tactical Dice Duel</option>
              <option value="color_reflex">Chroma Reflex Sprint</option>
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
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
            >
              Launch Tournament
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="font-display font-semibold text-base">Manage Tournaments</h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {tournaments.map((cup) => (
                <div key={cup.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm">{cup.title}</div>
                    <div className="text-xs text-slate-500 font-mono">
                      Pool ৳{cup.prizePool} · Entry ৳{cup.entryFee} · {cup.participantCount}/{cup.maxParticipants} · {cup.status}
                    </div>
                  </div>
                  {cup.status !== 'completed' && (
                    <button
                      onClick={() => adminDistributeTournamentPrizes(cup, currentUser.uid)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
                    >
                      Finalize & Award Top 3
                    </button>
                  )}
                </div>
              ))}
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
            {selectedTicket ? (
              <>
                <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-sm">{selectedTicket.subject}</div>
                    <div className="text-xs text-slate-500">@{selectedTicket.username}</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => adminUpdateTicketStatus(selectedTicket.id, 'resolved')}
                      className="px-3 py-1 rounded bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Mark Resolved
                    </button>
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
                    await sendSupportMessage(selectedTicket, currentUser.uid, currentUser.displayName, 'staff', txt);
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
                    className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    Reply
                  </button>
                </form>
              </>
            ) : (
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
            await adminSaveGatewaySettings(
              {
                bkashMerchant: gwForm.bkashMerchant,
                nagadMerchant: gwForm.nagadMerchant,
                rocketMerchant: gwForm.rocketMerchant,
                minDeposit: Number(gwForm.minDeposit) || 50,
                minWithdraw: Number(gwForm.minWithdraw) || 100,
                maintenanceMode: gwForm.maintenanceMode
              },
              currentUser.uid
            );
            onNotifyToast('Gateway settings saved!', 'success');
          }}
          className="max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <h3 className="font-display font-semibold text-base">Payment Gateway Merchant Configuration</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">bKash Merchant / Agent</label>
              <input
                type="text"
                value={gwForm.bkashMerchant}
                onChange={(e) => setGwForm({ ...gwForm, bkashMerchant: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Nagad Merchant / Agent</label>
              <input
                type="text"
                value={gwForm.nagadMerchant}
                onChange={(e) => setGwForm({ ...gwForm, nagadMerchant: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Rocket Agent</label>
              <input
                type="text"
                value={gwForm.rocketMerchant}
                onChange={(e) => setGwForm({ ...gwForm, rocketMerchant: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Min Deposit (৳)</label>
                <input
                  type="number"
                  value={gwForm.minDeposit}
                  onChange={(e) => setGwForm({ ...gwForm, minDeposit: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Min Withdraw (৳)</label>
                <input
                  type="number"
                  value={gwForm.minWithdraw}
                  onChange={(e) => setGwForm({ ...gwForm, minWithdraw: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
                />
              </div>
            </div>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
          >
            Save Gateway Settings
          </button>
        </form>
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
    </div>
  );
};
