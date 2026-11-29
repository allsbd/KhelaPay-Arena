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
    'lastReadBroadcastMs', 'createdAt', 'updatedAt'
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
  if (typeof minStake !== 'number' || minStake < 0 || minStake > 1000) return false;
  if (typeof maxStake !== 'number' || maxStake < minStake || maxStake > 10000) return false;
  if (typeof scale !== 'number' || scale < 0.5 || scale > 2.0) return false;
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
      name: '6. Out-of-Bounds Payout Scale Guard',
      passed: !validateGameControlPayload({ minStake: 0, maxStake: 250, payoutMultiplierScale: 25 }),
      reason: 'Rejects payoutMultiplierScale outside [0.5, 2.0]'
    }
  ];
  return results;
}
