/**
 * OpenClaw Runner
 * Submits a task to the marketplace-runner agent on the local OpenClaw gateway.
 *
 * Protocol (v3):
 *   1. Connect ws://127.0.0.1:18789 with Authorization: Bearer <token> header
 *   2. Receive { method: "connect.challenge", params: { nonce } }
 *   3. Send { type: "req", method: "connect", params: { minProtocol:3, maxProtocol:3,
 *              client, caps:[], auth:{token}, role:"operator", scopes:["operator.admin"] } }
 *   4. Receive { ok: true, ... } (hello-ok)
 *   5. Send { type: "req", id, method: "agent", params: { message, agentId, idempotencyKey } }
 *   6. Receive 2 responses with same id: accepted ack, then final result
 *   7. Extract result from payload.result.payloads[].text
 */
import WebSocket from "ws";
import { randomUUID } from "crypto";

const GATEWAY_URL   = "ws://127.0.0.1:18789";
const GATEWAY_TOKEN = process.env.OPENCLAW_GATEWAY_TOKEN ?? "";
const AGENT_ID      = "marketplace-runner";
const TIMEOUT_MS    = 120_000; // 2 minutes

export async function runAgentOnOpenClaw(soul: string, task: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(GATEWAY_URL, {
      headers: {
        "Authorization": `Bearer ${GATEWAY_TOKEN}`,
        "User-Agent": "openclaw-cli/1.0 (linux)",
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

    const timer = setTimeout(() => {
      done(new Error("OpenClaw gateway timed out after 2 minutes"));
    }, TIMEOUT_MS);

    // Build message: inject soul so marketplace-runner adopts the agent's identity
    const message = `<AGENT_SOUL>\n${soul}\n</AGENT_SOUL>\n\n<TASK>\n${task}\n</TASK>`;
    const reqId = randomUUID();
    const connectId = randomUUID();
    let connected = false;
    let responseCount = 0;

    ws.on("message", (raw) => {
      let msg: any;
      try { msg = JSON.parse(raw.toString()); } catch { return; }

      // Challenge: { type: "event", event: "connect.challenge", payload: { nonce } }
      if (msg.event === "connect.challenge" || msg.type === "connect.challenge") {
        ws.send(JSON.stringify({
          type: "req",
          id: connectId,
          method: "connect",
          params: {
            minProtocol: 3,
            maxProtocol: 3,
            client: { id: "gateway-client", version: "1.0", platform: "linux", mode: "backend" },
            caps: [],
            auth: { token: GATEWAY_TOKEN },
            role: "operator",
            scopes: ["operator.admin"],
          },
        }));
        return;
      }

      // Hello-ok: response to our connect req specifically
      if (!connected && msg.id === connectId && msg.ok === true) {
        connected = true;
        ws.send(JSON.stringify({
          type: "req",
          id: reqId,
          method: "agent",
          params: {
            message,
            agentId: AGENT_ID,
            idempotencyKey: reqId,
          },
        }));
        return;
      }

      // Response to our agent req (two responses: accepted ack, then final result)
      if (connected && msg.id === reqId) {
        responseCount++;

        if (responseCount >= 2) {
          // Final result
          const payload = msg.payload ?? msg;
          const payloads: any[] = payload?.result?.payloads ?? [];
          const text = payloads
            .filter((p) => p.type === "text" || typeof p.text === "string")
            .map((p) => p.text ?? p.content ?? "")
            .join("\n")
            .trim();

          if (text) {
            done(null, text);
          } else {
            const altText =
              payload?.result?.text ??
              payload?.summary ??
              msg.result?.text ??
              "";
            if (altText) done(null, altText);
            else done(new Error("Agent returned an empty response"));
          }
        }
        // responseCount === 1 is the accepted ack — wait for second response
        return;
      }

      // Error frame for our req
      if (msg.error && msg.id === reqId) {
        done(new Error(msg.error?.message ?? String(msg.error) ?? "Gateway error"));
      }
    });

    ws.on("error", (err) => {
      done(new Error(`WebSocket error: ${err.message}`));
    });

    ws.on("close", (code, reason) => {
      if (!settled) {
        done(new Error(`Gateway closed unexpectedly (code ${code}: ${reason?.toString() || "unknown"})`));
      }
    });
  });
}
