import type { LogLevel } from '../api/types';

// Documented colour map — kept in one place so badges, filter chips and
// the live-tail row backgrounds stay visually consistent. `text` is set
// only where `bg` is too dark to read as text on the page background;
// the compact tag uses `text ?? bg`.
export const LEVEL_COLORS: Record<LogLevel, { bg: string; fg: string; text?: string }> = {
  Verbose: { bg: '#9ca3af', fg: '#111827', text: '#cbd5e1' }, // gray
  Debug: { bg: '#3b82f6', fg: '#ffffff', text: '#60a5fa' }, // blue
  Info: { bg: '#16a34a', fg: '#ffffff', text: '#4ade80' }, // green
  Event: { bg: '#06b6d4', fg: '#062a2e' }, // cyan
  Warning: { bg: '#eab308', fg: '#1c1917' }, // yellow
  Error: { bg: '#dc2626', fg: '#ffffff' }, // red
  Fatal: { bg: '#7c1d6f', fg: '#ffffff' }, // purple/dark-red
};

export const LEVEL_SHORT: Record<LogLevel, string> = {
  Verbose: 'VRB',
  Debug: 'DBG',
  Info: 'INF',
  Event: 'EVT',
  Warning: 'WRN',
  Error: 'ERR',
  Fatal: 'FTL',
};

const FALLBACK = { bg: '#6b7280', fg: '#fff' };

interface Props {
  level: LogLevel;
  // Three-letter tag for dense list rows. Error/Fatal stay filled chips
  // (Fatal's colour is unreadable as text, and they should stand out).
  compact?: boolean;
}

export function LevelBadge({ level, compact }: Props) {
  const c = LEVEL_COLORS[level] ?? FALLBACK;
  if (compact) {
    const filled = level === 'Error' || level === 'Fatal';
    return (
      <span
        className={`level-tag ${filled ? 'level-tag-filled' : ''}`}
        style={filled ? { backgroundColor: c.bg, color: c.fg } : { color: c.text ?? c.bg }}
        title={level}
        aria-label={`level ${level}`}
      >
        {LEVEL_SHORT[level] ?? level}
      </span>
    );
  }
  return (
    <span
      className="level-badge"
      style={{ backgroundColor: c.bg, color: c.fg }}
      aria-label={`level ${level}`}
    >
      {level}
    </span>
  );
}
