import { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { extractTimestampMillis } from '../utils/offlineCache';
import { encodeFirestoreGameState, normalizeGameRoom } from '../utils/firestoreSafe';
import {
  calculateCommissionSplit,
  GAME_CATALOG,
  mergeGameSettings,
  sanitizeGameControlConfig
} from '../utils/gameCatalog';
import {
  ActivityLog,
  AdminCommissionRecord,
  AdminPermission,
  AdminRecord,
  ALL_GAME_IDS,
  AVATAR_PRESETS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  CHECKIN_COOLDOWN_MS,
  CommissionMode,
  DAILY_CHECKIN_REWARDS,
  DEFAULT_GAME_SETTINGS,
  DEFAULT_PUBLIC_PANEL_SETTINGS,
  GameControlSettings,
  GameId,
  GameRoom,
  GameRoomSeat,
  GameSessionRecord,
  GatewaySettings,
  INVITEE_BONUS_BDT,
  Language,
  MULTIPLAYER_GAME_CAPS,
  MultiplayerGameId,
  PaymentGateway,
  PlayerDirectoryEntry,
  PublicPanelSettings,
  REFERRER_BONUS_BDT,
  ROLE_DEFAULT_PERMISSIONS,
  SeatColor,
  SupportTicket,
  ThemeMode,
  Tournament,
  TransactionRecord,
  UserPrivateInfo,
  UserProfile,
  UserRole
} from '../types';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function sanitizeUsername(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24);
  return cleaned.length >= 2 ? cleaned : `player_${Math.floor(1000 + Math.random() * 9000)}`;
}

async function generateUniqueReferralCode(uid: string): Promise<string> {
  const baseSeed = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const baseCandidate = `KP${(baseSeed + 'PLAYER').slice(0, 6)}`;
  const candidates = [
    baseCandidate,
    `KP${Math.random().toString(36).replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase().padEnd(6, 'X')}`,
    `KP${Date.now().toString(36).toUpperCase().slice(-6)}`
  ];
  for (const cand of candidates) {
    const clean = cand.replace(/[^A-Z0-9]/g, '').slice(0, 12);
    if (clean.length < 4) continue;
    try {
      const snap = await getDoc(doc(db, 'referralCodes', clean));
      if (!snap.exists()) return clean;
    } catch {
      return clean;
    }
  }
  return `KP${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
}

export async function logActivity(
  userId: string,
  username: string,
  action: string,
  details: string,
  severity: 'info' | 'warning' | 'critical' = 'info'
) {
  const logId = makeId('log');
  const path = `activityLogs/${logId}`;
  try {
    await setDoc(doc(db, 'activityLogs', logId), {
      id: logId,
      userId,
      username: username.slice(0, 30),
      action: action.slice(0, 80),
      details: details.slice(0, 300),
      severity,
      createdAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function ensureUserProvisioned(fbUser: FirebaseUser): Promise<{
  profile: UserProfile;
  privateInfo: UserPrivateInfo;
  adminRecord: AdminRecord | null;
}> {
  const uid = fbUser.uid;
  const userRef = doc(db, 'users', uid);
  const privRef = doc(db, 'users', uid, 'private', 'info');
  const adminRef = doc(db, 'admins', uid);

  let profileSnap;
  try {
    profileSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  const isBootAdmin =
    fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  if (!profileSnap.exists()) {
    const baseName = fbUser.displayName?.trim() || fbUser.email?.split('@')[0] || 'Player';
    const username = sanitizeUsername(baseName.toLowerCase().replace(/\s+/g, '_'));
    const referralCode = await generateUniqueReferralCode(uid);
    const newProfile: Record<string, unknown> = {
      uid,
      displayName: baseName.slice(0, 60),
      username,
      avatarUrl: fbUser.photoURL && fbUser.photoURL.length <= 500 ? fbUser.photoURL : AVATAR_PRESETS[0],
      bio: '',
      language: 'bn',
      theme: 'light',
      role: 'user',
      status: 'active',
      balance: 100,
      lockedBalance: 0,
      totalDeposited: 0,
      totalWithdrawn: 0,
      totalGameWins: 0,
      totalTournamentPrizes: 0,
      totalReferralBonus: 100,
      gamesPlayed: 0,
      currentWinStreak: 0,
      bestWinStreak: 0,
      twoFactorEnabled: false,
      lastReadBroadcastMs: 0,
      referralCode,
      referralCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    try {
      const batch = writeBatch(db);
      batch.set(userRef, newProfile);
      batch.set(doc(db, 'referralCodes', referralCode), {
        code: referralCode,
        ownerUid: uid,
        ownerUsername: username.slice(0, 30),
        createdAt: serverTimestamp()
      });
      batch.set(doc(db, 'playerDirectory', uid), {
        uid,
        username,
        usernameLower: username.toLowerCase(),
        displayName: baseName.slice(0, 60),
        displayNameLower: baseName.slice(0, 60).toLowerCase(),
        avatarUrl: newProfile.avatarUrl as string,
        gamesPlayed: 0,
        updatedAt: serverTimestamp()
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
    }

    const txId = `welcome_${uid}`;
    try {
      await setDoc(doc(db, 'transactions', txId), {
        txId,
        userId: uid,
        username,
        type: 'bonus',
        amount: 100,
        gateway: 'wallet',
        referenceId: `WELCOME_${uid.slice(0, 8)}`,
        status: 'completed',
        balanceBefore: 0,
        balanceAfter: 100,
        note: 'Welcome Starter Bonus (৳100)',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } catch {
      // Skip if already created
    }

    await logActivity(uid, username, 'account_created', 'New player account provisioned with starter wallet.');
  } else {
    const existingData = profileSnap.data() as UserProfile;
    if (!existingData.referralCode && (typeof navigator === 'undefined' || navigator.onLine)) {
      try {
        const referralCode = await generateUniqueReferralCode(uid);
        const batch = writeBatch(db);
        batch.set(doc(db, 'referralCodes', referralCode), {
          code: referralCode,
          ownerUid: uid,
          ownerUsername: (existingData.username || 'player').slice(0, 30),
          createdAt: serverTimestamp()
        });
        batch.update(userRef, {
          referralCode,
          ...(typeof existingData.referralCount === 'number' ? {} : { referralCount: 0 }),
          updatedAt: serverTimestamp()
        });
        await batch.commit();
      } catch {
        // Retry cleanly on next online session if offline or race
      }
    }
    if (typeof navigator === 'undefined' || navigator.onLine) {
      const uname = (existingData.username || 'player').slice(0, 30);
      const dname = (existingData.displayName || uname).slice(0, 60);
      setDoc(doc(db, 'playerDirectory', uid), {
        uid,
        username: uname,
        usernameLower: uname.toLowerCase(),
        displayName: dname,
        displayNameLower: dname.toLowerCase(),
        avatarUrl: (existingData.avatarUrl || AVATAR_PRESETS[0]).slice(0, 500),
        gamesPlayed: existingData.gamesPlayed || 0,
        updatedAt: serverTimestamp()
      }).catch(() => {});
      logActivity(uid, existingData.username || 'player', 'user_login', 'Signed in via Google Authentication.').catch(
        () => {}
      );
    }
  }

  let privSnap;
  try {
    privSnap = await getDoc(privRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/private/info`);
  }

  if (!privSnap.exists()) {
    const newPriv = {
      uid,
      email: (fbUser.email || 'user@khelapay.local').slice(0, 150),
      bkashNumber: '',
      nagadNumber: '',
      rocketNumber: '',
      twoFactorSecret: '',
      twoFactorEnabled: false,
      backupCodes: [],
      updatedAt: serverTimestamp()
    };
    try {
      await setDoc(privRef, newPriv);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}/private/info`);
    }
  }

  let adminRecord: AdminRecord | null = null;
  try {
    const adminSnap = await getDoc(adminRef);
    if (adminSnap.exists()) {
      adminRecord = adminSnap.data() as AdminRecord;
    } else if (isBootAdmin) {
      const bootAdmin: Record<string, unknown> = {
        uid,
        email: fbUser.email || BOOTSTRAPPED_ADMIN_EMAIL,
        displayName: (fbUser.displayName || 'Super Admin').slice(0, 60),
        role: 'super_admin',
        permissions: ROLE_DEFAULT_PERMISSIONS.super_admin,
        assignedBy: 'system_bootstrap',
        accumulatedCommission: 0,
        commissionCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      await setDoc(adminRef, bootAdmin);
      await updateDoc(userRef, { role: 'super_admin', updatedAt: serverTimestamp() });
      adminRecord = bootAdmin as unknown as AdminRecord;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `admins/${uid}`);
  }

  if (isBootAdmin && !adminRecord) {
    adminRecord = {
      uid,
      email: fbUser.email || BOOTSTRAPPED_ADMIN_EMAIL,
      displayName: fbUser.displayName || 'Super Admin',
      role: 'super_admin',
      permissions: ROLE_DEFAULT_PERMISSIONS.super_admin,
      assignedBy: 'system_bootstrap',
      accumulatedCommission: 0,
      commissionCount: 0
    };
  }

  const finalProfileSnap = await getDoc(userRef);
  const finalPrivSnap = await getDoc(privRef);
  const pData = (finalProfileSnap.data() || {}) as UserProfile;
  const sanitizedProfile: UserProfile = {
    ...pData,
    balance: typeof pData.balance === 'number' ? pData.balance : 100,
    lockedBalance: typeof pData.lockedBalance === 'number' ? pData.lockedBalance : 0,
    currentWinStreak: typeof pData.currentWinStreak === 'number' ? pData.currentWinStreak : 0,
    bestWinStreak: typeof pData.bestWinStreak === 'number' ? pData.bestWinStreak : 0,
    totalReferralBonus: typeof pData.totalReferralBonus === 'number' ? pData.totalReferralBonus : 0,
    totalTournamentPrizes: typeof pData.totalTournamentPrizes === 'number' ? pData.totalTournamentPrizes : 0,
    totalGameWins: typeof pData.totalGameWins === 'number' ? pData.totalGameWins : 0,
    gamesPlayed: typeof pData.gamesPlayed === 'number' ? pData.gamesPlayed : 0,
    checkInStreak: typeof pData.checkInStreak === 'number' ? pData.checkInStreak : 0,
    referralCount: typeof pData.referralCount === 'number' ? pData.referralCount : 0
  };

  return {
    profile: sanitizedProfile,
    privateInfo: finalPrivSnap.data() as UserPrivateInfo,
    adminRecord
  };
}

export async function seedInitialPlatformData(adminUid: string) {
  try {
    const gwRef = doc(db, 'systemConfig', 'gatewaySettings');
    const gwSnap = await getDoc(gwRef);
    if (!gwSnap.exists()) {
      await setDoc(gwRef, {
        bkashMerchant: '01711-009988',
        nagadMerchant: '01811-223344',
        rocketMerchant: '01911-556677',
        minDeposit: 50,
        minWithdraw: 100,
        platformCommissionRate: 0,
        maintenanceMode: false,
        updatedBy: adminUid,
        updatedAt: serverTimestamp()
      });
    } else if (typeof gwSnap.data().platformCommissionRate !== 'number') {
      await updateDoc(gwRef, {
        platformCommissionRate: 0,
        updatedBy: adminUid,
        updatedAt: serverTimestamp()
      });
    }

    const adminSelfRef = doc(db, 'admins', adminUid);
    const adminSelfSnap = await getDoc(adminSelfRef);
    if (adminSelfSnap.exists()) {
      const aData = adminSelfSnap.data() as AdminRecord;
      if (typeof aData.accumulatedCommission !== 'number' || typeof aData.commissionCount !== 'number') {
        await updateDoc(adminSelfRef, {
          ...(typeof aData.accumulatedCommission !== 'number' ? { accumulatedCommission: 0 } : {}),
          ...(typeof aData.commissionCount !== 'number' ? { commissionCount: 0 } : {}),
          updatedAt: serverTimestamp()
        });
      }
    }

    const gameCfgRef = doc(db, 'systemConfig', 'gameSettings');
    const gameCfgSnap = await getDoc(gameCfgRef);
    if (!gameCfgSnap.exists()) {
      await setDoc(gameCfgRef, {
        globalMaintenance: DEFAULT_GAME_SETTINGS.globalMaintenance,
        globalNotice: DEFAULT_GAME_SETTINGS.globalNotice,
        globalCommissionPercent: DEFAULT_GAME_SETTINGS.globalCommissionPercent,
        globalBotWinRatePercent: DEFAULT_GAME_SETTINGS.globalBotWinRatePercent ?? 50,
        commissionMode: DEFAULT_GAME_SETTINGS.commissionMode,
        adminCommissionRecipientUid: adminUid,
        games: DEFAULT_GAME_SETTINGS.games,
        updatedBy: adminUid,
        updatedAt: serverTimestamp()
      });
    } else {
      const existingData = gameCfgSnap.data() as Partial<GameControlSettings>;
      const existingGames = (existingData.games || {}) as Record<string, Record<string, unknown>>;
      const needsUpgrade =
        typeof existingData.globalCommissionPercent !== 'number' ||
        typeof existingData.globalBotWinRatePercent !== 'number' ||
        !existingData.commissionMode ||
        !existingData.adminCommissionRecipientUid ||
        ALL_GAME_IDS.some(
          (gId) =>
            !(gId in existingGames) ||
            typeof existingGames[gId]?.adminCommissionPercent !== 'number' ||
            typeof existingGames[gId]?.botWinRatePercent !== 'number' ||
            typeof existingGames[gId]?.customNameEn !== 'string' ||
            typeof existingGames[gId]?.sortOrder !== 'number'
        );
      if (needsUpgrade) {
        const merged = mergeGameSettings(existingData);
        await setDoc(gameCfgRef, {
          globalMaintenance: merged.globalMaintenance,
          globalNotice: merged.globalNotice.slice(0, 200),
          globalCommissionPercent: merged.globalCommissionPercent,
          globalBotWinRatePercent: merged.globalBotWinRatePercent ?? 50,
          commissionMode: merged.commissionMode,
          adminCommissionRecipientUid: (merged.adminCommissionRecipientUid || adminUid).slice(0, 50),
          games: merged.games,
          updatedBy: adminUid,
          updatedAt: serverTimestamp()
        });
      }
    }

    const pubCfgRef = doc(db, 'systemConfig', 'publicSettings');
    const pubCfgSnap = await getDoc(pubCfgRef);
    if (!pubCfgSnap.exists()) {
      const { updatedBy: _u, updatedAt: _t, ...pubDefaults } = DEFAULT_PUBLIC_PANEL_SETTINGS;
      await setDoc(pubCfgRef, {
        ...pubDefaults,
        updatedBy: adminUid,
        updatedAt: serverTimestamp()
      });
    }

    const tQuery = query(collection(db, 'tournaments'), limit(1));
    const tSnap = await getDocs(tQuery);
    if (tSnap.empty) {
      const now = Date.now();
      const defaults: Omit<Tournament, 'createdAt' | 'updatedAt'>[] = [
        {
          id: 'cup_dhaka_2048',
          title: 'Dhaka Tile 2048 Championship',
          titleBn: 'ঢাকা টাইল ২০৪৮ চ্যাম্পিয়নশিপ',
          gameId: 'mosaic_2048',
          entryFee: 25,
          prizePool: 2500,
          maxParticipants: 100,
          participantCount: 0,
          status: 'live',
          startTime: new Date(now - 3600 * 1000).toISOString(),
          endTime: new Date(now + 48 * 3600 * 1000).toISOString(),
          rules: 'Highest score across up to 3 attempts wins 50% (1st), 30% (2nd), 20% (3rd) of the pool.',
          rulesBn: 'সর্বোচ্চ ৩টি প্রচেষ্টায় সর্বাধিক স্কোরকারী ১ম (৫০%), ২য় (৩০%) ও ৩য় (২০%) পুরস্কার পাবেন।',
          createdBy: adminUid
        },
        {
          id: 'cup_royal_21',
          title: 'Royal 21 Weekend Cup',
          titleBn: 'রয়্যাল ২১ উইকেন্ড কাপ',
          gameId: 'cards21',
          entryFee: 50,
          prizePool: 5000,
          maxParticipants: 64,
          participantCount: 0,
          status: 'live',
          startTime: new Date(now - 7200 * 1000).toISOString(),
          endTime: new Date(now + 72 * 3600 * 1000).toISOString(),
          rules: 'Beat the dealer and accumulate maximum points across your tournament rounds.',
          rulesBn: 'ডিলারকে হারিয়ে আপনার টুর্নামেন্ট রাউন্ডগুলোতে সর্বোচ্চ পয়েন্ট অর্জন করুন।',
          createdBy: adminUid
        },
        {
          id: 'cup_speed_blitz',
          title: 'Rapid Logic & Math Sprint',
          titleBn: 'র‍্যাপিড লজিক ও ম্যাথ স্প্রিন্ট',
          gameId: 'speed_blitz',
          entryFee: 0,
          prizePool: 1000,
          maxParticipants: 200,
          participantCount: 0,
          status: 'upcoming',
          startTime: new Date(now + 3600 * 1000).toISOString(),
          endTime: new Date(now + 96 * 3600 * 1000).toISOString(),
          rules: 'Free entry community sprint! Top 3 speed scorers split the ৳1,000 prize pool.',
          rulesBn: 'সম্পূর্ণ ফ্রি এন্ট্রি! দ্রুততম শীর্ষ ৩ জন স্কোরার ৳১,০০০ প্রাইজ পুল ভাগ করে নেবেন।',
          createdBy: adminUid
        }
      ];

      for (const item of defaults) {
        await setDoc(doc(db, 'tournaments', item.id), {
          ...item,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
    }
  } catch (error) {
    console.warn('Seed skipped or non-admin:', error);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'username' | 'avatarUrl' | 'bio' | 'language' | 'theme' | 'lastReadBroadcastMs'>>
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp()
    });
    if (updates.displayName !== undefined || updates.username !== undefined || updates.avatarUrl !== undefined) {
      const snap = await getDoc(doc(db, 'users', uid));
      if (snap.exists()) {
        const u = snap.data() as UserProfile;
        const uname = (u.username || 'player').slice(0, 30);
        const dname = (u.displayName || uname).slice(0, 60);
        setDoc(doc(db, 'playerDirectory', uid), {
          uid,
          username: uname,
          usernameLower: uname.toLowerCase(),
          displayName: dname,
          displayNameLower: dname.toLowerCase(),
          avatarUrl: (u.avatarUrl || AVATAR_PRESETS[0]).slice(0, 500),
          gamesPlayed: u.gamesPlayed || 0,
          updatedAt: serverTimestamp()
        }).catch(() => {});
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function claimDailyCheckIn(user: UserProfile): Promise<{ amount: number; streak: number }> {
  const txId = `checkin_${user.uid}_${Date.now()}`;
  const userRef = doc(db, 'users', user.uid);
  const txRef = doc(db, 'transactions', txId);
  let awardedAmount = 0;
  let awardedStreak = 1;

  try {
    await runTransaction(db, async (trx) => {
      const uSnap = await trx.get(userRef);
      if (!uSnap.exists()) throw new Error('User profile not found');
      const uData = uSnap.data() as UserProfile;
      if (uData.status !== 'active') throw new Error('Account is blocked');

      const nowMs = Date.now();
      const lastCheckInMs = extractTimestampMillis(uData.lastCheckInAt);
      if (lastCheckInMs > 0 && nowMs - lastCheckInMs < CHECKIN_COOLDOWN_MS) {
        throw new Error('Daily check-in bonus already claimed within the last 24 hours.');
      }

      const withinStreakWindow = lastCheckInMs > 0 && nowMs - lastCheckInMs <= 48 * 60 * 60 * 1000;
      const nextStreak = withinStreakWindow ? Math.min(10000, (uData.checkInStreak || 0) + 1) : 1;
      const dayIndex = (nextStreak - 1) % DAILY_CHECKIN_REWARDS.length;
      const reward = DAILY_CHECKIN_REWARDS[dayIndex];

      const balanceBefore = typeof uData.balance === 'number' ? uData.balance : 0;
      const balanceAfter = Number((balanceBefore + reward).toFixed(2));
      const currentBonus = typeof uData.totalReferralBonus === 'number' ? uData.totalReferralBonus : 0;
      const newBonusTotal = Number((currentBonus + reward).toFixed(2));

      awardedAmount = reward;
      awardedStreak = nextStreak;

      trx.update(userRef, {
        balance: balanceAfter,
        totalReferralBonus: newBonusTotal,
        lastCheckInAt: serverTimestamp(),
        checkInStreak: nextStreak,
        updatedAt: serverTimestamp()
      });

      trx.set(txRef, {
        txId,
        userId: user.uid,
        username: uData.username || user.username,
        type: 'bonus',
        amount: reward,
        gateway: 'wallet',
        referenceId: `CHECKIN_D${dayIndex + 1}_S${nextStreak}`,
        status: 'completed',
        balanceBefore,
        balanceAfter,
        note: `Daily Check-In Bonus (Day ${dayIndex + 1} · Streak ${nextStreak})`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });

    logActivity(
      user.uid,
      user.username,
      'daily_checkin',
      `Claimed ৳${awardedAmount} daily check-in reward (Streak ${awardedStreak}).`
    ).catch(() => {});

    return { amount: awardedAmount, streak: awardedStreak };
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('already claimed') ||
      error.message.includes('Account is blocked') ||
      error.message.includes('not found') ||
      error.message.includes('Insufficient')
    )) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function applyReferralCode(
  invitee: UserProfile,
  rawCode: string
): Promise<{ referrerUsername: string; inviteeBonus: number }> {
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,16}$/.test(code)) {
    throw new Error('Invalid referral code format.');
  }
  if (invitee.referredBy) {
    throw new Error('You have already redeemed a referral code.');
  }
  if (invitee.referralCode && invitee.referralCode === code) {
    throw new Error('You cannot redeem your own referral code.');
  }

  const codeSnap = await getDoc(doc(db, 'referralCodes', code));
  if (!codeSnap.exists()) {
    throw new Error('Referral code not found.');
  }
  const codeData = codeSnap.data() as { code: string; ownerUid: string; ownerUsername: string };
  if (codeData.ownerUid === invitee.uid) {
    throw new Error('You cannot redeem your own referral code.');
  }

  const inviteeRef = doc(db, 'users', invitee.uid);
  const referrerRef = doc(db, 'users', codeData.ownerUid);
  const referralDocRef = doc(db, 'referrals', invitee.uid);
  const invTxRef = doc(db, 'transactions', `refin_${invitee.uid}`);
  const refTxRef = doc(db, 'transactions', `refout_${invitee.uid}`);

  try {
    await runTransaction(db, async (trx) => {
      const [invSnap, refSnap, existingRefSnap] = await Promise.all([
        trx.get(inviteeRef),
        trx.get(referrerRef),
        trx.get(referralDocRef)
      ]);
      if (!invSnap.exists()) throw new Error('User profile not found');
      if (!refSnap.exists()) throw new Error('Referrer profile not found');
      if (existingRefSnap.exists()) throw new Error('Referral code already redeemed');

      const invData = invSnap.data() as UserProfile;
      const refData = refSnap.data() as UserProfile;
      if (invData.status !== 'active') throw new Error('Account is blocked');
      if (refData.status !== 'active') throw new Error('Referrer account is unavailable');
      if (invData.referredBy) throw new Error('Referral code already redeemed');

      const invBalBefore = invData.balance;
      const invBalAfter = Number((invBalBefore + INVITEE_BONUS_BDT).toFixed(2));
      const refBalBefore = refData.balance;
      const refBalAfter = Number((refBalBefore + REFERRER_BONUS_BDT).toFixed(2));

      trx.set(referralDocRef, {
        id: invitee.uid,
        referrerUid: codeData.ownerUid,
        referrerCode: code,
        referrerUsername: (codeData.ownerUsername || refData.username).slice(0, 30),
        inviteeUid: invitee.uid,
        inviteeUsername: (invData.username || invitee.username).slice(0, 30),
        referrerBonus: REFERRER_BONUS_BDT,
        inviteeBonus: INVITEE_BONUS_BDT,
        status: 'completed',
        createdAt: serverTimestamp()
      });

      trx.update(inviteeRef, {
        balance: invBalAfter,
        totalReferralBonus: Number(((invData.totalReferralBonus || 0) + INVITEE_BONUS_BDT).toFixed(2)),
        referredBy: codeData.ownerUid,
        referredByCode: code,
        updatedAt: serverTimestamp()
      });

      trx.update(referrerRef, {
        balance: refBalAfter,
        totalReferralBonus: Number(((refData.totalReferralBonus || 0) + REFERRER_BONUS_BDT).toFixed(2)),
        referralCount: (refData.referralCount || 0) + 1,
        updatedAt: serverTimestamp()
      });

      trx.set(invTxRef, {
        txId: `refin_${invitee.uid}`,
        userId: invitee.uid,
        username: (invData.username || invitee.username).slice(0, 30),
        type: 'bonus',
        amount: INVITEE_BONUS_BDT,
        gateway: 'wallet',
        referenceId: `REFIN_${code}`,
        status: 'completed',
        balanceBefore: invBalBefore,
        balanceAfter: invBalAfter,
        note: `Referral Bonus via ${code} (+৳${INVITEE_BONUS_BDT})`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      trx.set(refTxRef, {
        txId: `refout_${invitee.uid}`,
        userId: codeData.ownerUid,
        username: (codeData.ownerUsername || refData.username).slice(0, 30),
        type: 'bonus',
        amount: REFERRER_BONUS_BDT,
        gateway: 'wallet',
        referenceId: `REFOUT_${(invData.username || invitee.username).slice(0, 20)}`,
        status: 'completed',
        balanceBefore: refBalBefore,
        balanceAfter: refBalAfter,
        note: `Friend Referral Bonus from @${(invData.username || invitee.username).slice(0, 24)} (+৳${REFERRER_BONUS_BDT})`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });

    logActivity(
      invitee.uid,
      invitee.username,
      'referral_redeemed',
      `Redeemed referral code ${code} (+৳${INVITEE_BONUS_BDT} invitee, +৳${REFERRER_BONUS_BDT} referrer).`
    ).catch(() => {});

    return {
      referrerUsername: codeData.ownerUsername,
      inviteeBonus: INVITEE_BONUS_BDT
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `referrals/${invitee.uid}`);
  }
}

export async function updatePaymentAccounts(
  uid: string,
  accounts: { bkashNumber: string; nagadNumber: string; rocketNumber: string }
) {
  const path = `users/${uid}/private/info`;
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
      bkashNumber: accounts.bkashNumber.slice(0, 20),
      nagadNumber: accounts.nagadNumber.slice(0, 20),
      rocketNumber: accounts.rocketNumber.slice(0, 20),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveTwoFactorConfig(
  uid: string,
  username: string,
  enabled: boolean,
  secret: string,
  backupCodes: string[]
) {
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
      twoFactorEnabled: enabled,
      twoFactorSecret: enabled ? secret : '',
      backupCodes: enabled ? backupCodes : [],
      updatedAt: serverTimestamp()
    });
    await updateDoc(doc(db, 'users', uid), {
      twoFactorEnabled: enabled,
      updatedAt: serverTimestamp()
    });
    await logActivity(
      uid,
      username,
      enabled ? '2fa_enabled' : '2fa_disabled',
      enabled ? 'TOTP two-factor authentication enabled.' : 'Two-factor authentication disabled.',
      enabled ? 'info' : 'warning'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/private/info`);
  }
}

export async function submitDepositRequest(
  user: UserProfile,
  gateway: PaymentGateway,
  amount: number,
  senderNumber: string,
  trxId: string,
  fallbackCommissionRate = 0
) {
  const txId = makeId('dep');
  const path = `transactions/${txId}`;
  try {
    let rawRate = fallbackCommissionRate;
    try {
      const gwSnap = await getDoc(doc(db, 'systemConfig', 'gatewaySettings'));
      if (gwSnap.exists() && typeof gwSnap.data().platformCommissionRate === 'number') {
        rawRate = gwSnap.data().platformCommissionRate;
      }
    } catch {
      // Use fallback rate if config read fails
    }
    const commissionRate = Math.max(
      0,
      Math.min(50, Number((Number.isFinite(Number(rawRate)) ? Number(rawRate) : 0).toFixed(2)))
    );
    const commissionAmount = Number(((amount * commissionRate) / 100).toFixed(2));
    const netAmount = Number(Math.max(0, amount - commissionAmount).toFixed(2));
    const baseNote = `${gateway.toUpperCase()} deposit request submitted`;
    const note =
      commissionAmount > 0
        ? `${baseNote} (${commissionRate}% fee: ৳${commissionAmount.toFixed(2)}, net: ৳${netAmount.toFixed(2)})`.slice(0, 240)
        : baseNote;

    await setDoc(doc(db, 'transactions', txId), {
      txId,
      userId: user.uid,
      username: user.username,
      type: 'deposit',
      amount,
      gateway,
      accountNumber: senderNumber.slice(0, 30),
      referenceId: trxId.trim().slice(0, 64),
      status: 'pending',
      balanceBefore: user.balance,
      balanceAfter: user.balance,
      commissionRate,
      commissionAmount,
      netAmount,
      note,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    await logActivity(
      user.uid,
      user.username,
      'deposit_request',
      `Submitted ${gateway} deposit of ৳${amount} (TrxID: ${trxId}${commissionRate > 0 ? `, Fee: ${commissionRate}% / ৳${commissionAmount}` : ''})`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitWithdrawalRequest(
  user: UserProfile,
  gateway: PaymentGateway,
  amount: number,
  accountNumber: string,
  fallbackCommissionRate = 0
) {
  const txId = makeId('wdr');
  const userRef = doc(db, 'users', user.uid);
  const gwRef = doc(db, 'systemConfig', 'gatewaySettings');
  const txRef = doc(db, 'transactions', txId);
  let appliedRate = 0;
  let appliedCommission = 0;

  try {
    await runTransaction(db, async (trx) => {
      const [uSnap, gwSnap] = await Promise.all([trx.get(userRef), trx.get(gwRef)]);
      if (!uSnap.exists()) throw new Error('User profile not found');
      const uData = uSnap.data() as UserProfile;
      if (uData.status !== 'active') throw new Error('Account is blocked');
      if (uData.balance < amount) throw new Error('Insufficient balance');

      const rawRate =
        gwSnap.exists() && typeof gwSnap.data().platformCommissionRate === 'number'
          ? gwSnap.data().platformCommissionRate
          : fallbackCommissionRate;
      const commissionRate = Math.max(
        0,
        Math.min(50, Number((Number.isFinite(Number(rawRate)) ? Number(rawRate) : 0).toFixed(2)))
      );
      const commissionAmount = Number(((amount * commissionRate) / 100).toFixed(2));
      const netAmount = Number(Math.max(0, amount - commissionAmount).toFixed(2));
      appliedRate = commissionRate;
      appliedCommission = commissionAmount;

      const newBalance = Number((uData.balance - amount).toFixed(2));
      const newLocked = Number((uData.lockedBalance + amount).toFixed(2));
      const baseNote = `Fast withdrawal to ${gateway.toUpperCase()} (${accountNumber})`;
      const note =
        commissionAmount > 0
          ? `${baseNote} · ${commissionRate}% fee: ৳${commissionAmount.toFixed(2)}, net payout: ৳${netAmount.toFixed(2)}`.slice(0, 240)
          : baseNote.slice(0, 240);

      trx.update(userRef, {
        balance: newBalance,
        lockedBalance: newLocked,
        updatedAt: serverTimestamp()
      });

      trx.set(txRef, {
        txId,
        userId: user.uid,
        username: user.username,
        type: 'withdrawal',
        amount,
        gateway,
        accountNumber: accountNumber.slice(0, 30),
        referenceId: `WDR_${Date.now().toString().slice(-6)}`,
        status: 'pending',
        balanceBefore: uData.balance,
        balanceAfter: newBalance,
        commissionRate,
        commissionAmount,
        netAmount,
        note,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });

    await logActivity(
      user.uid,
      user.username,
      'withdrawal_request',
      `Requested ৳${amount} withdrawal via ${gateway}${appliedRate > 0 ? ` (Fee: ${appliedRate}% / ৳${appliedCommission})` : ''}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `transactions/${txId}`);
  }
}

/**
 * Upfront Stake Locking: Deducts entry fee immediately from wallet balance upon starting a match.
 * Generates an active match session and transaction record.
 */
export async function lockGameEntryStake(params: {
  uid: string;
  username: string;
  gameId: GameId;
  stake: number;
}): Promise<{ sessionId: string; balanceAfter: number }> {
  const { uid, username, gameId, stake } = params;
  const cleanStake = Number(Math.max(0, Math.min(50000, stake)).toFixed(2));
  const sessionId = makeId('gs');
  const userRef = doc(db, 'users', uid);
  const gameTitle = GAME_CATALOG[gameId]?.defaultNameEn || gameId;

  try {
    let balanceAfter = 0;
    if (cleanStake > 0) {
      const txId = makeId('gme');
      await runTransaction(db, async (trx) => {
        const uSnap = await trx.get(userRef);
        if (!uSnap.exists()) throw new Error('User profile not found');
        const u = uSnap.data() as UserProfile;
        if (u.status !== 'active') throw new Error('Account is blocked');
        if (u.balance < cleanStake) throw new Error('Insufficient balance for this stake');

        const balanceBefore = u.balance;
        balanceAfter = Number((u.balance - cleanStake).toFixed(2));

        trx.update(userRef, {
          balance: balanceAfter,
          gamesPlayed: (u.gamesPlayed || 0) + 1,
          updatedAt: serverTimestamp()
        });

        trx.set(doc(db, 'transactions', txId), {
          txId,
          userId: uid,
          username: username.slice(0, 30),
          type: 'game_entry',
          amount: cleanStake,
          gateway: 'wallet',
          referenceId: sessionId,
          status: 'completed',
          balanceBefore,
          balanceAfter,
          note: `${gameTitle} ম্যাচ বাজি এন্ট্রি ফি (৳${cleanStake} লক করা হয়েছে)`.slice(0, 240),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });

      logActivity(
        uid,
        username,
        'game_stake_locked',
        `Locked ৳${cleanStake} entry stake for ${gameTitle} (Session: ${sessionId}).`
      ).catch(() => {});
    } else {
      const uSnap = await getDoc(userRef);
      const u = uSnap.exists() ? (uSnap.data() as UserProfile) : null;
      balanceAfter = u?.balance || 0;
      await updateDoc(userRef, {
        gamesPlayed: increment(1),
        updatedAt: serverTimestamp()
      });
    }

    return { sessionId, balanceAfter };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    throw error;
  }
}

export async function deductTeenPattiBet(params: {
  uid: string;
  username: string;
  sessionId: string;
  amount: number;
  label: string;
}): Promise<{ balanceAfter: number }> {
  const { uid, username, sessionId, amount, label } = params;
  const cleanAmount = Number(Math.max(0, Math.min(50000, amount)).toFixed(2));
  if (cleanAmount <= 0) {
    const uSnap = await getDoc(doc(db, 'users', uid));
    const u = uSnap.exists() ? (uSnap.data() as UserProfile) : null;
    return { balanceAfter: u?.balance || 0 };
  }

  const userRef = doc(db, 'users', uid);
  const txId = makeId('tpb');

  try {
    let balanceAfter = 0;
    await runTransaction(db, async (trx) => {
      const uSnap = await trx.get(userRef);
      if (!uSnap.exists()) throw new Error('User profile not found');
      const u = uSnap.data() as UserProfile;
      if (u.status !== 'active') throw new Error('Account is blocked');
      if (u.balance < cleanAmount) {
        throw new Error(`পর্যাপ্ত ব্যালেন্স নেই (প্রয়োজন ৳${cleanAmount}, আছে ৳${u.balance.toFixed(2)})`);
      }

      const balanceBefore = u.balance;
      balanceAfter = Number((u.balance - cleanAmount).toFixed(2));

      trx.update(userRef, {
        balance: balanceAfter,
        updatedAt: serverTimestamp()
      });

      trx.set(doc(db, 'transactions', txId), {
        txId,
        userId: uid,
        username: username.slice(0, 30),
        type: 'game_entry',
        amount: cleanAmount,
        gateway: 'wallet',
        referenceId: sessionId,
        status: 'completed',
        balanceBefore,
        balanceAfter,
        note: `Teen Patti Classic · ${label} (-৳${cleanAmount})`.slice(0, 240),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });

    return { balanceAfter };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    throw error;
  }
}

export async function deductCoinDropBet(params: {
  uid: string;
  username: string;
  dropId: string;
  amount: number;
  layers: 8 | 16 | 32;
  riskMode: 'low' | 'medium' | 'high';
}): Promise<{ balanceAfter: number }> {
  const { uid, username, dropId, amount, layers, riskMode } = params;
  const cleanAmount = Number(Math.max(0, Math.min(10000, amount)).toFixed(2));
  const userRef = doc(db, 'users', uid);

  try {
    if (cleanAmount <= 0) {
      const uSnap = await getDoc(userRef);
      const u = uSnap.exists() ? (uSnap.data() as UserProfile) : null;
      if (u && u.status !== 'active') throw new Error('Account is blocked');
      if (u) {
        await updateDoc(userRef, {
          gamesPlayed: increment(1),
          updatedAt: serverTimestamp()
        });
      }
      return { balanceAfter: u?.balance || 0 };
    }

    const txId = makeId('cdp');
    let balanceAfter = 0;

    await runTransaction(db, async (trx) => {
      const uSnap = await trx.get(userRef);
      if (!uSnap.exists()) throw new Error('User profile not found');
      const u = uSnap.data() as UserProfile;
      if (u.status !== 'active') throw new Error('Account is blocked');
      if (u.balance < cleanAmount) {
        throw new Error(`পর্যাপ্ত ব্যালেন্স নেই (প্রয়োজন ৳${cleanAmount}, আছে ৳${u.balance.toFixed(2)})`);
      }

      const balanceBefore = u.balance;
      balanceAfter = Number((u.balance - cleanAmount).toFixed(2));

      trx.update(userRef, {
        balance: balanceAfter,
        gamesPlayed: increment(1),
        updatedAt: serverTimestamp()
      });

      trx.set(doc(db, 'transactions', txId), {
        txId,
        userId: uid,
        username: username.slice(0, 30),
        type: 'game_entry',
        amount: cleanAmount,
        gateway: 'wallet',
        referenceId: dropId.slice(0, 64),
        status: 'completed',
        balanceBefore,
        balanceAfter,
        note: `Coin Drop (${layers}L · ${riskMode}) ড্রপ বাজি (-৳${cleanAmount})`.slice(0, 240),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });

    return { balanceAfter };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    throw error;
  }
}

export async function settleCoinDropLanding(params: {
  uid: string;
  username: string;
  dropId: string;
  bet: number;
  grossPayout: number;
  netPayout: number;
  adminCommission?: number;
  commissionRate?: number;
  multiplier: number;
  slotIndex: number;
  layers: 8 | 16 | 32;
  riskMode: 'low' | 'medium' | 'high';
  score: number;
  tournamentId?: string;
}): Promise<{ netCredit: number; newBalance: number }> {
  const {
    uid,
    username,
    dropId,
    bet,
    grossPayout,
    netPayout,
    adminCommission = 0,
    commissionRate = 0,
    multiplier,
    layers,
    riskMode,
    score,
    tournamentId
  } = params;

  const cleanBet = Number(Math.max(0, Math.min(10000, bet)).toFixed(2));
  const safeGross = Number(Math.max(0, Math.min(100000, grossPayout)).toFixed(2));
  const safeComm = Number(Math.max(0, Math.min(50000, adminCommission)).toFixed(2));
  const netCredit = cleanBet > 0 ? Number(Math.max(0, Math.min(100000, netPayout)).toFixed(2)) : 0;
  const isProfit = cleanBet > 0 && netCredit >= cleanBet;
  const netProfit = cleanBet > 0 ? Math.max(0, Number((netCredit - cleanBet).toFixed(2))) : 0;
  const netResult =
    cleanBet > 0
      ? Number(Math.max(-10000, Math.min(100000, netCredit - cleanBet)).toFixed(2))
      : 0;
  const outcome: 'win' | 'loss' = cleanBet > 0 ? (netCredit >= cleanBet ? 'win' : 'loss') : multiplier >= 1 ? 'win' : 'loss';

  const userRef = doc(db, 'users', uid);
  const gameTitle = GAME_CATALOG.coin_pusher?.defaultNameEn || 'Coin Drop Board';

  try {
    let newBalance = 0;

    if (cleanBet > 0 && netCredit > 0) {
      const winTxId = makeId('cdw');
      await runTransaction(db, async (trx) => {
        const uSnap = await trx.get(userRef);
        if (!uSnap.exists()) throw new Error('User not found');
        const u = uSnap.data() as UserProfile;
        const balanceBefore = u.balance;
        newBalance = Number((u.balance + netCredit).toFixed(2));

        trx.update(userRef, {
          balance: newBalance,
          totalGameWins: Number(((u.totalGameWins || 0) + netProfit).toFixed(2)),
          currentWinStreak: isProfit ? (u.currentWinStreak || 0) + 1 : 0,
          bestWinStreak: isProfit
            ? Math.max(u.bestWinStreak || 0, (u.currentWinStreak || 0) + 1)
            : u.bestWinStreak || 0,
          updatedAt: serverTimestamp()
        });

        trx.set(doc(db, 'transactions', winTxId), {
          txId: winTxId,
          userId: uid,
          username: username.slice(0, 30),
          type: 'game_win',
          amount: netCredit,
          gateway: 'wallet',
          referenceId: dropId.slice(0, 64),
          status: 'completed',
          balanceBefore,
          balanceAfter: newBalance,
          note: `Coin Drop (${layers}L · ${riskMode}) ${multiplier}x (+৳${netCredit}${safeComm > 0 ? ` · ফি ৳${safeComm}` : ''})`.slice(0, 240),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });
    } else if (cleanBet > 0) {
      const uSnap = await getDoc(userRef);
      const u = uSnap.exists() ? (uSnap.data() as UserProfile) : null;
      newBalance = u?.balance || 0;
      await updateDoc(userRef, {
        currentWinStreak: 0,
        updatedAt: serverTimestamp()
      });
    } else {
      const uSnap = await getDoc(userRef);
      const u = uSnap.exists() ? (uSnap.data() as UserProfile) : null;
      newBalance = u?.balance || 0;
    }

    await setDoc(doc(db, 'gameSessions', dropId), {
      id: dropId,
      userId: uid,
      gameId: 'coin_pusher',
      stake: cleanBet,
      payout: netCredit,
      ...(cleanBet > 0 ? { grossPayout: safeGross } : {}),
      ...(safeComm > 0 ? { adminCommission: safeComm } : {}),
      ...(commissionRate > 0 ? { commissionRate: Number(Math.min(50, commissionRate).toFixed(2)) } : {}),
      netResult,
      score: Math.max(0, Math.round(score)),
      outcome,
      ...(tournamentId ? { tournamentId } : {}),
      createdAt: serverTimestamp()
    });

    if (safeComm > 0 && cleanBet > 0) {
      await recordAdminCommission({
        amount: safeComm,
        sourceType: 'game_session',
        sourceId: dropId,
        userId: uid,
        username,
        gameId: 'coin_pusher',
        gameTitle,
        ratePercent: commissionRate,
        stake: cleanBet,
        note: `Coin Drop (${layers}L) ${multiplier}x fee (+৳${safeComm})`
      });
      await depositAdminCommissionToRecipient(safeComm, dropId, gameTitle);
    }

    if (tournamentId) {
      const partRef = doc(db, 'tournaments', tournamentId, 'participants', uid);
      const partSnap = await getDoc(partRef);
      if (partSnap.exists()) {
        const prev = partSnap.data();
        await updateDoc(partRef, {
          bestScore: Math.max(prev.bestScore || 0, Math.max(0, Math.round(score))),
          matchesPlayed: (prev.matchesPlayed || 0) + 1,
          updatedAt: serverTimestamp()
        });
      }
    }

    return { netCredit, newBalance };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `gameSessions/${dropId}`);
    throw error;
  }
}

export async function getPrimaryAdminUid(): Promise<string | null> {
  try {
    const gameCfgSnap = await getDoc(doc(db, 'systemConfig', 'gameSettings'));
    if (gameCfgSnap.exists()) {
      const gameCfg = gameCfgSnap.data() as GameControlSettings;
      const recipientUid = gameCfg.adminCommissionRecipientUid?.trim();
      if (recipientUid) return recipientUid;
    }
    const adminQuery = query(collection(db, 'admins'), where('role', '==', 'super_admin'), limit(1));
    const adminSnap = await getDocs(adminQuery);
    if (!adminSnap.empty) {
      return adminSnap.docs[0].id;
    }
    const anyAdminQuery = query(collection(db, 'admins'), limit(1));
    const anyAdminSnap = await getDocs(anyAdminQuery);
    if (!anyAdminSnap.empty) {
      return anyAdminSnap.docs[0].id;
    }
  } catch (err) {
    console.warn('Could not resolve primary admin UID:', err);
  }
  return null;
}

export async function recordAdminCommission(params: {
  amount: number;
  sourceType: 'game_session' | 'multiplayer_room' | 'transaction' | 'withdrawal_fee';
  sourceId: string;
  userId: string;
  username: string;
  gameId?: GameId;
  gameTitle?: string;
  ratePercent?: number;
  stake?: number;
  note?: string;
  customAdminUid?: string;
}): Promise<{ adminUid: string; accumulatedTotal: number } | null> {
  const cleanAmount = Number(params.amount.toFixed(2));
  if (cleanAmount <= 0) return null;

  const adminUid = params.customAdminUid || (await getPrimaryAdminUid());
  if (!adminUid) return null;

  const adminRef = doc(db, 'admins', adminUid);
  const commissionId = makeId('comm');
  const commRef = doc(db, 'admins', adminUid, 'commissions', commissionId);

  try {
    let accumulatedTotal = cleanAmount;
    await runTransaction(db, async (trx) => {
      const aSnap = await trx.get(adminRef);
      if (!aSnap.exists()) return;
      const aData = aSnap.data() as AdminRecord;
      const prevAccumulated = typeof aData.accumulatedCommission === 'number' ? aData.accumulatedCommission : 0;
      const prevCount = typeof aData.commissionCount === 'number' ? aData.commissionCount : 0;
      accumulatedTotal = Number((prevAccumulated + cleanAmount).toFixed(2));

      trx.update(adminRef, {
        accumulatedCommission: accumulatedTotal,
        commissionCount: prevCount + 1,
        lastCommissionAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      const commDoc: Record<string, unknown> = {
        id: commissionId,
        adminUid,
        amount: cleanAmount,
        accumulatedTotal,
        sourceType: params.sourceType,
        sourceId: params.sourceId,
        userId: params.userId,
        username: params.username.slice(0, 30),
        ...(params.gameId ? { gameId: params.gameId } : {}),
        ...(params.gameTitle ? { gameTitle: params.gameTitle.slice(0, 80) } : {}),
        ...(typeof params.ratePercent === 'number' ? { ratePercent: Number(params.ratePercent.toFixed(2)) } : {}),
        ...(typeof params.stake === 'number' ? { stake: Number(params.stake.toFixed(2)) } : {}),
        note: (params.note || `Commission from ${params.gameTitle || params.sourceType} (+৳${cleanAmount})`).slice(0, 240),
        createdAt: serverTimestamp()
      };

      trx.set(commRef, commDoc);
    });

    logActivity(
      params.userId,
      params.username,
      'admin_commission_collected',
      `Accumulated ৳${cleanAmount} commission for admin (Total: ৳${accumulatedTotal}, Source: ${params.sourceType} ${params.sourceId}).`
    ).catch(() => {});

    return { adminUid, accumulatedTotal };
  } catch (error) {
    console.warn('Failed to record admin commission in admin document:', error);
    return null;
  }
}

export function listenToAdminCommissions(
  adminUid: string,
  onUpdate: (commissions: AdminCommissionRecord[]) => void,
  onError?: (error: unknown) => void
): () => void {
  const commQuery = query(
    collection(db, 'admins', adminUid, 'commissions'),
    orderBy('createdAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    commQuery,
    (snap) => {
      onUpdate(snap.docs.map((d) => d.data() as AdminCommissionRecord));
    },
    (err) => {
      if (onError) onError(err);
      handleFirestoreError(err, OperationType.LIST, `admins/${adminUid}/commissions`);
    }
  );
}

export async function syncAndReconcileAdminCommission(adminUid: string): Promise<{
  syncedCount: number;
  totalAccumulated: number;
}> {
  const adminRef = doc(db, 'admins', adminUid);
  const aSnap = await getDoc(adminRef);
  if (!aSnap.exists()) {
    throw new Error('Admin record not found');
  }

  const existingCommsSnap = await getDocs(
    query(collection(db, 'admins', adminUid, 'commissions'), limit(1000))
  );
  const existingSourceIds = new Set(
    existingCommsSnap.docs.map((d) => (d.data() as AdminCommissionRecord).sourceId)
  );

  const sessionsSnap = await getDocs(
    query(collection(db, 'gameSessions'), where('adminCommission', '>', 0), limit(1000))
  );

  const roomsSnap = await getDocs(
    query(collection(db, 'gameRooms'), where('adminCommission', '>', 0), limit(1000))
  );

  const txSnap = await getDocs(
    query(collection(db, 'transactions'), where('commissionAmount', '>', 0), limit(1000))
  );

  let runningTotal = 0;
  existingCommsSnap.docs.forEach((d) => {
    runningTotal += Number((d.data() as AdminCommissionRecord).amount || 0);
  });

  const batch = writeBatch(db);
  let newEntriesCount = 0;

  for (const docSnap of sessionsSnap.docs) {
    const s = docSnap.data() as GameSessionRecord;
    // Multiplayer room sessions share the room's adminCommission and are reconciled from gameRooms below
    if (s.roomId) continue;
    const commAmt = Number((s.adminCommission || 0).toFixed(2));
    if (commAmt > 0 && !existingSourceIds.has(s.id) && newEntriesCount < 300) {
      existingSourceIds.add(s.id);
      runningTotal = Number((runningTotal + commAmt).toFixed(2));
      const newId = makeId('comm');
      const commRef = doc(db, 'admins', adminUid, 'commissions', newId);
      const gameTitle = GAME_CATALOG[s.gameId]?.defaultNameEn || s.gameId;
      batch.set(commRef, {
        id: newId,
        adminUid,
        amount: commAmt,
        accumulatedTotal: runningTotal,
        sourceType: 'game_session',
        sourceId: s.id,
        userId: s.userId,
        username: 'player',
        gameId: s.gameId,
        gameTitle,
        ratePercent: s.commissionRate || 5,
        stake: s.stake || 0,
        note: `Reconciled solo game round commission (+৳${commAmt})`,
        createdAt: serverTimestamp()
      });
      newEntriesCount += 1;
    }
  }

  for (const docSnap of roomsSnap.docs) {
    const r = docSnap.data() as GameRoom;
    const commAmt = Number((r.adminCommission || 0).toFixed(2));
    if (commAmt > 0 && !existingSourceIds.has(r.id) && newEntriesCount < 400) {
      existingSourceIds.add(r.id);
      runningTotal = Number((runningTotal + commAmt).toFixed(2));
      const newId = makeId('comm');
      const commRef = doc(db, 'admins', adminUid, 'commissions', newId);
      const gameTitle = GAME_CATALOG[r.gameId]?.defaultNameEn || r.gameId;
      batch.set(commRef, {
        id: newId,
        adminUid,
        amount: commAmt,
        accumulatedTotal: runningTotal,
        sourceType: 'multiplayer_room',
        sourceId: r.id,
        userId: r.winnerUid || r.hostUid,
        username: r.winnerUsername || r.hostUsername || 'player',
        gameId: r.gameId,
        gameTitle,
        ratePercent: r.commissionRate || 5,
        stake: r.stake || 0,
        note: `Reconciled multiplayer match pot commission (+৳${commAmt})`,
        createdAt: serverTimestamp()
      });
      newEntriesCount += 1;
    }
  }

  for (const docSnap of txSnap.docs) {
    const tRec = docSnap.data() as TransactionRecord;
    if (tRec.status !== 'approved') continue;
    const commAmt = Number((tRec.commissionAmount || 0).toFixed(2));
    if (commAmt > 0 && !existingSourceIds.has(tRec.txId) && newEntriesCount < 450) {
      existingSourceIds.add(tRec.txId);
      runningTotal = Number((runningTotal + commAmt).toFixed(2));
      const newId = makeId('comm');
      const commRef = doc(db, 'admins', adminUid, 'commissions', newId);
      const isWithdraw = tRec.type === 'withdrawal';
      batch.set(commRef, {
        id: newId,
        adminUid,
        amount: commAmt,
        accumulatedTotal: runningTotal,
        sourceType: isWithdraw ? 'withdrawal_fee' : 'transaction',
        sourceId: tRec.txId,
        userId: tRec.userId,
        username: (tRec.username || 'player').slice(0, 30),
        gameTitle: isWithdraw ? 'Withdrawal Fee' : 'Deposit Fee',
        ratePercent: tRec.commissionRate || 0,
        stake: tRec.amount || 0,
        note: `Reconciled ${tRec.type} platform commission (+৳${commAmt})`.slice(0, 240),
        createdAt: serverTimestamp()
      });
      newEntriesCount += 1;
    }
  }

  runningTotal = Number(runningTotal.toFixed(2));
  const totalCount = existingCommsSnap.size + newEntriesCount;

  batch.update(adminRef, {
    accumulatedCommission: runningTotal,
    commissionCount: totalCount,
    lastCommissionAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  await batch.commit();

  return {
    syncedCount: newEntriesCount,
    totalAccumulated: runningTotal
  };
}

async function depositAdminCommissionToRecipient(amount: number, sessionId: string, gameTitle: string) {
  if (amount <= 0) return;
  try {
    const gameCfgSnap = await getDoc(doc(db, 'systemConfig', 'gameSettings'));
    if (!gameCfgSnap.exists()) return;
    const gameCfg = gameCfgSnap.data() as GameControlSettings;
    const recipientUid = gameCfg.adminCommissionRecipientUid?.trim();
    if (!recipientUid) return;

    // Only credit recipient's wallet user doc when the active session belongs to the recipient or an admin;
    // regular players record the commission directly in /admins/{adminUid} & /admins/{adminUid}/commissions.
    const currentUid = auth.currentUser?.uid;
    if (!currentUid || currentUid !== recipientUid) {
      const callerAdminSnap = currentUid ? await getDoc(doc(db, 'admins', currentUid)).catch(() => null) : null;
      if (!callerAdminSnap?.exists()) return;
    }

    const adminRef = doc(db, 'users', recipientUid);
    const commTxId = `comm_${sessionId}_${recipientUid}`;

    await runTransaction(db, async (trx) => {
      const adminSnap = await trx.get(adminRef);
      if (!adminSnap.exists()) return;
      const adminData = adminSnap.data() as UserProfile;
      const balanceBefore = adminData.balance;
      const balanceAfter = Number((balanceBefore + amount).toFixed(2));
      const totalBonus = Number(((adminData.totalReferralBonus || 0) + amount).toFixed(2));

      trx.update(adminRef, {
        balance: balanceAfter,
        totalReferralBonus: totalBonus,
        updatedAt: serverTimestamp()
      });

      trx.set(doc(db, 'transactions', commTxId), {
        txId: commTxId,
        userId: recipientUid,
        username: adminData.username || 'admin',
        type: 'bonus',
        amount,
        gateway: 'wallet',
        referenceId: sessionId,
        status: 'completed',
        balanceBefore,
        balanceAfter,
        note: `Platform Game Commission Deposit (+৳${amount} from ${gameTitle})`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });
  } catch (err) {
    console.warn('Failed to deposit admin commission:', err);
  }
}

/**
 * Match Settlement:
 * Since stake was already deducted upfront:
 * - If WON: Gross payout (stake + profit minus admin fee) is credited to balance.
 * - If LOST: 0 is credited (nothing returned).
 * - If DRAW: Original stake is refunded.
 */
export async function settleCompletedGameRound(params: {
  uid: string;
  username: string;
  gameId: GameId;
  sessionId: string;
  stake: number;
  payout: number;
  grossPayout?: number;
  adminCommission?: number;
  commissionRate?: number;
  score: number;
  outcome: 'win' | 'loss' | 'draw' | 'cashed_out';
  tournamentId?: string;
}): Promise<{ netCredit: number; newBalance: number }> {
  const {
    uid,
    username,
    gameId,
    sessionId,
    stake,
    payout,
    grossPayout,
    adminCommission,
    commissionRate,
    score,
    outcome,
    tournamentId
  } = params;

  const userRef = doc(db, 'users', uid);
  const gameTitle = GAME_CATALOG[gameId]?.defaultNameEn || gameId;
  const isWin = outcome === 'win' || outcome === 'cashed_out' || (payout > stake && outcome !== 'loss' && outcome !== 'draw');
  const safeCommission = typeof adminCommission === 'number' && adminCommission > 0 ? Number(adminCommission.toFixed(2)) : 0;
  const netCredit = isWin
    ? typeof grossPayout === 'number'
      ? Math.max(0, Number((grossPayout - safeCommission).toFixed(2)))
      : Math.max(0, Number((payout - safeCommission).toFixed(2)))
    : 0;
  const netProfit = isWin ? Math.max(0, Number((netCredit - stake).toFixed(2))) : 0;

  try {
    let newBalance = 0;

    if (isWin && netCredit > 0) {
      // WIN: Credit net payout back to user's wallet
      const winTxId = makeId('gmw');
      await runTransaction(db, async (trx) => {
        const uSnap = await trx.get(userRef);
        if (!uSnap.exists()) throw new Error('User not found');
        const u = uSnap.data() as UserProfile;
        const balanceBefore = u.balance;
        newBalance = Number((u.balance + netCredit).toFixed(2));

        trx.update(userRef, {
          balance: newBalance,
          totalGameWins: Number(((u.totalGameWins || 0) + netProfit).toFixed(2)),
          currentWinStreak: (u.currentWinStreak || 0) + 1,
          bestWinStreak: Math.max(u.bestWinStreak || 0, (u.currentWinStreak || 0) + 1),
          updatedAt: serverTimestamp()
        });

        trx.set(doc(db, 'transactions', winTxId), {
          txId: winTxId,
          userId: uid,
          username: username.slice(0, 30),
          type: 'game_win',
          amount: netCredit,
          gateway: 'wallet',
          referenceId: sessionId,
          status: 'completed',
          balanceBefore,
          balanceAfter: newBalance,
          note: `${gameTitle} বিজয় পেআউট (+৳${netCredit} যোগ হয়েছে · নিট লাভ ৳${netProfit}${safeCommission > 0 ? ` · ফি ৳${safeCommission}` : ''})`.slice(0, 240),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });

      logActivity(
        uid,
        username,
        'game_victory',
        `Won ৳${netCredit} in ${gameTitle} (Stake: ৳${stake}, Profit: ৳${netProfit}).`
      ).catch(() => {});
    } else if (outcome === 'draw' && stake > 0) {
      // DRAW: Refund the locked stake
      const refTxId = makeId('gref');
      await runTransaction(db, async (trx) => {
        const uSnap = await trx.get(userRef);
        if (!uSnap.exists()) throw new Error('User not found');
        const u = uSnap.data() as UserProfile;
        const balanceBefore = u.balance;
        newBalance = Number((u.balance + stake).toFixed(2));

        trx.update(userRef, {
          balance: newBalance,
          updatedAt: serverTimestamp()
        });

        trx.set(doc(db, 'transactions', refTxId), {
          txId: refTxId,
          userId: uid,
          username: username.slice(0, 30),
          type: 'refund',
          amount: stake,
          gateway: 'wallet',
          referenceId: sessionId,
          status: 'completed',
          balanceBefore,
          balanceAfter: newBalance,
          note: `${gameTitle} ম্যাচ ড্র / বাজি ফেরত (+৳${stake})`.slice(0, 240),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });
    } else {
      // LOSS: Stake was already deducted upfront. Nothing more is returned.
      const uSnap = await getDoc(userRef);
      const u = uSnap.exists() ? (uSnap.data() as UserProfile) : null;
      newBalance = u?.balance || 0;

      await updateDoc(userRef, {
        currentWinStreak: 0,
        updatedAt: serverTimestamp()
      });

      logActivity(
        uid,
        username,
        'game_loss',
        `Match loss in ${gameTitle} (Stake ৳${stake} forfeited).`
      ).catch(() => {});
    }

    // Record session history
    await setDoc(doc(db, 'gameSessions', sessionId), {
      id: sessionId,
      userId: uid,
      gameId,
      stake,
      payout: isWin ? netCredit : outcome === 'draw' ? stake : 0,
      ...(typeof grossPayout === 'number' ? { grossPayout: Number(grossPayout.toFixed(2)) } : {}),
      ...(typeof adminCommission === 'number' ? { adminCommission: Number(adminCommission.toFixed(2)) } : {}),
      ...(typeof commissionRate === 'number' ? { commissionRate: Number(commissionRate.toFixed(2)) } : {}),
      netResult: isWin ? netProfit : outcome === 'draw' ? 0 : -stake,
      score,
      outcome,
      ...(tournamentId ? { tournamentId } : {}),
      createdAt: serverTimestamp()
    });

    if (safeCommission > 0) {
      await recordAdminCommission({
        amount: safeCommission,
        sourceType: 'game_session',
        sourceId: sessionId,
        userId: uid,
        username,
        gameId,
        gameTitle,
        ratePercent: commissionRate,
        stake,
        note: `${gameTitle} solo round fee (+৳${safeCommission})`
      });
      await depositAdminCommissionToRecipient(safeCommission, sessionId, gameTitle);
    }

    if (tournamentId) {
      const partRef = doc(db, 'tournaments', tournamentId, 'participants', uid);
      const partSnap = await getDoc(partRef);
      if (partSnap.exists()) {
        const prev = partSnap.data();
        await updateDoc(partRef, {
          bestScore: Math.max(prev.bestScore || 0, score),
          matchesPlayed: (prev.matchesPlayed || 0) + 1,
          updatedAt: serverTimestamp()
        });
      }
    }

    return { netCredit, newBalance };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `gameSessions/${sessionId}`);
    throw error;
  }
}

/**
 * Mid-match Forfeit:
 * If a player leaves an active staked match, the stake is forfeited with 0 returned.
 */
export async function forfeitActiveMatch(params: {
  uid: string;
  username: string;
  gameId: GameId;
  sessionId: string;
  stake: number;
}): Promise<void> {
  const { uid, username, gameId, sessionId, stake } = params;
  const userRef = doc(db, 'users', uid);
  const gameTitle = GAME_CATALOG[gameId]?.defaultNameEn || gameId;

  try {
    await updateDoc(userRef, {
      currentWinStreak: 0,
      updatedAt: serverTimestamp()
    });

    await setDoc(doc(db, 'gameSessions', sessionId), {
      id: sessionId,
      userId: uid,
      gameId,
      stake,
      payout: 0,
      netResult: -stake,
      score: 0,
      outcome: 'loss',
      createdAt: serverTimestamp()
    });

    logActivity(
      uid,
      username,
      'game_forfeited',
      `Forfeited match in ${gameTitle} (Stake ৳${stake} lost).`,
      'warning'
    ).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `gameSessions/${sessionId}`);
  }
}

/**
 * Backward-compatible settleGameRound adapter
 */
export async function settleGameRound(params: {
  uid: string;
  username: string;
  gameId: GameId;
  stake: number;
  payout: number;
  grossPayout?: number;
  adminCommission?: number;
  commissionRate?: number;
  score: number;
  outcome: 'win' | 'loss' | 'draw' | 'cashed_out';
  tournamentId?: string;
}) {
  const sessionId = makeId('gs');
  return settleCompletedGameRound({
    ...params,
    sessionId
  });
}

export async function joinTournament(user: UserProfile, tournament: Tournament) {
  const tRef = doc(db, 'tournaments', tournament.id);
  const pRef = doc(db, 'tournaments', tournament.id, 'participants', user.uid);
  const uRef = doc(db, 'users', user.uid);

  try {
    await runTransaction(db, async (trx) => {
      const [tSnap, pSnap, uSnap] = await Promise.all([trx.get(tRef), trx.get(pRef), trx.get(uRef)]);
      if (!tSnap.exists()) throw new Error('Tournament not found');
      if (pSnap.exists()) throw new Error('Already joined');
      if (!uSnap.exists()) throw new Error('User not found');

      const tData = tSnap.data() as Tournament;
      const uData = uSnap.data() as UserProfile;

      if (tData.participantCount >= tData.maxParticipants) throw new Error('Tournament full');
      if (uData.balance < tData.entryFee) throw new Error('Insufficient balance');

      const newBalance = Number((uData.balance - tData.entryFee).toFixed(2));
      if (tData.entryFee > 0) {
        trx.update(uRef, {
          balance: newBalance,
          updatedAt: serverTimestamp()
        });
      }

      trx.update(tRef, {
        participantCount: tData.participantCount + 1,
        updatedAt: serverTimestamp()
      });

      trx.set(pRef, {
        uid: user.uid,
        tournamentId: tournament.id,
        username: user.username,
        avatarUrl: user.avatarUrl,
        bestScore: 0,
        matchesPlayed: 0,
        prizeAwarded: 0,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });

    if (tournament.entryFee > 0) {
      const txId = makeId('trn');
      await setDoc(doc(db, 'transactions', txId), {
        txId,
        userId: user.uid,
        username: user.username,
        type: 'tournament_entry',
        amount: tournament.entryFee,
        gateway: 'wallet',
        referenceId: tournament.id,
        status: 'completed',
        balanceBefore: user.balance,
        balanceAfter: Number((user.balance - tournament.entryFee).toFixed(2)),
        note: `Joined tournament: ${tournament.title}`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    await logActivity(user.uid, user.username, 'tournament_joined', `Joined ${tournament.title}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tournaments/${tournament.id}/participants/${user.uid}`);
  }
}

export async function createSupportTicket(
  user: UserProfile,
  subject: string,
  category: SupportTicket['category'],
  initialMessage: string
): Promise<string> {
  const ticketId = makeId('tkt');
  const msgId = makeId('msg');
  try {
    await setDoc(doc(db, 'supportTickets', ticketId), {
      id: ticketId,
      userId: user.uid,
      username: user.username,
      subject: subject.trim().slice(0, 120),
      category,
      status: 'open',
      lastMessage: initialMessage.trim().slice(0, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    await setDoc(doc(db, 'supportTickets', ticketId, 'messages', msgId), {
      id: msgId,
      ticketId,
      ticketOwnerId: user.uid,
      senderId: user.uid,
      senderName: user.displayName,
      senderRole: 'user',
      text: initialMessage.trim().slice(0, 1000),
      createdAt: serverTimestamp()
    });
    return ticketId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `supportTickets/${ticketId}`);
  }
}

export async function sendSupportMessage(
  ticket: SupportTicket,
  senderId: string,
  senderName: string,
  senderRole: 'user' | 'staff',
  text: string
) {
  const msgId = makeId('msg');
  try {
    await setDoc(doc(db, 'supportTickets', ticket.id, 'messages', msgId), {
      id: msgId,
      ticketId: ticket.id,
      ticketOwnerId: ticket.userId,
      senderId,
      senderName: senderName.slice(0, 60),
      senderRole,
      text: text.trim().slice(0, 1000),
      createdAt: serverTimestamp()
    });
    await updateDoc(doc(db, 'supportTickets', ticket.id), {
      lastMessage: text.trim().slice(0, 300),
      ...(senderRole === 'staff' && ticket.status === 'open' ? { status: 'in_progress' } : {}),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `supportTickets/${ticket.id}/messages/${msgId}`);
  }
}

export async function markNotificationRead(notifId: string) {
  try {
    await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

// ---------------- ADMIN OPERATIONS ----------------

export async function adminReviewTransaction(
  tx: TransactionRecord,
  decision: 'approved' | 'rejected',
  adminUid: string,
  adminNote: string
) {
  const txRef = doc(db, 'transactions', tx.txId);
  const userRef = doc(db, 'users', tx.userId);
  const gwRef = doc(db, 'systemConfig', 'gatewaySettings');

  let appliedRate = 0;
  let appliedCommission = 0;
  let appliedNet = tx.amount;
  let resolvedType: TransactionRecord['type'] = tx.type;
  let resolvedUsername = tx.username;
  let resolvedAmount = tx.amount;

  try {
    await runTransaction(db, async (trx) => {
      const [txSnap, uSnap, gwSnap] = await Promise.all([
        trx.get(txRef),
        trx.get(userRef),
        trx.get(gwRef)
      ]);
      if (!txSnap.exists() || !uSnap.exists()) throw new Error('Record not found');
      const curTx = txSnap.data() as TransactionRecord;
      const curUser = uSnap.data() as UserProfile;
      if (curTx.status !== 'pending') throw new Error('Already processed');

      resolvedType = curTx.type;
      resolvedUsername = curTx.username || tx.username;
      resolvedAmount = curTx.amount;

      const rawRate =
        typeof curTx.commissionRate === 'number'
          ? curTx.commissionRate
          : gwSnap.exists() && typeof gwSnap.data().platformCommissionRate === 'number'
          ? gwSnap.data().platformCommissionRate
          : 0;
      const rate = Math.max(
        0,
        Math.min(50, Number((Number.isFinite(Number(rawRate)) ? Number(rawRate) : 0).toFixed(2)))
      );
      const commissionAmount =
        decision === 'approved' ? Number(((curTx.amount * rate) / 100).toFixed(2)) : 0;
      const netAmount =
        decision === 'approved'
          ? Number(Math.max(0, curTx.amount - commissionAmount).toFixed(2))
          : curTx.type === 'withdrawal'
          ? curTx.amount
          : 0;

      appliedRate = rate;
      appliedCommission = commissionAmount;
      appliedNet = netAmount;

      const balBefore = curUser.balance;
      let balAfter = curUser.balance;

      if (curTx.type === 'deposit') {
        if (decision === 'approved') {
          balAfter = Number((curUser.balance + netAmount).toFixed(2));
          trx.update(userRef, {
            balance: balAfter,
            totalDeposited: Number((curUser.totalDeposited + netAmount).toFixed(2)),
            updatedAt: serverTimestamp()
          });
        }
      } else if (curTx.type === 'withdrawal') {
        if (decision === 'approved') {
          trx.update(userRef, {
            lockedBalance: Math.max(0, Number((curUser.lockedBalance - curTx.amount).toFixed(2))),
            totalWithdrawn: Number((curUser.totalWithdrawn + netAmount).toFixed(2)),
            updatedAt: serverTimestamp()
          });
        } else {
          balAfter = Number((curUser.balance + curTx.amount).toFixed(2));
          trx.update(userRef, {
            balance: balAfter,
            lockedBalance: Math.max(0, Number((curUser.lockedBalance - curTx.amount).toFixed(2))),
            updatedAt: serverTimestamp()
          });
        }
      }

      const baseNote = adminNote || `${decision} by finance review`;
      const finalNote =
        decision === 'approved' && commissionAmount > 0
          ? `${baseNote} · ${rate}% fee: ৳${commissionAmount.toFixed(2)}, net: ৳${netAmount.toFixed(2)}`.slice(0, 240)
          : baseNote.slice(0, 240);

      trx.update(txRef, {
        status: decision,
        balanceBefore: balBefore,
        balanceAfter: balAfter,
        commissionRate: rate,
        commissionAmount,
        netAmount,
        note: finalNote,
        reviewedBy: adminUid,
        updatedAt: serverTimestamp()
      });
    });

    if (decision === 'approved' && appliedCommission > 0) {
      const feeLabel = resolvedType === 'withdrawal' ? 'Withdrawal Fee' : 'Deposit Fee';
      await recordAdminCommission({
        amount: appliedCommission,
        sourceType: resolvedType === 'withdrawal' ? 'withdrawal_fee' : 'transaction',
        sourceId: tx.txId,
        userId: tx.userId,
        username: resolvedUsername,
        gameTitle: feeLabel,
        ratePercent: appliedRate,
        stake: resolvedAmount,
        note: `${feeLabel} (${appliedRate}% of ৳${resolvedAmount} = ৳${appliedCommission.toFixed(2)})`
      });
      await depositAdminCommissionToRecipient(appliedCommission, tx.txId, feeLabel);
    }

    const notifId = makeId('ntf');
    const feeSummaryEn =
      decision === 'approved' && appliedCommission > 0
        ? ` (${appliedRate}% platform fee: ৳${appliedCommission.toFixed(2)}, net: ৳${appliedNet.toFixed(2)})`
        : '';
    const feeSummaryBn =
      decision === 'approved' && appliedCommission > 0
        ? ` (${appliedRate}% ফি: ৳${appliedCommission.toFixed(2)}, নিট: ৳${appliedNet.toFixed(2)})`
        : '';

    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      targetUserId: tx.userId,
      title: decision === 'approved' ? `${tx.type === 'deposit' ? 'Deposit' : 'Withdrawal'} Approved` : `${tx.type === 'deposit' ? 'Deposit' : 'Withdrawal'} Rejected`,
      titleBn: decision === 'approved' ? `${tx.type === 'deposit' ? 'ডিপোজিট' : 'উইথড্রয়াল'} অনুমোদিত হয়েছে` : `${tx.type === 'deposit' ? 'ডিপোজিট' : 'উইথড্রয়াল'} বাতিল হয়েছে`,
      body: `Your ৳${tx.amount} ${tx.gateway.toUpperCase()} request (${tx.referenceId}) was ${decision}${feeSummaryEn}.`,
      bodyBn: `আপনার ৳${tx.amount} (${tx.gateway.toUpperCase()}, Ref: ${tx.referenceId}) অনুরোধটি ${decision === 'approved' ? 'অনুমোদিত হয়েছে' : 'প্রত্যাখ্যাত হয়েছে'}${feeSummaryBn}।`,
      category: 'payment',
      isRead: false,
      createdBy: adminUid,
      createdAt: serverTimestamp()
    });

    await logActivity(
      tx.userId,
      tx.username,
      `admin_${decision}_${tx.type}`,
      `Admin ${adminUid.slice(0, 8)} ${decision} ৳${tx.amount} (${tx.referenceId})${feeSummaryEn}`,
      decision === 'rejected' ? 'warning' : 'info'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `transactions/${tx.txId}`);
  }
}

export async function adminToggleUserBlock(
  targetUser: UserProfile,
  block: boolean,
  reason: string,
  adminUid: string
) {
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      status: block ? 'blocked' : 'active',
      blockReason: block ? reason.slice(0, 200) : '',
      updatedAt: serverTimestamp()
    });
    const notifId = makeId('ntf');
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      targetUserId: targetUser.uid,
      title: block ? 'Account Suspended' : 'Account Restored',
      titleBn: block ? 'অ্যাকাউন্ট সাময়িকভাবে ব্লক করা হয়েছে' : 'অ্যাকাউন্ট সচল করা হয়েছে',
      body: block ? `Reason: ${reason}` : 'Your account has been restored by an administrator.',
      bodyBn: block ? `কারণ: ${reason}` : 'অ্যাডমিন দ্বারা আপনার অ্যাকাউন্টটি পুনরায় সচল করা হয়েছে।',
      category: 'security',
      isRead: false,
      createdBy: adminUid,
      createdAt: serverTimestamp()
    });
    await logActivity(
      targetUser.uid,
      targetUser.username,
      block ? 'admin_block_user' : 'admin_unblock_user',
      `${block ? 'Blocked' : 'Unblocked'} by ${adminUid.slice(0, 8)}. ${reason}`,
      block ? 'critical' : 'info'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function adminSendNotification(params: {
  targetUserId: string;
  title: string;
  titleBn: string;
  body: string;
  bodyBn: string;
  category: 'payment' | 'tournament' | 'security' | 'promo' | 'system';
  adminUid: string;
}) {
  const notifId = makeId('ntf');
  try {
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      targetUserId: params.targetUserId,
      title: params.title.slice(0, 100),
      titleBn: params.titleBn.slice(0, 100),
      body: params.body.slice(0, 400),
      bodyBn: params.bodyBn.slice(0, 400),
      category: params.category,
      isRead: false,
      createdBy: params.adminUid,
      createdAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${notifId}`);
  }
}

export async function adminAssignRole(
  targetUser: UserProfile,
  targetEmail: string,
  newRole: UserRole,
  permissions: AdminPermission[],
  adminUid: string
) {
  try {
    if (newRole === 'user') {
      await deleteDoc(doc(db, 'admins', targetUser.uid));
    } else {
      const adminDocRef = doc(db, 'admins', targetUser.uid);
      const existingSnap = await getDoc(adminDocRef);
      const existingData = existingSnap.exists() ? (existingSnap.data() as AdminRecord) : null;
      await setDoc(adminDocRef, {
        uid: targetUser.uid,
        email: targetEmail || 'staff@khelapay.local',
        displayName: targetUser.displayName,
        role: newRole,
        permissions,
        assignedBy: adminUid,
        accumulatedCommission:
          typeof existingData?.accumulatedCommission === 'number'
            ? existingData.accumulatedCommission
            : 0,
        commissionCount:
          typeof existingData?.commissionCount === 'number' ? existingData.commissionCount : 0,
        ...(existingData?.lastCommissionAt ? { lastCommissionAt: existingData.lastCommissionAt } : {}),
        createdAt: existingData?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
    await updateDoc(doc(db, 'users', targetUser.uid), {
      role: newRole,
      updatedAt: serverTimestamp()
    });
    await logActivity(
      targetUser.uid,
      targetUser.username,
      'admin_role_change',
      `Role changed to ${newRole} by ${adminUid.slice(0, 8)}`,
      'warning'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${targetUser.uid}`);
  }
}

export async function adminCreateTournament(
  payload: Omit<Tournament, 'id' | 'participantCount' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  adminUid: string
) {
  const id = makeId('cup');
  try {
    await setDoc(doc(db, 'tournaments', id), {
      ...payload,
      id,
      participantCount: 0,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tournaments/${id}`);
  }
}

export async function adminDistributeTournamentPrizes(tournament: Tournament, adminUid: string) {
  try {
    const partsSnap = await getDocs(
      query(collection(db, 'tournaments', tournament.id, 'participants'), orderBy('bestScore', 'desc'), limit(3))
    );
    const splits = [0.5, 0.3, 0.2];
    const winners = partsSnap.docs;

    for (let i = 0; i < winners.length; i++) {
      const pData = winners[i].data();
      const prize = Number((tournament.prizePool * splits[i]).toFixed(2));
      if (prize <= 0) continue;

      const uRef = doc(db, 'users', pData.uid);
      const uSnap = await getDoc(uRef);
      if (uSnap.exists()) {
        const u = uSnap.data() as UserProfile;
        const newBal = Number((u.balance + prize).toFixed(2));
        await updateDoc(uRef, {
          balance: newBal,
          totalTournamentPrizes: Number((u.totalTournamentPrizes + prize).toFixed(2)),
          updatedAt: serverTimestamp()
        });
        const txId = makeId('prz');
        await setDoc(doc(db, 'transactions', txId), {
          txId,
          userId: u.uid,
          username: u.username,
          type: 'tournament_prize',
          amount: prize,
          gateway: 'wallet',
          referenceId: `${tournament.id}_R${i + 1}`,
          status: 'completed',
          balanceBefore: u.balance,
          balanceAfter: newBal,
          note: `Rank #${i + 1} Prize — ${tournament.title}`,
          reviewedBy: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        await updateDoc(winners[i].ref, {
          prizeAwarded: prize,
          updatedAt: serverTimestamp()
        });
      }
    }

    await updateDoc(doc(db, 'tournaments', tournament.id), {
      status: 'completed',
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tournaments/${tournament.id}`);
  }
}

export async function adminSaveGatewaySettings(
  settings: Omit<GatewaySettings, 'updatedBy' | 'updatedAt'>,
  adminUid: string,
  options?: { adminUsername?: string; skipAuditLog?: boolean }
) {
  try {
    const cleanMinDeposit = Math.max(10, Math.round(Number(settings.minDeposit) || 50));
    const cleanMinWithdraw = Math.max(50, Math.round(Number(settings.minWithdraw) || 100));
    const rawCommission = Number(settings.platformCommissionRate ?? 0);
    const cleanCommissionRate = Math.max(
      0,
      Math.min(50, Number((Number.isFinite(rawCommission) ? rawCommission : 0).toFixed(2)))
    );
    const cleanMaint = Boolean(settings.maintenanceMode);

    await setDoc(doc(db, 'systemConfig', 'gatewaySettings'), {
      bkashMerchant: (settings.bkashMerchant || '').trim().slice(0, 20),
      nagadMerchant: (settings.nagadMerchant || '').trim().slice(0, 20),
      rocketMerchant: (settings.rocketMerchant || '').trim().slice(0, 20),
      minDeposit: cleanMinDeposit,
      minWithdraw: cleanMinWithdraw,
      platformCommissionRate: cleanCommissionRate,
      maintenanceMode: cleanMaint,
      updatedBy: adminUid,
      updatedAt: serverTimestamp()
    });

    if (!options?.skipAuditLog && options?.adminUsername) {
      await logActivity(
        adminUid,
        options.adminUsername,
        'admin_gateway_updated',
        `Updated payment gateway settings (minDeposit=৳${cleanMinDeposit}, minWithdraw=৳${cleanMinWithdraw}, commissionRate=${cleanCommissionRate}%, maintenance=${cleanMaint}).`,
        cleanMaint ? 'warning' : 'info'
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'systemConfig/gatewaySettings');
  }
}

export async function adminSaveGameSettings(
  settings: Omit<GameControlSettings, 'updatedBy' | 'updatedAt'>,
  adminUid: string,
  adminUsername: string,
  options?: { skipAuditLog?: boolean; auditAction?: string; auditDetails?: string; auditSeverity?: 'info' | 'warning' | 'critical' }
) {
  const sanitizedGames = { ...DEFAULT_GAME_SETTINGS.games };
  ALL_GAME_IDS.forEach((gId) => {
    sanitizedGames[gId] = sanitizeGameControlConfig(
      settings.games?.[gId],
      GAME_CATALOG[gId].defaultSortOrder,
      GAME_CATALOG[gId].defaultCategory
    );
  });
  const rawCommission = Number(settings.globalCommissionPercent);
  const safeGlobalCommission = Math.max(
    0,
    Math.min(50, Number((Number.isFinite(rawCommission) ? rawCommission : 5).toFixed(2)))
  );
  const safeGlobalBotWinRate =
    typeof settings.globalBotWinRatePercent === 'number' &&
    Number.isFinite(settings.globalBotWinRatePercent)
      ? Math.max(0, Math.min(100, Math.round(settings.globalBotWinRatePercent)))
      : 50;
  const safeCommissionMode =
    settings.commissionMode === 'on_win_payout' || settings.commissionMode === 'on_stake'
      ? settings.commissionMode
      : 'on_profit';

  const cleanRecipientUid = (settings.adminCommissionRecipientUid || '').trim().slice(0, 50);

  try {
    await setDoc(doc(db, 'systemConfig', 'gameSettings'), {
      globalMaintenance: Boolean(settings.globalMaintenance),
      globalNotice: (settings.globalNotice || '').trim().slice(0, 200),
      globalCommissionPercent: safeGlobalCommission,
      globalBotWinRatePercent: safeGlobalBotWinRate,
      commissionMode: safeCommissionMode,
      ...(cleanRecipientUid ? { adminCommissionRecipientUid: cleanRecipientUid } : {}),
      games: sanitizedGames,
      updatedBy: adminUid,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'systemConfig/gameSettings');
  }

  if (!options?.skipAuditLog) {
    try {
      await logActivity(
        adminUid,
        adminUsername,
        options?.auditAction || 'admin_game_controls_updated',
        options?.auditDetails ||
          `Updated arena game controls (globalMaintenance=${Boolean(settings.globalMaintenance)}, commission=${safeGlobalCommission}% ${safeCommissionMode}, botWinRate=${safeGlobalBotWinRate}%).`,
        options?.auditSeverity || (settings.globalMaintenance ? 'warning' : 'info')
      );
    } catch {
      // Secondary audit log should not fail or mask an already persisted gameSettings write
    }
  }
}

export async function adminSavePublicSettings(
  settings: Omit<PublicPanelSettings, 'updatedBy' | 'updatedAt'>,
  adminUid: string,
  adminUsername: string,
  options?: { skipAuditLog?: boolean }
) {
  try {
    const cleanHighlights = (settings.tournamentHighlights || [])
      .slice(0, 5)
      .filter((h) => h.titleEn.trim() || h.titleBn.trim())
      .map((h) => ({
        titleEn: (h.titleEn.trim() || h.titleBn.trim() || 'Tournament').slice(0, 100),
        titleBn: (h.titleBn.trim() || h.titleEn.trim() || 'টুর্নামেন্ট').slice(0, 100),
        poolText: (h.poolText.trim() || '৳1,000 Pool').slice(0, 40)
      }));

    await setDoc(doc(db, 'systemConfig', 'publicSettings'), {
      brandName: (settings.brandName.trim() || 'KhelaPay Arena').slice(0, 40),
      publicSignInEnabled: Boolean(settings.publicSignInEnabled),
      maintenanceBannerEnabled: Boolean(settings.maintenanceBannerEnabled),
      maintenanceBannerTextEn: settings.maintenanceBannerTextEn.trim().slice(0, 200),
      maintenanceBannerTextBn: settings.maintenanceBannerTextBn.trim().slice(0, 200),
      showCapabilitiesStrip: Boolean(settings.showCapabilitiesStrip),
      showGamesSection: Boolean(settings.showGamesSection),
      showTournamentsSection: Boolean(settings.showTournamentsSection),
      showPaymentsSection: Boolean(settings.showPaymentsSection),
      showHelpSection: Boolean(settings.showHelpSection),
      showFooter: Boolean(settings.showFooter),
      showStarterBonus: Boolean(settings.showStarterBonus),
      showBkashBadge: Boolean(settings.showBkashBadge),
      showNagadBadge: Boolean(settings.showNagadBadge),
      showRocketBadge: Boolean(settings.showRocketBadge),
      show2faBadge: Boolean(settings.show2faBadge),
      heroKickerEn: settings.heroKickerEn.trim().slice(0, 120),
      heroKickerBn: settings.heroKickerBn.trim().slice(0, 120),
      heroTitleEn: settings.heroTitleEn.trim().slice(0, 140),
      heroTitleBn: settings.heroTitleBn.trim().slice(0, 140),
      heroSubtitleEn: settings.heroSubtitleEn.trim().slice(0, 400),
      heroSubtitleBn: settings.heroSubtitleBn.trim().slice(0, 400),
      heroPrimaryCtaEn: settings.heroPrimaryCtaEn.trim().slice(0, 80),
      heroPrimaryCtaBn: settings.heroPrimaryCtaBn.trim().slice(0, 80),
      heroSecondaryCtaEn: settings.heroSecondaryCtaEn.trim().slice(0, 60),
      heroSecondaryCtaBn: settings.heroSecondaryCtaBn.trim().slice(0, 60),
      heroBannerTagEn: settings.heroBannerTagEn.trim().slice(0, 80),
      heroBannerTagBn: settings.heroBannerTagBn.trim().slice(0, 80),
      heroBannerTitleEn: settings.heroBannerTitleEn.trim().slice(0, 140),
      heroBannerTitleBn: settings.heroBannerTitleBn.trim().slice(0, 140),
      gamesTitleEn: settings.gamesTitleEn.trim().slice(0, 120),
      gamesTitleBn: settings.gamesTitleBn.trim().slice(0, 120),
      gamesSubtitleEn: settings.gamesSubtitleEn.trim().slice(0, 300),
      gamesSubtitleBn: settings.gamesSubtitleBn.trim().slice(0, 300),
      paymentsTitleEn: settings.paymentsTitleEn.trim().slice(0, 120),
      paymentsTitleBn: settings.paymentsTitleBn.trim().slice(0, 120),
      paymentsSubtitleEn: settings.paymentsSubtitleEn.trim().slice(0, 300),
      paymentsSubtitleBn: settings.paymentsSubtitleBn.trim().slice(0, 300),
      helpSubtitleEn: settings.helpSubtitleEn.trim().slice(0, 300),
      helpSubtitleBn: settings.helpSubtitleBn.trim().slice(0, 300),
      footerNoteEn: settings.footerNoteEn.trim().slice(0, 200),
      footerNoteBn: settings.footerNoteBn.trim().slice(0, 200),
      tournamentHighlights: cleanHighlights,
      updatedBy: adminUid,
      updatedAt: serverTimestamp()
    });

    if (!options?.skipAuditLog) {
      await logActivity(
        adminUid,
        adminUsername,
        'admin_public_panel_updated',
        `Updated public landing panel configuration (signIn=${settings.publicSignInEnabled}, banner=${settings.maintenanceBannerEnabled}).`,
        settings.publicSignInEnabled ? 'info' : 'warning'
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'systemConfig/publicSettings');
  }
}

export async function adminUpdateTicketStatus(ticketId: string, status: SupportTicket['status']) {
  try {
    await updateDoc(doc(db, 'supportTickets', ticketId), {
      status,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${ticketId}`);
  }
}

export async function fetchUserEmailForAdmin(uid: string): Promise<string> {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    return snap.exists() ? (snap.data().email as string) || '' : '';
  } catch {
    return '';
  }
}

export async function fetchUserPrivateInfoForAdmin(uid: string): Promise<UserPrivateInfo | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    return snap.exists() ? (snap.data() as UserPrivateInfo) : null;
  } catch {
    return null;
  }
}

export async function adminUpdateUserProfile(
  uid: string,
  updates: {
    displayName?: string;
    username?: string;
    bio?: string;
    balance?: number;
    lockedBalance?: number;
    status?: 'active' | 'blocked';
    blockReason?: string;
    activeRoomId?: string;
  },
  adminActor: { uid: string; username: string }
) {
  const userRef = doc(db, 'users', uid);
  try {
    let resolvedUsername = '';
    let resolvedDisplayName = '';
    let resolvedAvatar = AVATAR_PRESETS[0];
    let resolvedGames = 0;

    await runTransaction(db, async (trx) => {
      const snap = await trx.get(userRef);
      if (!snap.exists()) throw new Error('User not found');
      const existing = snap.data() as UserProfile;

      const nextDisplayName =
        updates.displayName !== undefined
          ? (updates.displayName.trim() || existing.displayName).slice(0, 60)
          : existing.displayName;
      const nextUsername =
        updates.username !== undefined
          ? sanitizeUsername(updates.username.trim().toLowerCase())
          : existing.username;
      const nextBalance =
        updates.balance !== undefined
          ? Math.max(0, Math.min(10000000, Number(Number(updates.balance).toFixed(2)) || 0))
          : existing.balance;
      const nextLocked =
        updates.lockedBalance !== undefined
          ? Math.max(0, Math.min(10000000, Number(Number(updates.lockedBalance).toFixed(2)) || 0))
          : existing.lockedBalance;
      const nextStatus = updates.status === 'blocked' ? 'blocked' : updates.status === 'active' ? 'active' : existing.status;

      resolvedUsername = nextUsername;
      resolvedDisplayName = nextDisplayName;
      resolvedAvatar = existing.avatarUrl || AVATAR_PRESETS[0];
      resolvedGames = existing.gamesPlayed || 0;

      const patch: Record<string, unknown> = {
        displayName: nextDisplayName,
        username: nextUsername,
        balance: nextBalance,
        lockedBalance: nextLocked,
        status: nextStatus,
        updatedAt: serverTimestamp()
      };
      if (updates.bio !== undefined) {
        patch.bio = updates.bio.trim().slice(0, 240);
      }
      if (updates.blockReason !== undefined) {
        patch.blockReason = nextStatus === 'blocked' ? updates.blockReason.trim().slice(0, 200) : '';
      }
      if (updates.activeRoomId !== undefined) {
        patch.activeRoomId = updates.activeRoomId.trim();
      }

      trx.update(userRef, patch);
    });

    if (updates.displayName !== undefined || updates.username !== undefined) {
      setDoc(doc(db, 'playerDirectory', uid), {
        uid,
        username: resolvedUsername,
        usernameLower: resolvedUsername.toLowerCase(),
        displayName: resolvedDisplayName,
        displayNameLower: resolvedDisplayName.toLowerCase(),
        avatarUrl: resolvedAvatar.slice(0, 500),
        gamesPlayed: resolvedGames,
        updatedAt: serverTimestamp()
      }).catch(() => {});
    }

    await logActivity(
      uid,
      resolvedUsername,
      'admin_edit_user',
      `Admin @${adminActor.username} updated user profile/wallet settings.`,
      'warning'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminUpdateTransaction(
  txId: string,
  updates: { status?: TransactionRecord['status']; note?: string },
  adminActor: { uid: string; username: string }
) {
  const txRef = doc(db, 'transactions', txId);
  try {
    await updateDoc(txRef, {
      ...(updates.status ? { status: updates.status } : {}),
      ...(updates.note !== undefined ? { note: updates.note.trim().slice(0, 240) } : {}),
      reviewedBy: adminActor.uid,
      updatedAt: serverTimestamp()
    });
    await logActivity(
      adminActor.uid,
      adminActor.username,
      'admin_edit_tx',
      `Admin edited transaction ${txId} (${updates.status || 'note updated'}).`,
      'warning'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `transactions/${txId}`);
  }
}

export async function adminUpdateTournament(
  id: string,
  updates: Partial<
    Pick<
      Tournament,
      'title' | 'titleBn' | 'gameId' | 'entryFee' | 'prizePool' | 'maxParticipants' | 'status' | 'rules' | 'rulesBn' | 'startTime' | 'endTime'
    >
  >,
  adminActor: { uid: string; username: string }
) {
  const tRef = doc(db, 'tournaments', id);
  try {
    const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title !== undefined) patch.title = updates.title.trim().slice(0, 100);
    if (updates.titleBn !== undefined) patch.titleBn = updates.titleBn.trim().slice(0, 100);
    if (updates.gameId !== undefined) patch.gameId = updates.gameId;
    if (updates.entryFee !== undefined) patch.entryFee = Math.max(0, Math.min(50000, Number(updates.entryFee) || 0));
    if (updates.prizePool !== undefined) patch.prizePool = Math.max(1, Math.min(5000000, Number(updates.prizePool) || 500));
    if (updates.maxParticipants !== undefined) patch.maxParticipants = Math.max(2, Math.min(500, Math.round(Number(updates.maxParticipants) || 50)));
    if (updates.status !== undefined) patch.status = updates.status;
    if (updates.rules !== undefined) patch.rules = updates.rules.trim().slice(0, 500);
    if (updates.rulesBn !== undefined) patch.rulesBn = updates.rulesBn.trim().slice(0, 500);
    if (updates.startTime !== undefined) patch.startTime = updates.startTime.slice(0, 40);
    if (updates.endTime !== undefined) patch.endTime = updates.endTime.slice(0, 40);

    await updateDoc(tRef, patch);
    await logActivity(
      adminActor.uid,
      adminActor.username,
      'admin_update_tournament',
      `Updated tournament ${id}.`,
      'info'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tournaments/${id}`);
  }
}

export async function adminDeleteTournament(
  id: string,
  title: string,
  adminActor: { uid: string; username: string }
) {
  try {
    await deleteDoc(doc(db, 'tournaments', id));
    await logActivity(
      adminActor.uid,
      adminActor.username,
      'admin_delete_tournament',
      `Deleted tournament ${title} (${id}).`,
      'warning'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tournaments/${id}`);
  }
}

export function subscribeAllGameRooms(onUpdate: (rooms: GameRoom[]) => void): () => void {
  const q = query(collection(db, 'gameRooms'), orderBy('createdAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => normalizeGameRoom(d.data() as GameRoom)));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'gameRooms');
    }
  );
}

export async function adminCancelMultiplayerRoom(
  roomId: string,
  adminActor: { uid: string; username: string }
): Promise<void> {
  const roomRef = doc(db, 'gameRooms', roomId);
  try {
    await runTransaction(db, async (trx) => {
      const rSnap = await trx.get(roomRef);
      if (!rSnap.exists()) return;
      const room = rSnap.data() as GameRoom;
      if (room.status === 'completed' || room.status === 'cancelled') return;

      const userSnaps = await Promise.all(
        room.playerUids.map((uid) => trx.get(doc(db, 'users', uid)))
      );

      userSnaps.forEach((uSnap) => {
        if (!uSnap.exists()) return;
        const uData = uSnap.data() as UserProfile;
        const refund = Math.min(uData.lockedBalance, room.stake);
        const updates: Record<string, unknown> = {
          activeRoomId: '',
          updatedAt: serverTimestamp()
        };
        if (room.stake > 0 && refund > 0) {
          updates.balance = Number((uData.balance + refund).toFixed(2));
          updates.lockedBalance = Math.max(0, Number((uData.lockedBalance - refund).toFixed(2)));
        }
        trx.update(uSnap.ref, updates);
      });

      trx.update(roomRef, {
        status: 'cancelled',
        playerUids: [],
        seats: [],
        totalPot: 0,
        updatedAt: serverTimestamp()
      });
      trx.update(doc(db, 'gameRoomCodes', room.roomCode), {
        status: 'cancelled'
      });
    });

    await logActivity(
      adminActor.uid,
      adminActor.username,
      'admin_cancel_room',
      `Admin force-cancelled multiplayer room ${roomId} and refunded locked stakes.`,
      'warning'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `gameRooms/${roomId}`);
  }
}

export async function adminDeleteSupportTicket(
  ticketId: string,
  adminActor: { uid: string; username: string }
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'supportTickets', ticketId));
    await logActivity(
      adminActor.uid,
      adminActor.username,
      'admin_delete_ticket',
      `Deleted support ticket ${ticketId}.`,
      'warning'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `supportTickets/${ticketId}`);
  }
}

// ---------------- FRIEND SEARCH & MULTIPLAYER ROOMS (1-4 PLAYERS) ----------------

const SEAT_COLORS: SeatColor[] = ['emerald', 'amber', 'rose', 'sky'];

async function generateUniqueRoomCode(): Promise<string> {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 6; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    try {
      const snap = await getDoc(doc(db, 'gameRoomCodes', code));
      if (!snap.exists()) return code;
    } catch {
      return code;
    }
  }
  return `KP${Date.now().toString(36).toUpperCase().slice(-4)}`;
}

export async function searchPlayersDirectory(
  searchTerm: string,
  excludeUid: string
): Promise<PlayerDirectoryEntry[]> {
  const clean = searchTerm.trim().replace(/^@+/, '').toLowerCase();
  try {
    const snap = await getDocs(
      query(collection(db, 'playerDirectory'), orderBy('updatedAt', 'desc'), limit(80))
    );
    const all = snap.docs
      .map((d) => d.data() as PlayerDirectoryEntry)
      .filter((entry) => entry.uid !== excludeUid);

    if (!clean) {
      return all.slice(0, 15);
    }

    return all
      .filter(
        (entry) =>
          entry.usernameLower.includes(clean) ||
          entry.displayNameLower.includes(clean) ||
          entry.uid.toLowerCase() === clean
      )
      .slice(0, 15);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'playerDirectory');
  }
}

export async function clearStaleActiveRoom(uid: string): Promise<void> {
  const uRef = doc(db, 'users', uid);
  try {
    const uSnap = await getDoc(uRef);
    if (!uSnap.exists()) return;
    const u = uSnap.data() as UserProfile;
    if (!u.activeRoomId) return;
    const rSnap = await getDoc(doc(db, 'gameRooms', u.activeRoomId));
    if (!rSnap.exists() || ['completed', 'cancelled'].includes((rSnap.data() as GameRoom).status)) {
      await updateDoc(uRef, {
        activeRoomId: '',
        updatedAt: serverTimestamp()
      });
    }
  } catch {
    // Non-fatal
  }
}

export async function createMultiplayerRoom(params: {
  host: UserProfile;
  gameId: MultiplayerGameId;
  stake: number;
  maxPlayers: number;
  commissionRate: number;
  commissionMode: CommissionMode;
}): Promise<{ roomId: string; roomCode: string }> {
  const { host, gameId, commissionRate, commissionMode } = params;
  const caps = MULTIPLAYER_GAME_CAPS[gameId];
  const clampedMax = Math.max(caps.minPlayers, Math.min(caps.maxPlayers, Math.round(params.maxPlayers)));
  const cleanStake = Number(Math.max(0, Math.min(10000, params.stake)).toFixed(2));

  if (host.status !== 'active') throw new Error('Account is blocked.');
  if (host.activeRoomId) {
    await clearStaleActiveRoom(host.uid);
  }

  const roomId = makeId('room');
  const roomCode = await generateUniqueRoomCode();
  const userRef = doc(db, 'users', host.uid);
  const roomRef = doc(db, 'gameRooms', roomId);
  const codeRef = doc(db, 'gameRoomCodes', roomCode);

  try {
    await runTransaction(db, async (trx) => {
      const uSnap = await trx.get(userRef);
      if (!uSnap.exists()) throw new Error('User profile not found.');
      const uData = uSnap.data() as UserProfile;
      if (uData.status !== 'active') throw new Error('Account is blocked.');
      if (uData.activeRoomId) {
        throw new Error('You already have an active match room. Please leave or finish it first.');
      }
      if (uData.balance < cleanStake) {
        throw new Error('Insufficient wallet balance for this room stake.');
      }

      const hostSeat: GameRoomSeat = {
        seatIndex: 0,
        uid: uData.uid,
        username: uData.username.slice(0, 30),
        displayName: uData.displayName.slice(0, 60),
        avatarUrl: (uData.avatarUrl || AVATAR_PRESETS[0]).slice(0, 500),
        isBot: false,
        color: SEAT_COLORS[0],
        stakeLocked: cleanStake
      };

      const userUpdates: Record<string, unknown> = {
        activeRoomId: roomId,
        updatedAt: serverTimestamp()
      };
      if (cleanStake > 0) {
        userUpdates.balance = Number((uData.balance - cleanStake).toFixed(2));
        userUpdates.lockedBalance = Number((uData.lockedBalance + cleanStake).toFixed(2));
      }
      trx.update(userRef, userUpdates);

      trx.set(roomRef, {
        id: roomId,
        roomCode,
        gameId,
        hostUid: uData.uid,
        hostUsername: uData.username.slice(0, 30),
        stake: cleanStake,
        maxPlayers: clampedMax,
        status: 'waiting',
        invitedUids: [],
        playerUids: [uData.uid],
        seats: [hostSeat],
        totalPot: cleanStake,
        commissionRate: Number(Math.max(0, Math.min(50, commissionRate)).toFixed(2)),
        commissionMode,
        adminCommission: 0,
        winnerUid: '',
        winnerUsername: '',
        winnerSeatIndex: -1,
        winnerPayout: 0,
        turnSeat: 0,
        turnSeq: 0,
        gameState: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      trx.set(codeRef, {
        roomCode,
        roomId,
        gameId,
        hostUid: uData.uid,
        status: 'waiting',
        createdAt: serverTimestamp()
      });
    });

    logActivity(host.uid, host.username, 'mp_room_created', `Created ${gameId} room ${roomCode} (Stake ৳${cleanStake}).`).catch(() => {});
    return { roomId, roomCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `gameRooms/${roomId}`);
  }
}

export async function inviteFriendToRoom(roomId: string, hostUid: string, friendUid: string): Promise<void> {
  const roomRef = doc(db, 'gameRooms', roomId);
  try {
    await runTransaction(db, async (trx) => {
      const rSnap = await trx.get(roomRef);
      if (!rSnap.exists()) throw new Error('Room not found.');
      const room = rSnap.data() as GameRoom;
      if (room.hostUid !== hostUid) throw new Error('Only the room host can send invites.');
      if (room.status !== 'waiting') throw new Error('Match has already started.');
      if (room.playerUids.includes(friendUid)) throw new Error('Player is already seated.');
      const nextInvited = Array.from(new Set([...(room.invitedUids || []), friendUid])).slice(0, 10);
      trx.update(roomRef, {
        invitedUids: nextInvited,
        updatedAt: serverTimestamp()
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `gameRooms/${roomId}`);
  }
}

export async function joinMultiplayerRoomById(roomId: string, player: UserProfile): Promise<GameRoom> {
  if (player.status !== 'active') throw new Error('Account is blocked.');
  if (player.activeRoomId && player.activeRoomId !== roomId) {
    await clearStaleActiveRoom(player.uid);
  }

  const roomRef = doc(db, 'gameRooms', roomId);
  const userRef = doc(db, 'users', player.uid);
  let joinedRoom: GameRoom | null = null;

  try {
    await runTransaction(db, async (trx) => {
      const [rSnap, uSnap] = await Promise.all([trx.get(roomRef), trx.get(userRef)]);
      if (!rSnap.exists()) throw new Error('Match room not found.');
      if (!uSnap.exists()) throw new Error('User profile not found.');

      const room = normalizeGameRoom(rSnap.data() as GameRoom);
      const uData = uSnap.data() as UserProfile;

      if (room.playerUids.includes(uData.uid)) {
        joinedRoom = room;
        return;
      }
      if (room.status !== 'waiting') {
        throw new Error('This room is no longer accepting players.');
      }
      if (room.seats.length >= room.maxPlayers) {
        throw new Error('This match room is already full.');
      }
      if (uData.activeRoomId && uData.activeRoomId !== roomId) {
        throw new Error('Please leave your current active room before joining another.');
      }
      if (uData.balance < room.stake) {
        throw new Error(`Insufficient balance. Need ৳${room.stake} to join this room.`);
      }

      const nextSeatIndex = room.seats.length;
      const newSeat: GameRoomSeat = {
        seatIndex: nextSeatIndex,
        uid: uData.uid,
        username: uData.username.slice(0, 30),
        displayName: uData.displayName.slice(0, 60),
        avatarUrl: (uData.avatarUrl || AVATAR_PRESETS[0]).slice(0, 500),
        isBot: false,
        color: SEAT_COLORS[nextSeatIndex % SEAT_COLORS.length],
        stakeLocked: room.stake
      };

      const nextPlayerUids = [...room.playerUids, uData.uid];
      const nextSeats = [...room.seats, newSeat];
      const nextPot = Number((room.stake * nextPlayerUids.length).toFixed(2));

      const userUpdates: Record<string, unknown> = {
        activeRoomId: roomId,
        updatedAt: serverTimestamp()
      };
      if (room.stake > 0) {
        userUpdates.balance = Number((uData.balance - room.stake).toFixed(2));
        userUpdates.lockedBalance = Number((uData.lockedBalance + room.stake).toFixed(2));
      }
      trx.update(userRef, userUpdates);

      trx.update(roomRef, {
        playerUids: nextPlayerUids,
        seats: nextSeats,
        totalPot: nextPot,
        updatedAt: serverTimestamp()
      });

      joinedRoom = {
        ...room,
        playerUids: nextPlayerUids,
        seats: nextSeats,
        totalPot: nextPot
      };
    });

    return joinedRoom!;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `gameRooms/${roomId}`);
  }
}

export async function joinMultiplayerRoomByCode(rawCode: string, player: UserProfile): Promise<GameRoom> {
  const cleanCode = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,12}$/.test(cleanCode)) {
    throw new Error('Invalid room code format.');
  }
  const codeSnap = await getDoc(doc(db, 'gameRoomCodes', cleanCode));
  if (!codeSnap.exists()) {
    throw new Error('Room code not found.');
  }
  const codeData = codeSnap.data() as { roomId: string; status: string };
  if (codeData.status !== 'waiting') {
    throw new Error('This match room has already started or ended.');
  }
  return joinMultiplayerRoomById(codeData.roomId, player);
}

export async function leaveOrCancelMultiplayerRoom(roomId: string, actorUid: string): Promise<void> {
  const roomRef = doc(db, 'gameRooms', roomId);
  try {
    await runTransaction(db, async (trx) => {
      const rSnap = await trx.get(roomRef);
      if (!rSnap.exists()) return;
      const room = rSnap.data() as GameRoom;
      if (room.status !== 'waiting') {
        throw new Error('Cannot cancel or leave an active match from lobby. Use Forfeit inside the game.');
      }

      const isHost = room.hostUid === actorUid;
      if (isHost) {
        const userSnaps = await Promise.all(
          room.playerUids.map((uid) => trx.get(doc(db, 'users', uid)))
        );

        userSnaps.forEach((uSnap) => {
          if (!uSnap.exists()) return;
          const uData = uSnap.data() as UserProfile;
          const refund = Math.min(uData.lockedBalance, room.stake);
          const updates: Record<string, unknown> = {
            activeRoomId: '',
            updatedAt: serverTimestamp()
          };
          if (room.stake > 0 && refund > 0) {
            updates.balance = Number((uData.balance + refund).toFixed(2));
            updates.lockedBalance = Math.max(0, Number((uData.lockedBalance - refund).toFixed(2)));
          }
          trx.update(uSnap.ref, updates);
        });

        trx.update(roomRef, {
          status: 'cancelled',
          playerUids: [],
          seats: [],
          totalPot: 0,
          updatedAt: serverTimestamp()
        });
        trx.update(doc(db, 'gameRoomCodes', room.roomCode), {
          status: 'cancelled'
        });
      } else {
        if (!room.playerUids.includes(actorUid)) return;
        const uRef = doc(db, 'users', actorUid);
        const uSnap = await trx.get(uRef);
        if (uSnap.exists()) {
          const uData = uSnap.data() as UserProfile;
          const refund = Math.min(uData.lockedBalance, room.stake);
          const updates: Record<string, unknown> = {
            activeRoomId: '',
            updatedAt: serverTimestamp()
          };
          if (room.stake > 0 && refund > 0) {
            updates.balance = Number((uData.balance + refund).toFixed(2));
            updates.lockedBalance = Math.max(0, Number((uData.lockedBalance - refund).toFixed(2)));
          }
          trx.update(uRef, updates);
        }

        const nextPlayerUids = room.playerUids.filter((id) => id !== actorUid);
        const nextSeats = room.seats
          .filter((s) => s.uid !== actorUid)
          .map((s, idx) => ({
            ...s,
            seatIndex: idx,
            color: SEAT_COLORS[idx % SEAT_COLORS.length]
          }));
        const nextPot = Number((room.stake * nextPlayerUids.length).toFixed(2));

        trx.update(roomRef, {
          playerUids: nextPlayerUids,
          seats: nextSeats,
          totalPot: nextPot,
          updatedAt: serverTimestamp()
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `gameRooms/${roomId}`);
  }
}

export async function startMultiplayerRoom(
  roomId: string,
  hostUid: string,
  fillWithBots: boolean,
  initialGameStateBuilder: (seats: GameRoomSeat[]) => Record<string, unknown>
): Promise<void> {
  const roomRef = doc(db, 'gameRooms', roomId);
  try {
    await runTransaction(db, async (trx) => {
      const rSnap = await trx.get(roomRef);
      if (!rSnap.exists()) throw new Error('Match room not found.');
      const room = rSnap.data() as GameRoom;
      if (room.hostUid !== hostUid) throw new Error('Only the room host can start the match.');
      if (room.status !== 'waiting') throw new Error('Match already started.');

      const seats: GameRoomSeat[] = [...room.seats];
      if (fillWithBots) {
        while (seats.length < room.maxPlayers) {
          const idx = seats.length;
          seats.push({
            seatIndex: idx,
            uid: `bot_${idx}`,
            username: `bot_${idx + 1}`,
            displayName: `Arena Bot ${idx + 1}`,
            avatarUrl: 'preset:slate',
            isBot: true,
            color: SEAT_COLORS[idx % SEAT_COLORS.length],
            stakeLocked: 0
          });
        }
      }

      if (seats.length < 2) {
        throw new Error('At least 2 players are needed to start. Invite a friend or fill empty seats with Bots.');
      }

      const initialGameState = encodeFirestoreGameState(initialGameStateBuilder(seats));
      const totalPot = Number((room.stake * room.playerUids.length).toFixed(2));

      trx.update(roomRef, {
        status: 'playing',
        seats,
        totalPot,
        turnSeat: 0,
        turnSeq: 1,
        gameState: initialGameState,
        updatedAt: serverTimestamp()
      });

      trx.update(doc(db, 'gameRoomCodes', room.roomCode), {
        status: 'playing'
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `gameRooms/${roomId}`);
  }
}

export async function submitMultiplayerMove(
  roomId: string,
  actorUid: string,
  expectedTurnSeq: number,
  nextGameState: Record<string, unknown>,
  nextTurnSeat: number
): Promise<boolean> {
  const roomRef = doc(db, 'gameRooms', roomId);
  try {
    let applied = false;
    await runTransaction(db, async (trx) => {
      const rSnap = await trx.get(roomRef);
      if (!rSnap.exists()) return;
      const room = rSnap.data() as GameRoom;
      if (room.status !== 'playing') return;
      if (!room.playerUids.includes(actorUid)) return;
      if (room.turnSeq !== expectedTurnSeq) return;

      trx.update(roomRef, {
        gameState: encodeFirestoreGameState(nextGameState),
        turnSeat: nextTurnSeat,
        turnSeq: expectedTurnSeq + 1,
        updatedAt: serverTimestamp()
      });
      applied = true;
    });
    return applied;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `gameRooms/${roomId}`);
  }
}

export async function completeMultiplayerRoom(params: {
  roomId: string;
  actorUid: string;
  winnerSeatIndex: number;
  finalGameState: Record<string, unknown>;
  playerScores?: Record<string, number>;
  note?: string;
}): Promise<{ winnerPayout: number; adminCommission: number; winnerUid: string } | null> {
  const { roomId, actorUid, winnerSeatIndex, finalGameState, playerScores = {}, note } = params;
  const roomRef = doc(db, 'gameRooms', roomId);

  try {
    const result = await runTransaction(db, async (trx) => {
      const rSnap = await trx.get(roomRef);
      if (!rSnap.exists()) return null;
      const room = rSnap.data() as GameRoom;
      if (room.status !== 'playing') return null;
      if (!room.playerUids.includes(actorUid)) {
        throw new Error('Only seated room participants can settle the match.');
      }

      const userSnaps = await Promise.all(
        room.playerUids.map((uid) => trx.get(doc(db, 'users', uid)))
      );

      const winnerSeat = room.seats.find((s) => s.seatIndex === winnerSeatIndex) || room.seats[0];
      const isHumanWinner = Boolean(winnerSeat && !winnerSeat.isBot && room.playerUids.includes(winnerSeat.uid));
      const humanPot = Number((room.stake * room.playerUids.length).toFixed(2));

      let winnerPayout = 0;
      let adminCommission = 0;

      if (humanPot > 0) {
        if (isHumanWinner) {
          const split = calculateCommissionSplit({
            stake: room.stake,
            grossPayout: humanPot,
            outcome: 'win',
            commissionPercent: room.commissionRate,
            commissionMode: room.commissionMode
          });
          winnerPayout = split.netPayout;
          adminCommission = split.adminCommission;
        } else {
          winnerPayout = 0;
          adminCommission = humanPot;
        }
      }

      trx.update(roomRef, {
        status: 'completed',
        totalPot: humanPot,
        adminCommission,
        winnerUid: winnerSeat.uid,
        winnerUsername: winnerSeat.username,
        winnerSeatIndex: winnerSeat.seatIndex,
        winnerPayout,
        turnSeq: room.turnSeq + 1,
        gameState: encodeFirestoreGameState(finalGameState),
        updatedAt: serverTimestamp()
      });

      trx.update(doc(db, 'gameRoomCodes', room.roomCode), {
        status: 'completed'
      });

      userSnaps.forEach((uSnap) => {
        if (!uSnap.exists()) return;
        const u = uSnap.data() as UserProfile;
        const isWinner = isHumanWinner && u.uid === winnerSeat.uid;
        const lockedRelease = Math.min(u.lockedBalance, room.stake);
        const newLocked = Math.max(0, Number((u.lockedBalance - lockedRelease).toFixed(2)));
        const newBal = isWinner ? Number((u.balance + winnerPayout).toFixed(2)) : u.balance;
        const netGain = isWinner ? Math.max(0, Number((winnerPayout - room.stake).toFixed(2))) : 0;
        const nextStreak = isWinner ? (u.currentWinStreak || 0) + 1 : 0;
        const bestStreak = Math.max(u.bestWinStreak || 0, nextStreak);

        trx.update(uSnap.ref, {
          balance: newBal,
          lockedBalance: newLocked,
          totalGameWins: Number((u.totalGameWins + netGain).toFixed(2)),
          gamesPlayed: u.gamesPlayed + 1,
          currentWinStreak: nextStreak,
          bestWinStreak: bestStreak,
          activeRoomId: '',
          updatedAt: serverTimestamp()
        });

        const sessionId = `mp_${roomId}_${u.uid}`;
        const payoutVal = isWinner ? winnerPayout : 0;
        const commissionForDoc =
          isWinner || (!isHumanWinner && u.uid === room.hostUid) ? adminCommission : 0;

        trx.set(doc(db, 'gameSessions', sessionId), {
          id: sessionId,
          userId: u.uid,
          gameId: room.gameId,
          stake: room.stake,
          payout: payoutVal,
          grossPayout: isWinner ? humanPot : 0,
          adminCommission: commissionForDoc,
          commissionRate: room.commissionRate,
          netResult: Number((payoutVal - room.stake).toFixed(2)),
          score: Math.max(0, Math.round(playerScores[u.uid] ?? (isWinner ? 500 : 100))),
          outcome: isWinner ? 'win' : 'loss',
          roomId,
          createdAt: serverTimestamp()
        });

        if (room.stake > 0) {
          if (isWinner && winnerPayout > 0) {
            const txId = `mpsettle_win_${roomId}_${u.uid}`;
            trx.set(doc(db, 'transactions', txId), {
              txId,
              userId: u.uid,
              username: u.username,
              type: 'game_win',
              amount: winnerPayout,
              gateway: 'wallet',
              referenceId: roomId,
              status: 'completed',
              balanceBefore: u.balance,
              balanceAfter: newBal,
              note: (
                note ||
                `${room.gameId} Friend Room Win (+৳${winnerPayout} · Fee ৳${adminCommission})`
              ).slice(0, 240),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
          } else if (!isWinner) {
            const txId = `mpsettle_entry_${roomId}_${u.uid}`;
            trx.set(doc(db, 'transactions', txId), {
              txId,
              userId: u.uid,
              username: u.username,
              type: 'game_entry',
              amount: room.stake,
              gateway: 'wallet',
              referenceId: roomId,
              status: 'completed',
              balanceBefore: Number((u.balance + room.stake).toFixed(2)),
              balanceAfter: u.balance,
              note: `${room.gameId} Friend Room Entry (-৳${room.stake})`.slice(0, 240),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
          }
        }
      });

      return {
        winnerPayout,
        adminCommission,
        winnerUid: winnerSeat.uid
      };
    });

    if (result && result.adminCommission > 0) {
      try {
        const roomSnap = await getDoc(roomRef);
        if (roomSnap.exists()) {
          const roomData = roomSnap.data() as GameRoom;
          await recordAdminCommission({
            amount: result.adminCommission,
            sourceType: 'multiplayer_room',
            sourceId: roomId,
            userId: result.winnerUid || actorUid,
            username: roomData.winnerUsername || 'player',
            gameId: roomData.gameId,
            gameTitle: GAME_CATALOG[roomData.gameId]?.defaultNameEn || roomData.gameId,
            ratePercent: roomData.commissionRate,
            stake: roomData.stake,
            note: `${roomData.gameId} multiplayer room pot commission (+৳${result.adminCommission})`
          });
          await depositAdminCommissionToRecipient(result.adminCommission, roomId, roomData.gameId);
        }
      } catch (commErr) {
        console.warn('Failed to record multiplayer room admin commission:', commErr);
      }
    }

    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `gameRooms/${roomId}`);
  }
}

export async function forfeitMultiplayerRoom(roomId: string, actorUid: string): Promise<void> {
  const roomSnap = await getDoc(doc(db, 'gameRooms', roomId));
  if (!roomSnap.exists()) return;
  const room = normalizeGameRoom(roomSnap.data() as GameRoom);
  if (room.status !== 'playing') return;

  const existingForfeits = Array.isArray(room.gameState?.forfeitedUids)
    ? (room.gameState.forfeitedUids as string[])
    : [];
  const nextForfeits = Array.from(new Set([...existingForfeits, actorUid]));

  const activeSeats = room.seats.filter((s) => !nextForfeits.includes(s.uid));
  const activeHumans = activeSeats.filter((s) => !s.isBot);

  // If 1 seat remains (or no active humans remain), settle immediately!
  if (activeSeats.length <= 1 || activeHumans.length === 0) {
    const winnerSeat = activeSeats[0] || room.seats.find((s) => s.uid !== actorUid) || room.seats[0];
    await completeMultiplayerRoom({
      roomId,
      actorUid,
      winnerSeatIndex: winnerSeat.seatIndex,
      finalGameState: {
        ...(room.gameState || {}),
        forfeitedUids: nextForfeits
      },
      note: `${room.gameId} match won by forfeit (+৳)`
    });
    return;
  }

  // Otherwise mark forfeited in 3-4 player room and advance turn if it was actor's turn
  let nextTurnSeat = room.turnSeat;
  const currentTurnSeatObj = room.seats[room.turnSeat];
  if (!currentTurnSeatObj || nextForfeits.includes(currentTurnSeatObj.uid)) {
    for (let offset = 1; offset <= room.seats.length; offset++) {
      const cand = (room.turnSeat + offset) % room.seats.length;
      if (!nextForfeits.includes(room.seats[cand].uid)) {
        nextTurnSeat = cand;
        break;
      }
    }
  }

  await submitMultiplayerMove(
    roomId,
    actorUid,
    room.turnSeq,
    {
      ...(room.gameState || {}),
      forfeitedUids: nextForfeits
    },
    nextTurnSeat
  );
}
