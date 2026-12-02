import React, { useId } from 'react';
import { Crown, Sparkles, ShieldCheck, Coins, Bot, User, Compass } from 'lucide-react';

export type SuitSymbol = '♠' | '♥' | '♦' | '♣';

export interface PlayingCardData {
  suit: SuitSymbol;
  rank: string;
  value?: number;
  id?: string;
}

export const SUIT_COLOR: Record<SuitSymbol, string> = {
  '♠': 'text-slate-900',
  '♣': 'text-slate-900',
  '♥': 'text-rose-600',
  '♦': 'text-rose-600'
};

export const SUIT_NAME_BN: Record<SuitSymbol, string> = {
  '♠': 'ইশকাপন (♠)',
  '♥': 'হরতোন (♥)',
  '♦': 'রুইতন (♦)',
  '♣': 'চিড়িতন (♣)'
};

export function createStandardDeck(includeIds = true, prefix = 'd1'): PlayingCardData[] {
  const suits: SuitSymbol[] = ['♠', '♥', '♦', '♣'];
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const deck: PlayingCardData[] = [];
  for (const suit of suits) {
    for (const rank of ranks) {
      let value = Number(rank);
      if (rank === 'A') value = 11;
      else if (['J', 'Q', 'K'].includes(rank)) value = 10;
      deck.push({
        suit,
        rank,
        value,
        ...(includeIds ? { id: `${prefix}_${suit}_${rank}` } : {})
      });
    }
  }
  return deck;
}

export function shuffleCardList<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function rankOrderHighAce(rank: string): number {
  const map: Record<string, number> = {
    '2': 2,
    '3': 3,
    '4': 4,
    '5': 5,
    '6': 6,
    '7': 7,
    '8': 8,
    '9': 9,
    '10': 10,
    J: 11,
    Q: 12,
    K: 13,
    A: 14
  };
  return map[rank] || 0;
}

export function rankOrderLowAce(rank: string): number {
  const map: Record<string, number> = {
    A: 1,
    '2': 2,
    '3': 3,
    '4': 4,
    '5': 5,
    '6': 6,
    '7': 7,
    '8': 8,
    '9': 9,
    '10': 10,
    J: 11,
    Q: 12,
    K: 13
  };
  return map[rank] || 0;
}

export interface ThreeCardEvaluation {
  tier: number; // 6=Trail, 5=PureSeq, 4=Seq, 3=Color, 2=Pair, 1=High
  labelEn: string;
  labelBn: string;
  tiebreakers: number[];
}

export function evaluateThreeCardHand(cards: PlayingCardData[]): ThreeCardEvaluation {
  if (cards.length !== 3) {
    return { tier: 1, labelEn: 'High Card', labelBn: 'হাই কার্ড', tiebreakers: [0, 0, 0] };
  }
  const vals = cards.map((c) => rankOrderHighAce(c.rank)).sort((a, b) => b - a);
  const lowVals = cards.map((c) => rankOrderLowAce(c.rank)).sort((a, b) => b - a);
  const suits = cards.map((c) => c.suit);
  const isFlush = suits[0] === suits[1] && suits[1] === suits[2];

  const isTrail = vals[0] === vals[1] && vals[1] === vals[2];
  if (isTrail) {
    return { tier: 6, labelEn: 'Trail / Trio', labelBn: 'ট্রেইল (৩ সমান)', tiebreakers: vals };
  }

  const isHighSeq = vals[0] - vals[1] === 1 && vals[1] - vals[2] === 1;
  const isLowSeq = lowVals[0] === 3 && lowVals[1] === 2 && lowVals[2] === 1;
  const isSeq = isHighSeq || isLowSeq;
  const seqTie = isHighSeq ? vals : [14, 3, 2];

  if (isSeq && isFlush) {
    return { tier: 5, labelEn: 'Pure Sequence', labelBn: 'পিওর সিকোয়েন্স', tiebreakers: seqTie };
  }
  if (isSeq) {
    return { tier: 4, labelEn: 'Sequence (Run)', labelBn: 'সিকোয়েন্স (রান)', tiebreakers: seqTie };
  }
  if (isFlush) {
    return { tier: 3, labelEn: 'Color (Flush)', labelBn: 'কালার (ফ্ল্যাশ)', tiebreakers: vals };
  }
  if (vals[0] === vals[1] || vals[1] === vals[2] || vals[0] === vals[2]) {
    const pairRank = vals[0] === vals[1] ? vals[0] : vals[1] === vals[2] ? vals[1] : vals[0];
    const kicker = vals.find((v) => v !== pairRank) ?? pairRank;
    return { tier: 2, labelEn: 'Pair', labelBn: 'পেয়ার (জোড়া)', tiebreakers: [pairRank, kicker, 0] };
  }
  return { tier: 1, labelEn: 'High Card', labelBn: 'হাই কার্ড', tiebreakers: vals };
}

export function compareThreeCardHands(a: ThreeCardEvaluation, b: ThreeCardEvaluation): number {
  if (a.tier !== b.tier) return a.tier - b.tier;
  for (let i = 0; i < 3; i++) {
    if ((a.tiebreakers[i] || 0) !== (b.tiebreakers[i] || 0)) {
      return (a.tiebreakers[i] || 0) - (b.tiebreakers[i] || 0);
    }
  }
  return 0;
}

type PipCoord = [number, number, boolean?]; // [x%, y%, inverted?]

const PIP_LAYOUTS: Record<string, PipCoord[]> = {
  '2': [
    [50, 22],
    [50, 78, true]
  ],
  '3': [
    [50, 20],
    [50, 50],
    [50, 80, true]
  ],
  '4': [
    [32, 22],
    [68, 22],
    [32, 78, true],
    [68, 78, true]
  ],
  '5': [
    [32, 22],
    [68, 22],
    [50, 50],
    [32, 78, true],
    [68, 78, true]
  ],
  '6': [
    [32, 21],
    [68, 21],
    [32, 50],
    [68, 50],
    [32, 79, true],
    [68, 79, true]
  ],
  '7': [
    [32, 21],
    [68, 21],
    [50, 35],
    [32, 50],
    [68, 50],
    [32, 79, true],
    [68, 79, true]
  ],
  '8': [
    [32, 21],
    [68, 21],
    [50, 35],
    [32, 50],
    [68, 50],
    [50, 65, true],
    [32, 79, true],
    [68, 79, true]
  ],
  '9': [
    [32, 20],
    [68, 20],
    [32, 40],
    [68, 40],
    [50, 50],
    [32, 60, true],
    [68, 60, true],
    [32, 80, true],
    [68, 80, true]
  ],
  '10': [
    [32, 20],
    [68, 20],
    [50, 30],
    [32, 40],
    [68, 40],
    [32, 60, true],
    [68, 60, true],
    [50, 70, true],
    [32, 80, true],
    [68, 80, true]
  ]
};

export const PlayingCard: React.FC<{
  card?: PlayingCardData;
  hidden?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  selected?: boolean;
  highlighted?: boolean;
  disabled?: boolean;
  backTheme?: 'indigo' | 'crimson' | 'emerald';
  badge?: string;
  onClick?: () => void;
}> = ({
  card,
  hidden = false,
  size = 'md',
  selected = false,
  highlighted = false,
  disabled = false,
  backTheme = 'indigo',
  badge,
  onClick
}) => {
  const patternId = useId().replace(/:/g, '');
  const sizeStyles = {
    xs: 'w-11 h-16 rounded-md text-[10px]',
    sm: 'w-[54px] h-[78px] sm:w-[60px] sm:h-[86px] rounded-lg text-xs',
    md: 'w-[68px] h-24 sm:w-[76px] sm:h-28 rounded-xl text-sm',
    lg: 'w-20 h-28 sm:w-24 sm:h-34 rounded-xl text-base'
  }[size];

  if (hidden || !card) {
    const backPalette =
      backTheme === 'crimson'
        ? { outer: 'from-rose-900 via-red-950 to-rose-900', accent: '#f59e0b', fill: '#4c0519' }
        : backTheme === 'emerald'
          ? { outer: 'from-emerald-900 via-teal-950 to-emerald-900', accent: '#fbbf24', fill: '#022c22' }
          : { outer: 'from-indigo-950 via-slate-900 to-indigo-950', accent: '#fbbf24', fill: '#172554' };

    const Tag = onClick ? 'button' : 'div';
    return (
      <Tag
        {...(onClick ? { type: 'button' as const, disabled, onClick } : {})}
        className={`${sizeStyles} relative select-none bg-[#fdfaf2] p-[3px] border border-stone-300/80 shadow-[0_6px_14px_rgba(2,6,23,0.5)] flex items-center justify-center transition-transform ${
          onClick && !disabled ? 'cursor-pointer hover:-translate-y-1 active:scale-95' : ''
        } ${disabled ? 'opacity-65' : ''}`}
      >
        <div
          className={`w-full h-full rounded-[4px] bg-gradient-to-br ${backPalette.outer} border border-amber-300/60 p-[3px] flex items-center justify-center relative overflow-hidden`}
        >
          <svg
            aria-hidden="true"
            className="w-full h-full opacity-85"
            viewBox="0 0 60 88"
            preserveAspectRatio="none"
          >
            <defs>
              <pattern
                id={`lattice-${patternId}`}
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 4 0 L 8 4 L 4 8 L 0 4 Z"
                  fill="none"
                  stroke={backPalette.accent}
                  strokeWidth="0.6"
                  strokeOpacity="0.48"
                />
              </pattern>
            </defs>
            <rect x="1.5" y="1.5" width="57" height="85" rx="3" fill={`url(#lattice-${patternId})`} stroke={backPalette.accent} strokeWidth="0.9" strokeOpacity="0.6" />
            <circle cx="30" cy="44" r="10.5" fill={backPalette.fill} stroke={backPalette.accent} strokeWidth="1" strokeOpacity="0.75" />
            <circle cx="30" cy="44" r="7.5" fill="none" stroke={backPalette.accent} strokeWidth="0.6" strokeDasharray="1.8 1.5" strokeOpacity="0.65" />
          </svg>
          <span className="absolute text-amber-300 text-[10px] font-bold drop-shadow">♠</span>
        </div>
      </Tag>
    );
  }

  const colorCls = SUIT_COLOR[card.suit] || 'text-slate-900';
  const isRed = card.suit === '♥' || card.suit === '♦';
  const isRoyal = card.rank === 'K' || card.rank === 'Q' || card.rank === 'J';
  const isAce = card.rank === 'A';
  const pips = PIP_LAYOUTS[card.rank];
  const showMultiPips = Boolean(pips) && size !== 'xs';

  return (
    <button
      type="button"
      disabled={disabled || !onClick}
      onClick={onClick}
      className={`${sizeStyles} relative select-none text-left bg-gradient-to-br from-[#ffffff] via-[#fdfaf1] to-[#ede5d4] border transition-transform duration-150 ${
        selected
          ? '-translate-y-3 border-emerald-500 ring-2 ring-emerald-400 shadow-[0_14px_22px_rgba(16,185,129,0.45)] z-10'
          : highlighted
            ? 'border-amber-400 ring-2 ring-amber-300/75 shadow-[0_10px_18px_rgba(245,158,11,0.35)] hover:-translate-y-1.5'
            : 'border-stone-300 shadow-[0_6px_14px_rgba(2,6,23,0.42)] hover:shadow-[0_10px_18px_rgba(2,6,23,0.5)]'
      } ${onClick && !disabled ? 'cursor-pointer hover:-translate-y-1.5 active:scale-95' : 'cursor-default'} ${
        disabled ? 'opacity-55 saturate-50' : ''
      }`}
    >
      {/* Subtle crisp card stock inner border */}
      <div className="absolute inset-[2.5px] rounded-[5px] border border-stone-300/55 pointer-events-none" />

      {/* Top-Left Corner Index */}
      <div className={`absolute top-[3px] left-[4px] sm:top-1 sm:left-1.5 leading-none font-bold font-mono flex flex-col items-center z-10 ${colorCls}`}>
        <span className={size === 'xs' ? 'text-[10px]' : size === 'sm' ? 'text-[11px]' : 'text-xs sm:text-sm'}>{card.rank}</span>
        <span className={`${size === 'xs' ? 'text-[9px]' : 'text-[0.8em]'} -mt-0.5`}>{card.suit}</span>
      </div>

      {/* Center Pip Art / Court Portrait / Ace Emblem */}
      <div className={`w-full h-full flex flex-col items-center justify-center relative ${colorCls}`}>
        {isRoyal ? (
          <div
            className={`w-[62%] h-[68%] rounded border ${
              isRed ? 'border-rose-300/80 bg-rose-50/45' : 'border-slate-300/80 bg-slate-100/55'
            } flex flex-col items-center justify-center relative shadow-inner`}
          >
            <div className="absolute inset-[2px] border border-amber-400/55 rounded-[2px] pointer-events-none" />
            <Crown className={`${size === 'xs' ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5 sm:w-4 sm:h-4'} text-amber-500 mb-0.5`} />
            <span className={`font-display font-extrabold leading-none ${size === 'xs' ? 'text-xs' : 'text-base sm:text-xl'}`}>
              {card.rank}
            </span>
            <span className={`${size === 'xs' ? 'text-[10px]' : 'text-xs sm:text-sm'} leading-none opacity-85`}>
              {card.suit}
            </span>
          </div>
        ) : isAce ? (
          <div className="flex flex-col items-center justify-center">
            {card.suit === '♠' && size !== 'xs' ? (
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full border border-amber-500/35 bg-amber-50/40 flex items-center justify-center shadow-inner">
                <span className="text-2xl sm:text-3xl leading-none drop-shadow-sm">♠</span>
              </div>
            ) : (
              <span className={`${size === 'xs' ? 'text-xl' : 'text-2xl sm:text-3xl'} leading-none drop-shadow-sm`}>
                {card.suit}
              </span>
            )}
          </div>
        ) : showMultiPips ? (
          <div className="w-[62%] h-[76%] relative pointer-events-none">
            {pips.map(([x, y, inv], idx) => (
              <span
                key={idx}
                style={{ left: `${x}%`, top: `${y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 leading-none ${
                  size === 'sm' ? 'text-[9px]' : size === 'md' ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'
                } ${inv ? 'rotate-180' : ''}`}
              >
                {card.suit}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-lg sm:text-2xl leading-none opacity-90">{card.suit}</span>
        )}
      </div>

      {/* Bottom-Right Mirrored Corner Index */}
      <div
        className={`absolute bottom-[3px] right-[4px] sm:bottom-1 sm:right-1.5 leading-none font-bold font-mono flex flex-col items-center rotate-180 z-10 ${colorCls}`}
      >
        <span className={size === 'xs' ? 'text-[10px]' : size === 'sm' ? 'text-[11px]' : 'text-xs sm:text-sm'}>{card.rank}</span>
        <span className={`${size === 'xs' ? 'text-[9px]' : 'text-[0.8em]'} -mt-0.5`}>{card.suit}</span>
      </div>

      {badge && (
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-bold uppercase tracking-wider shadow whitespace-nowrap flex items-center gap-0.5 z-20">
          <Sparkles className="w-2.5 h-2.5" />
          {badge}
        </span>
      )}
    </button>
  );
};

export const CardTableSurface: React.FC<{
  children: React.ReactNode;
  theme?: 'emerald' | 'crimson' | 'royal_blue';
  className?: string;
}> = ({ children, theme = 'emerald', className = '' }) => {
  const feltGradient =
    theme === 'crimson'
      ? 'bg-[radial-gradient(ellipse_at_50%_40%,#991b24_0%,#5c0f15_56%,#270508_100%)]'
      : theme === 'royal_blue'
        ? 'bg-[radial-gradient(ellipse_at_50%_40%,#13687e_0%,#0a3a4f_58%,#041a2b_100%)]'
        : 'bg-[radial-gradient(ellipse_at_50%_40%,#11855f_0%,#06503b_58%,#02291f_100%)]';

  return (
    <div
      className={`rounded-[28px] sm:rounded-[38px] p-2.5 sm:p-4 bg-gradient-to-b from-[#72411d] via-[#45230b] to-[#241004] border-2 border-[#945e2e] shadow-[0_24px_54px_rgba(2,6,23,0.6),inset_0_2px_4px_rgba(255,215,150,0.24)] relative ${className}`}
    >
      {/* Brass corner rivets on mahogany table rail */}
      <span className="pointer-events-none hidden sm:block absolute top-3.5 left-3.5 w-2 h-2 rounded-full bg-amber-300/70 shadow-xs" />
      <span className="pointer-events-none hidden sm:block absolute top-3.5 right-3.5 w-2 h-2 rounded-full bg-amber-300/70 shadow-xs" />
      <span className="pointer-events-none hidden sm:block absolute bottom-3.5 left-3.5 w-2 h-2 rounded-full bg-amber-300/70 shadow-xs" />
      <span className="pointer-events-none hidden sm:block absolute bottom-3.5 right-3.5 w-2 h-2 rounded-full bg-amber-300/70 shadow-xs" />

      <div
        className={`rounded-[22px] sm:rounded-[32px] ${feltGradient} border-2 border-amber-300/40 ring-1 ring-inset ring-black/45 p-3 sm:p-5 relative overflow-hidden text-white shadow-[inset_0_0_70px_rgba(0,0,0,0.48)]`}
      >
        {/* Subtle baize weave cross-hatch texture */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, #ffffff 0px, #ffffff 1px, transparent 1px, transparent 4px), repeating-linear-gradient(-45deg, #ffffff 0px, #ffffff 1px, transparent 1px, transparent 4px)'
          }}
        />
        {/* Outer gold pinstripe & inner betting arc */}
        <div className="pointer-events-none absolute inset-2.5 sm:inset-3.5 rounded-[16px] sm:rounded-[26px] border border-amber-200/20" />
        <div className="pointer-events-none absolute inset-x-[12%] inset-y-[18%] rounded-full border border-dashed border-amber-200/18" />
        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
};

export const TableSeatPod: React.FC<{
  name: string;
  subtitle?: string;
  isTurn?: boolean;
  isWinner?: boolean;
  isPartner?: boolean;
  isPacked?: boolean;
  isBot?: boolean;
  turnLabel?: string;
  cardsCount?: number;
  revealedCards?: PlayingCardData[];
  compact?: boolean;
}> = ({
  name,
  subtitle,
  isTurn = false,
  isWinner = false,
  isPartner = false,
  isPacked = false,
  isBot = true,
  turnLabel = 'TURN',
  cardsCount = 0,
  revealedCards,
  compact = false
}) => {
  return (
    <div
      className={`rounded-2xl border px-3 py-2 transition-all backdrop-blur-sm ${
        isWinner
          ? 'bg-amber-400/20 border-amber-300 ring-2 ring-amber-300/60 shadow-lg'
          : isPacked
            ? 'bg-black/45 border-white/10 opacity-55'
            : isTurn
              ? 'bg-amber-500/20 border-amber-300 ring-2 ring-amber-400/50 shadow-[0_8px_20px_rgba(245,158,11,0.25)]'
              : 'bg-black/35 border-white/15'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <div
            className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
              isPartner
                ? 'bg-emerald-500/25 border-emerald-300 text-emerald-200'
                : isTurn
                  ? 'bg-amber-400 text-slate-950 border-amber-200'
                  : 'bg-white/10 border-white/20 text-white/80'
            }`}
          >
            {isPartner ? (
              <ShieldCheck className="w-3.5 h-3.5" />
            ) : isBot ? (
              <Bot className="w-3.5 h-3.5" />
            ) : (
              <User className="w-3.5 h-3.5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold truncate leading-tight text-white">{name}</div>
            {subtitle && (
              <div className="text-[10px] font-mono tabular-nums text-amber-100/80 leading-tight">{subtitle}</div>
            )}
          </div>
        </div>

        {isTurn && !isWinner && (
          <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-extrabold uppercase tracking-wider shrink-0">
            {turnLabel}
          </span>
        )}
      </div>

      {revealedCards && revealedCards.length > 0 ? (
        <div className="flex justify-center -space-x-2 mt-2">
          {revealedCards.map((c, idx) => (
            <PlayingCard key={idx} card={c} size="xs" backTheme="indigo" />
          ))}
        </div>
      ) : cardsCount > 0 && !compact ? (
        <div className="flex items-center justify-center mt-2 gap-1">
          <div className="flex -space-x-2.5">
            {Array.from({ length: Math.min(4, cardsCount) }).map((_, idx) => (
              <div
                key={idx}
                className="w-6 h-8 rounded-[4px] p-[1.5px] bg-[#fdfaf2] border border-stone-300/80 shadow-sm flex items-center justify-center"
              >
                <div className="w-full h-full rounded-[2px] bg-gradient-to-br from-indigo-950 to-slate-900 border border-amber-300/55 flex items-center justify-center text-[8px] text-amber-300">
                  ♠
                </div>
              </div>
            ))}
          </div>
          <span className="text-[10px] font-mono tabular-nums text-white/75 ml-1">{cardsCount}</span>
        </div>
      ) : null}
    </div>
  );
};

export const CasinoPotBadge: React.FC<{
  label: string;
  value: string;
}> = ({ label, value }) => (
  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-black/45 border border-amber-300/45 shadow-[0_6px_18px_rgba(0,0,0,0.35)]">
    <div className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 flex items-center justify-center shadow-inner shrink-0">
      <Coins className="w-3.5 h-3.5" />
    </div>
    <div className="text-left leading-tight">
      <div className="text-[9px] uppercase tracking-wider text-amber-200/80 font-semibold">{label}</div>
      <div className="text-xs sm:text-sm font-mono font-extrabold text-amber-300 tabular-nums">{value}</div>
    </div>
  </div>
);

export const ActionGuideBanner: React.FC<{
  text: string;
  isMyTurn?: boolean;
  rightSlot?: React.ReactNode;
}> = ({ text, isMyTurn = false, rightSlot }) => (
  <div
    className={`px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 transition-colors ${
      isMyTurn
        ? 'bg-amber-400/15 border-amber-300/60 text-amber-50'
        : 'bg-black/35 border-white/15 text-white/90'
    }`}
  >
    <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
      <Compass className={`w-4 h-4 shrink-0 ${isMyTurn ? 'text-amber-300' : 'text-white/60'}`} />
      <span>{text}</span>
    </div>
    {rightSlot}
  </div>
);
