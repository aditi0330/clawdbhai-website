import { useState, useEffect } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { Star, Download, Github, Package, Cpu, ArrowLeft, GitCompareArrows } from "lucide-react";
import { usePageMeta } from "@/hooks/usePageMeta";
import type { Agent } from "@/data/agents";

// ── Helpers ───────────────────────────────────────────────────────────────────
function Cell({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <td className={`px-4 py-3 font-mono text-xs text-slate-700 border-b border-slate-100 ${className}`}>
      {children}
    </td>
  );
}

function HeaderCell({ agent }: { agent: Agent }) {
  return (
    <th className="px-4 py-4 bg-slate-50 border-b border-slate-200 text-left w-52 align-top">
      <div className="flex flex-col gap-2">
        <img
          src={`https://picsum.photos/seed/${agent.avatarSeed}/64/64`}
          alt={agent.name}
          className="w-12 h-12 rounded-lg object-cover border border-slate-200"
        />
        <div>
          <div className="font-pixel text-lg text-slate-900 leading-tight">{agent.name}</div>
          <div className="font-mono text-[10px] text-indigo-400 tracking-[0.1em] mt-0.5">{agent.category}</div>
        </div>
        <Link href={`/agent-marketplace/${agent.slug}`}>
          <span className="font-mono text-[9px] text-indigo-500 hover:text-indigo-700 transition-colors">
            View profile →
          </span>
        </Link>
      </div>
    </th>
  );
}

function RowLabel({ label }: { label: string }) {
  return (
    <th className="px-4 py-3 font-mono text-[10px] text-slate-500 tracking-[0.1em] text-left bg-white border-b border-slate-100 w-36 align-middle whitespace-nowrap">
      {label}
    </th>
  );
}

function StarRating({ value }: { value: number | null | string }) {
  const n = value == null ? null : parseFloat(String(value));
  if (n == null || isNaN(n)) return <span className="text-slate-300">—</span>;
  return (
    <span className="flex items-center gap-1">
      <Star className="w-3 h-3 text-indigo-400 fill-indigo-400" />
      <span>{n.toFixed(1)}</span>
    </span>
  );
}

function PricingLabel({ model, rate }: { model: string; rate: number | null }) {
  if (model === "open_source") return <span className="flex items-center gap-1 text-amber-600"><Github className="w-3 h-3" /> Open Source</span>;
  if (!rate || rate === 0) return <span className="text-emerald-600">Free</span>;
  return <span className="text-indigo-600">${rate}/hr</span>;
}

function DeploymentLabel({ type }: { type: string }) {
  if (type === "self_hosted") return <span className="flex items-center gap-1 text-slate-600"><Package className="w-3 h-3" /> Self-hosted</span>;
  if (type === "cloud") return <span className="flex items-center gap-1 text-sky-500"><Cpu className="w-3 h-3" /> Cloud</span>;
  return <span className="capitalize text-slate-600">{type}</span>;
}

function BestBadge({ agents, pick }: { agents: Agent[]; pick: Agent }) {
  if (agents.length < 2) return null;
  return (
    <span className="inline-block ml-1 font-mono text-[8px] bg-indigo-500 text-white px-1.5 py-0.5 rounded-full tracking-wider">
      BEST
    </span>
  );
}

// ── Main ─────────────────────────────────────────────────────────────────────
export default function ComparePage() {
  const [slugs, setSlugs] = useState<string[]>([]);
  const [agents, setAgents] = useState<(Agent | null)[]>([]);
  const [loading, setLoading] = useState(true);

  usePageMeta(
    "Compare Agents — Clawdbhai",
    "Compare AI agents side by side: pricing, ratings, features, and more.",
    { canonical: "https://clawdbhai.com/agent-marketplace/compare" }
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const s = (["a", "b", "c"] as const)
      .map((k) => params.get(k))
      .filter(Boolean) as string[];
    setSlugs(s);

    if (s.length === 0) { setLoading(false); return; }

    Promise.all(
      s.map((slug) =>
        fetch(`/api/agents/${slug}`)
          .then((r) => r.ok ? r.json() : null)
          .catch(() => null)
      )
    ).then((results) => {
      setAgents(results);
      setLoading(false);
    });
  }, []);

  const valid = agents.filter(Boolean) as Agent[];

  // Highlight helpers
  const highestRated = valid.length > 1
    ? valid.reduce((best, a) =>
        parseFloat(String(a.rating ?? 0)) > parseFloat(String(best.rating ?? 0)) ? a : best
      )
    : null;

  const mostInstalled = valid.length > 1
    ? valid.reduce((best, a) => (a.installCount ?? 0) > (best.installCount ?? 0) ? a : best)
    : null;

  const cheapest = valid.length > 1
    ? valid.filter((a) => a.pricingModel !== "open_source")
           .reduce<Agent | null>((best, a) => {
             if (!best) return a;
             return (a.rate ?? 0) < (best.rate ?? 0) ? a : best;
           }, null)
    : null;

  return (
    <div className="min-h-screen bg-white font-sans">
      {/* Nav */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-100">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
          <Link href="/">
            <span className="font-pixel text-xl tracking-wider text-indigo-500 cursor-pointer hover:text-indigo-600 transition-colors">
              CLAWDBHAI
            </span>
          </Link>
          <Link href="/">
            <span className="flex items-center gap-1.5 font-mono text-[10px] text-slate-600 hover:text-slate-900 transition-colors cursor-pointer">
              <ArrowLeft className="w-3 h-3" />
              Back to Marketplace
            </span>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        {/* Header */}
        <div className="mb-8">
          <div className="font-mono text-[10px] tracking-[0.3em] text-slate-500 mb-2">
            [COMPARE] // AGENT_COMPARISON
          </div>
          <h1 className="font-pixel text-3xl sm:text-4xl text-slate-900 mb-2 flex items-center gap-3">
            <GitCompareArrows className="w-8 h-8 text-indigo-500" />
            Compare Agents
          </h1>
          <p className="font-mono text-sm text-slate-600">
            Side-by-side view of selected agents. Pick up to 3.
          </p>
        </div>

        {loading && (
          <div className="font-mono text-xs text-slate-500 tracking-widest animate-pulse">
            // LOADING...
          </div>
        )}

        {!loading && slugs.length === 0 && (
          <div className="py-24 text-center border border-slate-200 rounded-md bg-slate-50">
            <GitCompareArrows className="w-8 h-8 text-slate-200 mx-auto mb-4" />
            <div className="font-mono text-xs text-slate-500 tracking-[0.2em] mb-2">// NO_AGENTS_SELECTED</div>
            <p className="font-mono text-sm text-slate-500 mb-6">
              Select agents from the marketplace to compare them.
            </p>
            <Link href="/">
              <span className="font-mono text-xs text-indigo-500 hover:text-indigo-700 transition-colors cursor-pointer">
                → Browse Marketplace
              </span>
            </Link>
          </div>
        )}

        {!loading && valid.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-x-auto rounded-lg border border-slate-200 shadow-sm"
          >
            <table className="w-full border-collapse min-w-[500px]">
              <thead>
                <tr>
                  <th className="px-4 py-4 bg-slate-50 border-b border-slate-200 text-left w-36 align-bottom">
                    <span className="font-mono text-[10px] text-slate-500 tracking-[0.1em]">
                      // METRIC
                    </span>
                  </th>
                  {valid.map((agent) => (
                    <HeaderCell key={agent.slug} agent={agent} />
                  ))}
                </tr>
              </thead>
              <tbody>
                {/* Description */}
                <tr>
                  <RowLabel label="DESCRIPTION" />
                  {valid.map((agent) => (
                    <Cell key={agent.slug}>
                      <span className="line-clamp-3 leading-relaxed">{agent.description}</span>
                    </Cell>
                  ))}
                </tr>

                {/* Rating */}
                <tr>
                  <RowLabel label="RATING" />
                  {valid.map((agent) => (
                    <Cell key={agent.slug}>
                      <div className="flex items-center gap-1">
                        <StarRating value={agent.rating} />
                        {highestRated?.slug === agent.slug && valid.length > 1 && (
                          <span className="font-mono text-[8px] bg-indigo-500 text-white px-1.5 py-0.5 rounded-full tracking-wider ml-1">
                            BEST
                          </span>
                        )}
                      </div>
                    </Cell>
                  ))}
                </tr>

                {/* Pricing */}
                <tr>
                  <RowLabel label="PRICING" />
                  {valid.map((agent) => (
                    <Cell key={agent.slug}>
                      <div className="flex items-center gap-1">
                        <PricingLabel model={agent.pricingModel} rate={agent.rate} />
                        {cheapest?.slug === agent.slug && valid.length > 1 && (
                          <span className="font-mono text-[8px] bg-emerald-500 text-white px-1.5 py-0.5 rounded-full tracking-wider ml-1">
                            CHEAPEST
                          </span>
                        )}
                      </div>
                    </Cell>
                  ))}
                </tr>

                {/* Deployment */}
                <tr>
                  <RowLabel label="DEPLOYMENT" />
                  {valid.map((agent) => (
                    <Cell key={agent.slug}>
                      <DeploymentLabel type={agent.deploymentType} />
                    </Cell>
                  ))}
                </tr>

                {/* Category */}
                <tr>
                  <RowLabel label="CATEGORY" />
                  {valid.map((agent) => (
                    <Cell key={agent.slug}>
                      <span className="text-indigo-500">{agent.category}</span>
                    </Cell>
                  ))}
                </tr>

                {/* Installs */}
                <tr>
                  <RowLabel label="INSTALLS" />
                  {valid.map((agent) => (
                    <Cell key={agent.slug}>
                      <div className="flex items-center gap-1">
                        <Download className="w-2.5 h-2.5 text-slate-500" />
                        <span>{(agent.installCount ?? 0).toLocaleString()}</span>
                        {mostInstalled?.slug === agent.slug && valid.length > 1 && (agent.installCount ?? 0) > 0 && (
                          <span className="font-mono text-[8px] bg-sky-500 text-white px-1.5 py-0.5 rounded-full tracking-wider ml-1">
                            MOST
                          </span>
                        )}
                      </div>
                    </Cell>
                  ))}
                </tr>

                {/* Creator */}
                <tr>
                  <RowLabel label="CREATOR" />
                  {valid.map((agent) => (
                    <Cell key={agent.slug}>
                      {agent.creatorHandle ? (
                        <Link href={`/agent-marketplace/creators/${agent.creatorHandle}`}>
                          <span className="text-indigo-500 hover:text-indigo-700 transition-colors cursor-pointer">
                            @{agent.creatorHandle}
                          </span>
                        </Link>
                      ) : (
                        <span className="text-slate-500">{agent.creatorName ?? "—"}</span>
                      )}
                    </Cell>
                  ))}
                </tr>

                {/* Tags */}
                <tr>
                  <RowLabel label="TAGS" />
                  {valid.map((agent) => (
                    <Cell key={agent.slug}>
                      <div className="flex flex-wrap gap-1">
                        {(agent.tags ?? []).slice(0, 5).map((tag) => (
                          <span
                            key={tag}
                            className="font-mono text-[9px] text-slate-500 bg-slate-50 border border-slate-100 px-1.5 py-0.5 rounded-full"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </Cell>
                  ))}
                </tr>

                {/* CTA row */}
                <tr>
                  <RowLabel label="ACTION" />
                  {valid.map((agent) => (
                    <Cell key={agent.slug}>
                      <Link href={`/agent-marketplace/${agent.slug}`}>
                        <span className="inline-block font-mono text-[10px] tracking-widest bg-indigo-500 hover:bg-indigo-600 text-white px-3 py-1.5 rounded-md transition-colors cursor-pointer">
                          VIEW →
                        </span>
                      </Link>
                    </Cell>
                  ))}
                </tr>
              </tbody>
            </table>
          </motion.div>
        )}

        {/* Back link */}
        {!loading && (
          <div className="mt-8">
            <Link href="/">
              <span className="font-mono text-xs text-slate-500 hover:text-indigo-500 transition-colors cursor-pointer flex items-center gap-1.5">
                <ArrowLeft className="w-3 h-3" />
                Back to Marketplace
              </span>
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
