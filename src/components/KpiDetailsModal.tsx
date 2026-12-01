import React, { useEffect, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import {
  AppView,
  GameSessionRecord,
  Language,
  Tournament,
  TransactionRecord,
  UserProfile
} from '../types';
import { useT } from '../i18n/translations';
import { GAME_CATALOG } from '../utils/gameCatalog';
import { extractTimestampMillis, formatTimestamp } from '../utils/offlineCache';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Flame,
  Gamepad2,
  Trophy,
  Wallet,
  X
} from 'lucide-react';

export type KpiModalTab = 'balance' | 'locked' | 'earnings' | 'games' | 'streak';

interface KpiDetailsModalProps {
  activeTab: KpiModalTab | null;
  onClose: () => void;
  user: UserProfile;
  transactions: TransactionRecord[];
  tournaments: Tournament[];
  lang: Language;
  onNavigate: (view: AppView) => void;
  onOpenWalletMode: (mode: 'deposit' | 'withdraw') => void;
}

export const KpiDetailsModal: React.FC<KpiDetailsModalProps> = ({
  activeTab,
  onClose,
  user,
  transactions,
  tournaments,
  lang,
  onNavigate,
  onOpenWalletMode
}) => {
  const t = useT(lang);
  const [sessions, setSessions] = useState<GameSessionRecord[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  useEffect(() => {
    if (!activeTab) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [activeTab, onClose]);

  useEffect(() => {
    if (!activeTab || (activeTab !== 'games' && activeTab !== 'streak')) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    let cancelled = false;
    setLoadingSessions(true);
    getDocs(query(collection(db, 'gameSessions'), where('userId', '==', user.uid), limit(50)))
      .then((snap) => {
        if (cancelled) return;
        const rows = snap.docs
          .map((d) => d.data() as GameSessionRecord)
          .sort((a, b) => extractTimestampMillis(b.createdAt) - extractTimestampMillis(a.createdAt));
        setSessions(rows);
      })
      .catch(() => {
        // Ignore transient offline/read error and fall back to transaction history
      })
      .finally(() => {
        if (!cancelled) setLoadingSessions(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, user.uid]);

  if (!activeTab) return null;

  if (activeTab === 'balance') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
        onClick={onClose}
      >
        <div
          className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-display font-bold text-base text-slate-900 dark:text-white">
              <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{t.dashboard.availableBalance}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.common.close}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-center">
              <div className="text-xs text-emerald-700 dark:text-emerald-300">{t.dashboard.availableBalance}</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300 mt-1">
                ৳{user.balance.toFixed(2)}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWalletMode('deposit');
                }}
                className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ArrowDownLeft className="w-4 h-4 shrink-0" />
                <span>{t.common.depositBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWalletMode('withdraw');
                }}
                className="py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ArrowUpRight className="w-4 h-4 shrink-0 text-amber-500" />
                <span>{t.common.withdrawBtn}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const totalWon = user.totalGameWins + user.totalTournamentPrizes;
  const withdrawalTxs = transactions.filter((tx) => tx.type === 'withdrawal');
  const pendingWithdrawals = withdrawalTxs.filter((tx) => tx.status === 'pending');
  const earningTxs = transactions.filter(
    (tx) => tx.type === 'game_win' || tx.type === 'tournament_prize' || tx.type === 'bonus'
  );
  const gameTxs = transactions.filter((tx) => tx.type === 'game_win' || tx.type === 'game_entry');

  const winSessionsCount = sessions.filter((s) => s.outcome === 'win' || s.outcome === 'cashed_out').length;
  const winRate = sessions.length > 0 ? Math.round((winSessionsCount / sessions.length) * 100) : 0;
  const activeTournamentsCount = tournaments.filter((cup) => cup.status === 'live' || cup.status === 'upcoming').length;

  const navigateAndClose = (view: AppView) => {
    onClose();
    onNavigate(view);
  };

  const statusBadgeClass = (status: TransactionRecord['status']) => {
    if (status === 'approved' || status === 'completed') {
      return 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    }
    if (status === 'pending') {
      return 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    }
    return 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white truncate">
              {activeTab === 'locked' && t.dashboard.lockedBalance}
              {activeTab === 'earnings' && t.dashboard.totalWon}
              {activeTab === 'games' && t.dashboard.gamesPlayed}
              {activeTab === 'streak' && t.dashboard.winStreak}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              @{user.username} ·{' '}
              {lang === 'bn' ? 'সংশ্লিষ্ট সকল তথ্য ও বিবরণ' : 'Related records & details'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === 'locked' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                  <div className="text-[11px] text-amber-700 dark:text-amber-300">{t.dashboard.lockedBalance}</div>
                  <div className="font-mono text-xl font-bold tabular-nums text-amber-700 dark:text-amber-300 mt-1">
                    ৳{user.lockedBalance.toFixed(2)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">
                    {lang === 'bn' ? 'অপেক্ষমান উইথড্রয়াল' : 'Pending Requests'}
                  </div>
                  <div className="font-mono text-xl font-bold tabular-nums mt-1">{pendingWithdrawals.length}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">
                    {lang === 'bn' ? 'মোট সম্পন্ন উত্তোলন' : 'Total Withdrawn'}
                  </div>
                  <div className="font-mono text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                    ৳{user.totalWithdrawn.toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-display font-semibold text-sm">
                  {lang === 'bn' ? 'উইথড্রয়াল ও প্রসেসিং ইতিহাস' : 'Withdrawal & Processing History'}
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {withdrawalTxs.map((tx) => (
                    <div key={tx.txId} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span>
                            {tx.gateway.toUpperCase()} {tx.accountNumber ? `(${tx.accountNumber})` : ''}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono truncate">
                          {tx.referenceId} · {formatTimestamp(tx.createdAt)}
                        </div>
                        {(tx.commissionAmount ?? 0) > 0 && (
                          <div className="text-[11px] text-slate-500">
                            {lang === 'bn' ? 'কমিশন:' : 'Fee:'} ৳{(tx.commissionAmount ?? 0).toFixed(2)} ·{' '}
                            {lang === 'bn' ? 'নেট:' : 'Net:'} ৳{(tx.netAmount ?? tx.amount).toFixed(2)}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <div className="font-mono font-bold text-sm tabular-nums">৳{tx.amount.toFixed(2)}</div>
                        <span
                          className={`inline-block px-2 py-0.5 rounded border text-[10px] font-semibold capitalize ${statusBadgeClass(
                            tx.status
                          )}`}
                        >
                          {tx.status}
                        </span>
                      </div>
                    </div>
                  ))}
                  {withdrawalTxs.length === 0 && (
                    <div className="p-6 text-center text-xs text-slate-500">
                      {lang === 'bn' ? 'এখনো কোনো উইথড্রয়াল অনুরোধ নেই।' : 'No withdrawal requests yet.'}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {activeTab === 'earnings' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300">{t.dashboard.totalWon}</div>
                  <div className="font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-300 mt-1">
                    ৳{totalWon.toFixed(2)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">{t.dashboard.earningsGame}</div>
                  <div className="font-mono text-lg font-bold tabular-nums mt-1">
                    ৳{user.totalGameWins.toFixed(2)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">{t.dashboard.earningsTournament}</div>
                  <div className="font-mono text-lg font-bold tabular-nums mt-1">
                    ৳{user.totalTournamentPrizes.toFixed(2)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">{t.dashboard.earningsBonus}</div>
                  <div className="font-mono text-lg font-bold tabular-nums mt-1">
                    ৳{user.totalReferralBonus.toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-semibold text-sm">
                    {lang === 'bn' ? 'জয়, পুরস্কার ও বোনাস রেকর্ড' : 'Payouts, Prizes & Bonuses'}
                  </h3>
                  <span className="text-xs text-slate-500">
                    {activeTournamentsCount} {lang === 'bn' ? 'টি লাইভ/আসন্ন টুর্নামেন্ট' : 'live/upcoming cups'}
                  </span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {earningTxs.slice(0, 12).map((tx) => (
                    <div key={tx.txId} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-semibold capitalize text-slate-900 dark:text-white truncate">
                          {tx.type.replace(/_/g, ' ')}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {tx.note || tx.referenceId} · {formatTimestamp(tx.createdAt)}
                        </div>
                      </div>
                      <div className="font-mono font-bold text-sm tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                        +৳{tx.amount.toFixed(2)}
                      </div>
                    </div>
                  ))}
                  {earningTxs.length === 0 && (
                    <div className="p-6 text-center text-xs text-slate-500">
                      {lang === 'bn' ? 'এখনো কোনো গেম জয় বা পুরস্কার যুক্ত হয়নি।' : 'No winnings or bonuses recorded yet.'}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {activeTab === 'games' && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">{t.dashboard.gamesPlayed}</div>
                  <div className="font-mono text-xl font-bold tabular-nums mt-1">{user.gamesPlayed}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                    {lang === 'bn' ? 'সাম্প্রতিক জয়ের হার' : 'Recent Win Rate'}
                  </div>
                  <div className="font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300 mt-1">
                    {sessions.length > 0 ? `${winRate}%` : '—'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">{t.dashboard.earningsGame}</div>
                  <div className="font-mono text-xl font-bold tabular-nums mt-1">৳{user.totalGameWins.toFixed(0)}</div>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-display font-semibold text-sm">
                  {lang === 'bn' ? 'সাম্প্রতিক ম্যাচ সেশন' : 'Recent Match Sessions'}
                </h3>
                {loadingSessions ? (
                  <div className="p-6 text-center text-xs text-slate-500">{t.common.loading}</div>
                ) : sessions.length > 0 ? (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    {sessions.slice(0, 15).map((s) => {
                      const cat = GAME_CATALOG[s.gameId];
                      const gameTitle = cat
                        ? lang === 'bn'
                          ? cat.defaultNameBn
                          : cat.defaultNameEn
                        : s.gameId.replace(/_/g, ' ');
                      const isWin = s.outcome === 'win' || s.outcome === 'cashed_out';
                      return (
                        <div key={s.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">{gameTitle}</div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {lang === 'bn' ? 'বাজি:' : 'Stake:'} ৳{s.stake} ·{' '}
                              {lang === 'bn' ? 'স্কোর:' : 'Score:'} {s.score} · {formatTimestamp(s.createdAt)}
                            </div>
                          </div>
                          <div className="text-right shrink-0 space-y-0.5">
                            <div
                              className={`font-mono font-bold text-sm tabular-nums ${
                                s.netResult > 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : s.netResult < 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {s.netResult >= 0 ? `+৳${s.netResult.toFixed(2)}` : `-৳${Math.abs(s.netResult).toFixed(2)}`}
                            </div>
                            <div
                              className={`text-[10px] font-semibold uppercase ${
                                isWin ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
                              }`}
                            >
                              {s.outcome.replace(/_/g, ' ')}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    {gameTxs.slice(0, 10).map((tx) => (
                      <div key={tx.txId} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold capitalize">{tx.type.replace(/_/g, ' ')}</div>
                          <div className="text-[11px] text-slate-500">{formatTimestamp(tx.createdAt)}</div>
                        </div>
                        <div className="font-mono font-bold tabular-nums">৳{tx.amount.toFixed(2)}</div>
                      </div>
                    ))}
                    {gameTxs.length === 0 && (
                      <div className="p-6 text-center text-xs text-slate-500">
                        {lang === 'bn' ? 'এখনো কোনো ম্যাচ খেলা হয়নি।' : 'No matches played yet.'}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'streak' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800">
                  <div className="text-[11px] text-orange-700 dark:text-orange-300">{t.dashboard.winStreak}</div>
                  <div className="font-mono text-xl font-bold tabular-nums text-orange-700 dark:text-orange-300 mt-1 flex items-center gap-1.5">
                    <Flame className="w-5 h-5" />
                    <span>{user.currentWinStreak || 0}</span>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                  <div className="text-[11px] text-amber-700 dark:text-amber-300">
                    {lang === 'bn' ? 'সর্বোচ্চ স্ট্রিক রেকর্ড' : 'Best Win Streak'}
                  </div>
                  <div className="font-mono text-xl font-bold tabular-nums text-amber-700 dark:text-amber-300 mt-1">
                    {user.bestWinStreak || 0}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">
                    {lang === 'bn' ? '৩+ মাইলফলক অবস্থা' : '3+ Milestone Status'}
                  </div>
                  <div className="text-sm font-bold mt-1 flex items-center gap-1.5">
                    {(user.currentWinStreak || 0) >= 3 ? (
                      <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        {lang === 'bn' ? 'সক্রিয়' : 'Unlocked'}
                      </span>
                    ) : (
                      <span className="text-slate-600 dark:text-slate-300">
                        {lang === 'bn'
                          ? `আরও ${3 - (user.currentWinStreak || 0)}টি জয় বাকি`
                          : `${3 - (user.currentWinStreak || 0)} more win(s)`}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-display font-semibold text-sm">
                  {lang === 'bn' ? 'সাম্প্রতিক ফলাফলের ধারা' : 'Recent Match Streak History'}
                </h3>
                {loadingSessions ? (
                  <div className="p-6 text-center text-xs text-slate-500">{t.common.loading}</div>
                ) : sessions.length > 0 ? (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    {sessions.slice(0, 10).map((s) => {
                      const cat = GAME_CATALOG[s.gameId];
                      const gameTitle = cat
                        ? lang === 'bn'
                          ? cat.defaultNameBn
                          : cat.defaultNameEn
                        : s.gameId.replace(/_/g, ' ');
                      const isWin = s.outcome === 'win' || s.outcome === 'cashed_out';
                      return (
                        <div key={s.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-6 h-6 rounded-md font-mono font-bold text-[11px] flex items-center justify-center shrink-0 ${
                                isWin
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {isWin ? 'W' : 'L'}
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold truncate">{gameTitle}</div>
                              <div className="text-[11px] text-slate-500">{formatTimestamp(s.createdAt)}</div>
                            </div>
                          </div>
                          <div className="font-mono font-bold tabular-nums shrink-0">
                            {s.payout > 0 ? `৳${s.payout.toFixed(2)}` : '—'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-500 border border-slate-200 dark:border-slate-800 rounded-xl">
                    {lang === 'bn'
                      ? 'টানা ম্যাচ জিতে আপনার উইন স্ট্রিক তৈরি করুন!'
                      : 'Win consecutive matches to build your streak!'}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Modal Footer Quick Navigation */}
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2.5">
          {activeTab === 'locked' && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWalletMode('withdraw');
              }}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>{t.common.withdrawBtn}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {(activeTab === 'locked' || activeTab === 'earnings') && (
            <button
              type="button"
              onClick={() => navigateAndClose('transactions')}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <span>{t.nav.transactions}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {activeTab === 'earnings' && (
            <button
              type="button"
              onClick={() => navigateAndClose('tournaments')}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>{t.nav.tournaments}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {(activeTab === 'games' || activeTab === 'streak') && (
            <button
              type="button"
              onClick={() => navigateAndClose('games')}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>{t.common.playNow}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
