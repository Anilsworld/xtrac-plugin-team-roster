# xtrac-plugin-team-roster

Injects the live team roster (agent ids + display names) into every agent's pre-prompt at session start so delegation calls (`sessions_spawn`) always have valid `agentId` values — no call to `agents_list` required. Reads from openclaw.config.agents.list so the roster stays fresh whenever an agent is added/removed (gateway reload keeps the plugin's config snapshot current).

Plugin id: `xtrac-team-roster` · version: `1.0.0`

## Install (via OpenClaw gateway)

```json
{
  "plugins": {
    "install": [
      { "source": "npm", "spec": "github:Anilsworld/xtrac-plugin-team-roster#v1.0.0" }
    ]
  }
}
```

Or pin by commit SHA for reproducible installs:

```json
{ "source": "npm", "spec": "github:Anilsworld/xtrac-plugin-team-roster#<sha>" }
```

## Origin

Relocated from `xTrac-AI/extensions/xtrac-team-roster/` as part of Track 3 (zero fork-core dependencies, upstream-primitive-only).
