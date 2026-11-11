import { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Download, CheckCircle, AlertCircle } from "lucide-react";
import { AgentProfile } from "@/components/marketplace/AgentProfile";
import { AsciiBackground } from "@/components/AsciiCloud";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useAuth } from "@/hooks/useAuth";
import type { Agent } from "@/data/agents";

interface Props {
  params: { slug: string };
}

type DeployState = "idle" | "deploying" | "done" | "already" | "error";

export default function AgentSlugPage({ params }: Props) {
  const [agent, setAgent] = useState<Agent | null>(null);
  const [allAgents, setAllAgents] = useState<Agent[]>([]);
  const [status, setStatus] = useState<"loading" | "ok" | "not_found" | "error">("loading");
  const [deployState, setDeployState] = useState<DeployState>("idle");
  const [deployError, setDeployError] = useState<string | null>(null);
  const [, navigate] = useLocation();
  const { user, isDemoUser } = useAuth();

  const handleDeploy = async () => {
    if (!agent || !user) { navigate("/landing"); return; }
    setDeployState("deploying");
    setDeployError(null);
    try {
      const r = await fetch("/api/workspace/deploy", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: agent.id,
          agentSlug: agent.slug,
          name: agent.name,
          description: agent.tagline ?? agent.description,
          model: "claude-cli/sonnet",
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Deploy failed");
      setDeployState(d.installed ? "already" : "done");
    } catch (e: any) {
      setDeployError(e.message);
      setDeployState("error");
    }
  };

  const ogImage = agent?.avatarSeed
    ? `https://api.dicebear.com/9.x/bottts/png?seed=${encodeURIComponent(agent.avatarSeed)}&backgroundColor=6366f1&size=400`
    : undefined;

  usePageMeta(
    agent ? `${agent.name} — ${agent.tagline} | Clawdbhai` : "Clawdbhai Agent Marketplace",
    agent?.description ?? undefined,
    agent ? {
      ogImage,
      ogType: "article",
      canonical: `https://clawdbhai.com/agent-marketplace/${agent.slug}`,
    } : undefined
  );

  useEffect(() => {
    setStatus("loading");
    Promise.all([
      fetch(`/api/agents/${params.slug}`).then((r) => {
        if (r.status === 404) throw new Error("not_found");
        if (!r.ok) throw new Error("error");
        return r.json();
      }),
      fetch("/api/agents").then((r) => r.json()).catch(() => [] as Agent[]),
    ])
      .then(([full, agents]) => {
        setAgent(full);
        setAllAgents(Array.isArray(agents) ? agents : agents?.agents ?? []);
        setStatus("ok");
      })
      .catch((e) => {
        setStatus(e.message === "not_found" ? "not_found" : "error");
      });
  }, [params.slug]);

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="font-mono text-xs text-slate-500 tracking-[0.2em] animate-pulse">
          // LOADING_AGENT...
        </div>
      </div>
    );
  }

  if (status === "not_found" || !agent) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-4">
        <div className="font-pixel text-6xl text-slate-200">404</div>
        <p className="font-mono text-sm text-slate-500">Agent not found: <code>{params.slug}</code></p>
        <Link href="/">
          <span className="font-mono text-xs text-indigo-500 hover:text-indigo-600 transition-colors cursor-pointer">
            ← Back to Marketplace
          </span>
        </Link>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-4">
        <p className="font-mono text-sm text-slate-500">Failed to load agent.</p>
        <Link href="/">
          <span className="font-mono text-xs text-indigo-500 hover:text-indigo-600 transition-colors cursor-pointer">
            ← Back to Marketplace
          </span>
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-foreground font-sans flex flex-col">
      <AsciiBackground noPlane />

      {/* Nav */}
      <header className="w-full sticky top-0 bg-white/80 backdrop-blur-md border-b border-slate-100 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14 relative">
          <Link href="/">
            <span className="font-pixel text-xl tracking-wider text-indigo-500 cursor-pointer hover:text-indigo-600 transition-colors">
              CLAWDBHAI
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/">
              <span className="font-mono text-[11px] tracking-[0.15em] uppercase text-slate-500 hover:text-slate-700 transition-colors cursor-pointer">
                Marketplace
              </span>
            </Link>
            {agent && (
              <button
                onClick={handleDeploy}
                disabled={deployState === "deploying" || deployState === "done" || deployState === "already"}
                className={`flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] uppercase rounded-full px-3 py-1.5 transition-all disabled:opacity-70 ${
                  deployState === "done" || deployState === "already"
                    ? "bg-emerald-500 text-white"
                    : deployState === "error"
                    ? "bg-rose-500 text-white"
                    : "bg-indigo-500 hover:bg-indigo-600 text-white"
                }`}
              >
                {deployState === "deploying" && <Loader2 className="w-3 h-3 animate-spin" />}
                {(deployState === "done" || deployState === "already") && <CheckCircle className="w-3 h-3" />}
                {deployState === "error" && <AlertCircle className="w-3 h-3" />}
                {deployState === "idle"     && <Download className="w-3 h-3" />}
                {deployState === "idle"      ? "Deploy to Workspace"
                  : deployState === "deploying" ? "Deploying…"
                  : deployState === "done"      ? "Deployed!"
                  : deployState === "already"   ? "Already installed"
                  : "Failed"}
              </button>
            )}
            {isDemoUser && (
              <Link href="/agent-marketplace/submit">
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-slate-500 hover:text-slate-700 border border-slate-200 hover:border-slate-300 rounded-full px-3 py-1.5 transition-colors cursor-pointer">
                  Agent Builder
                </span>
              </Link>
            )}
          </div>

          {/* Deploy error toast */}
          <AnimatePresence>
            {deployState === "error" && deployError && (
              <motion.div
                initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="absolute top-14 right-4 z-50 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2 font-mono text-xs text-rose-700 max-w-xs"
              >
                {deployError}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      {/* Profile */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex-1"
      >
        <AgentProfile
          agent={agent}
          agents={allAgents}
          onBack={() => navigate("/agent-marketplace")}
          onHire={() => navigate("/agent-marketplace")}
          onSelectAgent={(a) => navigate(`/agent-marketplace/${a.slug}`)}
        />
      </motion.div>
    </div>
  );
}
