# Security Specification — Kỷ Yếu Lớp 10A2

## 1. Data Invariants
1. **Verified Identity Gate**: Every write requires `request.auth != null && request.auth.token.email_verified == true`.
2. **PII & Private Isolation**: User preferences (`users/{userId}/private/settings`) and 2FA TOTP secrets (`users/{userId}/private/security`) are strictly isolated to `request.auth.uid == userId`. Class member directory records (`members/{memberId}`) contain zero PII (no email, phone, or home address).
3. **RBAC Privilege Integrity**: Only bootstrapped admin (`tailieucuaphuong1612@gmail.com` with `email_verified == true`) or verified `/admins/{uid}` documents may moderate other users' content, manage member roles, or delete/manage `/admins/{adminId}`. Regular users cannot self-assign admin status.
4. **Master Gate Relational Sync**:
   - `/posts/{postId}/comments/{commentId}` and `/posts/{postId}/likes/{likeUserId}` verify parent `/posts/{postId}` exists on create/get/delete.
   - `/members/{memberId}/guestbook/{noteId}` verifies parent `/members/{memberId}` exists on create/get/delete.
   - `/albums/{albumId}` verifies referenced `/members/$(incoming().memberId)` exists on create.
5. **Temporal Integrity & Immutability**: `createdAt == request.time` on create; `updatedAt == request.time` and `createdAt == existing().createdAt` on update; `authorId`/`ownerId`/`createdBy` are immutable after create.
6. **Volumetric & Array Guards**: Every string has strict `.size()` caps; `tags` list is bounded `<= 8` items; `recoveryCodeHashes` is bounded `<= 10` items; all document IDs validated by `^[a-zA-Z0-9_\-]+$`.
7. **Secure List Queries**: Every `allow list` explicitly evaluates `resource.data` without `get()` or `exists()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Spoof**: Write to `/posts/post1` where `token.email == 'tailieucuaphuong1612@gmail.com'` but `token.email_verified == false` -> DENIED.
2. **Self-Admin Escalation**: Regular user creates `/admins/{theirUid}` -> DENIED.
3. **Shadow Field Injection**: Create `/posts/post1` with extra ghost field `isAdminApproved: true` -> DENIED (`hasOnly`).
4. **Identity Spoofing on Post**: User A creates `/posts/post1` with `authorId: 'userB'` -> DENIED.
5. **Cross-User 2FA Secret Theft**: User B reads `/users/userA/private/security` -> DENIED.
6. **Cross-User Settings Tampering**: User B updates `/users/userA/private/settings` -> DENIED.
7. **Client Timestamp Forgery**: Create `/posts/post1` with `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> DENIED.
8. **Immutable Author Hijack on Update**: Update `/posts/post1` changing `authorId` -> DENIED.
9. **Unauthorized Moderation**: Non-admin user updates another user's post `status` to `'hidden'` -> DENIED.
10. **Orphaned Comment Write**: Create `/posts/nonexistent_post/comments/c1` -> DENIED (Master Gate `exists`).
11. **Oversized ID Poisoning**: Write document with 200-char ID or invalid characters `../admin` -> DENIED (`isValidId`).
12. **Array Overflow / Value Poisoning**: Create `/posts/post1` with 25 tags or non-string tag / non-number `likesCount` -> DENIED.
