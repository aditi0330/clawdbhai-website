import { Router } from "express";
import { randomUUID } from "crypto";
import WebSocket from "ws";
import { createProxyMiddleware } from "http-proxy-middleware";
import {
  getOrCreate,
  ensureRunning,
  hibernateWorkspace,
  touchWorkspace,
} from "../lib/workspace-controller";
import { readContainerFile, listContainerDir, writeContainerFile, execInContainer } from "../lib/docker";
import { db } from "../db";
import { agentInstalls, chatMessages } from "@shared/schema";
import { eq, and, asc, inArray } from "drizzle-orm";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  if (!req.user) return res.status(401).json({ error: "Not authenticated" });
  next();
}

// ── OpenClaw WebSocket chat ────────────────────────────────────────────────────

interface ProgressEvent {
  label: string;
  tool: string | null;
  toolUseId: string | null;
}

function describeFrame(payload: any): string {
  const tool: string = payload.tool ?? "";
  const input: any  = payload.input ?? {};
  const label: string = payload.label ?? "";

  if (payload.stream === "lifecycle") {
    return label || "Agent thinking…";
  }

  const cap = (s: string, n = 60) => s.length > n ? s.slice(0, n) + "…" : s;
  const basename = (p: string) => p.split("/").pop() ?? p;

  switch (tool) {
    case "web_search":   return cap(`Searching the web for "${input.query ?? "…"}"`);
    case "web_fetch":    return cap(`Fetching ${input.url ?? "page"}`);
    case "exec":
    case "bash":         return cap(`Running: ${input.command ?? input.cmd ?? "command"}`);
    case "read":
    case "file_read":    return cap(`Reading ${basename(input.path ?? input.file_path ?? "file")}`);
    case "write":
    case "file_write":   return cap(`Writing ${basename(input.path ?? input.file_path ?? "file")}`);
    case "memory_search":return cap(`Searching memory: "${input.query ?? "…"}"`);
    case "image_generate": return "Generating image…";
    case "browser":      return cap(`Browser: ${input.action ?? "navigating"}`);
    default:             return tool ? cap(`Running tool: ${tool}`) : "Working…";
  }
}

function callWorkspaceAgent(
  port: number,
  authToken: string,
  message: string,
  timeoutMs = 120_000,
  onProgress?: (evt: ProgressEvent) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`, {
      headers: {
        Authorization: `Bearer ${authToken}`,
        "User-Agent": "clawdbhai/1.0 (linux)",
      },
    });

    let settled = false;
    const done = (err: Error | null, result?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { ws.close(); } catch {}
      if (err) reject(err);
      else resolve(result!);
    };

    const timer = setTimeout(
      () => done(new Error("Workspace gateway timed out")),
      timeoutMs
    );

    const reqId     = randomUUID();
    const connectId = randomUUID();
    let connected   = false;
    let accepted    = false;  // true after gateway acks the agent request

    ws.on("message", (raw) => {
      let msg: any;
      try { msg = JSON.parse(raw.toString()); } catch { return; }

      // Challenge → respond with connect
      // openclaw-tui: treated as operator UI, so dangerouslyDisableDeviceAuth applies
      // and scopes are not cleared for device-less token auth
      if (msg.event === "connect.challenge") {
        ws.send(JSON.stringify({
          type: "req",
          id: connectId,
          method: "connect",
          params: {
            minProtocol: 3,
            maxProtocol: 3,
            client: { id: "openclaw-tui", version: "1.0", platform: "linux", mode: "backend" },
            caps: [],
            auth: { token: authToken },
            role: "operator",
            scopes: ["operator.admin", "operator.read", "operator.write", "operator.approvals", "operator.pairing"],
          },
        }));
        return;
      }

      // Hello-ok → send agent request
      if (!connected && msg.id === connectId) {
        if (msg.ok === false) {
          done(new Error(`Connect failed: ${msg.error?.message ?? "unknown"}`));
          return;
        }
        connected = true;
        ws.send(JSON.stringify({
          type: "req",
          id: reqId,
          method: "agent",
          params: { message, agentId: "main", idempotencyKey: reqId },
        }));
        return;
      }

      // ── res frames: matched by msg.id (accepted + final ok/error) ───────────
      if (connected && msg.type === "res" && msg.id === reqId) {
        const status: string | undefined = msg.payload?.status;

        if (status === "accepted") {
          accepted = true;
          return;
        }
        if (!accepted && msg.ok === false) {
          done(new Error(msg.error?.message ?? "Agent request rejected"));
          return;
        }
        if (status === "ok" || status === "done") {
          const payloads: any[] = msg.payload?.result?.payloads ?? msg.payload?.payloads ?? [];
          const text = payloads
            .filter((p: any) => p.type === "text" || typeof p.text === "string")
            .map((p: any) => p.text ?? p.content ?? "")
            .join("\n")
            .trim();
          if (text) return done(null, text);
          const summary = msg.payload?.summary ?? "";
          if (summary) return done(null, summary);
          done(new Error("Workspace agent returned an empty response"));
          return;
        }
        if (status === "error" || msg.ok === false) {
          done(new Error(msg.error?.message ?? msg.payload?.summary ?? "Agent error"));
          return;
        }
      }

      // ── event frames: matched by runId (streaming lifecycle + assistant) ───
      if (connected && accepted && msg.type === "event" && msg.event === "agent") {
        console.log("[ws-debug] event frame runId=%s reqId=%s stream=%s phase=%s delta=%s",
          msg.payload?.runId, reqId, msg.payload?.stream, msg.payload?.data?.phase,
          msg.payload?.data?.delta ? "(yes)" : "(no)");
      }
      if (connected && accepted && msg.type === "event" && msg.event === "agent"
          && msg.payload?.runId === reqId && onProgress) {
        const stream: string = msg.payload.stream ?? "";
        const data: any = msg.payload.data ?? {};

        if (stream === "lifecycle" && data.phase === "start") {
          onProgress({ label: "Agent working…", tool: null, toolUseId: null });
        } else if (stream === "tool_use") {
          // OpenClaw may emit these in future versions
          onProgress({
            label: describeFrame({ stream, tool: data.tool, input: data.input }),
            tool: data.tool ?? null,
            toolUseId: data.toolUseId ?? null,
          });
        } else if (stream === "assistant" && data.delta) {
          // First text delta = model is now writing the response
          onProgress({ label: "Responding…", tool: null, toolUseId: "responding" });
        }
      }
    });

    ws.on("error", (err) => done(new Error(`WebSocket error: ${err.message}`)));
    ws.on("close", (code, reason) => {
      if (!settled) done(new Error(`Gateway closed unexpectedly (${code}: ${reason?.toString() || "unknown"})`));
    });
  });
}

// ── Generic WebSocket method caller ───────────────────────────────────────────

function callWorkspaceMethod(
  port: number,
  authToken: string,
  method: string,
  params: object = {},
  timeoutMs = 30_000
): Promise<any> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`, {
      headers: {
        Authorization: `Bearer ${authToken}`,
        "User-Agent": "clawdbhai/1.0 (linux)",
      },
    });

    let settled = false;
    const done = (err: Error | null, result?: any) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { ws.close(); } catch {}
      if (err) reject(err);
      else resolve(result);
    };

    const timer = setTimeout(
      () => done(new Error("Workspace gateway timed out")),
      timeoutMs
    );

    const reqId     = randomUUID();
    const connectId = randomUUID();
    let connected   = false;

    ws.on("message", (raw) => {
      let msg: any;
      try { msg = JSON.parse(raw.toString()); } catch { return; }

      if (msg.event === "connect.challenge") {
        ws.send(JSON.stringify({
          type: "req",
          id: connectId,
          method: "connect",
          params: {
            minProtocol: 3,
            maxProtocol: 3,
            client: { id: "openclaw-tui", version: "1.0", platform: "linux", mode: "backend" },
            caps: [],
            auth: { token: authToken },
            role: "operator",
            scopes: ["operator.admin", "operator.read", "operator.write", "operator.approvals", "operator.pairing"],
          },
        }));
        return;
      }

      if (!connected && msg.id === connectId) {
        if (msg.ok === false) {
          done(new Error(`Connect failed: ${msg.error?.message ?? "unknown"}`));
          return;
        }
        connected = true;
        ws.send(JSON.stringify({ type: "req", id: reqId, method, params }));
        return;
      }

      if (connected && msg.id === reqId) {
        if (msg.ok === false) {
          done(new Error(msg.error?.message ?? `Method ${method} failed`));
          return;
        }
        done(null, msg.payload ?? msg.result ?? {});
      }
    });

    ws.on("error", (err) => done(new Error(`WebSocket error: ${err.message}`)));
    ws.on("close", (code, reason) => {
      if (!settled) done(new Error(`Gateway closed unexpectedly (${code}: ${reason?.toString() || "unknown"})`));
    });
  });
}

// ── Routes ─────────────────────────────────────────────────────────────────────

/** GET /api/workspace/me */
router.get("/me", requireAuth, async (req: any, res) => {
  try {
    const ws = await getOrCreate(req.user.id);
    res.json({
      status: ws.status,
      provisionedAt: ws.provisionedAt,
      lastActiveAt: ws.lastActiveAt,
      createdAt: ws.createdAt,
      controlToken: ws.authToken,
    });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /api/workspace/start */
router.post("/start", requireAuth, async (req: any, res) => {
  try {
    const ws = await ensureRunning(req.user.id);
    res.json({
      status: ws.status,
      provisionedAt: ws.provisionedAt,
      lastActiveAt: ws.lastActiveAt,
    });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /api/workspace/stop */
router.post("/stop", requireAuth, async (req: any, res) => {
  try {
    await hibernateWorkspace(req.user.id);
    res.json({ status: "hibernated" });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** GET /api/workspace/agents */
router.get("/agents", requireAuth, async (req: any, res) => {
  // Always load DB-tracked hired agents (available even when container is stopped)
  const dbInstalls = await db
    .select()
    .from(agentInstalls)
    .where(and(
      eq(agentInstalls.userId, req.user.id),
      eq(agentInstalls.type, "workspace_deploy")
    ))
    .catch(() => []);

  const hiredAgents = dbInstalls.map((r) => ({
    id:     r.agentId ?? r.id,
    name:   r.agentName ?? "Hired Agent",
    slug:   r.agentSlug,
    source: "marketplace" as const,
  }));

  try {
    const workspace = await ensureRunning(req.user.id);
    touchWorkspace(req.user.id).catch(() => {});
    let payload = await callWorkspaceMethod(workspace.port!, workspace.authToken, "agents.list");

    // Auto-sync: register any agents that exist on disk but aren't in the gateway yet.
    // The AI can create agents in two ways:
    //   1. A proper workspace-{id}/ dir at /root/.openclaw/workspace-{id}/
    //   2. A subdir inside the main /root/.openclaw/workspace/{id}/ with IDENTITY.md
    // In both cases we call agents.create so they show up in the UI.
    if (workspace.containerId) {
      const registeredIds = new Set((payload?.agents ?? []).map((a: any) => a.id));
      let didCreate = false;

      // Case 1: top-level workspace-* dirs in /root/.openclaw/
      const topEntries = await listContainerDir(workspace.containerId, "/root/.openclaw").catch(() => [] as string[]);
      for (const dir of topEntries.filter((e) => e.startsWith("workspace-") && !e.endsWith(".json"))) {
        const agentId = dir.replace(/^workspace-/, "");
        if (registeredIds.has(agentId)) continue;
        const agentName = agentId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        try {
          await callWorkspaceMethod(workspace.port!, workspace.authToken, "agents.create", {
            name: agentName,
            workspace: `/root/.openclaw/${dir}`,
          });
          registeredIds.add(agentId);
          didCreate = true;
        } catch {}
      }

      // Case 2: subdirs inside /root/.openclaw/workspace/ that have an IDENTITY.md
      // (agents created by the AI writing files inside the main workspace dir)
      const wsSubEntries = await listContainerDir(workspace.containerId, "/root/.openclaw/workspace").catch(() => [] as string[]);
      for (const entry of wsSubEntries) {
        // Skip files and the reserved names
        if (entry.includes(".") || entry === "main") continue;
        if (registeredIds.has(entry)) continue;
        // Only treat as an agent if it has an IDENTITY.md
        const identity = await readContainerFile(workspace.containerId, `/root/.openclaw/workspace/${entry}/IDENTITY.md`).catch(() => null);
        if (!identity) continue;
        const agentName = entry.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        try {
          await callWorkspaceMethod(workspace.port!, workspace.authToken, "agents.create", {
            name: agentName,
            workspace: `/root/.openclaw/workspace/${entry}`,
          });
          registeredIds.add(entry);
          didCreate = true;
        } catch {}
      }

      // Re-fetch the updated list if we registered any new agents
      if (didCreate) {
        payload = await callWorkspaceMethod(workspace.port!, workspace.authToken, "agents.list").catch(() => payload);
      }
    }

    // Merge: container agents take precedence; add any DB-only hired agents not yet in container
    const containerIds = new Set((payload?.agents ?? []).map((a: any) => a.id));
    const extraHired = hiredAgents.filter((h) => !containerIds.has(h.id));

    res.json({
      ...payload,
      agents: [...(payload?.agents ?? []), ...extraHired],
      hiredAgents,
    });
  } catch {
    // Container not available — return DB-only hired agents list
    res.json({ agents: hiredAgents, hiredAgents, defaultId: null });
  }
});

/**
 * POST /api/workspace/agents/sync
 * Scans /root/.openclaw/ in the container for workspace-* directories and
 * registers any that aren't already in agents.list via agents.create.
 */
router.post("/agents/sync", requireAuth, async (req: any, res) => {
  try {
    const workspace = await ensureRunning(req.user.id);
    touchWorkspace(req.user.id).catch(() => {});

    // Get currently registered agents
    const current = await callWorkspaceMethod(workspace.port!, workspace.authToken, "agents.list");
    const registeredIds = new Set((current?.agents ?? []).map((a: any) => a.id));

    const created: string[] = [];

    // Case 1: top-level workspace-* dirs in /root/.openclaw/
    const topEntries = await listContainerDir(workspace.containerId!, "/root/.openclaw").catch(() => [] as string[]);
    for (const dir of topEntries.filter((e) => e.startsWith("workspace-") && !e.endsWith(".json"))) {
      const agentId = dir.replace(/^workspace-/, "");
      if (registeredIds.has(agentId)) continue;
      const agentName = agentId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      try {
        await callWorkspaceMethod(workspace.port!, workspace.authToken, "agents.create", {
          name: agentName,
          workspace: `/root/.openclaw/${dir}`,
        });
        registeredIds.add(agentId);
        created.push(agentId);
      } catch {}
    }

    // Case 2: subdirs inside /root/.openclaw/workspace/ that have an IDENTITY.md
    const wsSubEntries = await listContainerDir(workspace.containerId!, "/root/.openclaw/workspace").catch(() => [] as string[]);
    for (const entry of wsSubEntries) {
      if (entry.includes(".") || entry === "main") continue;
      if (registeredIds.has(entry)) continue;
      const identity = await readContainerFile(workspace.containerId!, `/root/.openclaw/workspace/${entry}/IDENTITY.md`).catch(() => null);
      if (!identity) continue;
      const agentName = entry.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      try {
        await callWorkspaceMethod(workspace.port!, workspace.authToken, "agents.create", {
          name: agentName,
          workspace: `/root/.openclaw/workspace/${entry}`,
        });
        registeredIds.add(entry);
        created.push(entry);
      } catch {}
    }

    // Return updated list
    const updated = await callWorkspaceMethod(workspace.port!, workspace.authToken, "agents.list");
    res.json({ synced: created.length, created, agents: updated?.agents ?? [] });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * DELETE /api/workspace/agents/:agentId
 * Fully removes an agent:
 *   1. Calls agents.delete on the gateway (removes registry entry + IDENTITY.md)
 *   2. rm -rf the agent's workspace directory (wherever it lives)
 *   3. rm -rf /root/.openclaw/agents/{id}/ (session state)
 *   4. Removes the agent_installs DB record if present
 */
router.delete("/agents/:agentId", requireAuth, async (req: any, res) => {
  const { agentId } = req.params;

  // Refuse to delete the built-in main agent
  if (!agentId || agentId === "main") {
    return res.status(400).json({ error: "Cannot delete the main agent" });
  }
  // Sanitize: only allow safe agent IDs (alphanumeric + hyphens)
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(agentId)) {
    return res.status(400).json({ error: "Invalid agent ID" });
  }

  try {
    const workspace = await ensureRunning(req.user.id);
    touchWorkspace(req.user.id).catch(() => {});

    if (!workspace.containerId) {
      return res.status(503).json({ error: "Workspace container unavailable" });
    }

    // Step 1: Get the agent's workspace path before deleting from registry
    const listPayload = await callWorkspaceMethod(workspace.port!, workspace.authToken, "agents.list");
    const agent = (listPayload?.agents ?? []).find((a: any) => a.id === agentId);
    if (!agent) {
      return res.status(404).json({ error: `Agent "${agentId}" not found` });
    }
    const agentWorkspacePath: string = agent.workspace ?? "";

    // Step 2: Deregister from gateway (removes from openclaw.json + deletes IDENTITY.md)
    await callWorkspaceMethod(workspace.port!, workspace.authToken, "agents.delete", { agentId });

    const deleted: string[] = [];
    const errors: string[] = [];

    // Step 3: Delete the agent's workspace directory completely.
    // Guard: must be under /root/.openclaw/ and must not be the shared main workspace.
    const SAFE_BASES = ["/root/.openclaw/workspace-", "/root/.openclaw/workspace/"];
    const isUnderSafeBase = SAFE_BASES.some((b) => agentWorkspacePath.startsWith(b));
    if (agentWorkspacePath && isUnderSafeBase && !agentWorkspacePath.includes("..")) {
      try {
        await execInContainer(workspace.containerId, ["rm", "-rf", agentWorkspacePath]);
        deleted.push(agentWorkspacePath);
      } catch (e: any) {
        errors.push(`workspace dir: ${e.message}`);
      }
    }

    // Step 4: Delete agent session state directory
    const sessionDir = `/root/.openclaw/agents/${agentId}`;
    try {
      await execInContainer(workspace.containerId, ["rm", "-rf", sessionDir]);
      deleted.push(sessionDir);
    } catch (e: any) {
      errors.push(`session dir: ${e.message}`);
    }

    // Step 5: Clean up DB record if this was a marketplace-deployed agent
    await db.delete(agentInstalls)
      .where(and(
        eq(agentInstalls.userId, req.user.id),
        eq(agentInstalls.agentSlug, agentId),
        eq(agentInstalls.type, "workspace_deploy"),
      ))
      .catch(() => {});

    if (errors.length > 0) {
      // Partial — registry is clean but some dirs may remain
      return res.status(207).json({ ok: false, agentId, deleted, errors });
    }

    res.json({ ok: true, agentId, deleted });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** GET /api/workspace/crons */
router.get("/crons", requireAuth, async (req: any, res) => {
  try {
    const workspace = await ensureRunning(req.user.id);
    touchWorkspace(req.user.id).catch(() => {});
    const payload = await callWorkspaceMethod(workspace.port!, workspace.authToken, "cron.list");
    res.json(payload);
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /api/workspace/crons — create a new cron job */
router.post("/crons", requireAuth, async (req: any, res) => {
  const {
    name, description, agentId, enabled, message,
    // Schedule fields
    scheduleKind, schedule, tz, everyAmount, everyUnit, scheduleAt,
    // Execution fields
    timeoutSeconds, sessionTarget, wakeMode, model,
  } = req.body ?? {};

  if (!name?.trim())    return res.status(400).json({ error: "name is required" });
  if (!message?.trim()) return res.status(400).json({ error: "message (prompt) is required" });

  // Build schedule object based on kind
  const kind = scheduleKind || "cron";
  let scheduleObj: any;
  if (kind === "every") {
    const amt = parseInt(everyAmount, 10);
    if (!amt || amt <= 0) return res.status(400).json({ error: "interval amount must be greater than 0" });
    const mult: Record<string, number> = { minutes: 60_000, hours: 3_600_000, days: 86_400_000 };
    scheduleObj = { kind: "every", everyMs: amt * (mult[everyUnit] || 60_000) };
  } else if (kind === "at") {
    if (!scheduleAt?.trim()) return res.status(400).json({ error: "run-at time is required" });
    scheduleObj = { kind: "at", at: new Date(scheduleAt).toISOString() };
  } else {
    const expr = schedule?.trim();
    if (!expr) return res.status(400).json({ error: "cron expression is required" });
    if (expr.split(/\s+/).length !== 5) return res.status(400).json({ error: "schedule must be a 5-part cron expression (e.g. 0 9 * * *)" });
    scheduleObj = { kind: "cron", expr, tz: tz || "UTC" };
  }

  // Build payload
  const payloadObj: any = { kind: "agentTurn", message: message.trim() };
  const ts = parseInt(timeoutSeconds, 10);
  if (ts > 0) payloadObj.timeoutSeconds = ts;
  if (model?.trim()) payloadObj.model = model.trim();

  const params: any = {
    name:          name.trim(),
    agentId:       agentId || "main",
    enabled:       enabled !== false,
    schedule:      scheduleObj,
    sessionTarget: sessionTarget || "isolated",
    wakeMode:      wakeMode || "now",
    payload:       payloadObj,
    delivery:      { mode: "none" },
  };
  if (description?.trim()) params.description = description.trim();

  try {
    const workspace = await ensureRunning(req.user.id);
    touchWorkspace(req.user.id).catch(() => {});
    const result = await callWorkspaceMethod(workspace.port!, workspace.authToken, "cron.add", params);
    res.json(result);
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** PUT /api/workspace/crons/:id — update an existing cron job */
router.put("/crons/:id", requireAuth, async (req: any, res) => {
  const { id } = req.params;
  if (!id) return res.status(400).json({ error: "id is required" });

  const {
    name, description, agentId, enabled, message,
    scheduleKind, schedule, tz, everyAmount, everyUnit, scheduleAt,
    timeoutSeconds, sessionTarget, wakeMode, model,
  } = req.body ?? {};

  // Build patch object for cron.update
  const patch: any = {};

  if (name !== undefined) patch.name = name.trim();
  if (description !== undefined) patch.description = description?.trim() || undefined;
  if (agentId !== undefined) patch.agentId = agentId;
  if (enabled !== undefined) patch.enabled = enabled;
  if (sessionTarget !== undefined) patch.sessionTarget = sessionTarget;
  if (wakeMode !== undefined) patch.wakeMode = wakeMode;

  // Build schedule if schedule fields were provided
  const kind = scheduleKind;
  if (kind) {
    if (kind === "every") {
      const amt = parseInt(everyAmount, 10);
      if (!amt || amt <= 0) return res.status(400).json({ error: "interval amount must be greater than 0" });
      const mult: Record<string, number> = { minutes: 60_000, hours: 3_600_000, days: 86_400_000 };
      patch.schedule = { kind: "every", everyMs: amt * (mult[everyUnit] || 60_000) };
    } else if (kind === "at") {
      if (!scheduleAt?.trim()) return res.status(400).json({ error: "run-at time is required" });
      patch.schedule = { kind: "at", at: new Date(scheduleAt).toISOString() };
    } else {
      const expr = schedule?.trim();
      if (!expr) return res.status(400).json({ error: "cron expression is required" });
      if (expr.split(/\s+/).length !== 5) return res.status(400).json({ error: "schedule must be a 5-part cron expression" });
      patch.schedule = { kind: "cron", expr, tz: tz || "UTC" };
    }
  }

  // Build payload if message was provided
  if (message !== undefined) {
    const payloadObj: any = { kind: "agentTurn", message: message.trim() };
    const ts = parseInt(timeoutSeconds, 10);
    if (ts > 0) payloadObj.timeoutSeconds = ts;
    if (model?.trim()) payloadObj.model = model.trim();
    patch.payload = payloadObj;
  }

  // Always ensure delivery mode is "none" — we deliver via the cron poller
  patch.delivery = { mode: "none" };

  try {
    const workspace = await ensureRunning(req.user.id);
    touchWorkspace(req.user.id).catch(() => {});
    const result = await callWorkspaceMethod(workspace.port!, workspace.authToken, "cron.update", {
      jobId: id,
      patch,
    });
    res.json(result);
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** DELETE /api/workspace/crons/:id — remove a cron job */
router.delete("/crons/:id", requireAuth, async (req: any, res) => {
  const { id } = req.params;
  if (!id) return res.status(400).json({ error: "id is required" });
  try {
    const workspace = await ensureRunning(req.user.id);
    touchWorkspace(req.user.id).catch(() => {});
    await callWorkspaceMethod(workspace.port!, workspace.authToken, "cron.remove", { id });
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** GET /api/workspace/skills */
router.get("/skills", requireAuth, async (req: any, res) => {
  try {
    const workspace = await ensureRunning(req.user.id);
    touchWorkspace(req.user.id).catch(() => {});
    const payload = await callWorkspaceMethod(workspace.port!, workspace.authToken, "skills.status");
    res.json(payload);
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** GET /api/workspace/tools */
router.get("/tools", requireAuth, async (req: any, res) => {
  try {
    const workspace = await ensureRunning(req.user.id);
    touchWorkspace(req.user.id).catch(() => {});
    const payload = await callWorkspaceMethod(workspace.port!, workspace.authToken, "tools.catalog");
    res.json(payload);
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** GET /api/workspace/usage?days=7 — token/cost/session usage from workspace gateway */
router.get("/usage", requireAuth, async (req: any, res) => {
  try {
    const workspace = await ensureRunning(req.user.id);
    touchWorkspace(req.user.id).catch(() => {});

    const days = Math.min(Math.max(parseInt(req.query.days as string, 10) || 7, 1), 90);
    const endDate = new Date().toISOString().split("T")[0];
    const startDate = new Date(Date.now() - days * 86_400_000).toISOString().split("T")[0];

    const [costData, sessionsData] = await Promise.all([
      callWorkspaceMethod(workspace.port!, workspace.authToken, "usage.cost", { days }).catch(() => null),
      callWorkspaceMethod(workspace.port!, workspace.authToken, "sessions.usage", { startDate, endDate, limit: 200 }).catch(() => null),
    ]);

    res.json({ cost: costData, sessions: sessionsData, days });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /api/workspace/deploy — install a marketplace agent into the user's workspace */
router.post("/deploy", requireAuth, async (req: any, res) => {
  const { name, description, model, agentId, agentSlug } = req.body ?? {};
  if (!name?.trim()) return res.status(400).json({ error: "name is required" });

  // Check if already tracked in DB for this user
  const existing_db = agentId ? await db
    .select()
    .from(agentInstalls)
    .where(and(
      eq(agentInstalls.userId, req.user.id),
      eq(agentInstalls.agentId, agentId),
      eq(agentInstalls.type, "workspace_deploy")
    ))
    .limit(1)
    .catch(() => []) : [];

  try {
    const workspace = await ensureRunning(req.user.id);
    touchWorkspace(req.user.id).catch(() => {});

    // Check if already installed in container
    const list = await callWorkspaceMethod(workspace.port!, workspace.authToken, "agents.list");
    const existing = (list?.agents ?? []).find(
      (a: any) => a.name === name.trim() || a.id === agentId
    );
    if (existing) {
      // Ensure DB record exists even if container already had it
      if (agentId && existing_db.length === 0) {
        await db.insert(agentInstalls).values({
          userId: req.user.id,
          agentId,
          agentName: name.trim(),
          agentSlug: agentSlug ?? null,
          type: "workspace_deploy",
        }).catch(() => {});
      }
      return res.json({ ok: true, installed: true, agentId: existing.id });
    }

    // Create the agent via agents.create (requires name + workspace path)
    const agentSlugId = name.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
    const workspacePath = `/root/.openclaw/workspace-${agentSlugId}`;
    const payload = await callWorkspaceMethod(
      workspace.port!,
      workspace.authToken,
      "agents.create",
      {
        name: name.trim(),
        workspace: workspacePath,
      }
    );

    // Record in DB for persistent tracking
    if (agentId) {
      await db.insert(agentInstalls).values({
        userId: req.user.id,
        agentId,
        agentName: name.trim(),
        agentSlug: agentSlug ?? null,
        type: "workspace_deploy",
      }).catch(() => {});
    }

    res.json({ ok: true, installed: false, agentId: payload?.id ?? payload?.agentId });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

const DEFAULT_WORKSPACE_DIR = "/root/.openclaw/workspace";

function resolveWorkspaceDir(raw: any): string {
  if (!raw || typeof raw !== "string") return DEFAULT_WORKSPACE_DIR;

  // Normalize the path to resolve any . or .. components before the prefix check
  // path.posix.normalize is used because the paths are Linux paths inside the container
  const { posix } = require("path") as typeof import("path");
  const normalized = posix.normalize(raw.replace(/\/+$/, ""));

  // Must be an absolute path strictly inside /root/.openclaw/
  // The normalized check catches encoded or multi-segment traversal attempts
  const ALLOWED_PREFIX = "/root/.openclaw";
  if (normalized !== ALLOWED_PREFIX && !normalized.startsWith(ALLOWED_PREFIX + "/")) {
    return DEFAULT_WORKSPACE_DIR;
  }

  // Belt-and-suspenders: reject if any traversal sequences remain
  if (normalized.includes("..")) return DEFAULT_WORKSPACE_DIR;

  return normalized;
}

/** GET /api/workspace/files — list workspace files */
router.get("/files", requireAuth, async (req: any, res) => {
  const dir = resolveWorkspaceDir(req.query.workspaceDir);
  try {
    const workspace = await ensureRunning(req.user.id);
    touchWorkspace(req.user.id).catch(() => {});
    if (!workspace.containerId) return res.status(503).json({ error: "No container" });

    const all = await listContainerDir(workspace.containerId, dir);
    const files = all.filter((f) => f.endsWith(".md") || f.endsWith(".json") || f.endsWith(".txt"));
    res.json({ files });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** GET /api/workspace/files/:name — read a single workspace file */
router.get("/files/:name", requireAuth, async (req: any, res) => {
  const name = req.params.name;
  if (!/^[\w\-.]+$/.test(name)) return res.status(400).json({ error: "Invalid filename" });
  const dir = resolveWorkspaceDir(req.query.workspaceDir);

  try {
    const workspace = await ensureRunning(req.user.id);
    touchWorkspace(req.user.id).catch(() => {});
    if (!workspace.containerId) return res.status(503).json({ error: "No container" });

    const content = await readContainerFile(workspace.containerId, `${dir}/${name}`);
    if (content === null) return res.status(404).json({ error: "File not found" });
    res.json({ name, content });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /api/workspace/session/reset — delete the active agent session so next message starts fresh */
router.post("/session/reset", requireAuth, async (req: any, res) => {
  try {
    const workspace = await ensureRunning(req.user.id);
    if (!workspace.containerId) return res.status(503).json({ error: "No container" });

    const sessionsJsonPath = "/root/.openclaw/agents/main/sessions/sessions.json";

    // Read current sessions.json to find active session file
    const sessionsRaw = await readContainerFile(workspace.containerId, sessionsJsonPath);
    if (sessionsRaw) {
      try {
        const sessions = JSON.parse(sessionsRaw);
        const mainSession = sessions["agent:main:main"];
        if (mainSession?.sessionFile) {
          const sessionFile = mainSession.sessionFile;
          const ts = new Date().toISOString().replace(/[:.]/g, "-");
          // Archive it
          const content = await readContainerFile(workspace.containerId, sessionFile);
          if (content) {
            await writeContainerFile(workspace.containerId, `${sessionFile}.reset.${ts}`, content);
          }
          // Clear the active file
          await writeContainerFile(workspace.containerId, sessionFile, "");
        }
      } catch {}
    }

    // Clear sessions.json — gateway will start a fresh session on next message
    await writeContainerFile(workspace.containerId, sessionsJsonPath, "{}");
    touchWorkspace(req.user.id).catch(() => {});
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** PUT /api/workspace/files/:name — write a workspace file */
router.put("/files/:name", requireAuth, async (req: any, res) => {
  const name = req.params.name;
  if (!/^[\w\-.]+$/.test(name)) return res.status(400).json({ error: "Invalid filename" });
  const dir = resolveWorkspaceDir(req.query.workspaceDir);

  const { content } = req.body ?? {};
  if (typeof content !== "string") return res.status(400).json({ error: "content is required" });

  try {
    const workspace = await ensureRunning(req.user.id);
    touchWorkspace(req.user.id).catch(() => {});
    if (!workspace.containerId) return res.status(503).json({ error: "No container" });

    await writeContainerFile(workspace.containerId, `${dir}/${name}`, content);
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: "Internal server error" });
  }
});

/** GET /api/workspace/chat/history — returns persisted workspace chat messages for the user */
router.get("/chat/history", requireAuth, async (req: any, res) => {
  try {
    const msgs = await db
      .select()
      .from(chatMessages)
      .where(
        and(
          eq(chatMessages.userId, req.user.id),
          inArray(chatMessages.source, ["workspace", "cron"]),
        ),
      )
      .orderBy(asc(chatMessages.createdAt))
      .limit(200);
    res.json(msgs);
  } catch {
    res.status(500).json({ error: "Failed to load workspace chat history" });
  }
});

/** POST /api/workspace/chat — SSE: routes message through user's OpenClaw workspace container */
router.post("/chat", requireAuth, async (req: any, res) => {
  const { message } = req.body ?? {};
  if (!message?.trim()) {
    return res.status(400).json({ error: "message is required" });
  }

  const userId = req.user.id as string;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.flushHeaders();

  const send = (event: string, data: object) =>
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  const heartbeat = setInterval(() => res.write(": heartbeat\n\n"), 15_000);
  const finish = () => { clearInterval(heartbeat); res.end(); };
  res.on("close", finish);

  // Persist user message — best-effort, does not abort chat on DB failure
  let userMsgId = randomUUID();
  try {
    const [saved] = await db
      .insert(chatMessages)
      .values({ userId, role: "user", content: message.trim(), model: null, source: "workspace" })
      .returning();
    userMsgId = saved.id;
  } catch (e: any) {
    console.error("[workspace/chat] Failed to save user message:", e?.message);
  }

  try {
    send("thinking", { status: "connected" });

    const workspace = await ensureRunning(userId);
    touchWorkspace(userId).catch(() => {});

    const content = await callWorkspaceAgent(
      workspace.port!,
      workspace.authToken,
      message.trim(),
      120_000,
      (evt) => {
        if (!res.writableEnded) {
          send("progress", { label: evt.label, tool: evt.tool, toolUseId: evt.toolUseId });
        }
      }
    );

    // Persist assistant message — best-effort
    let assistantMsgId = randomUUID();
    let assistantCreatedAt = new Date().toISOString();
    try {
      const [saved] = await db
        .insert(chatMessages)
        .values({ userId, role: "assistant", content, model: "workspace", source: "workspace" })
        .returning();
      assistantMsgId = saved.id;
      assistantCreatedAt = saved.createdAt?.toISOString() ?? assistantCreatedAt;
    } catch (e: any) {
      console.error("[workspace/chat] Failed to save assistant message:", e?.message);
    }

    send("done", {
      id: assistantMsgId,
      userMsgId,
      role: "assistant",
      content,
      model: "workspace",
      createdAt: assistantCreatedAt,
    });
  } catch (err: any) {
    send("error", { message: err.message ?? "Workspace error" });
  } finally {
    finish();
  }
});

/** ALL /api/workspace/proxy/* — HTTP proxy to the user's container */
router.use(
  "/proxy",
  requireAuth,
  async (req: any, res, next) => {
    try {
      const ws = await ensureRunning(req.user.id);
      (req as any)._workspace = ws;
      touchWorkspace(req.user.id).catch(() => {});
      next();
    } catch (e: any) {
      res.status(503).json({ error: "Workspace unavailable: " + e.message });
    }
  },
  createProxyMiddleware({
    router: (req: any) => `http://127.0.0.1:${req._workspace.port}`,
    pathRewrite: { "^/api/workspace/proxy": "" },
    changeOrigin: true,
    ws: true,
    on: {
      proxyReq: (proxyReq, req: any) => {
        const token = req._workspace?.authToken;
        if (token) proxyReq.setHeader("Authorization", `Bearer ${token}`);
        // trusted-proxy mode: identify the authenticated user
        const userId = req.user?.id ?? req.user?.email ?? "anonymous";
        proxyReq.setHeader("X-Forwarded-User", userId);
      },
      proxyRes: (proxyRes) => {
        // Strip headers that block iframe embedding so workspace-2 can embed the control UI
        delete proxyRes.headers["x-frame-options"];
        const csp = proxyRes.headers["content-security-policy"];
        if (typeof csp === "string") {
          const filtered = csp
            .split(";")
            .map((d) => d.trim())
            .filter((d) => !d.toLowerCase().startsWith("frame-ancestors"))
            .join("; ");
          proxyRes.headers["content-security-policy"] = filtered;
        }
      },
      error: (_err, _req, res: any) => {
        if (!res.headersSent) res.status(502).json({ error: "Workspace gateway error" });
      },
    },
  })
);

export default router;
