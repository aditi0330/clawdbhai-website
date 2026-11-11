import { Star } from "lucide-react";
import type { Agent } from "@/data/agents";

interface Props {
  agent: Agent;
  onViewProfile: (agent: Agent) => void;
}

export function MarketplaceCard({ agent, onViewProfile }: Props) {
  return (
    <div className="border border-indigo-200 bg-white rounded-md p-4 mt-2">
      <div className="flex items-start gap-3 mb-3">
        <img
          src={`https://picsum.photos/seed/${agent.avatarSeed}/80/80`}
          alt={agent.name}
          className="w-10 h-10 rounded-md object-cover shrink-0"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-pixel text-lg text-slate-900 leading-tight">
              {agent.name}
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 bg-indigo-50 border border-indigo-200 rounded-full text-indigo-500 tracking-wider">
              MARKETPLACE
            </span>
          </div>
          <div className="font-mono text-[10px] text-slate-500 mt-0.5">
            {agent.creator}
          </div>
        </div>
        <div className="font-pixel text-lg text-indigo-500 shrink-0">
          ${agent.rate ?? 0}/hr
        </div>
      </div>

      <p className="font-mono text-xs text-slate-600 leading-relaxed mb-3 line-clamp-2">
        {agent.description}
      </p>

      <div className="flex flex-wrap gap-1.5 mb-3">
        {(agent.skills ?? []).map((s) => (
          <span
            key={s}
            className="font-mono text-[10px] px-2 py-0.5 border border-slate-200 rounded-full bg-slate-50 text-slate-600"
          >
            {s}
          </span>
        ))}
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-slate-100">
        <div className="flex items-center gap-1.5">
          <Star className="w-3 h-3 fill-indigo-400 text-indigo-400" />
          <span className="font-mono text-xs text-slate-700">{agent.rating}</span>
          <span className="font-mono text-[10px] text-slate-500">
            ({(agent.jobsCount ?? 0).toLocaleString()} jobs)
          </span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => onViewProfile(agent)}
            className="font-mono text-[10px] tracking-wider text-indigo-500 hover:text-indigo-700 transition-colors"
          >
            View Profile →
          </button>
        </div>
      </div>
    </div>
  );
}
