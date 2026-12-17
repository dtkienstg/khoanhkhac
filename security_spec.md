# Lumina Firestore Security Specification

## 1. Data Invariants
1. Public visitors can only read (`get` / `list`) documents in `/moments/{momentId}` where `resource.data.isPublished == true`.
2. Only verified Admins (`request.auth != null && request.auth.token.email_verified == true && (request.auth.token.email == "kienm3525002@gstudent.ctu.edu.vn" || exists(/databases/$(database)/documents/admins/$(request.auth.uid)))`) can create, update, or delete `/moments/{momentId}` and `/moments/{momentId}/comments/{commentId}`.
3. Document IDs (`momentId`, `commentId`, `adminId`) must match `^[a-zA-Z0-9_\-]+$` with length `1..128`.
4. All creates enforce `createdAt == request.time`, `updatedAt == request.time`, and `authorUid == request.auth.uid`.
5. Updates enforce immutable `id`, `authorUid`, and `createdAt`, plus `updatedAt == request.time` and explicit `affectedKeys().hasOnly(...)`.
6. `/admins/{adminId}` cannot be created or modified by non-admin clients, preventing self-assigned privilege escalation.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated `create` on `/moments/m1`.
2. Non-admin signed-in user `create` on `/moments/m1`.
3. Non-admin signed-in user `update` on `/moments/m1` changing `caption`.
4. Non-admin signed-in user `delete` on `/moments/m1`.
5. Unauthenticated `list` on `/moments` without `where("isPublished", "==", true)`.
6. Admin `create` on `/moments/m1` with shadow field `{ isVerified: true }`.
7. Admin `create` on `/moments/m1` with spoofed `authorUid: "someone_else"`.
8. Admin `create` on `/moments/m1` with client-forged `createdAt` not equal to `request.time`.
9. Admin `create` on `/moments/m1` with oversized `caption` (> 1000 chars).
10. Admin `create` on `/moments/m1` with > 10 `hashtags`.
11. Unverified email (`email_verified: false`) attempting admin write on `/moments/m1`.
12. Any non-admin user attempting to write `/admins/{uid}` to grant themselves admin privileges.
