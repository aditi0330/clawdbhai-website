/**
 * Structured security event logger.
 *
 * Writes JSON-structured log lines to stdout so they can be captured by PM2,
 * a log aggregator (Datadog, Loki, etc.) or piped to any SIEM.
 *
 * Rules:
 * - NEVER log secrets, tokens, passwords, or raw session IDs
 * - NEVER log full LLM prompt/context text
 * - DO log enough to investigate abuse: IP, userId, event type, affected resource
 */

export type SecurityEvent =
  | "auth.demo_attempt"
  | "auth.demo_success"
  | "auth.demo_fail"
  | "auth.oauth_start"
  | "auth.oauth_success"
  | "auth.logout"
  | "agent.created"
  | "agent.updated"
  | "agent.deleted"
  | "agent.approved"
  | "agent.rejected"
  | "agent.archived"
  | "job.created"
  | "job.status_changed"
  | "marketplace.install"
  | "workspace.provisioned"
  | "workspace.hibernated"
  | "rate_limit.triggered"
  | "validation.failed"
  | "policy.denied"
  | "ssrf.blocked";

interface LogContext {
  userId?: string;
  ip?: string;
  resource?: string;
  resourceId?: string | number;
  reason?: string;
  provider?: string;
  [key: string]: string | number | boolean | undefined;
}

const ENABLED = process.env.SECURITY_LOG !== "false";

export function securityLog(event: SecurityEvent, ctx: LogContext = {}): void {
  if (!ENABLED) return;
  // Write structured JSON so log aggregators can parse and index it
  process.stdout.write(
    JSON.stringify({ ts: new Date().toISOString(), sec: event, ...ctx }) + "\n"
  );
}

/**
 * Extract a safe IP string from an Express request.
 * Respects X-Forwarded-For when trust proxy is enabled (it is, via nginx).
 */
export function requestIp(req: any): string {
  return (
    (req.ip as string | undefined) ??
    (req.connection?.remoteAddress as string | undefined) ??
    "unknown"
  );
}
