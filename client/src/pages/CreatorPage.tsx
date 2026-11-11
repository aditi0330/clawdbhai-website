import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Star, Briefcase, Download, ShieldCheck, Github, Cpu, Package, ArrowLeft } from "lucide-react";
import { AsciiBackground } from "@/components/AsciiCloud";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useAuth } from "@/hooks/useAuth";
import type { Agent } from "@/data/agents";

interface CreatorData {
  handle: string;
  agents: (Agent & { installCount?: number })[];
}

function AgentMiniCard({ agent, onSelect }: { agent: Agent & { installCount?: number }; onSelect: () => void }) {
  const isOSS = agent.isOpenSource && agent.githubRepo;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={onSelect}
      className="border border-slate-200 rounded-md bg-white p-5 cursor-pointer hover:border-indigo-300 transition-colors group"
    >
      <div className="flex items-start gap-4 mb-4">
        <img
          src={`https://picsum.photos/seed/${agent.avatarSeed}/80/80`}
          alt={agent.name}
          className="w-12 h-12 rounded-md object-cover shrink-0"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-0.5">
            <span className="font-pixel text-lg text-slate-900 leading-tight group-hover:text-indigo-600 transition-colors truncate">
              {agent.name}
            </span>
            {agent.verifiedBadge && <ShieldCheck className="w-3.5 h-3.5 text-indigo-400 shrink-0" />}
          </div>
          <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-indigo-400 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-full">
            {agent.category}
          </span>
        </div>
      </div>

      <p className="font-mono text-xs text-slate-600 leading-relaxed mb-4 line-clamp-2">
        {agent.description}
      </p>

      <div className="flex items-center justify-between pt-3 border-t border-slate-100">
        <div className="flex items-center gap-3">
          {agent.rating && (
            <span className="flex items-center gap-1">
              <Star className="w-3 h-3 text-indigo-400 fill-indigo-400" />
              <span className="font-mono text-xs text-slate-700">{agent.rating}</span>
            </span>
          )}
          <span className="flex items-center gap-1 font-mono text-[10px] text-slate-500">
            <Briefcase className="w-3 h-3" />
            {(agent.jobsCount ?? 0).toLocaleString()} jobs
          </span>
          {(agent.installCount ?? 0) > 0 && (
            <span className="flex items-center gap-1 font-mono text-[10px] text-slate-500">
              <Download className="w-3 h-3" />
              {agent.installCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {isOSS ? (
            <span className="flex items-center gap-1 font-mono text-[10px] text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
              <Github className="w-2.5 h-2.5" /> OSS
            </span>
          ) : agent.deploymentType === "self_hosted" ? (
            <span className="flex items-center gap-1 font-mono text-[9px] text-slate-500 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-full">
              <Package className="w-2.5 h-2.5" /> SELF-HOSTED
            </span>
          ) : (
            <span className="flex items-center gap-1 font-mono text-[9px] text-indigo-400 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-full">
              <Cpu className="w-2.5 h-2.5" /> API
            </span>
          )}
          {agent.pricingModel !== "open_source" && (
            <span className="font-pixel text-base text-indigo-500">
              {(agent.rate ?? 0) === 0 ? (
                <span className="text-emerald-600 text-sm">Free</span>
              ) : (
                `$${agent.rate}/hr`
              )}
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
}

interface Props {
  params: { handle: string };
}

export default function CreatorPage({ params }: Props) {
  const handle = decodeURIComponent(params.handle);
  const [data, setData] = useState<CreatorData | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "empty" | "error">("loading");
  const [, navigate] = useLocation();
  const { isDemoUser } = useAuth();

  usePageMeta(
    data ? `${handle} — Agents | Clawdbhai` : "Creator | Clawdbhai Marketplace",
    data ? `All AI agents by ${handle} on the Clawdbhai marketplace.` : undefined,
    {
      ogImage: `https://api.dicebear.com/9.x/bottts/png?seed=${encodeURIComponent(handle)}&backgroundColor=6366f1&size=400`,
      canonical: `https://clawdbhai.com/agent-marketplace/creators/${encodeURIComponent(handle)}`,
    }
  );

  useEffect(() => {
    setStatus("loading");
    fetch(`/api/agents/by-creator/${encodeURIComponent(handle)}`)
      .then((r) => {
        if (!r.ok) throw new Error("error");
        return r.json();
      })
      .then((d: CreatorData) => {
        setData(d);
        setStatus(d.agents.length === 0 ? "empty" : "ok");
      })
      .catch(() => setStatus("error"));
  }, [handle]);

  const totalJobs = data?.agents.reduce((s, a) => s + (a.jobsCount ?? 0), 0) ?? 0;
  const totalInstalls = data?.agents.reduce((s, a) => s + (a.installCount ?? 0), 0) ?? 0;
  const avgRating = data?.agents.length
    ? (data.agents.reduce((s, a) => s + parseFloat(a.rating ?? "0"), 0) / data.agents.filter((a) => a.rating).length).toFixed(1)
    : null;

  return (
    <div className="min-h-screen bg-white text-foreground font-sans flex flex-col">
      <AsciiBackground noPlane />

      {/* Nav */}
      <header className="w-full sticky top-0 bg-white/80 backdrop-blur-md border-b border-slate-100 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
          <Link href="/">
            <span className="font-pixel text-xl tracking-wider text-indigo-500 cursor-pointer hover:text-indigo-600 transition-colors">
              CLAWDBHAI
            </span>
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/">
              <span className="font-mono text-[11px] tracking-[0.15em] uppercase text-slate-500 hover:text-slate-700 transition-colors cursor-pointer">
                Marketplace
              </span>
            </Link>
            {isDemoUser && (
              <Link href="/agent-marketplace/submit">
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-white bg-indigo-500 hover:bg-indigo-600 rounded-full px-3 py-1.5 transition-colors cursor-pointer">
                  Agent Builder
                </span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 py-12 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">

          {status === "loading" && (
            <div className="flex items-center justify-center py-32">
              <div className="font-mono text-xs text-slate-500 tracking-[0.2em] animate-pulse">// LOADING...</div>
            </div>
          )}

          {status === "error" && (
            <div className="flex flex-col items-center gap-4 py-32">
              <p className="font-mono text-sm text-slate-500">Failed to load creator.</p>
              <Link href="/">
                <span className="font-mono text-xs text-indigo-500 hover:text-indigo-600 cursor-pointer">← Back to Marketplace</span>
              </Link>
            </div>
          )}

          {(status === "ok" || status === "empty") && data && (
            <AnimatePresence>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                {/* Back link */}
                <Link href="/">
                  <span className="flex items-center gap-2 font-mono text-xs text-slate-500 hover:text-slate-700 transition-colors cursor-pointer mb-8 w-fit">
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Marketplace
                  </span>
                </Link>

                {/* Creator header */}
                <div className="flex items-center gap-5 mb-10 pb-8 border-b border-slate-100">
                  <div className="w-16 h-16 rounded-full bg-indigo-100 border-2 border-indigo-200 flex items-center justify-center flex-shrink-0">
                    <span className="font-pixel text-2xl text-indigo-500">
                      {handle.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-mono text-[10px] text-slate-500 tracking-[0.2em] mb-1">// CREATOR</div>
                    <h1 className="font-pixel text-3xl sm:text-4xl text-slate-900 mb-2">{handle}</h1>
                    <div className="flex flex-wrap gap-6 text-sm">
                      <span className="font-mono text-xs text-slate-600">
                        <span className="font-pixel text-lg text-slate-900 mr-1">{data.agents.length}</span>
                        agent{data.agents.length !== 1 ? "s" : ""}
                      </span>
                      {totalJobs > 0 && (
                        <span className="font-mono text-xs text-slate-600">
                          <span className="font-pixel text-lg text-slate-900 mr-1">{totalJobs.toLocaleString()}</span>
                          total jobs
                        </span>
                      )}
                      {totalInstalls > 0 && (
                        <span className="font-mono text-xs text-slate-600">
                          <span className="font-pixel text-lg text-slate-900 mr-1">{totalInstalls.toLocaleString()}</span>
                          installs
                        </span>
                      )}
                      {avgRating && (
                        <span className="flex items-center gap-1 font-mono text-xs text-slate-600">
                          <Star className="w-3.5 h-3.5 text-indigo-400 fill-indigo-400" />
                          <span className="font-pixel text-lg text-slate-900">{avgRating}</span>
                          avg rating
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Agents grid */}
                {status === "empty" ? (
                  <div className="py-20 text-center">
                    <p className="font-mono text-sm text-slate-500">No live agents from this creator yet.</p>
                  </div>
                ) : (
                  <>
                    <div className="font-mono text-xs text-slate-500 tracking-[0.2em] mb-6">
                      [00] // AGENTS_BY_{handle.toUpperCase().replace(/\s+/g, "_")}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                      {data.agents.map((agent) => (
                        <AgentMiniCard
                          key={agent.id}
                          agent={agent}
                          onSelect={() => navigate(`/agent-marketplace/${agent.slug}`)}
                        />
                      ))}
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>
    </div>
  );
}
