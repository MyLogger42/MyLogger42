import { useState } from 'react';

type SnippetTab = 'claude' | 'json' | 'http';

interface Props {
  endpoint: string;
  tokenValue?: string;
  projectSlug?: string;
}

const TABS: { id: SnippetTab; label: string }[] = [
  { id: 'claude', label: 'Claude Code' },
  { id: 'json', label: 'JSON config' },
  { id: 'http', label: 'HTTP' },
];

// McpSetupSnippets renders copyable client configuration snippets for
// connecting AI agents to the /mcp Streamable HTTP endpoint.
export function McpSetupSnippets({
  endpoint,
  tokenValue = 'mlr_...',
  projectSlug,
}: Props) {
  const [tab, setTab] = useState<SnippetTab>('claude');
  const [copied, setCopied] = useState(false);

  const snippet = buildSnippet(tab, endpoint, tokenValue);

  function copySnippet() {
    navigator.clipboard.writeText(snippet).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      },
      () => {
        // Clipboard write can fail in insecure contexts; ignore.
      },
    );
  }

  return (
    <div className="mcp-snippets">
      <div className="mcp-tabs" role="tablist" aria-label="MCP client configuration">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={tab === t.id ? 'mcp-tab mcp-tab-active' : 'mcp-tab'}
            onClick={() => {
              setTab(t.id);
              setCopied(false);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mcp-code-wrap">
        <pre className="modal-key mcp-code-block">{snippet}</pre>
        <button
          type="button"
          className="btn-quiet mcp-copy-btn"
          onClick={copySnippet}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      {projectSlug ? (
        <p className="mcp-hint">
          Suggested prompt: <code>Inspect recent errors in project {projectSlug}</code>
        </p>
      ) : null}
    </div>
  );
}

function buildSnippet(tab: SnippetTab, endpoint: string, tokenValue: string): string {
  switch (tab) {
    case 'claude':
      return `claude mcp add --transport http mylogger42 ${endpoint} --header "Authorization: Bearer ${tokenValue}"`;
    case 'json':
      return JSON.stringify(
        {
          mcpServers: {
            mylogger42: {
              type: 'http',
              url: endpoint,
              headers: {
                Authorization: `Bearer ${tokenValue}`,
              },
            },
          },
        },
        null,
        2,
      );
    case 'http':
      return `Endpoint: ${endpoint}\nHeader:   Authorization: Bearer ${tokenValue}`;
  }
}
