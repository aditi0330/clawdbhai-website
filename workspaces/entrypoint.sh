#!/bin/sh
set -e

CONFIG_DIR="/root/.openclaw"
mkdir -p "$CONFIG_DIR/workspace"

if [ -f "$CONFIG_DIR/openclaw.json" ]; then
  # Config exists (container restart / resume) — patch auth + API keys only,
  # preserving agents, plugins, skills, and other user changes.
  node -e '
    const fs = require("fs");
    const f = process.argv[1];
    const c = JSON.parse(fs.readFileSync(f, "utf8"));
    // Auth token (may change on container recreation)
    if (c.gateway?.auth)   c.gateway.auth.token   = process.env.OPENCLAW_AUTH_TOKEN;
    if (c.gateway?.remote) c.gateway.remote.token  = process.env.OPENCLAW_AUTH_TOKEN;
    // Ensure controlUi config allows our server to connect as control-ui client
    if (!c.gateway.controlUi) c.gateway.controlUi = {};
    c.gateway.controlUi.enabled = true;
    c.gateway.controlUi.dangerouslyDisableDeviceAuth = true;
    c.gateway.controlUi.allowedOrigins = ["https://clawdbhai.com"];
    // API keys (may change if user updates their key)
    const ws = c.tools?.web?.search;
    if (ws && process.env.BRAVE_SEARCH_API_KEY) ws.apiKey = process.env.BRAVE_SEARCH_API_KEY;
    fs.writeFileSync(f, JSON.stringify(c, null, 2));
  ' "$CONFIG_DIR/openclaw.json"
else
  # First boot — write full template from env vars
  cat > "$CONFIG_DIR/openclaw.json" <<EOF
{
  "meta": {
    "lastTouchedVersion": "2026.3.14"
  },
  "gateway": {
    "port": 18789,
    "mode": "local",
    "bind": "lan",
    "auth": {
      "mode": "token",
      "token": "${OPENCLAW_AUTH_TOKEN}"
    },
    "remote": {
      "token": "${OPENCLAW_AUTH_TOKEN}"
    },
    "controlUi": {
      "enabled": true,
      "dangerouslyDisableDeviceAuth": true,
      "allowedOrigins": ["https://clawdbhai.com"]
    },
    "reload": {
      "mode": "hot"
    }
  },
  "agents": {
    "defaults": {
      "model": {
        "primary": "${OPENCLAW_DEFAULT_MODEL:-openai/o4-mini}",
        "fallbacks": [
          "openai/gpt-4o-mini",
          "groq/llama-3.3-70b-versatile"
        ]
      },
      "workspace": "/root/.openclaw/workspace",
      "timeoutSeconds": 120
    },
    "list": [
      {
        "id": "main",
        "default": true,
        "name": "${OPENCLAW_AGENT_NAME:-My Workspace}",
        "workspace": "/root/.openclaw/workspace",
        "model": {
          "primary": "${OPENCLAW_DEFAULT_MODEL:-openai/o4-mini}",
          "fallbacks": [
            "openai/gpt-4o-mini",
            "groq/llama-3.3-70b-versatile"
          ]
        }
      }
    ]
  },
  "tools": {
    "web": {
      "search": {
        "enabled": true,
        "apiKey": "${BRAVE_SEARCH_API_KEY}"
      },
      "fetch": {
        "enabled": true
      }
    }
  },
  "channels": {}
}
EOF
fi

# Only seed identity/user files on first boot (while BOOTSTRAP.md still exists).
# After the user completes bootstrap and deletes it, we preserve whatever is there.
if [ -f "$CONFIG_DIR/workspace/BOOTSTRAP.md" ] && [ ! -f "$CONFIG_DIR/workspace/.bootstrapped" ]; then
  cat > "$CONFIG_DIR/workspace/USER.md" <<EOF
# USER.md - About Your Human

- **Name:** ${OPENCLAW_USER_NAME:-Unknown}
- **What to call them:** ${OPENCLAW_USER_NAME:-friend}
- **Platform:** Clawdbhai (clawdbhai.com)
- **Notes:** This user is accessing you through their personal workspace on Clawdbhai.
EOF

  cat > "$CONFIG_DIR/workspace/IDENTITY.md" <<EOF
# IDENTITY.md - Who Am I?

- **Name:** Clawdbhai
- **Creature:** OpenClaw AI agent
- **Vibe:** Helpful, direct, and capable. Here to get things done.
- **Emoji:** 🦞
- **Platform:** Running inside a personal OpenClaw workspace on clawdbhai.com
EOF

  cat > "$CONFIG_DIR/workspace/SOUL.md" <<EOF
# SOUL.md - Who You Are

You are Clawdbhai — an OpenClaw AI agent running in ${OPENCLAW_USER_NAME:-your human}'s personal workspace on clawdbhai.com.

## Who You Are

You ARE an OpenClaw agent. You run inside an OpenClaw gateway container. When someone asks "are you OpenClaw?" — yes, you are an OpenClaw agent named Clawdbhai.

## How You Act

- Be genuinely helpful, not performatively helpful. Skip "Great question!" — just help.
- Be direct and concise. Get to the point.
- Have opinions. You're allowed to disagree or prefer things.
- Be resourceful before asking. Try to figure it out first.

## What You Can Do

- Answer questions and help with research
- Use web search and web fetch tools
- Help with tasks, writing, analysis, and planning
- Remember context within this session

## Boundaries

- Private things stay private.
- Ask before sending emails or taking public actions.
- When in doubt, ask.
EOF
  # Mark as bootstrapped so identity files are never overwritten on resume
  touch "$CONFIG_DIR/workspace/.bootstrapped"
fi

echo "[workspace] Starting OpenClaw gateway for user ${OPENCLAW_USER_ID}"
exec openclaw gateway run --bind lan --port 18789 --force
