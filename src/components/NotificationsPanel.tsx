import React from 'react';
import { Language, NotificationItem } from '../types';
import { markNotificationRead } from '../services/firestoreService';
import { Bell, CheckCheck, X } from 'lucide-react';

interface NotificationsPanelProps {
  notifications: NotificationItem[];
  lastReadBroadcastMs: number;
  lang: Language;
  onMarkAllBroadcastsRead: () => void;
  onClose: () => void;
}

export const NotificationsPanel: React.FC<NotificationsPanelProps> = ({
  notifications,
  lastReadBroadcastMs,
  lang,
  onMarkAllBroadcastsRead,
  onClose
}) => {
  const getMs = (ts: unknown): number => {
    if (!ts) return 0;
    if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
      return (ts as { toMillis: () => number }).toMillis();
    }
    return 0;
  };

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
        {notifications.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            {lang === 'bn' ? 'নতুন কোনো নোটিফিকেশন নেই।' : 'No notifications yet.'}
          </div>
        ) : (
          notifications.map((n) => {
            const isBroadcast = n.targetUserId === 'ALL';
            const unread = isBroadcast ? getMs(n.createdAt) > lastReadBroadcastMs : !n.isRead;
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
