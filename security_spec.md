# Kahaf Security Specification

## 1. Data Invariants
1. **Verified Identity**: Every read and write requires an authenticated Firebase user with `request.auth.token.email_verified == true`.
2. **PII Isolation**: `/members/{memberId}` stores only non-PII public fields (`uid`, `displayName`, `bio`, `joinedAt`, `updatedAt`); email addresses are never written to Firestore.
3. **Authorship Integrity**: `authorId` on posts and comments, `uid` on members, and `userId` on likes must strictly match `request.auth.uid` on creation and remain immutable on updates.
4. **Atomic Like Synchronization**: Creating or deleting `/postLikes/{postId}_{userId}` must atomically increment or decrement `likesCount` by exactly `1` on `/posts/{postId}` (checked via `existsAfter`/`getAfter`), unless the parent post is being deleted simultaneously.
5. **Atomic Comment Synchronization**: Creating or deleting `/posts/{postId}/comments/{commentId}` must atomically increment or decrement `commentsCount` by exactly `1` on `/posts/{postId}` and record `lastCommentId == commentId` (checked via `existsAfter`/`getAfter`).
6. **Temporal Integrity**: `createdAt`, `joinedAt`, and `updatedAt` must equal `request.time` at creation/update and creation timestamps must never mutate.
7. **Volumetric & ID Guards**: Every document ID must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`, every string has explicit `.size()` bounds, and list queries require bounded limits (`request.query.limit <= MAX`).
8. **Reel URL Integrity**: `/reels/{reelId}` enforces either `https://(www.)?instagram.com/(reel|reels|p)/<shortcode>` URLs or `/api/reels/media/<hex24>.(mp4|webm|mov)` uploaded media paths, immutable ownership (`authorId == request.auth.uid`), and author-only deletion.
9. **Reel Reactions & Comments**: `/reels/{reelId}/reactions/{userId}` restricts document ID and `userId` to `request.auth.uid`, constrains `type` to `['love', 'care', 'like', 'haha', 'angry', 'sad']`, and requires parent `/reels/{reelId}` existence; `/reels/{reelId}/comments/{commentId}` enforces `authorId == request.auth.uid`, immutable content, and parent Reel existence.
10. **Feed Media & Stories**: Optional post attachments and `/stories/{storyId}` documents restrict `mediaUrl` to `/api/feed/media/<hex24>.(jpg|png|webp|gif|mp4|webm|mov)`, `mediaType` to `['image', 'video']`, authorship to `request.auth.uid`, and deletion to the author.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Post Read**: `GET /posts` with `auth == null`.
2. **Unverified Email Post Create**: `CREATE /posts/p1` with `email_verified: false`.
3. **Identity Spoofing on Post**: `CREATE /posts/p1` with `authorId: "victim_uid"` while signed in as `"attacker_uid"`.
4. **Shadow Ghost Field on Post**: `CREATE /posts/p1` including `isVerified: true` or `role: "admin"`.
5. **Initial Like Inflation**: `CREATE /posts/p1` with `likesCount: 999` instead of `0`.
6. **Delete Another Member's Post**: `DELETE /posts/p1` where `existing().authorId != request.auth.uid`.
7. **Orphaned Like Counter Bump**: `UPDATE /posts/p1` setting `likesCount: existing().likesCount + 1` without creating `/postLikes/p1_{uid}` in the same batch.
8. **Double Like / Non-Deterministic Like ID**: `CREATE /postLikes/arbitrary_id` not matching `{postId}_{request.auth.uid}`.
9. **Orphaned Comment Counter Bump**: `UPDATE /posts/p1` setting `commentsCount: existing().commentsCount + 1` without creating `/posts/p1/comments/{lastCommentId}` in the same batch.
10. **Delete Another Member's Comment**: `DELETE /posts/p1/comments/c1` where `existing().authorId != request.auth.uid`.
11. **ID Poisoning**: `CREATE /posts/invalid$id!withSpaces` or 200-char ID.
12. **Unbounded Feed Scrape**: `LIST /posts` without a `limit` or with `limit > 50`, or `LIST /postLikes` querying another user's `userId`.
13. **Unsafe Non-Instagram Reel URL**: `CREATE /reels/r1` with `reelUrl: "javascript:alert(1)"` or non-Instagram domain.
