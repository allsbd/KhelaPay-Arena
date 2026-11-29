import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { Language } from '../types';

interface OfflineIndicatorProps {
  lang?: Language;
  lastSyncedAt?: number | null;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ lang = 'en', lastSyncedAt }) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  const syncedLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg border border-amber-500/50"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {lang === 'bn'
          ? `অফলাইন মোড — সংরক্ষিত প্রোফাইল ও লেনদেন দেখানো হচ্ছে${syncedLabel ? ` (${syncedLabel})` : ''}`
          : `Offline Mode — Viewing cached profile & ledger${syncedLabel ? ` (${syncedLabel})` : ''}`}
      </span>
    </div>
  );
};
