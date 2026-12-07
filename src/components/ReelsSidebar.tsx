import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Film,
  Instagram,
  Link2,
  LogOut,
  Pencil,
  RefreshCw,
  Unlink,
  Users,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  InstagramConnectionStatus,
  ReelSourceFilter,
} from '../types/community';
import { InitialAvatar } from './InitialAvatar';

interface ReelsSidebarProps {
  idPrefix?: string;
  currentUserId: string;
  currentUserName: string;
  currentUserBio: string;
  selectedSource: ReelSourceFilter;
  instagramStatus: InstagramConnectionStatus;
  instagramReelsCount: number;
  communityReelsCount: number;
  connectingInstagram: boolean;
  loadingInstagramReels: boolean;
  onSelectSource: (source: ReelSourceFilter) => void;
  onConnectInstagram: () => void;
  onRefreshInstagramReels: () => void;
  onDisconnectInstagram: () => void;
  onSaveBio: (bio: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ReelsSidebar({
  idPrefix = 'desktop',
  currentUserId,
  currentUserName,
  currentUserBio,
  selectedSource,
  instagramStatus,
  instagramReelsCount,
  communityReelsCount,
  connectingInstagram,
  loadingInstagramReels,
  onSelectSource,
  onConnectInstagram,
  onRefreshInstagramReels,
  onDisconnectInstagram,
  onSaveBio,
  onSignOut,
}: ReelsSidebarProps) {
  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState(currentUserBio);
  const [savingBio, setSavingBio] = useState(false);

  const handleSaveBio = async () => {
    setSavingBio(true);
    try {
      await onSaveBio(bioDraft);
      setEditingBio(false);
    } finally {
      setSavingBio(false);
    }
  };

  const sourceOptions: {
    id: ReelSourceFilter;
    label: string;
    count: number;
    icon: typeof Film;
  }[] = [
    {
      id: 'all',
      label: 'All Reels',
      count: instagramReelsCount + communityReelsCount,
      icon: Film,
    },
    {
      id: 'instagram',
      label: 'My Instagram',
      count: instagramReelsCount,
      icon: Instagram,
    },
    {
      id: 'community',
      label: 'Community Picks',
      count: communityReelsCount,
      icon: Users,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Member Identity Card */}
      <div className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-3">
          <InitialAvatar name={currentUserName} seed={currentUserId} size="md" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#F2EFE9] truncate">
              {currentUserName}
            </p>
            <p className="text-xs text-[#706E68]">Reels viewer</p>
          </div>
        </div>

        {editingBio ? (
          <div className="space-y-2">
            <textarea
              value={bioDraft}
              onChange={(e) => setBioDraft(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.BIO_MAX}
              rows={2}
              placeholder="Write a short bio..."
              className="w-full bg-[#0C0D10] border border-white/[0.12] rounded-lg px-2.5 py-2 text-xs text-[#F2EFE9] placeholder:text-[#706E68] focus:outline-none focus:border-[#D99B4E] resize-none"
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setBioDraft(currentUserBio);
                  setEditingBio(false);
                }}
                className="p-1.5 rounded-md text-[#9A9891] hover:text-[#F2EFE9] hover:bg-white/[0.05] cursor-pointer"
                aria-label="Cancel bio edit"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={savingBio}
                onClick={handleSaveBio}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#D99B4E] text-[#0C0D10] text-xs font-semibold hover:bg-[#E5A95E] disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-3 h-3" />
                Save
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs text-[#9A9891] leading-relaxed">
              {currentUserBio || 'No bio added yet.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setBioDraft(currentUserBio);
                setEditingBio(true);
              }}
              aria-label="Edit bio"
              className="p-1 rounded text-[#706E68] hover:text-[#D99B4E] transition-colors shrink-0 cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
            </button>
          </div>
        )}

        <div className="pt-2 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-[#9A9891] hover:text-[#F2EFE9] hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {/* Instagram Connection Card */}
      <div className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Instagram className="w-4 h-4 text-[#D99B4E]" />
            <h2 className="text-xs font-medium text-[#F2EFE9]">
              Instagram Link
            </h2>
          </div>
          <span
            className={`text-[11px] font-mono ${
              instagramStatus.connected ? 'text-[#56C288]' : 'text-[#706E68]'
            }`}
          >
            {instagramStatus.connected ? 'Connected' : 'Not linked'}
          </span>
        </div>

        {instagramStatus.connected ? (
          <div className="space-y-3">
            <div className="bg-[#0C0D10]/80 border border-white/[0.06] rounded-lg px-3 py-2">
              <p className="text-xs font-medium text-[#F2EFE9] truncate">
                @{instagramStatus.username}
              </p>
              <p className="text-[11px] text-[#706E68]">
                {instagramReelsCount}{' '}
                {instagramReelsCount === 1 ? 'reel' : 'reels'} synced
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loadingInstagramReels}
                onClick={onRefreshInstagramReels}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#191C22] border border-white/[0.08] text-xs font-medium text-[#F2EFE9] hover:border-[#D99B4E]/50 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    loadingInstagramReels ? 'animate-spin' : ''
                  }`}
                />
                <span>Sync Reels</span>
              </button>
              <button
                type="button"
                onClick={onDisconnectInstagram}
                aria-label="Disconnect Instagram"
                className="p-2 rounded-lg bg-[#191C22] border border-white/[0.08] text-[#9A9891] hover:text-[#E58A8A] hover:border-[#E58A8A]/40 transition-colors cursor-pointer"
              >
                <Unlink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs text-[#9A9891] leading-relaxed">
              Connect your Instagram account to stream your Reels directly in Kahaf, or paste public Reel links in the center stream.
            </p>
            <button
              type="button"
              disabled={connectingInstagram}
              onClick={onConnectInstagram}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#D99B4E] text-[#0C0D10] text-xs font-semibold hover:bg-[#E5A95E] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>
                {connectingInstagram
                  ? 'Opening Instagram...'
                  : 'Connect Instagram'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Animated Reels Source Filter */}
      <div className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-3 space-y-2">
        <p className="px-2 pt-1 text-xs font-medium text-[#9A9891]">
          Reels Stream
        </p>
        <div className="space-y-1">
          {sourceOptions.map((item) => {
            const Icon = item.icon;
            const active = selectedSource === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSource(item.id)}
                className="relative w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer"
              >
                {active && (
                  <motion.span
                    layoutId={`reels-source-pill-${idPrefix}`}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-[#D99B4E]/15 border border-[#D99B4E]/40"
                  />
                )}
                <span
                  className={`relative z-10 flex items-center gap-2.5 font-medium ${
                    active
                      ? 'text-[#F0C285]'
                      : 'text-[#EAE6DF] hover:text-[#F2EFE9]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                <span
                  className={`relative z-10 text-xs font-mono tabular-nums ${
                    active ? 'text-[#F0C285]' : 'text-[#706E68]'
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
