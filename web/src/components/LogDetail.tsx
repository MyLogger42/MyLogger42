import { useState } from 'react';
import type { LogEntry } from '../api/types';
import { LevelBadge } from './LevelBadge';

interface Props {
  entry: LogEntry;
  onClose?: () => void;
}

type CopyTarget = 'message' | 'json';

// LogDetail renders a single entry: header with actions, timestamps
// (local + UTC), the full message, and metadata as a key/value table
// with the raw JSON one click away. Used as an expanded row inside
// LogList — not a route — to keep navigation in the URL focused on the
// query, not the selection.
export function LogDetail({ entry, onClose }: Props) {
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const metadata = entry.metadata ?? {};
  const metaEntries = Object.entries(metadata);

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

  const lagMs = new Date(entry.receivedAt).getTime() - new Date(entry.timestamp).getTime();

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
          {lagMs > 1000 ? (
            <span className="log-detail-lag">+{formatLag(lagMs)} after timestamp</span>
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

function formatLag(ms: number): string {
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)}m`;
  return `${(ms / 3_600_000).toFixed(1)}h`;
}
