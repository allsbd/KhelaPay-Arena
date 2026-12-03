import React, { useCallback, useEffect, useState } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate, pickCalibratedDeal } from '../../utils/botWinRate';
import { ArrowLeftRight, Sparkles, CheckCircle2, Trophy, RotateCcw } from 'lucide-react';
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
import { GameBalanceBadge } from './GameBalanceBadge';

interface Props {
  stake: number;
  lang: Language;
  payoutScale?: number;
  botPlayerCount?: number;
  botWinRatePercent?: number;
  userBalance?: number;
  multiplayer?: MultiplayerMatchBridge;
  onFinishRound: (res: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss' | 'draw';
  }) => Promise<void>;
}

function hazariCardPoints(c: PlayingCardData): number {
  if (['A', 'K', 'Q', 'J', '10'].includes(c.rank)) return 10;
  return 5;
}

function autoArrangeBestTrios(cards: PlayingCardData[]): [PlayingCardData[], PlayingCardData[], PlayingCardData[]] {
  const indices = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  let bestSplit: [PlayingCardData[], PlayingCardData[], PlayingCardData[]] = [
    cards.slice(0, 3),
    cards.slice(3, 6),
    cards.slice(6, 9)
  ];
  let bestScore = -1;

  for (let i = 0; i < 7; i++) {
    for (let j = i + 1; j < 8; j++) {
      for (let k = j + 1; k < 9; k++) {
        const t1 = [cards[i], cards[j], cards[k]];
        const rem = indices.filter((x) => x !== i && x !== j && x !== k).map((x) => cards[x]);
        for (let a = 0; a < 4; a++) {
          for (let b = a + 1; b < 5; b++) {
            for (let c = b + 1; c < 6; c++) {
              const t2 = [rem[a], rem[b], rem[c]];
              const t3 = rem.filter((_, idx) => idx !== a && idx !== b && idx !== c);
              const e1 = evaluateThreeCardHand(t1);
              const e2 = evaluateThreeCardHand(t2);
              const e3 = evaluateThreeCardHand(t3);
              const score = e1.tier * 100 + e2.tier * 40 + e3.tier * 15 + (e1.tiebreakers[0] || 0);
              if (score > bestScore) {
                bestScore = score;
                const sortedTrios = [t1, t2, t3].sort((x, y) =>
                  compareThreeCardHands(evaluateThreeCardHand(y), evaluateThreeCardHand(x))
                );
                bestSplit = [sortedTrios[0], sortedTrios[1], sortedTrios[2]];
              }
            }
          }
        }
      }
    }
  }
  return bestSplit;
}

export const HazariGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botPlayerCount = 2,
  botWinRatePercent = 50,
  userBalance,
  multiplayer,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const isMultiplayer = Boolean(multiplayer);
  const mySeat = multiplayer ? multiplayer.mySeatIndex : 0;
  const playerCount = isMultiplayer ? multiplayer!.room.seats.length : Math.max(2, Math.min(4, botPlayerCount));

  const [phase, setPhase] = useState<'idle' | 'arranging' | 'ended'>('idle');
  const [myTrios, setMyTrios] = useState<[PlayingCardData[], PlayingCardData[], PlayingCardData[]]>([[], [], []]);
  const [rivalTrios, setRivalTrios] = useState<[PlayingCardData[], PlayingCardData[], PlayingCardData[]][]>([]);
  const [swapPick, setSwapPick] = useState<{ trioIdx: number; cardIdx: number } | null>(null);
  const [roundResults, setRoundResults] = useState<{ round: number; winnerSeat: number; pts: number }[]>([]);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [settling, setSettling] = useState<boolean>(false);
  const botWinRateRef = React.useRef(clampBotWinRate(botWinRatePercent));
  botWinRateRef.current = clampBotWinRate(botWinRatePercent);

  const mpState = multiplayer?.room.gameState as
    | {
        hands?: PlayingCardData[][];
        arrangedBySeat?: boolean[];
        triosBySeat?: PlayingCardData[][][];
        scores?: number[];
        lastEvent?: string;
      }
    | undefined;

  const startBotMatch = useCallback(() => {
    soundFx.card();
    const { myRaw, bots } = pickCalibratedDeal(botWinRateRef.current, () => {
      const deck = shuffleCardList(createStandardDeck(true, 'hz'));
      const candMyRaw = deck.slice(0, 9);
      const myArranged = autoArrangeBestTrios(candMyRaw);
      const candBots: [PlayingCardData[], PlayingCardData[], PlayingCardData[]][] = [];
      for (let p = 1; p < playerCount; p++) {
        candBots.push(autoArrangeBestTrios(deck.slice(p * 9, p * 9 + 9)));
      }
      const allTrios = [myArranged, ...candBots];
      const simTotals = Array(playerCount).fill(0);
      for (let r = 0; r < 3; r++) {
        let bestSeat = 0;
        let pts = 0;
        for (let p = 0; p < playerCount; p++) {
          pts += allTrios[p][r].reduce((acc, c) => acc + hazariCardPoints(c), 0);
          if (
            p > 0 &&
            compareThreeCardHands(
              evaluateThreeCardHand(allTrios[p][r]),
              evaluateThreeCardHand(allTrios[bestSeat][r])
            ) > 0
          ) {
            bestSeat = p;
          }
        }
        simTotals[bestSeat] += pts;
      }
      const topBot = Math.max(...simTotals.slice(1));
      return { deal: { myRaw: candMyRaw, bots: candBots }, userEdgeScore: simTotals[0] - topBot };
    });
    setMyTrios([myRaw.slice(0, 3), myRaw.slice(3, 6), myRaw.slice(6, 9)]);
    setRivalTrios(bots);
    setSwapPick(null);
    setRoundResults([]);
    setPhase('arranging');
    setStatusMsg(
      isBn
        ? '৯টি তাস ডিল হয়েছে! "অটো সেরা সাজান" চাপুন বা ২টি কার্ডে ট্যাপ করে অদলবদল করুন।'
        : '9 cards dealt! Tap Auto Best Sort or tap any 2 cards to swap.'
    );
  }, [isBn, playerCount]);

  useEffect(() => {
    if (isMultiplayer) return;
    startBotMatch();
  }, [botPlayerCount, isMultiplayer, startBotMatch]);

  useEffect(() => {
    if (!isMultiplayer || !mpState?.hands) return;
    const raw = mpState.hands[mySeat];
    if (raw && raw.length === 9 && myTrios[0].length === 0) {
      setMyTrios([raw.slice(0, 3), raw.slice(3, 6), raw.slice(6, 9)]);
    }
  }, [isMultiplayer, mpState?.hands, mySeat, myTrios]);

  const handleCardTap = (trioIdx: number, cardIdx: number) => {
    if (!isMultiplayer && phase !== 'arranging') return;
    soundFx.click();
    if (!swapPick) {
      setSwapPick({ trioIdx, cardIdx });
      return;
    }
    if (swapPick.trioIdx === trioIdx && swapPick.cardIdx === cardIdx) {
      setSwapPick(null);
      return;
    }
    const next: [PlayingCardData[], PlayingCardData[], PlayingCardData[]] = [
      [...myTrios[0]],
      [...myTrios[1]],
      [...myTrios[2]]
    ];
    const temp = next[swapPick.trioIdx][swapPick.cardIdx];
    next[swapPick.trioIdx][swapPick.cardIdx] = next[trioIdx][cardIdx];
    next[trioIdx][cardIdx] = temp;
    setMyTrios(next);
    setSwapPick(null);
  };

  const handleAutoArrange = () => {
    soundFx.ding();
    const flat = [...myTrios[0], ...myTrios[1], ...myTrios[2]];
    if (flat.length === 9) {
      setMyTrios(autoArrangeBestTrios(flat));
      setSwapPick(null);
    }
  };

  const handleSubmitSets = async () => {
    if (settling) return;
    setSettling(true);
    try {
      if (isMultiplayer && multiplayer && mpState) {
      soundFx.click();
      const nextArranged: boolean[] = [...(mpState.arrangedBySeat || Array(playerCount).fill(false))];
      const nextTriosBySeat: PlayingCardData[][][] = [
        ...(mpState.triosBySeat || Array.from({ length: playerCount }, () => [] as PlayingCardData[][]))
      ];
      nextArranged[mySeat] = true;
      nextTriosBySeat[mySeat] = myTrios;

      multiplayer.room.seats.forEach((s, idx) => {
        if (s.isBot && !nextArranged[idx] && mpState.hands?.[idx]) {
          nextArranged[idx] = true;
          nextTriosBySeat[idx] = autoArrangeBestTrios(mpState.hands[idx]);
        }
      });

      const allReady = nextArranged.slice(0, playerCount).every(Boolean);
      if (allReady) {
        const totals = Array(playerCount).fill(0);
        for (let r = 0; r < 3; r++) {
          let bestS = 0;
          let roundPts = 0;
          for (let s = 0; s < playerCount; s++) {
            roundPts += nextTriosBySeat[s][r].reduce(
              (acc: number, c: PlayingCardData) => acc + hazariCardPoints(c),
              0
            );
            if (
              s > 0 &&
              compareThreeCardHands(
                evaluateThreeCardHand(nextTriosBySeat[s][r]),
                evaluateThreeCardHand(nextTriosBySeat[bestS][r])
              ) > 0
            ) {
              bestS = s;
            }
          }
          totals[bestS] += roundPts;
        }
        let winnerSeat = 0;
        for (let s = 1; s < playerCount; s++) {
          if (totals[s] > totals[winnerSeat]) winnerSeat = s;
        }
        await multiplayer.onCompleteRoom({
          winnerSeatIndex: winnerSeat,
          finalGameState: {
            ...mpState,
            arrangedBySeat: nextArranged,
            triosBySeat: nextTriosBySeat,
            scores: totals,
            lastEvent: 'Hazari 3-Round Showdown completed!'
          },
          note: 'Hazari 9-card showdown'
        });
      } else {
        await multiplayer.onSyncMove(
          {
            ...mpState,
            arrangedBySeat: nextArranged,
            triosBySeat: nextTriosBySeat,
            lastEvent: `${multiplayer.room.seats[mySeat]?.displayName || 'Player'} locked 3 sets`
          },
          (mySeat + 1) % playerCount
        );
      }
      return;
    }

    const allPlayersTrios = [myTrios, ...rivalTrios];
    const totals = Array(playerCount).fill(0);
    const rounds: { round: number; winnerSeat: number; pts: number }[] = [];

    for (let r = 0; r < 3; r++) {
      let bestSeat = 0;
      let pts = 0;
      for (let p = 0; p < playerCount; p++) {
        pts += allPlayersTrios[p][r].reduce((acc, c) => acc + hazariCardPoints(c), 0);
        if (
          p > 0 &&
          compareThreeCardHands(
            evaluateThreeCardHand(allPlayersTrios[p][r]),
            evaluateThreeCardHand(allPlayersTrios[bestSeat][r])
          ) > 0
        ) {
          bestSeat = p;
        }
      }
      totals[bestSeat] += pts;
      rounds.push({ round: r + 1, winnerSeat: bestSeat, pts });
    }

    setRoundResults(rounds);
    setPhase('ended');

    const myScore = totals[0];
    const topBotScore = Math.max(...totals.slice(1));
    if (myScore > topBotScore) {
      soundFx.win();
      const baseMult = playerCount === 2 ? 1.95 : playerCount === 3 ? 2.2 : 2.4;
      const mult = Number((baseMult * payoutScale).toFixed(2));
      const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
      setStatusMsg(
        isBn
          ? `আপনি হাজারী শোডাউনে জিতেছেন (${myScore} বনাম ${topBotScore} পয়েন্ট)! জয়: ৳${payout.toFixed(0)}`
          : `You won Hazari Showdown (${myScore} vs ${topBotScore} pts)! Won ৳${payout.toFixed(0)}`
      );
      await onFinishRound({
        payout,
        score: myScore,
        outcome: 'win'
      });
    } else if (myScore === topBotScore) {
      soundFx.ding();
      setStatusMsg(
        isBn ? `ড্র (${myScore} পয়েন্ট সমান)! স্টেক ফেরত।` : `Draw (${myScore} pts tied)! Stake returned.`
      );
      await onFinishRound({ payout: stake, score: myScore, outcome: 'draw' });
    } else {
      soundFx.lose();
      setStatusMsg(
        isBn
          ? `প্রতিপক্ষ ${topBotScore} পয়েন্ট নিয়ে জিতেছে (আপনি ${myScore})।`
          : `Rival won with ${topBotScore} pts (you scored ${myScore}).`
      );
      await onFinishRound({ payout: 0, score: myScore, outcome: 'loss' });
    }
    } finally {
      setSettling(false);
    }
  };

  const trioNames = [
    isBn ? '১ম সেট (সবচেয়ে শক্তিশালী)' : 'Set 1 (Top Strongest)',
    isBn ? '২য় সেট (মাঝারি)' : 'Set 2 (Middle)',
    isBn ? '৩য় সেট (শেষ রাউন্ড)' : 'Set 3 (Base)'
  ];

  const baseMult = playerCount === 2 ? 1.95 : playerCount === 3 ? 2.2 : 2.4;
  const winMult = Number((baseMult * payoutScale).toFixed(2));
  const opponents = Array.from({ length: playerCount }, (_, idx) => idx).filter((idx) => idx !== mySeat);

  return (
    <CardTableSurface theme="royal_blue">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-white/15">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
            <Trophy className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-display font-bold leading-tight">
              {isBn ? 'হাজারী ৯-কার্ড শোডাউন টেবিল' : 'Hazari 9-Card Showdown Table'}
            </div>
            <div className="text-[11px] text-sky-200/80">
              {isBn ? 'A/K/Q/J/10 = ১০ পয়েন্ট · ৯–২ = ৫ পয়েন্ট' : 'A/K/Q/J/10 = 10 pts · 9–2 = 5 pts'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CasinoPotBadge
            label={isBn ? `সম্ভাব্য জয় (${winMult}x)` : `Win (${winMult}x)`}
            value={`৳${(stake * winMult).toFixed(0)}`}
          />
          <GameBalanceBadge balance={userBalance} lang={lang} />
        </div>
      </div>

      {/* Opponent Seats Around Top */}
      <div className={`grid gap-2.5 mb-4 ${opponents.length === 1 ? 'grid-cols-1 max-w-xs mx-auto' : opponents.length === 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'}`}>
        {opponents.map((idx) => {
          const seatName = isMultiplayer
            ? multiplayer?.room.seats[idx]?.displayName || `Seat ${idx + 1}`
            : `${isBn ? 'বট' : 'Rival'} #${idx}`;
          const isReady = isMultiplayer ? Boolean(mpState?.arrangedBySeat?.[idx]) : phase === 'ended';
          return (
            <TableSeatPod
              key={idx}
              name={seatName}
              subtitle={isReady ? (isBn ? 'সেট প্রস্তুত' : 'Sets Locked') : (isBn ? 'সাজাচ্ছে' : 'Arranging')}
              isBot={!isMultiplayer || Boolean(multiplayer?.room.seats[idx]?.isBot)}
              cardsCount={9}
            />
          );
        })}
      </div>

      {/* Clear Instruction Guide */}
      <div className="mb-3">
        <ActionGuideBanner
          isMyTurn={isMultiplayer || phase === 'arranging'}
          text={
            swapPick
              ? isBn
                ? 'অদলবদল করতে এখন অন্য যেকোনো ১টি কার্ডে ট্যাপ করুন'
                : 'Now tap any other card to swap positions'
              : statusMsg || (isBn ? '৩টি সেট সাজিয়ে Showdown বাটনে চাপুন' : 'Arrange 3 trios and tap Showdown')
          }
          rightSlot={
            (isMultiplayer || phase === 'arranging') && (
              <button
                type="button"
                onClick={handleAutoArrange}
                className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {isBn ? 'অটো সেরা সাজান' : 'Auto Best Sort'}
              </button>
            )
          }
        />
      </div>

      {/* Player's 3 Trios Board */}
      <div className="space-y-3">
        {myTrios.map((trio, tIdx) => {
          const evalRes = trio.length === 3 ? evaluateThreeCardHand(trio) : null;
          const pts = trio.reduce((acc, c) => acc + hazariCardPoints(c), 0);
          const rOutcome = roundResults.find((r) => r.round === tIdx + 1);
          const rivalHand = !isMultiplayer && phase === 'ended' ? rivalTrios[0]?.[tIdx] : undefined;

          return (
            <div
              key={tIdx}
              className={`p-3 sm:p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 transition-colors ${
                rOutcome
                  ? rOutcome.winnerSeat === 0
                    ? 'bg-emerald-950/55 border-emerald-400/60'
                    : 'bg-rose-950/45 border-rose-400/40'
                  : 'bg-black/30 border-white/15'
              }`}
            >
              <div>
                <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                  <span>{trioNames[tIdx]}</span>
                  <span className="px-1.5 py-0.5 rounded bg-black/45 font-mono text-[10px] text-white tabular-nums">
                    {pts} pts
                  </span>
                </div>
                {evalRes && (
                  <div className="text-xs font-semibold text-sky-200 mt-0.5">
                    {isBn ? evalRes.labelBn : evalRes.labelEn}
                  </div>
                )}
                {rOutcome && (
                  <div
                    className={`text-[11px] font-extrabold mt-1 ${
                      rOutcome.winnerSeat === 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {rOutcome.winnerSeat === 0
                      ? isBn ? `✓ রাউন্ড জয় (+${rOutcome.pts} পয়েন্ট)` : `✓ Round Won (+${rOutcome.pts} pts)`
                      : isBn ? `✕ বট #${rOutcome.winnerSeat} জিতেছে (${rOutcome.pts} পয়েন্ট)` : `✕ Bot #${rOutcome.winnerSeat} won (${rOutcome.pts} pts)`}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  {trio.map((c, cIdx) => (
                    <PlayingCard
                      key={`${tIdx}_${cIdx}_${c.rank}_${c.suit}`}
                      card={c}
                      size="sm"
                      selected={swapPick?.trioIdx === tIdx && swapPick?.cardIdx === cIdx}
                      onClick={() => handleCardTap(tIdx, cIdx)}
                    />
                  ))}
                </div>

                {rivalHand && rivalHand.length === 3 && (
                  <div className="pl-3 border-l border-white/15 flex items-center -space-x-2">
                    {rivalHand.map((rc, rIdx) => (
                      <PlayingCard key={rIdx} card={rc} size="xs" />
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {(isMultiplayer || phase === 'arranging') && (
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {swapPick && (
              <div className="text-xs text-amber-200 flex items-center gap-1">
                <ArrowLeftRight className="w-3.5 h-3.5" />
                {isBn ? 'অদলবদল করতে আরেকটি কার্ড চাপুন' : 'Tap another card to swap'}
              </div>
            )}
            <button
              type="button"
              disabled={settling}
              onClick={handleSubmitSets}
              className="min-h-[44px] px-7 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-extrabold text-sm shadow-lg flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isBn ? 'সেট লক ও শোডাউন করুন' : 'Lock Sets & Showdown'}
            </button>
          </div>
        )}

        {!isMultiplayer && phase === 'ended' && stake === 0 && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              disabled={settling}
              onClick={startBotMatch}
              className="min-h-[44px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {isBn ? 'আবার ফ্রি ডিল করুন' : 'Deal Free Round'}
            </button>
          </div>
        )}
      </div>
    </CardTableSurface>
  );
};
