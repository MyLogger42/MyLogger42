import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAccessTokens } from '../hooks/useAccessTokens';
import type { IssuedKey } from '../api/types';
import { KeyRevealModal } from './KeyRevealModal';
import { KeysSection } from './KeysSection';
import { McpSetupSnippets } from './McpSetupSnippets';

interface Props {
  projectSlug?: string;
  projectName?: string;
  showFullLink?: boolean;
}

// McpAccessPanel manages global read-only MCP tokens (mlr_...) and
// surfaces the one-time reveal modal with client setup snippets. Shared by
// AgentAccessPage (/agent-access) and per-project SettingsPage.
export function McpAccessPanel({
  projectSlug,
  projectName,
  showFullLink = false,
}: Props) {
  const { tokens, loading, error, issue, revoke } = useAccessTokens();
  const [revealed, setRevealed] = useState<IssuedKey | null>(null);
  const endpoint = `${window.location.origin}/mcp`;

  return (
    <>
      <KeysSection
        title="Agent access tokens (MCP)"
        emptyText="No MCP tokens yet. Issue one to let an AI agent read your logs."
        labelPlaceholder="claude-code-laptop"
        issueButtonLabel="Issue new token"
        confirmRevokeMessage={(k) =>
          `Revoke MCP token ${k.prefix}? Any agent using it will immediately get 401.`
        }
        loading={loading}
        showLastUsed={false}
        showRevokedToggle={true}
        keys={tokens}
        onIssue={async (label) => {
          const issued = await issue(label);
          setRevealed(issued);
          return issued;
        }}
        onRevoke={revoke}
      >
        {projectSlug && projectName ? (
          <p>
            MCP tokens (<code>mlr_…</code>) are <strong>global read-only</strong>{' '}
            credentials: one token lets an AI agent inspect every project,
            including <strong>{projectName}</strong> (<code>{projectSlug}</code>),
            at <code>{endpoint}</code>.{' '}
            {showFullLink ? (
              <Link to="/agent-access" className="mcp-inline-link">
                Open MCP setup guide &rarr;
              </Link>
            ) : null}
          </p>
        ) : (
          <p>
            Read-only tokens (<code>mlr_…</code>) authenticate AI agents against{' '}
            <code>{endpoint}</code>. Tokens span every project and can never
            write, delete, or change settings.
          </p>
        )}
        {error ? <div className="banner banner-error">{error}</div> : null}
      </KeysSection>

      {revealed ? (
        <KeyRevealModal
          title="New MCP access token"
          issued={revealed}
          onClose={() => setRevealed(null)}
        >
          <McpSetupSnippets
            endpoint={endpoint}
            tokenValue={revealed.value}
            projectSlug={projectSlug}
          />
        </KeyRevealModal>
      ) : null}
    </>
  );
}
