import {
  ChangeEvent,
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Film,
  Heart,
  Instagram,
  Loader2,
  MessageCircle,
  Pause,
  Play,
  Plus,
  Search,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  InstagramConnectionStatus,
  InstagramReelItem,
  REEL_REACTIONS,
  ReelComment,
  ReelReaction,
  ReelReactionType,
  ReelSourceFilter,
  SharedReel,
} from '../types/community';
import { formatRelativeTime } from '../lib/formatters';
import {
  addReelComment,
  deleteReelComment,
  isUploadedReelPath,
  parseInstagramReelUrl,
  setReelReaction,
} from '../services/communityService';
import { InitialAvatar } from './InitialAvatar';
import { InstagramEmbedPlayer } from './InstagramEmbedPlayer';

const MAX_UPLOAD_VIDEO_BYTES = 50 * 1024 * 1024;
const ALLOWED_VIDEO_EXTENSIONS = /\.(mp4|webm|mov)$/i;

const REACTION_META: Record<
  ReelReactionType,
  { label: string; emoji: string; activeRing: string }
> = {
  love: {
    label: 'Love',
    emoji: '❤️',
    activeRing: 'border-[#F45D6E]/70 bg-[#F45D6E]/15',
  },
  care: {
    label: 'Care',
    emoji: '🤗',
    activeRing: 'border-[#F6B756]/70 bg-[#F6B756]/15',
  },
  like: {
    label: 'Like',
    emoji: '👍',
    activeRing: 'border-[#5B9DF9]/70 bg-[#5B9DF9]/15',
  },
  haha: {
    label: 'Haha',
    emoji: '😂',
    activeRing: 'border-[#F5C451]/70 bg-[#F5C451]/15',
  },
  angry: {
    label: 'Angry',
    emoji: '😡',
    activeRing: 'border-[#F26B4F]/70 bg-[#F26B4F]/15',
  },
  sad: {
    label: 'Sad',
    emoji: '😢',
    activeRing: 'border-[#67A7F9]/70 bg-[#67A7F9]/15',
  },
};

interface ReelsPageProps {
  currentUserId: string;
  currentUserName: string;
  selectedSource: ReelSourceFilter;
  searchQuery: string;
  instagramStatus: InstagramConnectionStatus;
  instagramReels: InstagramReelItem[];
  communityReels: SharedReel[];
  reelsLoading: boolean;
  oauthError: string | null;
  onSearchChange: (value: string) => void;
  onShareReel: (params: { rawUrl: string; caption: string }) => Promise<void>;
  onUploadReel: (file: File) => Promise<void>;
  onDeleteReel: (reelId: string, reelUrl?: string) => Promise<void>;
  onDismissOauthError: () => void;
}

type UnifiedReelSlide =
  | { kind: 'instagram'; id: string; data: InstagramReelItem }
  | { kind: 'community'; id: string; data: SharedReel };

function ReelCaptionLine({ caption }: { caption: string }) {
  const [expanded, setExpanded] = useState(false);
  const trimmed = caption.trim();
  if (!trimmed) return null;

  const needsToggle = trimmed.length > 44 || trimmed.includes('\n');

  if (expanded) {
    return (
      <div className="pt-1 text-xs sm:text-[13px] text-[#F2EFE9]/95 leading-relaxed max-h-24 overflow-y-auto">
        <span className="whitespace-pre-wrap break-words">{trimmed}</span>{' '}
        {needsToggle && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(false);
            }}
            className="text-xs font-medium text-[#D99B4E] hover:text-[#F0C285] cursor-pointer ml-1"
          >
            Show less
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="pt-1 flex items-baseline gap-1.5 min-w-0">
      <p className="text-xs sm:text-[13px] text-[#F2EFE9]/95 truncate flex-1 min-w-0">
        {trimmed}
      </p>
      {needsToggle && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded(true);
          }}
          className="text-xs font-medium text-[#D99B4E] hover:text-[#F0C285] shrink-0 cursor-pointer"
        >
          See more
        </button>
      )}
    </div>
  );
}

interface DirectInstagramVideoProps {
  mediaUrl: string;
  thumbnailUrl?: string;
  isActive: boolean;
  isMuted: boolean;
  fit?: 'cover' | 'contain';
  onToggleMute: () => void;
}

function DirectInstagramVideo({
  mediaUrl,
  thumbnailUrl,
  isActive,
  isMuted,
  fit = 'cover',
  onToggleMute,
}: DirectInstagramVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [userPaused, setUserPaused] = useState(false);
  const [autoplayMutedFallback, setAutoplayMutedFallback] = useState(false);

  useEffect(() => {
    if (!isActive) {
      setUserPaused(false);
      setAutoplayMutedFallback(false);
    }
  }, [isActive]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = isMuted;

    if (isActive && !userPaused) {
      const p = video.play();
      if (p && typeof p.catch === 'function') {
        p
          .then(() => {
            setAutoplayMutedFallback(false);
          })
          .catch(() => {
            video.muted = true;
            setAutoplayMutedFallback(!isMuted);
            video.play().catch(() => undefined);
          });
      }
    } else {
      video.pause();
    }
  }, [isActive, isMuted, userPaused, mediaUrl]);

  useEffect(() => {
    if (!autoplayMutedFallback || !isActive || isMuted) return;

    const unlockSound = () => {
      const video = videoRef.current;
      if (!video) return;
      video.muted = false;
      video.play().catch(() => undefined);
      setAutoplayMutedFallback(false);
    };

    window.addEventListener('pointerdown', unlockSound, { once: true });
    window.addEventListener('keydown', unlockSound, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockSound);
      window.removeEventListener('keydown', unlockSound);
    };
  }, [autoplayMutedFallback, isActive, isMuted]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (autoplayMutedFallback && !isMuted) {
      video.muted = false;
      setAutoplayMutedFallback(false);
    }
    if (video.paused) {
      setUserPaused(false);
      video.play().catch(() => undefined);
    } else {
      setUserPaused(true);
      video.pause();
    }
  };

  const effectiveMuted = isMuted || autoplayMutedFallback;

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden bg-[#0C0D10] border border-white/[0.08]">
      <video
        ref={videoRef}
        src={mediaUrl}
        poster={thumbnailUrl}
        autoPlay={isActive}
        muted={effectiveMuted}
        loop
        playsInline
        preload="auto"
        onClick={togglePlay}
        className={`w-full h-full cursor-pointer bg-[#0C0D10] ${
          fit === 'contain' ? 'object-contain' : 'object-cover'
        }`}
      />

      {userPaused && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Play Reel"
          className="absolute inset-0 flex items-center justify-center bg-black/25 cursor-pointer"
        >
          <span className="w-12 h-12 rounded-full bg-black/70 border border-white/20 flex items-center justify-center text-[#F2EFE9]">
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </span>
        </button>
      )}

      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
        {autoplayMutedFallback && !isMuted && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const video = videoRef.current;
              if (video) {
                video.muted = false;
                video.play().catch(() => undefined);
              }
              setAutoplayMutedFallback(false);
            }}
            className="px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-sm border border-[#D99B4E]/50 text-[11px] font-medium text-[#F2EFE9] cursor-pointer"
          >
            Tap for sound
          </button>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            togglePlay();
          }}
          aria-label={userPaused ? 'Play' : 'Pause'}
          className="w-8 h-8 rounded-full bg-black/60 backdrop-blur-sm border border-white/15 text-[#F2EFE9] flex items-center justify-center hover:border-[#D99B4E]/60 transition-colors cursor-pointer"
        >
          {userPaused ? (
            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
          ) : (
            <Pause className="w-3.5 h-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (autoplayMutedFallback) {
              const video = videoRef.current;
              if (video) {
                video.muted = false;
                video.play().catch(() => undefined);
              }
              setAutoplayMutedFallback(false);
              return;
            }
            onToggleMute();
          }}
          aria-label={effectiveMuted ? 'Unmute' : 'Mute'}
          className="w-8 h-8 rounded-full bg-black/60 backdrop-blur-sm border border-white/15 text-[#F2EFE9] flex items-center justify-center hover:border-[#D99B4E]/60 transition-colors cursor-pointer"
        >
          {effectiveMuted ? (
            <VolumeX className="w-3.5 h-3.5" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-[#D99B4E]" />
          )}
        </button>
      </div>
    </div>
  );
}

export function ReelsPage({
  currentUserId,
  currentUserName,
  selectedSource,
  searchQuery,
  instagramStatus,
  instagramReels,
  communityReels,
  reelsLoading,
  oauthError,
  onSearchChange,
  onShareReel,
  onUploadReel,
  onDeleteReel,
  onDismissOauthError,
}: ReelsPageProps) {
  const [addExpanded, setAddExpanded] = useState(false);
  const [rawUrl, setRawUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [resolvedMetaMap, setResolvedMetaMap] = useState<
    Record<string, { caption: string; username: string }>
  >({});

  const [activeIndex, setActiveIndex] = useState(0);
  // Start with sound ON by default across all Reels
  const [isMuted, setIsMuted] = useState(false);

  // Reactions & Comments state keyed by Reel ID
  const [reactionPickerReelId, setReactionPickerReelId] = useState<string | null>(
    null
  );
  const [commentsOpenReelId, setCommentsOpenReelId] = useState<string | null>(
    null
  );
  const [reactionsByReelId, setReactionsByReelId] = useState<
    Record<string, ReelReaction[]>
  >({});
  const [commentsByReelId, setCommentsByReelId] = useState<
    Record<string, ReelComment[]>
  >({});
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(
    null
  );
  const [savingReaction, setSavingReaction] = useState(false);

  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const commentInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const slides: UnifiedReelSlide[] = useMemo(() => {
    const list: UnifiedReelSlide[] = [];
    if (selectedSource === 'all' || selectedSource === 'instagram') {
      instagramReels.forEach((item) =>
        list.push({ kind: 'instagram', id: item.id, data: item })
      );
    }
    if (selectedSource === 'all' || selectedSource === 'community') {
      communityReels.forEach((item) =>
        list.push({ kind: 'community', id: item.id, data: item })
      );
    }
    return list;
  }, [selectedSource, instagramReels, communityReels]);

  useEffect(() => {
    if (activeIndex >= slides.length && slides.length > 0) {
      setActiveIndex(slides.length - 1);
    }
  }, [slides.length, activeIndex]);

  const activeSlide = slides[activeIndex];
  const activeCommunityReelId =
    activeSlide?.kind === 'community' ? activeSlide.data.id : null;

  // Close reaction picker and switch comment drawer cleanly when navigating slides
  useEffect(() => {
    setReactionPickerReelId(null);
    if (commentsOpenReelId && activeCommunityReelId && commentsOpenReelId !== activeCommunityReelId) {
      setCommentsOpenReelId(activeCommunityReelId);
    } else if (!activeCommunityReelId) {
      setCommentsOpenReelId(null);
    }
  }, [activeCommunityReelId]);

  // Realtime subscription to reactions + comments for the currently active community Reel
  useEffect(() => {
    if (!activeCommunityReelId) return;

    const reactionsQ = query(
      collection(db, 'reels', activeCommunityReelId, 'reactions'),
      limit(200)
    );
    const unsubReactions = onSnapshot(
      reactionsQ,
      (snap) => {
        const items: ReelReaction[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            reelId: String(data.reelId || activeCommunityReelId),
            userId: String(data.userId || d.id),
            type: (data.type as ReelReactionType) || 'like',
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : null,
            updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : null,
          };
        });
        setReactionsByReelId((prev) => ({
          ...prev,
          [activeCommunityReelId]: items,
        }));
      },
      (error) => {
        handleFirestoreError(
          error,
          OperationType.LIST,
          `reels/${activeCommunityReelId}/reactions`
        );
      }
    );

    const commentsQ = query(
      collection(db, 'reels', activeCommunityReelId, 'comments'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const unsubComments = onSnapshot(
      commentsQ,
      (snap) => {
        const items: ReelComment[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            reelId: String(data.reelId || activeCommunityReelId),
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'Member'),
            content: String(data.content || ''),
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : null,
          };
        });
        setCommentsByReelId((prev) => ({
          ...prev,
          [activeCommunityReelId]: items,
        }));
      },
      (error) => {
        handleFirestoreError(
          error,
          OperationType.LIST,
          `reels/${activeCommunityReelId}/comments`
        );
      }
    );

    return () => {
      unsubReactions();
      unsubComments();
    };
  }, [activeCommunityReelId]);

  useEffect(() => {
    if (!commentsOpenReelId) return;
    const t = window.setTimeout(() => commentInputRef.current?.focus(), 140);
    return () => window.clearTimeout(t);
  }, [commentsOpenReelId]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || slides.length === 0) return;

    const slideEls = container.querySelectorAll<HTMLElement>('[data-reel-index]');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const idxAttr = entry.target.getAttribute('data-reel-index');
            const idx = idxAttr ? Number(idxAttr) : 0;
            if (!Number.isNaN(idx)) {
              setActiveIndex(idx);
            }
          }
        });
      },
      { root: container, threshold: [0.6] }
    );

    slideEls.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [slides]);

  const scrollToSlide = (targetIdx: number) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const clamped = Math.max(0, Math.min(slides.length - 1, targetIdx));
    const el = container.querySelector<HTMLElement>(
      `[data-reel-index="${clamped}"]`
    );
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveIndex(clamped);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (reactionPickerReelId) setReactionPickerReelId(null);
        if (commentsOpenReelId) setCommentsOpenReelId(null);
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        scrollToSlide(activeIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        scrollToSlide(activeIndex - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, slides.length, reactionPickerReelId, commentsOpenReelId]);

  useEffect(() => {
    if (!addExpanded) return;
    const timer = window.setTimeout(() => {
      urlInputRef.current?.focus();
    }, 60);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !uploadingVideo && !submitting) {
        setAddExpanded(false);
        setFormError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [addExpanded, uploadingVideo, submitting]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || uploadingVideo) return;
    setFormError(null);

    const parsed = parseInstagramReelUrl(rawUrl);
    if (!parsed) {
      setFormError(
        'Paste a valid Instagram Reel link (e.g. https://www.instagram.com/reel/...).'
      );
      return;
    }

    setSubmitting(true);
    try {
      let finalCaption = '';
      try {
        const metaRes = await fetch(
          `/api/instagram/reel-meta?shortcode=${encodeURIComponent(parsed.shortcode)}`
        );
        if (metaRes.ok) {
          const meta = (await metaRes.json()) as { caption?: string };
          if (meta.caption) {
            finalCaption = meta.caption.slice(
              0,
              BLUEPRINT_LIMITS.REEL_CAPTION_MAX
            );
          }
        }
      } catch {
        // Proceed with empty caption if auto-fetch is unavailable
      }

      await onShareReel({ rawUrl, caption: finalCaption });
      setRawUrl('');
      setAddExpanded(false);
      setActiveIndex(0);
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Could not save this Instagram Reel right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFormError(null);

    const validMime =
      file.type === 'video/mp4' ||
      file.type === 'video/webm' ||
      file.type === 'video/quicktime';
    const validExt = ALLOWED_VIDEO_EXTENSIONS.test(file.name);

    if (!validMime && !validExt) {
      setFormError('Choose an MP4, WebM, or MOV video file.');
      return;
    }

    if (file.size > MAX_UPLOAD_VIDEO_BYTES) {
      setFormError('Video file must be 50 MB or smaller.');
      return;
    }

    setUploadingVideo(true);
    try {
      await onUploadReel(file);
      setRawUrl('');
      setAddExpanded(false);
      setActiveIndex(0);
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Could not upload this video right now.'
      );
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleDelete = async (reelId: string, reelUrl?: string) => {
    setDeletingId(reelId);
    try {
      await onDeleteReel(reelId, reelUrl);
      setConfirmDeleteId(null);
      if (commentsOpenReelId === reelId) setCommentsOpenReelId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const handleSelectReaction = async (
    reelId: string,
    type: ReelReactionType,
    currentType: ReelReactionType | null
  ) => {
    if (savingReaction) return;
    setSavingReaction(true);
    setReactionPickerReelId(null);
    try {
      await setReelReaction({
        reelId,
        userId: currentUserId,
        type,
        currentType,
      });
    } finally {
      setSavingReaction(false);
    }
  };

  const handlePostComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!commentsOpenReelId || postingComment || !commentText.trim()) return;
    setPostingComment(true);
    try {
      await addReelComment({
        reelId: commentsOpenReelId,
        authorId: currentUserId,
        authorName: currentUserName,
        content: commentText,
      });
      setCommentText('');
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (reelId: string, commentId: string) => {
    if (deletingCommentId) return;
    setDeletingCommentId(commentId);
    try {
      await deleteReelComment({ reelId, commentId });
    } finally {
      setDeletingCommentId(null);
    }
  };

  const openInlineAdd = () => {
    setFormError(null);
    setAddExpanded(true);
    window.setTimeout(() => urlInputRef.current?.focus(), 60);
  };

  const activeReactions = activeCommunityReelId
    ? reactionsByReelId[activeCommunityReelId] || []
    : [];
  const activeComments = commentsOpenReelId
    ? commentsByReelId[commentsOpenReelId] || []
    : [];

  const activeReactionCounts = useMemo(() => {
    const counts: Record<ReelReactionType, number> = {
      love: 0,
      care: 0,
      like: 0,
      haha: 0,
      angry: 0,
      sad: 0,
    };
    activeReactions.forEach((r) => {
      if (r.type in counts) counts[r.type] += 1;
    });
    return counts;
  }, [activeReactions]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="h-full flex flex-col gap-2"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
        onChange={handleFileSelected}
        className="hidden"
      />

      {/* Compact Top Corner Bar: Counter + Inline Expanding Add Reel */}
      <div className="shrink-0 flex items-center justify-between gap-2 min-h-[34px]">
        <div className="flex items-center shrink-0">
          {slides.length > 0 && (
            <span className="text-xs font-mono tabular-nums text-[#9A9891]">
              {activeIndex + 1} / {slides.length}
            </span>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 ml-auto flex-1 min-w-0">
          <AnimatePresence initial={false}>
            {addExpanded && (
              <motion.form
                key="inline-add-reel"
                initial={{ opacity: 0, scaleX: 0.9, originX: 1 }}
                animate={{ opacity: 1, scaleX: 1 }}
                exit={{ opacity: 0, scaleX: 0.9, originX: 1 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleSubmit}
                className="flex items-center gap-1.5 bg-[#13151A]/95 backdrop-blur-md border border-white/[0.12] focus-within:border-[#D99B4E]/60 rounded-lg pl-3 pr-1.5 py-1 flex-1 max-w-md min-w-0"
              >
                <input
                  ref={urlInputRef}
                  type="text"
                  value={rawUrl}
                  disabled={submitting || uploadingVideo}
                  onChange={(e) => {
                    setRawUrl(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Paste Instagram Reel link..."
                  aria-label="Instagram Reel link"
                  className="flex-1 min-w-0 bg-transparent text-xs text-[#F2EFE9] placeholder:text-[#706E68] focus:outline-none disabled:opacity-60"
                />

                <button
                  type="button"
                  disabled={submitting || uploadingVideo}
                  onClick={() => fileInputRef.current?.click()}
                  title="Upload video from your folder"
                  aria-label="Upload video from your folder"
                  className="w-7 h-7 rounded-md bg-[#191C22] border border-white/[0.1] hover:border-[#D99B4E]/70 text-[#D99B4E] hover:text-[#F0C285] flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {uploadingVideo ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                </button>

                {rawUrl.trim().length > 0 && (
                  <button
                    type="submit"
                    disabled={submitting || uploadingVideo}
                    aria-label="Save Instagram Reel"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#D99B4E] text-[#0C0D10] text-[11px] font-semibold hover:bg-[#E5A95E] disabled:opacity-50 shrink-0 transition-colors cursor-pointer"
                  >
                    {submitting ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Check className="w-3 h-3" />
                    )}
                    <span>{submitting ? 'Saving' : 'Save'}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={submitting || uploadingVideo}
                  onClick={() => {
                    setAddExpanded(false);
                    setFormError(null);
                  }}
                  aria-label="Close add reel box"
                  className="p-1 rounded-md text-[#706E68] hover:text-[#F2EFE9] shrink-0 transition-colors cursor-pointer disabled:opacity-40"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          <button
            type="button"
            disabled={submitting || uploadingVideo}
            onClick={() => {
              if (addExpanded) {
                setAddExpanded(false);
                setFormError(null);
              } else {
                openInlineAdd();
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer shrink-0 disabled:opacity-60 ${
              addExpanded
                ? 'bg-[#191C22] border border-[#D99B4E]/45 text-[#F2EFE9] hover:border-[#D99B4E]'
                : 'bg-[#D99B4E] text-[#0C0D10] hover:bg-[#E5A95E] active:scale-[0.98]'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Reel</span>
          </button>
        </div>
      </div>

      {/* Inline Upload / Validation Status */}
      {(uploadingVideo || formError) && (
        <div
          className={`shrink-0 flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-xs backdrop-blur-md ${
            uploadingVideo
              ? 'bg-[#13151A]/90 border border-[#D99B4E]/35 text-[#EAE6DF]'
              : 'bg-[#2C181B]/90 border border-[#B8545D]/50 text-[#F5C2C7]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {uploadingVideo ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D99B4E] shrink-0" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 text-[#E58A8A] shrink-0" />
            )}
            <span className="truncate">
              {uploadingVideo ? 'Uploading video Reel...' : formError}
            </span>
          </div>
          {!uploadingVideo && formError && (
            <button
              type="button"
              onClick={() => setFormError(null)}
              aria-label="Dismiss error"
              className="p-0.5 text-[#E5B3B8] hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Mobile Search (<sm) */}
      <div className="relative sm:hidden shrink-0">
        <Search className="w-4 h-4 text-[#706E68] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search reels or creators..."
          aria-label="Search reels or creators"
          className="w-full bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-lg pl-10 pr-8 py-1.5 text-sm text-[#F2EFE9] placeholder:text-[#706E68] focus:outline-none focus:border-[#D99B4E]/50 transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-[#706E68] hover:text-[#F2EFE9]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {oauthError && (
        <div className="shrink-0 flex items-start justify-between gap-3 rounded-xl bg-[#2C181B]/90 backdrop-blur-md border border-[#B8545D]/50 px-4 py-2 text-xs text-[#F5C2C7]">
          <div className="flex items-start gap-2 leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#E58A8A]" />
            <div className="space-y-0.5">
              <p>{oauthError}</p>
              {instagramStatus.redirectUri && (
                <p className="text-[11px] text-[#E5B3B8] font-mono break-all">
                  Callback URL: {instagramStatus.redirectUri}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissOauthError}
            aria-label="Dismiss notice"
            className="p-1 text-[#E5B3B8] hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Large Instagram-Style Snap-Scroll Reels Stage + Side Comment Box */}
      {reelsLoading && slides.length === 0 ? (
        <div className="flex-1 min-h-0 flex items-center justify-center">
          <div className="h-full max-h-[760px] aspect-[9/16] rounded-2xl bg-[#13151A]/85 border border-white/[0.08] flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#D99B4E]" />
            <p className="text-xs text-[#9A9891]">Loading Reels...</p>
          </div>
        </div>
      ) : slides.length === 0 ? (
        <div className="flex-1 min-h-0 flex items-center justify-center">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-md bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-2xl p-10 text-center space-y-4"
          >
            <div className="w-12 h-12 rounded-full bg-[#191C22] border border-white/[0.08] flex items-center justify-center mx-auto">
              <Film className="w-5 h-5 text-[#D99B4E]" />
            </div>
            <div className="space-y-1.5">
              <p className="font-display text-lg font-medium text-[#F2EFE9]">
                No Reels yet
              </p>
              <p className="text-sm text-[#9A9891] leading-relaxed">
                Click Add Reel in the top-right corner to paste an Instagram Reel link or press + to upload a video from your folder.
              </p>
            </div>
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={openInlineAdd}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D99B4E] text-[#0C0D10] text-xs font-semibold hover:bg-[#E5A95E] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Reel</span>
              </button>
            </div>
          </motion.div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex items-stretch justify-center gap-3">
          {/* Snap-scroll single-Reel viewport */}
          <div
            ref={scrollContainerRef}
            className="h-full flex-1 min-w-0 max-w-[540px] overflow-y-auto snap-y snap-mandatory scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {slides.map((slide, idx) => {
              const isActive = idx === activeIndex;

              if (slide.kind === 'instagram') {
                const reel = slide.data;
                return (
                  <section
                    key={`ig-${reel.id}`}
                    id={`reel-card-${reel.id}`}
                    data-reel-index={idx}
                    className="h-full min-h-full snap-start snap-always flex items-center justify-center"
                  >
                    <div className="relative h-full w-full flex items-center justify-center">
                      <div className="relative h-full max-h-full aspect-[9/16] max-w-full">
                        <DirectInstagramVideo
                          mediaUrl={reel.mediaUrl}
                          thumbnailUrl={reel.thumbnailUrl}
                          isActive={isActive}
                          isMuted={isMuted}
                          onToggleMute={() => setIsMuted((m) => !m)}
                        />

                        {/* Top-left subtle external link */}
                        <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5">
                          <a
                            href={reel.permalink}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open on Instagram"
                            className="w-8 h-8 rounded-full bg-black/55 backdrop-blur-sm border border-white/15 text-[#F2EFE9] hover:text-[#D99B4E] flex items-center justify-center transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>

                        {/* Bottom-left Instagram-style dark contrast scrim */}
                        <div className="absolute inset-x-0 bottom-0 z-10 pointer-events-none bg-gradient-to-t from-black/85 via-black/40 to-transparent pt-12 pb-3.5 px-3.5 rounded-b-2xl">
                          <div className="pointer-events-auto space-y-1 pr-12 sm:pr-0">
                            <div className="flex items-center gap-1.5 text-xs">
                              <Instagram className="w-3.5 h-3.5 text-[#D99B4E] shrink-0" />
                              <span className="font-semibold text-[#F2EFE9] truncate">
                                @{reel.username}
                              </span>
                              {reel.timestamp && (
                                <>
                                  <span aria-hidden="true" className="text-white/50">
                                    ·
                                  </span>
                                  <span className="text-[#DEDBD4]/80">
                                    {new Date(reel.timestamp).toLocaleDateString()}
                                  </span>
                                </>
                              )}
                            </div>
                            <ReelCaptionLine caption={reel.caption} />
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>
                );
              }

              const reel = slide.data;
              const isUploadedVideo = isUploadedReelPath(reel.reelUrl);
              const isOwner = reel.authorId === currentUserId;
              const isConfirming = confirmDeleteId === reel.id;
              const fetchedMeta = resolvedMetaMap[reel.id];
              const displayCaption =
                reel.caption.trim() || fetchedMeta?.caption || '';

              const slideReactions = reactionsByReelId[reel.id] || [];
              const slideComments = commentsByReelId[reel.id] || [];
              const myReaction =
                slideReactions.find((r) => r.userId === currentUserId)?.type ||
                null;
              const reactionCount = slideReactions.length;
              const commentCount = slideComments.length;
              const pickerOpen = reactionPickerReelId === reel.id;
              const commentsOpen = commentsOpenReelId === reel.id;

              return (
                <section
                  key={`community-${reel.id}`}
                  id={`reel-card-${reel.id}`}
                  data-reel-index={idx}
                  className="h-full min-h-full snap-start snap-always flex items-center justify-center"
                >
                  <div className="relative h-full flex items-center justify-center gap-3">
                    {/* Tall 9:16 Video Frame */}
                    <div className="relative h-full max-h-full aspect-[9/16] max-w-full shrink-0">
                      {isUploadedVideo ? (
                        <DirectInstagramVideo
                          mediaUrl={reel.reelUrl}
                          isActive={isActive}
                          isMuted={isMuted}
                          fit="contain"
                          onToggleMute={() => setIsMuted((m) => !m)}
                        />
                      ) : (
                        <InstagramEmbedPlayer
                          reelUrl={reel.reelUrl}
                          shortcode={reel.shortcode}
                          isActive={isActive}
                          isMuted={isMuted}
                          onToggleMute={() => setIsMuted((m) => !m)}
                          onMetaLoaded={(meta) =>
                            setResolvedMetaMap((prev) => ({
                              ...prev,
                              [reel.id]: meta,
                            }))
                          }
                        />
                      )}

                      {/* Top-left subtle owner delete / Instagram link */}
                      {(isOwner || !isUploadedVideo) && (
                        <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5">
                          {!isUploadedVideo && (
                            <a
                              href={reel.reelUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label="Open on Instagram"
                              className="w-8 h-8 rounded-full bg-black/55 backdrop-blur-sm border border-white/15 text-[#F2EFE9] hover:text-[#D99B4E] flex items-center justify-center transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}

                          {isOwner &&
                            (isConfirming ? (
                              <div className="flex items-center gap-1 rounded-full bg-black/75 backdrop-blur-sm border border-white/15 px-2 py-1">
                                <button
                                  type="button"
                                  disabled={deletingId === reel.id}
                                  onClick={() =>
                                    handleDelete(reel.id, reel.reelUrl)
                                  }
                                  className="px-2 py-0.5 rounded-full bg-[#E58A8A]/25 text-[#F5C2C7] text-[11px] font-medium hover:bg-[#E58A8A]/35 cursor-pointer"
                                >
                                  {deletingId === reel.id ? '...' : 'Delete'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-1.5 py-0.5 text-[11px] text-[#DEDBD4] hover:text-white cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(reel.id)}
                                aria-label="Remove shared reel"
                                className="w-8 h-8 rounded-full bg-black/55 backdrop-blur-sm border border-white/15 text-[#DEDBD4] hover:text-[#E58A8A] flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ))}
                        </div>
                      )}

                      {/* Bottom-left Instagram-style dark contrast scrim for author + 1-line caption */}
                      <div className="absolute inset-x-0 bottom-0 z-10 pointer-events-none bg-gradient-to-t from-black/85 via-black/40 to-transparent pt-12 pb-3.5 px-3.5 rounded-b-2xl">
                        <div className="pointer-events-auto space-y-1 pr-12 sm:pr-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <InitialAvatar
                              name={reel.authorName}
                              seed={reel.authorId}
                              size="xs"
                            />
                            <div className="flex items-center gap-1.5 min-w-0 text-xs">
                              <span className="font-semibold text-[#F2EFE9] truncate">
                                {reel.authorName}
                              </span>
                              {!isUploadedVideo && fetchedMeta?.username && (
                                <>
                                  <span aria-hidden="true" className="text-white/50">
                                    ·
                                  </span>
                                  <span className="text-[#D99B4E] truncate">
                                    @{fetchedMeta.username}
                                  </span>
                                </>
                              )}
                              <span aria-hidden="true" className="text-white/50">
                                ·
                              </span>
                              <span className="text-[#DEDBD4]/80 shrink-0">
                                {formatRelativeTime(reel.createdAt)}
                              </span>
                            </div>
                          </div>
                          <ReelCaptionLine caption={displayCaption} />
                        </div>
                      </div>
                    </div>

                    {/* Instagram-Style Middle-Right Action Rail (Reactions + Comments) */}
                    <div className="absolute right-2.5 top-1/2 -translate-y-1/2 sm:static sm:translate-y-0 z-30 flex flex-col items-center justify-center gap-4 shrink-0">
                      {/* Reaction Button + Floating 6-Reaction Picker */}
                      <div className="relative flex flex-col items-center gap-1">
                        <AnimatePresence>
                          {pickerOpen && (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.9, x: 8 }}
                              animate={{ opacity: 1, scale: 1, x: 0 }}
                              exit={{ opacity: 0, scale: 0.9, x: 8 }}
                              transition={{
                                duration: 0.16,
                                ease: [0.16, 1, 0.3, 1],
                              }}
                              className="absolute right-full mr-3 top-1/2 -translate-y-1/2 z-40 bg-[#13151A]/95 backdrop-blur-md border border-white/[0.14] rounded-2xl p-2 shadow-2xl flex items-center gap-1"
                            >
                              {REEL_REACTIONS.map((type) => {
                                const info = REACTION_META[type];
                                const isSelected = myReaction === type;
                                const typeCount = isActive
                                  ? activeReactionCounts[type]
                                  : 0;
                                return (
                                  <button
                                    key={type}
                                    type="button"
                                    disabled={savingReaction}
                                    onClick={() =>
                                      void handleSelectReaction(
                                        reel.id,
                                        type,
                                        myReaction
                                      )
                                    }
                                    title={info.label}
                                    aria-label={info.label}
                                    className={`group flex flex-col items-center justify-center min-w-[42px] px-1.5 py-1.5 rounded-xl border transition-all cursor-pointer hover:scale-110 ${
                                      isSelected
                                        ? info.activeRing
                                        : 'border-transparent hover:bg-white/[0.06]'
                                    }`}
                                  >
                                    <span className="text-lg leading-none">
                                      {info.emoji}
                                    </span>
                                    <span className="mt-1 text-[10px] text-[#DEDBD4] leading-none">
                                      {info.label}
                                    </span>
                                    {typeCount > 0 && (
                                      <span className="mt-0.5 text-[10px] font-mono tabular-nums text-[#D99B4E] leading-none">
                                        {typeCount}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </motion.div>
                          )}
                        </AnimatePresence>

                        <button
                          type="button"
                          onClick={() =>
                            setReactionPickerReelId((prev) =>
                              prev === reel.id ? null : reel.id
                            )
                          }
                          aria-label="React to Reel"
                          className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                            myReaction
                              ? REACTION_META[myReaction].activeRing
                              : 'bg-[#13151A]/85 border-white/[0.14] text-[#F2EFE9] hover:border-[#D99B4E]/60'
                          }`}
                        >
                          {myReaction ? (
                            <span className="text-xl leading-none">
                              {REACTION_META[myReaction].emoji}
                            </span>
                          ) : (
                            <Heart className="w-5 h-5" />
                          )}
                        </button>
                        <span className="text-xs font-mono tabular-nums font-medium text-[#F2EFE9] drop-shadow">
                          {reactionCount}
                        </span>
                      </div>

                      {/* Comment Button */}
                      <div className="flex flex-col items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setReactionPickerReelId(null);
                            setCommentsOpenReelId((prev) =>
                              prev === reel.id ? null : reel.id
                            );
                          }}
                          aria-label="Open comments"
                          className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                            commentsOpen
                              ? 'bg-[#D99B4E]/20 border-[#D99B4E]/70 text-[#D99B4E]'
                              : 'bg-[#13151A]/85 border-white/[0.14] text-[#F2EFE9] hover:border-[#D99B4E]/60'
                          }`}
                        >
                          <MessageCircle className="w-5 h-5" />
                        </button>
                        <span className="text-xs font-mono tabular-nums font-medium text-[#F2EFE9] drop-shadow">
                          {commentCount}
                        </span>
                      </div>

                      {/* Compact Up / Down Reel Navigation */}
                      {slides.length > 1 && (
                        <div className="hidden sm:flex flex-col items-center gap-1.5 pt-2">
                          <button
                            type="button"
                            disabled={activeIndex === 0}
                            onClick={() => scrollToSlide(activeIndex - 1)}
                            aria-label="Previous Reel"
                            className="w-9 h-9 rounded-full bg-[#13151A]/80 backdrop-blur-md border border-white/[0.08] flex items-center justify-center text-[#DEDBD4] hover:border-[#D99B4E]/50 disabled:opacity-25 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            <ChevronUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={activeIndex >= slides.length - 1}
                            onClick={() => scrollToSlide(activeIndex + 1)}
                            aria-label="Next Reel"
                            className="w-9 h-9 rounded-full bg-[#13151A]/80 backdrop-blur-md border border-white/[0.08] flex items-center justify-center text-[#DEDBD4] hover:border-[#D99B4E]/50 disabled:opacity-25 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            <ChevronDown className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>

          {/* Instagram-Style App Comment Box (Desktop Side Panel) */}
          <AnimatePresence>
            {commentsOpenReelId && (
              <motion.aside
                key="reel-comments-desktop"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="hidden md:flex flex-col w-[320px] lg:w-[350px] h-full rounded-2xl bg-[#13151A]/95 backdrop-blur-md border border-white/[0.1] overflow-hidden shrink-0"
              >
                <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-sm font-semibold text-[#F2EFE9]">
                      Comments
                    </h3>
                    <span className="text-xs font-mono tabular-nums text-[#9A9891]">
                      {activeComments.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCommentsOpenReelId(null)}
                    aria-label="Close comments"
                    className="p-1.5 rounded-lg text-[#9A9891] hover:text-[#F2EFE9] hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Reaction breakdown strip inside comment drawer */}
                {activeReactions.length > 0 && (
                  <div className="px-4 py-2 border-b border-white/[0.06] flex flex-wrap items-center gap-2.5 text-xs text-[#DEDBD4] shrink-0">
                    {REEL_REACTIONS.filter((t) => activeReactionCounts[t] > 0).map(
                      (t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 font-mono tabular-nums"
                        >
                          <span>{REACTION_META[t].emoji}</span>
                          <span className="text-[#9A9891]">
                            {activeReactionCounts[t]}
                          </span>
                        </span>
                      )
                    )}
                  </div>
                )}

                <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-3.5">
                  {activeComments.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center py-10 px-4 space-y-1.5">
                      <MessageCircle className="w-6 h-6 text-[#706E68]" />
                      <p className="text-sm font-medium text-[#DEDBD4]">
                        No comments yet
                      </p>
                      <p className="text-xs text-[#9A9891]">
                        Start the conversation on this Reel.
                      </p>
                    </div>
                  ) : (
                    activeComments.map((comment) => {
                      const canDelete = comment.authorId === currentUserId;
                      return (
                        <div
                          key={comment.id}
                          className="flex items-start gap-2.5 group"
                        >
                          <InitialAvatar
                            name={comment.authorName}
                            seed={comment.authorId}
                            size="xs"
                          />
                          <div className="flex-1 min-w-0 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0 text-xs">
                                <span className="font-semibold text-[#F2EFE9] truncate">
                                  {comment.authorName}
                                </span>
                                <span
                                  aria-hidden="true"
                                  className="text-[#706E68]"
                                >
                                  ·
                                </span>
                                <span className="text-[#9A9891] shrink-0">
                                  {formatRelativeTime(comment.createdAt)}
                                </span>
                              </div>
                              {canDelete && (
                                <button
                                  type="button"
                                  disabled={deletingCommentId === comment.id}
                                  onClick={() =>
                                    void handleDeleteComment(
                                      commentsOpenReelId,
                                      comment.id
                                    )
                                  }
                                  aria-label="Delete comment"
                                  className="p-1 rounded text-[#706E68] hover:text-[#E58A8A] opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
                                >
                                  {deletingCommentId === comment.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Trash2 className="w-3 h-3" />
                                  )}
                                </button>
                              )}
                            </div>
                            <p className="text-xs text-[#DEDBD4] leading-relaxed break-words">
                              {comment.content}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <form
                  onSubmit={handlePostComment}
                  className="p-3 border-t border-white/[0.08] bg-[#0C0D10]/90 flex items-center gap-2 shrink-0"
                >
                  <input
                    ref={commentInputRef}
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    maxLength={BLUEPRINT_LIMITS.COMMENT_CONTENT_MAX}
                    placeholder="Add a comment..."
                    aria-label="Add a comment"
                    className="flex-1 min-w-0 bg-[#13151A] border border-white/[0.1] rounded-full px-3.5 py-2 text-xs text-[#F2EFE9] placeholder:text-[#706E68] focus:outline-none focus:border-[#D99B4E]/60"
                  />
                  <button
                    type="submit"
                    disabled={postingComment || !commentText.trim()}
                    aria-label="Post comment"
                    className="w-9 h-9 rounded-full bg-[#D99B4E] text-[#0C0D10] flex items-center justify-center hover:bg-[#E5A95E] disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                  >
                    {postingComment ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                  </button>
                </form>
              </motion.aside>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Instagram-Style App Comment Box (Mobile Bottom Sheet <md) */}
      <AnimatePresence>
        {commentsOpenReelId && (
          <motion.div
            key="reel-comments-mobile-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCommentsOpenReelId(null)}
            className="md:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full h-[70vh] rounded-t-3xl bg-[#13151A] border-t border-white/[0.12] flex flex-col overflow-hidden"
            >
              <div className="pt-2.5 pb-2 px-4 border-b border-white/[0.08] shrink-0">
                <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-2.5" />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-sm font-semibold text-[#F2EFE9]">
                      Comments
                    </h3>
                    <span className="text-xs font-mono tabular-nums text-[#9A9891]">
                      {activeComments.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCommentsOpenReelId(null)}
                    aria-label="Close comments"
                    className="p-1.5 rounded-lg text-[#9A9891] hover:text-[#F2EFE9] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {activeReactions.length > 0 && (
                <div className="px-4 py-2 border-b border-white/[0.06] flex flex-wrap items-center gap-2.5 text-xs text-[#DEDBD4] shrink-0">
                  {REEL_REACTIONS.filter((t) => activeReactionCounts[t] > 0).map(
                    (t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 font-mono tabular-nums"
                      >
                        <span>{REACTION_META[t].emoji}</span>
                        <span className="text-[#9A9891]">
                          {activeReactionCounts[t]}
                        </span>
                      </span>
                    )
                  )}
                </div>
              )}

              <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-3.5">
                {activeComments.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-8 space-y-1.5">
                    <MessageCircle className="w-6 h-6 text-[#706E68]" />
                    <p className="text-sm font-medium text-[#DEDBD4]">
                      No comments yet
                    </p>
                    <p className="text-xs text-[#9A9891]">
                      Start the conversation on this Reel.
                    </p>
                  </div>
                ) : (
                  activeComments.map((comment) => {
                    const canDelete = comment.authorId === currentUserId;
                    return (
                      <div key={comment.id} className="flex items-start gap-2.5">
                        <InitialAvatar
                          name={comment.authorName}
                          seed={comment.authorId}
                          size="xs"
                        />
                        <div className="flex-1 min-w-0 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0 text-xs">
                              <span className="font-semibold text-[#F2EFE9] truncate">
                                {comment.authorName}
                              </span>
                              <span aria-hidden="true" className="text-[#706E68]">
                                ·
                              </span>
                              <span className="text-[#9A9891] shrink-0">
                                {formatRelativeTime(comment.createdAt)}
                              </span>
                            </div>
                            {canDelete && (
                              <button
                                type="button"
                                disabled={deletingCommentId === comment.id}
                                onClick={() =>
                                  void handleDeleteComment(
                                    commentsOpenReelId,
                                    comment.id
                                  )
                                }
                                aria-label="Delete comment"
                                className="p-1 rounded text-[#706E68] hover:text-[#E58A8A] cursor-pointer"
                              >
                                {deletingCommentId === comment.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3 h-3" />
                                )}
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-[#DEDBD4] leading-relaxed break-words">
                            {comment.content}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handlePostComment}
                className="p-3 border-t border-white/[0.08] bg-[#0C0D10] flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.COMMENT_CONTENT_MAX}
                  placeholder="Add a comment..."
                  aria-label="Add a comment"
                  className="flex-1 min-w-0 bg-[#13151A] border border-white/[0.1] rounded-full px-3.5 py-2 text-xs text-[#F2EFE9] placeholder:text-[#706E68] focus:outline-none focus:border-[#D99B4E]/60"
                />
                <button
                  type="submit"
                  disabled={postingComment || !commentText.trim()}
                  aria-label="Post comment"
                  className="w-9 h-9 rounded-full bg-[#D99B4E] text-[#0C0D10] flex items-center justify-center hover:bg-[#E5A95E] disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                >
                  {postingComment ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
