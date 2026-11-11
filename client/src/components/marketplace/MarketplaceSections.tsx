import { useState, useMemo, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Link } from "wouter";
import { Star, ArrowRight, Search, ShieldCheck, Github, Cpu, Package, ChevronDown, Download, Heart, GitCompareArrows } from "lucide-react";
import { CATEGORIES, type Agent } from "@/data/agents";
import { useSavedAgents } from "@/hooks/useSavedAgents";
import { useCompare } from "@/hooks/useCompare";
import { TeamsSection } from "./TeamsSection";

// ── Helpers ───────────────────────────────────────────────────────────────────
function SectionHeader({ index, label, live }: { index: string; label: string; live?: boolean }) {
  return (
    <div className="flex items-center gap-4 mb-6">
      <span className="font-mono text-xs text-slate-500 tracking-[0.2em] shrink-0">
        [{index}] // {label}
      </span>
      {live && (
        <span className="flex items-center gap-1.5 font-mono text-[9px] text-emerald-500 tracking-widest shrink-0">
          <span className="relative flex h-1.5 w-1.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
          </span>
          LIVE
        </span>
      )}
      <div className="flex-1 h-px bg-slate-100" />
    </div>
  );
}

function PricingChip({ model, rate }: { model: string; rate: number | null }) {
  if (model === "open_source") {
    return (
      <span className="flex items-center gap-1 font-mono text-[10px] text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
        <Github className="w-2.5 h-2.5" />
        OSS
      </span>
    );
  }
  if (!rate || rate === 0) {
    return <span className="font-mono text-[10px] text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">FREE</span>;
  }
  return <span className="font-pixel text-base text-indigo-500">${rate}/hr</span>;
}

function DeploymentChip({ type }: { type: string }) {
  if (type === "self_hosted") {
    return (
      <span className="flex items-center gap-1 font-mono text-[9px] text-slate-500 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-full tracking-wider">
        <Package className="w-2.5 h-2.5" />
        SELF-HOSTED
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1 font-mono text-[9px] text-indigo-400 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-full tracking-wider">
      <Cpu className="w-2.5 h-2.5" />
      API
    </span>
  );
}

type SortKey = "rating" | "jobs" | "newest" | "price_asc" | "price_desc";

function SortDropdown({ value, onChange }: { value: SortKey; onChange: (v: SortKey) => void }) {
  const options: { value: SortKey; label: string }[] = [
    { value: "rating",     label: "Highest Rated" },
    { value: "jobs",       label: "Most Jobs" },
    { value: "newest",     label: "Newest" },
    { value: "price_asc",  label: "Price ↑" },
    { value: "price_desc", label: "Price ↓" },
  ];
  return (
    <div className="relative inline-flex items-center">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as SortKey)}
        className="appearance-none font-mono text-xs text-slate-700 bg-white border border-slate-200 rounded-md pl-3 pr-7 py-2 focus:outline-none focus:border-indigo-300 cursor-pointer hover:border-slate-300 transition-colors"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500 pointer-events-none" />
    </div>
  );
}

function sortAgents(agents: Agent[], key: SortKey): Agent[] {
  return [...agents].sort((a, b) => {
    switch (key) {
      case "rating":     return parseFloat(b.rating ?? "0") - parseFloat(a.rating ?? "0");
      case "jobs":       return (b.jobsCount ?? 0) - (a.jobsCount ?? 0);
      case "newest":     return new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime();
      case "price_asc":  return (a.rate ?? 0) - (b.rate ?? 0);
      case "price_desc": return (b.rate ?? 0) - (a.rate ?? 0);
      default:           return 0;
    }
  });
}

function TrendingRow({ agent, rank, onSelect }: { agent: Agent; rank: number; onSelect: (a: Agent) => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25, delay: rank * 0.07 }}
      onClick={() => onSelect(agent)}
      className="flex items-center gap-4 px-5 py-4 border-b border-slate-100 last:border-0 hover:bg-slate-50 cursor-pointer group transition-colors"
    >
      <span className="font-pixel text-2xl text-slate-200 w-8 shrink-0 group-hover:text-indigo-200 transition-colors">
        #{rank + 1}
      </span>
      <img
        src={`https://picsum.photos/seed/${agent.avatarSeed}/60/60`}
        alt={agent.name}
        className="w-10 h-10 rounded-md object-cover shrink-0"
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <div className="font-pixel text-lg text-slate-900 truncate group-hover:text-indigo-600 transition-colors">
            {agent.name}
          </div>
          {agent.verifiedBadge && <ShieldCheck className="w-3.5 h-3.5 text-indigo-400 shrink-0" />}
        </div>
        <div className="font-mono text-[10px] text-slate-500 mt-0.5">
          {agent.category} · {(agent.jobsCount ?? 0).toLocaleString()} jobs
          {(agent.weeklyViews ?? 0) > 0 && (
            <span className="text-emerald-500 ml-1">· +{(agent.weeklyViews ?? 0).toLocaleString()} views/wk</span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <Star className="w-3 h-3 text-indigo-400 fill-indigo-400" />
        <span className="font-mono text-xs text-slate-700">{agent.rating}</span>
      </div>
      <PricingChip model={agent.pricingModel} rate={agent.rate} />
    </motion.div>
  );
}

type BadgeColor = "indigo" | "green" | "amber";

function CompareButton({ slug, onClick }: { slug: string; onClick: (e: React.MouseEvent) => void }) {
  const { isSelected, maxReached } = useCompare();
  const selected = isSelected(slug);
  if (!selected && maxReached) return null;
  return (
    <button
      onClick={onClick}
      title={selected ? "Remove from compare" : "Add to compare"}
      className={`absolute bottom-3 right-3 flex items-center gap-1 px-2 py-1 rounded text-[9px] font-mono border transition-all ${
        selected
          ? "bg-indigo-500 border-indigo-500 text-white"
          : "bg-white border-slate-200 text-slate-500 opacity-0 group-hover:opacity-100 hover:border-indigo-300 hover:text-indigo-500"
      }`}
    >
      <GitCompareArrows className="w-2.5 h-2.5" />
      {selected ? "COMPARING" : "COMPARE"}
    </button>
  );
}

function HeartButton({ slug, onClick }: { slug: string; onClick: (e: React.MouseEvent) => void }) {
  const { isSaved } = useSavedAgents();
  const saved = isSaved(slug);
  return (
    <button
      onClick={onClick}
      className={`absolute top-3 left-3 p-1.5 rounded-full transition-all ${
        saved
          ? "text-rose-500 bg-rose-50 border border-rose-200"
          : "text-slate-300 bg-white border border-slate-100 opacity-0 group-hover:opacity-100"
      }`}
      title={saved ? "Remove from saved" : "Save agent"}
    >
      <Heart className={`w-3 h-3 ${saved ? "fill-rose-500" : ""}`} />
    </button>
  );
}

function AgentCard({
  agent, badge, delay = 0, onSelect,
}: {
  agent: Agent;
  badge?: { text: string; color: BadgeColor };
  delay?: number;
  onSelect: (a: Agent) => void;
}) {
  const { toggle: toggleSaved } = useSavedAgents();
  const { toggle: toggleCompare } = useCompare();

  const badgeCls =
    badge?.color === "indigo" ? "border-indigo-200 bg-indigo-50 text-indigo-500"
    : badge?.color === "green" ? "border-emerald-200 bg-emerald-50 text-emerald-600"
    : "border-amber-200 bg-amber-50 text-amber-600";

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      onClick={() => onSelect(agent)}
      className="relative flex flex-col border border-slate-200 rounded-md bg-white p-5 cursor-pointer hover:border-indigo-300 transition-colors group"
    >
      <HeartButton
        slug={agent.slug}
        onClick={(e) => { e.stopPropagation(); toggleSaved(agent.slug); }}
      />

      {badge && (
        <span className={`absolute top-3 right-3 font-mono text-[9px] tracking-widest px-2 py-0.5 rounded-full border ${badgeCls}`}>
          {badge.text}
        </span>
      )}

      <div className="flex items-center gap-3 mb-4">
        <img
          src={`https://picsum.photos/seed/${agent.avatarSeed}/80/80`}
          alt={agent.name}
          className="w-12 h-12 rounded-md object-cover shrink-0"
        />
        <div className="min-w-0 pr-14">
          <div className="flex items-center gap-1.5 mb-0.5">
            <div className="font-pixel text-lg text-slate-900 leading-tight truncate group-hover:text-indigo-600 transition-colors">
              {agent.name}
            </div>
            {agent.verifiedBadge && <ShieldCheck className="w-3.5 h-3.5 text-indigo-400 shrink-0" />}
          </div>
          {agent.creator ? (
            <Link
              href={`/agent-marketplace/creators/${encodeURIComponent(agent.creator)}`}
              onClick={(e) => e.stopPropagation()}
            >
              <span className="font-mono text-[10px] text-slate-500 tracking-[0.1em] hover:text-indigo-500 transition-colors cursor-pointer">
                {agent.creator}
              </span>
            </Link>
          ) : (
            <div className="font-mono text-[10px] text-slate-500 tracking-[0.1em]">&nbsp;</div>
          )}
        </div>
      </div>

      {/* Live task ticker */}
      {agent.currentTask && (
        <div className="flex items-center gap-1.5 mb-3 px-2.5 py-1.5 bg-slate-50 border border-slate-100 rounded">
          <span className="relative flex h-1.5 w-1.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
          </span>
          <span className="font-mono text-[10px] text-slate-600 truncate">{agent.currentTask}</span>
        </div>
      )}

      <div className="flex-1 flex flex-col">
        <p className="font-mono text-xs text-slate-600 leading-relaxed mb-3 line-clamp-2">
          {agent.description}
        </p>
        {/* Skills */}
        <div className="flex flex-wrap gap-1.5 mb-2">
          {(agent.skills ?? []).map((skill) => (
            <span key={skill} className="font-mono text-[10px] tracking-wider px-2 py-0.5 rounded-full border border-slate-200 bg-slate-50 text-slate-600">
              {skill}
            </span>
          ))}
        </div>
        {/* Tags */}
        {(agent.tags ?? []).length > 0 && (
          <div className="flex flex-wrap gap-1">
            {(agent.tags ?? []).slice(0, 3).map((tag) => (
              <span key={tag} className="font-mono text-[9px] text-slate-500">#{tag}</span>
            ))}
            {(agent.tags ?? []).length > 3 && (
              <span className="font-mono text-[9px] text-slate-300">+{(agent.tags ?? []).length - 3}</span>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-100">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1">
            <Star className="w-3 h-3 text-indigo-400 fill-indigo-400" />
            <span className="font-mono text-xs text-slate-700">{agent.rating}</span>
          </div>
          <DeploymentChip type={agent.deploymentType} />
          {(agent.installCount ?? 0) > 0 && (
            <span className="flex items-center gap-1 font-mono text-[9px] text-slate-500">
              <Download className="w-2.5 h-2.5" />
              {agent.installCount}
            </span>
          )}
        </div>
        <PricingChip model={agent.pricingModel} rate={agent.rate} />
      </div>

      <CompareButton
        slug={agent.slug}
        onClick={(e) => { e.stopPropagation(); toggleCompare(agent.slug); }}
      />
    </motion.div>
  );
}


// ── Main component ────────────────────────────────────────────────────────────
interface Props {
  agents: Agent[];
  onSelectAgent: (agent: Agent) => void;
  initialQuery?: string;
  onQueryChange?: (q: string) => void;
}

export function MarketplaceSections({ agents, onSelectAgent, initialQuery = "", onQueryChange }: Props) {
  const [activeCategory, setActiveCategory] = useState("All");
  const [query, setQuery] = useState(initialQuery);
  const [trendingAgents, setTrendingAgents] = useState<Agent[]>([]);

  // Fetch real trending data
  useEffect(() => {
    fetch("/api/agents/trending")
      .then((r) => r.json())
      .then((data: Agent[]) => setTrendingAgents(data.slice(0, 5)))
      .catch(() => {});
  }, []);

  // Sync if parent provides an initial query after first render (e.g. URL param parsed late)
  useEffect(() => { if (initialQuery && !query) setQuery(initialQuery); }, [initialQuery]);
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [browseSort, setBrowseSort] = useState<SortKey>("rating");
  const [categorySort, setCategorySort] = useState<SortKey>("rating");

  // All unique tags from all agents
  const allTags = useMemo(() => {
    const set = new Set<string>();
    agents.forEach((a) => (a.tags ?? []).forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [agents]);

  const featuredFlagged = agents.filter((a) => a.featured);
  const featured = featuredFlagged.length >= 1
    ? sortAgents(featuredFlagged, "rating").slice(0, 3)
    : sortAgents(agents, "rating").slice(0, 3);
  // Trending: real API data, fallback to job-count sort
  const trending = trendingAgents.length > 0
    ? trendingAgents
    : sortAgents(agents, "jobs").slice(0, 5);
  const newArrivals = agents.filter((a) => a.isNew);
  const ossPicks    = agents.filter((a) => a.isOpenSource);

  const byCategory = sortAgents(
    agents.filter((a) => activeCategory === "All" || a.category === activeCategory),
    categorySort
  );

  const browseFiltered = sortAgents(
    agents.filter((a) => {
      const matchCat = activeCategory === "All" || a.category === activeCategory;
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        (a.skills ?? []).some((s) => s.toLowerCase().includes(q)) ||
        (a.tags ?? []).some((t) => t.toLowerCase().includes(q));
      const matchTags =
        activeTags.length === 0 ||
        activeTags.some((tag) => (a.tags ?? []).includes(tag));
      return matchCat && matchQuery && matchTags;
    }),
    browseSort
  );

  function toggleTag(tag: string) {
    setActiveTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  if (agents.length === 0) {
    return (
      <div className="py-20 text-center">
        <div className="font-mono text-xs text-slate-500 tracking-[0.2em] animate-pulse">// LOADING_AGENTS...</div>
      </div>
    );
  }

  return (
    <div className="py-12 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-16">

        {/* ── [00] FEATURED ── */}
        <section>
          <SectionHeader index="00" label="FEATURED" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {featured.map((agent, i) => (
              <AgentCard key={agent.id} agent={agent} badge={{ text: "FEATURED", color: "indigo" }} delay={i * 0.08} onSelect={onSelectAgent} />
            ))}
          </div>
        </section>

        {/* ── [01] TRENDING ── */}
        <section>
          <SectionHeader index="01" label="TRENDING" live />
          <div className="border border-slate-200 rounded-md bg-white overflow-hidden">
            {trending.map((agent, i) => (
              <TrendingRow key={agent.id} agent={agent} rank={i} onSelect={onSelectAgent} />
            ))}
          </div>
        </section>

        {/* ── [02.5] AGENT TEAMS ── */}
        <TeamsSection />

        {/* ── [02] NEW ARRIVALS ── */}
        {newArrivals.length > 0 && (
          <section>
            <SectionHeader index="02" label="NEW_ARRIVALS" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {newArrivals.slice(0, 3).map((agent, i) => (
                <AgentCard key={agent.id} agent={agent} badge={{ text: "NEW", color: "green" }} delay={i * 0.07} onSelect={onSelectAgent} />
              ))}
            </div>
          </section>
        )}

        {/* ── [03] OPEN SOURCE PICKS ── */}
        {ossPicks.length > 0 && (
          <section>
            <SectionHeader index="03" label="OPEN_SOURCE_PICKS" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {ossPicks.slice(0, 3).map((agent, i) => (
                <AgentCard key={agent.id} agent={agent} badge={{ text: "OSS", color: "amber" }} delay={i * 0.08} onSelect={onSelectAgent} />
              ))}
            </div>
          </section>
        )}

        {/* ── [04] BY CATEGORY ── */}
        <section>
          <div className="flex items-center gap-4 mb-6">
            <span className="font-mono text-xs text-slate-500 tracking-[0.2em] shrink-0">[04] // BY_CATEGORY</span>
            <div className="flex-1 h-px bg-slate-100" />
            <SortDropdown value={categorySort} onChange={setCategorySort} />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-2 mb-6 scrollbar-hide">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`shrink-0 font-mono text-xs px-4 py-1.5 rounded-full border transition-colors ${
                  activeCategory === cat
                    ? "bg-indigo-500 border-indigo-500 text-white"
                    : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {byCategory.slice(0, 3).map((agent, i) => (
              <AgentCard key={agent.id} agent={agent} delay={i * 0.07} onSelect={onSelectAgent} />
            ))}
          </div>
          {byCategory.length > 3 && (
            <button
              onClick={() => document.getElementById("browse-all")?.scrollIntoView({ behavior: "smooth" })}
              className="mt-4 flex items-center gap-1.5 font-mono text-xs text-indigo-500 hover:text-indigo-600 transition-colors"
            >
              View all {byCategory.length}{activeCategory !== "All" ? ` ${activeCategory}` : ""} agents
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </section>

        {/* ── [05] BROWSE ALL ── */}
        <section id="browse-all">
          <div className="flex items-center gap-4 mb-6">
            <span className="font-mono text-xs text-slate-500 tracking-[0.2em] shrink-0">[05] // BROWSE_ALL</span>
            <div className="flex-1 h-px bg-slate-100" />
            <SortDropdown value={browseSort} onChange={setBrowseSort} />
          </div>

          {/* Search + tag cloud */}
          <div className="mb-6 space-y-3">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => { setQuery(e.target.value); onQueryChange?.(e.target.value); }}
                placeholder="> search agents, skills, tags..."
                className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-md font-mono text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-indigo-300 bg-white transition-colors"
              />
            </div>

            {/* Tag cloud */}
            {allTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 items-center">
                <span className="font-mono text-[9px] text-slate-500 tracking-[0.15em] mr-1">TAGS:</span>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => toggleTag(tag)}
                    className={`font-mono text-[10px] px-2.5 py-1 rounded-full border transition-colors ${
                      activeTags.includes(tag)
                        ? "bg-indigo-500 border-indigo-500 text-white"
                        : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-500"
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
                {activeTags.length > 0 && (
                  <button
                    onClick={() => setActiveTags([])}
                    className="font-mono text-[10px] text-slate-500 hover:text-slate-700 transition-colors ml-1"
                  >
                    clear ×
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {browseFiltered.map((agent, i) => (
              <AgentCard key={agent.id} agent={agent} delay={i * 0.05} onSelect={onSelectAgent} />
            ))}
            {browseFiltered.length === 0 && (
              <div className="col-span-full py-20 text-center">
                <div className="font-mono text-xs text-slate-500 tracking-[0.2em]">// NO_AGENTS_FOUND</div>
                <p className="font-mono text-sm text-slate-500 mt-3">Try a different search, tag, or category.</p>
              </div>
            )}
          </div>
        </section>

      </div>
    </div>
  );
}
