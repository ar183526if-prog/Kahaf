import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Loader2 } from 'lucide-react';

interface LoginScreenProps {
  onGoogleSignIn: () => Promise<void>;
  errorMessage: string | null;
}

export function LoginScreen({
  onGoogleSignIn,
  errorMessage,
}: LoginScreenProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const handleSignIn = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onGoogleSignIn();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative z-10 text-[#F2EFE9] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Column: Editorial Entry & Google Sign-In */}
      <div className="lg:col-span-6 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16 lg:py-12">
        <header className="flex items-center justify-between">
          <span className="font-display text-2xl font-semibold tracking-tight text-[#F2EFE9] whitespace-nowrap">
            Kahaf
          </span>
        </header>

        <motion.main
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="my-auto py-12 max-w-lg space-y-8"
        >
          <div className="space-y-4">
            <p className="text-xs font-medium tracking-wide text-[#D99B4E]">
              Member Sanctuary
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-[#F2EFE9] [text-wrap:balance]">
              A quiet space for thoughtful exchange.
            </h1>
            <p className="text-base text-[#9A9891] leading-relaxed">
              Kahaf brings builders, designers, and writers into one shared dark-mode feed. Publish notes, respond to threads, and follow ideas across the community in real time.
            </p>
          </div>

          <div className="space-y-4">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isSubmitting}
              className="group w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-3 px-6 py-3 rounded-lg bg-[#F2EFE9] text-[#0C0D10] text-sm font-semibold hover:bg-white active:scale-[0.99] transition-all duration-150 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D99B4E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C0D10]"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#0C0D10]" />
              ) : (
                <svg
                  className="w-4 h-4 shrink-0"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                  />
                </svg>
              )}
              <span>{isSubmitting ? 'Signing in...' : 'Continue with Google'}</span>
              {!isSubmitting && (
                <ArrowRight className="w-4 h-4 text-[#0C0D10]/70 transition-transform duration-150 group-hover:translate-x-0.5" />
              )}
            </button>

            {errorMessage && (
              <p
                role="alert"
                className="text-sm text-[#E58A8A] bg-[#28181A] border border-[#E58A8A]/25 rounded-lg px-4 py-2.5"
              >
                {errorMessage}
              </p>
            )}
          </div>

          <div className="pt-6 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div>
              <p className="text-sm font-medium text-[#F2EFE9]">Shared Stream</p>
              <p className="text-xs text-[#9A9891] mt-1 leading-relaxed">
                Every verified member sees the live community feed together.
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-[#F2EFE9]">Focused Threads</p>
              <p className="text-xs text-[#9A9891] mt-1 leading-relaxed">
                Discuss craft, design, and engineering with inline replies.
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-[#F2EFE9]">Full Ownership</p>
              <p className="text-xs text-[#9A9891] mt-1 leading-relaxed">
                Edit or remove your own posts and comments at any time.
              </p>
            </div>
          </div>
        </motion.main>

        <footer className="text-xs text-[#706E68]">
          <span>Kahaf Community</span>
          <span aria-hidden="true" className="mx-2">·</span>
          <span>Verified Google Sign-In</span>
        </footer>
      </div>

      {/* Right Column: Architectural Sanctuary Backdrop */}
      <div className="hidden lg:block lg:col-span-6 p-4">
        <div className="relative h-full min-h-[600px] w-full rounded-2xl overflow-hidden bg-[#13151A] border border-white/[0.08]">
          {!imageFailed ? (
            <img
              src="/src/assets/images/kahaf_sanctuary_arch_1796599059337.jpg"
              alt="Basalt architectural atrium illuminated with warm indirect lighting"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-[#1B1D24] via-[#13151A] to-[#0C0D10] flex items-center justify-center">
              <span className="font-display text-3xl text-[#D99B4E]/40">
                Kahaf
              </span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0C0D10]/90 via-[#0C0D10]/25 to-transparent" />
          <div className="absolute bottom-8 left-8 right-8 flex items-end justify-between gap-6">
            <div className="max-w-md space-y-1.5">
              <p className="text-xs font-medium text-[#D99B4E]">
                Evening Gatherings
              </p>
              <p className="text-lg font-display font-medium text-[#F2EFE9] leading-snug">
                Built for calm reading, unhurried dialogue, and honest work shared in public.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
