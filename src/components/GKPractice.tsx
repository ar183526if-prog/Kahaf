import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { GK_QUESTIONS } from '../data/gkArticles';
import { GK_REGIONS, GK_TYPES, GKRegion, GKType } from '../types/community';

interface GKPracticeProps {
  onBackToHub: () => void;
  onSwitchToLearn: () => void;
}

export function GKPractice({
  onBackToHub,
  onSwitchToLearn,
}: GKPracticeProps) {
  const [selectedType, setSelectedType] = useState<GKType | 'All'>('All');
  const [selectedRegion, setSelectedRegion] = useState<GKRegion | 'All'>('All');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const questions = useMemo(() => {
    return GK_QUESTIONS.filter((q) => {
      if (selectedType !== 'All' && q.gkType !== selectedType) return false;
      if (selectedRegion !== 'All' && q.region !== selectedRegion) return false;
      return true;
    });
  }, [selectedType, selectedRegion]);

  const activeQuestion = questions[currentIndex] || null;

  const handleRestart = (
    nextType: GKType | 'All' = selectedType,
    nextRegion: GKRegion | 'All' = selectedRegion
  ) => {
    setSelectedType(nextType);
    setSelectedRegion(nextRegion);
    setCurrentIndex(0);
    setSelectedOption(null);
    setCorrectCount(0);
    setFinished(false);
  };

  const handleChooseOption = (optionIdx: number) => {
    if (selectedOption !== null || !activeQuestion) return;
    setSelectedOption(optionIdx);
    if (optionIdx === activeQuestion.correctIndex) {
      setCorrectCount((prev) => prev + 1);
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 >= questions.length) {
      setFinished(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-[740px] mx-auto space-y-5"
    >
      {/* Top Practice Bar */}
      <div className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A9891] hover:text-[#F2EFE9] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to GK Menu</span>
          </button>
          <span className="font-mono text-xs tabular-nums text-[#D99B4E]">
            Score: {correctCount}/{questions.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.06]">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', ...GK_TYPES] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleRestart(t, selectedRegion)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedType === t
                    ? 'bg-[#D99B4E] text-[#0C0D10] font-semibold'
                    : 'bg-[#0C0D10] text-[#9A9891] border border-white/[0.08] hover:text-[#F2EFE9]'
                }`}
              >
                {t === 'All' ? 'All Tracks' : `${t} GK`}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', ...GK_REGIONS] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleRestart(selectedType, r)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedRegion === r
                    ? 'bg-[#D99B4E]/15 text-[#F0C285] border border-[#D99B4E]/40'
                    : 'bg-[#0C0D10] text-[#9A9891] border border-white/[0.08] hover:text-[#F2EFE9]'
                }`}
              >
                {r === 'All' ? 'All Regions' : r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Question Card or Completion Card */}
      {questions.length === 0 ? (
        <div className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-10 text-center space-y-3">
          <p className="font-display text-lg font-medium text-[#F2EFE9]">
            No practice questions match this filter
          </p>
          <button
            type="button"
            onClick={() => handleRestart('All', 'All')}
            className="inline-flex items-center px-4 py-2 rounded-lg bg-[#D99B4E] text-[#0C0D10] text-xs font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : finished ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-8 text-center space-y-5"
        >
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#D99B4E]">
              Practice Complete
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#F2EFE9] tabular-nums">
              {correctCount} of {questions.length} correct
            </h2>
            <p className="text-sm text-[#9A9891]">
              Accuracy:{' '}
              <span className="font-mono tabular-nums text-[#F2EFE9]">
                {Math.round((correctCount / questions.length) * 100)}%
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => handleRestart()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D99B4E] text-[#0C0D10] text-xs font-semibold hover:bg-[#E5A95E] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Practice Again</span>
            </button>
            <button
              type="button"
              onClick={onSwitchToLearn}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#191C22] border border-white/[0.08] text-xs font-medium text-[#F2EFE9] hover:border-[#D99B4E]/50 transition-colors cursor-pointer"
            >
              <span>Review Notes in Learn</span>
            </button>
          </div>
        </motion.div>
      ) : (
        activeQuestion && (
          <AnimatePresence mode="wait">
            <motion.section
              key={activeQuestion.id}
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-6 sm:p-7 space-y-5"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9A9891]">
                <span className="font-mono tabular-nums text-[#D99B4E]">
                  Question {currentIndex + 1} / {questions.length}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeQuestion.gkType} GK</span>
                <span aria-hidden="true">·</span>
                <span>{activeQuestion.region}</span>
              </div>

              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#F2EFE9] leading-snug">
                {activeQuestion.prompt}
              </h2>

              <div className="space-y-2.5">
                {activeQuestion.options.map((opt, idx) => {
                  const isAnswered = selectedOption !== null;
                  const isCorrect = idx === activeQuestion.correctIndex;
                  const isChosen = idx === selectedOption;

                  let stateStyle =
                    'bg-[#0C0D10] border-white/[0.08] text-[#EAE6DF] hover:border-[#D99B4E]/50';
                  if (isAnswered) {
                    if (isCorrect) {
                      stateStyle =
                        'bg-[#16271F] border-[#3E8E63] text-[#BDF0D3]';
                    } else if (isChosen) {
                      stateStyle =
                        'bg-[#2C181B] border-[#B8545D] text-[#F5C2C7]';
                    } else {
                      stateStyle =
                        'bg-[#0C0D10]/60 border-white/[0.05] text-[#706E68]';
                    }
                  }

                  return (
                    <motion.button
                      key={opt}
                      type="button"
                      whileTap={!isAnswered ? { scale: 0.99 } : undefined}
                      disabled={isAnswered}
                      onClick={() => handleChooseOption(idx)}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border text-left text-sm transition-colors ${stateStyle} ${
                        !isAnswered ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <span>{opt}</span>
                      {isAnswered && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-[#56C288] shrink-0" />
                      )}
                      {isAnswered && isChosen && !isCorrect && (
                        <XCircle className="w-4 h-4 text-[#E58A8A] shrink-0" />
                      )}
                    </motion.button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="pt-4 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <p className="text-xs text-[#BDB9B0] leading-relaxed">
                    <span className="text-[#F0C285] font-medium">Note: </span>
                    {activeQuestion.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D99B4E] text-[#0C0D10] text-xs font-semibold hover:bg-[#E5A95E] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-end sm:self-auto"
                  >
                    <span>
                      {currentIndex + 1 >= questions.length
                        ? 'See Results'
                        : 'Next Question'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}
            </motion.section>
          </AnimatePresence>
        )
      )}
    </motion.div>
  );
}
