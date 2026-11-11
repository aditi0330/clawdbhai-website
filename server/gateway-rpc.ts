import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const OPENCLAW_CLI = "/home/clawdbot1/clawdbot/openclaw.mjs";
const OPENCLAW_CONFIG = "/home/clawdbot1/.openclaw/openclaw.json";

function getGatewayToken(): string {
  const config = JSON.parse(readFileSync(OPENCLAW_CONFIG, "utf-8"));
  return config.gateway?.auth?.token ?? "";
}

export async function callGatewayRpc(
  method: string,
  params: Record<string, unknown> = {},
): Promise<unknown> {
  const args = [
    OPENCLAW_CLI,
    "gateway",
    "call",
    method,
    "--params",
    JSON.stringify(params),
    "--json",
    "--timeout",
    "15000",
    "--token",
    getGatewayToken(),
  ];

  const { stdout } = await execFileAsync("node", args, {
    timeout: 20_000,
    env: { ...process.env, HOME: "/home/clawdbot1" },
    maxBuffer: 10 * 1024 * 1024, // 10MB for large session data
  });

  return JSON.parse(stdout);
}
