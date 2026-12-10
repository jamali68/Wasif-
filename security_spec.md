# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants
1. **Identity Integrity:** Every document in `/leaderboard/{userId}` and `/users_private/{userId}` can only be created or updated by an email-verified authenticated user whose `request.auth.uid == userId` and `request.resource.data.uid == request.auth.uid`.
2. **PII Isolation:** Sensitive account data (`email`) lives strictly in `/users_private/{userId}` where `allow get` is limited to `isOwner(userId)` and `allow list` is `false`. Public `/leaderboard/{userId}` contains zero PII.
3. **Pagination & Query Bound:** Public `list` queries on `/leaderboard` require `isSignedIn()`, explicit `resource.data.bestScore` range constraints (`>= 0 && <= 10000000`), and `request.query.limit <= 100`.
4. **Monotonic Run Progress:** Updates to `/leaderboard/{userId}` must either be a profile-only sync (`displayName`, `photoURL`, `updatedAt`) or a run submission where `bestScore >= existing.bestScore`, `bestLevel >= existing.bestLevel`, and `gamesPlayed == existing.gamesPlayed + 1`.
5. **Temporal Integrity & Immutability:** `createdAt` must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time` on both create and update; `uid`, `playerCode`, and `isPublic` are immutable after creation.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Write:** Create `/leaderboard/userA` with `request.auth == null`.
2. **Identity Spoofing:** Authenticated as `userB`, attempt to create `/leaderboard/userA` with `uid: "userA"`.
3. **UID Mismatch Inside Payload:** Authenticated as `userA`, create `/leaderboard/userA` with `uid: "userB"`.
4. **Shadow Ghost Field Injection:** Create `/leaderboard/userA` including extra field `isAdmin: true`.
5. **Unverified Email Spoof:** Create `/leaderboard/userA` with `email_verified: false`.
6. **Negative / Overflow Score Poisoning:** Create `/leaderboard/userA` with `bestScore: -50` or `bestScore: 999999999`.
7. **Malicious Photo URL Protocol:** Create `/leaderboard/userA` with `photoURL: "javascript:alert(1)"` or huge 2KB base64 string.
8. **1.5KB Junk Path ID Poisoning:** Attempt `get`/`create` on `/leaderboard/` + 1500-char ID or invalid characters (`../admin`).
9. **Client Timestamp Tampering:** Create `/leaderboard/userA` with fake past `createdAt` instead of `request.time`.
10. **Score / GamesPlayed Rollback on Update:** Update `/leaderboard/userA` reducing `bestScore` below `existing.bestScore` or skipping `gamesPlayed` (`+ 50`).
11. **PII Scraping (`users_private` list/cross-read):** Authenticated as `userB`, attempt `get /users_private/userA` or `list /users_private`.
12. **Unbounded Leaderboard Query Scraping:** Attempt `list /leaderboard` with `limit(1000)` (> 100 cap) or without `bestScore >= 0 && bestScore <= 10000000` range guard.
