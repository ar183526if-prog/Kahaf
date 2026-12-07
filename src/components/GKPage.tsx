import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { GKEntry, GKRegion, GKSubject, GKType } from '../types/community';

interface GKPageProps {
  entries: GKEntry[];
  selectedType: GKType | 'All';
  selectedRegion: GKRegion | 'All';
  selectedSubject: GKSubject | 'All';
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onResetFilters: () => void;
  onOpenMobileFilters: () => void;
  onBackToHub: () => void;
}

export function GKPage({
  entries,
  selectedType,
  selectedRegion,
  selectedSubject,
  searchQuery,
  onSearchChange,
  onResetFilters,
  onOpenMobileFilters,
  onBackToHub,
}: GKPageProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(entries.length > 0 ? [entries[0].id] : [])
  );

  const hasActiveFilter =
    selectedType !== 'All' ||
    selectedRegion !== 'All' ||
    selectedSubject !== 'All' ||
    searchQuery.trim().length > 0;

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-5"
    >
      {/* Clean Center Editorial Header */}
      <section className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-6 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToHub}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A9891] hover:text-[#F2EFE9] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>GK Menu</span>
            </button>
            <span aria-hidden="true" className="text-[#706E68]">
              ·
            </span>
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#D99B4E]">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Learn</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenMobileFilters}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#191C22] border border-white/[0.08] text-xs font-medium text-[#F2EFE9] cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#D99B4E]" />
            <span>Filter</span>
          </button>
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#F2EFE9] [text-wrap:balance]">
          {selectedType === 'All'
            ? 'Current & Static GK Reader'
            : `${selectedType} General Knowledge`}
        </h1>

        <div className="relative sm:hidden pt-1">
          <Search className="w-4 h-4 text-[#706E68] absolute left-3.5 top-1/2 -translate-y-1/2 mt-0.5 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search GK notes..."
            aria-label="Search GK notes"
            className="w-full bg-[#0C0D10]/90 border border-white/[0.08] rounded-lg pl-10 pr-8 py-2 text-sm text-[#F2EFE9] placeholder:text-[#706E68] focus:outline-none focus:border-[#D99B4E]/50 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 mt-0.5 p-0.5 rounded-full text-[#706E68] hover:text-[#F2EFE9]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9A9891]">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              {selectedRegion === 'All' ? 'All Regions' : selectedRegion}
            </span>
            {selectedSubject !== 'All' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#F0C285]">{selectedSubject}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#706E68]">
              {entries.length} {entries.length === 1 ? 'note' : 'notes'}
            </span>
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-[#D99B4E] hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      </section>

      {/* Pure GK Reading Feed */}
      {entries.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-10 text-center space-y-3"
        >
          <p className="font-display text-lg font-medium text-[#F2EFE9]">
            No matching GK notes
          </p>
          <p className="text-sm text-[#9A9891]">
            Try choosing another track, region, or search keyword from the sidebar.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center px-4 py-2 rounded-lg bg-[#191C22] border border-white/[0.08] text-xs font-medium text-[#F2EFE9] hover:border-[#D99B4E]/50 transition-colors cursor-pointer"
          >
            Show all GK notes
          </button>
        </motion.div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence mode="popLayout" initial={false}>
            {entries.map((entry, idx) => {
              const isExpanded = expandedIds.has(entry.id);
              const displayIndex = String(idx + 1).padStart(2, '0');
              return (
                <motion.article
                  key={entry.id}
                  layout="position"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98 }}
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-5 sm:p-6 transition-colors hover:border-[#D99B4E]/30"
                >
                  {/* Unboxed editorial metadata */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9A9891]">
                    <span className="font-mono tabular-nums text-[#D99B4E]">
                      {displayIndex}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#F2EFE9] font-medium">
                      {entry.gkType} GK
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.region}</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#706E68]">{entry.readTime}</span>
                  </div>

                  <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F2EFE9] mt-2 leading-snug">
                    {entry.title}
                  </h2>

                  <p className="text-[15px] text-[#DEDBD4] leading-[1.68] mt-2.5">
                    {entry.summary}
                  </p>

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="mt-4 pt-4 border-t border-white/[0.06] space-y-3"
                      >
                        <p className="text-sm text-[#BDB9B0] leading-[1.72]">
                          {entry.detail}
                        </p>
                        <p className="text-xs text-[#F0C285]">
                          Key takeaway: {entry.keyFact}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => toggleExpand(entry.id)}
                      aria-expanded={isExpanded}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D99B4E] hover:text-[#E5A95E] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>{isExpanded ? 'Show less' : 'Read full note'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
}
