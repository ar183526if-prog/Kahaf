export function getFirstLetter(name: string | null | undefined): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return 'M';
  const match = trimmed.match(/[A-Za-z0-9\u0600-\u06FF]/);
  return (match ? match[0] : trimmed.charAt(0)).toUpperCase();
}

interface AvatarPalette {
  bg: string;
  text: string;
  ring: string;
}

const AVATAR_PALETTES: readonly AvatarPalette[] = [
  { bg: 'bg-[#2C241B]', text: 'text-[#F0C285]', ring: 'border-[#D99B4E]/35' },
  { bg: 'bg-[#1D2726]', text: 'text-[#8FD1C6]', ring: 'border-[#5FA69B]/35' },
  { bg: 'bg-[#25222D]', text: 'text-[#C6BAEE]', ring: 'border-[#9686C9]/35' },
  { bg: 'bg-[#2A2022]', text: 'text-[#E8A7AD]', ring: 'border-[#C4747C]/35' },
  { bg: 'bg-[#22271E]', text: 'text-[#B4CFA0]', ring: 'border-[#84A36E]/35' },
  { bg: 'bg-[#1F252E]', text: 'text-[#9CC2EB]', ring: 'border-[#6791BF]/35' },
];

export function getAvatarPalette(seed: string): AvatarPalette {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}

export function formatRelativeTime(date: Date | null): string {
  if (!date) return 'Just now';
  const now = Date.now();
  const diffSeconds = Math.max(0, Math.floor((now - date.getTime()) / 1000));

  if (diffSeconds < 45) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}
