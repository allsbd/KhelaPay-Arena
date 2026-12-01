import React from 'react';
import { GameRoom, Language, NotificationItem } from '../types';
import { markNotificationRead } from '../services/firestoreService';
import { extractTimestampMillis } from '../utils/offlineCache';
import { Bell, CheckCheck, Gamepad2, X } from 'lucide-react';

interface NotificationsPanelProps {
  notifications: NotificationItem[];
  pendingInvites?: GameRoom[];
  joiningInviteId?: string | null;
  isMatchActive?: boolean;
  lastReadBroadcastMs: number;
  lang: Language;
  onAcceptInvite?: (invite: GameRoom) => void;
  onDeclineInvite?: (inviteId: string) => void;
  onMarkAllBroadcastsRead: () => void;
  onClose: () => void;
}

export const NotificationsPanel: React.FC<NotificationsPanelProps> = ({
  notifications,
  pendingInvites = [],
  joiningInviteId = null,
  isMatchActive = false,
  lastReadBroadcastMs,
  lang,
  onAcceptInvite,
  onDeclineInvite,
  onMarkAllBroadcastsRead,
  onClose
}) => {
  return (
    <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-50 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2 font-display font-semibold text-sm">
          <Bell className="w-4 h-4 text-emerald-600" />
          <span>{lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onMarkAllBroadcastsRead}
            className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'সব পঠিত' : 'Mark read'}
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
        {pendingInvites.map((inv) => (
          <div key={inv.id} className="p-4 space-y-2 bg-emerald-50/70 dark:bg-emerald-950/30">
            <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
              <span className="flex items-center gap-1.5">
                <Gamepad2 className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'গেম আমন্ত্রণ' : 'Game Invite'}
              </span>
              <span className="font-mono">৳{inv.stake}</span>
            </div>
            <div className="font-semibold text-xs text-slate-900 dark:text-white">
              {lang === 'bn'
                ? `@${inv.hostUsername} আপনাকে খেলার আমন্ত্রণ জানিয়েছেন!`
                : `@${inv.hostUsername} invited you to a live match!`}
            </div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              {inv.gameId.replace('_', ' ').toUpperCase()} · {inv.roomCode} · {inv.seats.length}/{inv.maxPlayers}
            </div>
            {isMatchActive && (
              <div className="text-[11px] text-amber-700 dark:text-amber-300">
                {lang === 'bn'
                  ? 'চলমান গেম শেষ হওয়ার পর আমন্ত্রণে যোগ দিতে পারবেন।'
                  : 'Finish your current match before joining another room.'}
              </div>
            )}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={isMatchActive || joiningInviteId === inv.id}
                onClick={() => onAcceptInvite?.(inv)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {joiningInviteId === inv.id
                  ? lang === 'bn' ? 'যোগ দিচ্ছে...' : 'Joining...'
                  : lang === 'bn' ? 'গ্রহণ করে খেলুন' : 'Accept & Play'}
              </button>
              <button
                type="button"
                onClick={() => onDeclineInvite?.(inv.id)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Decline'}
              </button>
            </div>
          </div>
        ))}

        {notifications.length === 0 && pendingInvites.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            {lang === 'bn' ? 'নতুন কোনো নোটিফিকেশন নেই।' : 'No notifications yet.'}
          </div>
        ) : (
          notifications.map((n) => {
            const isBroadcast = n.targetUserId === 'ALL';
            const unread = isBroadcast ? extractTimestampMillis(n.createdAt) > lastReadBroadcastMs : !n.isRead;
            return (
              <div
                key={n.id}
                onClick={() => {
                  if (!isBroadcast && !n.isRead) markNotificationRead(n.id);
                }}
                className={`p-4 space-y-1 transition-colors cursor-pointer ${
                  unread ? 'bg-emerald-50/50 dark:bg-emerald-950/20' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="capitalize font-medium">{n.category}</span>
                  {unread && (
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      {lang === 'bn' ? 'নতুন' : 'New'}
                    </span>
                  )}
                </div>
                <div className="font-semibold text-xs text-slate-900 dark:text-white">
                  {lang === 'bn' ? n.titleBn : n.title}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'bn' ? n.bodyBn : n.body}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
