import { useState } from "react";
import { motion } from "framer-motion";
import { Star, Search } from "lucide-react";
import { AGENTS, CATEGORIES, type Agent } from "@/data/agents";

interface Props {
  onSelectAgent: (agent: Agent) => void;
}

export function MarketplaceGrid({ onSelectAgent }: Props) {
  const [activeCategory, setActiveCategory] = useState("All");
  const [query, setQuery] = useState("");

  const filtered = AGENTS.filter((a) => {
    const matchCat = activeCategory === "All" || a.category === activeCategory;
    const matchQuery =
      query.trim() === "" ||
      a.name.toLowerCase().includes(query.toLowerCase()) ||
      a.description.toLowerCase().includes(query.toLowerCase()) ||
      a.skills.some((s) => s.toLowerCase().includes(query.toLowerCase()));
    return matchCat && matchQuery;
  });

  return (
    <section className="py-12 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        {/* Section label */}
        <div className="font-mono text-xs text-slate-500 mb-6 tracking-[0.2em]">
          [01] // MARKETPLACE
        </div>

        {/* Search + Filters row */}
        <div className="flex gap-3 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="> search agents..."
              className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-md font-mono text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-indigo-300 bg-white transition-colors"
            />
          </div>
          <button
            className="border border-slate-200 bg-white font-mono text-xs text-slate-700 px-4 py-2.5 rounded-md tracking-wider transition-colors hover:border-slate-300"
            style={{ boxShadow: "inset -2px -2px 0px 0px rgb(227,227,227)" }}
          >
            FILTERS
          </button>
        </div>

        {/* Category pills */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-8 scrollbar-hide">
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

        {/* Agent card grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((agent, i) => (
            <motion.div
              key={agent.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: i * 0.06 }}
              onClick={() => onSelectAgent(agent)}
              className="border border-slate-200 rounded-md bg-white p-5 cursor-pointer hover:border-indigo-300 transition-colors group"
            >
              {/* Avatar + name row */}
              <div className="flex items-center gap-3 mb-4">
                <img
                  src={`https://picsum.photos/seed/${agent.avatarSeed}/80/80`}
                  alt={agent.name}
                  className="w-12 h-12 rounded-md object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-pixel text-lg text-slate-900 leading-tight truncate group-hover:text-indigo-600 transition-colors">
                    {agent.name}
                  </div>
                  <div className="font-mono text-[10px] text-slate-500 tracking-[0.1em] mt-0.5">
                    {agent.creator}
                  </div>
                </div>
              </div>

              {/* Description */}
              <p className="font-mono text-xs text-slate-600 leading-relaxed mb-4 line-clamp-2">
                {agent.description}
              </p>

              {/* Skill tags */}
              <div className="flex flex-wrap gap-1.5 mb-4">
                {agent.skills.map((skill) => (
                  <span
                    key={skill}
                    className="font-mono text-[10px] tracking-wider px-2 py-0.5 rounded-full border border-slate-200 bg-slate-50 text-slate-600"
                  >
                    {skill}
                  </span>
                ))}
              </div>

              {/* Footer: rating + rate */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <div className="flex items-center gap-1.5">
                  <Star className="w-3 h-3 text-indigo-400 fill-indigo-400" />
                  <span className="font-mono text-xs text-slate-700">
                    {agent.rating}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    ({agent.jobsCount.toLocaleString()} jobs)
                  </span>
                </div>
                <span className="font-pixel text-base text-indigo-500">
                  ${agent.rate}/hr
                </span>
              </div>
            </motion.div>
          ))}

          {filtered.length === 0 && (
            <div className="col-span-full py-20 text-center">
              <div className="font-mono text-xs text-slate-500 tracking-[0.2em]">
                // NO_AGENTS_FOUND
              </div>
              <p className="font-mono text-sm text-slate-500 mt-3">
                Try a different search or category.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
