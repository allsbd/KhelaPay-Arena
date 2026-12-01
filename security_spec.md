# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Identity & Role Integrity**: A user document in `/users/{userId}` cannot be created with `role != 'user'` or `status != 'active'`. Only a verified `super_admin` (or bootstrapped admin `allservicebd1178@gmail.com`) can modify `role`, `status`, `blockReason`, or `/admins/{adminId}`.
2. **PII Isolation**: User email, bound bKash/Nagad/Rocket numbers, and 2FA TOTP secrets are isolated in `/users/{userId}/private/info` and readable/writable only by the owner or verified admins.
3. **Financial Ledger Integrity**: Deposit and withdrawal transactions created by users must start with `status == 'pending'`, `userId == request.auth.uid`, and `createdAt == request.time`. Users cannot self-approve pending deposits/withdrawals; only `finance_admin` or `super_admin` (verified admin) can transition `pending -> approved | rejected`.
4. **Terminal State Locking**: Once a transaction reaches `approved`, `rejected`, or `completed`, non-admin writes are completely blocked.
5. **Blocked User Enforcement**: Users with `status == 'blocked'` on `/users/{uid}` cannot create new game sessions, join tournaments, or submit withdrawals.
6. **Master Gate & Subcollections**: Tournament participants (`/tournaments/{tid}/participants/{uid}`) verify parent tournament existence (`exists()`), and support messages verify ownership of `/supportTickets/{ticketId}` (`get()`).
7. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`size <= 128`), and `createdAt`/`updatedAt` strictly equal `request.time`.
8. **Admin Game Controls & Commission Integrity**: `/systemConfig/gameSettings` is publicly readable (`allow get`) and writable only by verified `super_admin` or admins holding `manage_games` permission, enforcing strict stake limits (`0 <= minStake <= 10000`, `minStake <= maxStake <= 50000`), payout multiplier scale (`0.1 <= payoutMultiplierScale <= 5.0`), admin commission (`0 <= adminCommissionPercent <= 50`, `commissionMode in ['on_profit', 'on_win_payout', 'on_stake']`), and bounded customization strings across all 11 games.
9. **24-Hour Daily Check-In Integrity**: Claiming the daily check-in bonus requires `lastCheckInAt == request.time`, `request.time >= existing().lastCheckInAt + duration.value(24, 'h')`, `<= ৳20` reward delta, and atomic `getAfter()` pairing with the `checkin_*` bonus transaction record.
10. **Refer-a-Friend Atomicity & Anti-Abuse**: Referral codes in `/referralCodes/{code}` are immutable and readable by exact `get` only; `/referrals/{inviteeUid}` enforces one attribution per invitee, blocks self-referrals (`referrerUid != inviteeUid`), and atomically validates referrer (`+৳50`) and invitee (`+৳25`) balance/ledger updates via `existsAfter`/`getAfter`.
11. **Public Panel Governance**: `/systemConfig/publicSettings` contains zero PII, is readable via single-document `allow get: if true;` (listing forbidden), and is writable only by verified `super_admin` or admins granted the `manage_public_panel` permission, with strict field allowlists, string length caps, and bounded `tournamentHighlights` array checks.
12. **Admin Accumulated Commission & Subcollection Integrity**: The admin document `/admins/{adminId}` tracks `accumulatedCommission`, `commissionCount`, and `lastCommissionAt`. Any update by regular users is restricted strictly to commission accumulation (`affectedKeys().hasOnly(['accumulatedCommission', 'commissionCount', 'lastCommissionAt', 'updatedAt'])`), while RBAC fields `role`, `permissions`, `uid`, `email` remain immutable. The subcollection `/admins/{adminId}/commissions/{commissionId}` records immutable audit entries (`allow update, delete: if false;`) where `amount >= 0`, `sourceType` is an allowed enum, and user is either admin or the participating user.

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
14. **Early Daily Check-In Replay / Overclaim**: `UPDATE /users/{uid}` claiming check-in within 24 hours or adding `৳500` instead of `<= ৳20` -> DENIED.
15. **Self-Referral & Duplicate Referral Replay**: `CREATE /referrals/{uid}` with `referrerUid == uid` or claiming twice -> DENIED (`referrerUid != inviteeUid` and `!exists(/referrals/{uid})`).
16. **Unauthorized Public Panel Defacement**: `UPDATE /systemConfig/publicSettings` by standard user or admin lacking `manage_public_panel`, or injecting oversized strings/extra fields -> DENIED (`canManagePublicPanel()` and `isValidPublicPanelSettings()` required).
17. **Admin Document Role Tampering During Commission Write**: `UPDATE /admins/{adminId}` attempting to change `role: 'super_admin'` or `permissions` while passing commission fields -> DENIED (`affectedKeys().hasOnly(['accumulatedCommission', 'commissionCount', 'lastCommissionAt', 'updatedAt'])`).
18. **Tampering with Commission Sub-collection Entry**: `UPDATE /admins/{adminId}/commissions/{cid}` or `DELETE` -> DENIED (sub-collection entries are strictly append-only immutable audit records).
