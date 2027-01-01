import type { Theme } from '../lib/theme'

export function ThemeToggle({ large = false, theme, onToggle }: { large?: boolean; theme: Theme; onToggle: () => void }) {
  const light = theme === 'light'
  const box = large ? 'h-[var(--nav-social)] w-[var(--nav-social)]' : 'h-9 w-9'
  const glyph = large ? 'text-[length:var(--nav-icon)]' : 'text-[18px]'

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={light}
      aria-label={light ? 'Switch to dark mode' : 'Switch to light mode'}
      className={`${box} rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-primary-fixed-dim transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary`}
    >
      <span aria-hidden="true" className={`material-symbols-outlined ${glyph}`}>{light ? 'dark_mode' : 'light_mode'}</span>
    </button>
  )
}
