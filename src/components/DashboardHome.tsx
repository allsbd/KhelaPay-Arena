import React from 'react';
import {
  AppView,
  GameControlSettings,
  GameId,
  Language,
  Tournament,
  TransactionRecord,
  UserProfile
} from '../types';
import { useT } from '../i18n/translations';
import { ArrowRight, Gamepad2, Trophy, Wallet } from 'lucide-react';

interface DashboardHomeProps {
  user: UserProfile;
  transactions: TransactionRecord[];
  tournaments: Tournament[];
  gameSettings: GameControlSettings;
  lang: Language;
  onNavigate: (view: AppView) => void;
  onQuickPlay: (gameId: GameId) => void;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  user,
  transactions,
  tournaments,
  gameSettings,
  lang,
  onNavigate,
  onQuickPlay
}) => {
  const t = useT(lang);
  const totalWon = user.totalGameWins + user.totalTournamentPrizes;
  const totalSources = totalWon + user.totalReferralBonus;

  const catalog: { id: GameId; title: string; sub: string; img: string }[] = [
    {
      id: 'cards21',
      title: t.games.cards21.name,
      sub: '2.5x Max',
      img: '/src/assets/images/game_card_felt_1795969515631.jpg'
    },
    {
      id: 'treasure_grid',
      title: t.games.treasureGrid.name,
      sub: '5×5 Grid',
      img: '/src/assets/images/game_treasure_grid_1795969515945.jpg'
    },
    {
      id: 'mosaic_2048',
      title: t.games.mosaic2048.name,
      sub: '2.2x Max',
      img: '/src/assets/images/game_puzzle_mosaic_1795969516682.jpg'
    },
    {
      id: 'memory_flip',
      title: t.games.memoryFlip.name,
      sub: '4×4 Matrix',
      img: '/src/assets/images/game_memory_matrix_1795975220485.jpg'
    },
    {
      id: 'dice_duel',
      title: t.games.diceDuel.name,
      sub: '3.5x Max',
      img: '/src/assets/images/game_tactical_dice_1795975221910.jpg'
    },
    {
      id: 'color_reflex',
      title: t.games.colorReflex.name,
      sub: '25s Sprint',
      img: '/src/assets/images/game_chroma_reflex_1795975221718.jpg'
    }
  ];

  const quickGames = catalog
    .filter((g) => {
      const cfg = gameSettings.games[g.id];
      return !gameSettings.globalMaintenance && cfg?.enabled && !cfg.maintenance;
    })
    .sort((a, b) => {
      const af = gameSettings.games[a.id]?.featured ? 1 : 0;
      const bf = gameSettings.games[b.id]?.featured ? 1 : 0;
      return bf - af;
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

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                  onClick={() => onQuickPlay(g.id)}
                  className="text-left rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-emerald-500 transition-colors cursor-pointer"
                >
                  <div className="aspect-[4/3] bg-slate-800 overflow-hidden">
                    {g.img && (
                      <img
                        src={g.img}
                        alt={g.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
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
    </div>
  );
};
