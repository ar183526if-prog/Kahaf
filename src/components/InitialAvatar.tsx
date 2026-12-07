import { getAvatarPalette, getFirstLetter } from '../lib/formatters';

interface InitialAvatarProps {
  name: string;
  seed?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<InitialAvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-11 h-11 text-base',
};

export function InitialAvatar({
  name,
  seed,
  size = 'md',
}: InitialAvatarProps) {
  const letter = getFirstLetter(name);
  const palette = getAvatarPalette(seed || name || 'Kahaf');

  return (
    <div
      aria-label={`${name} avatar`}
      className={`rounded-full shrink-0 inline-flex items-center justify-center font-display font-semibold select-none border ${palette.bg} ${palette.text} ${palette.ring} ${SIZE_CLASSES[size]}`}
    >
      {letter}
    </div>
  );
}
