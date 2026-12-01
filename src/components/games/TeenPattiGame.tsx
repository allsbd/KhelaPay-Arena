import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { Eye, EyeOff, Coins, Sparkles, ShieldX, Swords, RotateCcw } from 'lucide-react';
import {
  ActionGuideBanner,
  CardTableSurface,
  CasinoPotBadge,
  compareThreeCardHands,
  createStandardDeck,
  evaluateThreeCardHand,
  PlayingCard,
  PlayingCardData,
  shuffleCardList,
  TableSeatPod
} from './PlayingCard';

interface Props {
  stake: number;
  lang: Language;
  payoutScale?: number;
  botPlayerCount?: number;
  multiplayer?: MultiplayerMatchBridge;
  onFinishRound: (res: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss' | 'draw';
  }) => Promise<void>;
}

export const TeenPattiGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botPlayerCount = 3,
  multiplayer,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const isMultiplayer = Boolean(multiplayer);
  const mySeat = multiplayer ? multiplayer.mySeatIndex : 0;
  const playerCount = isMultiplayer ? multiplayer!.room.seats.length : Math.max(2, Math.min(4, botPlayerCount));

  const [phase, setPhase] = useState<'idle' | 'playing' | 'ended'>('idle');
  const [hands, setHands] = useState<PlayingCardData[][]>([]);
  const [seenSeats, setSeenSeats] = useState<boolean[]>([]);
  const [packedSeats, setPackedSeats] = useState<boolean[]>([]);
  const [potUnits, setPotUnits] = useState<number>(0);
  const [currentBetUnit, setCurrentBetUnit] = useState<number>(1);
  const [roundsPlayed, setRoundsPlayed] = useState<number>(0);
  const [turnSeat, setTurnSeat] = useState<number>(0);
  const [winnerSeat, setWinnerSeat] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [seatActionTag, setSeatActionTag] = useState<Record<number, string>>({});

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const mpState = multiplayer?.room.gameState as
    | {
        hands?: PlayingCardData[][];
        seenSeats?: boolean[];
        packedSeats?: boolean[];
        potUnits?: number;
        currentBetUnit?: number;
        roundsPlayed?: number;
        lastEvent?: string;
      }
    | undefined;

  const activeHands = isMultiplayer ? mpState?.hands || [] : hands;
  const activeSeen = isMultiplayer ? mpState?.seenSeats || [] : seenSeats;
  const activePacked = isMultiplayer ? mpState?.packedSeats || [] : packedSeats;
  const activePotUnits = isMultiplayer ? mpState?.potUnits ?? playerCount : potUnits;
  const activeBetUnit = isMultiplayer ? mpState?.currentBetUnit ?? 1 : currentBetUnit;
  const activeRounds = isMultiplayer ? mpState?.roundsPlayed ?? 0 : roundsPlayed;
  const activeTurn = isMultiplayer ? multiplayer!.room.turnSeat : turnSeat;

  const isRevealed = Boolean(activeSeen[mySeat]) || phase === 'ended';
  const myCards = activeHands[mySeat] || [];
  const myEval = myCards.length === 3 ? evaluateThreeCardHand(myCards) : null;

  const findNextActiveSeat = useCallback(
    (from: number, packed: boolean[]) => {
      for (let step = 1; step <= playerCount; step++) {
        const idx = (from + step) % playerCount;
        if (!packed[idx]) return idx;
      }
      return from;
    },
    [playerCount]
  );

  const resolveShowdown = useCallback(
    async (currentHands: PlayingCardData[][], nextPacked: boolean[], totalPotUnits: number) => {
      const contenders = Array.from({ length: playerCount }, (_, i) => i).filter((i) => !nextPacked[i]);
      let bestSeat = contenders[0] ?? 0;
      for (let i = 1; i < contenders.length; i++) {
        const s = contenders[i];
        const cmp = compareThreeCardHands(
          evaluateThreeCardHand(currentHands[s] || []),
          evaluateThreeCardHand(currentHands[bestSeat] || [])
        );
        if (cmp > 0) bestSeat = s;
      }

      if (isMultiplayer && multiplayer) {
        await multiplayer.onCompleteRoom({
          winnerSeatIndex: bestSeat,
          finalGameState: {
            ...mpState,
            seenSeats: Array(playerCount).fill(true),
            packedSeats: nextPacked,
            potUnits: totalPotUnits,
            lastEvent: `Showdown won by ${multiplayer.room.seats[bestSeat]?.displayName || 'Player'}`
          },
          note: 'Teen Patti Showdown'
        });
        return;
      }

      setWinnerSeat(bestSeat);
      setSeenSeats(Array(playerCount).fill(true));
      setPhase('ended');

      const bestEval = evaluateThreeCardHand(currentHands[bestSeat] || []);
      const mineEval = (currentHands[0]?.length === 3 ? evaluateThreeCardHand(currentHands[0]) : null);
      if (bestSeat === 0) {
        soundFx.win();
        const baseMult = playerCount === 2 ? 1.95 : playerCount === 3 ? 2.25 : 2.5;
        const mult = Number((baseMult * payoutScale).toFixed(2));
        const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
        setStatusMsg(
          isBn
            ? `আপনি জিতেছেন (${bestEval.labelBn})! পট জয়: ৳${payout.toFixed(0)} (${mult}x)`
            : `You won with ${bestEval.labelEn}! Payout: ৳${payout.toFixed(0)} (${mult}x)`
        );
        await onFinishRound({
          payout,
          score: bestEval.tier * 100 + totalPotUnits * 15,
          outcome: 'win'
        });
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? `বট #${bestSeat} (${bestEval.labelBn}) শোডাউনে জিতেছে।`
            : `Bot #${bestSeat} won showdown (${bestEval.labelEn}).`
        );
        await onFinishRound({
          payout: 0,
          score: (mineEval?.tier || 1) * 35,
          outcome: 'loss'
        });
      }
    },
    [isBn, isMultiplayer, mpState, multiplayer, onFinishRound, payoutScale, playerCount, stake]
  );

  const startBotMatch = useCallback(() => {
    soundFx.card();
    const deck = shuffleCardList(createStandardDeck(true, 'tp'));
    const dealt: PlayingCardData[][] = [];
    for (let i = 0; i < playerCount; i++) {
      dealt.push(deck.slice(i * 3, i * 3 + 3));
    }
    setHands(dealt);
    setSeenSeats(Array(playerCount).fill(false));
    setPackedSeats(Array(playerCount).fill(false));
    setPotUnits(playerCount);
    setCurrentBetUnit(1);
    setRoundsPlayed(0);
    setWinnerSeat(null);
    setTurnSeat(0);
    setSeatActionTag({});
    setPhase('playing');
    setStatusMsg(
      isBn
        ? '৩টি কার্ড ডিল হয়েছে! Blind (অর্ধেক চাল) খেলুন অথবা কার্ডে ট্যাপ করে দেখুন।'
        : '3 cards dealt! Play Blind (half bet) or tap your cards to See.'
    );
  }, [isBn, playerCount]);

  // Auto-deal immediately on entry for bot matches
  useEffect(() => {
    if (isMultiplayer) return;
    startBotMatch();
  }, [botPlayerCount, isMultiplayer, startBotMatch]);

  // Bot turn AI with fresh state dependencies
  useEffect(() => {
    if (isMultiplayer || phase !== 'playing' || turnSeat === 0) return;
    const t = window.setTimeout(() => {
      if (!mountedRef.current) return;
      if (packedSeats[turnSeat]) {
        setTurnSeat(findNextActiveSeat(turnSeat, packedSeats));
        return;
      }

      const botHand = hands[turnSeat] || [];
      const botEval = evaluateThreeCardHand(botHand);
      const willPack = botEval.tier === 1 && botEval.tiebreakers[0] < 10 && roundsPlayed >= 1 && Math.random() < 0.52;
      const nextPacked = [...packedSeats];

      if (willPack) {
        nextPacked[turnSeat] = true;
        setPackedSeats(nextPacked);
        setSeatActionTag((prev) => ({ ...prev, [turnSeat]: isBn ? 'প্যাক' : 'Packed' }));
        const remaining = nextPacked.filter((p) => !p).length;
        if (remaining <= 1) {
          void resolveShowdown(hands, nextPacked, potUnits);
          return;
        }
        const nextTurn = findNextActiveSeat(turnSeat, nextPacked);
        setTurnSeat(nextTurn);
        setStatusMsg(
          isBn ? `বট #${turnSeat} প্যাক (Fold) করেছে।` : `Bot #${turnSeat} Packed.`
        );
        return;
      }

      soundFx.chip();
      const nextPot = Number((potUnits + currentBetUnit).toFixed(1));
      const nextSeen = [...seenSeats];
      nextSeen[turnSeat] = true;
      setPotUnits(nextPot);
      setSeenSeats(nextSeen);
      setSeatActionTag((prev) => ({ ...prev, [turnSeat]: isBn ? `চাল ${currentBetUnit}x` : `Chaal ${currentBetUnit}x` }));
      const nextTurn = findNextActiveSeat(turnSeat, nextPacked);
      setTurnSeat(nextTurn);
      if (nextTurn === 0) setRoundsPlayed((r) => r + 1);
      setStatusMsg(
        nextTurn === 0
          ? isBn
            ? `বট #${turnSeat} চাল দিয়েছে। পট এখন ${nextPot}x — আপনার চাল!`
            : `Bot #${turnSeat} played Chaal. Pot ${nextPot}x — Your turn!`
          : isBn
            ? `বট #${turnSeat} চাল দিয়েছে...`
            : `Bot #${turnSeat} played Chaal...`
      );
    }, 760);
    return () => window.clearTimeout(t);
  }, [currentBetUnit, findNextActiveSeat, hands, isBn, isMultiplayer, packedSeats, phase, potUnits, resolveShowdown, roundsPlayed, seenSeats, turnSeat]);

  const handleSeeCards = async () => {
    if (activeSeen[mySeat]) return;
    soundFx.card();
    const nextSeen = activeSeen.map((v, i) => (i === mySeat ? true : v));
    if (isMultiplayer && multiplayer) {
      await multiplayer.onSyncMove(
        {
          ...mpState,
          seenSeats: nextSeen,
          lastEvent: `${multiplayer.room.seats[mySeat]?.displayName || 'Player'} looked at cards`
        },
        activeTurn
      );
    } else {
      setSeenSeats(nextSeen);
      setStatusMsg(
        isBn
          ? 'আপনি কার্ড দেখেছেন! এখন Chaal, Double Raise বা Showdown বেছে নিন।'
          : 'Cards revealed! Choose Chaal, Raise, or Showdown.'
      );
    }
  };

  const handleBetAction = async (raise: boolean) => {
    if (activeTurn !== mySeat) return;
    soundFx.chip();
    const isPlayerSeen = Boolean(activeSeen[mySeat]);
    const unitCost = (raise ? activeBetUnit * 2 : activeBetUnit) * (isPlayerSeen ? 1 : 0.5);
    const nextBetUnit = raise ? Math.min(8, activeBetUnit * 2) : activeBetUnit;
    const nextPot = Number((activePotUnits + unitCost).toFixed(1));
    const nextTurn = findNextActiveSeat(mySeat, activePacked);
    const nextRounds = activeRounds + (nextTurn === 0 ? 1 : 0);

    if (isMultiplayer && multiplayer) {
      await multiplayer.onSyncMove(
        {
          ...mpState,
          potUnits: nextPot,
          currentBetUnit: nextBetUnit,
          roundsPlayed: nextRounds,
          lastEvent: `${isPlayerSeen ? 'Chaal' : 'Blind'} +${unitCost}x`
        },
        nextTurn
      );
    } else {
      setPotUnits(nextPot);
      setCurrentBetUnit(nextBetUnit);
      setRoundsPlayed(nextRounds);
      setTurnSeat(nextTurn);
    }
  };

  const handlePack = async () => {
    if (activeTurn !== mySeat) return;
    soundFx.lose();
    const nextPacked = activePacked.map((v, i) => (i === mySeat ? true : v));
    if (isMultiplayer && multiplayer) {
      const remaining = nextPacked.filter((p) => !p).length;
      if (remaining <= 1) {
        await resolveShowdown(activeHands, nextPacked, activePotUnits);
      } else {
        await multiplayer.onSyncMove(
          {
            ...mpState,
            packedSeats: nextPacked,
            lastEvent: `${multiplayer.room.seats[mySeat]?.displayName || 'Player'} packed`
          },
          findNextActiveSeat(mySeat, nextPacked)
        );
      }
      return;
    }

    setPackedSeats(nextPacked);
    setSeenSeats(Array(playerCount).fill(true));
    setPhase('ended');
    setStatusMsg(isBn ? 'আপনি প্যাক করেছেন। রাউন্ড সমাপ্ত।' : 'You packed. Round ended.');
    await onFinishRound({
      payout: 0,
      score: 10,
      outcome: 'loss'
    });
  };

  const handleShow = async () => {
    if (activeTurn !== mySeat) return;
    await resolveShowdown(activeHands, activePacked, activePotUnits);
  };

  const opponents = Array.from({ length: playerCount }, (_, idx) => idx).filter((idx) => idx !== mySeat);
  const topSeat = opponents.length === 1 ? opponents[0] : opponents[1] ?? opponents[0];
  const leftSeat = opponents.length >= 2 ? opponents[0] : undefined;
  const rightSeat = opponents.length >= 3 ? opponents[2] : undefined;

  const renderOpponentPod = (idx: number) => {
    const seatName = isMultiplayer
      ? multiplayer?.room.seats[idx]?.displayName || `Seat ${idx + 1}`
      : `${isBn ? 'বট' : 'Player'} #${idx}`;
    const isPacked = Boolean(activePacked[idx]);
    const isWinner = winnerSeat === idx;
    const isTurn = activeTurn === idx && (isMultiplayer || phase === 'playing');
    const evalBot = activeHands[idx]?.length === 3 ? evaluateThreeCardHand(activeHands[idx]) : null;
    const sub =
      phase === 'ended' && evalBot
        ? isBn ? evalBot.labelBn : evalBot.labelEn
        : isPacked
          ? isBn ? 'প্যাকড' : 'Packed'
          : seatActionTag[idx] || (activeSeen[idx] ? (isBn ? 'Seen' : 'Seen') : (isBn ? 'Blind' : 'Blind'));

    return (
      <TableSeatPod
        key={idx}
        name={seatName}
        subtitle={sub}
        isTurn={isTurn}
        isWinner={isWinner}
        isPacked={isPacked}
        isBot={!isMultiplayer || Boolean(multiplayer?.room.seats[idx]?.isBot)}
        turnLabel={isBn ? 'চাল' : 'TURN'}
        cardsCount={3}
        revealedCards={phase === 'ended' ? activeHands[idx] : undefined}
      />
    );
  };

  const isMyTurn = (isMultiplayer || phase === 'playing') && activeTurn === mySeat && !activePacked[mySeat];

  return (
    <CardTableSurface theme="crimson">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-white/15">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
            <Coins className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-display font-bold leading-tight">
              {isBn ? 'তিন পাত্তি লাইভ টেবিল' : 'Teen Patti Live Table'}
            </div>
            <div className="text-[11px] text-amber-200/80">
              Trail &gt; Pure Seq &gt; Seq &gt; Color &gt; Pair
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <CasinoPotBadge
            label={isBn ? 'টেবিল পট' : 'Table Pot'}
            value={`${activePotUnits}x`}
          />
          <div className="px-2.5 py-1.5 rounded-xl bg-black/35 border border-white/15 text-xs font-mono tabular-nums">
            {isBn ? 'বেট:' : 'Bet:'} <span className="text-amber-300 font-bold">{activeBetUnit}x</span>
          </div>
        </div>
      </div>

      {/* True Oval Table Arrangement: Top Seat, Left/Center Pot/Right Seats */}
      <div className="space-y-4">
        {topSeat !== undefined && (
          <div className="max-w-[220px] mx-auto">{renderOpponentPod(topSeat)}</div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-3">
            {leftSeat !== undefined && leftSeat !== topSeat ? renderOpponentPod(leftSeat) : null}
          </div>

          {/* Center Casino Pot Chip Well */}
          <div className="sm:col-span-6 py-4 px-4 rounded-3xl bg-black/30 border border-amber-300/25 flex flex-col items-center justify-center text-center gap-2">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 text-slate-950 font-mono font-extrabold text-sm flex items-center justify-center shadow-[0_6px_18px_rgba(245,158,11,0.4)] border-2 border-dashed border-amber-100 tabular-nums">
              {activePotUnits}x
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-200">
              {isBn ? 'লাইভ টেবিল পট' : 'Live Table Pot'}
            </div>
            <div className="text-xs text-white/80">
              {isMultiplayer
                ? mpState?.lastEvent || (isMyTurn ? (isBn ? 'আপনার চাল' : 'Your Turn') : (isBn ? 'অপেক্ষা করুন' : 'Waiting'))
                : statusMsg}
            </div>
          </div>

          <div className="sm:col-span-3">
            {rightSeat !== undefined ? renderOpponentPod(rightSeat) : null}
          </div>
        </div>

        {/* Player Seat at Bottom */}
        {myCards.length === 3 && (
          <div className="pt-3 border-t border-white/15 space-y-3">
            <ActionGuideBanner
              isMyTurn={isMyTurn}
              text={
                isMyTurn
                  ? !activeSeen[mySeat]
                    ? isBn
                      ? 'টিপস: না দেখে খেললে অর্ধেক খরচ (Blind), অথবা কার্ডে ট্যাপ করে দেখুন।'
                      : 'Tip: Play Blind at half cost, or tap cards to reveal.'
                    : isBn
                      ? 'আপনার চাল: Chaal দিন, Double Raise করুন অথবা Showdown-এ যান।'
                      : 'Your turn: Match Chaal, Raise 2x, or call Showdown.'
                  : phase === 'ended'
                    ? statusMsg
                    : isBn
                      ? 'প্রতিপক্ষ চাল দিচ্ছে...'
                      : 'Opponent is thinking...'
              }
              rightSlot={
                isRevealed && myEval ? (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-extrabold text-xs">
                    {isBn ? myEval.labelBn : myEval.labelEn}
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-black/40 text-amber-200 font-semibold text-xs">
                    {isBn ? 'ব্লাইন্ড (অদেখা)' : 'Blind (Hidden)'}
                  </span>
                )
              }
            />

            <div className="flex justify-center -space-x-2 py-1">
              {myCards.map((c, idx) => (
                <PlayingCard
                  key={idx}
                  card={c}
                  hidden={!isRevealed}
                  size="lg"
                  backTheme="crimson"
                  highlighted={winnerSeat === mySeat}
                  onClick={!activeSeen[mySeat] && (isMultiplayer || phase === 'playing') ? handleSeeCards : undefined}
                />
              ))}
            </div>

            {(isMultiplayer || phase === 'playing') && !activePacked[mySeat] && (
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {!activeSeen[mySeat] && (
                  <button
                    type="button"
                    onClick={handleSeeCards}
                    className="min-h-[44px] px-5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    {isBn ? 'কার্ড দেখুন (See)' : 'See Cards'}
                  </button>
                )}

                <button
                  type="button"
                  disabled={!isMyTurn}
                  onClick={() => handleBetAction(false)}
                  className="min-h-[44px] px-5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-slate-950 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow cursor-pointer"
                >
                  {activeSeen[mySeat] ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  {activeSeen[mySeat]
                    ? isBn ? `চাল (${activeBetUnit}x)` : `Chaal (${activeBetUnit}x)`
                    : isBn ? `ব্লাইন্ড (${activeBetUnit * 0.5}x)` : `Blind (${activeBetUnit * 0.5}x)`}
                </button>

                <button
                  type="button"
                  disabled={!isMyTurn || activeBetUnit >= 8}
                  onClick={() => handleBetAction(true)}
                  className="min-h-[44px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {isBn ? 'ডাবল রেইজ' : 'Raise 2x'}
                </button>

                <button
                  type="button"
                  disabled={!isMyTurn}
                  onClick={handleShow}
                  className="min-h-[44px] px-5 rounded-xl bg-white text-slate-900 hover:bg-amber-100 disabled:opacity-40 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  {isBn ? 'শো (Showdown)' : 'Showdown'}
                </button>

                <button
                  type="button"
                  disabled={!isMyTurn}
                  onClick={handlePack}
                  className="min-h-[44px] px-4 rounded-xl bg-rose-950/85 hover:bg-rose-900 border border-rose-400/45 disabled:opacity-40 text-rose-100 text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldX className="w-4 h-4" />
                  {isBn ? 'প্যাক' : 'Pack'}
                </button>
              </div>
            )}

            {!isMultiplayer && phase === 'ended' && stake === 0 && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={startBotMatch}
                  className="min-h-[44px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  {isBn ? 'নতুন ফ্রি হ্যান্ড খেলুন' : 'Play Free Hand'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </CardTableSurface>
  );
};
