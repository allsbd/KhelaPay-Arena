import { Language } from '../types';

export function getLocale(lang: Language): 'bn-BD' | 'en-US' {
  return lang === 'bn' ? 'bn-BD' : 'en-US';
}

export function formatCurrencyBdt(
  amount: number,
  lang: Language,
  options?: {
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
  }
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const locale = getLocale(lang);
  const minimumFractionDigits = options?.minimumFractionDigits ?? 2;
  const maximumFractionDigits = options?.maximumFractionDigits ?? 2;

  const formattedNumber = new Intl.NumberFormat(locale, {
    minimumFractionDigits,
    maximumFractionDigits
  }).format(safe);

  return `৳${formattedNumber}`;
}

export function formatCompactBdt(value: number, lang: Language): string {
  const safe = Number.isFinite(value) ? value : 0;
  const locale = getLocale(lang);
  if (Math.abs(safe) >= 1_000_000) {
    const num = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    }).format(safe / 1_000_000);
    return `৳${num}M`;
  }
  if (Math.abs(safe) >= 1_000) {
    const decimals = Math.abs(safe) >= 10_000 ? 0 : 1;
    const num = new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(safe / 1_000);
    return `৳${num}k`;
  }
  const rounded = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0
  }).format(Math.round(safe));
  return `৳${rounded}`;
}

export function formatLocalizedDate(
  dateInput: Date | number | string,
  lang: Language,
  variant: 'short' | 'medium' | 'full' | 'datetime' | 'time' = 'full'
): string {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  const locale = getLocale(lang);

  if (variant === 'short') {
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric'
    }).format(date);
  }
  if (variant === 'medium') {
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).format(date);
  }
  if (variant === 'time') {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(date);
  }
  if (variant === 'datetime') {
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  }
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  }).format(date);
}

export function formatRelativeTimeAgo(
  timestampMs: number,
  nowMs: number,
  lang: Language
): string {
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  const locale = getLocale(lang);

  if (diffSec < 5) {
    return lang === 'bn' ? 'এইমাত্র' : 'just now';
  }
  if (diffSec < 60) {
    const val = diffSec.toLocaleString(locale);
    return lang === 'bn' ? `${val} সেকেন্ড আগে` : `${val}s ago`;
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    const val = diffMin.toLocaleString(locale);
    return lang === 'bn' ? `${val} মিনিট আগে` : `${val}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  const val = diffHr.toLocaleString(locale);
  return lang === 'bn' ? `${val} ঘণ্টা আগে` : `${val}h ago`;
}
