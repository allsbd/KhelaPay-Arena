import React from 'react';
import { GameId, Language } from '../../types';
import { GAME_CATALOG } from '../../utils/gameCatalog';
import { GameBalanceBadge } from './GameBalanceBadge';
import { Coins, Sparkles, Tent } from 'lucide-react';

export type StallTheme = 'amber_wood' | 'velvet_crimson' | 'midway_teal' | 'carnival_royal';

const THEME_CLASSES: Record<StallTheme, { outer: string; frame: string; awningA: string; awningB: string }> = {
  amber_wood: {
    outer: 'from-[#4d2611] via-[#2b1408] to-[#170a04] border-[#8b4c21]',
    frame: 'shadow-[0_26px_65px_rgba(0,0,0,0.75)]',
    awningA: '#b91c1c',
    awningB: '#fef3c7'
  },
  velvet_crimson: {
    outer: 'from-[#561120] via-[#340913] to-[#1b0409] border-[#a32944]',
    frame: 'shadow-[0_26px_65px_rgba(0,0,0,0.75)]',
    awningA: '#9f1239',
    awningB: '#fde68a'
  },
  midway_teal: {
    outer: 'from-[#0e3e42] via-[#072629] to-[#041517] border-[#1f757b]',
    frame: 'shadow-[0_26px_65px_rgba(0,0,0,0.75)]',
    awningA: '#0f766e',
    awningB: '#fef3c7'
  },
  carnival_royal: {
    outer: 'from-[#1b2756] via-[#101838] to-[#070b1c] border-[#3d52a0]',
    frame: 'shadow-[0_26px_65px_rgba(0,0,0,0.75)]',
    awningA: '#3730a3',
    awningB: '#fde68a'
  }
};

interface StallBoothShellProps {
  title: string;
  subtitle: string;
  theme?: StallTheme;
  gameId?: GameId;
  coverImage?: string;
  stake: number;
  maxMult: number;
  userBalance?: number;
  lang: Language;
  rightStats?: React.ReactNode;
  children: React.ReactNode;
}

export const StallBoothShell: React.FC<StallBoothShellProps> = ({
  title,
  subtitle,
  theme = 'amber_wood',
  gameId,
  coverImage,
  stake,
  maxMult,
  userBalance,
  lang,
  rightStats,
  children
}) => {
  const isBn = lang === 'bn';
  const palette = THEME_CLASSES[theme];
  const resolvedBackdrop = coverImage || (gameId ? GAME_CATALOG[gameId]?.image : undefined);

  return (
    <div
      className={`relative rounded-[26px] border-[5px] bg-gradient-to-b ${palette.outer} ${palette.frame} text-white overflow-hidden select-none`}
    >
      {/* Brass Corner Studs */}
      <span className="pointer-events-none hidden sm:block absolute top-2.5 left-2.5 w-2 h-2 rounded-full bg-amber-300/80 shadow z-30" />
      <span className="pointer-events-none hidden sm:block absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-amber-300/80 shadow z-30" />
      <span className="pointer-events-none hidden sm:block absolute bottom-2.5 left-2.5 w-2 h-2 rounded-full bg-amber-300/80 shadow z-30" />
      <span className="pointer-events-none hidden sm:block absolute bottom-2.5 right-2.5 w-2 h-2 rounded-full bg-amber-300/80 shadow z-30" />

      {/* Cover Art Atmospheric Backdrop with Controlled Scrim */}
      {resolvedBackdrop && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <img
            src={resolvedBackdrop}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-25 blur-[2px] scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/55 to-black/85" />
        </div>
      )}

      {/* Striped Carnival Canopy Awning */}
      <div className="relative z-10 border-b-2 border-amber-300/40 shadow-lg">
        <div
          className="h-5 w-full opacity-90"
          style={{
            backgroundImage: `repeating-linear-gradient(90deg, ${palette.awningA} 0px, ${palette.awningA} 22px, ${palette.awningB} 22px, ${palette.awningB} 44px)`
          }}
        />
        <div className="h-1.5 bg-gradient-to-r from-amber-600 via-amber-300 to-amber-600 opacity-85" />

        {/* Edison Fairground String Bulbs */}
        <div className="flex items-center justify-between px-4 py-1.5 bg-black/55 border-b border-amber-300/20">
          {Array.from({ length: 13 }).map((_, idx) => (
            <div key={idx} className="flex flex-col items-center">
              <span className="w-1.5 h-1 bg-stone-600 rounded-t-sm" />
              <span
                className={`w-2.5 h-2.5 rounded-full border ${
                  idx % 2 === 0
                    ? 'bg-amber-200 border-amber-100 shadow-[0_0_10px_rgba(253,224,71,0.95)]'
                    : 'bg-rose-300 border-rose-100 shadow-[0_0_9px_rgba(251,113,133,0.9)]'
                }`}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Main Stall Interior */}
      <div className="relative z-10 p-4 sm:p-5">
        {/* Booth Signboard Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-amber-200/20">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300/25 to-amber-600/25 border border-amber-300/50 flex items-center justify-center text-amber-300 shadow-inner shrink-0">
              <Tent className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-display font-bold leading-tight text-amber-50 drop-shadow">
                {title}
              </h2>
              <p className="text-[11px] text-amber-100/80">{subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
            <div className="px-2.5 py-1.5 rounded-xl bg-amber-400/20 border border-amber-300/45 text-amber-200 font-bold flex items-center gap-1.5 shadow-inner">
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              <span>
                {stake > 0
                  ? `${isBn ? 'সর্বোচ্চ' : 'Max'} ৳${(stake * maxMult).toFixed(0)} (${maxMult}x)`
                  : `${isBn ? 'প্র্যাকটিস' : 'Free'} (${maxMult}x)`}
              </span>
            </div>
            <GameBalanceBadge balance={userBalance} lang={lang} />
            {rightStats}
          </div>
        </div>

        {children}
      </div>

      {/* Wooden Stall Counter Trim */}
      <div className="relative z-10 h-3 bg-gradient-to-b from-[#8b4c21] via-[#5e2f10] to-[#341806] border-t border-amber-300/35" />
    </div>
  );
};

export const StallStatusStrip: React.FC<{
  message: string;
  active?: boolean;
  action?: React.ReactNode;
}> = ({ message, active = false, action }) => (
  <div
    className={`mt-4 px-3.5 py-2.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs font-medium shadow-inner ${
      active
        ? 'bg-amber-400/15 border-amber-300/45 text-amber-50'
        : 'bg-black/45 border-white/15 text-slate-200'
    }`}
  >
    <div className="flex items-center gap-2">
      <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
      <span>{message}</span>
    </div>
    {action}
  </div>
);
