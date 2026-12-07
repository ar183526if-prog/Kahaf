import { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Compass,
  Globe2,
  Layers,
  LogOut,
  MapPin,
  Pencil,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  GK_REGIONS,
  GK_TYPES,
  GKRegion,
  GKType,
} from '../types/community';
import { InitialAvatar } from './InitialAvatar';

interface GKSidebarProps {
  currentUserId: string;
  currentUserName: string;
  currentUserBio: string;
  selectedType: GKType | 'All';
  selectedRegion: GKRegion | 'All';
  typeCounts: Record<GKType | 'All', number>;
  regionCounts: Record<GKRegion | 'All', number>;
  onSelectType: (type: GKType | 'All') => void;
  onSelectRegion: (region: GKRegion | 'All') => void;
  onBackToHub: () => void;
  onSaveBio: (bio: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  idPrefix?: string;
}

export function GKSidebar({
  currentUserId,
  currentUserName,
  currentUserBio,
  selectedType,
  selectedRegion,
  typeCounts,
  regionCounts,
  onSelectType,
  onSelectRegion,
  onBackToHub,
  onSaveBio,
  onSignOut,
  idPrefix = 'desktop',
}: GKSidebarProps) {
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

  const trackOptions: {
    id: GKType | 'All';
    label: string;
    subtitle: string;
    icon: typeof BookOpen;
  }[] = [
    {
      id: 'All',
      label: 'All Notes',
      subtitle: 'Complete GK archive',
      icon: BookOpen,
    },
    {
      id: 'Current',
      label: 'Current GK',
      subtitle: 'Contemporary milestones',
      icon: Clock,
    },
    {
      id: 'Static',
      label: 'Static GK',
      subtitle: 'Timeless core knowledge',
      icon: Layers,
    },
  ];

  const regionOptions: {
    id: GKRegion | 'All';
    label: string;
    icon: typeof Compass;
  }[] = [
    { id: 'All', label: 'All Regions', icon: Compass },
    ...GK_REGIONS.map((region) => ({
      id: region,
      label: region,
      icon: region === 'Bangladesh' ? MapPin : Globe2,
    })),
  ];

  return (
    <div className="flex flex-col justify-between h-full gap-7">
      <div className="space-y-6">
        {/* Left Rail Header */}
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="font-display text-lg font-semibold tracking-tight text-[#F2EFE9]">
            Learn GK
          </h2>
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex items-center gap-1 text-xs text-[#9A9891] hover:text-[#D99B4E] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>GK Menu</span>
          </button>
        </div>

        {/* GK Track Menu (Current GK vs Static GK) */}
        <section aria-label="GK Track" className="space-y-2">
          <h3 className="px-2 text-xs font-medium text-[#706E68]">
            Choose Track
          </h3>
          <div className="space-y-1">
            {trackOptions.map((item) => {
              const Icon = item.icon;
              const isActive = selectedType === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  onClick={() => onSelectType(item.id)}
                  className="relative w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer group"
                >
                  {isActive && (
                    <motion.span
                      layoutId={`${idPrefix}-gk-track-active-bg`}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-[#191C22]/95 border border-[#D99B4E]/30"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? 'bg-[#D99B4E] text-[#0C0D10]'
                          : 'bg-[#191C22] text-[#9A9891] group-hover:text-[#F2EFE9] group-hover:bg-white/[0.08]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span
                        className={`block text-sm truncate ${
                          isActive
                            ? 'font-semibold text-[#F2EFE9]'
                            : 'font-medium text-[#DEDBD4] group-hover:text-[#F2EFE9]'
                        }`}
                      >
                        {item.label}
                      </span>
                      <span className="block text-[11px] text-[#706E68] truncate">
                        {item.subtitle}
                      </span>
                    </span>
                  </span>
                  <span
                    className={`relative z-10 font-mono text-xs tabular-nums shrink-0 ${
                      isActive ? 'text-[#D99B4E]' : 'text-[#706E68]'
                    }`}
                  >
                    {typeCounts[item.id]}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Region Menu (Bangladesh vs International) */}
        <section
          aria-label="GK Region"
          className="pt-4 border-t border-white/[0.08] space-y-2"
        >
          <h3 className="px-2 text-xs font-medium text-[#706E68]">
            Region Division
          </h3>
          <div className="space-y-1">
            {regionOptions.map((item) => {
              const Icon = item.icon;
              const isActive = selectedRegion === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  onClick={() => onSelectRegion(item.id)}
                  className="relative w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer group"
                >
                  {isActive && (
                    <motion.span
                      layoutId={`${idPrefix}-gk-region-active-bg`}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-[#191C22]/95 border border-[#D99B4E]/30"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? 'bg-[#D99B4E]/20 text-[#F0C285] border border-[#D99B4E]/40'
                          : 'bg-[#191C22] text-[#9A9891] group-hover:text-[#F2EFE9]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span
                      className={`text-sm truncate ${
                        isActive
                          ? 'font-semibold text-[#F2EFE9]'
                          : 'text-[#DEDBD4] group-hover:text-[#F2EFE9]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </span>
                  <span
                    className={`relative z-10 font-mono text-xs tabular-nums shrink-0 ${
                      isActive ? 'text-[#D99B4E]' : 'text-[#706E68]'
                    }`}
                  >
                    {regionCounts[item.id]}
                  </span>
                </motion.button>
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
                {currentUserBio || 'Add a short note about what you are working on.'}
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
