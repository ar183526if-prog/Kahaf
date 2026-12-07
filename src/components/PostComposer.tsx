import { ChangeEvent, FormEvent, RefObject, useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Send, Video, X } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '../types/community';
import { InitialAvatar } from './InitialAvatar';

const MAX_MEDIA_BYTES = 50 * 1024 * 1024;

interface PostComposerProps {
  currentUserId: string;
  currentUserName: string;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onCreatePost: (payload: {
    content: string;
    file?: File | null;
  }) => Promise<void>;
}

export function PostComposer({
  currentUserId,
  currentUserName,
  textareaRef,
  onCreatePost,
}: PostComposerProps) {
  const [content, setContent] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewKind, setPreviewKind] = useState<'image' | 'video' | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const clearAttachment = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setPreviewKind(null);
  };

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const firstName = currentUserName.trim().split(/\s+/)[0] || currentUserName;
  const hasText = content.trim().length >= BLUEPRINT_LIMITS.POST_CONTENT_MIN;
  const canPublish =
    (hasText || Boolean(selectedFile)) &&
    content.length <= BLUEPRINT_LIMITS.POST_CONTENT_MAX &&
    !isSubmitting;

  const handleFilePick = (
    e: ChangeEvent<HTMLInputElement>,
    kind: 'image' | 'video'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);

    if (kind === 'image') {
      const validImg =
        file.type.startsWith('image/') ||
        /\.(jpg|jpeg|png|webp|gif)$/i.test(file.name);
      if (!validImg) {
        setError('Please select a JPG, PNG, WebP, or GIF image.');
        return;
      }
    } else {
      const validVid =
        file.type.startsWith('video/') ||
        /\.(mp4|webm|mov)$/i.test(file.name);
      if (!validVid) {
        setError('Please select an MP4, WebM, or MOV video.');
        return;
      }
    }

    if (file.size > MAX_MEDIA_BYTES) {
      setError('Media file must be 50 MB or smaller.');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setPreviewKind(kind);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canPublish) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await onCreatePost({ content, file: selectedFile });
      setContent('');
      clearAttachment();
      setIsFocused(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to publish post right now.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`bg-[#13151A]/85 backdrop-blur-md rounded-2xl border transition-colors duration-150 p-4 sm:p-5 ${
        isFocused ? 'border-[#D99B4E]/50' : 'border-white/[0.08]'
      }`}
    >
      <input
        ref={photoInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(e) => handleFilePick(e, 'image')}
        className="hidden"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
        onChange={(e) => handleFilePick(e, 'video')}
        className="hidden"
      />

      <div className="flex items-start gap-3">
        <InitialAvatar name={currentUserName} seed={currentUserId} size="md" />
        <div className="flex-1 min-w-0">
          <textarea
            ref={textareaRef}
            value={content}
            onFocus={() => setIsFocused(true)}
            onChange={(e) => setContent(e.target.value)}
            maxLength={BLUEPRINT_LIMITS.POST_CONTENT_MAX}
            rows={isFocused || content.length > 0 || selectedFile ? 3 : 2}
            placeholder={`What's on your mind, ${firstName}?`}
            className="w-full bg-[#191C22]/75 hover:bg-[#191C22] focus:bg-[#0C0D10]/80 border border-white/[0.06] focus:border-[#D99B4E]/45 rounded-xl px-3.5 py-2.5 text-[15px] leading-relaxed text-[#F2EFE9] placeholder:text-[#9A9891] focus:outline-none resize-none transition-colors"
          />
        </div>
      </div>

      {/* Selected Photo or Video Preview */}
      {previewUrl && previewKind && (
        <div className="mt-3 relative rounded-xl overflow-hidden bg-[#0C0D10] border border-white/[0.08]">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={clearAttachment}
            aria-label="Remove attachment"
            className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-black/70 backdrop-blur-sm border border-white/15 text-[#F2EFE9] hover:text-[#E58A8A] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          {previewKind === 'image' ? (
            <img
              src={previewUrl}
              alt="Selected photo preview"
              className="w-full max-h-[360px] object-contain bg-[#0C0D10]"
            />
          ) : (
            <video
              src={previewUrl}
              controls
              playsInline
              className="w-full max-h-[360px] object-contain bg-[#0C0D10]"
            />
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2.5 text-xs text-[#E58A8A]">
          {error}
        </p>
      )}

      {/* Facebook-Style Action Strip: Photo / Video + Post */}
      <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => photoInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#DEDBD4] hover:text-[#F2EFE9] hover:bg-white/[0.05] transition-colors cursor-pointer disabled:opacity-50"
          >
            <ImagePlus className="w-4 h-4 text-[#45BD62]" />
            <span>Photo</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => videoInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#DEDBD4] hover:text-[#F2EFE9] hover:bg-white/[0.05] transition-colors cursor-pointer disabled:opacity-50"
          >
            <Video className="w-4 h-4 text-[#F36B7F]" />
            <span>Video</span>
          </button>
        </div>

        <div className="flex items-center gap-3 ml-auto">
          {content.length > 0 && (
            <span
              className={`font-mono text-xs tabular-nums ${
                content.length > BLUEPRINT_LIMITS.POST_CONTENT_MAX - 100
                  ? 'text-[#D99B4E]'
                  : 'text-[#706E68]'
              }`}
            >
              {content.length}/{BLUEPRINT_LIMITS.POST_CONTENT_MAX}
            </span>
          )}
          <button
            type="submit"
            disabled={!canPublish}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D99B4E] text-[#0C0D10] text-xs font-semibold hover:bg-[#E5A95E] active:scale-[0.98] transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSubmitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span>{isSubmitting ? 'Posting...' : 'Post'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
