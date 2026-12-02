import React from 'react';
import { Wallet } from 'lucide-react';
import { Language } from '../../types';

interface GameBalanceBadgeProps {
  balance?: number;
  lang: Language;
  tone?: 'dark' | 'adaptive';
}

export const GameBalanceBadge: React.FC<GameBalanceBadgeProps> = ({
  balance,
  lang,
  tone = 'dark'
}) => {
  if (typeof balance !== 'number') return null;

  const isBn = lang === 'bn';

  if (tone === 'adaptive') {
    return (
      <div className="px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/75 border border-emerald-300 dark:border-emerald-700 text-xs font-mono tabular-nums flex items-center gap-1.5 shadow-xs">
        <Wallet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300 shrink-0" />
        <span className="text-slate-600 dark:text-emerald-100/90">
          {isBn ? 'ব্যালেন্স:' : 'Balance:'}
        </span>
        <span className="text-emerald-700 dark:text-emerald-300 font-bold">
          ৳{balance.toFixed(2)}
        </span>
      </div>
    );
  }

  return (
    <div className="px-2.5 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-400/50 text-xs font-mono tabular-nums flex items-center gap-1.5 shadow-xs">
      <Wallet className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
      <span className="text-emerald-100/90">{isBn ? 'ব্যালেন্স:' : 'Balance:'}</span>
      <span className="text-emerald-300 font-bold">৳{balance.toFixed(2)}</span>
    </div>
  );
};
