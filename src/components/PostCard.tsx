import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Heart,
  Loader2,
  MessageSquare,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { formatRelativeTime } from '../lib/formatters';
import { BLUEPRINT_LIMITS, CommunityPost, Topic } from '../types/community';
import { CommentsSection } from './CommentsSection';
import { InitialAvatar } from './InitialAvatar';

interface PostCardProps {
  post: CommunityPost;
  currentUserId: string;
  currentUserName: string;
  isLiked: boolean;
  onToggleLike: (postId: string, currentlyLiked: boolean) => Promise<void>;
  onDeletePost: (postId: string, mediaUrl?: string) => Promise<void>;
  onUpdatePost: (params: {
    postId: string;
    topic?: Topic;
    content: string;
  }) => Promise<void>;
  onFilterByAuthor: (authorId: string) => void;
}

export function PostCard({
  post,
  currentUserId,
  currentUserName,
  isLiked,
  onToggleLike,
  onDeletePost,
  onUpdatePost,
  onFilterByAuthor,
}: PostCardProps) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [isLiking, setIsLiking] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const isOwner = post.authorId === currentUserId;

  const handleLikeClick = async () => {
    if (isLiking) return;
    setIsLiking(true);
    try {
      await onToggleLike(post.id, isLiked);
    } finally {
      setIsLiking(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      await onDeletePost(post.id, post.mediaUrl);
    } finally {
      setIsDeleting(false);
      setConfirmingDelete(false);
    }
  };

  const handleStartEdit = () => {
    setEditContent(post.content);
    setIsEditing(true);
    setConfirmingDelete(false);
  };

  const handleSaveEdit = async () => {
    const trimmed = editContent.trim();
    if (!trimmed || isSavingEdit) return;
    setIsSavingEdit(true);
    try {
      await onUpdatePost({
        postId: post.id,
        topic: post.topic,
        content: trimmed,
      });
      setIsEditing(false);
    } finally {
      setIsSavingEdit(false);
    }
  };

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10, scale: 0.98 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-2xl p-4 sm:p-5 transition-colors duration-150 hover:border-white/[0.13]"
    >
      {/* Header Row (Facebook-style author & time, no topic badges) */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <InitialAvatar
            name={post.authorName}
            seed={post.authorId}
            size="md"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onFilterByAuthor(post.authorId)}
                className="text-sm font-semibold text-[#F2EFE9] hover:text-[#D99B4E] transition-colors truncate cursor-pointer"
              >
                {post.authorName}
              </button>
              {isOwner && (
                <span className="text-xs text-[#D99B4E] font-medium whitespace-nowrap">
                  · You
                </span>
              )}
            </div>
            <time className="block text-xs font-mono tabular-nums text-[#706E68] mt-0.5">
              {formatRelativeTime(post.createdAt)}
            </time>
          </div>
        </div>

        {/* Owner Edit & Delete Controls */}
        {isOwner && !isEditing && (
          <div className="flex items-center gap-1 shrink-0">
            {confirmingDelete ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.14 }}
                className="flex items-center gap-1.5"
              >
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#3B1B1E] border border-[#E58A8A]/40 text-xs font-medium text-[#F5B8B8] hover:bg-[#4A2024] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isDeleting ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Trash2 className="w-3 h-3" />
                  )}
                  <span>Confirm</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="px-2 py-1 rounded-md text-xs text-[#9A9891] hover:text-[#F2EFE9] hover:bg-white/[0.05] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </motion.div>
            ) : (
              <>
                {post.content.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    aria-label="Edit post"
                    className="p-2 rounded-lg text-[#706E68] hover:text-[#F2EFE9] hover:bg-white/[0.05] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  aria-label="Delete post"
                  className="p-2 rounded-lg text-[#706E68] hover:text-[#E58A8A] hover:bg-[#E58A8A]/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Text Body or Inline Editor */}
      {isEditing ? (
        <div className="mt-3.5 space-y-3">
          <textarea
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.POST_CONTENT_MAX}
            rows={3}
            className="w-full rounded-lg bg-[#0C0D10] border border-[#D99B4E]/40 px-3.5 py-2.5 text-[15px] leading-relaxed text-[#F2EFE9] focus:outline-none resize-none"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-[#9A9891] hover:text-[#F2EFE9] hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
            <button
              type="button"
              onClick={handleSaveEdit}
              disabled={!editContent.trim() || isSavingEdit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D99B4E] text-[#0C0D10] text-xs font-semibold hover:bg-[#E5A95E] transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSavingEdit ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              <span>Save</span>
            </button>
          </div>
        </div>
      ) : (
        post.content.trim().length > 0 && (
          <p className="mt-3 text-[15px] leading-[1.65] text-[#EAE6DF] whitespace-pre-wrap break-words">
            {post.content}
          </p>
        )
      )}

      {/* Photo or Video Attachment */}
      {post.mediaUrl && post.mediaType === 'image' && (
        <div className="mt-3 rounded-xl overflow-hidden bg-[#0C0D10] border border-white/[0.06]">
          <img
            src={post.mediaUrl}
            alt={`Photo shared by ${post.authorName}`}
            referrerPolicy="no-referrer"
            className="w-full max-h-[520px] object-contain bg-[#0C0D10]"
          />
        </div>
      )}

      {post.mediaUrl && post.mediaType === 'video' && (
        <div className="mt-3 rounded-xl overflow-hidden bg-[#0C0D10] border border-white/[0.06]">
          <video
            src={post.mediaUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-[520px] object-contain bg-[#0C0D10]"
          />
        </div>
      )}

      {/* Facebook-style Action Footer */}
      <div className="mt-3.5 pt-3 border-t border-white/[0.06] grid grid-cols-2 gap-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={handleLikeClick}
          disabled={isLiking}
          aria-pressed={isLiked}
          className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer ${
            isLiked
              ? 'bg-[#D99B4E]/15 text-[#F0C285]'
              : 'text-[#9A9891] hover:text-[#F2EFE9] hover:bg-white/[0.04]'
          }`}
        >
          <motion.span
            key={isLiked ? 'liked' : 'unliked'}
            initial={{ scale: 0.75 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 480, damping: 18 }}
            className="inline-flex"
          >
            <Heart
              className={`w-4 h-4 ${
                isLiked ? 'fill-[#D99B4E] text-[#D99B4E]' : ''
              }`}
            />
          </motion.span>
          <span className="font-mono tabular-nums">{post.likesCount}</span>
          <span>{post.likesCount === 1 ? 'Like' : 'Likes'}</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => setCommentsOpen((prev) => !prev)}
          aria-expanded={commentsOpen}
          className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer ${
            commentsOpen
              ? 'bg-white/[0.07] text-[#F2EFE9]'
              : 'text-[#9A9891] hover:text-[#F2EFE9] hover:bg-white/[0.04]'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span className="font-mono tabular-nums">{post.commentsCount}</span>
          <span>{post.commentsCount === 1 ? 'Comment' : 'Comments'}</span>
        </motion.button>
      </div>

      {/* Expandable Comments Thread */}
      <AnimatePresence initial={false}>
        {commentsOpen && (
          <CommentsSection
            postId={post.id}
            currentUserId={currentUserId}
            currentUserName={currentUserName}
          />
        )}
      </AnimatePresence>
    </motion.article>
  );
}
