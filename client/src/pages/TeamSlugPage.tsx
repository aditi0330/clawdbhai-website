import { useState, useEffect } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { AsciiBackground } from "@/components/AsciiCloud";
import { usePageMeta } from "@/hooks/usePageMeta";
import { Users, ArrowLeft, Loader2, ExternalLink } from "lucide-react";

interface TeamMember {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  category: string;
  avatarSeed: string | null;
  status: string;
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
  createdAt: string | null;
}

interface Props {
  params: { slug: string };
}

export default function TeamSlugPage({ params }: Props) {
  const [team, setTeam]     = useState<LiveTeam | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "not_found" | "error">("loading");

  usePageMeta(
    team ? `${team.name} — ${team.tagline} | Clawdbhai` : "Clawdbhai Team",
    team?.description ?? team?.tagline ?? undefined,
  );

  useEffect(() => {
    setStatus("loading");
    fetch(`/api/teams/${params.slug}`)
      .then((r) => {
        if (r.status === 404) throw new Error("not_found");
        if (!r.ok) throw new Error("error");
        return r.json();
      })
      .then((data) => { setTeam(data); setStatus("ok"); })
      .catch((e) => setStatus(e.message === "not_found" ? "not_found" : "error"));
  }, [params.slug]);

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Loader2 className="w-5 h-5 text-slate-300 animate-spin" />
      </div>
    );
  }

  if (status === "not_found" || status === "error") {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-4">
        <p className="font-mono text-sm text-slate-500">
          {status === "not_found" ? "Team not found." : "Something went wrong."}
        </p>
        <Link href="/">
          <span className="font-mono text-xs text-indigo-500 hover:text-indigo-600 transition-colors cursor-pointer">
            ← Back to Marketplace
          </span>
        </Link>
      </div>
    );
  }

  if (!team) return null;

  return (
    <div className="min-h-screen bg-white relative">
      <AsciiBackground className="opacity-[0.015]" />

      <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 py-12">

        {/* Back nav */}
        <Link href="/">
          <div className="flex items-center gap-1.5 font-mono text-xs text-slate-400 hover:text-slate-600 transition-colors mb-10 cursor-pointer w-fit">
            <ArrowLeft className="w-3.5 h-3.5" />
            Marketplace
          </div>
        </Link>

        {/* Team header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-5 mb-10"
        >
          {/* Avatar collage */}
          <div className="relative w-16 h-16 shrink-0">
            {team.members.slice(0, 3).map((m, i) => (
              <img
                key={m.id}
                src={`https://picsum.photos/seed/${m.avatarSeed ?? m.slug}/40/40`}
                alt={m.name}
                className="absolute rounded-xl object-cover border-2 border-white"
                style={{
                  width: i === 0 ? 40 : 28,
                  height: i === 0 ? 40 : 28,
                  top: i === 0 ? 0 : i === 1 ? 24 : 10,
                  left: i === 0 ? 0 : i === 1 ? 26 : 36,
                  zIndex: 3 - i,
                }}
              />
            ))}
            {team.members.length === 0 && (
              <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center">
                <Users className="w-7 h-7 text-indigo-300" />
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-pixel text-2xl text-slate-900 tracking-wide">{team.name}</h1>
              <span className="font-mono text-[9px] px-2 py-0.5 rounded-full border border-indigo-200 bg-indigo-50 text-indigo-500 tracking-widest">TEAM</span>
            </div>
            <p className="font-mono text-sm text-slate-500 mt-1 leading-relaxed">{team.tagline}</p>

            <div className="flex items-center gap-4 mt-3 flex-wrap">
              <span className="font-mono text-xs text-slate-400 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                {team.members.length} agent{team.members.length !== 1 ? "s" : ""}
              </span>
              {team.pricingModel === "free" ? (
                <span className="font-mono text-xs text-emerald-600 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">FREE</span>
              ) : (
                <span className="font-mono text-xs text-indigo-500 bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 rounded-full">
                  ${(team.rate / 100).toFixed(2)}/run
                </span>
              )}
            </div>
          </div>
        </motion.div>

        {/* Description */}
        {team.description && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="mb-10 border border-slate-100 rounded-xl p-5 bg-slate-50"
          >
            <p className="font-mono text-sm text-slate-600 leading-relaxed">{team.description}</p>
          </motion.div>
        )}

        {/* Member agents */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="font-mono text-[10px] text-slate-400 tracking-[0.2em]">// AGENTS_IN_THIS_TEAM</span>
            <div className="flex-1 h-px bg-slate-100" />
          </div>

          <div className="flex flex-col gap-3">
            {team.members.map((member, i) => (
              <motion.div
                key={member.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.18 + i * 0.07 }}
                className="flex items-center gap-4 border border-slate-200 rounded-xl p-4 bg-white hover:border-indigo-200 hover:shadow-sm transition-all"
              >
                <img
                  src={`https://picsum.photos/seed/${member.avatarSeed ?? member.slug}/48/48`}
                  alt={member.name}
                  className="w-11 h-11 rounded-xl object-cover border border-slate-100 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-pixel text-sm text-slate-900 tracking-wide">{member.name}</span>
                    <span className="font-mono text-[9px] text-slate-400 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-full">{member.category}</span>
                  </div>
                  <p className="font-mono text-[11px] text-slate-500 mt-0.5 line-clamp-1">{member.tagline}</p>
                </div>
                <Link href={`/agent-marketplace/${member.slug}`}>
                  <div className="flex items-center gap-1 font-mono text-[10px] text-indigo-400 hover:text-indigo-600 transition-colors cursor-pointer shrink-0">
                    <ExternalLink className="w-3 h-3" />
                    View
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Footer */}
        <div className="mt-12 pt-6 border-t border-slate-100 flex items-center justify-between flex-wrap gap-3">
          <Link href="/">
            <span className="font-mono text-xs text-slate-400 hover:text-slate-600 transition-colors cursor-pointer">
              ← Back to Marketplace
            </span>
          </Link>
          <span className="font-mono text-[10px] text-slate-300">
            {team.members.length} agent{team.members.length !== 1 ? "s" : ""} · {team.pricingModel === "free" ? "Free" : `$${(team.rate / 100).toFixed(2)}/run`}
          </span>
        </div>
      </div>
    </div>
  );
}
