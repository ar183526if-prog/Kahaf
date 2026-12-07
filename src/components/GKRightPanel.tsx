import { motion } from 'motion/react';
import { GK_SUBJECTS, GKSubject } from '../types/community';

interface GKRightPanelProps {
  totalNotes: number;
  visibleCount: number;
  currentCount: number;
  staticCount: number;
  subjectCounts: Record<GKSubject, number>;
  selectedSubject: GKSubject | 'All';
  onSelectSubject: (subject: GKSubject | 'All') => void;
}

export function GKRightPanel({
  totalNotes,
  visibleCount,
  currentCount,
  staticCount,
  subjectCounts,
  selectedSubject,
  onSelectSubject,
}: GKRightPanelProps) {
  const activeSubjects = GK_SUBJECTS.filter(
    (subject) => (subjectCounts[subject] || 0) > 0
  );

  return (
    <div className="space-y-6">
      {/* GK Archive Summary */}
      <section className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-sm font-semibold text-[#F2EFE9]">
            GK Archive
          </h2>
          <p className="text-xs text-[#9A9891] leading-relaxed">
            Showing {visibleCount} of {totalNotes} curated study notes.
          </p>
        </div>

        <div className="grid grid-cols-3 pt-3 border-t border-white/[0.06] gap-3">
          <div>
            <p className="font-mono text-lg font-medium tabular-nums text-[#F2EFE9]">
              {totalNotes}
            </p>
            <p className="text-xs text-[#706E68]">Total</p>
          </div>
          <div>
            <p className="font-mono text-lg font-medium tabular-nums text-[#D99B4E]">
              {currentCount}
            </p>
            <p className="text-xs text-[#706E68]">Current</p>
          </div>
          <div>
            <p className="font-mono text-lg font-medium tabular-nums text-[#F2EFE9]">
              {staticCount}
            </p>
            <p className="text-xs text-[#706E68]">Static</p>
          </div>
        </div>
      </section>

      {/* Subject Breakdown */}
      <section className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-[#F2EFE9]">
            Subjects
          </h2>
          {selectedSubject !== 'All' && (
            <button
              type="button"
              onClick={() => onSelectSubject('All')}
              className="text-xs text-[#D99B4E] hover:underline cursor-pointer"
            >
              Show all
            </button>
          )}
        </div>

        <div className="divide-y divide-white/[0.06]">
          {activeSubjects.map((subject) => {
            const isSelected = selectedSubject === subject;
            return (
              <motion.button
                key={subject}
                type="button"
                whileTap={{ scale: 0.99 }}
                onClick={() =>
                  onSelectSubject(isSelected ? 'All' : subject)
                }
                className="w-full py-2.5 flex items-center justify-between text-left group cursor-pointer"
              >
                <span
                  className={`text-sm transition-colors ${
                    isSelected
                      ? 'text-[#D99B4E] font-medium'
                      : 'text-[#DEDBD4] group-hover:text-[#F2EFE9]'
                  }`}
                >
                  {subject}
                </span>
                <span className="font-mono text-xs tabular-nums text-[#706E68]">
                  {subjectCounts[subject]}
                </span>
              </motion.button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
