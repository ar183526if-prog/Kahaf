import { useState } from 'react';
import {
  Bookmark,
  Check,
  Compass,
  LogOut,
  Pencil,
  User as UserIcon,
  X,
} from 'lucide-react';
import { BLUEPRINT_LIMITS, FeedView } from '../types/community';
import { InitialAvatar } from './InitialAvatar';

interface LeftSidebarProps {
  currentUserId: string;
  currentUserName: string;
  currentUserBio: string;
  activeView: FeedView;
  viewCounts: { all: number; mine: number; liked: number };
  onSelectView: (view: FeedView) => void;
  onSaveBio: (bio: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function LeftSidebar({
  currentUserId,
  currentUserName,
  currentUserBio,
  activeView,
  viewCounts,
  onSelectView,
  onSaveBio,
  onSignOut,
}: LeftSidebarProps) {
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState(currentUserBio);
  const [isSavingBio, setIsSavingBio] = useState(false);

  const handleOpenBioEditor = () => {
    setBioDraft(currentUserBio);
    setIsEditingBio(true);
  };

  const handleSaveBio = async () => {
    if (isSavingBio) return;
    setIsSavingBio(true);
    try {
      await onSaveBio(bioDraft);
      setIsEditingBio(false);
    } finally {
      setIsSavingBio(false);
    }
  };

  const navLinks: {
    id: FeedView;
    label: string;
    count: number;
    icon: typeof Compass;
  }[] = [
    { id: 'all', label: 'News Feed', count: viewCounts.all, icon: Compass },
    { id: 'mine', label: 'My Posts', count: viewCounts.mine, icon: UserIcon },
    { id: 'liked', label: 'Liked Posts', count: viewCounts.liked, icon: Bookmark },
  ];

  return (
    <div className="flex flex-col justify-between h-full gap-8">
      <div className="space-y-6">
        {/* Feed Views */}
        <section aria-label="Feed views" className="space-y-2">
          <h2 className="px-3 text-xs font-medium text-[#706E68]">Feed</h2>
          <div className="space-y-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-[#191C22] text-[#F2EFE9] font-medium'
                      : 'text-[#9A9891] hover:text-[#F2EFE9] hover:bg-white/[0.03]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#D99B4E]' : 'text-[#706E68]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#706E68]">
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Member Identity Footer */}
      <section
        aria-label="Your profile"
        className="pt-5 border-t border-white/[0.08] space-y-3"
      >
        <div className="flex items-start gap-3">
          <InitialAvatar name={currentUserName} seed={currentUserId} size="md" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#F2EFE9] truncate">
              {currentUserName}
            </p>
            {!isEditingBio && (
              <p className="text-xs text-[#9A9891] mt-0.5 line-clamp-2 leading-relaxed">
                {currentUserBio || 'Add a short note about yourself.'}
              </p>
            )}
          </div>
        </div>

        {isEditingBio ? (
          <div className="space-y-2">
            <textarea
              value={bioDraft}
              onChange={(e) => setBioDraft(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.BIO_MAX}
              rows={2}
              placeholder="Write a short bio..."
              className="w-full rounded-lg bg-[#13151A] border border-white/[0.12] px-3 py-2 text-xs text-[#F2EFE9] placeholder:text-[#706E68] focus:outline-none focus:border-[#D99B4E] resize-none"
            />
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] tabular-nums text-[#706E68]">
                {bioDraft.length}/{BLUEPRINT_LIMITS.BIO_MAX}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsEditingBio(false)}
                  className="p-1.5 rounded-md text-[#9A9891] hover:text-[#F2EFE9] hover:bg-white/[0.05] transition-colors cursor-pointer"
                  aria-label="Cancel editing bio"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleSaveBio}
                  disabled={isSavingBio}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#D99B4E] text-[#0C0D10] text-xs font-semibold hover:bg-[#E5A95E] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Check className="w-3 h-3" />
                  <span>Save</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={handleOpenBioEditor}
              className="inline-flex items-center gap-1.5 text-xs text-[#9A9891] hover:text-[#F2EFE9] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3 h-3" />
              <span>Edit bio</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 text-xs text-[#9A9891] hover:text-[#E58A8A] transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
