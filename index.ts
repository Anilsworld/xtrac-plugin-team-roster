/**
 * xTrac Team Roster Plugin
 *
 * Injects the current agent roster into the pre-prompt context at every
 * session start, so an agent knows its teammates without having to call
 * `agents_list` as a first turn. Closes the gap where MiniMax-primary
 * admin agents skip the 2-step (discover → spawn) protocol and fabricate
 * or self-reference agentIds when delegating.
 *
 * Source of truth: openclaw.config.agents.list (from api.config snapshot).
 * The snapshot is refreshed whenever the gateway reloads — per fork
 * behavior any agents-list change triggers a gateway reload — so the
 * roster injection stays current without explicit refetch.
 *
 * Upstream alignment: uses `before_agent_start` hook exactly as upstream
 * intended (runtime context priming, mirror of memory-lancedb's pattern).
 * No fork-core changes, no per-workspace AGENTS.md regeneration, no
 * extra RPC traffic.
 */

type AgentEntry = {
  id?: string;
  name?: string;
  default?: boolean;
  identity?: {
    name?: string;
    emoji?: string;
  };
};

type PluginApi = {
  config?: {
    agents?: {
      list?: AgentEntry[];
    };
  };
  logger: {
    info?: (...args: unknown[]) => void;
    warn: (...args: unknown[]) => void;
  };
  registerHook: (
    events: string | string[],
    handler: (
      event: Record<string, unknown>,
      ctx: { agentId?: string; sessionKey?: string },
    ) => Record<string, unknown> | void,
    opts?: { name?: string; priority?: number },
  ) => void;
};

function buildRosterBlock(agents: AgentEntry[], selfId: string | undefined): string | null {
  const peers = agents.filter((a) => {
    const id = (a.id ?? "").trim();
    if (!id) {
      return false;
    }
    if (selfId && id === selfId) {
      return false;
    }
    return true;
  });
  if (peers.length === 0) {
    return null;
  }

  const lines: string[] = [
    "## Your Team",
    "Delegate specialised work to these agents via " +
      "`sessions_spawn({ agentId: '...', task: '...', runtime: 'subagent' })`. " +
      "The `agentId` MUST come from this list — never fabricate or pass your own id.",
    "",
  ];
  for (const a of peers) {
    const id = a.id!.trim();
    const display = a.identity?.name?.trim() || a.name?.trim() || id;
    const emoji = a.identity?.emoji?.trim() ?? "";
    lines.push(`- \`${id}\`${emoji ? ` ${emoji}` : ""} — ${display}`);
  }
  return lines.join("\n");
}

export default function register(api: PluginApi): void {
  api.registerHook(
    ["before_agent_start"],
    (_event, ctx): Record<string, unknown> => {
      try {
        const all = api.config?.agents?.list;
        if (!Array.isArray(all) || all.length === 0) {
          return {};
        }
        const block = buildRosterBlock(all, ctx?.agentId);
        if (!block) {
          return {};
        }
        // The hook return is merged into the session's runtime context.
        // Openclaw renders `context.*` fields into the pre-prompt block
        // the model sees before the first user message — same channel
        // used by memory-lancedb and xtrac-workspace-admin.
        return { context: { xtrac_team_roster: block } };
      } catch (err) {
        api.logger.warn(`[xtrac-team-roster] hook failed: ${String(err)}`);
        return {};
      }
    },
    { name: "xtrac-team-roster:inject", priority: 50 },
  );
  api.logger.info?.("[xtrac-team-roster] registered before_agent_start hook");
}
