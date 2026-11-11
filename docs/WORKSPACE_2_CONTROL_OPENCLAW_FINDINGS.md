# Workspace-2 / Control OpenClaw — Architecture Investigation Findings

**Date:** 2026-04-05  
**Status:** Investigation complete — workspace-2 as originally described is NOT feasible from the current architecture  
**Verdict:** Do not implement. See recommendations for feasible alternatives.

---

## Executive Summary

Each fresh workspace container runs the `openclaw` CLI gateway exclusively as a **WebSocket-only RPC endpoint**. There is no built-in HTTP-served "Control" web UI inside any container. The `controlUi.dangerouslyDisableDeviceAuth` flag in the container config is a WebSocket authentication bypass for the backend-to-container connection, not a reference to a surfaceable web interface.

`workspace-2` as described — wrapping a built-in OpenClaw control surface in a Clawdbhai shell — **cannot be built from the current architecture** because that surface does not exist.

---

## Container Architecture: What Actually Runs

### Docker Image
- **Image:** `clawdbhai-workspace:latest` (Node 22 Alpine + `npm install -g openclaw@latest`)
- **Entrypoint:** `openclaw gateway run --bind lan --port 18789 --force`
- **Exposed port:** `18789/tcp` — WebSocket only

### Port Binding
- Each container's port 18789 is mapped to a random host port in the range 19000–19999, bound to `127.0.0.1` only (never public).
- Example live container: `127.0.0.1:19004 → 18789/tcp`

### Container Security Profile
- All Linux capabilities dropped (`CapDrop: ["ALL"]`)
- `no-new-privileges:true`
- PID limit: 100
- Memory limit: 512 MB
- Per-user named volume: `clawdbhai_ws_${userId}:/root/.openclaw`

### What the Gateway Does
The OpenClaw gateway exposes a **JSON-RPC-style WebSocket protocol**, not HTTP. The Express backend connects to it as a WebSocket client with a bearer token. Methods available:
- `agents.list`, `agents.create`, `agents.delete`
- `agent` (execute a turn, streaming lifecycle/tool events)
- `skills.status`, `tools.catalog`
- `cron.list`, `cron.add`, `cron.remove`

All user interaction goes through: `Browser → Express → WebSocket → Container → Agent`. There is no HTTP path inside the container.

---

## The `controlUi.dangerouslyDisableDeviceAuth` Flag

**Source:** `workspaces/entrypoint.sh`, injected into `/root/.openclaw/openclaw.json` at container boot.

```json
"controlUi": {
  "dangerouslyDisableDeviceAuth": true
}
```

**What it actually does:**  
This flag tells the OpenClaw gateway to accept WebSocket connections authenticated with a bearer token alone, without requiring the normal device-pairing handshake. The Express backend connects using `User-Agent: clawdbhai/1.0 (linux)` and a bearer token in the `Authorization` header. The `dangerouslyDisableDeviceAuth` flag lets this succeed without the challenge/pairing flow that desktop apps go through.

**What it does NOT do:**  
It does not enable, configure, or surface an HTTP web dashboard. There is no web UI to disable auth for.

---

## The Existing `/api/workspace/proxy/*` Route

There is an authenticated HTTP reverse proxy at `/api/workspace/proxy/*` in `server/routes/workspace.ts`. It:
- Requires user auth (`requireAuth`)
- Resolves the user's container port
- Injects the container's bearer token into the proxy request

However, the container gateway speaks **WebSocket only**. HTTP requests to this proxy receive `Internal Server Error` because the gateway has no HTTP handler. This proxy was likely scaffolded for potential future use or for non-gateway HTTP services that may run inside containers in the future.

---

## Evidence Summary

| Claim | Status | Source |
|---|---|---|
| Container runs OpenClaw gateway | **Confirmed** | `workspaces/entrypoint.sh`, `docker ps`, `docker inspect` |
| Gateway protocol is WebSocket-only on 18789 | **Confirmed** | Live container response, `workspace.ts` WS client code |
| No built-in HTTP dashboard inside container | **Confirmed** | HTTP curl to container port returns error; no HTTP handler in gateway |
| `controlUi` key enables a surfaceable web UI | **False** | Flag is a WS auth bypass, not a UI configuration |
| `/api/workspace/proxy/*` exists | **Confirmed** | `server/routes/workspace.ts` lines 878+ |
| Proxy can surface container HTTP content | **Not feasible today** | Gateway doesn't speak HTTP |
| OpenClaw Control UI accessible from Express | **No** | No HTTP server in container to proxy |

---

## What workspace-2 Cannot Be (Today)

The following implementation is **not feasible** without substantial new work:
- Embedding an OpenClaw control UI in an iframe
- Proxying a container-local web dashboard
- Mounting a nested route that loads from the container

These are not feasible because **no HTTP server exists inside the container to serve that content**.

---

## Feasible Next Steps (If workspace-2 Is Still Wanted)

Three genuinely buildable alternatives, in order of effort:

### Option A — Enhanced Clawdbhai Shell (Recommended, Lowest Risk)
Build `workspace-2` as a new Clawdbhai-designed page (`/workspace-2`) that uses the **same WebSocket/API surface already available** but with a richer UI: terminal-style message view, live tool execution feed, agent switching, cron management, and skill visibility — all within the Clawdbhai shell. No new container work needed. This is entirely a frontend+Express layer built on top of the existing `/api/workspace/*` endpoints.

### Option B — Serve OpenClaw Web UI from Container (High Effort)
Rebuild the container image to **also run OpenClaw's TUI/web UI on a second port** (e.g., 18790 inside the container, mapped to a different host port). Then update the Dockerfile, entrypoint, docker.ts port bindings, and proxy route to surface that HTTP endpoint. This is real build work on the container image and provisioning layer.

### Option C — Embedded Mission Control for Workspace
The existing Mission Control (FastAPI + Next.js on ports 8000/3000, proxied at `clawdbhai.com/p/mc-api`) already has agent/gateway management APIs. A `workspace-2` page could embed or link to a user-scoped Mission Control view. However, Mission Control is currently protected by a different auth token and is not user-scoped per-account.

---

## Recommendation

**Do not fake workspace-2.** The built-in control surface does not exist in the current container architecture.

If workspace-2 is a product priority, **Option A** is the right path: a new dedicated page that surfaces workspace capabilities (chat, agents, crons, skills, tools, file editor) in a richer, more power-user-oriented layout using the existing API surface. This is fully buildable today without changing the container image or breaking anything.

---

## What Was Left Untouched

Per the investigation mandate:
- No changes were made to the current workspace (`/my-workspace`, `MyWorkspace.tsx`, `server/routes/workspace.ts`)
- No changes were made to container provisioning, images, or the workspace controller
- No stub `workspace-2` implementation was created
- The findings document is the only artifact created

---

*Investigation performed 2026-04-05. Evidence from: `workspaces/Dockerfile`, `workspaces/entrypoint.sh`, `server/lib/docker.ts`, `server/lib/workspace-controller.ts`, `server/routes/workspace.ts`, live `docker ps` and `docker inspect` output.*
