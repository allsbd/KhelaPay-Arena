import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testConnection } from './firebase';
import {
  ActiveMatchLaunchParams,
  AdminRecord,
  ALL_GAME_IDS,
  AppView,
  DEFAULT_GAME_SETTINGS,
  DEFAULT_PUBLIC_PANEL_SETTINGS,
  GameControlSettings,
  GameId,
  GameRoom,
  GatewaySettings,
  Language,
  NotificationItem,
  PublicPanelSettings,
  ReferralRecord,
  ROLE_DEFAULT_PERMISSIONS,
  SupportTicket,
  ThemeMode,
  Tournament,
  TransactionRecord,
  UserPrivateInfo,
  UserProfile,
  BOOTSTRAPPED_ADMIN_EMAIL,
  CHECKIN_COOLDOWN_MS
} from './types';
import { useT } from './i18n/translations';
import {
  ensureUserProvisioned,
  joinMultiplayerRoomById,
  seedInitialPlatformData,
  updateUserPreferences
} from './services/firestoreService';
import { normalizeGameRoom } from './utils/firestoreSafe';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingView } from './components/LandingView';
import { DashboardHome } from './components/DashboardHome';
import { GamesHub } from './components/GamesHub';
import { TournamentsView } from './components/TournamentsView';
import { WalletView } from './components/WalletView';
import { TransactionsView } from './components/TransactionsView';
import { ProfileSecurityView } from './components/ProfileSecurityView';
import { ReferralView } from './components/ReferralView';
import { SupportHelpView } from './components/SupportHelpView';
import { AdminPanelView } from './components/AdminPanelView';
import { NotificationsPanel } from './components/NotificationsPanel';
import { DailyCheckInView } from './components/DailyCheckInView';
import { KpiDetailsModal, KpiModalTab } from './components/KpiDetailsModal';
import { DailyRewardModal } from './components/DailyRewardModal';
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
import { soundFx } from './utils/sound';
import { mergeGameSettings, isGameDeleted } from './utils/gameCatalog';
import {
  Bell,
  CheckCircle2,
  Gamepad2,
  Gift,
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
  UserPlus,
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
  platformCommissionRate: 0,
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
  const [view, setView] = useState<AppView>('games');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [isMatchActive, setIsMatchActive] = useState(false);
  const [activeKpiModal, setActiveKpiModal] = useState<KpiModalTab | null>(null);
  const [walletModeRequest, setWalletModeRequest] = useState<{ mode: 'deposit' | 'withdraw'; nonce: number } | null>(null);
  const headerActionsRef = useRef<HTMLDivElement | null>(null);

  const [quickGameId, setQuickGameId] = useState<GameId | null>(null);
  const [activeTournament, setActiveTournament] = useState<Tournament | null>(null);
  const [activeMatchParams, setActiveMatchParams] = useState<ActiveMatchLaunchParams | null>(null);

  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [personalNotifs, setPersonalNotifs] = useState<NotificationItem[]>([]);
  const [broadcastNotifs, setBroadcastNotifs] = useState<NotificationItem[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [pendingInvites, setPendingInvites] = useState<GameRoom[]>([]);
  const [dismissedInviteIds, setDismissedInviteIds] = useState<string[]>([]);
  const [joiningInviteId, setJoiningInviteId] = useState<string | null>(null);
  const [pendingRefCode, setPendingRefCode] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    const fromUrl = new URLSearchParams(window.location.search).get('ref')?.trim().toUpperCase() || '';
    if (/^[A-Z0-9]{4,16}$/.test(fromUrl)) {
      try {
        localStorage.setItem('kp_pending_ref', fromUrl);
      } catch {
        // Ignore storage error
      }
      return fromUrl;
    }
    try {
      return localStorage.getItem('kp_pending_ref') || '';
    } catch {
      return '';
    }
  });
  const [gatewaySettings, setGatewaySettings] = useState<GatewaySettings>(DEFAULT_GATEWAY_SETTINGS);
  const [gameSettings, setGameSettings] = useState<GameControlSettings>(DEFAULT_GAME_SETTINGS);
  const [publicSettings, setPublicSettings] = useState<PublicPanelSettings>(DEFAULT_PUBLIC_PANEL_SETTINGS);

  const [showDailyRewardModal, setShowDailyRewardModal] = useState(false);
  const hasAutoPromptedDailyRef = useRef(false);

  useEffect(() => {
    if (!userProfile || hasAutoPromptedDailyRef.current || isMatchActive) return;
    const lastCheckInMs = extractTimestampMillis(userProfile.lastCheckInAt);
    const canClaim = lastCheckInMs === 0 || Date.now() - lastCheckInMs >= CHECKIN_COOLDOWN_MS;
    if (canClaim) {
      hasAutoPromptedDailyRef.current = true;
      setShowDailyRewardModal(true);
    }
  }, [userProfile, isMatchActive]);

  useEffect(() => {
    if (!notifOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (headerActionsRef.current && !headerActionsRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen]);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [offlineReadOnly, setOfflineReadOnly] = useState(false);
  const pendingAdminRef = useRef(false);

  const isOnline = useOnlineStatus();
  const t = useT(lang);

  const pushToast = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const handleClearTournament = useCallback(() => setActiveTournament(null), []);
  const handleClearPreloadedMatch = useCallback(() => setActiveMatchParams(null), []);
  const handleClearInitialGame = useCallback(() => setQuickGameId(null), []);
  const handleNavigateToWallet = useCallback(() => {
    setWalletModeRequest({ mode: 'deposit', nonce: Date.now() });
    setView('wallet');
  }, []);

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

  // Public real-time listeners so unauthenticated visitors & authenticated users immediately see Admin's Public Panel & Game Controls
  useEffect(() => {
    const unsubPublic = onSnapshot(
      doc(db, 'systemConfig', 'publicSettings'),
      (snap) => {
        if (snap.exists()) {
          setPublicSettings({
            ...DEFAULT_PUBLIC_PANEL_SETTINGS,
            ...(snap.data() as Partial<PublicPanelSettings>)
          });
        }
      },
      () => {}
    );

    const unsubPublicGames = onSnapshot(
      doc(db, 'systemConfig', 'gameSettings'),
      (snap) => {
        if (snap.exists()) {
          setGameSettings(mergeGameSettings(snap.data() as Partial<GameControlSettings>));
        }
      },
      () => {}
    );

    return () => {
      unsubPublic();
      unsubPublicGames();
    };
  }, []);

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
          setReferrals(cached.referrals || []);
          setLang(cached.userProfile.language || 'bn');
          setTheme(cached.userProfile.theme || 'light');
          setLastSyncedAt(cached.lastSyncedAt);
          setOfflineReadOnly(true);
        } else {
          setUserProfile(null);
          setPrivateInfo(null);
          setAdminRecord(null);
          setReferrals([]);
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
        setReferrals(cachedForUser.referrals || []);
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
          if (provisioned.adminRecord || fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
            setView('admin');
          } else {
            pushToast(
              (provisioned.profile.language || 'bn') === 'bn'
                ? 'এই অ্যাকাউন্টে অ্যাডমিন অ্যাক্সেস নেই।'
                : 'This account does not have admin access.',
              'error'
            );
            signOut(auth);
          }
        } else if (typeof window !== 'undefined' && !provisioned.profile.referredBy) {
          const urlRef = new URLSearchParams(window.location.search).get('ref')?.trim().toUpperCase() || '';
          let storedRef = '';
          try {
            storedRef = localStorage.getItem('kp_pending_ref') || '';
          } catch {
            // Ignore
          }
          const activeRef = /^[A-Z0-9]{4,16}$/.test(urlRef) ? urlRef : storedRef;
          if (activeRef && activeRef !== provisioned.profile.referralCode) {
            setView('referral');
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
              const sanitized: UserProfile = {
                ...p,
                balance: typeof p.balance === 'number' ? p.balance : 100,
                lockedBalance: typeof p.lockedBalance === 'number' ? p.lockedBalance : 0,
                currentWinStreak: typeof p.currentWinStreak === 'number' ? p.currentWinStreak : 0,
                bestWinStreak: typeof p.bestWinStreak === 'number' ? p.bestWinStreak : 0,
                totalReferralBonus: typeof p.totalReferralBonus === 'number' ? p.totalReferralBonus : 0,
                totalTournamentPrizes: typeof p.totalTournamentPrizes === 'number' ? p.totalTournamentPrizes : 0,
                totalGameWins: typeof p.totalGameWins === 'number' ? p.totalGameWins : 0,
                gamesPlayed: typeof p.gamesPlayed === 'number' ? p.gamesPlayed : 0,
                checkInStreak: typeof p.checkInStreak === 'number' ? p.checkInStreak : 0,
                referralCount: typeof p.referralCount === 'number' ? p.referralCount : 0
              };
              setUserProfile(sanitized);
              if (p.language) setLang(p.language);
              if (p.theme) setTheme(p.theme);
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
            if (snap.exists()) {
              setGatewaySettings({
                ...DEFAULT_GATEWAY_SETTINGS,
                ...(snap.data() as Partial<GatewaySettings>)
              });
            }
          },
          () => {}
        );

        const u9 = onSnapshot(
          doc(db, 'systemConfig', 'gameSettings'),
          (snap) => {
            if (snap.exists()) {
              setGameSettings(mergeGameSettings(snap.data() as Partial<GameControlSettings>));
            }
          },
          () => {}
        );

        const u10 = onSnapshot(
          query(collection(db, 'referrals'), where('referrerUid', '==', fbUser.uid), limit(50)),
          (snap) => setReferrals(byTimeDesc(snap.docs.map((d) => d.data() as ReferralRecord))),
          (err) => safeHandleSnapshotError(err, OperationType.LIST, 'referrals')
        );

        const u11 = onSnapshot(
          doc(db, 'admins', fbUser.uid),
          (snap) => {
            if (snap.exists()) {
              setAdminRecord(snap.data() as AdminRecord);
            } else if (fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
              setAdminRecord({
                uid: fbUser.uid,
                email: fbUser.email || BOOTSTRAPPED_ADMIN_EMAIL,
                displayName: fbUser.displayName || 'Super Admin',
                role: 'super_admin',
                permissions: ROLE_DEFAULT_PERMISSIONS.super_admin,
                assignedBy: 'system_bootstrap'
              });
            } else {
              setAdminRecord(null);
              setView((prev) => (prev === 'admin' ? 'games' : prev));
            }
          },
          () => {}
        );

        const u12 = onSnapshot(
          query(collection(db, 'gameRooms'), where('invitedUids', 'array-contains', fbUser.uid), limit(15)),
          (snap) => {
            const rooms = snap.docs
              .map((d) => normalizeGameRoom(d.data() as GameRoom))
              .filter(
                (r) =>
                  r.status === 'waiting' &&
                  !r.playerUids.includes(fbUser.uid) &&
                  r.seats.length < r.maxPlayers
              );
            setPendingInvites(rooms);
          },
          () => {}
        );

        unsubs = [u1, u2, u3, u4, u5, u6, u7, u8, u9, u10, u11, u12];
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
      tournaments,
      referrals
    });
    setLastSyncedAt(syncedAt);
  }, [userProfile, privateInfo, adminRecord, transactions, tournaments, referrals, offlineReadOnly, isOnline]);

  const handleSignOut = async () => {
    clearOfflineSnapshot();
    pendingAdminRef.current = false;
    setOfflineReadOnly(false);
    setMobileMenuOpen(false);
    setNotifOpen(false);
    setQuickGameId(null);
    setActiveTournament(null);
    setActiveMatchParams(null);
    setIsMatchActive(false);
    setView('games');
    setUserProfile(null);
    setPrivateInfo(null);
    setAdminRecord(null);
    setTransactions([]);
    setReferrals([]);
    setPendingInvites([]);
    setDismissedInviteIds([]);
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
    const isAdminUrl =
      typeof window !== 'undefined' &&
      (window.location.hash === '#admin' ||
        new URLSearchParams(window.location.search).get('view') === 'admin');
    if (!publicSettings.publicSignInEnabled && !openAdminAfter && !isAdminUrl) {
      pushToast(
        lang === 'bn'
          ? 'অ্যাডমিন সাময়িকভাবে পাবলিক সাইন-ইন বন্ধ রেখেছেন।'
          : 'Public sign-in is temporarily paused by the administrator.',
        'error'
      );
      return;
    }
    pendingAdminRef.current = openAdminAfter;
    setSigningIn(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const userLabel =
        credential.user.displayName || credential.user.email || (lang === 'bn' ? 'খেলোয়াড়' : 'Player');
      pushToast(
        lang === 'bn'
          ? `স্বাগতম, ${userLabel}! গুগল সাইন-ইন সফল হয়েছে।`
          : `Welcome, ${userLabel}! Signed in successfully.`,
        'success'
      );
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

  const visiblePendingInvites = pendingInvites.filter(
    (inv) => !dismissedInviteIds.includes(inv.id) && !isGameDeleted(gameSettings, inv.gameId)
  );

  const lastReadMs = userProfile?.lastReadBroadcastMs || 0;
  const unreadNotifsCount = mergedNotifications.filter((n) => {
    if (n.targetUserId === 'ALL') {
      return extractTimestampMillis(n.createdAt) > lastReadMs;
    }
    return !n.isRead;
  }).length;
  const unreadCount = unreadNotifsCount + visiblePendingInvites.length;

  const handleAcceptInvite = async (inv: GameRoom) => {
    if (!userProfile || isMatchActive) return;
    soundFx.click();
    setJoiningInviteId(inv.id);
    try {
      const joined = await joinMultiplayerRoomById(inv.id, userProfile);
      setActiveTournament(null);
      setQuickGameId(joined.gameId);
      setNotifOpen(false);
      setView('games');
      pushToast(
        lang === 'bn'
          ? `রুম ${joined.roomCode}-এ যোগ দিয়েছেন!`
          : `Joined room ${joined.roomCode}!`,
        'success'
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to join room', 'error');
    } finally {
      setJoiningInviteId(null);
    }
  };

  const lastCheckInMs = extractTimestampMillis(userProfile?.lastCheckInAt);
  const canClaimDailyCheckIn = Boolean(userProfile) && (lastCheckInMs === 0 || Date.now() - lastCheckInMs >= CHECKIN_COOLDOWN_MS);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-sm font-medium text-slate-600 dark:text-slate-400">{t.common.loading}</div>
      </div>
    );
  }

  const activeBrand = publicSettings.brandName?.trim() || t.brand;

  if (!userProfile || !privateInfo) {
    const cachedSnapshot = getOfflineSnapshot();
    return (
      <>
        <LandingView
          lang={lang}
          theme={theme}
          publicSettings={publicSettings}
          gameSettings={gameSettings}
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

  const allNavItems: { id: AppView; label: string; icon: React.ReactNode; visible: boolean; badge?: boolean }[] = [
    { id: 'games', label: t.nav.games, icon: <Gamepad2 className="w-4 h-4" />, visible: true },
    { id: 'dashboard', label: t.nav.dashboard, icon: <LayoutDashboard className="w-4 h-4" />, visible: true },
    {
      id: 'daily_account',
      label: t.nav.dailyAccount,
      icon: <Gift className="w-4 h-4" />,
      visible: true,
      badge: canClaimDailyCheckIn
    },
    { id: 'tournaments', label: t.nav.tournaments, icon: <Trophy className="w-4 h-4" />, visible: true },
    { id: 'wallet', label: t.nav.wallet, icon: <Wallet className="w-4 h-4" />, visible: true },
    { id: 'transactions', label: t.nav.transactions, icon: <ReceiptText className="w-4 h-4" />, visible: true },
    { id: 'referral', label: t.nav.referral, icon: <UserPlus className="w-4 h-4" />, visible: true },
    { id: 'profile', label: t.nav.profile, icon: <UserCog className="w-4 h-4" />, visible: true },
    { id: 'support', label: t.nav.support, icon: <HelpCircle className="w-4 h-4" />, visible: true },
    { id: 'admin', label: t.nav.admin, icon: <ShieldAlert className="w-4 h-4" />, visible: Boolean(adminRecord) }
  ];
  const navItems = allNavItems.filter((item) => item.visible);

  const activeNavLabel =
    view === 'admin' ? t.nav.admin : navItems.find((i) => i.id === view)?.label || t.nav.games;

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            {activeBrand}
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
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === item.id
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge && (
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    view === item.id ? 'bg-white' : 'bg-emerald-500'
                  }`}
                />
              )}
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
              <span className="font-display font-bold text-lg">{activeBrand}</span>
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
                    if (item.id !== 'games') {
                      setQuickGameId(null);
                      setActiveTournament(null);
                    }
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                    view === item.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && (
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        view === item.id ? 'bg-white' : 'bg-emerald-500'
                      }`}
                    />
                  )}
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
        <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-8 py-3 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-sm font-medium text-slate-500 dark:text-slate-400 truncate">
              {activeBrand} <span className="mx-1.5">/</span>{' '}
              <span className="text-slate-900 dark:text-white font-semibold">{activeNavLabel}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveKpiModal('balance')}
            aria-label={t.dashboard.availableBalance}
            title={t.dashboard.availableBalance}
            className="shrink-0 px-3 sm:px-4 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors flex items-center gap-1.5 sm:gap-2 cursor-pointer"
          >
            <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="hidden md:inline text-[11px] font-medium text-slate-600 dark:text-slate-300">
              {t.dashboard.availableBalance}:
            </span>
            <span className="font-mono text-xs sm:text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
              ৳{userProfile.balance.toFixed(2)}
            </span>
          </button>

          <div ref={headerActionsRef} className="flex items-center justify-end gap-2 sm:gap-3 flex-1 min-w-0 relative">
            <button
              onClick={() => {
                setWalletModeRequest({ mode: 'deposit', nonce: Date.now() });
                setView('wallet');
              }}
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

            {notifOpen && (
              <NotificationsPanel
                notifications={mergedNotifications}
                pendingInvites={visiblePendingInvites}
                joiningInviteId={joiningInviteId}
                isMatchActive={view === 'games' && isMatchActive}
                lastReadBroadcastMs={lastReadMs}
                lang={lang}
                onAcceptInvite={handleAcceptInvite}
                onDeclineInvite={(inviteId) => setDismissedInviteIds((prev) => [...prev, inviteId])}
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

          {!(view === 'games' && isMatchActive) &&
            visiblePendingInvites
              .slice(0, 2)
              .map((inv) => (
                <div
                  key={inv.id}
                  className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700/70 flex flex-wrap items-center justify-between gap-3 shadow-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <Gamepad2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {lang === 'bn'
                          ? `@${inv.hostUsername} আপনাকে খেলার আমন্ত্রণ জানিয়েছেন!`
                          : `@${inv.hostUsername} invited you to a live match!`}
                      </div>
                      <div className="text-xs font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {inv.gameId.replace('_', ' ').toUpperCase()} · {inv.roomCode} · ৳{inv.stake} ·{' '}
                        {inv.seats.length}/{inv.maxPlayers}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={joiningInviteId === inv.id}
                      onClick={() => handleAcceptInvite(inv)}
                      className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {joiningInviteId === inv.id
                        ? lang === 'bn' ? 'যোগ দিচ্ছে...' : 'Joining...'
                        : lang === 'bn' ? 'গ্রহণ করে খেলুন' : 'Accept & Play'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDismissedInviteIds((prev) => [...prev, inv.id])}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {lang === 'bn' ? 'বাতিল' : 'Decline'}
                    </button>
                  </div>
                </div>
              ))}

          {view === 'dashboard' && (
            <DashboardHome
              user={userProfile}
              transactions={transactions}
              tournaments={tournaments}
              gameSettings={gameSettings}
              lang={lang}
              onNavigate={setView}
              onOpenKpiModal={(tab) => setActiveKpiModal(tab)}
              onQuickPlay={(gId, launchParams) => {
                if (isGameDeleted(gameSettings, gId)) {
                  pushToast(
                    lang === 'bn' ? 'এই গেমটি বর্তমানে উপলব্ধ নেই।' : 'This game is no longer available.',
                    'error'
                  );
                  return;
                }
                setActiveTournament(null);
                setQuickGameId(gId);
                if (launchParams) {
                  setActiveMatchParams(launchParams);
                } else {
                  setActiveMatchParams(null);
                }
                setView('games');
              }}
              onNotifyToast={pushToast}
            />
          )}

          {view === 'daily_account' && (
            <DailyCheckInView
              user={userProfile}
              lang={lang}
              isOnline={isOnline}
              onNotifyToast={pushToast}
            />
          )}

          {view === 'games' && (
            <GamesHub
              user={userProfile}
              lang={lang}
              gameSettings={gameSettings}
              initialGame={quickGameId}
              activeTournament={activeTournament}
              activePreloadedMatch={activeMatchParams}
              pendingInvites={visiblePendingInvites}
              onClearTournament={handleClearTournament}
              onClearPreloadedMatch={handleClearPreloadedMatch}
              onClearInitialGame={handleClearInitialGame}
              onMatchActiveChange={setIsMatchActive}
              onNavigateToWallet={handleNavigateToWallet}
              onNotifyToast={pushToast}
            />
          )}

          {view === 'tournaments' && (
            <TournamentsView
              user={userProfile}
              lang={lang}
              tournaments={tournaments}
              gameSettings={gameSettings}
              onPlayTournament={(cup) => {
                if (isGameDeleted(gameSettings, cup.gameId)) {
                  pushToast(
                    lang === 'bn' ? 'এই টুর্নামেন্টের গেমটি মুছে ফেলা হয়েছে।' : 'This tournament game is no longer available.',
                    'error'
                  );
                  return;
                }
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
              initialModeRequest={walletModeRequest}
              onNotifyToast={pushToast}
            />
          )}

          {view === 'transactions' && (
            <TransactionsView user={userProfile} transactions={transactions} lang={lang} />
          )}

          {view === 'referral' && (
            <ReferralView
              user={userProfile}
              referrals={referrals}
              lang={lang}
              pendingRefCode={pendingRefCode}
              onClearPendingRefCode={() => {
                setPendingRefCode('');
                try {
                  localStorage.removeItem('kp_pending_ref');
                } catch {
                  // Ignore
                }
              }}
              onNotifyToast={pushToast}
            />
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
              publicSettings={publicSettings}
              lang={lang}
              onNotifyToast={pushToast}
              onSystemSettingsSynced={(synced) => {
                if (synced.gatewaySettings) {
                  setGatewaySettings((prev) =>
                    JSON.stringify(prev) === JSON.stringify(synced.gatewaySettings)
                      ? prev
                      : synced.gatewaySettings!
                  );
                }
                if (synced.gameSettings) {
                  setGameSettings((prev) =>
                    JSON.stringify(prev) === JSON.stringify(synced.gameSettings)
                      ? prev
                      : synced.gameSettings!
                  );
                }
                if (synced.publicSettings) {
                  setPublicSettings((prev) =>
                    JSON.stringify(prev) === JSON.stringify(synced.publicSettings)
                      ? prev
                      : synced.publicSettings!
                  );
                }
                if (synced.tournaments) {
                  setTournaments(synced.tournaments);
                }
              }}
            />
          )}
        </main>
      </div>

      <OfflineIndicator lang={lang} lastSyncedAt={lastSyncedAt} />
      <KpiDetailsModal
        activeTab={activeKpiModal}
        onClose={() => setActiveKpiModal(null)}
        user={userProfile}
        transactions={transactions}
        tournaments={tournaments}
        lang={lang}
        onNavigate={setView}
        onOpenWalletMode={(mode) => {
          setWalletModeRequest({ mode, nonce: Date.now() });
          setView('wallet');
        }}
      />
      {showDailyRewardModal && userProfile && (
        <DailyRewardModal
          user={userProfile}
          lang={lang}
          onClose={() => setShowDailyRewardModal(false)}
          onNotifyToast={pushToast}
        />
      )}
      <ToastStack toasts={toasts} />
    </div>
  );
}

const ToastStack: React.FC<{ toasts: ToastMessage[] }> = ({ toasts }) => {
  if (toasts.length === 0) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          className={`pointer-events-auto px-4 py-3 rounded-xl border text-xs font-medium shadow-lg flex items-center gap-2.5 ${
            item.tone === 'success'
              ? 'bg-emerald-600 border-emerald-500 text-white'
              : item.tone === 'error'
              ? 'bg-rose-600 border-rose-500 text-white'
              : 'bg-slate-900 border-slate-700 text-white'
          }`}
        >
          {item.tone === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{item.text}</span>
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
