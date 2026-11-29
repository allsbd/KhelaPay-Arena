import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testConnection } from './firebase';
import {
  AdminRecord,
  ALL_GAME_IDS,
  AppView,
  DEFAULT_GAME_SETTINGS,
  GameControlSettings,
  GameId,
  GatewaySettings,
  Language,
  NotificationItem,
  SupportTicket,
  ThemeMode,
  Tournament,
  TransactionRecord,
  UserPrivateInfo,
  UserProfile
} from './types';
import { useT } from './i18n/translations';
import {
  ensureUserProvisioned,
  seedInitialPlatformData,
  updateUserPreferences
} from './services/firestoreService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingView } from './components/LandingView';
import { DashboardHome } from './components/DashboardHome';
import { GamesHub } from './components/GamesHub';
import { TournamentsView } from './components/TournamentsView';
import { WalletView } from './components/WalletView';
import { TransactionsView } from './components/TransactionsView';
import { ProfileSecurityView } from './components/ProfileSecurityView';
import { SupportHelpView } from './components/SupportHelpView';
import { AdminPanelView } from './components/AdminPanelView';
import { NotificationsPanel } from './components/NotificationsPanel';
import { AvatarDisplay } from './components/AvatarDisplay';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  clearOfflineSnapshot,
  extractTimestampMillis,
  getOfflineSnapshot,
  saveOfflineSnapshot
} from './utils/offlineCache';
import {
  Bell,
  Gamepad2,
  Globe,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ReceiptText,
  ShieldAlert,
  Sun,
  Trophy,
  UserCog,
  Wallet,
  WifiOff,
  X
} from 'lucide-react';

const DEFAULT_GATEWAY_SETTINGS: GatewaySettings = {
  bkashMerchant: '01711-009988',
  nagadMerchant: '01811-223344',
  rocketMerchant: '01911-556677',
  minDeposit: 50,
  minWithdraw: 100,
  maintenanceMode: false,
  updatedBy: 'system'
};

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

function AppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [adminRecord, setAdminRecord] = useState<AdminRecord | null>(null);

  const [lang, setLang] = useState<Language>('bn');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [view, setView] = useState<AppView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const [quickGameId, setQuickGameId] = useState<GameId | null>(null);
  const [activeTournament, setActiveTournament] = useState<Tournament | null>(null);

  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [personalNotifs, setPersonalNotifs] = useState<NotificationItem[]>([]);
  const [broadcastNotifs, setBroadcastNotifs] = useState<NotificationItem[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [gatewaySettings, setGatewaySettings] = useState<GatewaySettings>(DEFAULT_GATEWAY_SETTINGS);
  const [gameSettings, setGameSettings] = useState<GameControlSettings>(DEFAULT_GAME_SETTINGS);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [offlineReadOnly, setOfflineReadOnly] = useState(false);
  const pendingAdminRef = useRef(false);

  const isOnline = useOnlineStatus();
  const t = useT(lang);

  const pushToast = (text: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  };

  useEffect(() => {
    if (isOnline) {
      testConnection();
    }
  }, [isOnline]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  useEffect(() => {
    const handleHashChange = () => {
      if (typeof window === 'undefined') return;
      if (window.location.hash === '#admin' || new URLSearchParams(window.location.search).get('view') === 'admin') {
        if (userProfile) {
          if (adminRecord) {
            setView('admin');
          } else {
            pushToast(
              lang === 'bn' ? 'এই অ্যাকাউন্টে অ্যাডমিন অ্যাক্সেস নেই।' : 'This account does not have admin access.',
              'error'
            );
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [userProfile, adminRecord, lang]);

  useEffect(() => {
    let unsubs: (() => void)[] = [];

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      unsubs.forEach((u) => u());
      unsubs = [];

      if (!fbUser) {
        const cached = !navigator.onLine ? getOfflineSnapshot() : null;
        if (cached) {
          setUserProfile(cached.userProfile);
          setPrivateInfo(cached.privateInfo);
          setAdminRecord(cached.adminRecord);
          setTransactions(cached.transactions);
          setTournaments(cached.tournaments);
          setLang(cached.userProfile.language || 'bn');
          setTheme(cached.userProfile.theme || 'light');
          setLastSyncedAt(cached.lastSyncedAt);
          setOfflineReadOnly(true);
        } else {
          setUserProfile(null);
          setPrivateInfo(null);
          setAdminRecord(null);
          setOfflineReadOnly(false);
        }
        setAuthReady(true);
        return;
      }

      setOfflineReadOnly(false);
      const cachedForUser = getOfflineSnapshot(fbUser.uid);
      if (cachedForUser) {
        setUserProfile(cachedForUser.userProfile);
        setPrivateInfo(cachedForUser.privateInfo);
        setAdminRecord(cachedForUser.adminRecord);
        setTransactions(cachedForUser.transactions);
        setTournaments(cachedForUser.tournaments);
        setLang(cachedForUser.userProfile.language || 'bn');
        setTheme(cachedForUser.userProfile.theme || 'light');
        setLastSyncedAt(cachedForUser.lastSyncedAt);
      }

      try {
        const provisioned = await ensureUserProvisioned(fbUser);
        setUserProfile(provisioned.profile);
        setPrivateInfo(provisioned.privateInfo);
        setAdminRecord(provisioned.adminRecord);
        setLang(provisioned.profile.language || 'bn');
        setTheme(provisioned.profile.theme || 'light');

        const wantsAdmin =
          pendingAdminRef.current ||
          (typeof window !== 'undefined' &&
            (window.location.hash === '#admin' ||
              new URLSearchParams(window.location.search).get('view') === 'admin'));
        pendingAdminRef.current = false;
        if (wantsAdmin) {
          if (provisioned.adminRecord) {
            setView('admin');
          } else {
            pushToast(
              (provisioned.profile.language || 'bn') === 'bn'
                ? 'এই অ্যাকাউন্টে অ্যাডমিন অ্যাক্সেস নেই।'
                : 'This account does not have admin access.',
              'error'
            );
          }
        }

        if (provisioned.adminRecord && navigator.onLine) {
          seedInitialPlatformData(fbUser.uid);
        }

        const safeHandleSnapshotError = (err: unknown, op: OperationType, path: string) => {
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            return;
          }
          handleFirestoreError(err, op, path);
        };

        // Attach real-time listeners only after auth is verified and provisioned
        const u1 = onSnapshot(
          doc(db, 'users', fbUser.uid),
          (snap) => {
            if (snap.exists()) {
              const p = snap.data() as UserProfile;
              setUserProfile(p);
              setLang(p.language);
              setTheme(p.theme);
            }
          },
          (err) => safeHandleSnapshotError(err, OperationType.GET, `users/${fbUser.uid}`)
        );

        const u2 = onSnapshot(
          doc(db, 'users', fbUser.uid, 'private', 'info'),
          (snap) => {
            if (snap.exists()) setPrivateInfo(snap.data() as UserPrivateInfo);
          },
          (err) => safeHandleSnapshotError(err, OperationType.GET, `users/${fbUser.uid}/private/info`)
        );

        const byTimeDesc = <T extends { createdAt?: unknown; updatedAt?: unknown }>(
          items: T[],
          field: 'createdAt' | 'updatedAt' = 'createdAt'
        ) =>
          [...items].sort((a, b) => extractTimestampMillis(b[field]) - extractTimestampMillis(a[field]));

        const u3 = onSnapshot(
          query(collection(db, 'transactions'), where('userId', '==', fbUser.uid), limit(100)),
          (snap) => setTransactions(byTimeDesc(snap.docs.map((d) => d.data() as TransactionRecord))),
          (err) => safeHandleSnapshotError(err, OperationType.LIST, 'transactions')
        );

        const u4 = onSnapshot(
          query(collection(db, 'tournaments'), orderBy('createdAt', 'desc'), limit(30)),
          (snap) => setTournaments(snap.docs.map((d) => d.data() as Tournament)),
          (err) => safeHandleSnapshotError(err, OperationType.LIST, 'tournaments')
        );

        const u5 = onSnapshot(
          query(collection(db, 'notifications'), where('targetUserId', '==', fbUser.uid), limit(40)),
          (snap) => setPersonalNotifs(byTimeDesc(snap.docs.map((d) => d.data() as NotificationItem))),
          (err) => safeHandleSnapshotError(err, OperationType.LIST, 'notifications')
        );

        const u6 = onSnapshot(
          query(collection(db, 'notifications'), where('targetUserId', '==', 'ALL'), limit(25)),
          (snap) => setBroadcastNotifs(byTimeDesc(snap.docs.map((d) => d.data() as NotificationItem))),
          (err) => safeHandleSnapshotError(err, OperationType.LIST, 'notifications')
        );

        const u7 = onSnapshot(
          query(collection(db, 'supportTickets'), where('userId', '==', fbUser.uid), limit(30)),
          (snap) => setSupportTickets(byTimeDesc(snap.docs.map((d) => d.data() as SupportTicket), 'updatedAt')),
          (err) => safeHandleSnapshotError(err, OperationType.LIST, 'supportTickets')
        );

        const u8 = onSnapshot(
          doc(db, 'systemConfig', 'gatewaySettings'),
          (snap) => {
            if (snap.exists()) setGatewaySettings(snap.data() as GatewaySettings);
          },
          () => {}
        );

        const u9 = onSnapshot(
          doc(db, 'systemConfig', 'gameSettings'),
          (snap) => {
            if (snap.exists()) {
              const raw = snap.data() as Partial<GameControlSettings>;
              const mergedGames = { ...DEFAULT_GAME_SETTINGS.games };
              ALL_GAME_IDS.forEach((gId) => {
                if (raw.games?.[gId]) {
                  mergedGames[gId] = { ...DEFAULT_GAME_SETTINGS.games[gId], ...raw.games[gId] };
                }
              });
              setGameSettings({
                globalMaintenance: Boolean(raw.globalMaintenance),
                globalNotice: typeof raw.globalNotice === 'string' ? raw.globalNotice : '',
                games: mergedGames,
                updatedBy: raw.updatedBy || 'system',
                updatedAt: raw.updatedAt
              });
            }
          },
          () => {}
        );

        unsubs = [u1, u2, u3, u4, u5, u6, u7, u8, u9];
      } catch (error) {
        if (!cachedForUser) {
          pushToast(error instanceof Error ? error.message : 'Sign-in error', 'error');
        }
      } finally {
        setAuthReady(true);
      }
    });

    return () => {
      unsubAuth();
      unsubs.forEach((u) => u());
    };
  }, []);

  useEffect(() => {
    if (!userProfile || !privateInfo || offlineReadOnly || !isOnline) {
      return;
    }
    const syncedAt = saveOfflineSnapshot({
      uid: userProfile.uid,
      userProfile,
      privateInfo,
      adminRecord,
      transactions,
      tournaments
    });
    setLastSyncedAt(syncedAt);
  }, [userProfile, privateInfo, adminRecord, transactions, tournaments, offlineReadOnly, isOnline]);

  const handleSignOut = async () => {
    clearOfflineSnapshot();
    pendingAdminRef.current = false;
    setOfflineReadOnly(false);
    setMobileMenuOpen(false);
    setNotifOpen(false);
    setQuickGameId(null);
    setActiveTournament(null);
    setView('dashboard');
    setUserProfile(null);
    setPrivateInfo(null);
    setAdminRecord(null);
    setTransactions([]);
    setPersonalNotifs([]);
    setBroadcastNotifs([]);
    setSupportTickets([]);
    setLastSyncedAt(null);
    if (typeof window !== 'undefined' && window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    if (auth.currentUser) {
      await signOut(auth);
    }
  };

  const handleEnterOfflineView = () => {
    const cached = getOfflineSnapshot();
    if (!cached) return;
    setUserProfile(cached.userProfile);
    setPrivateInfo(cached.privateInfo);
    setAdminRecord(cached.adminRecord);
    setTransactions(cached.transactions);
    setTournaments(cached.tournaments);
    setLang(cached.userProfile.language || 'bn');
    setTheme(cached.userProfile.theme || 'light');
    setLastSyncedAt(cached.lastSyncedAt);
    setOfflineReadOnly(true);
    setView('transactions');
  };

  const handleGoogleSignIn = async (openAdminAfter = false) => {
    if (!isOnline) {
      pushToast(
        lang === 'bn' ? 'সাইন ইন করতে ইন্টারনেট সংযোগ প্রয়োজন।' : 'Internet connection is required to sign in.',
        'error'
      );
      return;
    }
    pendingAdminRef.current = openAdminAfter;
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      pendingAdminRef.current = false;
      pushToast(err instanceof Error ? err.message : 'Sign-in cancelled', 'error');
    } finally {
      setSigningIn(false);
    }
  };

  const handleToggleLang = () => {
    const next: Language = lang === 'bn' ? 'en' : 'bn';
    setLang(next);
    if (userProfile) {
      updateUserPreferences(userProfile.uid, { language: next });
    }
  };

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    if (userProfile) {
      updateUserPreferences(userProfile.uid, { theme: next });
    }
  };

  const mergedNotifications = [...personalNotifs, ...broadcastNotifs].sort(
    (a, b) => extractTimestampMillis(b.createdAt) - extractTimestampMillis(a.createdAt)
  );

  const lastReadMs = userProfile?.lastReadBroadcastMs || 0;
  const unreadCount = mergedNotifications.filter((n) => {
    if (n.targetUserId === 'ALL') {
      return extractTimestampMillis(n.createdAt) > lastReadMs;
    }
    return !n.isRead;
  }).length;

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-sm font-medium text-slate-600 dark:text-slate-400">{t.common.loading}</div>
      </div>
    );
  }

  if (!userProfile || !privateInfo) {
    const cachedSnapshot = getOfflineSnapshot();
    return (
      <>
        <LandingView
          lang={lang}
          theme={theme}
          onToggleLang={handleToggleLang}
          onToggleTheme={handleToggleTheme}
          onSignIn={() => handleGoogleSignIn(false)}
          signingIn={signingIn}
          offlineSnapshotAvailable={Boolean(cachedSnapshot)}
          onEnterOfflineView={handleEnterOfflineView}
        />
        <OfflineIndicator lang={lang} lastSyncedAt={cachedSnapshot?.lastSyncedAt || null} />
        <ToastStack toasts={toasts} />
      </>
    );
  }

  const allNavItems: { id: AppView; label: string; icon: React.ReactNode; visible: boolean }[] = [
    { id: 'dashboard', label: t.nav.dashboard, icon: <LayoutDashboard className="w-4 h-4" />, visible: true },
    { id: 'games', label: t.nav.games, icon: <Gamepad2 className="w-4 h-4" />, visible: true },
    { id: 'tournaments', label: t.nav.tournaments, icon: <Trophy className="w-4 h-4" />, visible: true },
    { id: 'wallet', label: t.nav.wallet, icon: <Wallet className="w-4 h-4" />, visible: true },
    { id: 'transactions', label: t.nav.transactions, icon: <ReceiptText className="w-4 h-4" />, visible: true },
    { id: 'profile', label: t.nav.profile, icon: <UserCog className="w-4 h-4" />, visible: true },
    { id: 'support', label: t.nav.support, icon: <HelpCircle className="w-4 h-4" />, visible: true }
  ];
  const navItems = allNavItems.filter((item) => item.visible);

  const activeNavLabel =
    view === 'admin' ? t.nav.admin : navItems.find((i) => i.id === view)?.label || t.nav.dashboard;

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            {t.brand}
          </span>
        </div>

        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="text-[11px] text-slate-500">{t.dashboard.availableBalance}</div>
            <div className="font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              ৳{userProfile.balance.toFixed(2)}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setView(item.id);
                if (item.id !== 'games') {
                  setQuickGameId(null);
                  setActiveTournament(null);
                }
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === item.id
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <PWAInstallButton lang={lang} variant="sidebar" />
          <div className="flex items-center gap-2">
            <button
              onClick={handleToggleLang}
              className="flex-1 py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'English' : 'বাংলা'}
            </button>
            <button
              onClick={handleToggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
          </div>
          <button
            onClick={handleSignOut}
            className="w-full py-2 px-3 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t.nav.signOut}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[80vw] bg-white dark:bg-slate-900 h-full flex flex-col z-10 border-r border-slate-200 dark:border-slate-800">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="font-display font-bold text-lg">{t.brand}</span>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1.5">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                    view === item.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <PWAInstallButton lang={lang} variant="sidebar" />
              <div className="flex gap-2">
                <button
                  onClick={handleToggleLang}
                  className="flex-1 py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  {lang === 'bn' ? 'English' : 'বাংলা'}
                </button>
                <button
                  onClick={handleToggleTheme}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                </button>
              </div>
              <button
                onClick={handleSignOut}
                className="w-full py-2 px-3 rounded-lg border border-rose-200 dark:border-rose-900/60 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.nav.signOut}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-sm font-medium text-slate-500 dark:text-slate-400 truncate">
              {t.brand} <span className="mx-1.5">/</span>{' '}
              <span className="text-slate-900 dark:text-white font-semibold">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 relative">
            <button
              onClick={() => setView('wallet')}
              className="hidden sm:inline-flex px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              + {t.common.depositBtn}
            </button>

            <button
              onClick={() => setNotifOpen((o) => !o)}
              aria-label="Notifications"
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 px-1.5 min-w-[18px] h-[18px] rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setView('profile')}
              aria-label={t.nav.profile}
              className="flex items-center gap-2 cursor-pointer"
            >
              <AvatarDisplay avatarUrl={userProfile.avatarUrl} name={userProfile.displayName} size="sm" />
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              title={t.nav.signOut}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t.nav.signOut}</span>
            </button>

            {notifOpen && (
              <NotificationsPanel
                notifications={mergedNotifications}
                lastReadBroadcastMs={lastReadMs}
                lang={lang}
                onMarkAllBroadcastsRead={() => {
                  updateUserPreferences(userProfile.uid, { lastReadBroadcastMs: Date.now() });
                }}
                onClose={() => setNotifOpen(false)}
              />
            )}
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          {!isOnline &&
            (view === 'games' ||
              view === 'tournaments' ||
              view === 'wallet' ||
              view === 'support' ||
              view === 'admin') && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
                <div className="flex items-center gap-2.5">
                  <WifiOff className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? 'আপনি এখন অফলাইনে আছেন। লাইভ গেম, পেমেন্ট ও সাপোর্ট ব্যবহার করতে ইন্টারনেট সংযোগ প্রয়োজন—তবে ড্যাশবোর্ড, প্রোফাইল ও লেনদেনের ইতিহাস অফলাইনে দেখা যাবে।'
                      : 'You are currently offline. Live gameplay, payments, and support require an internet connection, while Dashboard, Profile, and Past Transaction History are available offline.'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setView('profile')}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 font-semibold cursor-pointer"
                  >
                    {t.nav.profile}
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('transactions')}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold cursor-pointer"
                  >
                    {t.nav.transactions}
                  </button>
                </div>
              </div>
            )}

          {userProfile.status === 'blocked' && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex items-start gap-3 text-sm text-rose-700 dark:text-rose-300">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">{t.common.blockedNotice}</div>
                {userProfile.blockReason && (
                  <div className="text-xs mt-1">{userProfile.blockReason}</div>
                )}
              </div>
            </div>
          )}

          {view === 'dashboard' && (
            <DashboardHome
              user={userProfile}
              transactions={transactions}
              tournaments={tournaments}
              gameSettings={gameSettings}
              lang={lang}
              onNavigate={setView}
              onQuickPlay={(gId) => {
                setActiveTournament(null);
                setQuickGameId(gId);
                setView('games');
              }}
            />
          )}

          {view === 'games' && (
            <GamesHub
              user={userProfile}
              lang={lang}
              gameSettings={gameSettings}
              initialGame={quickGameId}
              activeTournament={activeTournament}
              onClearTournament={() => setActiveTournament(null)}
              onNotifyToast={pushToast}
            />
          )}

          {view === 'tournaments' && (
            <TournamentsView
              user={userProfile}
              lang={lang}
              tournaments={tournaments}
              onPlayTournament={(cup) => {
                setActiveTournament(cup);
                setQuickGameId(cup.gameId);
                setView('games');
              }}
              onNotifyToast={pushToast}
            />
          )}

          {view === 'wallet' && (
            <WalletView
              user={userProfile}
              privateInfo={privateInfo}
              gatewaySettings={gatewaySettings}
              lang={lang}
              onNotifyToast={pushToast}
            />
          )}

          {view === 'transactions' && (
            <TransactionsView user={userProfile} transactions={transactions} lang={lang} />
          )}

          {view === 'profile' && (
            <ProfileSecurityView
              user={userProfile}
              privateInfo={privateInfo}
              lang={lang}
              theme={theme}
              onNotifyToast={pushToast}
              onSignOut={handleSignOut}
            />
          )}

          {view === 'support' && (
            <SupportHelpView
              user={userProfile}
              tickets={supportTickets}
              lang={lang}
              onNotifyToast={pushToast}
            />
          )}

          {view === 'admin' && adminRecord && (
            <AdminPanelView
              currentUser={userProfile}
              adminRecord={adminRecord}
              tournaments={tournaments}
              gatewaySettings={gatewaySettings}
              gameSettings={gameSettings}
              lang={lang}
              onNotifyToast={pushToast}
            />
          )}
        </main>
      </div>

      <OfflineIndicator lang={lang} lastSyncedAt={lastSyncedAt} />
      <ToastStack toasts={toasts} />
    </div>
  );
}

const ToastStack: React.FC<{ toasts: ToastMessage[] }> = ({ toasts }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((item) => (
        <div
          key={item.id}
          className={`pointer-events-auto px-4 py-3 rounded-xl border text-xs font-medium shadow-lg ${
            item.tone === 'success'
              ? 'bg-emerald-600 border-emerald-500 text-white'
              : item.tone === 'error'
              ? 'bg-rose-600 border-rose-500 text-white'
              : 'bg-slate-900 border-slate-700 text-white'
          }`}
        >
          {item.text}
        </div>
      ))}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
