import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pause,
  Play,
  Plus,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatRelativeTime } from '../lib/formatters';
import { BLUEPRINT_LIMITS, CommunityStory } from '../types/community';
import { InitialAvatar } from './InitialAvatar';

const MAX_STORY_MEDIA_BYTES = 50 * 1024 * 1024;
const ALLOWED_STORY_MEDIA_EXT = /\.(jpg|jpeg|png|webp|gif|mp4|webm|mov)$/i;

interface StoriesStripProps {
  stories: CommunityStory[];
  currentUserId: string;
  currentUserName: string;
  onCreateStory: (params: { file: File; caption: string }) => Promise<void>;
  onDeleteStory: (storyId: string, mediaUrl?: string) => Promise<void>;
}

export function StoriesStrip({
  stories,
  currentUserId,
  currentUserName,
  onCreateStory,
  onDeleteStory,
}: StoriesStripProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Create story preview state
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(
    null
  );
  const [pendingIsVideo, setPendingIsVideo] = useState(false);
  const [storyCaption, setStoryCaption] = useState('');
  const [uploadingStory, setUploadingStory] = useState(false);
  const [storyError, setStoryError] = useState<string | null>(null);

  // Fullscreen viewer state
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [viewerPaused, setViewerPaused] = useState(false);
  const [viewerMuted, setViewerMuted] = useState(false);
  const [deletingStoryId, setDeletingStoryId] = useState<string | null>(null);
  const storyVideoRef = useRef<HTMLVideoElement | null>(null);

  const clearPendingStory = () => {
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    setPendingFile(null);
    setPendingPreviewUrl(null);
    setPendingIsVideo(false);
    setStoryCaption('');
  };

  useEffect(() => {
    return () => {
      if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    };
  }, [pendingPreviewUrl]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStoryError(null);

    const isImg = file.type.startsWith('image/');
    const isVid =
      file.type.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(file.name);

    if (!isImg && !isVid && !ALLOWED_STORY_MEDIA_EXT.test(file.name)) {
      setStoryError('Select a JPG, PNG, WebP, GIF, MP4, WebM, or MOV file.');
      return;
    }

    if (file.size > MAX_STORY_MEDIA_BYTES) {
      setStoryError('Story file must be 50 MB or smaller.');
      return;
    }

    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    setPendingFile(file);
    setPendingPreviewUrl(URL.createObjectURL(file));
    setPendingIsVideo(isVid);
    setStoryCaption('');
  };

  const handlePublishStory = async (e: FormEvent) => {
    e.preventDefault();
    if (!pendingFile || uploadingStory) return;
    setStoryError(null);
    setUploadingStory(true);
    try {
      await onCreateStory({ file: pendingFile, caption: storyCaption });
      clearPendingStory();
    } catch (error) {
      setStoryError(
        error instanceof Error
          ? error.message
          : 'Could not publish this story right now.'
      );
    } finally {
      setUploadingStory(false);
    }
  };

  const activeStory =
    activeStoryIndex !== null ? stories[activeStoryIndex] || null : null;

  // Auto-advance photo stories after 5 seconds when not paused
  useEffect(() => {
    if (activeStoryIndex === null || !activeStory || viewerPaused) return;
    if (activeStory.mediaType === 'video') return;

    const timer = window.setTimeout(() => {
      if (activeStoryIndex < stories.length - 1) {
        setActiveStoryIndex(activeStoryIndex + 1);
      } else {
        setActiveStoryIndex(null);
      }
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [activeStoryIndex, activeStory, viewerPaused, stories.length]);

  useEffect(() => {
    if (activeStoryIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveStoryIndex(null);
      } else if (e.key === 'ArrowRight') {
        setActiveStoryIndex((prev) =>
          prev !== null && prev < stories.length - 1 ? prev + 1 : null
        );
      } else if (e.key === 'ArrowLeft') {
        setActiveStoryIndex((prev) =>
          prev !== null && prev > 0 ? prev - 1 : prev
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeStoryIndex, stories.length]);

  const handleDeleteActiveStory = async () => {
    if (!activeStory || deletingStoryId) return;
    setDeletingStoryId(activeStory.id);
    try {
      await onDeleteStory(activeStory.id, activeStory.mediaUrl);
      if (stories.length <= 1) {
        setActiveStoryIndex(null);
      } else if (activeStoryIndex !== null && activeStoryIndex >= stories.length - 1) {
        setActiveStoryIndex(stories.length - 2);
      }
    } finally {
      setDeletingStoryId(null);
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
        onChange={handleFileChange}
        className="hidden"
      />

      <section aria-label="Stories" className="space-y-2">
        <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {/* Create Story Card (Facebook-style first tile) */}
          <button
            type="button"
            onClick={() => {
              setStoryError(null);
              fileInputRef.current?.click();
            }}
            className="w-[112px] sm:w-[122px] h-[192px] rounded-2xl shrink-0 bg-[#13151A]/90 backdrop-blur-md border border-white/[0.1] hover:border-[#D99B4E]/60 overflow-hidden flex flex-col group cursor-pointer transition-colors relative"
          >
            <div className="h-[68%] w-full bg-gradient-to-br from-[#1C2029] via-[#151820] to-[#0E1015] flex items-center justify-center">
              <InitialAvatar
                name={currentUserName}
                seed={currentUserId}
                size="lg"
              />
            </div>
            <div className="absolute left-1/2 top-[68%] -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#D99B4E] text-[#0C0D10] border-4 border-[#13151A] flex items-center justify-center group-hover:scale-105 transition-transform shadow-md">
              <Plus className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div className="flex-1 w-full bg-[#13151A] flex items-end justify-center pb-3 px-2">
              <span className="text-xs font-semibold text-[#F2EFE9] whitespace-nowrap">
                Create story
              </span>
            </div>
          </button>

          {/* Community Stories */}
          {stories.map((story, idx) => (
            <button
              key={story.id}
              type="button"
              onClick={() => {
                setViewerPaused(false);
                setActiveStoryIndex(idx);
              }}
              className="w-[112px] sm:w-[122px] h-[192px] rounded-2xl shrink-0 relative overflow-hidden bg-[#0C0D10] border border-white/[0.1] hover:border-[#D99B4E]/70 cursor-pointer group text-left transition-colors"
            >
              {story.mediaType === 'video' ? (
                <video
                  src={story.mediaUrl}
                  muted
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                />
              ) : (
                <img
                  src={story.mediaUrl}
                  alt={story.caption || `${story.authorName}'s story`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                />
              )}

              {/* Subtle top-left avatar ring */}
              <div className="absolute top-2.5 left-2.5 p-[2px] rounded-full bg-[#D99B4E] shadow">
                <InitialAvatar
                  name={story.authorName}
                  seed={story.authorId}
                  size="xs"
                />
              </div>

              {story.mediaType === 'video' && (
                <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center text-[#F2EFE9]">
                  <Play className="w-3 h-3 fill-current ml-0.5" />
                </span>
              )}

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent pt-10 pb-2.5 px-2.5">
                <p className="text-xs font-semibold text-[#F2EFE9] truncate">
                  {story.authorName}
                </p>
              </div>
            </button>
          ))}
        </div>

        {storyError && !pendingFile && (
          <p className="text-xs text-[#E58A8A] px-1">{storyError}</p>
        )}
      </section>

      {/* Create Story Preview Modal */}
      <AnimatePresence>
        {pendingFile && pendingPreviewUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !uploadingStory && clearPendingStory()}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handlePublishStory}
              className="w-full max-w-sm bg-[#13151A] border border-white/[0.12] rounded-2xl overflow-hidden shadow-2xl"
            >
              <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-[#F2EFE9]">
                  Create Story
                </h3>
                <button
                  type="button"
                  disabled={uploadingStory}
                  onClick={clearPendingStory}
                  aria-label="Cancel story"
                  className="p-1 rounded-lg text-[#9A9891] hover:text-[#F2EFE9] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative aspect-[9/14] max-h-[420px] w-full bg-[#0C0D10] flex items-center justify-center overflow-hidden">
                {pendingIsVideo ? (
                  <video
                    src={pendingPreviewUrl}
                    controls
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-contain bg-[#0C0D10]"
                  />
                ) : (
                  <img
                    src={pendingPreviewUrl}
                    alt="Story preview"
                    className="w-full h-full object-contain bg-[#0C0D10]"
                  />
                )}
              </div>

              <div className="p-4 space-y-3">
                <input
                  type="text"
                  value={storyCaption}
                  onChange={(e) => setStoryCaption(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.STORY_CAPTION_MAX}
                  placeholder="Add an optional caption..."
                  aria-label="Story caption"
                  className="w-full bg-[#0C0D10] border border-white/[0.1] rounded-xl px-3.5 py-2 text-xs text-[#F2EFE9] placeholder:text-[#706E68] focus:outline-none focus:border-[#D99B4E]/60"
                />

                {storyError && (
                  <p className="text-xs text-[#E58A8A]">{storyError}</p>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={uploadingStory}
                    onClick={clearPendingStory}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#9A9891] hover:text-[#F2EFE9] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploadingStory}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D99B4E] text-[#0C0D10] text-xs font-semibold hover:bg-[#E5A95E] disabled:opacity-60 cursor-pointer"
                  >
                    {uploadingStory && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>{uploadingStory ? 'Sharing...' : 'Share to Story'}</span>
                  </button>
                </div>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fullscreen Story Viewer */}
      <AnimatePresence>
        {activeStory && activeStoryIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveStoryIndex(null)}
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative h-full max-h-[820px] w-full max-w-[440px] aspect-[9/16] rounded-2xl overflow-hidden bg-[#0C0D10] border border-white/[0.12] flex flex-col"
            >
              {/* Segmented Progress Bars */}
              <div className="absolute top-2.5 inset-x-3 z-30 flex items-center gap-1">
                {stories.map((s, idx) => (
                  <div
                    key={s.id}
                    className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden"
                  >
                    <div
                      className={`h-full bg-[#D99B4E] transition-all duration-300 ${
                        idx < activeStoryIndex
                          ? 'w-full'
                          : idx === activeStoryIndex
                            ? 'w-full'
                            : 'w-0'
                      }`}
                    />
                  </div>
                ))}
              </div>

              {/* Story Header */}
              <div className="absolute top-6 inset-x-3 z-30 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <InitialAvatar
                    name={activeStory.authorName}
                    seed={activeStory.authorId}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F2EFE9] truncate drop-shadow">
                      {activeStory.authorName}
                    </p>
                    <p className="text-[11px] text-[#DEDBD4]/80 font-mono tabular-nums drop-shadow">
                      {formatRelativeTime(activeStory.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {activeStory.mediaType === 'video' && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = !viewerMuted;
                        setViewerMuted(next);
                        if (storyVideoRef.current) {
                          storyVideoRef.current.muted = next;
                        }
                      }}
                      aria-label={viewerMuted ? 'Unmute story' : 'Mute story'}
                      className="w-8 h-8 rounded-full bg-black/55 backdrop-blur-sm border border-white/15 text-[#F2EFE9] flex items-center justify-center cursor-pointer"
                    >
                      {viewerMuted ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5 text-[#D99B4E]" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const nextPaused = !viewerPaused;
                      setViewerPaused(nextPaused);
                      if (storyVideoRef.current) {
                        if (nextPaused) storyVideoRef.current.pause();
                        else storyVideoRef.current.play().catch(() => undefined);
                      }
                    }}
                    aria-label={viewerPaused ? 'Play story' : 'Pause story'}
                    className="w-8 h-8 rounded-full bg-black/55 backdrop-blur-sm border border-white/15 text-[#F2EFE9] flex items-center justify-center cursor-pointer"
                  >
                    {viewerPaused ? (
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    ) : (
                      <Pause className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {activeStory.authorId === currentUserId && (
                    <button
                      type="button"
                      disabled={deletingStoryId === activeStory.id}
                      onClick={() => void handleDeleteActiveStory()}
                      aria-label="Delete story"
                      className="w-8 h-8 rounded-full bg-black/55 backdrop-blur-sm border border-white/15 text-[#DEDBD4] hover:text-[#E58A8A] flex items-center justify-center cursor-pointer"
                    >
                      {deletingStoryId === activeStory.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveStoryIndex(null)}
                    aria-label="Close story viewer"
                    className="w-8 h-8 rounded-full bg-black/55 backdrop-blur-sm border border-white/15 text-[#F2EFE9] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Story Media */}
              <div className="w-full h-full flex items-center justify-center bg-[#0C0D10]">
                {activeStory.mediaType === 'video' ? (
                  <video
                    key={activeStory.id}
                    ref={storyVideoRef}
                    src={activeStory.mediaUrl}
                    autoPlay
                    muted={viewerMuted}
                    playsInline
                    onEnded={() => {
                      if (activeStoryIndex < stories.length - 1) {
                        setActiveStoryIndex(activeStoryIndex + 1);
                      } else {
                        setActiveStoryIndex(null);
                      }
                    }}
                    className="w-full h-full object-contain bg-[#0C0D10]"
                  />
                ) : (
                  <img
                    key={activeStory.id}
                    src={activeStory.mediaUrl}
                    alt={activeStory.caption || `${activeStory.authorName}'s story`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain bg-[#0C0D10]"
                  />
                )}
              </div>

              {/* Prev / Next Navigation Buttons */}
              {activeStoryIndex > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setViewerPaused(false);
                    setActiveStoryIndex(activeStoryIndex - 1);
                  }}
                  aria-label="Previous story"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-black/55 backdrop-blur-sm border border-white/15 text-[#F2EFE9] hover:border-[#D99B4E]/60 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              {activeStoryIndex < stories.length - 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setViewerPaused(false);
                    setActiveStoryIndex(activeStoryIndex + 1);
                  }}
                  aria-label="Next story"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-black/55 backdrop-blur-sm border border-white/15 text-[#F2EFE9] hover:border-[#D99B4E]/60 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}

              {/* Optional Caption Scrim */}
              {activeStory.caption && (
                <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent pt-12 pb-5 px-4">
                  <p className="text-sm text-[#F2EFE9] text-center leading-relaxed">
                    {activeStory.caption}
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
