import React, { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import {
  ActiveMatchLaunchParams,
  ALL_GAME_CATEGORIES,
  GameCategory,
  GameControlSettings,
  GameId,
  GameRoom,
  Language,
  MULTIPLAYER_GAME_CAPS,
  MultiplayerGameId,
  MultiplayerMatchBridge,
  Tournament,
  UserProfile
} from '../types';
import { useT } from '../i18n/translations';
import {
  clearStaleActiveRoom,
  completeMultiplayerRoom,
  forfeitActiveMatch,
  forfeitMultiplayerRoom,
  lockGameEntryStake,
  settleCompletedGameRound,
  settleGameRound,
  submitMultiplayerMove
} from '../services/firestoreService';
import { soundFx } from '../utils/sound';
import {
  calculateCommissionSplit,
  GAME_CATALOG,
  GAME_CATEGORY_LABELS,
  parseCustomStakePresets
} from '../utils/gameCatalog';
import { Cards21Game } from './games/Cards21Game';
import { TreasureGridGame } from './games/TreasureGridGame';
import { Mosaic2048Game } from './games/Mosaic2048Game';
import { SpeedBlitzGame } from './games/SpeedBlitzGame';
import { MemoryFlipGame } from './games/MemoryFlipGame';
import { DiceDuelGame } from './games/DiceDuelGame';
import { ColorReflexGame } from './games/ColorReflexGame';
import { LudoArenaGame } from './games/LudoArenaGame';
import { SholoGutiGame } from './games/SholoGutiGame';
import { CarromClashGame } from './games/CarromClashGame';
import { SnakesLaddersGame } from './games/SnakesLaddersGame';
import { RummyGame } from './games/RummyGame';
import { TeenPattiGame } from './games/TeenPattiGame';
import { HazariGame } from './games/HazariGame';
import { TwentyNineGame } from './games/TwentyNineGame';
import { CallBridgeGame } from './games/CallBridgeGame';
import { MultiplayerLobbyPanel } from './MultiplayerLobbyPanel';
import { GameTutorialReels, ReelGameItem } from './GameTutorialReels';
import { MatchStakeModal } from './MatchStakeModal';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Bot,
  Calculator,
  ChevronDown,
  Coins,
  Film,
  Flame,
  Info,
  Lock,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  Wrench
} from 'lucide-react';

interface GamesHubProps {
  user: UserProfile;
  lang: Language;
  gameSettings: GameControlSettings;
  initialGame?: GameId | null;
  activeTournament?: Tournament | null;
  activePreloadedMatch?: ActiveMatchLaunchParams | null;
  pendingInvites?: GameRoom[];
  onClearTournament: () => void;
  onClearPreloadedMatch?: () => void;
  onClearInitialGame?: () => void;
  onMatchActiveChange?: (active: boolean) => void;
  onNavigateToWallet?: () => void;
  onNotifyToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const BASE_STAKE_PRESETS = [0, 10, 25, 50, 100, 250, 500, 1000];

export const GamesHub: React.FC<GamesHubProps> = ({
  user,
  lang,
  gameSettings,
  initialGame = null,
  activeTournament = null,
  activePreloadedMatch = null,
  pendingInvites = [],
  onClearTournament,
  onClearPreloadedMatch,
  onClearInitialGame,
  onMatchActiveChange,
  onNavigateToWallet,
  onNotifyToast
}) => {
  const t = useT(lang);
  const [selectedGame, setSelectedGame] = useState<GameId | null>(initialGame);
  const [stake, setStake] = useState<number>(activeTournament ? 0 : 25);
  const [playMode, setPlayMode] = useState<'bot' | 'friends'>('bot');
  const [botPlayerCount, setBotPlayerCount] = useState<number>(2);
  const [trackedRoomId, setTrackedRoomId] = useState<string | null>(user.activeRoomId || null);
  const [activeRoom, setActiveRoom] = useState<GameRoom | null>(null);
  const [soundOn, setSoundOn] = useState<boolean>(() => soundFx.isEnabled());
  const [expandedTutorials, setExpandedTutorials] = useState<Partial<Record<GameId, boolean>>>({});
  const [showActiveTutorial, setShowActiveTutorial] = useState<boolean>(false);
  const [activeReelGame, setActiveReelGame] = useState<GameId | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'all' | GameCategory>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [customStakeInput, setCustomStakeInput] = useState<string>('');

  // Professional match lifecycle & stake states
  const [stakeModalGame, setStakeModalGame] = useState<GameId | null>(null);
  const [activeMatchSession, setActiveMatchSession] = useState<ActiveMatchLaunchParams | null>(null);
  const [showForfeitConfirm, setShowForfeitConfirm] = useState<boolean>(false);
  const [lastMatchResult, setLastMatchResult] = useState<{
    outcome: 'win' | 'loss' | 'draw' | 'cashed_out';
    stake: number;
    payout: number;
    netProfit: number;
    gameId: GameId;
    score: number;
  } | null>(null);

  useEffect(() => {
    if (activePreloadedMatch) {
      setActiveMatchSession(activePreloadedMatch);
      setSelectedGame(activePreloadedMatch.gameId);
      setStake(activePreloadedMatch.stake);
      setPlayMode(activePreloadedMatch.mode);
      setBotPlayerCount(activePreloadedMatch.botCount);
      setShowActiveTutorial(false);
      onClearPreloadedMatch?.();
    } else if (initialGame) {
      setSelectedGame(initialGame);
      setShowActiveTutorial(false);
      onClearInitialGame?.();
    }
  }, [activePreloadedMatch, initialGame, onClearPreloadedMatch, onClearInitialGame]);

  const handleStartMatchFromModal = async (params: {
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
        onNotifyToast(
          lang === 'bn'
            ? `৳${params.stake} বাজি ওয়ালেট থেকে কেটে লক করা হয়েছে। ম্যাচ শুরু হচ্ছে!`
            : `৳${params.stake} stake locked from wallet. Starting match!`,
          'success'
        );
      } else {
        soundFx.ding();
        onNotifyToast(
          lang === 'bn' ? 'ফ্রি প্র্যাকটিস মোড শুরু হয়েছে!' : 'Free practice match started!',
          'info'
        );
      }

      setActiveMatchSession({
        gameId: params.gameId,
        stake: params.stake,
        sessionId,
        isPractice: params.isPractice,
        mode: params.mode,
        botCount: params.botCount
      });
      setSelectedGame(params.gameId);
      setStake(params.stake);
      setPlayMode(params.mode);
      setBotPlayerCount(params.botCount);
      setStakeModalGame(null);
    } catch (err) {
      onNotifyToast(
        err instanceof Error ? err.message : lang === 'bn' ? 'ম্যাচ শুরু ব্যর্থ হয়েছে।' : 'Failed to start match.',
        'error'
      );
      throw err;
    }
  };

  const handleConfirmForfeit = async () => {
    if (!activeMatchSession) {
      setShowForfeitConfirm(false);
      setSelectedGame(null);
      return;
    }
    try {
      if (activeMatchSession.stake > 0) {
        await forfeitActiveMatch({
          uid: user.uid,
          username: user.username,
          gameId: activeMatchSession.gameId,
          sessionId: activeMatchSession.sessionId,
          stake: activeMatchSession.stake
        });
        soundFx.lose();
        onNotifyToast(
          lang === 'bn'
            ? `ম্যাচ ছেড়ে দেওয়া হয়েছে। ৳${activeMatchSession.stake} বাজি বাজেয়াপ্ত করা হয়েছে।`
            : `Match forfeited. ৳${activeMatchSession.stake} stake lost.`,
          'info'
        );
      }
    } catch (err) {
      console.error('Error forfeiting match:', err);
      onNotifyToast(err instanceof Error ? err.message : 'Forfeit error', 'error');
    } finally {
      setShowForfeitConfirm(false);
      setActiveMatchSession(null);
      setSelectedGame(null);
      if (activeTournament) onClearTournament();
    }
  };

  useEffect(() => {
    if (user.activeRoomId && user.activeRoomId !== trackedRoomId) {
      setTrackedRoomId(user.activeRoomId);
    }
  }, [user.activeRoomId, trackedRoomId]);

  useEffect(() => {
    if (!trackedRoomId) {
      setActiveRoom(null);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'gameRooms', trackedRoomId),
      (snap) => {
        if (!snap.exists()) {
          setActiveRoom(null);
          setTrackedRoomId(null);
          void clearStaleActiveRoom(user.uid);
          return;
        }
        const room = snap.data() as GameRoom;
        if (room.status === 'cancelled') {
          setActiveRoom(null);
          setTrackedRoomId(null);
          void clearStaleActiveRoom(user.uid);
          return;
        }
        setActiveRoom(room);
        if (room.status === 'waiting' || room.status === 'playing') {
          setSelectedGame((prev) => prev || room.gameId);
        }
      },
      () => {}
    );
    return () => unsub();
  }, [trackedRoomId, user.uid]);

  useEffect(() => {
    if (
      activeRoom &&
      (activeRoom.status === 'waiting' || activeRoom.status === 'playing') &&
      selectedGame === activeRoom.gameId
    ) {
      setPlayMode('friends');
    }
  }, [activeRoom, selectedGame]);

  useEffect(() => {
    if (!selectedGame) return;
    const caps = MULTIPLAYER_GAME_CAPS[selectedGame];
    if (!caps.supportsFriends) {
      setPlayMode('bot');
      setBotPlayerCount(1);
    } else if (selectedGame === 'twenty_nine' || selectedGame === 'call_bridge') {
      setBotPlayerCount(4);
    } else if (caps.maxPlayers === 2) {
      setBotPlayerCount(2);
    } else if (selectedGame === 'cards21' || selectedGame === 'dice_duel') {
      setBotPlayerCount((prev) => (prev >= 1 && prev <= 4 ? prev : 2));
    } else {
      setBotPlayerCount((prev) => (prev >= 2 && prev <= 4 ? prev : 2));
    }
  }, [selectedGame]);

  useEffect(() => {
    return soundFx.subscribe(setSoundOn);
  }, []);

  const isRunningActiveMatch = Boolean(
    (selectedGame || activeRoom?.gameId) &&
      (activeMatchSession || activeTournament || activeRoom?.status === 'playing')
  );

  useEffect(() => {
    onMatchActiveChange?.(isRunningActiveMatch);
  }, [isRunningActiveMatch, onMatchActiveChange]);

  useEffect(() => {
    return () => {
      onMatchActiveChange?.(false);
    };
  }, [onMatchActiveChange]);

  const toggleSound = () => {
    const next = soundFx.toggle();
    if (next) {
      soundFx.click();
    }
  };

  const toggleTutorial = (gameId: GameId) => {
    soundFx.click();
    setExpandedTutorials((prev) => ({
      ...prev,
      [gameId]: !prev[gameId]
    }));
  };

  const gamesList = useMemo(() => {
    const baseItems: {
      id: GameId;
      name: string;
      desc: string;
      meta: string;
      img: string;
      tutorial: { steps: string[]; tip: string };
    }[] = [
      {
        id: 'cards21',
        name: t.games.cards21.name,
        desc: t.games.cards21.desc,
        meta: lang === 'bn' ? GAME_CATALOG.cards21.defaultMetaBn : GAME_CATALOG.cards21.defaultMetaEn,
        img: GAME_CATALOG.cards21.image,
        tutorial: t.games.cards21.tutorial
      },
      {
        id: 'treasure_grid',
        name: t.games.treasureGrid.name,
        desc: t.games.treasureGrid.desc,
        meta: lang === 'bn' ? GAME_CATALOG.treasure_grid.defaultMetaBn : GAME_CATALOG.treasure_grid.defaultMetaEn,
        img: GAME_CATALOG.treasure_grid.image,
        tutorial: t.games.treasureGrid.tutorial
      },
      {
        id: 'mosaic_2048',
        name: t.games.mosaic2048.name,
        desc: t.games.mosaic2048.desc,
        meta: lang === 'bn' ? GAME_CATALOG.mosaic_2048.defaultMetaBn : GAME_CATALOG.mosaic_2048.defaultMetaEn,
        img: GAME_CATALOG.mosaic_2048.image,
        tutorial: t.games.mosaic2048.tutorial
      },
      {
        id: 'memory_flip',
        name: t.games.memoryFlip.name,
        desc: t.games.memoryFlip.desc,
        meta: lang === 'bn' ? GAME_CATALOG.memory_flip.defaultMetaBn : GAME_CATALOG.memory_flip.defaultMetaEn,
        img: GAME_CATALOG.memory_flip.image,
        tutorial: t.games.memoryFlip.tutorial
      },
      {
        id: 'dice_duel',
        name: t.games.diceDuel.name,
        desc: t.games.diceDuel.desc,
        meta: lang === 'bn' ? GAME_CATALOG.dice_duel.defaultMetaBn : GAME_CATALOG.dice_duel.defaultMetaEn,
        img: GAME_CATALOG.dice_duel.image,
        tutorial: t.games.diceDuel.tutorial
      },
      {
        id: 'color_reflex',
        name: t.games.colorReflex.name,
        desc: t.games.colorReflex.desc,
        meta: lang === 'bn' ? GAME_CATALOG.color_reflex.defaultMetaBn : GAME_CATALOG.color_reflex.defaultMetaEn,
        img: GAME_CATALOG.color_reflex.image,
        tutorial: t.games.colorReflex.tutorial
      },
      {
        id: 'speed_blitz',
        name: t.games.speedBlitz.name,
        desc: t.games.speedBlitz.desc,
        meta: lang === 'bn' ? GAME_CATALOG.speed_blitz.defaultMetaBn : GAME_CATALOG.speed_blitz.defaultMetaEn,
        img: GAME_CATALOG.speed_blitz.image,
        tutorial: t.games.speedBlitz.tutorial
      },
      {
        id: 'ludo_arena',
        name: t.games.ludoArena.name,
        desc: t.games.ludoArena.desc,
        meta: lang === 'bn' ? GAME_CATALOG.ludo_arena.defaultMetaBn : GAME_CATALOG.ludo_arena.defaultMetaEn,
        img: GAME_CATALOG.ludo_arena.image,
        tutorial: t.games.ludoArena.tutorial
      },
      {
        id: 'sholo_guti',
        name: t.games.sholoGuti.name,
        desc: t.games.sholoGuti.desc,
        meta: lang === 'bn' ? GAME_CATALOG.sholo_guti.defaultMetaBn : GAME_CATALOG.sholo_guti.defaultMetaEn,
        img: GAME_CATALOG.sholo_guti.image,
        tutorial: t.games.sholoGuti.tutorial
      },
      {
        id: 'carrom_clash',
        name: t.games.carromClash.name,
        desc: t.games.carromClash.desc,
        meta: lang === 'bn' ? GAME_CATALOG.carrom_clash.defaultMetaBn : GAME_CATALOG.carrom_clash.defaultMetaEn,
        img: GAME_CATALOG.carrom_clash.image,
        tutorial: t.games.carromClash.tutorial
      },
      {
        id: 'snakes_ladders',
        name: t.games.snakesLadders.name,
        desc: t.games.snakesLadders.desc,
        meta: lang === 'bn' ? GAME_CATALOG.snakes_ladders.defaultMetaBn : GAME_CATALOG.snakes_ladders.defaultMetaEn,
        img: GAME_CATALOG.snakes_ladders.image,
        tutorial: t.games.snakesLadders.tutorial
      },
      {
        id: 'rummy',
        name: t.games.rummy.name,
        desc: t.games.rummy.desc,
        meta: lang === 'bn' ? GAME_CATALOG.rummy.defaultMetaBn : GAME_CATALOG.rummy.defaultMetaEn,
        img: GAME_CATALOG.rummy.image,
        tutorial: t.games.rummy.tutorial
      },
      {
        id: 'teen_patti',
        name: t.games.teenPatti.name,
        desc: t.games.teenPatti.desc,
        meta: lang === 'bn' ? GAME_CATALOG.teen_patti.defaultMetaBn : GAME_CATALOG.teen_patti.defaultMetaEn,
        img: GAME_CATALOG.teen_patti.image,
        tutorial: t.games.teenPatti.tutorial
      },
      {
        id: 'hazari',
        name: t.games.hazari.name,
        desc: t.games.hazari.desc,
        meta: lang === 'bn' ? GAME_CATALOG.hazari.defaultMetaBn : GAME_CATALOG.hazari.defaultMetaEn,
        img: GAME_CATALOG.hazari.image,
        tutorial: t.games.hazari.tutorial
      },
      {
        id: 'twenty_nine',
        name: t.games.twentyNine.name,
        desc: t.games.twentyNine.desc,
        meta: lang === 'bn' ? GAME_CATALOG.twenty_nine.defaultMetaBn : GAME_CATALOG.twenty_nine.defaultMetaEn,
        img: GAME_CATALOG.twenty_nine.image,
        tutorial: t.games.twentyNine.tutorial
      },
      {
        id: 'call_bridge',
        name: t.games.callBridge.name,
        desc: t.games.callBridge.desc,
        meta: lang === 'bn' ? GAME_CATALOG.call_bridge.defaultMetaBn : GAME_CATALOG.call_bridge.defaultMetaEn,
        img: GAME_CATALOG.call_bridge.image,
        tutorial: t.games.callBridge.tutorial
      }
    ];

    return baseItems.map((item) => {
      const cfg = gameSettings.games[item.id];
      const resolvedCategory: GameCategory = cfg?.category || GAME_CATALOG[item.id].defaultCategory;
      if (!cfg) return { ...item, category: resolvedCategory };
      const customName = lang === 'bn' ? cfg.customNameBn?.trim() : cfg.customNameEn?.trim();
      const fallbackName = lang === 'bn' ? cfg.customNameEn?.trim() : cfg.customNameBn?.trim();
      const customDesc = lang === 'bn' ? cfg.customDescBn?.trim() : cfg.customDescEn?.trim();
      const fallbackDesc = lang === 'bn' ? cfg.customDescEn?.trim() : cfg.customDescBn?.trim();
      const customMeta = lang === 'bn' ? cfg.customMetaBn?.trim() : cfg.customMetaEn?.trim();
      const fallbackMeta = lang === 'bn' ? cfg.customMetaEn?.trim() : cfg.customMetaBn?.trim();
      const customImg = cfg.customImageUrl?.trim();

      return {
        ...item,
        category: resolvedCategory,
        name: customName || fallbackName || item.name,
        desc: customDesc || fallbackDesc || item.desc,
        meta: customMeta || fallbackMeta || item.meta,
        img: customImg || item.img
      };
    });
  }, [gameSettings.games, lang, t.games]);

  const orderedGames = useMemo(() => {
    const enabledGames = gamesList.filter(
      (g) =>
        gameSettings.games[g.id]?.enabled !== false &&
        (selectedCategory === 'all' || g.category === selectedCategory)
    );
    return enabledGames.sort((a, b) => {
      const aCfg = gameSettings.games[a.id];
      const bCfg = gameSettings.games[b.id];
      const aFeat = aCfg?.featured ? 1 : 0;
      const bFeat = bCfg?.featured ? 1 : 0;
      if (bFeat !== aFeat) return bFeat - aFeat;
      const aOrder = aCfg?.sortOrder ?? GAME_CATALOG[a.id].defaultSortOrder;
      const bOrder = bCfg?.sortOrder ?? GAME_CATALOG[b.id].defaultSortOrder;
      return aOrder - bOrder;
    });
  }, [gameSettings.games, gamesList, selectedCategory]);

  const effectiveGame = activeTournament ? activeTournament.gameId : selectedGame;
  const activeCfg = effectiveGame ? gameSettings.games[effectiveGame] : undefined;
  const activeGameMeta = effectiveGame ? gamesList.find((g) => g.id === effectiveGame) : undefined;

  const reelGames: ReelGameItem[] = useMemo(
    () =>
      orderedGames.map((g) => ({
        id: g.id,
        name: g.name,
        meta: g.meta,
        img: g.img,
        tutorial: g.tutorial,
        inMaint: gameSettings.globalMaintenance || gameSettings.games[g.id]?.maintenance
      })),
    [orderedGames, gameSettings]
  );

  const openReel = (gameId: GameId) => {
    soundFx.click();
    setActiveReelGame(gameId);
  };

  const allowedStakes = useMemo(() => {
    if (!activeCfg) return [0, 10, 25, 50, 100, 250];
    if (activeTournament || activeCfg.practiceOnly || gameSettings.globalMaintenance) {
      return [0];
    }
    return parseCustomStakePresets(
      activeCfg.customStakePresets || '',
      activeCfg.minStake,
      activeCfg.maxStake,
      BASE_STAKE_PRESETS
    );
  }, [activeCfg, activeTournament, gameSettings.globalMaintenance]);

  useEffect(() => {
    if (!activeCfg) return;
    if (activeTournament || activeCfg.practiceOnly || gameSettings.globalMaintenance) {
      if (stake !== 0) setStake(0);
      return;
    }
    if (activeCfg.allowCustomStakeInput && stake >= activeCfg.minStake && stake <= activeCfg.maxStake) {
      return;
    }
    if (!allowedStakes.includes(stake)) {
      const nextDefault =
        allowedStakes.find((s) => s > 0 && s <= user.balance) ?? allowedStakes[0] ?? 0;
      setStake(nextDefault);
    }
  }, [activeCfg, activeTournament, allowedStakes, gameSettings.globalMaintenance, stake, user.balance]);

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

    const currentStake = activeMatchSession ? activeMatchSession.stake : effectiveStake;
    const currentSessionId = activeMatchSession ? activeMatchSession.sessionId : `gs_${Date.now()}`;
    const isPracticeOrCup = Boolean(cfg.practiceOnly || activeTournament || (activeMatchSession && activeMatchSession.isPractice));

    const commissionRate =
      typeof cfg.adminCommissionPercent === 'number'
        ? cfg.adminCommissionPercent
        : gameSettings.globalCommissionPercent ?? 0;
    const split = calculateCommissionSplit({
      stake: currentStake,
      grossPayout: result.payout,
      outcome: result.outcome,
      commissionPercent: commissionRate,
      commissionMode: gameSettings.commissionMode || 'on_profit',
      isPracticeOrTournament: isPracticeOrCup
    });

    try {
      const settleResult = await settleCompletedGameRound({
        uid: user.uid,
        username: user.username,
        gameId,
        sessionId: currentSessionId,
        stake: currentStake,
        payout: split.netPayout,
        grossPayout: isPracticeOrCup ? 0 : Number(Math.max(0, result.payout).toFixed(2)),
        adminCommission: split.adminCommission,
        commissionRate: split.effectiveRate,
        score: result.score,
        outcome: result.outcome,
        tournamentId: activeTournament?.id
      });

      const isWon =
        result.outcome === 'win' ||
        result.outcome === 'cashed_out' ||
        (split.netPayout > currentStake && result.outcome !== 'loss' && result.outcome !== 'draw');
      const netProfit = isWon ? Math.max(0, Number((settleResult.netCredit - currentStake).toFixed(2))) : 0;

      setLastMatchResult({
        outcome: isWon ? 'win' : result.outcome,
        stake: currentStake,
        payout: isWon ? settleResult.netCredit : result.outcome === 'draw' ? currentStake : 0,
        netProfit,
        gameId,
        score: result.score
      });

      if (isWon) {
        soundFx.win();
        const feeText =
          split.adminCommission > 0
            ? lang === 'bn'
              ? ` (ফি ৳${split.adminCommission})`
              : ` (Fee ৳${split.adminCommission})`
            : '';
        onNotifyToast(
          lang === 'bn'
            ? `অভিনন্দন! আপনি ৳${settleResult.netCredit} জিতেছেন!${feeText}`
            : `Victory! You won ৳${settleResult.netCredit}!${feeText}`,
          'success'
        );
      } else if (result.outcome === 'draw') {
        soundFx.ding();
        onNotifyToast(
          lang === 'bn'
            ? `ম্যাচ ড্র হয়েছে! বাজি ৳${currentStake} ফেরত দেওয়া হয়েছে।`
            : `Match ended in a draw! ৳${currentStake} stake refunded.`,
          'info'
        );
      } else {
        soundFx.lose();
        onNotifyToast(
          lang === 'bn'
            ? `ম্যাচ সমাপ্ত — আপনি হেরে গেছেন (৳${currentStake} বাজি বাজেয়াপ্ত)।`
            : `Match ended — you lost (৳${currentStake} stake forfeited).`,
          'info'
        );
      }

      if (activeTournament) {
        onNotifyToast(
          lang === 'bn'
            ? `টুর্নামেন্ট স্কোর (${result.score}) লিডারবোর্ডে যুক্ত হয়েছে!`
            : `Tournament score (${result.score}) recorded on leaderboard!`,
          'success'
        );
      }
      setActiveMatchSession(null);
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Settlement error', 'error');
    }
  };

  const currentStakeTarget = stakeModalGame
    ? gamesList.find((g) => g.id === stakeModalGame)
    : null;
  const currentStakeCfg = stakeModalGame
    ? gameSettings.games[stakeModalGame]
    : undefined;
  const currentStakeCaps = stakeModalGame
    ? MULTIPLAYER_GAME_CAPS[stakeModalGame]
    : undefined;

  const modalsMarkup = (
    <>
      {stakeModalGame && currentStakeTarget && (
        <MatchStakeModal
          isOpen={Boolean(stakeModalGame)}
          gameId={stakeModalGame}
          user={user}
          gameSettings={gameSettings}
          lang={lang}
          onClose={() => setStakeModalGame(null)}
          onStartMatch={handleStartMatchFromModal}
          onNavigateToWallet={onNavigateToWallet || (() => {})}
        />
      )}

      {showForfeitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-2xl p-6 shadow-2xl space-y-5 text-center">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-center justify-center mx-auto text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                {lang === 'bn' ? 'ম্যাচ ত্যাগ করতে চান?' : 'Forfeit this match?'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'bn'
                  ? `সতর্কতা: আপনি ইতোমধ্যে ৳${activeMatchSession?.stake || 0} বাজি ধরেছেন যা ওয়ালেট ব্যালেন্স থেকে কেটে লক করা হয়েছে। এখন ম্যাচ ছেড়ে দিলে এই অর্থ সম্পূর্ণ বাজেয়াপ্ত হবে এবং আর ফেরত দেওয়া হবে না।`
                  : `Warning: You have committed a ৳${activeMatchSession?.stake || 0} stake which has already been deducted from your wallet. Forfeiting now will surrender your stake with no refund.`}
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowForfeitConfirm(false)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'না, খেলা চালিয়ে যান' : 'Keep Playing'}
              </button>
              <button
                type="button"
                onClick={handleConfirmForfeit}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-md shadow-rose-600/20 transition-colors cursor-pointer"
              >
                {lang === 'bn'
                  ? `ম্যাচ ত্যাগ (৳${activeMatchSession?.stake || 0} বাজেয়াপ্ত)`
                  : `Forfeit (Lose ৳${activeMatchSession?.stake || 0})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {lastMatchResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-6">
            <div className="text-center space-y-2">
              <div
                className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center shadow-lg ${
                  lastMatchResult.outcome === 'win'
                    ? 'bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-emerald-500/30'
                    : lastMatchResult.outcome === 'draw'
                      ? 'bg-gradient-to-br from-sky-400 to-sky-600 text-white shadow-sky-500/30'
                      : 'bg-gradient-to-br from-rose-500 to-slate-700 text-white shadow-rose-500/20'
                }`}
              >
                {lastMatchResult.outcome === 'win' ? (
                  <Trophy className="w-8 h-8" />
                ) : lastMatchResult.outcome === 'draw' ? (
                  <RotateCcw className="w-8 h-8" />
                ) : (
                  <ShieldAlert className="w-8 h-8" />
                )}
              </div>

              <div className="space-y-1 pt-1">
                <div className="text-xs font-mono uppercase tracking-widest text-slate-400">
                  {lang === 'bn' ? 'ম্যাচ ফলাফল' : 'Match Settled'}
                </div>
                <h3 className="font-display font-extrabold text-2xl text-slate-900 dark:text-white">
                  {lastMatchResult.outcome === 'win'
                    ? (lang === 'bn' ? 'বিজয়! অভিনন্দন!' : 'Spectacular Victory!')
                    : lastMatchResult.outcome === 'draw'
                      ? (lang === 'bn' ? 'ম্যাচ ড্র হয়েছে' : 'Match Ended in Draw')
                      : (lang === 'bn' ? 'ম্যাচ সমাপ্ত — পরাজয়' : 'Match Defeat')}
                </h3>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {lastMatchResult.outcome === 'win'
                    ? (lang === 'bn'
                        ? 'পুরো জয়কৃত অর্থ আপনার মূল ওয়ালেট ব্যালেন্সে যোগ করা হয়েছে।'
                        : 'Payout has been added directly to your main wallet balance.')
                    : lastMatchResult.outcome === 'draw'
                      ? (lang === 'bn'
                          ? 'আপনার মূল বাজি সম্পূর্ণ ফেরত দেওয়া হয়েছে।'
                          : 'Your entry stake was refunded back to your wallet.')
                      : (lang === 'bn'
                          ? 'প্রদেয় বাজি আগেই কেটে নেওয়া হয়েছিল এবং নিয়মানুযায়ী আর ফেরত দেওয়া হবে না।'
                          : 'Your entry stake was deducted upfront and is not refunded.')}
                </div>
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border text-center space-y-1 ${
                lastMatchResult.outcome === 'win'
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : lastMatchResult.outcome === 'draw'
                    ? 'bg-sky-50 dark:bg-sky-950/30 border-sky-300 dark:border-sky-800 text-sky-900 dark:text-sky-200'
                    : 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50 text-rose-900 dark:text-rose-300'
              }`}
            >
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {lastMatchResult.outcome === 'win'
                  ? (lang === 'bn' ? 'ওয়ালেটে যোগ হওয়া মোট পুরস্কার' : 'Total Prize Credited')
                  : lastMatchResult.outcome === 'draw'
                    ? (lang === 'bn' ? 'ফেরত দেওয়া বাজি' : 'Refund Credited')
                    : (lang === 'bn' ? 'ফেরত পাওয়া অর্থ' : 'Payout Returned')}
              </div>
              <div className="font-mono text-3xl font-black tracking-tight">
                {lastMatchResult.outcome === 'win'
                  ? `+৳${lastMatchResult.payout.toFixed(2)}`
                  : lastMatchResult.outcome === 'draw'
                    ? `+৳${lastMatchResult.payout.toFixed(2)}`
                    : `+৳0.00`}
              </div>
              {lastMatchResult.outcome === 'win' && lastMatchResult.netProfit > 0 && (
                <div className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 pt-0.5">
                  {lang === 'bn' ? 'নিট লাভ:' : 'Net Profit:'} +৳{lastMatchResult.netProfit.toFixed(2)}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-400 font-mono uppercase">
                  {lang === 'bn' ? 'প্রদেয় বাজি' : 'Entry Stake'}
                </div>
                <div className="font-mono font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                  ৳{lastMatchResult.stake}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-400 font-mono uppercase">
                  {lang === 'bn' ? 'স্কোর' : 'Score'}
                </div>
                <div className="font-mono font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                  {lastMatchResult.score}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-400 font-mono uppercase">
                  {lang === 'bn' ? 'বর্তমান ব্যালেন্স' : 'Wallet'}
                </div>
                <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                  ৳{user.balance.toFixed(2)}
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  const gid = lastMatchResult.gameId;
                  setLastMatchResult(null);
                  setStakeModalGame(gid);
                }}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>
                  {lang === 'bn' ? 'আবার বাজি ধরে খেলুন' : 'Play Again with Stake'}
                </span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    setLastMatchResult(null);
                    setActiveMatchSession(null);
                    setSelectedGame(null);
                    if (activeTournament) onClearTournament();
                  }}
                  className="flex-1 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer text-center"
                >
                  {lang === 'bn' ? 'গেম তালিকা' : 'Back to Games'}
                </button>
                {onNavigateToWallet && (
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      setLastMatchResult(null);
                      onNavigateToWallet();
                    }}
                    className="flex-1 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer text-center flex items-center justify-center gap-1.5"
                  >
                    <Wallet className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{lang === 'bn' ? 'ওয়ালেট দেখুন' : 'View Wallet'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );

  if (effectiveGame && activeCfg) {
    const gameDisabledOrMaint = isGlobalBlocked || !activeCfg.enabled || activeCfg.maintenance;
    const gameCaps = MULTIPLAYER_GAME_CAPS[effectiveGame];
    const supportsFriends = gameCaps.supportsFriends && !activeTournament;
    const roomMatchesGame = Boolean(activeRoom && activeRoom.gameId === effectiveGame);
    const currentActiveRoom = roomMatchesGame ? activeRoom : null;
    const stakeCoveredByRoom = Boolean(
      currentActiveRoom && currentActiveRoom.playerUids.includes(user.uid)
    );
    const canPlay =
      !gameDisabledOrMaint &&
      user.status === 'active' &&
      (stakeCoveredByRoom || effectiveStake <= user.balance);
    const payoutScale = activeCfg.payoutMultiplierScale || 1;
    const effectiveCommissionRate =
      typeof activeCfg.adminCommissionPercent === 'number'
        ? activeCfg.adminCommissionPercent
        : gameSettings.globalCommissionPercent ?? 0;
    const effectiveCommissionMode = gameSettings.commissionMode || 'on_profit';

    const mpBridge: MultiplayerMatchBridge | undefined =
      currentActiveRoom && currentActiveRoom.status === 'playing'
        ? {
            room: currentActiveRoom,
            currentUid: user.uid,
            mySeatIndex:
              currentActiveRoom.seats.find((s) => s.uid === user.uid)?.seatIndex ?? 0,
            isHost: currentActiveRoom.hostUid === user.uid,
            onSyncMove: async (nextGameState, nextTurnSeat) => {
              await submitMultiplayerMove(
                currentActiveRoom.id,
                user.uid,
                currentActiveRoom.turnSeq,
                nextGameState,
                nextTurnSeat
              );
            },
            onCompleteRoom: async (params) => {
              const settled = await completeMultiplayerRoom({
                roomId: currentActiveRoom.id,
                actorUid: user.uid,
                winnerSeatIndex: params.winnerSeatIndex,
                finalGameState: params.finalGameState,
                playerScores: params.playerScores,
                note: params.note
              });
              if (settled) {
                if (settled.winnerUid === user.uid) {
                  onNotifyToast(
                    lang === 'bn'
                      ? `দারুণ জয়! +৳${settled.winnerPayout.toFixed(2)} ওয়ালেটে যোগ হয়েছে!`
                      : `Victory! +৳${settled.winnerPayout.toFixed(2)} credited instantly!`,
                    'success'
                  );
                } else {
                  onNotifyToast(
                    lang === 'bn' ? 'ম্যাচ সম্পন্ন হয়েছে!' : 'Match completed!',
                    'info'
                  );
                }
              }
            },
            onForfeitRoom: async () => {
              await forfeitMultiplayerRoom(currentActiveRoom.id, user.uid);
              onNotifyToast(
                lang === 'bn' ? 'আপনি ম্যাচ ছেড়ে দিয়েছেন।' : 'You forfeited the match.',
                'info'
              );
            }
          }
        : undefined;

    const botCountOptions =
      effectiveGame === 'sholo_guti'
        ? [2]
        : effectiveGame === 'twenty_nine' || effectiveGame === 'call_bridge'
          ? [4]
          : effectiveGame === 'cards21' || effectiveGame === 'dice_duel'
            ? [1, 2, 3, 4]
            : [2, 3, 4];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (activeMatchSession && activeMatchSession.stake > 0) {
                  soundFx.click();
                  setShowForfeitConfirm(true);
                  return;
                }
                if (currentActiveRoom?.status === 'completed') {
                  setTrackedRoomId(null);
                  setActiveRoom(null);
                  void clearStaleActiveRoom(user.uid);
                }
                setSelectedGame(null);
                setActiveMatchSession(null);
                setShowActiveTutorial(false);
                if (activeTournament) onClearTournament();
              }}
              className={`px-3.5 py-2 rounded-lg border text-sm font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer ${
                activeMatchSession && activeMatchSession.stake > 0
                  ? 'border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 bg-rose-50/50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/40'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>
                {activeMatchSession && activeMatchSession.stake > 0
                  ? lang === 'bn' ? 'ম্যাচ ত্যাগ' : 'Quit Match'
                  : t.common.back}
              </span>
            </button>

            {activeMatchSession ? (
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 shadow-xs ${
                    activeMatchSession.stake > 0
                      ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                      : 'bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    {activeMatchSession.stake > 0
                      ? `${lang === 'bn' ? 'লকড বাজি:' : 'Locked Stake:'} ৳${activeMatchSession.stake}`
                      : (lang === 'bn' ? 'ফ্রি প্র্যাকটিস' : 'Free Demo')}
                  </span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {lang === 'bn' ? 'ব্যালেন্স:' : 'Balance:'}{' '}
                  <strong className="text-slate-900 dark:text-white">৳{user.balance.toFixed(2)}</strong>
                </div>
              </div>
            ) : (
              <div className="text-sm text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                {t.dashboard.availableBalance}:{' '}
                <strong className="text-slate-900 dark:text-white">৳{user.balance.toFixed(2)}</strong>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeGameMeta && (
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setShowActiveTutorial((prev) => !prev);
                }}
                aria-expanded={showActiveTutorial}
                aria-controls="active-game-tutorial"
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{showActiveTutorial ? t.games.tutorialHide : t.games.tutorialToggle}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                    showActiveTutorial ? 'rotate-180' : ''
                  }`}
                />
              </button>
            )}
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
        </div>

        {showActiveTutorial && activeGameMeta && (
          <div
            id="active-game-tutorial"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  {activeGameMeta.name} — {t.games.tutorialHeading}
                </span>
              </div>
              <button
                type="button"
                onClick={() => openReel(activeGameMeta.id)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                <span>{t.games.watchReel}</span>
              </button>
            </div>
            <ol className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeGameMeta.tutorial.steps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300"
                >
                  <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 shrink-0 pt-0.5">
                    0{idx + 1}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <strong className="text-slate-800 dark:text-slate-200 font-semibold">
                {t.games.tutorialTipLabel}:
              </strong>{' '}
              {activeGameMeta.tutorial.tip}
            </div>
          </div>
        )}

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

        {supportsFriends && !gameDisabledOrMaint && (!currentActiveRoom || currentActiveRoom.status === 'completed') && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setPlayMode('bot');
                }}
                className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                  playMode === 'bot'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Bot className="w-4 h-4" />
                <span>{lang === 'bn' ? 'বটের সাথে খেলুন' : 'Play vs Bots'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setPlayMode('friends');
                }}
                className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                  playMode === 'friends'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>
                  {lang === 'bn'
                    ? `বন্ধুদের সাথে খেলুন (১–${gameCaps.maxPlayers} জন)`
                    : `Play with Friends (Up to ${gameCaps.maxPlayers}P)`}
                </span>
              </button>
            </div>

            {playMode === 'bot' && botCountOptions.length > 1 && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {lang === 'bn' ? 'খেলোয়াড়:' : 'Players:'}
                </span>
                {botCountOptions.map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      setBotPlayerCount(cnt);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold cursor-pointer ${
                      botPlayerCount === cnt
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {cnt === 1
                      ? lang === 'bn' ? '১P সোলো' : '1P Solo'
                      : `${cnt}P`}
                  </button>
                ))}
              </div>
            )}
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
        ) : user.status === 'blocked' ? (
          <div className="p-6 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300">
            {t.common.blockedNotice}
          </div>
        ) : supportsFriends && (playMode === 'friends' || currentActiveRoom) && (!currentActiveRoom || currentActiveRoom.status !== 'playing') ? (
          <MultiplayerLobbyPanel
            gameId={effectiveGame as MultiplayerGameId}
            gameName={activeGameMeta?.name || effectiveGame}
            user={user}
            stake={activeMatchSession ? activeMatchSession.stake : effectiveStake}
            commissionRate={activeCfg.practiceOnly ? 0 : effectiveCommissionRate}
            commissionMode={effectiveCommissionMode}
            lang={lang}
            activeRoom={currentActiveRoom}
            pendingInvites={pendingInvites.filter((inv) => inv.gameId === effectiveGame)}
            onRoomJoined={(roomId) => {
              setTrackedRoomId(roomId);
              setPlayMode('friends');
            }}
            onRoomClosed={() => {
              setTrackedRoomId(null);
              setActiveRoom(null);
              void clearStaleActiveRoom(user.uid);
            }}
            onNotifyToast={onNotifyToast}
          />
        ) : !activeMatchSession && !activeTournament && (!currentActiveRoom || currentActiveRoom.status !== 'playing') ? (
          /* Match Launch Prompt: Must select stake before starting */
          <div className="bg-white dark:bg-slate-900 border-2 border-dashed border-emerald-500/40 rounded-2xl p-8 sm:p-12 text-center space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400">
              <Coins className="w-8 h-8" />
            </div>
            <div className="max-w-md mx-auto space-y-2">
              <h3 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                {lang === 'bn'
                  ? `${activeGameMeta?.name || 'ম্যাচ'} শুরু করার আগে বাজি নির্বাচন করুন`
                  : `Select Stake to Start ${activeGameMeta?.name || 'Match'}`}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'এই গেমে অংশ নিতে প্রথমে কত টাকা দিয়ে খেলবেন তা নির্বাচন করুন। ম্যাচ শুরুর সাথে সাথে ওয়ালেট থেকে বাজি কেটে নেওয়া হবে। জিতলে লাভসহ পুরো অর্থ পাবেন, হেরে গেলে আর দেয়া হবে না।'
                  : 'Select your entry stake before playing. The stake will be deducted from your wallet upon match launch. If you win, you receive the full prize return; if you lose, the stake is forfeited.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setStakeModalGame(effectiveGame);
                }}
                className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-lg shadow-emerald-600/20 flex items-center gap-2 cursor-pointer"
              >
                <Coins className="w-4 h-4 text-amber-300" />
                <span>{lang === 'bn' ? 'কত টাকা দিয়ে খেলবেন সিলেক্ট করুন' : 'Select Stake Amount'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setSelectedGame(null);
                }}
                className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {lang === 'bn' ? 'গেম তালিকায় ফিরুন' : 'Back to Games'}
              </button>
            </div>
          </div>
        ) : (
          <>
            {effectiveGame === 'cards21' && (
              <Cards21Game
                stake={activeMatchSession ? activeMatchSession.stake : (mpBridge ? mpBridge.room.stake : effectiveStake)}
                lang={lang}
                payoutScale={payoutScale}
                botPlayerCount={activeMatchSession ? activeMatchSession.botCount : botPlayerCount}
                multiplayer={mpBridge}
                onFinishRound={(res) => handleRoundFinish('cards21', res)}
              />
            )}
            {effectiveGame === 'treasure_grid' && (
              <TreasureGridGame
                stake={activeMatchSession ? activeMatchSession.stake : effectiveStake}
                lang={lang}
                payoutScale={payoutScale}
                onFinishRound={(res) => handleRoundFinish('treasure_grid', res)}
              />
            )}
            {effectiveGame === 'mosaic_2048' && (
              <Mosaic2048Game
                stake={activeMatchSession ? activeMatchSession.stake : effectiveStake}
                lang={lang}
                payoutScale={payoutScale}
                onFinishRound={(res) => handleRoundFinish('mosaic_2048', res)}
              />
            )}
            {effectiveGame === 'speed_blitz' && (
              <SpeedBlitzGame
                stake={activeMatchSession ? activeMatchSession.stake : effectiveStake}
                lang={lang}
                payoutScale={payoutScale}
                onFinishRound={(res) => handleRoundFinish('speed_blitz', res)}
              />
            )}
            {effectiveGame === 'memory_flip' && (
              <MemoryFlipGame
                stake={activeMatchSession ? activeMatchSession.stake : effectiveStake}
                lang={lang}
                payoutScale={payoutScale}
                onFinishRound={(res) => handleRoundFinish('memory_flip', res)}
              />
            )}
            {effectiveGame === 'dice_duel' && (
              <DiceDuelGame
                stake={activeMatchSession ? activeMatchSession.stake : (mpBridge ? mpBridge.room.stake : effectiveStake)}
                lang={lang}
                payoutScale={payoutScale}
                botPlayerCount={activeMatchSession ? activeMatchSession.botCount : botPlayerCount}
                multiplayer={mpBridge}
                onFinishRound={(res) => handleRoundFinish('dice_duel', res)}
              />
            )}
            {effectiveGame === 'color_reflex' && (
              <ColorReflexGame
                stake={activeMatchSession ? activeMatchSession.stake : effectiveStake}
                lang={lang}
                payoutScale={payoutScale}
                onFinishRound={(res) => handleRoundFinish('color_reflex', res)}
              />
            )}
            {effectiveGame === 'ludo_arena' && (
              <LudoArenaGame
                stake={activeMatchSession ? activeMatchSession.stake : (mpBridge ? mpBridge.room.stake : effectiveStake)}
                lang={lang}
                payoutScale={payoutScale}
                botPlayerCount={activeMatchSession ? activeMatchSession.botCount : botPlayerCount}
                multiplayer={mpBridge}
                onFinishRound={(res) => handleRoundFinish('ludo_arena', res)}
              />
            )}
            {effectiveGame === 'sholo_guti' && (
              <SholoGutiGame
                stake={activeMatchSession ? activeMatchSession.stake : (mpBridge ? mpBridge.room.stake : effectiveStake)}
                lang={lang}
                payoutScale={payoutScale}
                multiplayer={mpBridge}
                onFinishRound={(res) => handleRoundFinish('sholo_guti', res)}
              />
            )}
            {effectiveGame === 'carrom_clash' && (
              <CarromClashGame
                stake={activeMatchSession ? activeMatchSession.stake : (mpBridge ? mpBridge.room.stake : effectiveStake)}
                lang={lang}
                payoutScale={payoutScale}
                botPlayerCount={activeMatchSession ? activeMatchSession.botCount : botPlayerCount}
                multiplayer={mpBridge}
                onFinishRound={(res) => handleRoundFinish('carrom_clash', res)}
              />
            )}
            {effectiveGame === 'snakes_ladders' && (
              <SnakesLaddersGame
                stake={activeMatchSession ? activeMatchSession.stake : (mpBridge ? mpBridge.room.stake : effectiveStake)}
                lang={lang}
                payoutScale={payoutScale}
                botPlayerCount={activeMatchSession ? activeMatchSession.botCount : botPlayerCount}
                multiplayer={mpBridge}
                onFinishRound={(res) => handleRoundFinish('snakes_ladders', res)}
              />
            )}
            {effectiveGame === 'rummy' && (
              <RummyGame
                stake={activeMatchSession ? activeMatchSession.stake : (mpBridge ? mpBridge.room.stake : effectiveStake)}
                lang={lang}
                payoutScale={payoutScale}
                botPlayerCount={activeMatchSession ? activeMatchSession.botCount : botPlayerCount}
                multiplayer={mpBridge}
                onFinishRound={(res) => handleRoundFinish('rummy', res)}
              />
            )}
            {effectiveGame === 'teen_patti' && (
              <TeenPattiGame
                stake={activeMatchSession ? activeMatchSession.stake : (mpBridge ? mpBridge.room.stake : effectiveStake)}
                lang={lang}
                payoutScale={payoutScale}
                botPlayerCount={activeMatchSession ? activeMatchSession.botCount : botPlayerCount}
                multiplayer={mpBridge}
                onFinishRound={(res) => handleRoundFinish('teen_patti', res)}
              />
            )}
            {effectiveGame === 'hazari' && (
              <HazariGame
                stake={activeMatchSession ? activeMatchSession.stake : (mpBridge ? mpBridge.room.stake : effectiveStake)}
                lang={lang}
                payoutScale={payoutScale}
                botPlayerCount={activeMatchSession ? activeMatchSession.botCount : botPlayerCount}
                multiplayer={mpBridge}
                onFinishRound={(res) => handleRoundFinish('hazari', res)}
              />
            )}
            {effectiveGame === 'twenty_nine' && (
              <TwentyNineGame
                stake={activeMatchSession ? activeMatchSession.stake : (mpBridge ? mpBridge.room.stake : effectiveStake)}
                lang={lang}
                payoutScale={payoutScale}
                multiplayer={mpBridge}
                onFinishRound={(res) => handleRoundFinish('twenty_nine', res)}
              />
            )}
            {effectiveGame === 'call_bridge' && (
              <CallBridgeGame
                stake={activeMatchSession ? activeMatchSession.stake : (mpBridge ? mpBridge.room.stake : effectiveStake)}
                lang={lang}
                payoutScale={payoutScale}
                multiplayer={mpBridge}
                onFinishRound={(res) => handleRoundFinish('call_bridge', res)}
              />
            )}
          </>
        )}
        {activeReelGame && (
          <GameTutorialReels
            games={reelGames}
            initialGameId={activeReelGame}
            lang={lang}
            onClose={() => setActiveReelGame(null)}
            onPlayGame={(id) => {
              setActiveReelGame(null);
              setStakeModalGame(id);
              setShowActiveTutorial(false);
            }}
          />
        )}
        {modalsMarkup}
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
      </div>

      {/* Game Category Selector Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            soundFx.click();
            setSelectedCategory('all');
          }}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-emerald-600 border-emerald-500 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {lang === 'bn' ? 'সব গেম' : 'All Games'} ({gamesList.filter((g) => gameSettings.games[g.id]?.enabled !== false).length})
        </button>
        {ALL_GAME_CATEGORIES.map((cat) => {
          const count = gamesList.filter(
            (g) => gameSettings.games[g.id]?.enabled !== false && g.category === cat
          ).length;
          if (count === 0) return null;
          const lbl = GAME_CATEGORY_LABELS[cat];
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                soundFx.click();
                setSelectedCategory(cat);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-emerald-600 border-emerald-500 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {lang === 'bn' ? lbl.bn : lbl.en} ({count})
            </button>
          );
        })}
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

      {activeRoom && (activeRoom.status === 'waiting' || activeRoom.status === 'playing') && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-700/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="font-semibold text-slate-900 dark:text-white">
              {lang === 'bn'
                ? `আপনার চলমান রুম রয়েছে (${activeRoom.roomCode} · ${activeRoom.seats.length}/${activeRoom.maxPlayers})`
                : `Active Friend Room (${activeRoom.roomCode} · ${activeRoom.seats.length}/${activeRoom.maxPlayers})`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedGame(activeRoom.gameId);
              setPlayMode('friends');
            }}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            {lang === 'bn' ? 'রুমে প্রবেশ করুন' : 'Resume Match'}
          </button>
        </div>
      )}

      {orderedGames.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          {t.games.globalMaintenanceNotice}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
          {orderedGames.map((g) => {
            const cfg = gameSettings.games[g.id];
            const inMaint = gameSettings.globalMaintenance || cfg.maintenance;
            const isTutorialOpen = Boolean(expandedTutorials[g.id]);
            const tutorialId = `game-tutorial-${g.id}`;
            const caps = MULTIPLAYER_GAME_CAPS[g.id];

            return (
              <div
                key={g.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                {g.img && !failedImages[g.id] ? (
                  <div className="aspect-[16/9] bg-slate-800 overflow-hidden relative">
                    <img
                      src={g.img}
                      alt={g.name}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages((p) => ({ ...p, [g.id]: true }))}
                      className={`w-full h-full object-cover ${inMaint ? 'opacity-50 grayscale' : ''}`}
                    />
                  </div>
                ) : (
                  <div className="aspect-[16/9] bg-slate-900 flex items-center justify-center p-6 border-b border-slate-800">
                    <div className="text-center space-y-2">
                      <Calculator className="w-10 h-10 text-emerald-400 mx-auto" />
                      <div className="font-mono text-lg font-bold text-white tracking-tight">
                        {g.name}
                      </div>
                      <div className="text-xs text-slate-400 font-mono">{g.meta}</div>
                    </div>
                  </div>
                )}

                <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {g.meta}
                      {caps.supportsFriends &&
                        (lang === 'bn'
                          ? ` · ১–${caps.maxPlayers} জন (বন্ধু/বট)`
                          : ` · 1–${caps.maxPlayers}P Friend/Bot`)}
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

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <button
                      type="button"
                      onClick={() => toggleTutorial(g.id)}
                      aria-expanded={isTutorialOpen}
                      aria-controls={tutorialId}
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800/80 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 whitespace-nowrap">
                        <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{isTutorialOpen ? t.games.tutorialHide : t.games.tutorialToggle}</span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                          isTutorialOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {isTutorialOpen && (
                      <div
                        id={tutorialId}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 space-y-3"
                      >
                        <button
                          type="button"
                          onClick={() => openReel(g.id)}
                          className="w-full rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 p-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer group"
                        >
                          <div className="w-11 aspect-[9/16] rounded-md overflow-hidden bg-slate-800 border border-slate-700 relative shrink-0 flex items-center justify-center">
                            {g.img && !failedImages[g.id] ? (
                              <img
                                src={g.img}
                                alt={`${g.name} reel`}
                                referrerPolicy="no-referrer"
                                onError={() => setFailedImages((p) => ({ ...p, [g.id]: true }))}
                                className="w-full h-full object-cover opacity-75 group-hover:scale-105 transition-transform duration-200"
                              />
                            ) : (
                              <Calculator className="w-4 h-4 text-emerald-400" />
                            )}
                            <div className="absolute inset-0 bg-slate-950/45 flex items-center justify-center">
                              <Play className="w-4 h-4 text-white fill-white" />
                            </div>
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                              <Film className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              <span className="truncate">{t.games.watchReel}</span>
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                              9:16 · 0:16 · {t.games.reelSubtitle}
                            </div>
                          </div>
                        </button>

                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {t.games.tutorialHeading}
                        </div>
                        <ol className="space-y-2">
                          {g.tutorial.steps.map((step, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300"
                            >
                              <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                                0{idx + 1}.
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          <strong className="text-slate-800 dark:text-slate-200 font-semibold">
                            {t.games.tutorialTipLabel}:
                          </strong>{' '}
                          {g.tutorial.tip}
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        soundFx.click();
                        setStakeModalGame(g.id);
                        setShowActiveTutorial(false);
                      }}
                      disabled={inMaint}
                      className="w-full min-h-[42px] py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-600 dark:disabled:text-slate-400 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-sm"
                    >
                      {inMaint ? (
                        <>
                          <Lock className="w-4 h-4" />
                          {lang === 'bn' ? 'মেইনটেন্যান্সে আছে' : 'Under Maintenance'}
                        </>
                      ) : (
                        <>
                          <Coins className="w-4 h-4 text-amber-300" />
                          <span>{lang === 'bn' ? 'বাজি সিলেক্ট করে খেলুন' : 'Select Stake & Play'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeReelGame && (
        <GameTutorialReels
          games={reelGames}
          initialGameId={activeReelGame}
          lang={lang}
          onClose={() => setActiveReelGame(null)}
          onPlayGame={(id) => {
            setActiveReelGame(null);
            setStakeModalGame(id);
            setShowActiveTutorial(false);
          }}
        />
      )}
      {modalsMarkup}
    </div>
  );
};
