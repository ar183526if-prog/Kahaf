import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flame,
  RotateCcw,
  Timer,
  XCircle,
} from 'lucide-react';
import { GK_QUESTIONS } from '../data/gkArticles';

interface GKPlayOnlineProps {
  onBackToHub: () => void;
  onSwitchToLearn: () => void;
}

const SECONDS_PER_QUESTION = 15;
const ROUND_SIZE = 6;

export function GKPlayOnline({
  onBackToHub,
  onSwitchToLearn,
}: GKPlayOnlineProps) {
  const [roundQuestions, setRoundQuestions] = useState(() =>
    GK_QUESTIONS.slice(0, ROUND_SIZE)
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SECONDS_PER_QUESTION);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const activeQuestion = roundQuestions[currentIndex];
  const isLocked = selectedOption !== null || timedOut || finished;

  useEffect(() => {
    if (isLocked) return;
    if (timeLeft <= 0) {
      setTimedOut(true);
      setStreak(0);
      return;
    }

    const timer = window.setTimeout(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [isLocked, timeLeft]);

  const handleSelectOption = (idx: number) => {
    if (isLocked) return;
    setSelectedOption(idx);
    if (idx === activeQuestion.correctIndex) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setBestStreak((prev) => Math.max(prev, nextStreak));
      setCorrectCount((prev) => prev + 1);
      setScore((prev) => prev + 100 + timeLeft * 5 + (nextStreak - 1) * 25);
    } else {
      setStreak(0);
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 >= roundQuestions.length) {
      setFinished(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
      setTimedOut(false);
      setTimeLeft(SECONDS_PER_QUESTION);
    }
  };

  const handleReplay = () => {
    const rotated = [...GK_QUESTIONS].sort(() => Math.random() - 0.5);
    setRoundQuestions(rotated.slice(0, ROUND_SIZE));
    setCurrentIndex(0);
    setTimeLeft(SECONDS_PER_QUESTION);
    setSelectedOption(null);
    setTimedOut(false);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setCorrectCount(0);
    setFinished(false);
  };

  const timerProgress = Math.max(
    0,
    Math.min(1, timeLeft / SECONDS_PER_QUESTION)
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-[740px] mx-auto space-y-5"
    >
      {/* Top Challenge Status */}
      <div className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A9891] hover:text-[#F2EFE9] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to GK Menu</span>
          </button>

          <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
            <span className="inline-flex items-center gap-1 text-[#F0C285]">
              <Flame className="w-3.5 h-3.5 text-[#D99B4E]" />
              Streak: {streak}
            </span>
            <span className="text-[#F2EFE9]">Points: {score}</span>
            {!finished && (
              <span
                className={`inline-flex items-center gap-1 ${
                  timeLeft <= 5 ? 'text-[#E58A8A]' : 'text-[#9A9891]'
                }`}
              >
                <Timer className="w-3.5 h-3.5" />
                {timeLeft}s
              </span>
            )}
          </div>
        </div>

        {/* Countdown Progress Bar (transform scaleX only) */}
        {!finished && (
          <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
            <motion.div
              animate={{ scaleX: timerProgress }}
              transition={{ duration: 0.35, ease: 'linear' }}
              style={{ transformOrigin: 'left center' }}
              className={`h-full w-full ${
                timeLeft <= 5 ? 'bg-[#E58A8A]' : 'bg-[#D99B4E]'
              }`}
            />
          </div>
        )}
      </div>

      {/* Round Body */}
      {finished ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-8 text-center space-y-6"
        >
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#D99B4E]">
              Timed Round Complete
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#F2EFE9] tabular-nums">
              {score} Points
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-4 max-w-md mx-auto pt-4 border-t border-white/[0.06]">
            <div>
              <p className="font-mono text-xl font-medium tabular-nums text-[#F2EFE9]">
                {correctCount}/{roundQuestions.length}
              </p>
              <p className="text-xs text-[#706E68]">Correct</p>
            </div>
            <div>
              <p className="font-mono text-xl font-medium tabular-nums text-[#D99B4E]">
                {bestStreak}
              </p>
              <p className="text-xs text-[#706E68]">Best Streak</p>
            </div>
            <div>
              <p className="font-mono text-xl font-medium tabular-nums text-[#F2EFE9]">
                {Math.round((correctCount / roundQuestions.length) * 100)}%
              </p>
              <p className="text-xs text-[#706E68]">Accuracy</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D99B4E] text-[#0C0D10] text-xs font-semibold hover:bg-[#E5A95E] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Play New Round</span>
            </button>
            <button
              type="button"
              onClick={onSwitchToLearn}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#191C22] border border-white/[0.08] text-xs font-medium text-[#F2EFE9] hover:border-[#D99B4E]/50 transition-colors cursor-pointer"
            >
              <span>Study in Learn</span>
            </button>
          </div>
        </motion.div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.section
            key={`${activeQuestion.id}-${currentIndex}`}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-6 sm:p-7 space-y-5"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#9A9891]">
              <span className="font-mono tabular-nums text-[#D99B4E]">
                Round {currentIndex + 1} / {roundQuestions.length}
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
                const isCorrect = idx === activeQuestion.correctIndex;
                const isChosen = idx === selectedOption;

                let stateStyle =
                  'bg-[#0C0D10] border-white/[0.08] text-[#EAE6DF] hover:border-[#D99B4E]/50';
                if (isLocked) {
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
                    whileTap={!isLocked ? { scale: 0.99 } : undefined}
                    disabled={isLocked}
                    onClick={() => handleSelectOption(idx)}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border text-left text-sm transition-colors ${stateStyle} ${
                      !isLocked ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <span>{opt}</span>
                    {isLocked && isCorrect && (
                      <CheckCircle2 className="w-4 h-4 text-[#56C288] shrink-0" />
                    )}
                    {isLocked && isChosen && !isCorrect && (
                      <XCircle className="w-4 h-4 text-[#E58A8A] shrink-0" />
                    )}
                  </motion.button>
                );
              })}
            </div>

            {isLocked && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="pt-4 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <p className="text-xs text-[#BDB9B0] leading-relaxed">
                  {timedOut && (
                    <span className="text-[#E58A8A] font-medium mr-1">
                      Time’s up!
                    </span>
                  )}
                  {activeQuestion.explanation}
                </p>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D99B4E] text-[#0C0D10] text-xs font-semibold hover:bg-[#E5A95E] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-end sm:self-auto"
                >
                  <span>
                    {currentIndex + 1 >= roundQuestions.length
                      ? 'Finish Round'
                      : 'Next Question'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}
          </motion.section>
        </AnimatePresence>
      )}
    </motion.div>
  );
}
