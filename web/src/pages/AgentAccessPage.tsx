import { useState } from 'react';
import { McpAccessPanel } from '../components/McpAccessPanel';
import { McpSetupSnippets } from '../components/McpSetupSnippets';

const MCP_TOOLS = [
  { name: 'list_projects', desc: 'List log projects with slug, name, retention, and archived state.' },
  { name: 'list_services', desc: 'List services that have logged to a project with first/last seen and counts.' },
  { name: 'log_stats', desc: 'Histogram over time, per-level totals, and top repeated messages.' },
  { name: 'search_logs', desc: 'Search entries by service, level, RFC3339 time range, and substring (max 200).' },
  { name: 'get_log', desc: 'Fetch a single log entry by id, including full metadata.' },
];

// AgentAccessPage is the dedicated global management page (/agent-access)
// for read-only MCP credentials (mlr_...) and client setup snippets.
export function AgentAccessPage() {
  const endpoint = `${window.location.origin}/mcp`;
  const [copiedUrl, setCopiedUrl] = useState(false);

  function copyEndpoint() {
    navigator.clipboard.writeText(endpoint).then(
      () => {
        setCopiedUrl(true);
        window.setTimeout(() => setCopiedUrl(false), 1500);
      },
      () => {
        // Clipboard write can fail in insecure contexts; ignore.
      },
    );
  }

  return (
    <section className="page page-settings">
      <header className="projects-header">
        <div>
          <h1 className="mcp-page-title">Agent access (MCP)</h1>
          <p className="mcp-page-subtitle">
            Connect AI agents via Streamable HTTP to inspect projects, stats, and logs.
          </p>
        </div>
      </header>

      <section className="settings-section">
        <h2>MCP endpoint</h2>
        <p>
          Point MCP clients at this URL with an <code>Authorization: Bearer mlr_…</code>{' '}
          header. Ingest keys (<code>mlk_…</code>) are rejected here.
        </p>
        <div className="mcp-endpoint-row">
          <code className="mcp-endpoint-url">{endpoint}</code>
          <button type="button" className="btn-quiet" onClick={copyEndpoint}>
            {copiedUrl ? 'Copied' : 'Copy URL'}
          </button>
        </div>
      </section>

      <McpAccessPanel />

      <section className="settings-section">
        <h2>Client setup</h2>
        <p>
          Issue a token above, then replace <code>mlr_...</code> with your token value
          (or copy the pre-filled snippet shown right after issuing).
        </p>
        <McpSetupSnippets endpoint={endpoint} />
      </section>

      <section className="settings-section">
        <h2>Available read-only tools</h2>
        <table className="keys-table mcp-tools-table">
          <thead>
            <tr>
              <th>Tool</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {MCP_TOOLS.map((tool) => (
              <tr key={tool.name}>
                <td><code>{tool.name}</code></td>
                <td>{tool.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </section>
  );
}
