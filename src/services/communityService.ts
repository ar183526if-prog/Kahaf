import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  FeedMediaType,
  ReelReactionType,
  Topic,
} from '../types/community';

export function deriveDisplayName(user: User): string {
  const raw =
    user.displayName?.trim() ||
    user.email?.split('@')[0]?.trim() ||
    'Kahaf Member';
  return raw.slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
}

export async function ensureMemberProfile(user: User): Promise<void> {
  const memberPath = `members/${user.uid}`;
  const memberRef = doc(db, 'members', user.uid);
  const displayName = deriveDisplayName(user);

  try {
    const existingSnap = await getDoc(memberRef);
    if (!existingSnap.exists()) {
      await setDoc(memberRef, {
        uid: user.uid,
        displayName,
        bio: '',
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data();
      if (existingData.displayName !== displayName) {
        await updateDoc(memberRef, {
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, memberPath);
  }
}

export async function updateMemberBio(
  uid: string,
  displayName: string,
  bio: string
): Promise<void> {
  const sanitizedBio = bio.trim().slice(0, BLUEPRINT_LIMITS.BIO_MAX);
  const sanitizedName =
    displayName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Member';
  const memberPath = `members/${uid}`;

  try {
    await updateDoc(doc(db, 'members', uid), {
      displayName: sanitizedName,
      bio: sanitizedBio,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, memberPath);
  }
}

export function isUploadedFeedMediaPath(mediaUrl: string): boolean {
  return /^\/api\/feed\/media\/[a-f0-9]{24}\.(jpg|png|webp|gif|mp4|webm|mov)$/.test(
    mediaUrl
  );
}

export async function uploadFeedMedia(params: {
  file: File;
  idToken: string;
}): Promise<{ mediaId: string; mediaPath: string; mediaType: FeedMediaType }> {
  const res = await fetch('/api/feed/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.idToken}`,
      'Content-Type': params.file.type || 'application/octet-stream',
    },
    body: params.file,
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not upload media file.');
  }

  return (await res.json()) as {
    mediaId: string;
    mediaPath: string;
    mediaType: FeedMediaType;
  };
}

export async function createPost(params: {
  authorId: string;
  authorName: string;
  topic?: Topic;
  content: string;
  mediaUrl?: string;
  mediaType?: FeedMediaType;
}): Promise<string> {
  const cleanContent = params.content
    .trim()
    .slice(0, BLUEPRINT_LIMITS.POST_CONTENT_MAX);
  const hasValidMedia =
    Boolean(params.mediaUrl && params.mediaType) &&
    isUploadedFeedMediaPath(params.mediaUrl!);

  if (cleanContent.length < BLUEPRINT_LIMITS.POST_CONTENT_MIN && !hasValidMedia) {
    throw new Error('Write something or attach a photo/video before posting.');
  }

  const cleanAuthorName =
    params.authorName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
    'Member';

  const postRef = doc(collection(db, 'posts'));
  const postPath = `posts/${postRef.id}`;

  const payload: Record<string, unknown> = {
    authorId: params.authorId,
    authorName: cleanAuthorName,
    topic: params.topic || 'General',
    content: cleanContent,
    visibility: 'community',
    likesCount: 0,
    commentsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (hasValidMedia && params.mediaUrl && params.mediaType) {
    payload.mediaUrl = params.mediaUrl;
    payload.mediaType = params.mediaType;
  }

  try {
    await setDoc(postRef, payload);
    return postRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, postPath);
  }
}

export async function updatePost(params: {
  postId: string;
  topic?: Topic;
  content: string;
}): Promise<void> {
  const cleanContent = params.content
    .trim()
    .slice(0, BLUEPRINT_LIMITS.POST_CONTENT_MAX);
  if (cleanContent.length < BLUEPRINT_LIMITS.POST_CONTENT_MIN) {
    throw new Error('Post content cannot be empty.');
  }

  const postPath = `posts/${params.postId}`;
  try {
    await updateDoc(doc(db, 'posts', params.postId), {
      topic: params.topic || 'General',
      content: cleanContent,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, postPath);
  }
}

export async function deletePost(
  postId: string,
  mediaUrl?: string,
  idToken?: string
): Promise<void> {
  const postPath = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
    if (mediaUrl && isUploadedFeedMediaPath(mediaUrl) && idToken) {
      await fetch(mediaUrl, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      }).catch(() => undefined);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, postPath);
  }
}

export async function createStory(params: {
  authorId: string;
  authorName: string;
  mediaUrl: string;
  mediaType: FeedMediaType;
  caption: string;
}): Promise<string> {
  if (!isUploadedFeedMediaPath(params.mediaUrl)) {
    throw new Error('Invalid story media path.');
  }

  const cleanAuthorName =
    params.authorName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
    'Member';
  const cleanCaption = params.caption
    .trim()
    .slice(0, BLUEPRINT_LIMITS.STORY_CAPTION_MAX);

  const storyRef = doc(collection(db, 'stories'));
  const storyPath = `stories/${storyRef.id}`;

  try {
    await setDoc(storyRef, {
      authorId: params.authorId,
      authorName: cleanAuthorName,
      mediaUrl: params.mediaUrl,
      mediaType: params.mediaType,
      caption: cleanCaption,
      visibility: 'community',
      createdAt: serverTimestamp(),
    });
    return storyRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, storyPath);
  }
}

export async function deleteStory(
  storyId: string,
  mediaUrl?: string,
  idToken?: string
): Promise<void> {
  const storyPath = `stories/${storyId}`;
  try {
    await deleteDoc(doc(db, 'stories', storyId));
    if (mediaUrl && isUploadedFeedMediaPath(mediaUrl) && idToken) {
      await fetch(mediaUrl, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      }).catch(() => undefined);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, storyPath);
  }
}

export async function togglePostLike(params: {
  postId: string;
  userId: string;
  currentlyLiked: boolean;
}): Promise<void> {
  const likeId = `${params.postId}_${params.userId}`;
  const likeRef = doc(db, 'postLikes', likeId);
  const postRef = doc(db, 'posts', params.postId);
  const batch = writeBatch(db);

  if (params.currentlyLiked) {
    batch.delete(likeRef);
    batch.update(postRef, {
      likesCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(likeRef, {
      postId: params.postId,
      userId: params.userId,
      createdAt: serverTimestamp(),
    });
    batch.update(postRef, {
      likesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `postLikes/${likeId}`);
  }
}

export async function addComment(params: {
  postId: string;
  authorId: string;
  authorName: string;
  content: string;
}): Promise<string> {
  const cleanContent = params.content
    .trim()
    .slice(0, BLUEPRINT_LIMITS.COMMENT_CONTENT_MAX);
  if (cleanContent.length < BLUEPRINT_LIMITS.COMMENT_CONTENT_MIN) {
    throw new Error('Comment cannot be empty.');
  }

  const cleanAuthorName =
    params.authorName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
    'Member';

  const commentRef = doc(collection(db, 'posts', params.postId, 'comments'));
  const postRef = doc(db, 'posts', params.postId);
  const batch = writeBatch(db);

  batch.set(commentRef, {
    postId: params.postId,
    authorId: params.authorId,
    authorName: cleanAuthorName,
    content: cleanContent,
    createdAt: serverTimestamp(),
  });

  batch.update(postRef, {
    commentsCount: increment(1),
    lastCommentId: commentRef.id,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return commentRef.id;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `posts/${params.postId}/comments/${commentRef.id}`
    );
  }
}

export async function deleteComment(params: {
  postId: string;
  commentId: string;
}): Promise<void> {
  const commentRef = doc(
    db,
    'posts',
    params.postId,
    'comments',
    params.commentId
  );
  const postRef = doc(db, 'posts', params.postId);
  const batch = writeBatch(db);

  batch.delete(commentRef);
  batch.update(postRef, {
    commentsCount: increment(-1),
    lastCommentId: params.commentId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `posts/${params.postId}/comments/${params.commentId}`
    );
  }
}

export function parseInstagramReelUrl(
  rawUrl: string
): { canonicalUrl: string; shortcode: string } | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const normalizedInput = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(normalizedInput);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const hostname = parsed.hostname.toLowerCase();
    if (hostname !== 'instagram.com' && hostname !== 'www.instagram.com') {
      return null;
    }
    const match = parsed.pathname.match(
      /^\/(?:[a-zA-Z0-9._]+\/)?(reel|reels|p)\/([a-zA-Z0-9_-]{4,64})\/?$/
    );
    if (!match) return null;

    const kind = match[1];
    const shortcode = match[2];
    const canonicalUrl = `https://www.instagram.com/${kind}/${shortcode}/`;
    if (canonicalUrl.length > BLUEPRINT_LIMITS.REEL_URL_MAX) return null;

    return { canonicalUrl, shortcode };
  } catch {
    return null;
  }
}

export function isUploadedReelPath(reelUrl: string): boolean {
  return /^\/api\/reels\/media\/[a-f0-9]{24}\.(mp4|webm|mov)$/.test(reelUrl);
}

export async function createReel(params: {
  authorId: string;
  authorName: string;
  rawUrl: string;
  caption: string;
}): Promise<string> {
  const parsed = parseInstagramReelUrl(params.rawUrl);
  if (!parsed) {
    throw new Error(
      'Enter a valid Instagram Reel URL (e.g. https://www.instagram.com/reel/...).'
    );
  }

  const cleanAuthorName =
    params.authorName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
    'Member';
  const cleanCaption = params.caption
    .trim()
    .slice(0, BLUEPRINT_LIMITS.REEL_CAPTION_MAX);

  const reelRef = doc(collection(db, 'reels'));
  const reelPath = `reels/${reelRef.id}`;

  try {
    await setDoc(reelRef, {
      authorId: params.authorId,
      authorName: cleanAuthorName,
      reelUrl: parsed.canonicalUrl,
      shortcode: parsed.shortcode,
      caption: cleanCaption,
      visibility: 'community',
      createdAt: serverTimestamp(),
    });
    return reelRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, reelPath);
  }
}

export async function uploadLocalReelVideo(params: {
  file: File;
  idToken: string;
}): Promise<{ mediaId: string; videoPath: string }> {
  const res = await fetch('/api/reels/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.idToken}`,
      'Content-Type': params.file.type || 'video/mp4',
    },
    body: params.file,
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not upload this video file.');
  }

  return (await res.json()) as { mediaId: string; videoPath: string };
}

export async function createUploadedReel(params: {
  authorId: string;
  authorName: string;
  videoPath: string;
  mediaId: string;
  caption: string;
}): Promise<string> {
  if (!isUploadedReelPath(params.videoPath)) {
    throw new Error('Invalid uploaded video path.');
  }

  const cleanAuthorName =
    params.authorName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
    'Member';
  const cleanCaption = params.caption
    .trim()
    .slice(0, BLUEPRINT_LIMITS.REEL_CAPTION_MAX);

  const reelRef = doc(collection(db, 'reels'));
  const reelPath = `reels/${reelRef.id}`;

  try {
    await setDoc(reelRef, {
      authorId: params.authorId,
      authorName: cleanAuthorName,
      reelUrl: params.videoPath,
      shortcode: params.mediaId,
      caption: cleanCaption,
      visibility: 'community',
      createdAt: serverTimestamp(),
    });
    return reelRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, reelPath);
  }
}

export async function deleteReel(
  reelId: string,
  reelUrl?: string,
  idToken?: string
): Promise<void> {
  const reelPath = `reels/${reelId}`;
  try {
    await deleteDoc(doc(db, 'reels', reelId));
    if (reelUrl && isUploadedReelPath(reelUrl) && idToken) {
      await fetch(reelUrl, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      }).catch(() => undefined);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, reelPath);
  }
}

export async function setReelReaction(params: {
  reelId: string;
  userId: string;
  type: ReelReactionType;
  currentType: ReelReactionType | null;
}): Promise<void> {
  const reactionRef = doc(db, 'reels', params.reelId, 'reactions', params.userId);
  const reactionPath = `reels/${params.reelId}/reactions/${params.userId}`;

  try {
    if (params.currentType === params.type) {
      await deleteDoc(reactionRef);
      return;
    }

    if (params.currentType) {
      await updateDoc(reactionRef, {
        type: params.type,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await setDoc(reactionRef, {
      reelId: params.reelId,
      userId: params.userId,
      type: params.type,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, reactionPath);
  }
}

export async function addReelComment(params: {
  reelId: string;
  authorId: string;
  authorName: string;
  content: string;
}): Promise<string> {
  const cleanContent = params.content
    .trim()
    .slice(0, BLUEPRINT_LIMITS.COMMENT_CONTENT_MAX);
  if (cleanContent.length < BLUEPRINT_LIMITS.COMMENT_CONTENT_MIN) {
    throw new Error('Comment cannot be empty.');
  }

  const cleanAuthorName =
    params.authorName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
    'Member';

  const commentRef = doc(collection(db, 'reels', params.reelId, 'comments'));
  const commentPath = `reels/${params.reelId}/comments/${commentRef.id}`;

  try {
    await setDoc(commentRef, {
      reelId: params.reelId,
      authorId: params.authorId,
      authorName: cleanAuthorName,
      content: cleanContent,
      createdAt: serverTimestamp(),
    });
    return commentRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, commentPath);
  }
}

export async function deleteReelComment(params: {
  reelId: string;
  commentId: string;
}): Promise<void> {
  const commentRef = doc(
    db,
    'reels',
    params.reelId,
    'comments',
    params.commentId
  );
  const commentPath = `reels/${params.reelId}/comments/${params.commentId}`;

  try {
    await deleteDoc(commentRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, commentPath);
  }
}

