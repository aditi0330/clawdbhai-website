import type { Express } from "express";
import type { Server } from "http";
import httpProxy from "http-proxy";
import cookie from "cookie";
import { unsign } from "cookie-signature";
import { storage } from "./storage";
import { api, errorSchemas } from "@shared/routes";
import { z } from "zod";
import { insertSubscriberSchema } from "@shared/schema";
import { registerMetricsRoutes } from "./metrics-routes";
import marketplaceChatRouter from "./routes/marketplace-chat";
import marketplaceAgentsRouter from "./routes/marketplace-agents";
import jobsRouter from "./routes/jobs";
import adminRouter from "./routes/admin";
import agentRequestsRouter from "./routes/agent-requests";
import authRouter from "./routes/auth";
import creatorRouter from "./routes/creator";
import dashboardRouter from "./routes/dashboard";
import teamsRouter from "./routes/teams";
import subscriptionsRouter from "./routes/subscriptions";
import { ensureMemoryTable } from "./lib/memory";
import { startJobWorker } from "./lib/job-worker";
import { registerOgRoutes } from "./routes/og";
import workspaceRouter from "./routes/workspace";
import notificationsRouter from "./routes/notifications";
import settingsRouter from "./routes/settings";
import { startIdleHibernator } from "./lib/workspace-controller";
import { db, pool } from "./db";
import { workspaces } from "@shared/schema";
import { eq } from "drizzle-orm";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  ensureMemoryTable().catch((e) =>
    console.warn("[memory] DB unavailable, memory disabled:", e.message)
  );
  startJobWorker();
  startIdleHibernator();
  registerOgRoutes(app);
  registerMetricsRoutes(app);
  app.use("/api/marketplace", marketplaceChatRouter);
  app.use("/api/agents", marketplaceAgentsRouter);
  app.use("/api/jobs", jobsRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/agent-requests", agentRequestsRouter);
  app.use("/auth", authRouter);
  app.use("/api/creator", creatorRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/teams", teamsRouter);
  app.use("/api/subscriptions", subscriptionsRouter);
  app.use("/api/workspace", workspaceRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use("/api/settings", settingsRouter);

  // CSP violation report collector — receives browser POST from report-uri directive.
  // Logs to stdout as structured JSON so violations can be reviewed before enforcement.
  app.post("/api/csp-report", (req, res) => {
    const body = req.body as any;
    const report = body?.["csp-report"] ?? body;
    console.log(JSON.stringify({ ts: new Date().toISOString(), sec: "csp_violation", report }));
    res.status(204).end();
  });

  app.post(api.subscribers.create.path, async (req, res) => {
    try {
      const input = api.subscribers.create.input.parse(req.body);
      
      const existing = await storage.getSubscriberByEmail(input.email);
      if (existing) {
        return res.status(409).json({ message: "You're already subscribed!" });
      }

      const subscriber = await storage.createSubscriber(input);
      res.status(201).json(subscriber);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // ── WebSocket proxy for workspace control UI ──────────────────────────────
  // The control UI connects via WS at /api/workspace/proxy (same path as HTTP proxy).
  // We resolve the user from their session cookie and proxy WS to the container.
  const wsProxy = httpProxy.createProxyServer({ ws: true, changeOrigin: true });
  wsProxy.on("error", (_err, _req, socket) => {
    if (socket && "destroy" in socket) (socket as any).destroy();
  });

  const SESSION_SECRET = process.env.SESSION_SECRET ?? "clawdbhai-session-secret-change-in-prod";

  httpServer.on("upgrade", async (req, socket, head) => {
    const url = req.url ?? "";
    if (!url.startsWith("/api/workspace/proxy")) return;

    try {
      // Parse session cookie to identify the user
      const cookies = cookie.parse(req.headers.cookie ?? "");
      const raw = cookies["connect.sid"];
      if (!raw) { socket.destroy(); return; }

      // connect.sid is prefixed with "s:" by express-session
      const sid = raw.startsWith("s:") ? raw.slice(2) : raw;
      const sessionId = unsign(sid, SESSION_SECRET);
      if (sessionId === false) { socket.destroy(); return; }

      // Look up session from PostgreSQL to get user ID
      const sessResult = await pool.query(
        `SELECT sess FROM "session" WHERE sid = $1`,
        [sessionId]
      );
      if (!sessResult.rows.length) { socket.destroy(); return; }

      const userId = sessResult.rows[0].sess?.passport?.user;
      if (!userId) { socket.destroy(); return; }

      // Look up workspace by user ID
      const [ws] = await db
        .select({ port: workspaces.port, authToken: workspaces.authToken, status: workspaces.status })
        .from(workspaces)
        .where(eq(workspaces.userId, userId))
        .limit(1);

      if (!ws || ws.status !== "running" || !ws.port) { socket.destroy(); return; }

      // Rewrite to root path for the container gateway
      req.url = "/";
      req.headers["authorization"] = `Bearer ${ws.authToken}`;

      wsProxy.ws(req, socket, head, { target: `http://127.0.0.1:${ws.port}` });
    } catch (err) {
      console.error("[ws-proxy] upgrade error:", err);
      socket.destroy();
    }
  });

  return httpServer;
}
