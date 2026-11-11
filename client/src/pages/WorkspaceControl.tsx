import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { Box, Play, Square, Loader2, RefreshCw, AlertCircle, ExternalLink, LayoutGrid } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { TopNav } from "@/components/TopNav";

type WsStatus = "stopped" | "starting" | "running" | "hibernated" | "failed";

interface WorkspaceInfo {
  status: WsStatus;
  provisionedAt: string | null;
  lastActiveAt: string | null;
  createdAt: string;
  controlToken?: string;
}

function StatusPill({ status }: { status: WsStatus }) {
  const map: Record<WsStatus, { label: string; color: string; dot: string }> = {
    running:    { label: "Running",    color: "text-emerald-600 bg-emerald-50 border-emerald-200", dot: "bg-emerald-500" },
    starting:   { label: "Starting",   color: "text-amber-600 bg-amber-50 border-amber-200",       dot: "bg-amber-400" },
    hibernated: { label: "Hibernated", color: "text-slate-500 bg-slate-50 border-slate-200",       dot: "bg-slate-400" },
    stopped:    { label: "Stopped",    color: "text-slate-500 bg-slate-50 border-slate-200",       dot: "bg-slate-400" },
    failed:     { label: "Failed",     color: "text-rose-600 bg-rose-50 border-rose-200",          dot: "bg-rose-500" },
  };
  const { label, color, dot } = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-[11px] px-2.5 py-1 rounded-full border ${color}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot} ${status === "starting" ? "animate-pulse" : ""}`} />
      {label}
    </span>
  );
}

export default function WorkspaceControl() {
  const { user, loading: authLoading } = useAuth();
  const [workspace, setWorkspace] = useState<WorkspaceInfo | null>(null);
  const [wsLoading, setWsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  usePageMeta({ title: "Workspace Control | Clawdbhai" });

  const isRunning  = workspace?.status === "running";
  const isStarting = workspace?.status === "starting";
  const canStart   = workspace?.status === "stopped" || workspace?.status === "hibernated" || workspace?.status === "failed";

  async function fetchStatus() {
    try {
      const r = await fetch("/api/workspace/me", { credentials: "include" });
      if (!r.ok) throw new Error(`status ${r.status}`);
      const data = await r.json();
      setWorkspace(data);
      setError(null);
    } catch (e: any) {
      setError(e.message ?? "Failed to fetch workspace status");
    } finally {
      setWsLoading(false);
    }
  }

  // Poll while starting
  useEffect(() => {
    if (isStarting) {
      pollRef.current = setInterval(fetchStatus, 3000);
    } else {
      if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
      // Reload the iframe when workspace transitions to running
      if (isRunning) setIframeKey((k) => k + 1);
    }
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [isStarting, isRunning]);

  useEffect(() => {
    if (!authLoading && user) fetchStatus();
  }, [authLoading, user]);

  async function handleStart() {
    setActionLoading(true);
    setError(null);
    try {
      const r = await fetch("/api/workspace/start", { method: "POST", credentials: "include" });
      if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error ?? "Failed to start"); }
      await fetchStatus();
    } catch (e: any) {
      setError(e.message ?? "Failed to start workspace");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleStop() {
    setActionLoading(true);
    try {
      await fetch("/api/workspace/stop", { method: "POST", credentials: "include" });
      await fetchStatus();
    } catch (e: any) {
      setError(e.message ?? "Failed to hibernate");
    } finally {
      setActionLoading(false);
    }
  }

  if (authLoading) return null;

  if (!user) {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <TopNav active="workspace" />
        <div className="flex-1 flex items-center justify-center">
          <p className="font-mono text-sm text-slate-500">
            <a href="/login" className="underline text-indigo-500">Sign in</a> to access your workspace.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col" style={{ height: "100vh" }}>
      <TopNav active="workspace" />

      {/* Sub-bar */}
      <div className="sticky top-14 z-40 bg-white/90 backdrop-blur-md border-b border-slate-100 px-4 sm:px-6 py-2.5 flex items-center justify-between w-full shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-lg bg-violet-50 border border-violet-200 flex items-center justify-center">
            <LayoutGrid className="w-3 h-3 text-violet-500" />
          </div>
          <span className="font-pixel text-xs text-slate-700 tracking-wider">WORKSPACE CONTROL</span>
          <span className="font-mono text-[10px] text-slate-400 ml-1 hidden sm:inline">// OpenClaw control panel</span>
          <Link href="/my-workspace" className="font-mono text-[10px] text-slate-400 hover:text-indigo-500 underline ml-2 hidden sm:inline transition-colors">
            ← back to workspace
          </Link>
        </div>
        <div className="flex items-center gap-2">
          {workspace && <StatusPill status={workspace.status} />}
          {isRunning && (
            <button
              onClick={handleStop}
              disabled={actionLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-rose-300 hover:bg-rose-50 text-slate-600 hover:text-rose-600 font-mono text-xs transition-all disabled:opacity-40"
            >
              {actionLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Square className="w-3 h-3" />}
              Hibernate
            </button>
          )}
          {canStart && (
            <button
              onClick={handleStart}
              disabled={actionLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 disabled:opacity-40 text-white font-mono text-xs transition-all"
            >
              {actionLoading || isStarting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
              {isStarting ? "Starting…" : "Start"}
            </button>
          )}
          <button onClick={fetchStatus} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors" title="Refresh">
            <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="mx-4 sm:mx-6 mt-3 flex items-center gap-2.5 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 shrink-0">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
          <span className="font-mono text-sm text-rose-700">{error}</span>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {wsLoading && (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
          </div>
        )}

        {!wsLoading && (isStarting) && (
          <div className="flex-1 flex flex-col items-center justify-center gap-4">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
            <p className="font-mono text-sm text-slate-500">Starting workspace…</p>
            <p className="font-mono text-[11px] text-slate-400">Control panel will load automatically</p>
          </div>
        )}

        {!wsLoading && canStart && !actionLoading && (
          <div className="flex-1 flex flex-col items-center justify-center gap-6 px-4">
            <div className="w-16 h-16 rounded-2xl bg-violet-50 border border-violet-200 flex items-center justify-center">
              <LayoutGrid className="w-8 h-8 text-violet-400" />
            </div>
            <div className="text-center">
              <p className="font-pixel text-sm text-slate-700 tracking-wider mb-2">WORKSPACE CONTROL</p>
              <p className="font-mono text-xs text-slate-500 max-w-xs">
                Start your workspace to access the OpenClaw control panel — manage agents, crons, skills, and tools.
              </p>
            </div>
            <button
              onClick={handleStart}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-mono text-sm transition-all"
            >
              <Play className="w-4 h-4" />
              Start Workspace
            </button>
          </div>
        )}

        {!wsLoading && isRunning && (
          <iframe
            key={iframeKey}
            src={`/api/workspace/proxy/#token=${workspace?.controlToken ?? ""}`}
            title="OpenClaw Control"
            className="flex-1 w-full border-0"
            style={{ height: "100%", minHeight: 0 }}
            allow="clipboard-read; clipboard-write"
          />
        )}
      </div>
    </div>
  );
}
