import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { GameControlSettings, Language, Tournament, TournamentParticipant, UserProfile } from '../types';
import { useT } from '../i18n/translations';
import { joinTournament } from '../services/firestoreService';
import { AvatarDisplay } from './AvatarDisplay';
import { soundFx } from '../utils/sound';
import { Trophy, Users, Calendar, X, Play } from 'lucide-react';

interface TournamentsViewProps {
  user: UserProfile;
  lang: Language;
  tournaments: Tournament[];
  gameSettings?: GameControlSettings;
  onPlayTournament: (tournament: Tournament) => void;
  onNotifyToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export const TournamentsView: React.FC<TournamentsViewProps> = ({
  user,
  lang,
  tournaments,
  gameSettings,
  onPlayTournament,
  onNotifyToast
}) => {
  const t = useT(lang);
  const [filter, setFilter] = useState<'all' | 'live' | 'upcoming' | 'completed'>('all');
  const [activeLeaderboard, setActiveLeaderboard] = useState<Tournament | null>(null);
  const [participants, setParticipants] = useState<TournamentParticipant[]>([]);
  const [joinedMap, setJoinedMap] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  // Track which tournaments the current user has joined
  useEffect(() => {
    const unsubs: (() => void)[] = [];
    tournaments.forEach((cup) => {
      const pRef = collection(db, 'tournaments', cup.id, 'participants');
      const unsub = onSnapshot(
        pRef,
        (snap) => {
          const hasMe = snap.docs.some((d) => d.id === user.uid);
          setJoinedMap((prev) => ({ ...prev, [cup.id]: hasMe }));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `tournaments/${cup.id}/participants`)
      );
      unsubs.push(unsub);
    });
    return () => unsubs.forEach((u) => u());
  }, [tournaments, user.uid]);

  useEffect(() => {
    if (!activeLeaderboard) {
      setParticipants([]);
      return;
    }
    const q = query(
      collection(db, 'tournaments', activeLeaderboard.id, 'participants'),
      orderBy('bestScore', 'desc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setParticipants(snap.docs.map((d) => d.data() as TournamentParticipant));
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `tournaments/${activeLeaderboard.id}/participants`)
    );
    return () => unsub();
  }, [activeLeaderboard]);

  const filtered = tournaments.filter(
    (cup) =>
      !gameSettings?.games?.[cup.gameId]?.deleted &&
      (filter === 'all' ? true : cup.status === filter)
  );

  const handleJoin = async (cup: Tournament) => {
    if (user.status === 'blocked') {
      onNotifyToast(t.common.blockedNotice, 'error');
      return;
    }
    if (user.balance < cup.entryFee) {
      onNotifyToast(t.games.insufficientBalance, 'error');
      return;
    }
    setBusyId(cup.id);
    try {
      await joinTournament(user, cup);
      soundFx.ding();
      onNotifyToast(
        lang === 'bn' ? 'সফলভাবে টুর্নামেন্টে যোগ দিয়েছেন!' : 'Successfully joined tournament!',
        'success'
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Unable to join', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const statusLabel = (status: Tournament['status']) => {
    if (status === 'live') return t.tournaments.statusLive;
    if (status === 'upcoming') return t.tournaments.statusUpcoming;
    if (status === 'completed') return t.tournaments.statusCompleted;
    return t.tournaments.statusCancelled;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight">{t.tournaments.title}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.tournaments.subtitle}</p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
          {(['all', 'live', 'upcoming', 'completed'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab === 'all'
                ? t.common.all
                : tab === 'live'
                ? t.tournaments.statusLive
                : tab === 'upcoming'
                ? t.tournaments.statusUpcoming
                : t.tournaments.statusCompleted}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          {t.tournaments.noTournaments}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filtered.map((cup) => {
            const joined = Boolean(joinedMap[cup.id]);
            const canEnter = cup.status === 'live' || cup.status === 'upcoming';
            return (
              <div
                key={cup.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {cup.gameId} · {statusLabel(cup.status)}
                    </span>
                    <span className="font-mono tabular-nums flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(cup.endTime).toLocaleDateString()}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? cup.titleBn : cup.title}
                  </h3>

                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {lang === 'bn' ? cup.rulesBn : cup.rules}
                  </p>

                  <div className="grid grid-cols-3 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{t.tournaments.prizePool}</div>
                      <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                        ৳{cup.prizePool.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{t.tournaments.entryFee}</div>
                      <div className="font-mono font-bold tabular-nums mt-0.5">
                        {cup.entryFee === 0 ? 'Free' : `৳${cup.entryFee}`}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{t.tournaments.participants}</div>
                      <div className="font-mono font-bold tabular-nums mt-0.5 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {cup.participantCount}/{cup.maxParticipants}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {joined && canEnter ? (
                    <button
                      onClick={() => onPlayTournament(cup)}
                      className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      {t.tournaments.joinedPlay}
                    </button>
                  ) : (
                    canEnter && (
                      <button
                        onClick={() => handleJoin(cup)}
                        disabled={busyId === cup.id || cup.participantCount >= cup.maxParticipants}
                        className="flex-1 py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                      >
                        {busyId === cup.id
                          ? t.common.loading
                          : `${t.tournaments.joinNow} (${cup.entryFee === 0 ? 'Free' : `৳${cup.entryFee}`})`}
                      </button>
                    )
                  )}

                  <button
                    onClick={() => setActiveLeaderboard(cup)}
                    className="py-2.5 px-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
                  >
                    <Trophy className="w-4 h-4 text-amber-500" />
                    {t.tournaments.leaderboard}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Leaderboard Modal */}
      {activeLeaderboard && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-display font-bold text-base truncate">
                {t.tournaments.leaderboard} —{' '}
                {lang === 'bn' ? activeLeaderboard.titleBn : activeLeaderboard.title}
              </h3>
              <button
                onClick={() => setActiveLeaderboard(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 max-h-[65vh] overflow-y-auto">
              {participants.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-6">
                  {lang === 'bn' ? 'এখনো কেউ যোগ দেয়নি।' : 'No participants yet.'}
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <th className="pb-2">#</th>
                      <th className="pb-2">{lang === 'bn' ? 'খেলোয়াড়' : 'Player'}</th>
                      <th className="pb-2 text-right">{lang === 'bn' ? 'সর্বোচ্চ স্কোর' : 'Best Score'}</th>
                      <th className="pb-2 text-right">{lang === 'bn' ? 'পুরস্কার' : 'Prize'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {participants.map((p, idx) => (
                      <tr key={p.uid} className="h-11">
                        <td className="font-mono font-semibold text-slate-500 tabular-nums">{idx + 1}</td>
                        <td>
                          <div className="flex items-center gap-2.5">
                            <AvatarDisplay avatarUrl={p.avatarUrl} name={p.username} size="sm" />
                            <span className="font-medium truncate max-w-[140px]">{p.username}</span>
                          </div>
                        </td>
                        <td className="text-right font-mono font-bold tabular-nums">{p.bestScore}</td>
                        <td className="text-right font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {p.prizeAwarded > 0 ? `৳${p.prizeAwarded}` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
