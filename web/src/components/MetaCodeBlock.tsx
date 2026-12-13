import { useState } from 'react';
import { parseStackLine, type ClassifiedMeta } from './metaFormat';

interface Props {
  label: string;
  classified: ClassifiedMeta;
}

export function MetaCodeBlock({ label, classified }: Props) {
  const [wrap, setWrap] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [copied, setCopied] = useState(false);

  const isStack = classified.kind === 'stacktrace' && !showRaw;
  const displayText = showRaw ? classified.raw : classified.formatted;
  const lines = displayText.split('\n');
  const lineCountLabel = lines.length === 1 ? '1 line' : `${lines.length} lines`;
  const hasRawDiff = classified.kind === 'json-string' || (classified.kind === 'stacktrace' && classified.raw !== classified.formatted);

  function handleCopy() {
    navigator.clipboard.writeText(displayText).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      },
      () => {
        // Clipboard write can fail (insecure context, perms); ignore.
      },
    );
  }

  return (
    <div
      className={`meta-code-block ${isStack ? 'meta-code-block-stack' : ''}`}
      data-kind={classified.kind}
    >
      <div className="meta-code-header">
        <span className="meta-code-title">
          <span className="meta-code-key">{label}</span>
          {classified.language ? (
            <span className="meta-code-badge">{classified.language}</span>
          ) : null}
          <span className="meta-code-count">{lineCountLabel}</span>
        </span>
        <span className="meta-code-actions">
          {hasRawDiff ? (
            <button
              type="button"
              className="btn-quiet meta-code-btn"
              onClick={() => setShowRaw((r) => !r)}
              aria-pressed={showRaw}
            >
              {showRaw ? 'Formatted' : 'Raw'}
            </button>
          ) : null}
          <button
            type="button"
            className="btn-quiet meta-code-btn"
            onClick={() => setWrap((w) => !w)}
            aria-pressed={wrap}
          >
            {wrap ? 'No wrap' : 'Wrap'}
          </button>
          <button
            type="button"
            className="btn-quiet meta-code-btn"
            onClick={handleCopy}
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </span>
      </div>
      <div className={`meta-code-body ${wrap ? 'meta-code-wrap' : ''}`}>
        {isStack ? (
          <StackTraceLines lines={lines} />
        ) : (
          <NumberedCodeLines lines={lines} />
        )}
      </div>
    </div>
  );
}

function NumberedCodeLines({ lines }: { lines: string[] }) {
  return (
    <table className="meta-code-table">
      <tbody>
        {lines.map((line, idx) => (
          <tr key={idx}>
            <td className="meta-code-ln" aria-hidden="true">
              {idx + 1}
            </td>
            <td className="meta-code-line">{line.length > 0 ? line : ' '}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function StackTraceLines({ lines }: { lines: string[] }) {
  return (
    <table className="meta-code-table meta-stack-table">
      <tbody>
        {lines.map((line, idx) => {
          const parsed = parseStackLine(line, idx);
          return (
            <tr key={idx} className={`stack-line stack-line-${parsed.kind}`}>
              <td className="meta-code-ln" aria-hidden="true">
                {idx + 1}
              </td>
              <td className="meta-code-line">
                {parsed.prefix !== undefined || parsed.fn !== undefined || parsed.location !== undefined ? (
                  <>
                    {parsed.prefix ? <span className="stack-prefix">{parsed.prefix}</span> : null}
                    {parsed.fn ? <span className="stack-fn">{parsed.fn}</span> : null}
                    {parsed.location ? <span className="stack-loc">{parsed.location}</span> : null}
                  </>
                ) : line.length > 0 ? (
                  line
                ) : (
                  ' '
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
