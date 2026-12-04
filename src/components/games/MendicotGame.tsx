import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Language, MultiplayerMatchBridge } from '../../types';
import { soundFx } from '../../utils/sound';
import { clampBotWinRate, pickCalibratedDeal } from '../../utils/botWinRate';
import { Eye, Lock, RotateCcw, Shield, Trophy } from 'lucide-react';
import {
  ActionGuideBanner,
  CardTableSurface,
  CasinoPotBadge,
  createStandardDeck,
  PlayingCard,
  PlayingCardData,
  rankOrderHighAce,
  shuffleCardList,
  SuitSymbol,
  TableSeatPod
} from './PlayingCard';
import { GameBalanceBadge } from './GameBalanceBadge';

interface Props {
  stake: number;
  lang: Language;
  payoutScale?: number;
  botWinRatePercent?: number;
  userBalance?: number;
  multiplayer?: MultiplayerMatchBridge;
  onFinishRound: (res: {
    payout: number;
    score: number;
    outcome: 'win' | 'loss' | 'draw';
  }) => Promise<void>;
}

const SUIT_ORDER: Record<SuitSymbol, number> = { '♠': 0, '♥': 1, '♣': 2, '♦': 3 };
const ALL_SUITS: SuitSymbol[] = ['♠', '♥', '♦', '♣'];

function sortHand(hand: PlayingCardData[]): PlayingCardData[] {
  return [...hand].sort(
    (a, b) => SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit] || rankOrderHighAce(b.rank) - rankOrderHighAce(a.rank)
  );
}

function getMendicotWinner(
  trick: { seatIndex: number; card: PlayingCardData }[],
  trumpSuit: SuitSymbol | null
): number {
  const leadSuit = trick[0].card.suit;
  let best = trick[0];
  for (let i = 1; i < trick.length; i++) {
    const cur = trick[i];
    const curTrump = Boolean(trumpSuit && cur.card.suit === trumpSuit);
    const bestTrump = Boolean(trumpSuit && best.card.suit === trumpSuit);
    if (curTrump && !bestTrump) {
      best = cur;
    } else if (curTrump && bestTrump) {
      if (rankOrderHighAce(cur.card.rank) > rankOrderHighAce(best.card.rank)) best = cur;
    } else if (!bestTrump && cur.card.suit === leadSuit && best.card.suit === leadSuit) {
      if (rankOrderHighAce(cur.card.rank) > rankOrderHighAce(best.card.rank)) best = cur;
    }
  }
  return best.seatIndex;
}

function getLegalMendicotCards(
  hand: PlayingCardData[],
  trick: { seatIndex: number; card: PlayingCardData }[]
): PlayingCardData[] {
  if (trick.length === 0) return hand;
  const leadSuit = trick[0].card.suit;
  const sameSuit = hand.filter((c) => c.suit === leadSuit);
  return sameSuit.length > 0 ? sameSuit : hand;
}

export const MendicotGame: React.FC<Props> = ({
  stake,
  lang,
  payoutScale = 1,
  botWinRatePercent = 50,
  userBalance,
  multiplayer,
  onFinishRound
}) => {
  const isBn = lang === 'bn';
  const isMultiplayer = Boolean(multiplayer);
  const mySeat = multiplayer?.mySeatIndex ?? 0;
  const partnerSeat = (mySeat + 2) % 4;
  const eastSeat = (mySeat + 1) % 4;
  const westSeat = (mySeat + 3) % 4;
  const myTeamIdx = mySeat % 2 === 0 ? 0 : 1;

  const [hands, setHands] = useState<PlayingCardData[][]>([[], [], [], []]);
  const [trumpSuit, setTrumpSuit] = useState<SuitSymbol | null>(null);
  const [teamTens, setTeamTens] = useState<[SuitSymbol[], SuitSymbol[]]>([[], []]);
  const [teamTricks, setTeamTricks] = useState<[number, number]>([0, 0]);
  const [currentTrick, setCurrentTrick] = useState<{ seatIndex: number; card: PlayingCardData }[]>([]);
  const [trickNumber, setTrickNumber] = useState(1);
  const [turnSeat, setTurnSeat] = useState(0);
  const [phase, setPhase] = useState<'playing' | 'ended'>('playing');
  const [statusMsg, setStatusMsg] = useState('');
  const [settling, setSettling] = useState(false);

  const mountedRef = useRef(true);
  const botWinRateRef = useRef(clampBotWinRate(botWinRatePercent));
  useEffect(() => {
    botWinRateRef.current = clampBotWinRate(botWinRatePercent);
  }, [botWinRatePercent]);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const mpState = multiplayer?.room.gameState as
    | {
        phase?: 'playing' | 'ended';
        hands?: PlayingCardData[][];
        trumpSuit?: SuitSymbol | null;
        teamTens?: [SuitSymbol[], SuitSymbol[]];
        teamTricks?: [number, number];
        currentTrick?: { seatIndex: number; card: PlayingCardData }[];
        trickNumber?: number;
        lastTrick?: { seatIndex: number; card: PlayingCardData }[];
        lastEvent?: string;
      }
    | undefined;
  const activeHands: PlayingCardData[][] = isMultiplayer ? mpState?.hands || [[], [], [], []] : hands;
  const activeTrump: SuitSymbol | null = isMultiplayer ? mpState?.trumpSuit ?? null : trumpSuit;
  const activeTeamTens: [SuitSymbol[], SuitSymbol[]] = isMultiplayer ? mpState?.teamTens || [[], []] : teamTens;
  const activeTeamTricks: [number, number] = isMultiplayer ? mpState?.teamTricks || [0, 0] : teamTricks;
  const activeTrick: { seatIndex: number; card: PlayingCardData }[] = isMultiplayer ? mpState?.currentTrick || [] : currentTrick;
  const activeTrickNo: number = isMultiplayer ? mpState?.trickNumber ?? 1 : trickNumber;
  const activeTurn: number = isMultiplayer ? multiplayer!.room.turnSeat : turnSeat;
  const activePhase: 'playing' | 'ended' = isMultiplayer
    ? multiplayer?.room.status === 'completed'
      ? 'ended'
      : mpState?.phase || 'playing'
    : phase;

  const seatLabels = useMemo(() => {
    if (isMultiplayer && multiplayer) {
      return [0, 1, 2, 3].map((i) => multiplayer.room.seats[i]?.username || `Seat ${i + 1}`);
    }
    return isBn
      ? ['আপনি (সাউথ)', 'রাইভাল ইস্ট', 'পার্টনার (নর্থ)', 'রাইভাল ওয়েস্ট']
      : ['You (South)', 'Rival East', 'Partner (North)', 'Rival West'];
  }, [isBn, isMultiplayer, multiplayer]);

  const finishMatch = useCallback(
    (finalTens: [SuitSymbol[], SuitSymbol[]], finalTricks: [number, number]) => {
      setPhase('ended');
      const usTens = finalTens[myTeamIdx].length;
      const oppTens = finalTens[myTeamIdx === 0 ? 1 : 0].length;
      const usTricks = finalTricks[myTeamIdx];
      const oppTricks = finalTricks[myTeamIdx === 0 ? 1 : 0];
      const teamAWon = usTens > oppTens || (usTens === oppTens && usTricks > oppTricks);
      const isFullMendicot = usTens === 4;

      if (teamAWon) {
        soundFx.win();
        const mult = Number(((isFullMendicot ? 2.7 : 2.2) * payoutScale).toFixed(2));
        const payout = stake > 0 ? Number((stake * mult).toFixed(2)) : 0;
        setStatusMsg(
          isBn
            ? `${isFullMendicot ? 'মেন্দিকোট (৪/৪ দেহলা)! ' : 'দেহলা পাকড় জয়! '}${usTens}টি ১০ ও ${usTricks} হাত · জয় ৳${payout.toFixed(0)} (${mult}x)`
            : `${isFullMendicot ? 'MENDICOT (4/4 Tens)! ' : 'Partnership Win! '}${usTens} Tens & ${usTricks} tricks · Won ৳${payout.toFixed(0)} (${mult}x)`
        );
        setSettling(true);
        void onFinishRound({
          payout,
          score: usTens * 50 + usTricks * 10,
          outcome: 'win'
        }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      } else {
        soundFx.lose();
        setStatusMsg(
          isBn
            ? `প্রতিপক্ষ জিতেছে (${oppTens}টি ১০, ${oppTricks} হাত বনাম আপনার ${usTens}টি ১০)।`
            : `Opponents won (${oppTens} Tens, ${oppTricks} tricks vs your ${usTens} Tens).`
        );
        setSettling(true);
        void onFinishRound({
          payout: 0,
          score: usTens * 40 + usTricks * 5,
          outcome: 'loss'
        }).finally(() => {
          if (mountedRef.current) setSettling(false);
        });
      }
    },
    [isBn, myTeamIdx, onFinishRound, payoutScale, stake]
  );

  const startBotMatch = useCallback(() => {
    soundFx.card();
    const evalMendicot = (hand: PlayingCardData[]) =>
      hand.reduce((acc, c) => acc + rankOrderHighAce(c.rank) + (c.rank === '10' ? 4 : 0), 0);

    const dealt = pickCalibratedDeal(botWinRateRef.current, () => {
      const deck = shuffleCardList(createStandardDeck());
      const cand = [0, 1, 2, 3].map((i) => sortHand(deck.slice(i * 13, i * 13 + 13)));
      const teamA = evalMendicot(cand[0]) + evalMendicot(cand[2]);
      const teamB = evalMendicot(cand[1]) + evalMendicot(cand[3]);
      return { deal: cand, userEdgeScore: teamA - teamB };
    });

    setHands(dealt);
    setTrumpSuit(null);
    setTeamTens([[], []]);
    setTeamTricks([0, 0]);
    setCurrentTrick([]);
    setTrickNumber(1);
    setTurnSeat(0);
    setPhase('playing');
    setStatusMsg(
      isBn
        ? 'দেহলা পাকড় শুরু! ৪টি ১০ (দেহলা) দখল করুন। স্যুট শেষ হলে হুকুম (Trump) সেট হবে।'
        : 'Mendicot dealt! Capture the four 10s. First off-suit cut reveals the Trump.'
    );
  }, [isBn]);

  useEffect(() => {
    if (isMultiplayer) return;
    startBotMatch();
  }, [isMultiplayer, startBotMatch]);

  // Bot Playing Loop
  useEffect(() => {
    if (isMultiplayer || phase !== 'playing' || turnSeat === 0) return;
    const t = window.setTimeout(() => {
      if (!mountedRef.current) return;
      const botHand = hands[turnSeat];
      if (!botHand || botHand.length === 0) return;

      const legal = getLegalMendicotCards(botHand, currentTrick);
      const sortedHigh = [...legal].sort((a, b) => rankOrderHighAce(b.rank) - rankOrderHighAce(a.rank));
      const sortedLow = [...sortedHigh].reverse();
      const partnerIdx = (turnSeat + 2) % 4;
      const hasTenOnTable = currentTrick.some((p) => p.card.rank === '10');
      const curWinSeat = currentTrick.length > 0 ? getMendicotWinner(currentTrick, trumpSuit) : -1;
      const partnerWinning = curWinSeat === partnerIdx;
      const isRival = turnSeat === 1 || turnSeat === 3;
      const winRate = botWinRateRef.current;

      // Determine effective trump if bot is void and trump isn't set yet
      let nextTrump = trumpSuit;
      if (currentTrick.length > 0 && !botHand.some((c) => c.suit === currentTrick[0].card.suit) && !nextTrump) {
        const suitCounts: Record<SuitSymbol, number> = { '♠': 0, '♥': 0, '♦': 0, '♣': 0 };
        legal.forEach((c) => suitCounts[c.suit]++);
        const bestCutSuit = (Object.keys(suitCounts) as SuitSymbol[]).sort((a, b) => suitCounts[b] - suitCounts[a])[0];
        nextTrump = bestCutSuit;
        setTrumpSuit(nextTrump);
        soundFx.ding();
      }

      let chosen: PlayingCardData;
      if (currentTrick.length === 0) {
        if (isRival && winRate <= 35) {
          chosen = sortedLow[0];
        } else {
          const nonTens = sortedHigh.filter((c) => c.rank !== '10');
          chosen = nonTens.length > 0 ? nonTens[0] : sortedHigh[0];
        }
      } else if (partnerWinning) {
        // Feed a 10 to partner if safe and available, else low card
        const myTens = sortedLow.filter((c) => c.rank === '10');
        chosen = currentTrick.length === 3 && myTens.length > 0 ? myTens[0] : sortedLow.filter((c) => c.rank !== '10')[0] || sortedLow[0];
      } else {
        const winners = sortedLow.filter(
          (c) => getMendicotWinner([...currentTrick, { seatIndex: turnSeat, card: c }], nextTrump) === turnSeat
        );
        if (winners.length > 0 && (hasTenOnTable || !(isRival && winRate <= 35 && Math.random() < 0.4))) {
          chosen = winners[0];
        } else {
          const nonTens = sortedLow.filter((c) => c.rank !== '10');
          chosen = nonTens.length > 0 ? nonTens[0] : sortedLow[0];
        }
      }

      soundFx.card();
      const nextHands = hands.map((h, i) => (i === turnSeat ? h.filter((c) => c.id !== chosen.id) : h));
      const nextTrick = [...currentTrick, { seatIndex: turnSeat, card: chosen }];

      if (nextTrick.length === 4) {
        const winSeat = getMendicotWinner(nextTrick, nextTrump);
        const winTeam = winSeat % 2 === 0 ? 0 : 1;
        const capturedTens = nextTrick.filter((p) => p.card.rank === '10').map((p) => p.card.suit);
        const nextTeamTens: [SuitSymbol[], SuitSymbol[]] = [
          winTeam === 0 ? [...teamTens[0], ...capturedTens] : teamTens[0],
          winTeam === 1 ? [...teamTens[1], ...capturedTens] : teamTens[1]
        ];
        const nextTeamTricks: [number, number] = [
          teamTricks[0] + (winTeam === 0 ? 1 : 0),
          teamTricks[1] + (winTeam === 1 ? 1 : 0)
        ];

        setHands(nextHands);
        setTeamTens(nextTeamTens);
        setTeamTricks(nextTeamTricks);
        setCurrentTrick([]);

        if (trickNumber >= 13) {
          finishMatch(nextTeamTens, nextTeamTricks);
          return;
        }
        setTrickNumber(trickNumber + 1);
        setTurnSeat(winSeat);
        setStatusMsg(
          capturedTens.length > 0
            ? isBn
              ? `${seatLabels[winSeat]} দেহলা (${capturedTens.map((s) => `10${s}`).join(', ')}) জিতেছেন!`
              : `${seatLabels[winSeat]} captured ${capturedTens.map((s) => `10${s}`).join(', ')}!`
            : isBn
              ? `হাত #${trickNumber} জিতেছেন ${seatLabels[winSeat]}।`
              : `Trick #${trickNumber} won by ${seatLabels[winSeat]}.`
        );
      } else {
        setHands(nextHands);
        setCurrentTrick(nextTrick);
        setTurnSeat((turnSeat + 1) % 4);
      }
    }, 580);
    return () => window.clearTimeout(t);
  }, [currentTrick, finishMatch, hands, isBn, isMultiplayer, phase, seatLabels, teamTens, teamTricks, trickNumber, trumpSuit, turnSeat]);

  const handlePlayCard = async (card: PlayingCardData) => {
    if (activePhase !== 'playing' || activeTurn !== mySeat) return;
    const myHand = activeHands[mySeat] || [];
    const legal = getLegalMendicotCards(myHand, activeTrick);
    if (!legal.some((c) => c.id === card.id)) return;

    let nextTrump = activeTrump;
    if (activeTrick.length > 0 && card.suit !== activeTrick[0].card.suit && !nextTrump) {
      nextTrump = card.suit;
      soundFx.ding();
    } else {
      soundFx.card();
    }

    const nextHands = activeHands.map((h, i) => (i === mySeat ? h.filter((c) => c.id !== card.id) : h));
    const nextTrick = [...activeTrick, { seatIndex: mySeat, card }];

    if (isMultiplayer && multiplayer && mpState) {
      if (nextTrick.length === 4) {
        const winSeat = getMendicotWinner(nextTrick, nextTrump);
        const winTeam = winSeat % 2 === 0 ? 0 : 1;
        const capturedTens = nextTrick.filter((p) => p.card.rank === '10').map((p) => p.card.suit);
        const nextTeamTens: [SuitSymbol[], SuitSymbol[]] = [
          winTeam === 0 ? [...activeTeamTens[0], ...capturedTens] : activeTeamTens[0],
          winTeam === 1 ? [...activeTeamTens[1], ...capturedTens] : activeTeamTens[1]
        ];
        const nextTeamTricks: [number, number] = [
          activeTeamTricks[0] + (winTeam === 0 ? 1 : 0),
          activeTeamTricks[1] + (winTeam === 1 ? 1 : 0)
        ];

        if (activeTrickNo >= 13) {
          const teamAWon =
            nextTeamTens[0].length > nextTeamTens[1].length ||
            (nextTeamTens[0].length === nextTeamTens[1].length && nextTeamTricks[0] >= nextTeamTricks[1]);
          await multiplayer.onCompleteRoom({
            winnerSeatIndex: teamAWon ? 0 : 1,
            finalGameState: {
              ...mpState,
              hands: nextHands,
              currentTrick: [],
              trumpSuit: nextTrump,
              teamTens: nextTeamTens,
              teamTricks: nextTeamTricks,
              lastEvent: `Final Tens — Team A: ${nextTeamTens[0].length} vs Team B: ${nextTeamTens[1].length}`
            },
            note: 'Mendicot / Dehla Pakad match complete'
          });
        } else {
          await multiplayer.onSyncMove(
            {
              ...mpState,
              hands: nextHands,
              currentTrick: [],
              trickNumber: activeTrickNo + 1,
              trumpSuit: nextTrump,
              teamTens: nextTeamTens,
              teamTricks: nextTeamTricks,
              lastTrick: nextTrick,
              lastEvent: `Trick #${activeTrickNo} won by ${seatLabels[winSeat]}`
            },
            winSeat
          );
        }
      } else {
        await multiplayer.onSyncMove(
          {
            ...mpState,
            hands: nextHands,
            currentTrick: nextTrick,
            trumpSuit: nextTrump
          },
          (mySeat + 1) % 4
        );
      }
      return;
    }

    if (nextTrump !== trumpSuit) setTrumpSuit(nextTrump);
    setHands(nextHands);
    if (nextTrick.length === 4) {
      const winSeat = getMendicotWinner(nextTrick, nextTrump);
      const winTeam = winSeat % 2 === 0 ? 0 : 1;
      const capturedTens = nextTrick.filter((p) => p.card.rank === '10').map((p) => p.card.suit);
      const nextTeamTens: [SuitSymbol[], SuitSymbol[]] = [
        winTeam === 0 ? [...teamTens[0], ...capturedTens] : teamTens[0],
        winTeam === 1 ? [...teamTens[1], ...capturedTens] : teamTens[1]
      ];
      const nextTeamTricks: [number, number] = [
        teamTricks[0] + (winTeam === 0 ? 1 : 0),
        teamTricks[1] + (winTeam === 1 ? 1 : 0)
      ];

      setTeamTens(nextTeamTens);
      setTeamTricks(nextTeamTricks);
      setCurrentTrick([]);

      if (trickNumber >= 13) {
        finishMatch(nextTeamTens, nextTeamTricks);
      } else {
        setTrickNumber(trickNumber + 1);
        setTurnSeat(winSeat);
      }
    } else {
      setCurrentTrick(nextTrick);
      setTurnSeat((mySeat + 1) % 4);
    }
  };

  const myHand = activeHands[mySeat] || [];
  const leadSuit = activeTrick[0]?.card.suit;
  const isVoidInLead = Boolean(leadSuit && !myHand.some((c) => c.suit === leadSuit));
  const legalIds = useMemo(() => {
    if (activePhase !== 'playing' || activeTurn !== mySeat) return new Set<string>();
    return new Set(getLegalMendicotCards(myHand, activeTrick).map((c) => c.id));
  }, [activePhase, activeTrick, activeTurn, myHand, mySeat]);

  const myTens = activeTeamTens[myTeamIdx];
  const oppTens = activeTeamTens[myTeamIdx === 0 ? 1 : 0];
  const myTricks = activeTeamTricks[myTeamIdx];
  const oppTricks = activeTeamTricks[myTeamIdx === 0 ? 1 : 0];
  const mult = Number((2.2 * payoutScale).toFixed(2));
  const mendicotMult = Number((2.7 * payoutScale).toFixed(2));
  const cardBySeat = (sIdx: number) => activeTrick.find((p) => p.seatIndex === sIdx)?.card;

  return (
    <CardTableSurface theme="crimson">
      {/* Top Partnership Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-white/15">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
            <Trophy className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-display font-bold leading-tight">
              {isBn ? 'মেন্দিকোট / দেহলা পাকড় (২v২)' : 'Mendicot / Dehla Pakad (2v2)'}
            </div>
            <div className="text-[11px] text-rose-100/80">
              {isBn
                ? `বেশি ১০ (দেহলা) দখলে জয় (${mult}x) · ৪/৪ মেন্দিকোটে ${mendicotMult}x`
                : `Capture most 10s (${mult}x) · 4/4 Mendicot Sweep ${mendicotMult}x`}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
          <CasinoPotBadge label={isBn ? `জয় (${mult}x)` : `Win (${mult}x)`} value={`৳${(stake * mult).toFixed(0)}`} />
          <GameBalanceBadge balance={userBalance} lang={lang} />
          <div className="px-2.5 py-1.5 rounded-xl bg-emerald-950/75 border border-emerald-400/45 text-emerald-200 font-bold flex items-center gap-1">
            <Shield className="w-3.5 h-3.5" />
            {isBn ? 'আমাদের:' : 'Us:'} {myTens.length}×10 ({myTricks})
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-rose-400/40 text-rose-200 font-bold">
            {isBn ? 'প্রতিপক্ষ:' : 'Opp:'} {oppTens.length}×10 ({oppTricks})
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-black/45 border border-amber-300/45 text-amber-300 flex items-center gap-1 font-bold">
            {activeTrump ? <Eye className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            {activeTrump ? `${isBn ? 'হুকুম' : 'Trump'} ${activeTrump}` : isBn ? 'হুকুম গোপন' : 'Trump Hidden'}
          </div>
        </div>
      </div>

      {/* Live Four Tens Capture Board */}
      <div className="grid grid-cols-4 gap-2 mb-3">
        {ALL_SUITS.map((suit) => {
          const capturedByUs = myTens.includes(suit);
          const capturedByOpp = oppTens.includes(suit);
          return (
            <div
              key={suit}
              className={`px-2.5 py-1.5 rounded-xl border text-center text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                capturedByUs
                  ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                  : capturedByOpp
                    ? 'bg-rose-500/25 border-rose-400/60 text-rose-200'
                    : 'bg-black/25 border-white/15 text-white/70'
              }`}
            >
              <span className="font-mono text-sm">10{suit}</span>
              <span className="text-[10px] opacity-85">
                {capturedByUs
                  ? isBn ? 'আমাদের' : 'Us'
                  : capturedByOpp
                    ? isBn ? 'প্রতিপক্ষ' : 'Opp'
                    : isBn ? 'বাকি' : 'Live'}
              </span>
            </div>
          );
        })}
      </div>

      <div className="space-y-4">
        <div className="max-w-[230px] mx-auto">
          <TableSeatPod
            name={seatLabels[partnerSeat]}
            subtitle={isBn ? `${activeHands[partnerSeat]?.length ?? 0} তাস` : `${activeHands[partnerSeat]?.length ?? 0} cards`}
            isPartner
            isTurn={activeTurn === partnerSeat && activePhase !== 'ended'}
            isBot={!isMultiplayer || Boolean(multiplayer?.room.seats[partnerSeat]?.isBot)}
            turnLabel={isBn ? 'চাল' : 'TURN'}
            cardsCount={activeHands[partnerSeat]?.length ?? 0}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-3">
            <TableSeatPod
              name={seatLabels[westSeat]}
              subtitle={isBn ? `${activeHands[westSeat]?.length ?? 0} তাস` : `${activeHands[westSeat]?.length ?? 0} cards`}
              isTurn={activeTurn === westSeat && activePhase !== 'ended'}
              isBot={!isMultiplayer || Boolean(multiplayer?.room.seats[westSeat]?.isBot)}
              turnLabel={isBn ? 'চাল' : 'TURN'}
              cardsCount={activeHands[westSeat]?.length ?? 0}
            />
          </div>

          <div className="sm:col-span-6 p-4 rounded-3xl bg-black/30 border border-amber-300/25 min-h-[170px] flex flex-col items-center justify-center gap-2.5">
            <div className="w-full space-y-2">
              <div className="text-[11px] font-mono text-center text-rose-100/85 tabular-nums">
                {isBn
                  ? `হাত #${activeTrickNo} / ১৩ · ${activeTrump ? `হুকুম: ${activeTrump}` : 'প্রথম কাটে হুকুম সেট হবে'}`
                  : `Trick #${activeTrickNo} / 13 · ${activeTrump ? `Trump: ${activeTrump}` : 'First cut sets Trump'}`}
              </div>
              <div className="grid grid-cols-3 grid-rows-3 gap-1 items-center justify-items-center max-w-[230px] mx-auto min-h-[120px]">
                <div className="col-start-2 row-start-1">
                  {cardBySeat(partnerSeat) ? <PlayingCard card={cardBySeat(partnerSeat)} size="xs" /> : <div className="w-9 h-12 rounded border border-dashed border-white/15" />}
                </div>
                <div className="col-start-1 row-start-2">
                  {cardBySeat(westSeat) ? <PlayingCard card={cardBySeat(westSeat)} size="xs" /> : <div className="w-9 h-12 rounded border border-dashed border-white/15" />}
                </div>
                <div className="col-start-2 row-start-2 text-lg font-bold text-amber-300">
                  {activeTrump || '?'}
                </div>
                <div className="col-start-3 row-start-2">
                  {cardBySeat(eastSeat) ? <PlayingCard card={cardBySeat(eastSeat)} size="xs" /> : <div className="w-9 h-12 rounded border border-dashed border-white/15" />}
                </div>
                <div className="col-start-2 row-start-3">
                  {cardBySeat(mySeat) ? <PlayingCard card={cardBySeat(mySeat)} size="xs" highlighted /> : <div className="w-9 h-12 rounded border border-dashed border-white/15" />}
                </div>
              </div>
            </div>
          </div>

          <div className="sm:col-span-3">
            <TableSeatPod
              name={seatLabels[eastSeat]}
              subtitle={isBn ? `${activeHands[eastSeat]?.length ?? 0} তাস` : `${activeHands[eastSeat]?.length ?? 0} cards`}
              isTurn={activeTurn === eastSeat && activePhase !== 'ended'}
              isBot={!isMultiplayer || Boolean(multiplayer?.room.seats[eastSeat]?.isBot)}
              turnLabel={isBn ? 'চাল' : 'TURN'}
              cardsCount={activeHands[eastSeat]?.length ?? 0}
            />
          </div>
        </div>

        <ActionGuideBanner
          isMyTurn={activeTurn === mySeat && activePhase !== 'ended'}
          text={
            activePhase === 'playing' && activeTurn === mySeat
              ? leadSuit
                ? isVoidInLead
                  ? !activeTrump
                    ? isBn
                      ? `হাতে ${leadSuit} নেই — যে স্যুট খেলবেন সেটিই হুকুম (Trump) হয়ে যাবে!`
                      : `Void in ${leadSuit} — whichever suit you play becomes the Trump!`
                    : isBn
                      ? `হাতে ${leadSuit} নেই — হুকুম (${activeTrump}) দিয়ে কাটুন বা অন্য তাস খেলুন`
                      : `Void in ${leadSuit} — cut with Trump (${activeTrump}) or discard`
                  : isBn
                    ? `হাইলাইট করা ${leadSuit} স্যুট থেকে ১টি কার্ড খেলুন`
                    : `Tap a highlighted ${leadSuit} card to follow suit`
                : isBn
                  ? 'আপনার লিড — যেকোনো কার্ড দিয়ে হাত শুরু করুন'
                  : 'Your lead — tap any card to open the trick'
              : statusMsg || (isBn ? 'খেলা চলছে...' : 'Match in progress...')
          }
        />

        <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2 pt-2 border-t border-white/15">
          {myHand.map((card, idx) => {
            const isLegal = activePhase === 'playing' && activeTurn === mySeat && legalIds.has(card.id);
            return (
              <PlayingCard
                key={`${card.id || idx}_${card.rank}_${card.suit}`}
                card={card}
                size="sm"
                disabled={activePhase !== 'playing' || activeTurn !== mySeat || !isLegal}
                highlighted={isLegal}
                onClick={() => void handlePlayCard(card)}
              />
            );
          })}
        </div>

        {!isMultiplayer && phase === 'ended' && stake === 0 && (
          <div className="flex justify-center pt-1">
            <button
              type="button"
              disabled={settling}
              onClick={startBotMatch}
              className="min-h-[44px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {isBn ? 'নতুন ফ্রি মেন্দিকোট রাউন্ড' : 'Play Free Mendicot Hand'}
            </button>
          </div>
        )}
      </div>
    </CardTableSurface>
  );
};
