import { useState } from 'react';
import type { LogEntry } from '../api/types';
import { LevelBadge } from './LevelBadge';

interface Props {
  entry: LogEntry;
  onClose?: () => void;
}

type CopyTarget = 'message' | 'json';

// LogDetail renders a single entry: header with actions, timestamps
// (local + UTC + relative), the full message, and metadata as a
// key/value table with the raw JSON one click away. Used as an expanded
// row inside LogList — not a route — to keep navigation in the URL
// focused on the query, not the selection.
export function LogDetail({ entry, onClose }: Props) {
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const metadata = entry.metadata ?? {};
  const metaEntries = Object.entries(metadata);

  const tsMs = Date.parse(entry.timestamp);
  const receivedMs = Date.parse(entry.receivedAt);
  const ingestLagMs =
    Number.isFinite(tsMs) && Number.isFinite(receivedMs) ? receivedMs - tsMs : null;

  function copy(target: CopyTarget, text: string) {
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(target);
        window.setTimeout(() => setCopied(null), 1500);
      },
      () => {
        // Clipboard write can fail (insecure context, perms); ignore.
      },
    );
  }

  return (
    <div className="log-detail">
      <header className="log-detail-header">
        <LevelBadge level={entry.level} />
        <span className="log-detail-service">{entry.service}</span>
        <code className="log-detail-id">{entry.id}</code>
        <span className="log-detail-actions">
          <button type="button" className="btn-quiet" onClick={() => copy('message', entry.message)}>
            {copied === 'message' ? 'Copied' : 'Copy message'}
          </button>
          <button
            type="button"
            className="btn-quiet"
            onClick={() => copy('json', JSON.stringify(entry, null, 2))}
          >
            {copied === 'json' ? 'Copied' : 'Copy JSON'}
          </button>
          {onClose ? (
            <button type="button" className="btn-quiet" onClick={onClose}>
              Close
            </button>
          ) : null}
        </span>
      </header>

      <dl className="log-detail-grid">
        <dt>timestamp</dt>
        <dd>
          <Instant iso={entry.timestamp} />
        </dd>
        <dt>received</dt>
        <dd>
          <Instant iso={entry.receivedAt} />
          {ingestLagMs !== null && ingestLagMs > 1000 ? (
            <span className="log-detail-lag">{formatLag(ingestLagMs)} after timestamp</span>
          ) : null}
        </dd>
      </dl>

      <pre className="log-detail-message">{entry.message}</pre>

      <section className="log-detail-meta">
        <h4>metadata</h4>
        {metaEntries.length === 0 ? (
          <div className="log-detail-empty">No metadata</div>
        ) : (
          <table className="meta-table">
            <tbody>
              {metaEntries.map(([k, v]) => (
                <tr key={k}>
                  <th scope="row">{k}</th>
                  <td>
                    <MetaValue value={v} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <details>
          <summary>Raw JSON</summary>
          <pre className="log-detail-json">{JSON.stringify(entry.metadata, null, 2)}</pre>
        </details>
      </section>
    </div>
  );
}

function Instant({ iso }: { iso: string }) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return <>{iso}</>;
  return (
    <>
      <span>{d.toLocaleString()}</span>
      <span className="log-detail-utc">{iso}</span>
      <RelativeTime iso={iso} />
    </>
  );
}

function MetaValue({ value }: { value: unknown }) {
  if (value !== null && typeof value === 'object') {
    return <pre className="meta-json">{JSON.stringify(value, null, 2)}</pre>;
  }
  const kind = value === null ? 'null' : typeof value;
  return <span className={`meta-${kind}`}>{String(value)}</span>;
}

function RelativeTime({ iso }: { iso: string }) {
  const rel = formatRelativeTime(iso);
  if (!rel) return null;
  return <span className="log-detail-rel"> ({rel})</span>;
}

function formatRelativeTime(iso: string, nowMs = Date.now()): string | null {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return null;
  const diffMs = nowMs - ts;
  if (diffMs < 0) {
    const aheadSec = Math.floor(-diffMs / 1000);
    return aheadSec < 1 ? 'just now' : `in ${aheadSec}s`;
  }
  if (diffMs < 1000) return 'just now';
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  return `${days}d ago`;
}

function formatLag(lagMs: number): string {
  if (lagMs < 60_000) {
    return `+${(lagMs / 1000).toFixed(1)}s`;
  }
  const totalSec = Math.floor(lagMs / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  if (min < 60) {
    return `+${min}m ${sec}s`;
  }
  const hr = Math.floor(min / 60);
  const remMin = min % 60;
  return `+${hr}h ${remMin}m`;
}
