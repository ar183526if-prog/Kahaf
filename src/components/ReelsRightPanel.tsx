import { ExternalLink, Film, Instagram } from 'lucide-react';
import {
  InstagramConnectionStatus,
  InstagramReelItem,
  SharedReel,
} from '../types/community';

interface ReelsRightPanelProps {
  instagramStatus: InstagramConnectionStatus;
  instagramReels: InstagramReelItem[];
  communityReels: SharedReel[];
}

export function ReelsRightPanel({
  instagramStatus,
  instagramReels,
  communityReels,
}: ReelsRightPanelProps) {
  const scrollToReel = (id: string) => {
    document
      .getElementById(`reel-card-${id}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      {/* Reels Summary */}
      <div className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-4 space-y-3">
        <p className="text-xs font-medium text-[#9A9891]">Reels Overview</p>
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div>
            <p className="font-mono text-2xl font-medium tabular-nums text-[#F2EFE9]">
              {instagramReels.length}
            </p>
            <p className="text-xs text-[#706E68]">Instagram Reels</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-medium tabular-nums text-[#D99B4E]">
              {communityReels.length}
            </p>
            <p className="text-xs text-[#706E68]">Community Shared</p>
          </div>
        </div>
      </div>

      {/* Quick Jump Playlist */}
      {(instagramReels.length > 0 || communityReels.length > 0) && (
        <div className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-4 space-y-3">
          <p className="text-xs font-medium text-[#9A9891]">Up Next</p>
          <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
            {instagramReels.slice(0, 6).map((reel) => (
              <button
                key={`jump-ig-${reel.id}`}
                type="button"
                onClick={() => scrollToReel(reel.id)}
                className="w-full text-left flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.05] transition-colors cursor-pointer"
              >
                <Instagram className="w-3.5 h-3.5 text-[#D99B4E] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#EAE6DF] truncate">
                    @{reel.username}
                  </p>
                  <p className="text-[11px] text-[#706E68] truncate">
                    {reel.caption || 'Instagram Reel'}
                  </p>
                </div>
              </button>
            ))}

            {communityReels.slice(0, 6).map((reel) => (
              <button
                key={`jump-com-${reel.id}`}
                type="button"
                onClick={() => scrollToReel(reel.id)}
                className="w-full text-left flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.05] transition-colors cursor-pointer"
              >
                <Film className="w-3.5 h-3.5 text-[#9A9891] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#EAE6DF] truncate">
                    {reel.caption || `Reel ${reel.shortcode}`}
                  </p>
                  <p className="text-[11px] text-[#706E68] truncate">
                    Shared by {reel.authorName}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Instagram Setup Info */}
      <div className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-4 space-y-2.5">
        <p className="text-xs font-medium text-[#F2EFE9]">
          Instagram Integration
        </p>
        <p className="text-xs text-[#9A9891] leading-relaxed">
          {instagramStatus.connected
            ? `Linked to @${instagramStatus.username}. Your Instagram Reels stream directly from Instagram Graph API.`
            : 'Use Connect Instagram to link your Instagram account via OAuth, or paste any public Instagram Reel URL to embed and watch it inside Kahaf.'}
        </p>
        {!instagramStatus.configured && instagramStatus.redirectUri && (
          <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
            <p className="text-[11px] font-medium text-[#D99B4E]">
              OAuth Callback URL
            </p>
            <p className="text-[11px] font-mono text-[#BDB9B0] break-all bg-[#0C0D10] rounded px-2 py-1.5 border border-white/[0.06]">
              {instagramStatus.redirectUri}
            </p>
          </div>
        )}
        <a
          href="https://developers.facebook.com/apps/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] text-[#D99B4E] hover:underline pt-1"
        >
          <span>Meta App Dashboard</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
}
