import { Menu, PenLine, Search, X } from 'lucide-react';
import { PageSection } from '../types/community';

interface TopBarProps {
  activeSection: PageSection;
  searchQuery: string;
  searchPlaceholder: string;
  onSearchChange: (value: string) => void;
  onSelectSection: (section: PageSection) => void;
  onFocusComposer: () => void;
  onOpenMobileMenu: () => void;
  onResetHome: () => void;
}

export function TopBar({
  activeSection,
  searchQuery,
  searchPlaceholder,
  onSearchChange,
  onSelectSection,
  onFocusComposer,
  onOpenMobileMenu,
  onResetHome,
}: TopBarProps) {
  const navItems: { id: PageSection; label: string }[] = [
    { id: 'feed', label: 'Feed' },
    { id: 'gk', label: 'GK' },
    { id: 'reels', label: 'Reels' },
  ];

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#0C0D10]/85 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-[1380px] mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-3 sm:gap-6">
        {/* Left Zone: Wordmark + Top Search Bar */}
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 -ml-1 rounded-lg text-[#9A9891] hover:text-[#F2EFE9] hover:bg-white/[0.05] transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onResetHome}
            className="font-display text-xl font-semibold tracking-tight text-[#F2EFE9] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D99B4E] rounded"
          >
            Kahaf
          </button>

          <div className="relative hidden sm:block w-52 md:w-64 lg:w-72">
            <Search className="w-4 h-4 text-[#706E68] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full bg-[#13151A]/90 border border-white/[0.1] rounded-full pl-9 pr-8 py-1.5 text-sm text-[#F2EFE9] placeholder:text-[#706E68] focus:outline-none focus:border-[#D99B4E]/60 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-[#706E68] hover:text-[#F2EFE9] hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Center Zone: Feed and GK tabs */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-5 sm:gap-7 text-sm font-medium shrink-0"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D99B4E] rounded ${
                  isActive
                    ? 'text-[#F2EFE9]'
                    : 'text-[#9A9891] hover:text-[#F2EFE9]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute left-0 right-0 -bottom-[17px] h-[2px] bg-[#D99B4E]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Zone: Primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onFocusComposer}
            className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg bg-[#D99B4E] text-[#0C0D10] text-xs font-semibold hover:bg-[#E5A95E] active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D99B4E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C0D10]"
          >
            <PenLine className="w-3.5 h-3.5" />
            <span className="hidden xs:inline sm:inline">New Post</span>
          </button>
        </div>
      </div>
    </header>
  );
}
