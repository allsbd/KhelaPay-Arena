import React, { useEffect, useState } from 'react';
import {
  ActiveMatchLaunchParams,
  AppView,
  CHECKIN_COOLDOWN_MS,
  DAILY_CHECKIN_REWARDS,
  GameControlSettings,
  GameId,
  Language,
  Tournament,
  TransactionRecord,
  UserProfile
} from '../types';
import { useT } from '../i18n/translations';
import { claimDailyCheckIn, lockGameEntryStake } from '../services/firestoreService';
import { extractTimestampMillis } from '../utils/offlineCache';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { soundFx } from '../utils/sound';
import { GAME_CATALOG } from '../utils/gameCatalog';
import { MatchStakeModal } from './MatchStakeModal';
import { ArrowRight, CalendarCheck2, Check, Clock, Coins, Flame, Gamepad2, Gift, Trophy, Wallet } from 'lucide-react';

interface DashboardHomeProps {
  user: UserProfile;
  transactions: TransactionRecord[];
  tournaments: Tournament[];
  gameSettings: GameControlSettings;
  lang: Language;
  onNavigate: (view: AppView) => void;
  onQuickPlay: (gameId: GameId, launchParams?: ActiveMatchLaunchParams) => void;
  onNotifyToast?: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  user,
  transactions,
  tournaments,
  gameSettings,
  lang,
  onNavigate,
  onQuickPlay,
  onNotifyToast
}) => {
  const t = useT(lang);
  const isOnline = useOnlineStatus();
  const [claimingCheckIn, setClaimingCheckIn] = useState(false);
  const [selectedStakeGame, setSelectedStakeGame] = useState<GameId | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const handleStartMatchWithStake = async (params: {
    gameId: GameId;
    stake: number;
    isPractice: boolean;
    mode: 'bot' | 'friends';
    botCount: number;
  }) => {
    try {
      const { sessionId } = await lockGameEntryStake({
        uid: user.uid,
        username: user.username,
        gameId: params.gameId,
        stake: params.stake
      });

      if (params.stake > 0) {
        soundFx.cash();
        onNotifyToast?.(
          lang === 'bn'
            ? `৳${params.stake} বাজি ওয়ালেট থেকে লক করা হয়েছে। ম্যাচ শুরু হচ্ছে!`
            : `৳${params.stake} stake locked from wallet. Starting match!`,
          'success'
        );
      } else {
        soundFx.ding();
        onNotifyToast?.(
          lang === 'bn' ? 'ফ্রি প্র্যাকটিস মোড শুরু হয়েছে!' : 'Free practice match started!',
          'info'
        );
      }

      onQuickPlay(params.gameId, {
        gameId: params.gameId,
        stake: params.stake,
        sessionId,
        isPractice: params.isPractice,
        mode: params.mode,
        botCount: params.botCount
      });
    } catch (err) {
      onNotifyToast?.(
        err instanceof Error ? err.message : lang === 'bn' ? 'ম্যাচ শুরু ব্যর্থ হয়েছে।' : 'Failed to start match.',
        'error'
      );
      throw err;
    }
  };

  const lastCheckInMs = extractTimestampMillis(user.lastCheckInAt);
  const remainingMs = lastCheckInMs > 0 ? Math.max(0, lastCheckInMs + CHECKIN_COOLDOWN_MS - nowMs) : 0;
  const canClaimCheckIn = remainingMs === 0;

  useEffect(() => {
    setNowMs(Date.now());
    if (lastCheckInMs <= 0) return;
    const targetMs = lastCheckInMs + CHECKIN_COOLDOWN_MS;
    if (Date.now() >= targetMs) return;

    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= targetMs) {
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lastCheckInMs]);

  const currentStreak = user.checkInStreak || 0;
  const withinStreakWindow = lastCheckInMs > 0 && nowMs - lastCheckInMs <= 48 * 60 * 60 * 1000;
  const nextClaimStreak = canClaimCheckIn ? (withinStreakWindow ? currentStreak + 1 : 1) : Math.max(1, currentStreak);
  const activeDayIndex = (nextClaimStreak - 1) % DAILY_CHECKIN_REWARDS.length;
  const todaysReward = DAILY_CHECKIN_REWARDS[activeDayIndex];

  const handleClaimCheckIn = async () => {
    if (!isOnline) {
      onNotifyToast?.(t.dashboard.dailyCheckIn.offlineNote, 'error');
      return;
    }
    if (user.status !== 'active') {
      onNotifyToast?.(t.common.blockedNotice, 'error');
      return;
    }
    if (!canClaimCheckIn || claimingCheckIn) return;

    setClaimingCheckIn(true);
    try {
      const result = await claimDailyCheckIn(user);
      soundFx.ding();
      onNotifyToast?.(
        lang === 'bn'
          ? `দৈনিক চেক-ইন বোনাস ৳${result.amount} ওয়ালেটে যোগ হয়েছে! (স্ট্রিক: ${result.streak} দিন)`
          : `Claimed ৳${result.amount} daily check-in bonus! (${result.streak}-day streak)`,
        'success'
      );
    } catch (err) {
      onNotifyToast?.(
        err instanceof Error ? err.message : lang === 'bn' ? 'বোনাস সংগ্রহ ব্যর্থ হয়েছে।' : 'Failed to claim bonus.',
        'error'
      );
    } finally {
      setClaimingCheckIn(false);
    }
  };
  const totalWon = user.totalGameWins + user.totalTournamentPrizes;
  const totalSources = totalWon + user.totalReferralBonus;

  const baseCatalog: { id: GameId; title: string; sub: string; img: string }[] = [
    {
      id: 'ludo_arena',
      title: t.games.ludoArena.name,
      sub: '2.8x Max',
      img: GAME_CATALOG.ludo_arena.image
    },
    {
      id: 'sholo_guti',
      title: t.games.sholoGuti.name,
      sub: '2.4x Max',
      img: GAME_CATALOG.sholo_guti.image
    },
    {
      id: 'carrom_clash',
      title: t.games.carromClash.name,
      sub: '2.3x Max',
      img: GAME_CATALOG.carrom_clash.image
    },
    {
      id: 'snakes_ladders',
      title: t.games.snakesLadders.name,
      sub: '2.0x Max',
      img: GAME_CATALOG.snakes_ladders.image
    },
    {
      id: 'cards21',
      title: t.games.cards21.name,
      sub: '2.5x Max',
      img: GAME_CATALOG.cards21.image
    },
    {
      id: 'treasure_grid',
      title: t.games.treasureGrid.name,
      sub: '5×5 Grid',
      img: GAME_CATALOG.treasure_grid.image
    },
    {
      id: 'mosaic_2048',
      title: t.games.mosaic2048.name,
      sub: '2.2x Max',
      img: GAME_CATALOG.mosaic_2048.image
    },
    {
      id: 'memory_flip',
      title: t.games.memoryFlip.name,
      sub: '4×4 Matrix',
      img: GAME_CATALOG.memory_flip.image
    },
    {
      id: 'dice_duel',
      title: t.games.diceDuel.name,
      sub: '3.5x Max',
      img: GAME_CATALOG.dice_duel.image
    },
    {
      id: 'color_reflex',
      title: t.games.colorReflex.name,
      sub: '25s Sprint',
      img: GAME_CATALOG.color_reflex.image
    },
    {
      id: 'speed_blitz',
      title: t.games.speedBlitz.name,
      sub: '30s Blitz',
      img: GAME_CATALOG.speed_blitz.image
    }
  ];

  const catalog: { id: GameId; title: string; sub: string; img: string }[] = baseCatalog.map((item) => {
    const cfg = gameSettings.games[item.id];
    if (!cfg) return item;
    const customName = lang === 'bn' ? cfg.customNameBn?.trim() : cfg.customNameEn?.trim();
    const fallbackName = lang === 'bn' ? cfg.customNameEn?.trim() : cfg.customNameBn?.trim();
    const customMeta = lang === 'bn' ? cfg.customMetaBn?.trim() : cfg.customMetaEn?.trim();
    const fallbackMeta = lang === 'bn' ? cfg.customMetaEn?.trim() : cfg.customMetaBn?.trim();
    return {
      ...item,
      title: customName || fallbackName || item.title,
      sub: customMeta || fallbackMeta || item.sub,
      img: cfg.customImageUrl?.trim() || item.img
    };
  });

  const quickGames = catalog
    .filter((g) => {
      const cfg = gameSettings.games[g.id];
      return !gameSettings.globalMaintenance && cfg?.enabled && !cfg.maintenance;
    })
    .sort((a, b) => {
      const aCfg = gameSettings.games[a.id];
      const bCfg = gameSettings.games[b.id];
      const af = aCfg?.featured ? 1 : 0;
      const bf = bCfg?.featured ? 1 : 0;
      if (bf !== af) return bf - af;
      const ao = aCfg?.sortOrder ?? GAME_CATALOG[a.id].defaultSortOrder;
      const bo = bCfg?.sortOrder ?? GAME_CATALOG[b.id].defaultSortOrder;
      return ao - bo;
    })
    .slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight">
            {t.dashboard.welcome}, {user.displayName}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            @{user.username} · {user.twoFactorEnabled ? '2FA Active' : 'Standard Auth'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => onNavigate('wallet')}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <Wallet className="w-4 h-4" />
            {t.common.depositBtn}
          </button>
          <button
            onClick={() => onNavigate('games')}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <Gamepad2 className="w-4 h-4" />
            {t.common.playNow}
          </button>
        </div>
      </div>

      {/* Win Streak Milestone Badge (Triggered at 3+ consecutive wins) */}
      {(user.currentWinStreak || 0) >= 3 && (
        <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-emerald-500/10 dark:from-amber-500/20 dark:via-orange-500/20 dark:to-emerald-500/20 border border-amber-500/40 rounded-xl p-4 sm:p-5 flex items-center justify-between gap-4 shadow-sm animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md">
              <Flame className="w-6 h-6 animate-bounce" />
            </div>
            <div>
              <div className="font-display font-bold text-amber-700 dark:text-amber-300 text-base">
                {lang === 'bn'
                  ? `🔥 ${user.currentWinStreak} টানা জয়! (মাইলফলক অর্জন)`
                  : `🔥 ${user.currentWinStreak} Win Streak Milestone Reached!`}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                {lang === 'bn'
                  ? `দারুণ দক্ষতা! আপনি টানা ${user.currentWinStreak}টি ম্যাচ জিতেছেন (সর্বোচ্চ রেকর্ড: ${user.bestWinStreak || user.currentWinStreak})।`
                  : `Incredible momentum! You have won ${user.currentWinStreak} consecutive matches (Best streak: ${user.bestWinStreak || user.currentWinStreak}).`}
              </div>
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-bold uppercase tracking-wider shrink-0 shadow">
            {lang === 'bn' ? 'মাইলফলক ব্যাজ' : 'Streak Badge'}
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.availableBalance}</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            ৳{user.balance.toFixed(2)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.lockedBalance}</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            ৳{user.lockedBalance.toFixed(2)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.totalWon}</div>
          <div className="text-2xl font-mono font-bold tabular-nums mt-1">৳{totalWon.toFixed(2)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.gamesPlayed}</div>
          <div className="text-2xl font-mono font-bold tabular-nums mt-1">{user.gamesPlayed}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>{t.dashboard.winStreak}</span>
            {(user.currentWinStreak || 0) >= 3 && (
              <span className="text-[10px] font-bold text-amber-600 bg-amber-50 dark:bg-amber-950/50 px-1.5 py-0.5 rounded">
                🔥 3+
              </span>
            )}
          </div>
          <div className="text-2xl font-mono font-bold tabular-nums text-orange-600 dark:text-orange-400 mt-1 flex items-center gap-1.5">
            <Flame className="w-5 h-5 text-orange-500 shrink-0" />
            <span>{user.currentWinStreak || 0}</span>
            <span className="text-xs text-slate-400 font-normal">({user.bestWinStreak || 0} best)</span>
          </div>
        </div>
      </div>

      {/* 24-Hour Daily Check-In Reward Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display font-semibold text-base">{t.dashboard.dailyCheckIn.title}</h2>
                <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-amber-600 dark:text-amber-400">
                  <Flame className="w-3.5 h-3.5" />
                  {t.dashboard.dailyCheckIn.streakLabel}: {currentStreak} {t.dashboard.dailyCheckIn.daysUnit}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.dailyCheckIn.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!canClaimCheckIn && (
              <div className="text-right">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-end gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{t.dashboard.dailyCheckIn.nextIn}</span>
                </div>
                <div className="font-mono text-sm font-bold tabular-nums text-slate-800 dark:text-slate-200">
                  {formatCountdown(remainingMs)}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleClaimCheckIn}
              disabled={!canClaimCheckIn || claimingCheckIn || !isOnline || user.status !== 'active'}
              className={`px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                canClaimCheckIn && isOnline && user.status === 'active'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 cursor-not-allowed'
              }`}
            >
              {claimingCheckIn ? (
                <span>{t.dashboard.dailyCheckIn.claiming}</span>
              ) : canClaimCheckIn ? (
                <>
                  <CalendarCheck2 className="w-4 h-4" />
                  <span>
                    {t.dashboard.dailyCheckIn.claimBtn} (+৳{todaysReward})
                  </span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{t.dashboard.dailyCheckIn.claimedLabel}</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2.5">
          {DAILY_CHECKIN_REWARDS.map((reward, idx) => {
            const isClaimedInCycle = canClaimCheckIn ? idx < activeDayIndex : idx <= activeDayIndex;
            const isCurrentTarget = canClaimCheckIn && idx === activeDayIndex;
            return (
              <div
                key={idx}
                className={`p-2.5 rounded-lg border text-center transition-colors ${
                  isCurrentTarget
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                    : isClaimedInCycle
                    ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50'
                }`}
              >
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {t.dashboard.dailyCheckIn.dayLabel} {idx + 1}
                </div>
                <div
                  className={`mt-1 font-mono text-sm font-bold tabular-nums flex items-center justify-center gap-1 ${
                    isCurrentTarget || isClaimedInCycle
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {isClaimedInCycle && <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span>৳{reward}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Play & Earnings Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-base">{t.dashboard.quickPlayTitle}</h2>
            <button
              onClick={() => onNavigate('games')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              {t.dashboard.viewAll}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {quickGames.length === 0 ? (
            <div className="p-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 text-xs text-slate-600 dark:text-slate-400">
              {t.games.globalMaintenanceNotice}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {quickGames.map((g) => (
                <button
                  key={g.id}
                  onClick={() => {
                    soundFx.click();
                    setSelectedStakeGame(g.id);
                  }}
                  className="text-left rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-emerald-500 transition-colors cursor-pointer group"
                >
                  <div className="aspect-[4/3] bg-slate-800 overflow-hidden flex items-center justify-center relative">
                    {g.img && !failedImages[g.id] ? (
                      <img
                        src={g.img}
                        alt={g.title}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((p) => ({ ...p, [g.id]: true }))}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    ) : (
                      <Gamepad2 className="w-8 h-8 text-emerald-400/70" />
                    )}
                    <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-slate-950/70 backdrop-blur-xs border border-emerald-500/40 text-[10px] font-mono font-semibold text-emerald-400 flex items-center gap-1">
                      <Coins className="w-3 h-3 text-amber-400" />
                      <span>{lang === 'bn' ? 'বাজি সিলেক্ট করুন' : 'Select Stake'}</span>
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400">{g.sub}</div>
                    <div className="font-display font-semibold text-sm truncate mt-0.5">{g.title}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display font-semibold text-base">{t.dashboard.earningsTitle}</h2>
          <div className="space-y-4 text-sm">
            {[
              { label: t.dashboard.earningsGame, val: user.totalGameWins, color: 'bg-emerald-600' },
              { label: t.dashboard.earningsTournament, val: user.totalTournamentPrizes, color: 'bg-amber-500' },
              { label: t.dashboard.earningsBonus, val: user.totalReferralBonus, color: 'bg-slate-600' }
            ].map((item) => {
              const pct = totalSources > 0 ? Math.round((item.val / totalSources) * 100) : 0;
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">{item.label}</span>
                    <span className="font-mono font-semibold tabular-nums">৳{item.val.toFixed(2)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className={`h-full ${item.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>{t.dashboard.earningsDeposit}</span>
            <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
              ৳{user.totalDeposited.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* Live Tournaments & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-base flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              {t.dashboard.liveTournamentsTitle}
            </h2>
            <button
              onClick={() => onNavigate('tournaments')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {t.dashboard.viewAll}
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {tournaments.slice(0, 3).map((cup) => (
              <div key={cup.id} className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">
                    {lang === 'bn' ? cup.titleBn : cup.title}
                  </div>
                  <div className="text-xs text-slate-500">
                    {cup.participantCount}/{cup.maxParticipants} · {cup.status}
                  </div>
                </div>
                <div className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                  ৳{cup.prizePool}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-base">{t.dashboard.recentLedgerTitle}</h2>
            <button
              onClick={() => onNavigate('transactions')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {t.dashboard.viewAll}
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {transactions.slice(0, 4).map((tx) => (
              <div key={tx.txId} className="py-3 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <div className="font-medium capitalize truncate">{tx.type.replace('_', ' ')}</div>
                  <div className="text-xs font-mono text-slate-500 truncate">
                    {tx.gateway.toUpperCase()} · {tx.referenceId}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono font-bold tabular-nums">৳{tx.amount.toFixed(2)}</div>
                  <div className="text-[11px] capitalize text-slate-500">{tx.status}</div>
                </div>
              </div>
            ))}
            {transactions.length === 0 && (
              <div className="py-6 text-center text-xs text-slate-500">
                {lang === 'bn' ? 'এখনো কোনো লেনদেন নেই।' : 'No recent transactions yet.'}
              </div>
            )}
          </div>
        </div>
      </div>

      <MatchStakeModal
        isOpen={Boolean(selectedStakeGame)}
        gameId={selectedStakeGame}
        user={user}
        gameSettings={gameSettings}
        lang={lang}
        onClose={() => setSelectedStakeGame(null)}
        onStartMatch={handleStartMatchWithStake}
        onNavigateToWallet={() => onNavigate('wallet')}
      />
    </div>
  );
};
