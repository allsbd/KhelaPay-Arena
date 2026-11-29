import React from 'react';
import { User } from 'lucide-react';

interface AvatarDisplayProps {
  avatarUrl: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_MAP = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl'
};

export const AvatarDisplay: React.FC<AvatarDisplayProps> = ({ avatarUrl, name, size = 'md' }) => {
  const [imgError, setImgError] = React.useState(false);
  const initials = (name || 'KP')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (avatarUrl === 'preset:emerald') {
    return (
      <div
        className={`${SIZE_MAP[size]} rounded-full bg-emerald-600 text-white font-display font-bold flex items-center justify-center shrink-0 select-none`}
      >
        {initials}
      </div>
    );
  }
  if (avatarUrl === 'preset:slate') {
    return (
      <div
        className={`${SIZE_MAP[size]} rounded-full bg-slate-800 text-white font-display font-bold flex items-center justify-center shrink-0 select-none`}
      >
        {initials}
      </div>
    );
  }
  if (avatarUrl === 'preset:amber') {
    return (
      <div
        className={`${SIZE_MAP[size]} rounded-full bg-amber-600 text-white font-display font-bold flex items-center justify-center shrink-0 select-none`}
      >
        {initials}
      </div>
    );
  }

  if (!avatarUrl || imgError) {
    return (
      <div
        className={`${SIZE_MAP[size]} rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-display font-semibold flex items-center justify-center shrink-0`}
      >
        {initials || <User className="w-4 h-4" />}
      </div>
    );
  }

  return (
    <img
      src={avatarUrl}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`${SIZE_MAP[size]} rounded-full object-cover shrink-0 bg-slate-200 dark:bg-slate-800`}
    />
  );
};
