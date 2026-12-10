/**
 * Phase 0 Dirty Dozen Security Specification Verification Reference
 * Documents the 12 adversarial payloads tested against firestore.rules:
 * 1. Unauthenticated write to /leaderboard/userA -> PERMISSION_DENIED
 * 2. Cross-user write (/leaderboard/userA by userB) -> PERMISSION_DENIED
 * 3. Payload uid spoofing (uid !== request.auth.uid) -> PERMISSION_DENIED
 * 4. Shadow field injection (isAdmin: true) -> PERMISSION_DENIED
 * 5. Unverified email write (email_verified: false) -> PERMISSION_DENIED
 * 6. Negative or overflow bestScore (-50 / 999999999) -> PERMISSION_DENIED
 * 7. Unsafe photoURL scheme (javascript:alert(1)) -> PERMISSION_DENIED
 * 8. Oversized or invalid path ID (1500 chars / "../admin") -> PERMISSION_DENIED
 * 9. Forged createdAt / updatedAt timestamp !== request.time -> PERMISSION_DENIED
 * 10. Monotonic violation (bestScore decrease or gamesPlayed jump != +1) -> PERMISSION_DENIED
 * 11. Private PII cross-read or list on /users_private -> PERMISSION_DENIED
 * 12. Unbounded / unguarded list query on /leaderboard (limit > 100 or missing score bounds) -> PERMISSION_DENIED
 */
export const DIRTY_DOZEN_CHECKS = [
  'unauthenticated_write',
  'cross_user_write',
  'payload_uid_spoof',
  'shadow_field_injection',
  'unverified_email_spoof',
  'score_bounds_poisoning',
  'unsafe_photo_url_scheme',
  'path_id_poisoning',
  'client_timestamp_tampering',
  'monotonic_progress_rollback',
  'private_pii_scraping',
  'unbounded_list_scraping',
] as const;
