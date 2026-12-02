import React, { useEffect, useState } from 'react';
import {
  CommissionMode,
  GameRoom,
  Language,
  MULTIPLAYER_GAME_CAPS,
  MultiplayerGameId,
  PlayerDirectoryEntry,
  UserProfile
} from '../types';
import {
  createMultiplayerRoom,
  inviteFriendToRoom,
  joinMultiplayerRoomByCode,
  joinMultiplayerRoomById,
  leaveOrCancelMultiplayerRoom,
  searchPlayersDirectory,
  startMultiplayerRoom
} from '../services/firestoreService';
import { calculateCommissionSplit } from '../utils/gameCatalog';
import { buildInitialMultiplayerState } from '../utils/multiplayerGameInit';
import { AvatarDisplay } from './AvatarDisplay';
import { soundFx } from '../utils/sound';
import {
  Bot,
  Check,
  Copy,
  Crown,
  KeyRound,
  LogOut,
  Play,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Trophy,
  UserPlus,
  Users,
  Wallet,
  XCircle
} from 'lucide-react';

interface MultiplayerLobbyPanelProps {
  gameId: MultiplayerGameId;
  gameName: string;
  user: UserProfile;
  stake: number;
  stakeOptions?: number[];
  minStake?: number;
  maxStake?: number;
  onChangeStake?: (nextStake: number) => void;
  commissionRate: number;
  commissionMode: CommissionMode;
  lang: Language;
  activeRoom: GameRoom | null;
  pendingInvites: GameRoom[];
  onRoomJoined: (roomId: string) => void;
  onRoomClosed: () => void;
  onExitGame?: () => void;
  onNotifyToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const SEAT_RING_CLASSES: Record<string, string> = {
  emerald: 'border-emerald-500/60 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  amber: 'border-amber-500/60 bg-amber-500/10 text-amber-600 dark:text-amber-400',
  rose: 'border-rose-500/60 bg-rose-500/10 text-rose-600 dark:text-rose-400',
  sky: 'border-sky-500/60 bg-sky-500/10 text-sky-600 dark:text-sky-400'
};

export const MultiplayerLobbyPanel: React.FC<MultiplayerLobbyPanelProps> = ({
  gameId,
  gameName,
  user,
  stake,
  stakeOptions,
  minStake = 1,
  maxStake = 500,
  onChangeStake,
  commissionRate,
  commissionMode,
  lang,
  activeRoom,
  pendingInvites,
  onRoomJoined,
  onRoomClosed,
  onExitGame,
  onNotifyToast
}) => {
  const isBn = lang === 'bn';
  const caps = MULTIPLAYER_GAME_CAPS[gameId];

  const [maxPlayers, setMaxPlayers] = useState<number>(caps.maxPlayers >= 4 ? 2 : caps.minPlayers);
  const [ludoTokenMode, setLudoTokenMode] = useState<2 | 4>(2);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlayerDirectoryEntry[]>([]);
  const [searching, setSearching] = useState(false);
  const [invitingUid, setInvitingUid] = useState<string | null>(null);

  useEffect(() => {
    setMaxPlayers(caps.minPlayers);
  }, [gameId, caps.minPlayers]);

  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'waiting' || activeRoom.hostUid !== user.uid) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await searchPlayersDirectory(searchQuery, user.uid);
        if (!cancelled) setSearchResults(res);
      } catch {
        // Ignore transient search error
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, activeRoom?.id, activeRoom?.status, activeRoom?.hostUid, user.uid]);

  const handleCreateRoom = async () => {
    if (busy) return;
    soundFx.click();
    setBusy(true);
    try {
      const { roomId, roomCode } = await createMultiplayerRoom({
        host: user,
        gameId,
        stake,
        maxPlayers,
        commissionRate,
        commissionMode
      });
      onRoomJoined(roomId);
      onNotifyToast(
        isBn
          ? `রুম ${roomCode} তৈরি হয়েছে! বন্ধুদের আমন্ত্রণ জানান।`
          : `Room ${roomCode} created! Invite your friends.`,
        'success'
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to create room', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinByCode = async () => {
    if (busy || !joinCodeInput.trim()) return;
    soundFx.click();
    setBusy(true);
    try {
      const joined = await joinMultiplayerRoomByCode(joinCodeInput, user);
      onRoomJoined(joined.id);
      setJoinCodeInput('');
      onNotifyToast(
        isBn ? `রুম ${joined.roomCode}-এ যোগ দিয়েছেন!` : `Joined room ${joined.roomCode}!`,
        'success'
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Unable to join room', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinInvite = async (roomId: string) => {
    if (busy) return;
    soundFx.click();
    setBusy(true);
    try {
      const joined = await joinMultiplayerRoomById(roomId, user);
      onRoomJoined(joined.id);
      onNotifyToast(
        isBn ? `বন্ধুর রুমে (${joined.roomCode}) যোগ দিয়েছেন!` : `Joined friend's room (${joined.roomCode})!`,
        'success'
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Unable to join room', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      soundFx.click();
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleInviteFriend = async (friend: PlayerDirectoryEntry) => {
    if (!activeRoom || invitingUid) return;
    soundFx.click();
    setInvitingUid(friend.uid);
    try {
      await inviteFriendToRoom(activeRoom.id, user.uid, friend.uid);
      onNotifyToast(
        isBn
          ? `@${friend.username}-কে ইনভাইট পাঠানো হয়েছে!`
          : `Invite sent to @${friend.username}!`,
        'success'
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Failed to invite friend', 'error');
    } finally {
      setInvitingUid(null);
    }
  };

  const handleLeaveOrCancel = async () => {
    if (!activeRoom || busy) return;
    soundFx.click();
    setBusy(true);
    try {
      await leaveOrCancelMultiplayerRoom(activeRoom.id, user.uid);
      onRoomClosed();
      onNotifyToast(
        isBn
          ? 'রুম বাতিল করা হয়েছে এবং স্টেক ওয়ালেটে ফেরত দেওয়া হয়েছে।'
          : 'Left room and locked stake refunded to wallet.',
        'info'
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Unable to leave room', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleStartMatch = async (fillWithBots: boolean) => {
    if (!activeRoom || busy) return;
    soundFx.click();
    setBusy(true);
    try {
      await startMultiplayerRoom(activeRoom.id, user.uid, fillWithBots, (seats) =>
        buildInitialMultiplayerState(gameId, seats, { ludoTokenMode })
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : 'Could not start match', 'error');
    } finally {
      setBusy(false);
    }
  };

  // Completed summary view
  if (activeRoom && activeRoom.status === 'completed') {
    const iWon = activeRoom.winnerUid === user.uid;
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5 text-center">
        <div
          className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center ${
            iWon ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'
          }`}
        >
          <Trophy className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <h3 className="font-display text-2xl font-bold">
            {iWon
              ? isBn
                ? `অভিনন্দন! আপনি +৳${activeRoom.winnerPayout.toFixed(2)} জিতেছেন`
                : `Victory! You won +৳${activeRoom.winnerPayout.toFixed(2)}`
              : isBn
              ? `@${activeRoom.winnerUsername} ম্যাচ জিতেছে!`
              : `@${activeRoom.winnerUsername} won the match!`}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {isBn
              ? `মোট পট: ৳${activeRoom.totalPot.toFixed(2)} · অ্যাডমিন কমিশন: ৳${activeRoom.adminCommission.toFixed(2)}`
              : `Total Pot: ৳${activeRoom.totalPot.toFixed(2)} · Admin Commission: ৳${activeRoom.adminCommission.toFixed(2)}`}
          </p>
        </div>

        <div className="max-w-md mx-auto grid grid-cols-1 gap-2 text-left">
          {activeRoom.seats.map((seat) => {
            const isWinSeat = seat.uid === activeRoom.winnerUid;
            return (
              <div
                key={seat.uid}
                className={`p-3 rounded-lg border flex items-center justify-between text-xs ${
                  isWinSeat
                    ? 'border-emerald-500/50 bg-emerald-50 dark:bg-emerald-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarDisplay avatarUrl={seat.avatarUrl} name={seat.displayName} size="sm" />
                  <div className="truncate">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">
                      {seat.displayName} {seat.uid === user.uid ? (isBn ? '(আপনি)' : '(You)') : ''}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">@{seat.username}</div>
                  </div>
                </div>
                <div className="font-mono font-bold tabular-nums">
                  {isWinSeat ? (
                    <span className="text-emerald-600 dark:text-emerald-400">
                      +৳{activeRoom.winnerPayout.toFixed(2)}
                    </span>
                  ) : seat.isBot ? (
                    <span className="text-slate-400">BOT</span>
                  ) : (
                    <span className="text-rose-500">-৳{activeRoom.stake.toFixed(2)}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-mono font-bold tabular-nums">
          <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span className="text-slate-600 dark:text-slate-300">
            {isBn ? 'বর্তমান ব্যালেন্স:' : 'Wallet Balance:'}
          </span>
          <span className="text-emerald-700 dark:text-emerald-300">৳{user.balance.toFixed(2)}</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              soundFx.click();
              onRoomClosed();
            }}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-2 shadow-md shadow-emerald-600/20 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isBn ? 'আবার খেলুন' : 'Play Again'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundFx.click();
              if (onExitGame) {
                onExitGame();
              } else {
                onRoomClosed();
              }
            }}
            className="px-6 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{isBn ? 'গেম থেকে বের হন' : 'Exit Game'}</span>
          </button>
        </div>
      </div>
    );
  }

  // Active Waiting Room View
  if (activeRoom && activeRoom.status === 'waiting') {
    const isHost = activeRoom.hostUid === user.uid;
    const humanCount = activeRoom.playerUids.length;
    const projectedPot = Number((activeRoom.stake * Math.max(2, humanCount)).toFixed(2));
    const projectedSplit = calculateCommissionSplit({
      stake: activeRoom.stake,
      grossPayout: projectedPot,
      outcome: 'win',
      commissionPercent: activeRoom.commissionRate,
      commissionMode: activeRoom.commissionMode
    });

    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-4 border-b border-slate-800">
          <div className="space-y-0.5">
            <div className="text-xs font-mono text-emerald-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>
                {gameName} · {activeRoom.seats.length}/{activeRoom.maxPlayers}{' '}
                {isBn ? 'খেলোয়াড়' : 'Players'}
              </span>
            </div>
            <div className="text-lg font-display font-bold flex items-center gap-2">
              <span>{isBn ? 'রুম কোড:' : 'Room Code:'}</span>
              <span className="font-mono tracking-widest text-amber-400">{activeRoom.roomCode}</span>
              <button
                type="button"
                onClick={() => handleCopyCode(activeRoom.roomCode)}
                className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title={isBn ? 'কপি করুন' : 'Copy Code'}
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="text-right font-mono tabular-nums space-y-0.5">
            <div className="text-xs text-slate-400">
              {isBn ? 'প্রতি জন স্টেক:' : 'Stake/Player:'}{' '}
              <strong className="text-white">৳{activeRoom.stake}</strong>
            </div>
            <div className="text-xs text-emerald-400">
              {isBn ? 'বর্তমান পট:' : 'Current Pot:'}{' '}
              <strong>৳{activeRoom.totalPot.toFixed(2)}</strong>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Seated Players + Pot Summary */}
          <div className="lg:col-span-6 space-y-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isBn ? 'রুমের খেলোয়াড় তালিকা' : 'Seated Players'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Array.from({ length: activeRoom.maxPlayers }).map((_, idx) => {
                const seat = activeRoom.seats[idx];
                if (!seat) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/40 flex items-center gap-3 text-xs text-slate-400"
                    >
                      <div className="w-9 h-9 rounded-full border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center shrink-0">
                        <UserPlus className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-medium">
                          {isBn ? `সিট #${idx + 1} খালি` : `Seat #${idx + 1} Open`}
                        </div>
                        <div className="text-[11px]">
                          {isBn ? 'বন্ধুর অপেক্ষায়...' : 'Waiting for friend...'}
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={seat.uid}
                    className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 ${
                      SEAT_RING_CLASSES[seat.color] || 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AvatarDisplay avatarUrl={seat.avatarUrl} name={seat.displayName} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-1">
                          {seat.uid === activeRoom.hostUid && <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                          <span className="truncate">{seat.displayName}</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 truncate">@{seat.username}</div>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono font-semibold tabular-nums shrink-0">
                      {activeRoom.stake > 0 ? `৳${activeRoom.stake}` : 'FREE'}
                    </span>
                  </div>
                );
              })}
            </div>

            {activeRoom.stake > 0 && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5 font-mono tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    {isBn ? '২+ জনে সম্ভাব্য পট:' : 'Projected Pot (2+ players):'}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">৳{projectedPot.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    {isBn
                      ? `অ্যাডমিন কমিশন (${activeRoom.commissionRate}%):`
                      : `Admin Commission (${activeRoom.commissionRate}%):`}
                  </span>
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">
                    -৳{projectedSplit.adminCommission.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-800">
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                    {isBn ? 'বিজয়ীর ইনস্ট্যান্ট পেআউট:' : 'Winner Instant Payout:'}
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                    ৳{projectedSplit.netPayout.toFixed(2)}
                  </span>
                </div>
              </div>
            )}

            {gameId === 'ludo_arena' && isHost && (
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {isBn ? 'লুডু গুটি সংখ্যা:' : 'Ludo Tokens:'}
                </span>
                <div className="flex items-center gap-2">
                  {([2, 4] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setLudoTokenMode(cnt)}
                      className={`px-3 py-1 rounded-lg font-mono font-semibold cursor-pointer ${
                        ludoTokenMode === cnt
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {cnt} {isBn ? 'গুটি' : 'Tokens'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {isHost ? (
                <>
                  {humanCount >= 2 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStartMatch(false)}
                      className="flex-1 min-w-[160px] py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Play className="w-4 h-4" />
                      {isBn
                        ? `বন্ধুদের সাথে শুরু (${humanCount} জন)`
                        : `Start Match (${humanCount} Friends)`}
                    </button>
                  )}
                  {activeRoom.seats.length < activeRoom.maxPlayers && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStartMatch(true)}
                      className="flex-1 min-w-[160px] py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Bot className="w-4 h-4 text-amber-400" />
                      {isBn
                        ? 'ফাঁকা সিটে বট দিয়ে শুরু'
                        : 'Fill Empty Seats with Bots & Start'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleLeaveOrCancel}
                    className="py-2.5 px-4 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    {isBn ? 'রুম বাতিল & রিফান্ড' : 'Cancel & Refund'}
                  </button>
                </>
              ) : (
                <>
                  <div className="flex-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                    {isBn
                      ? `হোস্ট @${activeRoom.hostUsername} খেলা শুরু করা মাত্র বোর্ড চালু হবে...`
                      : `Waiting for host @${activeRoom.hostUsername} to start the match...`}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleLeaveOrCancel}
                    className="py-2.5 px-4 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <LogOut className="w-4 h-4" />
                    {isBn ? 'রুম ছাড়ুন (রিফান্ড)' : 'Leave & Refund'}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Friend Search & Direct Invite Box (Host) or Share Tips (Guest) */}
          <div className="lg:col-span-6 space-y-3">
            {isHost ? (
              <>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isBn
                    ? 'বন্ধু খুঁজুন (@ইউজারনেম বা নাম)'
                    : 'Search Friends (@username or Name)'}
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      isBn
                        ? 'বন্ধুর @ইউজারনেম বা নাম লিখে সার্চ করুন...'
                        : 'Type friend @username or display name...'
                    }
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                  {searching ? (
                    <div className="text-xs text-slate-500 py-4 text-center">
                      {isBn ? 'খোঁজা হচ্ছে...' : 'Searching players...'}
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                      {isBn
                        ? 'কোনো বন্ধু পাওয়া যায়নি। অথবা আপনার বন্ধুকে রুম কোডটি শেয়ার করুন!'
                        : 'No matching players found. You can share the room code directly!'}
                    </div>
                  ) : (
                    searchResults.map((friend) => {
                      const alreadySeated = activeRoom.playerUids.includes(friend.uid);
                      const alreadyInvited = activeRoom.invitedUids.includes(friend.uid);

                      return (
                        <div
                          key={friend.uid}
                          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AvatarDisplay
                              avatarUrl={friend.avatarUrl}
                              name={friend.displayName}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {friend.displayName}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 truncate">
                                @{friend.username} · {friend.gamesPlayed}{' '}
                                {isBn ? 'ম্যাচ' : 'games'}
                              </div>
                            </div>
                          </div>

                          {alreadySeated ? (
                            <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold">
                              {isBn ? 'যুক্ত আছে' : 'Seated'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={invitingUid === friend.uid}
                              onClick={() => handleInviteFriend(friend)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 ${
                                alreadyInvited
                                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              }`}
                            >
                              {alreadyInvited ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                  {isBn ? 'ইনভাইটেড' : 'Invited'}
                                </>
                              ) : (
                                <>
                                  <Send className="w-3.5 h-3.5" />
                                  {isBn ? 'ইনভাইট' : 'Invite'}
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            ) : (
              <div className="h-full p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-col justify-center space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>{isBn ? 'সুরক্ষিত ওয়ালেট এসক্রো সক্রিয়' : 'Wallet Escrow Active'}</span>
                </div>
                <p className="leading-relaxed">
                  {isBn
                    ? `আপনার ৳${activeRoom.stake} স্টেক নিরাপদে লক করা হয়েছে। যিনি জিতবেন তার ওয়ালেটে ইনস্ট্যান্ট প্রাইজ যোগ হবে এবং হারলে লক করা স্টেক থেকে কেটে নেওয়া হবে।`
                    : `Your ৳${activeRoom.stake} stake is securely escrowed. The winner receives the pot instantly upon completion minus the ${activeRoom.commissionRate}% admin fee.`}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // No active room: Create or Join Friend Room Lobby
  const examplePot = Number((stake * maxPlayers).toFixed(2));
  const exampleSplit = calculateCommissionSplit({
    stake,
    grossPayout: examplePot,
    outcome: 'win',
    commissionPercent: commissionRate,
    commissionMode
  });

  return (
    <div className="space-y-4">
      {pendingInvites.length > 0 && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 p-4 space-y-2.5">
          <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <Users className="w-4 h-4" />
            <span>
              {isBn
                ? 'এই গেমের জন্য আপনার লাইভ ইনভাইট রয়েছে:'
                : 'Live Friend Invites for this game:'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">@{inv.hostUsername}</div>
                  <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                    {inv.roomCode} · ৳{inv.stake} · {inv.seats.length}/{inv.maxPlayers}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleJoinInvite(inv.id)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  {isBn ? 'যোগ দিন' : 'Accept & Join'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Create Table Card */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>
                {isBn
                  ? 'বন্ধুদের সাথে প্রাইভেট টেবিল তৈরি করুন'
                  : 'Create Friend Match Table'}
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {isBn
                ? 'রুম তৈরি করে @ইউজারনেম সার্চ দিয়ে বন্ধুদের ইনভাইট করুন অথবা রুম কোড শেয়ার করুন। যে হারবে তার স্টেক কেটে জয়ীকে ইনস্ট্যান্ট দেওয়া হবে।'
                : 'Create a room, search & invite friends by @username or share the code. Losers pay the winner instantly with admin commission deducted.'}
            </p>
          </div>

          {onChangeStake && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label className="font-semibold text-slate-600 dark:text-slate-300">
                  {isBn ? 'টেবিলের বাজি নির্বাচন করুন (৳১ থেকে শুরু)' : 'Select Room Stake (Starts at ৳1)'}
                </label>
                <span className="font-mono text-[11px] text-slate-500">
                  {isBn ? `সীমা: ৳${minStake}–৳${maxStake}` : `৳${minStake}–৳${maxStake}`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(stakeOptions && stakeOptions.length > 0 ? stakeOptions : [0, 1, 5, 10, 25, 50, 100]).map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      soundFx.chip();
                      onChangeStake(amt);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer ${
                      stake === amt
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-500/50'
                    }`}
                  >
                    {amt === 0 ? (isBn ? 'ফ্রি' : 'Free') : `৳${amt}`}
                  </button>
                ))}
                <input
                  type="number"
                  min={0}
                  max={maxStake}
                  step={1}
                  value={stake}
                  onChange={(e) => {
                    const val = Math.max(0, Math.min(maxStake, Math.round(Number(e.target.value) || 0)));
                    onChangeStake(val);
                  }}
                  aria-label="Custom friend room stake"
                  className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs font-bold tabular-nums"
                />
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isBn ? 'খেলোয়াড় সংখ্যা নির্বাচন করুন' : 'Number of Players'}
            </label>
            <div className="flex flex-wrap gap-2">
              {Array.from(
                { length: caps.maxPlayers - caps.minPlayers + 1 },
                (_, idx) => caps.minPlayers + idx
              ).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setMaxPlayers(cnt)}
                  className={`px-4 py-2 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                    maxPlayers === cnt
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-500/50'
                  }`}
                >
                  {cnt} {isBn ? 'জন খেলোয়াড়' : 'Players'}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">
                {isBn ? 'প্রতি খেলোয়াড়ের স্টেক:' : 'Entry Stake Each:'}
              </span>
              <span className="font-bold text-slate-900 dark:text-white">৳{stake}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">
                {isBn
                  ? `পূর্ণ টেবিল (${maxPlayers} জন) পট:`
                  : `Full Table (${maxPlayers}P) Pot:`}
              </span>
              <span className="font-bold text-slate-900 dark:text-white">৳{examplePot.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">
                {isBn ? `অ্যাডমিন কমিশন (${commissionRate}%):` : `Admin Commission (${commissionRate}%):`}
              </span>
              <span className="text-amber-600 dark:text-amber-400">
                -৳{exampleSplit.adminCommission.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between pt-1 border-t border-slate-200 dark:border-slate-800">
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                {isBn ? 'বিজয়ীর ইনস্ট্যান্ট লাভসহ প্রাপ্তি:' : 'Winner Instant Take-Home:'}
              </span>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                ৳{exampleSplit.netPayout.toFixed(2)}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={busy || stake > user.balance}
            onClick={handleCreateRoom}
            className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" />
            {busy
              ? isBn
                ? 'রুম তৈরি হচ্ছে...'
                : 'Creating Room...'
              : isBn
              ? `বন্ধুদের টেবিল তৈরি করুন (৳${stake})`
              : `Create Friend Room (৳${stake})`}
          </button>
        </div>

        {/* Join By Code Card */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-bold flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-amber-500" />
                <span>{isBn ? 'রুম কোড দিয়ে যোগ দিন' : 'Join via Room Code'}</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {isBn
                  ? 'আপনার বন্ধুর শেয়ার করা ৬-অক্ষরের রুম কোডটি লিখুন এবং সরাসরি একই টেবিলে বসুন।'
                  : 'Enter the 6-character room code shared by your friend to sit at their table.'}
              </p>
            </div>

            <div className="space-y-2">
              <input
                type="text"
                maxLength={12}
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="KP7X92"
                className="w-full px-4 py-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-base font-bold tracking-widest uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                disabled={busy || joinCodeInput.trim().length < 4}
                onClick={handleJoinByCode}
                className="w-full py-3 px-4 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-40"
              >
                {isBn ? 'কোড দিয়ে যোগ দিন' : 'Join Friend Room'}
              </button>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
            {isBn
              ? 'টিপস: বন্ধু অনলাইনে থাকলে "বন্ধুদের টেবিল তৈরি করুন" চাপার পর @ইউজারনেম সার্চ করে সরাসরি লাইভ ইনভাইট পাঠাতে পারবেন!'
              : 'Tip: Once you create a table, search any player by @username or name to send them an instant live invite banner!'}
          </div>
        </div>
      </div>
    </div>
  );
};
