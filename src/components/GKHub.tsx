import { motion } from 'motion/react';
import { ArrowRight, BookOpen, CheckCircle2, Timer } from 'lucide-react';
import { GKMode } from '../types/community';

interface GKHubProps {
  totalNotes: number;
  totalQuestions: number;
  onSelectMode: (mode: Exclude<GKMode, 'hub'>) => void;
}

export function GKHub({
  totalNotes,
  totalQuestions,
  onSelectMode,
}: GKHubProps) {
  const modes: {
    id: Exclude<GKMode, 'hub'>;
    title: string;
    subtitle: string;
    description: string;
    cta: string;
    meta: string;
    icon: typeof BookOpen;
  }[] = [
    {
      id: 'learn',
      title: 'Learn',
      subtitle: 'Structured Reading',
      description:
        'Explore curated Current and Static GK notes divided across Bangladesh and International affairs.',
      cta: 'Start Learning',
      meta: `${totalNotes} Study Notes`,
      icon: BookOpen,
    },
    {
      id: 'practice',
      title: 'Practice',
      subtitle: 'Self-Paced Questions',
      description:
        'Test your understanding at your own pace with multiple-choice questions and instant explanations.',
      cta: 'Start Practice',
      meta: `${totalQuestions} Questions`,
      icon: CheckCircle2,
    },
    {
      id: 'play',
      title: 'Play Online',
      subtitle: 'Timed Challenge',
      description:
        'Race a 15-second timer per question, build answer streaks, and measure your recall speed.',
      cta: 'Play Timed Round',
      meta: '15s Per Question',
      icon: Timer,
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-[980px] mx-auto space-y-8 py-4"
    >
      {/* Intro Hero */}
      <section className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-2xl p-7 sm:p-10 space-y-4">
        <p className="text-xs font-medium tracking-wide text-[#D99B4E]">
          Kahaf Knowledge Sanctuary
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F2EFE9] leading-[1.12] [text-wrap:balance]">
          Build sharp general knowledge, one session at a time.
        </h1>
        <p className="text-base text-[#9A9891] leading-relaxed max-w-2xl">
          Choose how you want to engage with General Knowledge today. Study structured notes on Bangladesh and International topics, practice with instant explanations, or enter a timed challenge.
        </p>
      </section>

      {/* Three Mode Cards: Learn, Practice, Play Online */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {modes.map((mode, idx) => {
          const Icon = mode.icon;
          return (
            <motion.button
              key={mode.id}
              type="button"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.26,
                delay: idx * 0.06,
                ease: [0.16, 1, 0.3, 1],
              }}
              whileHover={{ y: -4 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => onSelectMode(mode.id)}
              className="group text-left bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] hover:border-[#D99B4E]/45 rounded-2xl p-6 flex flex-col justify-between gap-6 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D99B4E]"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="w-11 h-11 rounded-full bg-[#191C22] border border-white/[0.08] group-hover:bg-[#D99B4E] group-hover:text-[#0C0D10] group-hover:border-[#D99B4E] text-[#D99B4E] flex items-center justify-center transition-colors duration-150">
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#706E68]">
                    {mode.meta}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#9A9891]">
                    {mode.subtitle}
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-[#F2EFE9]">
                    {mode.title}
                  </h2>
                  <p className="text-sm text-[#BDB9B0] leading-relaxed pt-1">
                    {mode.description}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs font-semibold text-[#D99B4E]">
                <span>{mode.cta}</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-1" />
              </div>
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}
