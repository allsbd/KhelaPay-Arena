import React, { useEffect, useMemo, useState } from 'react';
import { GameControlSettings, GameId, Language, Tournament, UserProfile } from '../types';
import { useT } from '../i18n/translations';
import { settleGameRound } from '../services/firestoreService';
import { soundFx } from '../utils/sound';
import { Cards21Game } from './games/Cards21Game';
import { TreasureGridGame } from './games/TreasureGridGame';
import { Mosaic2048Game } from './games/Mosaic2048Game';
import { SpeedBlitzGame } from './games/SpeedBlitzGame';
import { MemoryFlipGame } from './games/MemoryFlipGame';
import { DiceDuelGame } from './games/DiceDuelGame';
import { ColorReflexGame } from './games/ColorReflexGame';
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  Info,
  Lock,
  Trophy,
  Volume2,
  VolumeX,
  Wrench
} from 'lucide-react';

interface GamesHubProps {
  user: UserProfile;
  lang: Language;
  gameSettings: GameControlSettings;
  initialGame?: GameId | null;
  activeTournament?: Tournament | null;
  onClearTournament: () => void;
  onNotifyToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const BASE_STAKE_PRESETS = [0, 10, 25, 50, 100, 250, 500, 1000];

export const GamesHub: React.FC<GamesHubProps> = ({
  user,
  lang,
  gameSettings,
  initialGame = null,
  activeTournament = null,
  onClearTournament,
  onNotifyToast
}) => {
  const t = useT(lang);
  const [selectedGame, setSelectedGame] = useState<GameId | null>(initialGame);
  const [stake, setStake] = useState<number>(activeTournament ? 0 : 25);
  const [soundOn, setSoundOn] = useState<boolean>(soundFx.enabled);

  useEffect(() => {
    if (initialGame) {
      setSelectedGame(initialGame);
    }
  }, [initialGame]);

  const toggleSound = () => {
    soundFx.enabled = !soundOn;
    setSoundOn(soundFx.enabled);
  };

  const gamesList: {
    id: GameId;
    name: string;
    desc: string;
    meta: string;
    img?: string;
  }[] = [
    {
      id: 'cards21',
      name: t.games.cards21.name,
      desc: t.games.cards21.desc,
      meta: lang === 'bn' ? 'কার্ড টেবিল · ২.৫x পর্যন্ত' : 'Card Table · Up to 2.5x',
      img: '/src/assets/images/game_card_felt_1795969515631.jpg'
    },
    {
      id: 'treasure_grid',
      name: t.games.treasureGrid.name,
      desc: t.games.treasureGrid.desc,
      meta: lang === 'bn' ? '৫x৫ গ্রিড · ইনস্ট্যান্ট ক্যাশআউট' : '5x5 Grid · Instant Cashout',
      img: '/src/assets/images/game_treasure_grid_1795969515945.jpg'
    },
    {
      id: 'mosaic_2048',
      name: t.games.mosaic2048.name,
      desc: t.games.mosaic2048.desc,
      meta: lang === 'bn' ? 'স্কিল পাজল · ২.২x পর্যন্ত' : 'Skill Puzzle · Up to 2.2x',
      img: '/src/assets/images/game_puzzle_mosaic_1795969516682.jpg'
    },
    {
      id: 'memory_flip',
      name: t.games.memoryFlip.name,
      desc: t.games.memoryFlip.desc,
      meta: lang === 'bn' ? '৪x৪ মেমোরি · ২.২x পর্যন্ত' : '4x4 Matrix · Up to 2.2x',
      img: '/src/assets/images/game_memory_matrix_1795975220485.jpg'
    },
    {
      id: 'dice_duel',
      name: t.games.diceDuel.name,
      desc: t.games.diceDuel.desc,
      meta: lang === 'bn' ? 'ট্যাকটিক্যাল ডাইস · ৩.৫x পর্যন্ত' : 'Tactical Dice · Up to 3.5x',
      img: '/src/assets/images/game_tactical_dice_1795975221910.jpg'
    },
    {
      id: 'color_reflex',
      name: t.games.colorReflex.name,
      desc: t.games.colorReflex.desc,
      meta: lang === 'bn' ? '২৫ সে. রিফ্লেক্স · ২.৪x পর্যন্ত' : '25s Reflex · Up to 2.4x',
      img: '/src/assets/images/game_chroma_reflex_1795975221718.jpg'
    },
    {
      id: 'speed_blitz',
      name: t.games.speedBlitz.name,
      desc: t.games.speedBlitz.desc,
      meta: lang === 'bn' ? '৩০ সে. স্প্রিন্ট · ২.৫x পর্যন্ত' : '30s Sprint · Up to 2.5x'
    }
  ];

  const orderedGames = useMemo(() => {
    const enabledGames = gamesList.filter((g) => gameSettings.games[g.id]?.enabled !== false);
    return enabledGames.sort((a, b) => {
      const aFeat = gameSettings.games[a.id]?.featured ? 1 : 0;
      const bFeat = gameSettings.games[b.id]?.featured ? 1 : 0;
      return bFeat - aFeat;
    });
  }, [gameSettings, gamesList]);

  const effectiveGame = activeTournament ? activeTournament.gameId : selectedGame;
  const activeCfg = effectiveGame ? gameSettings.games[effectiveGame] : undefined;

  const allowedStakes = useMemo(() => {
    if (!activeCfg) return [0, 10, 25, 50, 100, 250];
    if (activeTournament || activeCfg.practiceOnly || gameSettings.globalMaintenance) {
      return [0];
    }
    const filtered = BASE_STAKE_PRESETS.filter(
      (amt) => amt >= activeCfg.minStake && amt <= activeCfg.maxStake
    );
    if (filtered.length === 0) {
      return [activeCfg.minStake];
    }
    if (activeCfg.minStake > 0 && !filtered.includes(activeCfg.minStake)) {
      return [activeCfg.minStake, ...filtered].sort((a, b) => a - b);
    }
    return filtered;
  }, [activeCfg, activeTournament, gameSettings.globalMaintenance]);

  useEffect(() => {
    if (!allowedStakes.includes(stake)) {
      const nextDefault =
        allowedStakes.find((s) => s > 0 && s <= user.balance) ?? allowedStakes[0] ?? 0;
      setStake(nextDefault);
    }
  }, [allowedStakes, stake, user.balance]);

  const isGlobalBlocked = gameSettings.globalMaintenance;
  const isPracticeForced = Boolean(activeTournament || activeCfg?.practiceOnly);
  const effectiveStake = isPracticeForced ? 0 : stake;

  const handleRoundFinish = async (
    gameId: GameId,
    result: { payout: number; score: number; outcome: 'win' | 'loss' | 'draw' | 'cashed_out' }
  ) => {
    const cfg = gameSettings.games[gameId];
    if (gameSettings.globalMaintenance || !cfg?.enabled || cfg?.maintenance) {
      onNotifyToast(t.games.maintenanceNotice, 'error');
      return;
    }
    if (user.status === 'blocked') {
      onNotifyToast(t.common.blockedNotice, 'error');
      return;
    }
    if (effectiveStake > user.balance) {
      onNotifyToast(t.games.insufficientBalance, 'error');
      return;
    }
    try {
      await settleGameRound({
        uid: user.uid,
        username: user.username,
        gameId,
        stake: effectiveStake,
        payout: cfg.practiceOnly || activeTournament ? 0 : result.payout,
        score: result.score,
        outcome: result.outcome,
        tournamentId: activeTournament?.id
      });
      if (activeTournament) {
        onNotifyToast(
          lang === 'bn'
            ? `টুর্নামেন্ট স্কোর (${result.score}) লিডারবোর্ডে যুক্ত হয়েছে!`
            : `Tournament score (${result.score}) recorded on leaderboard!`,
          'success'
        );
      } else if (!cfg.practiceOnly && result.payout > effectiveStake) {
        onNotifyToast(
          lang === 'bn' ? `অভিনন্দন! আপনি ৳${result.payout} জিতেছেন!` : `You won ৳${result.payout}!`,
          'success'
        );
      }
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Settlement error', 'error');
    }
  };

  if (effectiveGame && activeCfg) {
    const gameDisabledOrMaint = isGlobalBlocked || !activeCfg.enabled || activeCfg.maintenance;
    const canPlay =
      !gameDisabledOrMaint && user.status === 'active' && effectiveStake <= user.balance;
    const payoutScale = activeCfg.payoutMultiplierScale || 1;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setSelectedGame(null);
                if (activeTournament) onClearTournament();
              }}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {t.common.back}
            </button>
            <div className="text-sm text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              {t.dashboard.availableBalance}:{' '}
              <strong className="text-slate-900 dark:text-white">৳{user.balance.toFixed(2)}</strong>
            </div>
          </div>

          <button
            onClick={toggleSound}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
          >
            {soundOn ? (
              <Volume2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
            {soundOn ? t.common.soundOn : t.common.soundOff}
          </button>
        </div>

        {(gameSettings.globalNotice || activeCfg.bannerNote) && (
          <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
            <Info className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              {gameSettings.globalNotice && <div className="font-medium">{gameSettings.globalNotice}</div>}
              {activeCfg.bannerNote && <div>{activeCfg.bannerNote}</div>}
            </div>
          </div>
        )}

        {activeTournament && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Trophy className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <div className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                  {t.games.tournamentBadge}:{' '}
                  {lang === 'bn' ? activeTournament.titleBn : activeTournament.title}
                </div>
                <div className="text-xs text-emerald-700 dark:text-emerald-400">
                  {lang === 'bn'
                    ? 'এই ম্যাচের স্কোর স্বয়ংক্রিয়ভাবে টুর্নামেন্ট লিডারবোর্ডে আপডেট হবে।'
                    : 'Match score automatically updates your tournament leaderboard rank.'}
                </div>
              </div>
            </div>
            <button
              onClick={onClearTournament}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.games.exitTournament}
            </button>
          </div>
        )}

        {activeCfg.practiceOnly && !activeTournament && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0" />
            <span>{t.games.practiceOnlyNotice}</span>
          </div>
        )}

        {!activeTournament && !activeCfg.practiceOnly && !gameDisabledOrMaint && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-sm font-medium">{t.games.selectStake}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {lang === 'bn'
                  ? `সীমা: ৳${activeCfg.minStake}–৳${activeCfg.maxStake} · পেআউট স্কেল: ${payoutScale.toFixed(2)}x`
                  : `Limits: ৳${activeCfg.minStake}–৳${activeCfg.maxStake} · Payout Scale: ${payoutScale.toFixed(2)}x`}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {allowedStakes.map((amt) => (
                <button
                  key={amt}
                  onClick={() => setStake(amt)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    stake === amt
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {amt === 0 ? t.common.freePractice : `৳${amt}`}
                </button>
              ))}
            </div>
          </div>
        )}

        {gameDisabledOrMaint ? (
          <div className="p-6 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-start gap-3 text-sm text-amber-800 dark:text-amber-300">
            <Wrench className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                {isGlobalBlocked ? t.games.globalMaintenanceNotice : t.games.maintenanceNotice}
              </div>
              {activeCfg.bannerNote && <div className="text-xs mt-1">{activeCfg.bannerNote}</div>}
            </div>
          </div>
        ) : !canPlay ? (
          <div className="p-6 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300">
            {user.status === 'blocked' ? t.common.blockedNotice : t.games.insufficientBalance}
          </div>
        ) : (
          <>
            {effectiveGame === 'cards21' && (
              <Cards21Game
                stake={effectiveStake}
                lang={lang}
                payoutScale={payoutScale}
                onFinishRound={(res) => handleRoundFinish('cards21', res)}
              />
            )}
            {effectiveGame === 'treasure_grid' && (
              <TreasureGridGame
                stake={effectiveStake}
                lang={lang}
                payoutScale={payoutScale}
                onFinishRound={(res) => handleRoundFinish('treasure_grid', res)}
              />
            )}
            {effectiveGame === 'mosaic_2048' && (
              <Mosaic2048Game
                stake={effectiveStake}
                lang={lang}
                payoutScale={payoutScale}
                onFinishRound={(res) => handleRoundFinish('mosaic_2048', res)}
              />
            )}
            {effectiveGame === 'speed_blitz' && (
              <SpeedBlitzGame
                stake={effectiveStake}
                lang={lang}
                payoutScale={payoutScale}
                onFinishRound={(res) => handleRoundFinish('speed_blitz', res)}
              />
            )}
            {effectiveGame === 'memory_flip' && (
              <MemoryFlipGame
                stake={effectiveStake}
                lang={lang}
                payoutScale={payoutScale}
                onFinishRound={(res) => handleRoundFinish('memory_flip', res)}
              />
            )}
            {effectiveGame === 'dice_duel' && (
              <DiceDuelGame
                stake={effectiveStake}
                lang={lang}
                payoutScale={payoutScale}
                onFinishRound={(res) => handleRoundFinish('dice_duel', res)}
              />
            )}
            {effectiveGame === 'color_reflex' && (
              <ColorReflexGame
                stake={effectiveStake}
                lang={lang}
                payoutScale={payoutScale}
                onFinishRound={(res) => handleRoundFinish('color_reflex', res)}
              />
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight">{t.games.title}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.games.subtitle}</p>
        </div>
        <button
          onClick={toggleSound}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
        >
          {soundOn ? (
            <Volume2 className="w-4 h-4 text-emerald-600" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-400" />
          )}
          {soundOn ? t.common.soundOn : t.common.soundOff}
        </button>
      </div>

      {(gameSettings.globalMaintenance || gameSettings.globalNotice) && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 text-sm ${
            gameSettings.globalMaintenance
              ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div className="space-y-1">
            {gameSettings.globalMaintenance && (
              <div className="font-semibold">{t.games.globalMaintenanceNotice}</div>
            )}
            {gameSettings.globalNotice && <div className="text-xs">{gameSettings.globalNotice}</div>}
          </div>
        </div>
      )}

      {orderedGames.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          {t.games.globalMaintenanceNotice}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {orderedGames.map((g) => {
            const cfg = gameSettings.games[g.id];
            const inMaint = gameSettings.globalMaintenance || cfg.maintenance;
            return (
              <div
                key={g.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                {g.img ? (
                  <div className="aspect-[16/9] bg-slate-800 overflow-hidden relative">
                    <img
                      src={g.img}
                      alt={g.name}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover ${inMaint ? 'opacity-50 grayscale' : ''}`}
                    />
                  </div>
                ) : (
                  <div className="aspect-[16/9] bg-slate-900 flex items-center justify-center p-6 border-b border-slate-800">
                    <div className="text-center space-y-2">
                      <Calculator className="w-10 h-10 text-emerald-400 mx-auto" />
                      <div className="font-mono text-2xl font-bold text-white tracking-tight">
                        18 × 7 = 126
                      </div>
                      <div className="text-xs text-slate-400 font-mono">30s Blitz · Streak 3x</div>
                    </div>
                  </div>
                )}

                <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {g.meta}
                      {cfg.featured && (lang === 'bn' ? ' · জনপ্রিয়' : ' · Featured')}
                      {cfg.practiceOnly && (lang === 'bn' ? ' · ফ্রি প্র্যাকটিস' : ' · Practice Only')}
                      {cfg.payoutMultiplierScale !== 1 && ` · ${cfg.payoutMultiplierScale.toFixed(2)}x`}
                    </div>
                    <h3 className="font-display text-lg font-semibold">{g.name}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {g.desc}
                    </p>
                    {cfg.bannerNote && (
                      <div className="text-xs text-emerald-700 dark:text-emerald-400 pt-1">
                        {cfg.bannerNote}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => setSelectedGame(g.id)}
                    disabled={inMaint}
                    className="mt-3 w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-600 dark:disabled:text-slate-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {inMaint ? (
                      <>
                        <Lock className="w-4 h-4" />
                        {lang === 'bn' ? 'মেইনটেন্যান্সে আছে' : 'Under Maintenance'}
                      </>
                    ) : (
                      t.common.playNow
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
