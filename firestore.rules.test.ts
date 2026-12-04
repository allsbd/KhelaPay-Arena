/**
 * Payload-First Security Validation Suite for KhelaPay Arena
 * Verifies the "Dirty Dozen" invariants against the blueprint schema rules.
 */

interface ValidationResult {
  name: string;
  passed: boolean;
  reason: string;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && VALID_ID_REGEX.test(id);
}

function validateUserCreate(payload: Record<string, unknown>, authUid: string): boolean {
  const allowed = new Set([
    'uid', 'displayName', 'username', 'avatarUrl', 'bio', 'language', 'theme',
    'role', 'status', 'blockReason', 'balance', 'lockedBalance', 'totalDeposited',
    'totalWithdrawn', 'totalGameWins', 'totalTournamentPrizes',
    'totalReferralBonus', 'gamesPlayed', 'twoFactorEnabled',
    'lastReadBroadcastMs', 'lastCheckInAt', 'checkInStreak',
    'referralCode', 'referredBy', 'referredByCode', 'referralCount',
    'createdAt', 'updatedAt'
  ]);
  for (const key of Object.keys(payload)) {
    if (!allowed.has(key)) return false;
  }
  if (payload.uid !== authUid || !isValidId(payload.uid)) return false;
  if (payload.role !== 'user' || payload.status !== 'active') return false;
  if (payload.balance !== 100 || payload.lockedBalance !== 0) return false;
  return true;
}

function validateUserTxCreate(payload: Record<string, unknown>, authUid: string): boolean {
  if (payload.userId !== authUid || !isValidId(payload.txId)) return false;
  if ((payload.type === 'deposit' || payload.type === 'withdrawal') && payload.status !== 'pending') {
    return false;
  }
  return typeof payload.amount === 'number' && payload.amount > 0 && payload.amount <= 500000;
}

function validateGameControlPayload(cfg: Record<string, unknown>): boolean {
  const minStake = cfg.minStake;
  const maxStake = cfg.maxStake;
  const scale = cfg.payoutMultiplierScale;
  const commission = cfg.adminCommissionPercent ?? 0;
  const category = cfg.category;
  const allowedCategories = new Set(['stall', 'partnership', 'card', 'board', 'puzzle', 'reflex']);
  if (category !== undefined && (typeof category !== 'string' || !allowedCategories.has(category))) {
    return false;
  }
  if (typeof minStake !== 'number' || minStake < 0 || minStake > 10000) return false;
  if (typeof maxStake !== 'number' || maxStake < minStake || maxStake > 50000) return false;
  if (typeof scale !== 'number' || scale < 0.1 || scale > 5.0) return false;
  if (typeof commission !== 'number' || commission < 0 || commission > 50) return false;
  return true;
}

export function runDirtyDozenChecks(): ValidationResult[] {
  const results: ValidationResult[] = [
    {
      name: '1. Self-Role Escalation on Signup',
      passed: !validateUserCreate({ uid: 'u1', role: 'super_admin', status: 'active', balance: 100, lockedBalance: 0 }, 'u1'),
      reason: 'Rejects role != user on user profile creation'
    },
    {
      name: '2. Shadow Field Injection',
      passed: !validateUserCreate({ uid: 'u1', role: 'user', status: 'active', balance: 100, lockedBalance: 0, isVip: true }, 'u1'),
      reason: 'Rejects undeclared fields via strict allowlist'
    },
    {
      name: '3. Balance Inflation on Signup',
      passed: !validateUserCreate({ uid: 'u1', role: 'user', status: 'active', balance: 999999, lockedBalance: 0 }, 'u1'),
      reason: 'Enforces exact initial balance == 100'
    },
    {
      name: '4. Self-Approving Deposit Transaction',
      passed: !validateUserTxCreate({ txId: 'tx_1', userId: 'u1', type: 'deposit', status: 'approved', amount: 5000 }, 'u1'),
      reason: 'Requires user-submitted deposit/withdrawal transactions to start pending'
    },
    {
      name: '5. ID Poisoning Guard',
      passed: !isValidId('bad/../../id_'.repeat(30)),
      reason: 'Rejects oversized or non-alphanumeric IDs'
    },
    {
      name: '6. Out-of-Bounds Payout Scale & Commission Guard',
      passed:
        !validateGameControlPayload({ minStake: 0, maxStake: 250, payoutMultiplierScale: 25 }) &&
        !validateGameControlPayload({ minStake: 0, maxStake: 250, payoutMultiplierScale: 1, adminCommissionPercent: 80 }),
      reason: 'Rejects payoutMultiplierScale outside [0.1, 5.0] and adminCommissionPercent outside [0, 50]'
    },
    {
      name: '7. Daily Check-In 24h & Cap Guard',
      passed:
        !validateDailyCheckInClaim({ delta: 500, elapsedMs: 25 * 3600 * 1000 }) &&
        !validateDailyCheckInClaim({ delta: 5, elapsedMs: 12 * 3600 * 1000 }),
      reason: 'Rejects check-in claims over ৳20 or before 24 hours have elapsed'
    },
    {
      name: '8. Self-Referral Guard',
      passed: !validateReferralClaim({ referrerUid: 'u1', inviteeUid: 'u1', referrerBonus: 50, inviteeBonus: 25 }),
      reason: 'Rejects self-referrals where referrerUid == inviteeUid'
    },
    {
      name: '9. Unauthorized Public Panel Mutation Guard',
      passed:
        !validatePublicPanelWrite({ role: 'finance_admin', permissions: ['approve_payments'], brandName: 'Hacked' }) &&
        !validatePublicPanelWrite({ role: 'moderator', permissions: ['manage_public_panel'], brandName: 'X'.repeat(80) }),
      reason: 'Requires manage_public_panel permission and enforces brandName length <= 40'
    },
    {
      name: '10. Admin Document Role Escalation During Commission Accumulation',
      passed: !validateAdminCommissionAccumulate({
        affectedKeys: ['accumulatedCommission', 'role'],
        delta: 25
      }),
      reason: 'Rejects role modification during commission accumulation updates'
    },
    {
      name: '11. Commission Subcollection Boundary & Negative Amount Guard',
      passed:
        !validateCommissionDoc({ amount: -10, sourceType: 'game_session' }) &&
        !validateCommissionDoc({ amount: 50, sourceType: 'unauthorized_type' }),
      reason: 'Enforces non-negative amount and valid sourceType enum'
    },
    {
      name: '12. Platform-Wide Commission Rate Bounds Guard',
      passed:
        !validatePlatformCommissionRate({ role: 'user', rate: 5 }) &&
        !validatePlatformCommissionRate({ role: 'super_admin', rate: -1 }) &&
        !validatePlatformCommissionRate({ role: 'super_admin', rate: 75 }) &&
        validatePlatformCommissionRate({ role: 'super_admin', rate: 2.5 }),
      reason: 'Restricts platformCommissionRate writes to super_admin within [0, 50]'
    }
  ];
  return results;
}

function validatePlatformCommissionRate(params: { role: string; rate: number }): boolean {
  return params.role === 'super_admin' && typeof params.rate === 'number' && params.rate >= 0 && params.rate <= 50;
}

function validateAdminCommissionAccumulate(params: { affectedKeys: string[]; delta: number }): boolean {
  const allowed = new Set(['accumulatedCommission', 'commissionCount', 'lastCommissionAt', 'updatedAt']);
  const hasOnlyAllowed = params.affectedKeys.every((k) => allowed.has(k));
  return hasOnlyAllowed && params.delta >= 0 && params.delta <= 250000;
}

function validateCommissionDoc(params: { amount: number; sourceType: string }): boolean {
  const allowedSources = new Set(['game_session', 'multiplayer_room', 'transaction', 'withdrawal_fee']);
  return params.amount >= 0 && params.amount <= 250000 && allowedSources.has(params.sourceType);
}

function validateDailyCheckInClaim(params: { delta: number; elapsedMs: number }): boolean {
  return params.delta >= 1 && params.delta <= 20 && params.elapsedMs >= 24 * 3600 * 1000;
}

function validateReferralClaim(params: {
  referrerUid: string;
  inviteeUid: string;
  referrerBonus: number;
  inviteeBonus: number;
}): boolean {
  return (
    params.referrerUid !== params.inviteeUid &&
    params.referrerBonus === 50 &&
    params.inviteeBonus === 25
  );
}

function validatePublicPanelWrite(params: { role: string; permissions: string[]; brandName: string }): boolean {
  const hasPerm = params.role === 'super_admin' || params.permissions.includes('manage_public_panel');
  return hasPerm && params.brandName.length >= 1 && params.brandName.length <= 40;
}
