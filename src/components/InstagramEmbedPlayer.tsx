import { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Film,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface ResolvedMetaResponse {
  hasVideo: boolean;
  hasThumbnail: boolean;
  caption: string;
  username: string;
}

interface InstagramEmbedPlayerProps {
  reelUrl: string;
  shortcode: string;
  isActive: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  onMetaLoaded?: (meta: { caption: string; username: string }) => void;
}

export function InstagramEmbedPlayer({
  reelUrl,
  shortcode,
  isActive,
  isMuted,
  onToggleMute,
  onMetaLoaded,
}: InstagramEmbedPlayerProps) {
  const [meta, setMeta] = useState<ResolvedMetaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [streamError, setStreamError] = useState(false);
  const [retriedRefresh, setRetriedRefresh] = useState(false);
  const [streamVersion, setStreamVersion] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [autoplayMutedFallback, setAutoplayMutedFallback] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const loadMeta = (refresh = false) => {
    setLoading(true);
    setStreamError(false);

    return fetch(
      `/api/instagram/reel-meta?shortcode=${encodeURIComponent(shortcode)}${
        refresh ? '&refresh=1' : ''
      }`
    )
      .then((res) =>
        res.ok ? (res.json() as Promise<ResolvedMetaResponse>) : null
      )
      .then((data) => {
        const resolved = data || {
          hasVideo: false,
          hasThumbnail: false,
          caption: '',
          username: '',
        };
        setMeta(resolved);
        if (resolved.caption || resolved.username) {
          onMetaLoaded?.({
            caption: resolved.caption,
            username: resolved.username,
          });
        }
        return resolved;
      })
      .catch(() => {
        const empty = {
          hasVideo: false,
          hasThumbnail: false,
          caption: '',
          username: '',
        };
        setMeta(empty);
        return empty;
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    let active = true;
    setRetriedRefresh(false);
    setStreamVersion(0);
    setLoading(true);
    setStreamError(false);

    fetch(`/api/instagram/reel-meta?shortcode=${encodeURIComponent(shortcode)}`)
      .then((res) =>
        res.ok ? (res.json() as Promise<ResolvedMetaResponse>) : null
      )
      .then((data) => {
        if (!active) return;
        const resolved = data || {
          hasVideo: false,
          hasThumbnail: false,
          caption: '',
          username: '',
        };
        setMeta(resolved);
        if (resolved.caption || resolved.username) {
          onMetaLoaded?.({
            caption: resolved.caption,
            username: resolved.username,
          });
        }
      })
      .catch(() => {
        if (!active) return;
        setMeta({
          hasVideo: false,
          hasThumbnail: false,
          caption: '',
          username: '',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [shortcode]);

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
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise
          .then(() => {
            setAutoplayMutedFallback(false);
          })
          .catch(() => {
            // Browser blocked unmuted autoplay on initial load; start muted and unmute on first user interaction
            video.muted = true;
            setAutoplayMutedFallback(!isMuted);
            video.play().catch(() => undefined);
          });
      }
    } else {
      video.pause();
    }
  }, [isActive, isMuted, userPaused, meta?.hasVideo, streamError, streamVersion]);

  // If browser blocked unmuted autoplay, unlock sound immediately on first click/key/scroll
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

  const handleTogglePlayPause = () => {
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

  const handleVideoError = () => {
    if (!retriedRefresh) {
      setRetriedRefresh(true);
      setStreamVersion((v) => v + 1);
      void loadMeta(true);
      return;
    }
    setStreamError(true);
  };

  if (loading) {
    return (
      <div className="w-full h-full rounded-2xl bg-[#0C0D10] border border-white/[0.08] flex flex-col items-center justify-center gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#D99B4E]" />
        <span className="text-xs text-[#9A9891]">Loading Reel...</span>
      </div>
    );
  }

  if (meta?.hasVideo && !streamError) {
    const effectiveMuted = isMuted || autoplayMutedFallback;

    return (
      <div className="relative w-full h-full rounded-2xl overflow-hidden bg-[#0C0D10] border border-white/[0.08]">
        <video
          ref={videoRef}
          src={`/api/instagram/reel-stream?shortcode=${encodeURIComponent(
            shortcode
          )}&v=${streamVersion}`}
          poster={
            meta.hasThumbnail
              ? `/api/instagram/reel-thumb?shortcode=${encodeURIComponent(shortcode)}`
              : undefined
          }
          autoPlay={isActive}
          muted={effectiveMuted}
          loop
          playsInline
          preload="auto"
          onClick={handleTogglePlayPause}
          onError={handleVideoError}
          className="w-full h-full object-cover bg-[#0C0D10] cursor-pointer"
        />

        {userPaused && (
          <button
            type="button"
            onClick={handleTogglePlayPause}
            aria-label="Resume Reel"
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
              handleTogglePlayPause();
            }}
            aria-label={userPaused ? 'Play video' : 'Pause video'}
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
            aria-label={effectiveMuted ? 'Unmute video' : 'Mute video'}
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

  // Dark-only fallback when Instagram restricts direct stream access (never a white iframe)
  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden bg-[#0C0D10] border border-white/[0.08] flex flex-col items-center justify-center p-6 text-center">
      {meta?.hasThumbnail && (
        <img
          src={`/api/instagram/reel-thumb?shortcode=${encodeURIComponent(shortcode)}`}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-30 blur-[2px]"
        />
      )}
      <div className="relative z-10 max-w-[260px] rounded-2xl bg-[#13151A]/90 backdrop-blur-md border border-white/[0.1] p-5 space-y-3">
        <div className="w-10 h-10 rounded-full bg-[#191C22] border border-white/[0.08] flex items-center justify-center mx-auto">
          <Film className="w-4 h-4 text-[#D99B4E]" />
        </div>
        <p className="text-xs text-[#DEDBD4] leading-relaxed">
          Instagram restricted direct video streaming for this Reel.
        </p>
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setStreamVersion((v) => v + 1);
              void loadMeta(true);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#191C22] border border-white/[0.1] text-[11px] font-medium text-[#F2EFE9] hover:border-[#D99B4E]/50 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3 text-[#D99B4E]" />
            <span>Retry</span>
          </button>
          <a
            href={reelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#D99B4E] text-[#0C0D10] text-[11px] font-semibold hover:bg-[#E5A95E]"
          >
            <span>Open</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
