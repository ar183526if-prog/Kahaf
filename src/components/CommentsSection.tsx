import { FormEvent, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { Loader2, Send, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatRelativeTime } from '../lib/formatters';
import { addComment, deleteComment } from '../services/communityService';
import { BLUEPRINT_LIMITS, PostComment } from '../types/community';
import { InitialAvatar } from './InitialAvatar';

interface CommentsSectionProps {
  postId: string;
  currentUserId: string;
  currentUserName: string;
}

export function CommentsSection({
  postId,
  currentUserId,
  currentUserName,
}: CommentsSectionProps) {
  const [comments, setComments] = useState<PostComment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const commentsPath = `posts/${postId}/comments`;
    const q = query(
      collection(db, commentsPath),
      orderBy('createdAt', 'asc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: PostComment[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            postId: String(data.postId || postId),
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'Member'),
            content: String(data.content || ''),
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : null,
          };
        });
        setComments(items);
        setIsLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, commentsPath);
      }
    );

    return unsubscribe;
  }, [postId]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await addComment({
        postId,
        authorId: currentUserId,
        authorName: currentUserName,
        content: trimmed,
      });
      setReplyText('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (deletingId) return;
    setDeletingId(commentId);
    try {
      await deleteComment({ postId, commentId });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="mt-4 pt-4 border-t border-white/[0.06] space-y-4"
    >
      {isLoading ? (
        <div className="space-y-3 py-1">
          <div className="h-10 rounded-lg bg-white/[0.03] animate-pulse" />
          <div className="h-10 rounded-lg bg-white/[0.03] animate-pulse w-4/5" />
        </div>
      ) : comments.length === 0 ? (
        <p className="text-xs text-[#706E68]">
          No replies yet. Start the conversation below.
        </p>
      ) : (
        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {comments.map((comment) => {
              const isOwnComment = comment.authorId === currentUserId;
              return (
                <motion.div
                  key={comment.id}
                  layout="position"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="flex items-start gap-2.5 group"
                >
                  <InitialAvatar
                    name={comment.authorName}
                    seed={comment.authorId}
                    size="xs"
                  />
                  <div className="flex-1 min-w-0 bg-[#191C22]/70 rounded-lg px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 text-xs">
                        <span className="font-semibold text-[#F2EFE9] truncate">
                          {comment.authorName}
                        </span>
                        <span aria-hidden="true" className="text-[#706E68]">
                          ·
                        </span>
                        <span className="text-[#706E68] font-mono tabular-nums whitespace-nowrap">
                          {formatRelativeTime(comment.createdAt)}
                        </span>
                      </div>
                      {isOwnComment && (
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(comment.id)}
                          disabled={deletingId === comment.id}
                          aria-label="Delete comment"
                          className="text-[#706E68] hover:text-[#E58A8A] transition-colors p-1 rounded cursor-pointer opacity-80 group-hover:opacity-100"
                        >
                          {deletingId === comment.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Trash2 className="w-3 h-3" />
                          )}
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-[#DEDBD4] mt-1 leading-relaxed whitespace-pre-wrap break-words">
                      {comment.content}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Reply Input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2.5 pt-1">
        <InitialAvatar name={currentUserName} seed={currentUserId} size="xs" />
        <input
          type="text"
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          maxLength={BLUEPRINT_LIMITS.COMMENT_CONTENT_MAX}
          placeholder="Write a reply..."
          className="flex-1 min-w-0 bg-[#0C0D10] border border-white/[0.08] rounded-lg px-3.5 py-2 text-sm text-[#F2EFE9] placeholder:text-[#706E68] focus:outline-none focus:border-[#D99B4E]/60 transition-colors"
        />
        <button
          type="submit"
          disabled={!replyText.trim() || isSubmitting}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#191C22] border border-white/[0.08] text-xs font-medium text-[#F2EFE9] hover:border-[#D99B4E]/50 hover:text-[#F0C285] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
        >
          {isSubmitting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Send className="w-3.5 h-3.5" />
          )}
          <span>Reply</span>
        </button>
      </form>
    </motion.div>
  );
}
