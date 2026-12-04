import React, { useEffect, useMemo, useState } from 'react';
import {
  GameControlSettings,
  GameId,
  Language,
  MULTIPLAYER_GAME_CAPS,
  UserProfile
} from '../types';
import { GAME_CATALOG, GAME_CATEGORY_LABELS, parseCustomStakePresets } from '../utils/gameCatalog';
import { useT } from '../i18n/translations';
import { soundFx } from '../utils/sound';
import {
  AlertCircle,
  BookOpen,
  Bot,
  ChevronDown,
  Coins,
  DollarSign,
  Film,
  Gamepad2,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  X,
  Zap
} from 'lucide-react';
import { GameTutorialReels } from './GameTutorialReels';

interface MatchStakeModalProps {
  isOpen: boolean;
  gameId: GameId | null;
  user: UserProfile;
  gameSettings: GameControlSettings;
  lang: Language;
  onClose: () => void;
  onStartMatch: (params: {
    gameId: GameId;
    stake: number;
    isPractice: boolean;
    mode: 'bot' | 'friends';
    botCount: number;
  }) => Promise<void>;
  onNavigateToWallet: () => void;
}

const DEFAULT_STAKE_PRESETS = [1, 5, 10, 25, 50, 100];

export const MatchStakeModal: React.FC<MatchStakeModalProps> = ({
  isOpen,
  gameId,
  user,
  gameSettings,
  lang,
  onClose,
  onStartMatch,
  onNavigateToWallet
}) => {
  const t = useT(lang);
  const isBn = lang === 'bn';
  const cfg = gameId ? gameSettings.games[gameId] : undefined;
  const gameMeta = gameId ? GAME_CATALOG[gameId] : undefined;
  const caps = gameId ? MULTIPLAYER_GAME_CAPS[gameId] : undefined;

  const isPracticeOnly = Boolean(cfg?.practiceOnly);
  const [isPractice, setIsPractice] = useState<boolean>(isPracticeOnly);
  const [selectedStake, setSelectedStake] = useState<number>(25);
  const [customInput, setCustomInput] = useState<string>('');
  const [playerMode, setPlayerMode] = useState<'bot' | 'friends'>('bot');
  const [botCount, setBotCount] = useState<number>(2);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [showRules, setShowRules] = useState<boolean>(false);
  const [showReelModal, setShowReelModal] = useState<boolean>(false);

  const gameTutorial = useMemo(() => {
    if (!gameId) return null;
    const map: Record<GameId, { steps: string[]; tip: string }> = {
      cards21: t.games.cards21.tutorial,
      treasure_grid: t.games.treasureGrid.tutorial,
      mosaic_2048: t.games.mosaic2048.tutorial,
      memory_flip: t.games.memoryFlip.tutorial,
      dice_duel: t.games.diceDuel.tutorial,
      color_reflex: t.games.colorReflex.tutorial,
      speed_blitz: t.games.speedBlitz.tutorial,
      ludo_arena: t.games.ludoArena.tutorial,
      sholo_guti: t.games.sholoGuti.tutorial,
      carrom_clash: t.games.carromClash.tutorial,
      snakes_ladders: t.games.snakesLadders.tutorial,
      rummy: t.games.rummy.tutorial,
      teen_patti: t.games.teenPatti.tutorial,
      hazari: t.games.hazari.tutorial,
      twenty_nine: t.games.twentyNine.tutorial,
      call_bridge: t.games.callBridge.tutorial,
      spades_partner: t.games.spadesPartner.tutorial,
      court_piece: t.games.courtPiece.tutorial,
      mendicot: t.games.mendicot.tutorial,
      ring_toss: t.games.ringToss.tutorial,
      can_knockdown: t.games.canKnockdown.tutorial,
      balloon_dart: t.games.balloonDart.tutorial,
      wheel_fortune: t.games.wheelFortune.tutorial,
      cup_shell: t.games.cupShell.tutorial,
      coin_pusher: t.games.coinPusher.tutorial,
      duck_shoot: t.games.duckShoot.tutorial,
      hammer_bell: t.games.hammerBell.tutorial,
      marble_jar: t.games.marbleJar.tutorial,
      claw_grabber: t.games.clawGrabber.tutorial,
      hook_duck: t.games.hookDuck.tutorial,
      whack_mole: t.games.whackMole.tutorial
    };
    return map[gameId] || null;
  }, [gameId, t]);

  const minStake = Math.max(1, cfg?.minStake ?? 1);
  const maxStake = Math.max(minStake, cfg?.maxStake ?? 500);
  const payoutMultiplier = cfg?.payoutMultiplierScale ?? 1;

  // Stake chip presets
  const stakePresets = useMemo(() => {
    if (!cfg) return DEFAULT_STAKE_PRESETS;
    const list = parseCustomStakePresets(
      cfg.customStakePresets || '',
      minStake,
      maxStake,
      DEFAULT_STAKE_PRESETS
    ).filter((s) => s > 0);
    return list.length > 0 ? list : [minStake, 5, 10, 25, 50, 100].filter((s, i, a) => a.indexOf(s) === i && s >= minStake && s <= maxStake);
  }, [cfg, minStake, maxStake]);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg('');
      setSubmitting(false);
      setShowRules(false);
      if (isPracticeOnly) {
        setIsPractice(true);
        setSelectedStake(0);
      } else {
        setIsPractice(false);
        // Default to a stake user can afford, or 25
        const defaultAffordable = stakePresets.find((s) => s <= user.balance) || stakePresets[0] || minStake;
        setSelectedStake(defaultAffordable);
      }
      setCustomInput('');
      setPlayerMode('bot');
      if (caps && caps.supportsFriends) {
        setBotCount(
          gameId === 'twenty_nine' ||
            gameId === 'call_bridge' ||
            gameId === 'spades_partner' ||
            gameId === 'court_piece' ||
            gameId === 'mendicot'
            ? 4
            : caps.maxPlayers === 2
              ? 2
              : 2
        );
      } else {
        setBotCount(1);
      }
    }
  }, [isOpen, gameId, isPracticeOnly, stakePresets, user.balance, minStake, caps]);

  if (!isOpen || !gameId || !cfg || !gameMeta) {
    return null;
  }

  const effectiveStake = isPractice ? 0 : selectedStake;
  const insufficientBalance = !isPractice && effectiveStake > user.balance;

  // Approximate multiplier based on game catalog
  let baseMult = 2.0;
  if (gameId === 'ludo_arena') baseMult = 2.8;
  else if (gameId === 'sholo_guti') baseMult = 2.4;
  else if (gameId === 'carrom_clash') baseMult = 2.3;
  else if (gameId === 'cards21') baseMult = 2.0;
  else if (gameId === 'treasure_grid') baseMult = 3.5;
  else if (gameId === 'mosaic_2048') baseMult = 2.2;
  else if (gameId === 'speed_blitz') baseMult = 2.0;
  else if (gameId === 'memory_flip') baseMult = 2.0;
  else if (gameId === 'dice_duel') baseMult = 2.0;
  else if (gameId === 'color_reflex') baseMult = 2.2;
  else if (gameId === 'snakes_ladders') baseMult = 2.0;
  else if (gameId === 'rummy') baseMult = 2.2;
  else if (gameId === 'teen_patti') baseMult = 2.25;
  else if (gameId === 'hazari') baseMult = 2.2;
  else if (gameId === 'twenty_nine') baseMult = 2.1;
  else if (gameId === 'call_bridge') baseMult = 2.2;
  else if (gameId === 'spades_partner') baseMult = 2.3;
  else if (gameId === 'court_piece') baseMult = 2.2;
  else if (gameId === 'mendicot') baseMult = 2.2;
  else if (gameId === 'ring_toss') baseMult = 2.5;
  else if (gameId === 'can_knockdown') baseMult = 2.5;
  else if (gameId === 'balloon_dart') baseMult = 2.4;
  else if (gameId === 'wheel_fortune') baseMult = 3.0;
  else if (gameId === 'cup_shell') baseMult = 2.8;
  else if (gameId === 'coin_pusher') baseMult = 50.0;
  else if (gameId === 'duck_shoot') baseMult = 2.4;
  else if (gameId === 'hammer_bell') baseMult = 2.5;
  else if (gameId === 'marble_jar') baseMult = 2.4;
  else if (gameId === 'claw_grabber') baseMult = 2.5;
  else if (gameId === 'hook_duck') baseMult = 2.4;
  else if (gameId === 'whack_mole') baseMult = 2.3;

  const totalMult = Number((baseMult * payoutMultiplier).toFixed(2));
  const potentialGross = effectiveStake > 0 ? Number((effectiveStake * totalMult).toFixed(2)) : 0;
  const potentialProfit = effectiveStake > 0 ? Number((potentialGross - effectiveStake).toFixed(2)) : 0;

  const handleSelectPreset = (amount: number) => {
    soundFx.chip();
    setSelectedStake(amount);
    setCustomInput('');
    setErrorMsg('');
  };

  const handleCustomChange = (valStr: string) => {
    setCustomInput(valStr);
    setErrorMsg('');
    const num = Number(valStr);
    if (!valStr.trim()) {
      return;
    }
    if (Number.isFinite(num)) {
      setSelectedStake(Math.round(num));
    }
  };

  const handleAddCustom = (addAmt: number) => {
    soundFx.chip();
    const current = selectedStake || 0;
    const next = Math.min(maxStake, current + addAmt);
    setSelectedStake(next);
    setCustomInput(String(next));
  };

  const handleSetMax = () => {
    soundFx.chip();
    const maxAfford = Math.min(maxStake, Math.floor(user.balance));
    const next = Math.max(minStake, maxAfford);
    setSelectedStake(next);
    setCustomInput(String(next));
  };

  const handleConfirmStart = async () => {
    if (submitting) return;

    if (!isPractice) {
      if (effectiveStake < minStake) {
        setErrorMsg(
          isBn
            ? `সর্বনিম্ন বাজি ৳${minStake} হতে হবে।`
            : `Minimum stake is ৳${minStake}.`
        );
        return;
      }
      if (effectiveStake > maxStake) {
        setErrorMsg(
          isBn
            ? `সর্বোচ্চ বাজি ৳${maxStake} হতে পারে।`
            : `Maximum stake is ৳${maxStake}.`
        );
        return;
      }
      if (effectiveStake > user.balance) {
        setErrorMsg(
          isBn
            ? `আপনার ব্যালেন্স পর্যাপ্ত নয় (ঘাটতি: ৳${(effectiveStake - user.balance).toFixed(2)})।`
            : `Insufficient balance (short by ৳${(effectiveStake - user.balance).toFixed(2)}).`
        );
        return;
      }
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      await onStartMatch({
        gameId,
        stake: effectiveStake,
        isPractice,
        mode: playerMode,
        botCount
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : isBn ? 'ম্যাচ শুরু করা সম্ভব হয়নি।' : 'Failed to start match.');
    } finally {
      setSubmitting(false);
    }
  };

  const gameTitle = isBn
    ? cfg.customNameBn?.trim() || gameMeta.defaultNameBn
    : cfg.customNameEn?.trim() || gameMeta.defaultNameEn;

  const botCountOptions =
    gameId === 'sholo_guti'
      ? [2]
      : gameId === 'twenty_nine' ||
          gameId === 'call_bridge' ||
          gameId === 'spades_partner' ||
          gameId === 'court_piece' ||
          gameId === 'mendicot'
        ? [4]
        : gameId === 'cards21' || gameId === 'dice_duel'
          ? [1, 2, 3, 4]
          : [2, 3, 4];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm transition-opacity"
        onClick={() => {
          if (!submitting) {
            soundFx.click();
            onClose();
          }
        }}
      />

      {/* Modal Dialog Box */}
      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10 my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header with artwork banner */}
        <div className="relative h-28 sm:h-32 bg-slate-900 overflow-hidden flex items-end p-4 sm:p-5">
          {gameMeta.image && (
            <img
              src={cfg.customImageUrl?.trim() || gameMeta.image}
              alt={gameTitle}
              className="absolute inset-0 w-full h-full object-cover opacity-50"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />

          {/* Close button */}
          <button
            type="button"
            onClick={() => {
              soundFx.click();
              onClose();
            }}
            disabled={submitting}
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/80 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Banner text */}
          <div className="relative z-10 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-emerald-500/90 text-slate-950 font-mono">
                {isBn ? 'ম্যাচ সেটআপ' : 'Match Setup'}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white/20 text-white border border-white/25 font-mono">
                {isBn
                  ? GAME_CATEGORY_LABELS[cfg.category || gameMeta.defaultCategory]?.bn
                  : GAME_CATEGORY_LABELS[cfg.category || gameMeta.defaultCategory]?.en}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono">
                {totalMult}x {isBn ? 'সর্বোচ্চ পেআউট' : 'Max Win'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-display font-bold text-white tracking-tight drop-shadow-md">
              {gameTitle}
            </h2>
          </div>
        </div>

        {/* Body Container */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* User Available Balance Bar */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {isBn ? 'আপনার বর্তমান ব্যালেন্স' : 'Available Wallet Balance'}
                </div>
                <div className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                  ৳{user.balance.toFixed(2)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.click();
                onClose();
                onNavigateToWallet();
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBn ? 'ডিপোজিট' : 'Deposit'}</span>
            </button>
          </div>

          {/* Mode Switcher (Real Cash vs Free Practice) */}
          {!isPracticeOnly && (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setIsPractice(false);
                  if (selectedStake <= 0) setSelectedStake(stakePresets[0] || minStake);
                }}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  !isPractice
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Coins className="w-4 h-4" />
                <span>{isBn ? 'আসল বাজি (ক্যাশ ম্যাচ)' : 'Real Cash Match'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setIsPractice(true);
                }}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  isPractice
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>{isBn ? 'ফ্রি প্র্যাকটিস (৳০)' : 'Free Practice (৳0)'}</span>
              </button>
            </div>
          )}

          {/* Real Cash Stake Selection Section */}
          {!isPractice ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      {gameId === 'coin_pusher'
                        ? isBn ? 'প্রতি ড্রপ বাজি সিলেক্ট করুন (বোর্ডেও বদলানো যাবে):' : 'Select Per-Drop Bet (adjustable in game):'
                        : isBn ? 'কত টাকা দিয়ে খেলবেন সিলেক্ট করুন:' : 'Select Stake Amount:'}
                    </span>
                  </span>
                  <span className="font-mono text-slate-500 text-[11px]">
                    {isBn ? `সীমা: ৳${minStake}–৳${maxStake}` : `Limits: ৳${minStake}–৳${maxStake}`}
                  </span>
                </div>

                {/* Preset Chips */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {stakePresets.map((amt) => {
                    const isSelected = selectedStake === amt && !customInput;
                    const canAfford = user.balance >= amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => handleSelectPreset(amt)}
                        className={`relative py-2.5 px-2 rounded-xl text-xs font-mono font-bold transition-all border text-center cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-500 shadow-md ring-2 ring-emerald-500/30 scale-102'
                            : canAfford
                            ? 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-500/70 hover:bg-slate-50 dark:hover:bg-slate-750'
                            : 'bg-slate-100 dark:bg-slate-900/60 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="text-[10px] text-slate-400 dark:text-slate-400 font-normal">
                          {isBn ? 'বাজি' : 'Stake'}
                        </div>
                        <div className="text-sm mt-0.5">৳{amt}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Input & Quick Steppers */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    {isBn ? 'অথবা কাস্টম বাজি লিখুন:' : 'Or custom stake:'}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAddCustom(1)}
                      className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono hover:bg-slate-100 text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      +৳1
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddCustom(5)}
                      className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono hover:bg-slate-100 text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      +৳5
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddCustom(10)}
                      className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono hover:bg-slate-100 text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      +৳10
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddCustom(50)}
                      className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono hover:bg-slate-100 text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      +৳50
                    </button>
                    <button
                      type="button"
                      onClick={handleSetMax}
                      className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-[11px] font-mono font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 cursor-pointer"
                    >
                      {isBn ? 'সবটুকু' : 'Max'}
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-slate-400 text-base">
                    ৳
                  </span>
                  <input
                    type="number"
                    min={minStake}
                    max={maxStake}
                    step={1}
                    value={customInput || selectedStake}
                    onChange={(e) => handleCustomChange(e.target.value)}
                    placeholder={String(minStake)}
                    className="w-full pl-8 pr-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold text-base tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Real-time Potential Return & Net Profit Display */}
              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent border border-emerald-500/20 dark:border-emerald-500/30 space-y-3">
                <div className="flex items-center justify-between border-b border-emerald-500/20 pb-2.5">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {isBn ? 'সম্ভাব্য বিজয়ী হিসাব' : 'Win Return Breakdown'}
                    </span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                    {totalMult}x {isBn ? 'মাল্টিপ্লায়ার' : 'Multiplier'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {gameId === 'coin_pusher'
                        ? isBn ? 'প্রতি চাপে (ড্রপে) কাটবে' : 'Deducted Per Drop'
                        : isBn ? 'বাজি কাটা হবে' : 'Stake Deducted'}
                    </div>
                    <div className="font-mono text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                      -৳{effectiveStake}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isBn ? 'জিতলে মোট পাবেন' : 'Total Win Return'}
                    </div>
                    <div className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      +৳{potentialGross.toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-emerald-500/15 flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">
                    {isBn ? 'নিট লাভ (লাভের অংশ):' : 'Net Profit (Earnings):'}
                  </span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    +৳{potentialProfit.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            /* Free Practice Mode Notice */
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2 text-xs text-amber-900 dark:text-amber-200">
              <div className="font-semibold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>{isBn ? 'ফ্রি প্র্যাকটিস মোড সক্রিয়' : 'Free Demo Practice Mode'}</span>
              </div>
              <p className="leading-relaxed text-amber-800 dark:text-amber-300">
                {isBn
                  ? 'এই মোডে কোনো টাকা কাটা হবে না এবং কোনো আসল বাজি ধরা হবে না। খেলার নিয়ম ও কৌশল আয়ত্ত করতে বিনামূল্যে অনুশীলন করুন।'
                  : 'In practice mode, no balance is deducted and no real money is wagered. Master game tactics completely free.'}
              </p>
            </div>
          )}

          {/* Multiplayer / Bot Mode Selection (if game supports friends) */}
          {caps && caps.supportsFriends && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isBn ? 'খেলার ধরন / প্রতিপক্ষ নির্বাচন:' : 'Game Mode & Opponents:'}</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    setPlayerMode('bot');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    playerMode === 'bot'
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>{isBn ? 'বটের সাথে সোলো' : 'Solo vs AI'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    setPlayerMode('friends');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    playerMode === 'friends'
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{isBn ? 'বন্ধুদের সাথে লাইভ' : 'Friends Lobby'}</span>
                </button>
              </div>

              {playerMode === 'bot' && botCountOptions.length > 1 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-500">{isBn ? 'মোট খেলোয়াড়:' : 'Total Players:'}</span>
                  <div className="flex items-center gap-1.5">
                    {botCountOptions.map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          soundFx.click();
                          setBotCount(cnt);
                        }}
                        className={`px-2.5 py-1 rounded text-xs font-mono font-semibold cursor-pointer ${
                          botCount === cnt
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {cnt === 1 ? (isBn ? '১P সোলো' : '1P') : `${cnt}P`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Game Rules & Tutorial Accordion */}
          {gameTutorial && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setShowRules((prev) => !prev);
                }}
                className="w-full p-3 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{isBn ? 'খেলার সম্পূর্ণ নিয়ম ও কৌশল জানুন' : 'Game Rules & How to Play'}</span>
                </div>
                <div className="flex items-center gap-1 text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                  <span>{showRules ? (isBn ? 'লুকান' : 'Hide') : (isBn ? 'দেখুন' : 'View')}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      showRules ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {showRules && (
                <div className="p-4 pt-1 space-y-3 border-t border-slate-200 dark:border-slate-800 animate-in fade-in duration-150">
                  <ol className="space-y-2">
                    {gameTutorial.steps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                          0{idx + 1}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  {gameTutorial.tip && (
                    <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      <strong className="text-slate-700 dark:text-slate-300 font-semibold">
                        {isBn ? 'প্রো টিপ / কৌশল:' : 'Pro Strategy Tip:'}
                      </strong>{' '}
                      {gameTutorial.tip}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      setShowReelModal(true);
                    }}
                    className="w-full mt-2 py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Film className="w-4 h-4 text-emerald-400" />
                    <span>{isBn ? 'রিলস ভিডিও টিউটোরিয়াল দেখুন' : 'Watch Video Reel'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Transparent Gaming Policy Disclosure */}
          <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 space-y-1.5">
            <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{isBn ? 'স্বচ্ছ গেমিং ও ব্যালেন্স পলিসি:' : 'Fair Play & Wallet Policy:'}</span>
            </div>
            <ul className="space-y-1 pl-4 list-disc text-slate-600 dark:text-slate-400 leading-relaxed">
              {gameId === 'coin_pusher' && !isPractice ? (
                <>
                  <li>
                    {isBn
                      ? `গেমে ঢোকার সময় কোনো টাকা কাটা হবে না — ভেতরে প্রতিবার কয়েন ড্রপ চাপে ৳${effectiveStake} (অথবা আপনার সিলেক্ট করা অংক) কাটবে।`
                      : `No upfront deduction on entry — ৳${effectiveStake} (or your chosen drop bet) is deducted each time you tap Drop Coin.`}
                  </li>
                  <li>
                    {isBn
                      ? '৮, ১৬ অথবা ৩২ লেয়ার ও Low/Medium/High গুণের সিস্টেম বেছে একটানা কন্টিনিউ খেলতে পারবেন (এক চাপ পর পর বের হতে হবে না)।'
                      : 'Switch between 8, 16, or 32 Layers and Low/Medium/High multiplier modes while playing continuously without leaving the board.'}
                  </li>
                  <li>
                    {isBn
                      ? 'নিচের পার্সেন্ট/গুণ স্লটে কয়েন পড়া মাত্রই জয়ের টাকা সরাসরি ওয়ালেটে যোগ হবে।'
                      : 'As soon as a coin lands in a bottom multiplier slot, the payout credits directly to your wallet.'}
                  </li>
                </>
              ) : gameId === 'teen_patti' && !isPractice ? (
                <>
                  <li>
                    {isBn
                      ? `টেবিল শুরুতে বুট হিসেবে ৳${effectiveStake} (১x) কাটা হবে এবং প্রতিটি প্রতিপক্ষ সমান ৳${effectiveStake} বুট জমা দেবে।`
                      : `Table starts with a ৳${effectiveStake} (1x) Boot deducted from your balance; each opponent matches ৳${effectiveStake}.`}
                  </li>
                  <li>
                    {isBn
                      ? `না দেখে প্রতি Blind চাপে ৳${effectiveStake} (১x) এবং কার্ড দেখে (Seen) প্রতি Chaal চাপে দ্বিগুণ ৳${effectiveStake * 2} (২x) ওয়ালেট থেকে কাটা হবে।`
                      : `Each Blind press deducts ৳${effectiveStake} (1x) and each Seen Chaal deducts double (৳${effectiveStake * 2}) from your wallet into the pot.`}
                  </li>
                  <li>
                    {isBn
                      ? 'জিতলে টেবিলের পুরো জমে থাকা পটের টাকা সরাসরি আপনার ওয়ালেটে যোগ হবে; হেরে গেলে বা প্যাক করলে বাজি ফেরত পাওয়া যাবে না।'
                      : 'Winning credits the entire accumulated table pot directly to your wallet; packing or losing forfeits committed bets.'}
                  </li>
                </>
              ) : (
                <>
                  <li>
                    {isBn
                      ? `ম্যাচ শুরু করতে ক্লিক করলেই ব্যালেন্স থেকে ৳${effectiveStake} এন্ট্রি ফি কেটে নেওয়া হবে।`
                      : `Starting the match immediately deducts ৳${effectiveStake} from your balance.`}
                  </li>
                  <li>
                    {isBn
                      ? `জিতলে সম্পূর্ণ জয়ী অর্থ (৳${potentialGross.toFixed(2)}) সাথে সাথে ওয়ালেটে যোগ হবে।`
                      : `Victory instantly credits the full payout of ৳${potentialGross.toFixed(2)} to your wallet.`}
                  </li>
                  <li>
                    {isBn
                      ? 'হেরে গেলে কোনো অর্থ ফেরত দেওয়া হবে না। বাজি চূড়ান্তভাবে বাজেয়াপ্ত হবে।'
                      : 'If you lose, no money is returned. The stake is forfeited.'}
                  </li>
                </>
              )}
            </ul>
          </div>

          {/* Error Message Alert */}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Insufficient Balance Notice & Deposit Action */}
          {insufficientBalance && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {isBn
                    ? `পর্যাপ্ত ব্যালেন্স নেই (আরও ৳${(effectiveStake - user.balance).toFixed(2)} প্রয়োজন)`
                    : `Short by ৳${(effectiveStake - user.balance).toFixed(2)} for this match.`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  onClose();
                  onNavigateToWallet();
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer whitespace-nowrap"
              >
                {isBn ? 'টাকা রিচার্জ করুন' : 'Deposit Now'}
              </button>
            </div>
          )}

          {/* Action Confirmation Button */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                soundFx.click();
                onClose();
              }}
              disabled={submitting}
              className="flex-1 py-3 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>

            <button
              type="button"
              onClick={handleConfirmStart}
              disabled={submitting || insufficientBalance}
              className={`flex-2 py-3 px-5 rounded-xl text-white font-semibold text-sm transition-all flex items-center justify-center gap-2 shadow-lg cursor-pointer ${
                insufficientBalance
                  ? 'bg-slate-300 dark:bg-slate-800 text-slate-500 cursor-not-allowed shadow-none'
                  : isPractice
                  ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20'
                  : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20 active:scale-98'
              }`}
            >
              {submitting ? (
                <span>{isBn ? 'বোর্ড চালু হচ্ছে...' : 'Opening Board...'}</span>
              ) : isPractice ? (
                <>
                  <Gamepad2 className="w-4 h-4" />
                  <span>{isBn ? 'ফ্রি প্র্যাকটিস শুরু করুন' : 'Start Practice Match'}</span>
                </>
              ) : gameId === 'coin_pusher' ? (
                <>
                  <Coins className="w-4 h-4" />
                  <span>
                    {isBn
                      ? `কয়েন ড্রপ বোর্ডে ঢুকুন (৳${effectiveStake}/ড্রপ)`
                      : `Enter Coin Drop (৳${effectiveStake}/drop)`}
                  </span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>
                    {isBn
                      ? `৳${effectiveStake} কেটে নিয়ে ম্যাচ শুরু করুন`
                      : `Lock ৳${effectiveStake} & Start Match`}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {showReelModal && (
        <div className="fixed inset-0 z-65 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-sm h-[680px] rounded-3xl overflow-hidden border border-slate-700 shadow-2xl bg-slate-950 flex flex-col">
            <button
              type="button"
              onClick={() => {
                soundFx.click();
                setShowReelModal(false);
              }}
              className="absolute top-4 right-4 z-40 w-9 h-9 rounded-full bg-black/60 hover:bg-black/90 text-white border border-white/20 flex items-center justify-center cursor-pointer shadow-lg"
              aria-label="Close Reel"
            >
              <X className="w-4 h-4" />
            </button>
            <GameTutorialReels
              games={[{
                id: gameId,
                name: gameTitle,
                meta: gameMeta.defaultMetaBn || '',
                img: gameMeta.image,
                tutorial: gameTutorial || { steps: [], tip: '' }
              }]}
              initialGameId={gameId}
              lang={lang}
              onClose={() => setShowReelModal(false)}
              onPlayGame={() => {
                setShowReelModal(false);
                onClose();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
