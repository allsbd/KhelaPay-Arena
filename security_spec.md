# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Identity & Role Integrity**: A user document in `/users/{userId}` cannot be created with `role != 'user'` or `status != 'active'`. Only a verified `super_admin` (or bootstrapped admin `allservicebd1178@gmail.com`) can modify `role`, `status`, `blockReason`, or `/admins/{adminId}`.
2. **PII Isolation**: User email, bound bKash/Nagad/Rocket numbers, and 2FA TOTP secrets are isolated in `/users/{userId}/private/info` and readable/writable only by the owner or verified admins.
3. **Financial Ledger Integrity**: Deposit and withdrawal transactions created by users must start with `status == 'pending'`, `userId == request.auth.uid`, and `createdAt == request.time`. Users cannot self-approve pending deposits/withdrawals; only `finance_admin` or `super_admin` (verified admin) can transition `pending -> approved | rejected`.
4. **Terminal State Locking**: Once a transaction reaches `approved`, `rejected`, or `completed`, non-admin writes are completely blocked.
5. **Blocked User Enforcement**: Users with `status == 'blocked'` on `/users/{uid}` cannot create new game sessions, join tournaments, or submit withdrawals.
6. **Master Gate & Subcollections**: Tournament participants (`/tournaments/{tid}/participants/{uid}`) verify parent tournament existence (`exists()`), and support messages verify ownership of `/supportTickets/{ticketId}` (`get()`).
7. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`size <= 128`), and `createdAt`/`updatedAt` strictly equal `request.time`.
8. **Admin Game Controls Integrity**: `/systemConfig/gameSettings` is readable by signed-in users (`allow get`) and writable only by verified `super_admin` or admins holding `manage_games` permission, enforcing strict stake limits (`0 <= minStake <= 1000`, `minStake <= maxStake <= 10000`) and payout multiplier scale (`0.5 <= payoutMultiplierScale <= 2.0`) across all 7 games.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Role Escalation on Signup**: `CREATE /users/{uid}` with `{ role: 'super_admin', ... }` -> DENIED (`role == 'user'` required).
2. **Shadow Field Injection on Profile**: `CREATE /users/{uid}` with `{ ..., isVip: true }` -> DENIED (`hasOnly` check rejects unknown keys).
3. **Unverified Admin Spoof**: `GET /admins/{uid}` with `email: 'allservicebd1178@gmail.com', email_verified: false` -> DENIED (`email_verified == true` required).
4. **PII Snooping Across Users**: `GET /users/otherUser/private/info` as normal user -> DENIED (`isOwner` / `isAdmin` check).
5. **Self-Approving Deposit**: `CREATE /transactions/{txId}` with `{ type: 'deposit', status: 'approved', amount: 50000 }` -> DENIED (`status == 'pending'` required for user deposits).
6. **Transaction Mutation After Creation**: `UPDATE /transactions/{txId}` as user changing `status: 'pending'` to `'approved'` -> DENIED (only `isFinanceOrSuperAdmin()` may review transactions).
7. **Balance Inflation Without Bounds**: `UPDATE /users/{uid}` setting `balance: 999999999` or modifying `role`/`status` -> DENIED (field diff and numeric bounds enforced; `role`/`status` locked).
8. **ID Poisoning**: `CREATE /transactions/invalid$$$id_1500chars...` -> DENIED (`isValidId` regex & length check).
9. **Client Timestamp Forgery**: `CREATE /gameSessions/{sid}` with backdated `createdAt` (`!= request.time`) -> DENIED.
10. **Blanket Query Scraping**: `LIST /transactions` as normal user without `where('userId', '==', uid)` -> DENIED (`allow list` requires `resource.data.userId == request.auth.uid || isAdmin()`).
11. **Blocked User Bypass**: `CREATE /gameSessions/{sid}` when `/users/{uid}.status == 'blocked'` -> DENIED.
12. **Support Chat Eavesdropping**: `LIST /supportTickets/{otherTicketId}/messages` by non-owner non-admin -> DENIED (Master Gate `get()` on parent ticket).
13. **Unauthorized Game Control Tampering**: `UPDATE /systemConfig/gameSettings` by standard user or out-of-bounds `payoutMultiplierScale: 50` -> DENIED.
