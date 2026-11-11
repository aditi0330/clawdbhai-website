import express, { type Request, Response, NextFunction } from "express";
import compression from "compression";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "./db";
import { passport } from "./routes/auth";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import path from "path";
import { createProxyMiddleware } from "http-proxy-middleware";

const app = express();
const httpServer = createServer(app);

// ── Startup safety check ──────────────────────────────────────────────────────
if (!process.env.SESSION_SECRET) {
  console.warn("[SECURITY] SESSION_SECRET env var is not set — using weak default. Set it in production.");
}
if (!process.env.ADMIN_SECRET) {
  console.warn("[SECURITY] ADMIN_SECRET env var is not set — admin routes will be inaccessible.");
}

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

// Mission Control reverse proxy — must be before body parsers so the
// request stream is forwarded intact to the upstream services.
app.use(createProxyMiddleware({
  target: "http://127.0.0.1:8000",
  changeOrigin: true,
  pathFilter: "/p/mc-api",
  pathRewrite: { "^/p/mc-api": "" },
}));
app.use(createProxyMiddleware({
  target: "http://127.0.0.1:3000",
  changeOrigin: true,
  pathFilter: "/p/mission-control",
  ws: true,
}));

// ── Security headers ──────────────────────────────────────────────────────────
// Applied before all other middleware except proxies.
app.use((_req, res, next) => {
  // Prevent browsers from MIME-sniffing the response content type
  res.setHeader("X-Content-Type-Options", "nosniff");
  // Only allow framing from the same origin (clickjacking protection)
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  // Reduce Referer header leakage
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  // Disable legacy XSS filter (modern browsers; can cause XSS on some old browsers)
  res.setHeader("X-XSS-Protection", "0");
  // Restrict sensitive browser features
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  // No-cache for API responses (individual static files can override)
  if (_req.path.startsWith("/api") || _req.path.startsWith("/auth")) {
    res.setHeader("Cache-Control", "no-store");
  }
  // CSP in report-only mode: collect violations before enforcing.
  // Switch to Content-Security-Policy once the report-uri log is clean.
  res.setHeader(
    "Content-Security-Policy-Report-Only",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",  // tighten once inline scripts are removed
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: https:",
      "connect-src 'self' https://api.groq.com",
      "frame-ancestors 'self'",
      "report-uri /api/csp-report",
    ].join("; ")
  );
  next();
});

// Compress all responses
app.use(compression());

// ── Session + Passport ────────────────────────────────────────────────────────
app.set("trust proxy", 1); // trust X-Forwarded-Proto from nginx

const PgSession = connectPgSimple(session);

app.use(
  session({
    store: new PgSession({
      pool,
      tableName: "session",
      createTableIfMissing: false,
    }),
    secret: process.env.SESSION_SECRET ?? "clawdbhai-session-secret-change-in-prod",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    },
  })
);

app.use(passport.initialize());
app.use(passport.session());

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

app.use("/videos", express.static(path.resolve(__dirname, "..", "client", "public", "videos")));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;

    // Always log the full error server-side for debugging
    console.error("[error]", { status, message: err.message, stack: err.stack });

    if (res.headersSent) {
      return next(err);
    }

    // Never expose internal error details (stack traces, DB errors, file paths) to the client.
    // For expected errors (4xx) the message is usually safe; for 5xx use a generic message.
    const clientMessage = status < 500
      ? (err.message || "Request error")
      : "An unexpected error occurred. Please try again.";

    return res.status(status).json({ error: clientMessage });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
    },
  );
})();
