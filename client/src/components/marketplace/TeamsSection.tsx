import { useState, useEffect } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { Users, ArrowRight, Loader2 } from "lucide-react";

interface TeamMember {
  id: string; slug: string; name: string; avatarSeed: string | null;
}

interface LiveTeam {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string | null;
  pricingModel: string;
  rate: number;
  avatarSeed: string | null;
  members: TeamMember[];
}

function TeamCard({ team, delay }: { team: LiveTeam; delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="shrink-0 w-64 border border-slate-200 rounded-xl bg-white p-4 hover:border-indigo-200 hover:shadow-sm transition-all cursor-pointer group"
    >
      <Link href={`/teams/${team.slug}`}>
        <div>
          {/* Member avatars row */}
          <div className="flex items-center gap-1 mb-3">
            {team.members.slice(0, 4).map((m, i) => (
              <img
                key={m.id}
                src={`https://picsum.photos/seed/${m.avatarSeed ?? m.slug}/28/28`}
                alt={m.name}
                className="w-7 h-7 rounded-lg object-cover border-2 border-white -ml-1 first:ml-0"
                style={{ zIndex: 4 - i }}
              />
            ))}
            {team.members.length > 4 && (
              <span className="w-7 h-7 rounded-lg bg-slate-100 border-2 border-white -ml-1 flex items-center justify-center font-mono text-[9px] text-slate-500">
                +{team.members.length - 4}
              </span>
            )}
            <span className="ml-auto font-mono text-[9px] text-slate-400 flex items-center gap-1">
              <Users className="w-2.5 h-2.5" />
              {team.members.length}
            </span>
          </div>

          <h3 className="font-pixel text-sm text-slate-900 tracking-wide leading-snug group-hover:text-indigo-600 transition-colors line-clamp-1">
            {team.name}
          </h3>
          <p className="font-mono text-[11px] text-slate-500 mt-1 leading-relaxed line-clamp-2">
            {team.tagline}
          </p>

          {/* Footer */}
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
            <span className="font-mono text-[10px] text-slate-400">
              {team.members.map((m) => m.name).slice(0, 2).join(" · ")}
              {team.members.length > 2 && ` +${team.members.length - 2}`}
            </span>
            {team.pricingModel === "free" ? (
              <span className="font-mono text-[9px] text-emerald-600 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full">FREE</span>
            ) : (
              <span className="font-mono text-[9px] text-indigo-500 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded-full">
                ${(team.rate / 100).toFixed(2)}/run
              </span>
            )}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

export function TeamsSection() {
  const [teams, setTeams]   = useState<LiveTeam[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/teams")
      .then((r) => r.json())
      .then((data) => { setTeams(Array.isArray(data) ? data : []); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="w-4 h-4 text-slate-300 animate-spin" />
      </div>
    );
  }

  if (teams.length === 0) return null;

  return (
    <section>
      {/* Section header */}
      <div className="flex items-center gap-4 mb-6">
        <span className="font-mono text-xs text-slate-500 tracking-[0.2em] shrink-0 flex items-center gap-2">
          <Users className="w-3 h-3" />
          [02.5] // AGENT_TEAMS
        </span>
        <div className="flex-1 h-px bg-slate-100" />
        <Link href="/agent-marketplace">
          <span className="font-mono text-[10px] text-indigo-500 hover:text-indigo-600 transition-colors flex items-center gap-1 cursor-pointer">
            Browse all
            <ArrowRight className="w-3 h-3" />
          </span>
        </Link>
      </div>

      {/* Horizontal scroll */}
      <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide -mx-1 px-1">
        {teams.map((team, i) => (
          <TeamCard key={team.id} team={team} delay={i * 0.06} />
        ))}
      </div>
    </section>
  );
}
