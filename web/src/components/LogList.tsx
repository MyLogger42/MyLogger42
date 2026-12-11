import { useState, type ReactNode } from 'react';
import type { LogEntry } from '../api/types';
import { LevelBadge } from './LevelBadge';
import { LogDetail } from './LogDetail';

interface Props {
  items: LogEntry[];
  emptyMessage?: string;
  // Fold consecutive identical entries into one row. Off for the nested
  // list inside an expanded group (that list IS the members).
  collapseRepeats?: boolean;
}

// LogList renders the result rows for the history page or the live
// stream as dense, terminal-style lines: time-of-day, 3-letter level
// tag, service, message and a short metadata preview. A divider row is
// inserted whenever the local calendar day changes between neighbours,
// so the date isn't repeated on every line. Comparing neighbours only
// means it works for both desc (history) and asc (live tail) order.
//
// Clicking a row toggles an inline LogDetail panel for that entry; only
// one row is expanded at a time.
//
// Consecutive entries with an identical (service, level, message) fold
// into a single row carrying a ×N badge — a service retrying the same
// failure 40 times in a row is one line of signal, not 40. Expanding a
// folded row lists its members. Matching is exact and adjacent-only, so
// nothing that isn't literally the same message is ever hidden, and time
// order is never rearranged; the "Most repeated" panel above covers
// repeats that are spread out.
export function LogList({
  items,
  emptyMessage = 'No logs match your filters.',
  collapseRepeats = true,
}: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (items.length === 0) {
    return <div className="log-list-empty">{emptyMessage}</div>;
  }

  const groups = collapseRepeats ? groupAdjacent(items) : items.map((e) => [e]);
  const rows: ReactNode[] = [];
  let prevDay = '';

  for (const group of groups) {
    const entry = group[0];
    const isOpen = expandedId === entry.id;
    const repeats = group.length;
    const hot = entry.level === 'Error' || entry.level === 'Fatal';
    const d = new Date(entry.timestamp);

    if (collapseRepeats && !Number.isNaN(d.getTime())) {
      const day = d.toDateString();
      if (day !== prevDay) {
        rows.push(
          <li key={`day-${day}-${entry.id}`} className="log-day" role="presentation">
            {formatDay(d)}
          </li>,
        );
        prevDay = day;
      }
    }

    const meta = metaPreview(entry.metadata ?? {});

    rows.push(
      <li
        key={entry.id}
        className={`log-row ${isOpen ? 'log-row-open' : ''} ${hot ? 'log-row-hot' : ''}`}
      >
        <button
          type="button"
          className="log-row-summary"
          onClick={() => setExpandedId(isOpen ? null : entry.id)}
          aria-expanded={isOpen}
        >
          <span
            className="log-row-time"
            title={Number.isNaN(d.getTime()) ? entry.timestamp : `${d.toLocaleString()} · ${entry.timestamp}`}
          >
            {formatTime(d, entry.timestamp)}
          </span>
          <LevelBadge level={entry.level} compact />
          <span className="log-row-service" title={entry.service}>
            {entry.service}
          </span>
          <span className="log-row-content">
            <span className="log-row-message">{entry.message}</span>
            {meta.chips.length > 0 ? (
              <span className="log-row-meta">
                {meta.chips.map(({ key, value }) => (
                  <span
                    key={key}
                    className={`log-meta-chip${key === 'err' ? ' log-meta-chip-err' : ''}`}
                    title={`${key}: ${value}`}
                  >
                    <span className="log-meta-key">{key}=</span>
                    <span className="log-meta-val">{value}</span>
                  </span>
                ))}
                {meta.more > 0 ? (
                  <span className="log-meta-chip log-meta-more">+{meta.more}</span>
                ) : null}
              </span>
            ) : null}
          </span>
          {repeats > 1 ? (
            <span
              className="log-row-repeat"
              aria-label={`repeated ${repeats} times in a row`}
            >
              ×{repeats}
            </span>
          ) : (
            <span />
          )}
        </button>
        {isOpen ? (
          repeats > 1 ? (
            <div className="log-row-group">
              <div className="log-row-group-head">
                {repeats} consecutive identical entries
              </div>
              <LogList items={group} collapseRepeats={false} />
            </div>
          ) : (
            <LogDetail entry={entry} onClose={() => setExpandedId(null)} />
          )
        ) : null}
      </li>,
    );
  }

  return <ul className="log-list">{rows}</ul>;
}

// groupAdjacent folds runs of identical entries. Identity is the exact
// (service, level, message) triple — no normalising of ids or numbers in
// the message, so two different failures never collapse into one.
export function groupAdjacent(items: LogEntry[]): LogEntry[][] {
  const groups: LogEntry[][] = [];
  for (const entry of items) {
    const last = groups[groups.length - 1];
    if (last && sameShape(last[0], entry)) {
      last.push(entry);
    } else {
      groups.push([entry]);
    }
  }
  return groups;
}

function sameShape(a: LogEntry, b: LogEntry): boolean {
  return a.service === b.service && a.level === b.level && a.message === b.message;
}

const PREVIEW_META_KEYS = [
  'requestId',
  'traceId',
  'userId',
  'status',
  'err',
  'duration',
] as const;

const MAX_CHIPS = 3;
const MAX_VALUE = 24;

// metaPreview surfaces up to 3 metadata fields as `key=value` previews,
// putting common diagnostic keys first and falling back to whatever keys
// are present. Nested values collapse to {…}/[…] — the detail panel
// has the full thing.
export function metaPreview(
  metadata: Record<string, unknown>,
): { chips: { key: string; value: string }[]; more: number } {
  const ordered: [string, unknown][] = [];
  const seen = new Set<string>();
  for (const key of PREVIEW_META_KEYS) {
    if (Object.prototype.hasOwnProperty.call(metadata, key)) {
      ordered.push([key, metadata[key]]);
      seen.add(key);
    }
  }
  for (const [k, v] of Object.entries(metadata)) {
    if (!seen.has(k)) ordered.push([k, v]);
  }

  const formatted: { key: string; value: string }[] = [];
  for (const [k, v] of ordered) {
    const s = formatMetaValue(v);
    if (s !== null) formatted.push({ key: k, value: s });
  }

  return {
    chips: formatted.slice(0, MAX_CHIPS),
    more: Math.max(0, formatted.length - MAX_CHIPS),
  };
}

function formatMetaValue(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  let s: string;
  if (Array.isArray(value)) s = '[…]';
  else if (typeof value === 'object') s = '{…}';
  else s = String(value);
  if (s.length === 0) return null;
  if (s.length > MAX_VALUE) s = s.slice(0, MAX_VALUE - 1) + '…';
  return s;
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

// formatTime renders local HH:mm:ss.SSS. Built by hand: the Intl
// fractionalSecondDigits option isn't in the ES2020 lib, and hour12:false
// renders midnight as 24 in some locales.
function formatTime(d: Date, raw: string): string {
  if (Number.isNaN(d.getTime())) return raw;
  return (
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `.${pad(d.getMilliseconds(), 3)}`
  );
}

function formatDay(d: Date): string {
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
