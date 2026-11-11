import Dockerode from "dockerode";
import http from "http";
import tar from "tar-stream";

const docker = new Dockerode({ socketPath: "/var/run/docker.sock" });

export const PORT_MIN = 19000;
export const PORT_MAX = 19999;
const WORKSPACE_IMAGE = "clawdbhai-workspace:latest";

export function allocatePort(usedPorts: number[]): number {
  for (let p = PORT_MIN; p <= PORT_MAX; p++) {
    if (!usedPorts.includes(p)) return p;
  }
  throw new Error("No available ports in workspace range 19000-19999");
}

export interface ContainerOpts {
  userId: string;
  port: number;
  authToken: string;
  groqApiKey: string;
  braveApiKey: string;
  userName?: string;
  defaultModel?: string;
  agentName?: string;
}

export async function createAndStartContainer(opts: ContainerOpts): Promise<string> {
  const { userId, port, authToken, groqApiKey, braveApiKey, defaultModel, agentName } = opts;

  const container = await docker.createContainer({
    Image: WORKSPACE_IMAGE,
    name: `clawdbhai-ws-${userId}`,
    Env: [
      `OPENCLAW_AUTH_TOKEN=${authToken}`,
      `OPENCLAW_USER_ID=${userId}`,
      `OPENCLAW_USER_NAME=${opts.userName ?? ""}`,
      `GROQ_API_KEY=${groqApiKey}`,
      `OPENAI_API_KEY=${process.env.OPENAI_API_KEY ?? ""}`,
      `BRAVE_SEARCH_API_KEY=${braveApiKey}`,
      `OPENCLAW_DEFAULT_MODEL=${defaultModel ?? "openai/o4-mini"}`,
      `OPENCLAW_AGENT_NAME=${agentName ?? "My Workspace"}`,
    ],
    HostConfig: {
      PortBindings: {
        "18789/tcp": [{ HostIp: "127.0.0.1", HostPort: String(port) }],
      },
      Binds: [`clawdbhai_ws_${userId}:/root/.openclaw`],
      RestartPolicy: { Name: "unless-stopped" },
      // Security hardening — limit blast radius if container is compromised
      CapDrop: ["ALL"],
      SecurityOpt: ["no-new-privileges:true"],
      PidsLimit: 100,
      Memory: 512 * 1024 * 1024, // 512 MB
      CpuShares: 512,             // ~50% of one core relative weight
    },
    ExposedPorts: { "18789/tcp": {} },
  });

  await container.start();
  return container.id;
}

export async function startContainer(containerId: string): Promise<void> {
  const c = docker.getContainer(containerId);
  try {
    await c.start();
  } catch (e: any) {
    // 304 = container already started — treat as success
    if (e?.statusCode === 304 || e?.message?.includes("container already started")) return;
    throw e;
  }
}

export async function stopContainer(containerId: string): Promise<void> {
  const c = docker.getContainer(containerId);
  try {
    await c.stop({ t: 5 });
  } catch (e: any) {
    // ignore "container already stopped"
    if (!e?.message?.includes("not running")) throw e;
  }
}

export async function removeContainer(containerId: string): Promise<void> {
  const c = docker.getContainer(containerId);
  try {
    await c.stop({ t: 3 });
  } catch {}
  await c.remove();
}

/**
 * Poll the container's HTTP port until it accepts a TCP connection.
 * OpenClaw gateway takes ~5-10s to boot after container start.
 */
export function waitForGateway(port: number, timeoutMs = 30_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + timeoutMs;
    function attempt() {
      const req = http.get({ hostname: "127.0.0.1", port, path: "/", timeout: 2000 }, () => {
        req.destroy();
        resolve();
      });
      req.on("error", () => {
        req.destroy();
        if (Date.now() >= deadline) return reject(new Error("Gateway did not become ready in time"));
        setTimeout(attempt, 1000);
      });
      req.on("timeout", () => {
        req.destroy();
        if (Date.now() >= deadline) return reject(new Error("Gateway did not become ready in time"));
        setTimeout(attempt, 1000);
      });
    }
    attempt();
  });
}

/**
 * Read a file from inside a running container via docker exec.
 * Returns null if the file doesn't exist.
 */
export async function readContainerFile(containerId: string, path: string): Promise<string | null> {
  const c = docker.getContainer(containerId);
  const exec = await c.exec({
    Cmd: ["cat", path],
    AttachStdout: true,
    AttachStderr: false,
  });
  const stream = await exec.start({ hijack: true, stdin: false });
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    stream.on("end", () => {
      // Docker multiplexed stream: each frame has 8-byte header, strip it
      const raw = Buffer.concat(chunks);
      const lines: string[] = [];
      let offset = 0;
      while (offset + 8 <= raw.length) {
        const size = raw.readUInt32BE(offset + 4);
        if (offset + 8 + size > raw.length) break;
        lines.push(raw.slice(offset + 8, offset + 8 + size).toString("utf8"));
        offset += 8 + size;
      }
      const text = lines.join("").trim();
      resolve(text || null);
    });
    stream.on("error", () => resolve(null));
  });
}

/**
 * List files in a directory inside a running container.
 */
export async function listContainerDir(containerId: string, dir: string): Promise<string[]> {
  const c = docker.getContainer(containerId);
  const exec = await c.exec({
    Cmd: ["ls", "-1", dir],
    AttachStdout: true,
    AttachStderr: false,
  });
  const stream = await exec.start({ hijack: true, stdin: false });
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    stream.on("end", () => {
      const raw = Buffer.concat(chunks);
      const lines: string[] = [];
      let offset = 0;
      while (offset + 8 <= raw.length) {
        const size = raw.readUInt32BE(offset + 4);
        if (offset + 8 + size > raw.length) break;
        lines.push(raw.slice(offset + 8, offset + 8 + size).toString("utf8"));
        offset += 8 + size;
      }
      resolve(lines.join("").trim().split("\n").filter(Boolean));
    });
    stream.on("error", () => resolve([]));
  });
}

/**
 * Execute a shell command inside a running container.
 * Returns stdout as a string (stderr is discarded).
 */
export async function execInContainer(containerId: string, cmd: string[]): Promise<string> {
  const c = docker.getContainer(containerId);
  const exec = await c.exec({
    Cmd: cmd,
    AttachStdout: true,
    AttachStderr: false,
  });
  const stream = await exec.start({ hijack: true, stdin: false });
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    stream.on("end", () => {
      const raw = Buffer.concat(chunks);
      const lines: string[] = [];
      let offset = 0;
      while (offset + 8 <= raw.length) {
        const size = raw.readUInt32BE(offset + 4);
        if (offset + 8 + size > raw.length) break;
        lines.push(raw.slice(offset + 8, offset + 8 + size).toString("utf8"));
        offset += 8 + size;
      }
      resolve(lines.join(""));
    });
    stream.on("error", (err: Error) => reject(err));
  });
}

/**
 * Write content to a file inside a running container using putArchive (tar upload).
 */
export async function writeContainerFile(containerId: string, filePath: string, content: string): Promise<void> {
  const c = docker.getContainer(containerId);
  const dir = filePath.substring(0, filePath.lastIndexOf("/"));
  const name = filePath.substring(filePath.lastIndexOf("/") + 1);
  const buf = Buffer.from(content, "utf8");

  await new Promise<void>((resolve, reject) => {
    const pack = tar.pack();
    pack.entry({ name, size: buf.length, mode: 0o644 }, buf, (err) => {
      if (err) return reject(err);
      pack.finalize();
    });
    c.putArchive(pack, { path: dir }, (err: any) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

export async function getContainerStatus(
  containerId: string
): Promise<"running" | "stopped" | "missing"> {
  try {
    const c = docker.getContainer(containerId);
    const info = await c.inspect();
    return info.State?.Running ? "running" : "stopped";
  } catch (e: any) {
    if (e?.statusCode === 404 || e?.message?.includes("No such container")) {
      return "missing";
    }
    throw e;
  }
}
