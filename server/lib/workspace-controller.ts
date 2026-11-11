import { randomBytes, randomUUID } from "crypto";
import { eq, lt, and, inArray, desc, sql } from "drizzle-orm";
import { db } from "../db";
import { workspaces, developers, notifications, chatMessages, cronDeliveries } from "@shared/schema";
import type { Workspace } from "@shared/schema";
import { decryptGroqKey } from "../routes/settings";
import {
  allocatePort,
  createAndStartContainer,
  startContainer,
  stopContainer,
  getContainerStatus,
  waitForGateway,
} from "./docker";
import { execInContainer } from "./docker";
import { execFile } from "child_process";
import { promisify } from "util";
const execFileAsync = promisify(execFile);

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

function generateAuthToken(): string {
  return randomBytes(32).toString("hex");
}

/** Get all ports currently in use by workspace records. */
async function usedPorts(): Promise<number[]> {
  const rows = await db.select({ port: workspaces.port }).from(workspaces);
  return rows.map((r) => r.port).filter((p): p is number => p !== null);
}

/**
 * Get or create a workspace record for a user.
 * Does NOT start a container — call ensureRunning for that.
 */
export async function getOrCreate(userId: string): Promise<Workspace> {
  const [existing] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.userId, userId))
    .limit(1);

  if (existing) return existing;

  const authToken = generateAuthToken();
  const port = allocatePort(await usedPorts());

  const [created] = await db
    .insert(workspaces)
    .values({ userId, authToken, port, status: "stopped" })
    .returning();

  return created;
}

/**
 * Ensure the user's workspace container is running.
 * Provisions a new container if needed, or resumes a hibernated one.
 * Returns the workspace record (with updated status).
 */
export async function ensureRunning(userId: string): Promise<Workspace> {
  let ws = await getOrCreate(userId);

  if (ws.status === "running" && ws.containerId) {
    // Verify Docker agrees it's still running
    const actual = await getContainerStatus(ws.containerId).catch(() => "missing" as const);
    if (actual === "running") return ws;
    // Docker says it stopped — fall through to restart
  }

  if (ws.status === "starting") {
    // Another request is already provisioning — poll briefly
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const [fresh] = await db
        .select()
        .from(workspaces)
        .where(eq(workspaces.userId, userId))
        .limit(1);
      if (fresh?.status === "running") return fresh;
      if (fresh?.status === "failed") break;
    }
    throw new Error("Workspace is still starting — try again in a moment");
  }

  // Mark as starting before touching Docker (prevents race)
  await db
    .update(workspaces)
    .set({ status: "starting" })
    .where(eq(workspaces.userId, userId));

  try {
    // Prefer user's own Groq key; fall back to platform key
    const [dev] = await db
      .select({ groqApiKey: developers.groqApiKey, name: developers.name })
      .from(developers)
      .where(eq(developers.id, userId));
    // Use WORKSPACE_GROQ_KEY for containers so platform's inference key
    // is never passed into user-controlled environments.
    let groqApiKey = process.env.WORKSPACE_GROQ_KEY ?? "";
    if (dev?.groqApiKey) {
      try { groqApiKey = decryptGroqKey(dev.groqApiKey); } catch {}
    }
    const braveApiKey = process.env.BRAVE_SEARCH_API_KEY ?? "";
    const userName = dev?.name ?? "";

    if (ws.containerId) {
      // Try to start the existing container
      const actual = await getContainerStatus(ws.containerId).catch(() => "missing" as const);
      if (actual === "missing") {
        // Container was removed — create a fresh one on the same port
        const containerId = await createAndStartContainer({
          userId,
          port: ws.port!,
          authToken: ws.authToken,
          groqApiKey,
          braveApiKey,
          userName,
        });
        await waitForGateway(ws.port!);
        ws = (
          await db
            .update(workspaces)
            .set({
              containerId,
              status: "running",
              provisionedAt: new Date(),
              lastActiveAt: new Date(),
            })
            .where(eq(workspaces.userId, userId))
            .returning()
        )[0];
      } else {
        // If Docker already has it running (e.g. restarted via RestartPolicy), skip start()
        if (actual !== "running") {
          await startContainer(ws.containerId);
          await waitForGateway(ws.port!);
        }
        ws = (
          await db
            .update(workspaces)
            .set({ status: "running", lastActiveAt: new Date() })
            .where(eq(workspaces.userId, userId))
            .returning()
        )[0];
      }
    } else {
      // First-time provision
      const containerId = await createAndStartContainer({
        userId,
        port: ws.port!,
        authToken: ws.authToken,
        groqApiKey,
        braveApiKey,
        userName,
      });
      await waitForGateway(ws.port!);
      ws = (
        await db
          .update(workspaces)
          .set({
            containerId,
            status: "running",
            provisionedAt: new Date(),
            lastActiveAt: new Date(),
          })
          .where(eq(workspaces.userId, userId))
          .returning()
      )[0];
    }

    return ws;
  } catch (err) {
    await db
      .update(workspaces)
      .set({ status: "failed" })
      .where(eq(workspaces.userId, userId));
    throw err;
  }
}

/** Hibernate a running workspace — stops its container. */
export async function hibernateWorkspace(userId: string): Promise<void> {
  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.userId, userId))
    .limit(1);

  if (!ws || !ws.containerId) return;

  await stopContainer(ws.containerId).catch(() => {});
  await db
    .update(workspaces)
    .set({ status: "hibernated", lastActiveAt: new Date() })
    .where(eq(workspaces.userId, userId));
}

/** Touch the workspace to reset the idle timer. */
export async function touchWorkspace(userId: string): Promise<void> {
  await db
    .update(workspaces)
    .set({ lastActiveAt: new Date() })
    .where(eq(workspaces.userId, userId));
}

/** Background interval: hibernate workspaces that have been idle >30 min. */
export function startIdleHibernator(): void {
  setInterval(async () => {
    const cutoff = new Date(Date.now() - IDLE_TIMEOUT_MS);
    try {
      const idle = await db
        .select({ userId: workspaces.userId })
        .from(workspaces)
        .where(
          and(
            inArray(workspaces.status, ["running"]),
            lt(workspaces.lastActiveAt, cutoff)
          )
        );

      for (const { userId } of idle) {
        hibernateWorkspace(userId).catch((e) =>
          console.warn(`[workspace] Failed to hibernate ${userId}:`, e.message)
        );
      }
    } catch (e: any) {
      console.warn("[workspace] Idle hibernator error:", e.message);
    }
  }, 5 * 60 * 1000); // every 5 minutes

  // Also start the cron result poller
  startCronResultPoller();
}

// ── Cron result poller ──────────────────────────────────────────────────────
// Polls running workspaces for new cron run results.
// Creates a notification + injects a chat message for each new result.

/**
 * Strip delivery-error noise that the agent prepends when it can't find a
 * channel to send to.  We keep only the actual content.
 */
function cleanCronSummary(raw: string): string {
  if (!raw) return raw;
  let s = raw;

  // Remove common delivery-failure preambles the agent produces
  const noisePatterns = [
    /^It seems (?:there's an issue with sending the message because )?a target channel isn't configured\.\s*However,?\s*/i,
    /^It seems I need a target to send the message\.?\s*(?:Could you (?:please )?provide a channel[^.?]*[.?])?\s*/i,
    /^I (?:wasn't|was not|couldn't|could not) (?:able to )?(?:send|deliver) (?:the |this )?message[^.]*\.\s*(?:However,?\s*)?/i,
    /^(?:Unfortunately, )?(?:I |there )?(?:can't|cannot|couldn't|could not) (?:send|deliver)[^.]*\.\s*(?:However,?\s*)?/i,
    /^⚠️\s*✉️\s*Message failed\.?\s*/,
  ];

  for (const re of noisePatterns) {
    s = s.replace(re, "");
  }

  // Trim trailing questions about channels/delivery
  s = s.replace(/\s*(?:Would you like me to (?:display it here|try something else)[^?]*\?)\s*$/i, "");
  s = s.replace(/\s*(?:Could you (?:please )?provide a channel[^?]*\?)\s*$/i, "");

  return s.trim();
}

/** Workspaces whose cron delivery modes have already been patched this process lifetime. */
const deliveryPatched = new Set<string>();

const POLL_INTERVAL_MS = 60_000; // every 60 seconds

function startCronResultPoller(): void {
  console.log("[cron-poller] started — polling every", POLL_INTERVAL_MS / 1000, "s");
  setInterval(async () => {
    try {
      const running = await db
        .select({
          userId: workspaces.userId,
          containerId: workspaces.containerId,
        })
        .from(workspaces)
        .where(eq(workspaces.status, "running"));

      for (const ws of running) {
        if (!ws.containerId) continue;
        // One-time fix: patch any crons with delivery.mode !== "none"
        if (!deliveryPatched.has(ws.userId)) {
          patchDeliveryModes(ws.containerId, ws.userId).catch(() => {});
        }
        pollWorkspaceCronRuns(ws.userId, ws.containerId).catch((e) =>
          console.warn(`[cron-poller] ${ws.userId}:`, e.message)
        );
      }

      // Deliver pending items (runs across ALL users, not just running workspaces)
      deliverPendingNotifications().catch((e) =>
        console.warn("[cron-poller] notification delivery:", e.message)
      );
      deliverPendingChatMessages().catch((e) =>
        console.warn("[cron-poller] chat delivery:", e.message)
      );
    } catch (e: any) {
      console.warn("[cron-poller] error:", e.message);
    }
  }, POLL_INTERVAL_MS);
}

/** Patch all cron jobs in a container to use delivery.mode: "none" */
async function patchDeliveryModes(containerId: string, userId: string): Promise<void> {
  try {
    const raw = await execInContainer(containerId, [
      "node", "-e",
      [
        `const fs=require("fs"),p="/root/.openclaw/cron/jobs.json";`,
        `let d;try{d=JSON.parse(fs.readFileSync(p,"utf8"))}catch{process.exit(0)}`,
        `let changed=0;`,
        `for(const j of(d.jobs||[])){if(!j.delivery||j.delivery.mode!=="none"){j.delivery={mode:"none"};changed++}}`,
        `if(changed>0){fs.writeFileSync(p,JSON.stringify(d,null,2));console.log("patched:"+changed)}else{console.log("ok")}`,
      ].join(""),
    ]);
    const out = raw.trim();
    if (out.startsWith("patched:")) {
      console.log(`[cron-poller] ${userId}: fixed delivery mode on ${out.split(":")[1]} cron(s)`);
    }
    deliveryPatched.add(userId);
  } catch {
    // Non-fatal: will retry next cycle
  }
}

/** Fetch cron runs by reading JSONL files directly from the container's disk. */
async function fetchCronRuns(containerId: string): Promise<any> {
  const raw = await execInContainer(containerId, [
    "node", "-e",
    [
      `const fs=require("fs"),p="/root/.openclaw/cron";`,
      `let jobs={};try{jobs=JSON.parse(fs.readFileSync(p+"/jobs.json","utf8"))}catch{}`,
      `const jm={};for(const j of(jobs.jobs||[]))jm[j.id]=j.name||j.id;`,
      `const entries=[];`,
      `try{for(const f of fs.readdirSync(p+"/runs")){`,
      `if(!f.endsWith(".jsonl"))continue;`,
      `const lines=fs.readFileSync(p+"/runs/"+f,"utf8").trim().split("\\n");`,
      `for(const l of lines.slice(-10)){try{const e=JSON.parse(l);e.jobName=jm[e.jobId]||e.jobId;entries.push(e)}catch{}}`,
      `}}catch{}`,
      `console.log(JSON.stringify({entries}))`,
    ].join(""),
  ]);
  return JSON.parse(raw.trim());
}

/**
 * Ingest cron runs from a workspace container into cron_deliveries.
 * Uses INSERT ON CONFLICT DO NOTHING for idempotency — duplicate (user_id, job_id, run_ts) rows are silently skipped.
 */
async function pollWorkspaceCronRuns(
  userId: string,
  containerId: string,
): Promise<void> {
  const data = await fetchCronRuns(containerId);
  const entries: any[] = data?.entries ?? [];
  if (!entries.length) return;

  // Get the latest run_ts we've already ingested for this user
  const [latest] = await db
    .select({ runTs: cronDeliveries.runTs })
    .from(cronDeliveries)
    .where(eq(cronDeliveries.userId, userId))
    .orderBy(desc(cronDeliveries.runTs))
    .limit(1);
  const highWater = latest?.runTs ?? 0;

  // Also check old notifications table for backward compat (first deploy only)
  let effectiveHigh = highWater;
  if (highWater === 0) {
    const [oldLatest] = await db
      .select({ runTs: notifications.runTs })
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.runTs))
      .limit(1);
    if (oldLatest?.runTs) {
      effectiveHigh = Number(oldLatest.runTs);
    } else if (entries.length > 0) {
      // No prior records at all — seed from the newest run to avoid backfilling
      const maxTs = Math.max(...entries.map((e: any) => e.ts ?? 0));
      if (maxTs > 0) {
        // Insert a synthetic "already seen" marker so we don't re-process on next poll
        await db.insert(cronDeliveries).values({
          userId,
          jobId: "__seed__",
          runTs: maxTs,
          status: "ok",
          postedToNotification: true,
          postedToChat: true,
        }).onConflictDoNothing();
        console.log(`[cron-poller] seeded ${userId} high-water at ${maxTs} (${entries.length} existing runs)`);
      }
      return;
    }
  }

  // Filter to completed runs newer than high-water
  const newRuns = entries
    .filter((e: any) => {
      if (!e.ts || e.ts <= effectiveHigh) return false;
      const a = e.action ?? "";
      return a === "finished" || a === "completed" || e.status === "ok" || e.status === "error";
    })
    .sort((a: any, b: any) => a.ts - b.ts);

  if (!newRuns.length) return;

  console.log(`[cron-poller] ${userId}: ingesting ${newRuns.length} new cron run(s)`);

  for (const run of newRuns) {
    const label = run.jobName ?? run.jobId ?? "Cron Job";
    const rawSummary = cleanCronSummary(run.summary ?? "");
    const hasSummary = !!rawSummary.trim();
    const isRealError = run.status === "error" && !hasSummary;
    const effectiveStatus = (run.status === "error" && hasSummary) ? "ok" : (run.status ?? "ok");

    await db.insert(cronDeliveries).values({
      userId,
      jobId: run.jobId ?? "unknown",
      jobName: label,
      runTs: run.ts,
      status: effectiveStatus,
      summary: rawSummary || null,
      errorDetail: isRealError ? (run.error ?? null) : null,
      durationMs: run.durationMs ?? null,
      postedToNotification: false,
      postedToChat: false,
    }).onConflictDoNothing()
      .catch((e: any) => console.warn(`[cron-poller] ingest ${userId}:`, e.message));
  }
}

/** Deliver all unposted cron_deliveries → notifications table. */
async function deliverPendingNotifications(): Promise<void> {
  const pending = await db
    .select()
    .from(cronDeliveries)
    .where(eq(cronDeliveries.postedToNotification, false))
    .limit(100);

  for (const d of pending) {
    try {
      await db.insert(notifications).values({
        userId: d.userId,
        type: "cron_result",
        jobName: d.jobName,
        jobId: d.jobId,
        runTs: d.runTs,
        status: d.status,
        summary: d.summary,
        error: d.errorDetail,
        durationMs: d.durationMs,
      });
      await db
        .update(cronDeliveries)
        .set({ postedToNotification: true, postedToNotificationAt: new Date() })
        .where(eq(cronDeliveries.id, d.id));
    } catch (e: any) {
      console.warn(`[cron-poller] notification delivery ${d.id}:`, e.message);
    }
  }
}

/** Deliver all unposted cron_deliveries → chat_messages table. */
async function deliverPendingChatMessages(): Promise<void> {
  const pending = await db
    .select()
    .from(cronDeliveries)
    .where(eq(cronDeliveries.postedToChat, false))
    .limit(100);

  for (const d of pending) {
    try {
      const isError = d.status === "error" && !d.summary?.trim();
      const chatContent = isError
        ? `**[Cron: ${d.jobName}]** Failed\n${d.errorDetail ?? "Unknown error"}`
        : `**[Cron: ${d.jobName}]**\n${d.summary || "Completed"}`;

      await db.insert(chatMessages).values({
        userId: d.userId,
        role: "assistant",
        content: chatContent,
        model: "cron",
        source: "cron",
      });
      await db
        .update(cronDeliveries)
        .set({ postedToChat: true, postedToChatAt: new Date() })
        .where(eq(cronDeliveries.id, d.id));
    } catch (e: any) {
      console.warn(`[cron-poller] chat delivery ${d.id}:`, e.message);
    }
  }
}
