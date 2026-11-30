import { AdminRecord, ReferralRecord, Tournament, TransactionRecord, UserPrivateInfo, UserProfile } from '../types';

const OFFLINE_CACHE_KEY = 'khelapay_offline_cache_v1';

export interface SerializedTimestamp {
  __tsMillis: number;
}

export interface OfflineSnapshot {
  uid: string;
  userProfile: UserProfile;
  privateInfo: UserPrivateInfo;
  adminRecord: AdminRecord | null;
  transactions: TransactionRecord[];
  tournaments: Tournament[];
  referrals?: ReferralRecord[];
  lastSyncedAt: number;
}

export function extractTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof ts === 'object') {
    const obj = ts as Record<string, unknown>;
    if (typeof obj.__tsMillis === 'number') return obj.__tsMillis;
    if (typeof obj.toMillis === 'function') {
      return (obj as { toMillis: () => number }).toMillis();
    }
    if (typeof obj.seconds === 'number') {
      return obj.seconds * 1000;
    }
  }
  return 0;
}

export function formatTimestamp(ts: unknown): string {
  const ms = extractTimestampMillis(ts);
  if (ms > 0) {
    return new Date(ms).toLocaleString();
  }
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    return (ts as { toDate: () => Date }).toDate().toLocaleString();
  }
  return ts ? String(ts) : '—';
}

function serializeTimestampField(val: unknown): unknown {
  const ms = extractTimestampMillis(val);
  if (ms > 0) {
    return { __tsMillis: ms } satisfies SerializedTimestamp;
  }
  return undefined;
}

function sanitizeProfile(profile: UserProfile): UserProfile {
  return {
    ...profile,
    lastCheckInAt: serializeTimestampField(profile.lastCheckInAt),
    createdAt: serializeTimestampField(profile.createdAt),
    updatedAt: serializeTimestampField(profile.updatedAt)
  };
}

function sanitizePrivateInfo(info: UserPrivateInfo): UserPrivateInfo {
  // Omit raw 2FA secrets and backup codes from localStorage snapshot for security
  return {
    uid: info.uid,
    email: info.email,
    bkashNumber: info.bkashNumber || '',
    nagadNumber: info.nagadNumber || '',
    rocketNumber: info.rocketNumber || '',
    twoFactorEnabled: Boolean(info.twoFactorEnabled),
    updatedAt: serializeTimestampField(info.updatedAt)
  };
}

function sanitizeTransactions(txs: TransactionRecord[]): TransactionRecord[] {
  return txs.slice(0, 150).map((tx) => ({
    ...tx,
    createdAt: serializeTimestampField(tx.createdAt),
    updatedAt: serializeTimestampField(tx.updatedAt)
  }));
}

function sanitizeTournaments(cups: Tournament[]): Tournament[] {
  return cups.slice(0, 30).map((cup) => ({
    ...cup,
    createdAt: serializeTimestampField(cup.createdAt),
    updatedAt: serializeTimestampField(cup.updatedAt)
  }));
}

function sanitizeReferrals(items: ReferralRecord[] = []): ReferralRecord[] {
  return items.slice(0, 50).map((item) => ({
    ...item,
    createdAt: serializeTimestampField(item.createdAt)
  }));
}

export function saveOfflineSnapshot(params: {
  uid: string;
  userProfile: UserProfile;
  privateInfo: UserPrivateInfo;
  adminRecord: AdminRecord | null;
  transactions: TransactionRecord[];
  tournaments: Tournament[];
  referrals?: ReferralRecord[];
}): number {
  const now = Date.now();
  try {
    const payload: OfflineSnapshot = {
      uid: params.uid,
      userProfile: sanitizeProfile(params.userProfile),
      privateInfo: sanitizePrivateInfo(params.privateInfo),
      adminRecord: params.adminRecord
        ? {
            ...params.adminRecord,
            createdAt: serializeTimestampField(params.adminRecord.createdAt),
            updatedAt: serializeTimestampField(params.adminRecord.updatedAt)
          }
        : null,
      transactions: sanitizeTransactions(params.transactions),
      tournaments: sanitizeTournaments(params.tournaments),
      referrals: sanitizeReferrals(params.referrals),
      lastSyncedAt: now
    };
    localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  return now;
}

export function getOfflineSnapshot(expectedUid?: string): OfflineSnapshot | null {
  try {
    const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineSnapshot;
    if (!parsed || !parsed.uid || !parsed.userProfile || !parsed.privateInfo) {
      return null;
    }
    if (expectedUid && parsed.uid !== expectedUid) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearOfflineSnapshot(): void {
  try {
    localStorage.removeItem(OFFLINE_CACHE_KEY);
  } catch {
    // Ignore
  }
}
