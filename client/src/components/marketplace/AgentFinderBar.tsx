import { useState, useRef } from "react";
import { motion } from "framer-motion";
import { Star } from "lucide-react";
import type { Agent } from "@/data/agents";

const PLACEHOLDERS = [
  "✦  What kind of agent are you looking for?",
  "✦  Describe your problem. I'll find the agent.",
];
const placeholder = PLACEHOLDERS[Math.floor(Math.random() * PLACEHOLDERS.length)];

interface Props {
  agents: Agent[];
  onActivate: (initialMessage?: string) => void;
  onViewProfile?: (agent: Agent) => void;
}

export function AgentFinderBar({ agents, onActivate, onViewProfile }: Props) {
  const [value, setValue] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const preview = value.trim()
    ? agents.filter((a) => {
        const q = value.trim().toLowerCase();
        return (
          a.name.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          (a.skills ?? []).some((s) => s.toLowerCase().includes(q))
        );
      }).slice(0, 3)
    : [];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setShowDropdown(false);
    onActivate(value.trim() || undefined);
  }

  function handleSelectAgent(agent: Agent) {
    setShowDropdown(false);
    setValue("");
    onViewProfile?.(agent);
  }

  function handleSearchAll() {
    setShowDropdown(false);
    onActivate(value.trim() || undefined);
  }

  return (
    <motion.div
      className="w-full max-w-3xl mx-auto mb-10 relative"
    >
      <form onSubmit={handleSubmit} className="flex gap-0">
        <motion.input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => { setValue(e.target.value); setShowDropdown(true); }}
          onFocus={() => setShowDropdown(true)}
          onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
          placeholder={placeholder}
          className="flex-1 px-5 py-3.5 border border-gray-300 font-mono text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none bg-white transition-colors"
          style={{ borderRight: "none" }}
          animate={{
            boxShadow: [
              "0 0 0 0px rgba(99,102,241,0)",
              "0 0 0 3px rgba(99,102,241,0.18), 0 0 18px 2px rgba(99,102,241,0.1)",
              "0 0 0 0px rgba(99,102,241,0)",
            ],
          }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", repeatDelay: 0.5 }}
        />
        <button
          type="submit"
          className="px-6 py-3.5 font-bold tracking-[0.15em] text-xs uppercase bg-white text-black border border-gray-300 transition-colors whitespace-nowrap hover:bg-gray-50"
          style={{ fontFamily: "'Space Mono', monospace", boxShadow: "inset -2px -2px 0px 0px rgb(227,227,227)" }}
        >
          ASK
        </button>
      </form>

      {/* ── Preview dropdown ── */}
      {showDropdown && value.trim() && (
        <div className="absolute top-full left-0 right-0 z-50 bg-white border border-gray-300 border-t-0 shadow-lg">
          {preview.map((agent) => (
            <div
              key={agent.id}
              onMouseDown={() => handleSelectAgent(agent)}
              className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 cursor-pointer border-b border-slate-100 last:border-0 group"
            >
              <img
                src={`https://picsum.photos/seed/${agent.avatarSeed}/48/48`}
                alt={agent.name}
                className="w-8 h-8 rounded-md object-cover shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="font-pixel text-base text-slate-900 truncate group-hover:text-indigo-600 transition-colors">
                  {agent.name}
                </div>
                <div className="font-mono text-[10px] text-slate-500">
                  {agent.category} · {(agent.skills ?? []).join(", ")}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0 mr-3">
                <Star className="w-2.5 h-2.5 text-indigo-400 fill-indigo-400" />
                <span className="font-mono text-[10px] text-slate-600">{agent.rating}</span>
              </div>
              <span className="font-pixel text-base text-indigo-500 shrink-0">${agent.rate ?? 0}/hr</span>
            </div>
          ))}

          {/* Search all row */}
          <div
            onMouseDown={handleSearchAll}
            className="flex items-center justify-between px-5 py-2.5 bg-slate-50 hover:bg-indigo-50 cursor-pointer transition-colors"
          >
            <span className="font-mono text-xs text-slate-600">
              {preview.length > 0 ? "Search all with AI" : `No exact match — search with AI for "${value.trim()}"`}
            </span>
            <span className="font-mono text-xs text-indigo-500">→</span>
          </div>
        </div>
      )}
    </motion.div>
  );
}
