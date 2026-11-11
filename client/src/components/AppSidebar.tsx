import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Bot, LayoutGrid, Cpu, Layers, LogOut, Zap, ChevronUp } from "lucide-react";

type ActivePage = "dashboard" | "marketplace" | "builder" | "my-agents";

interface User {
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
}

interface Props {
  active: ActivePage;
  user: User;
  onLogout: () => void;
}

const NAV = [
  { id: "dashboard"   as ActivePage, href: "/dashboard",      icon: Bot,         label: "Dashboard"     },
  { id: "marketplace" as ActivePage, href: "/agent-marketplace", icon: LayoutGrid,  label: "Marketplace"   },
  { id: "builder"     as ActivePage, href: "/agent-builder",  icon: Cpu,         label: "Agent Builder" },
  { id: "my-agents"   as ActivePage, href: "/my-agents",      icon: Layers,      label: "My Agents"     },
];

// Tiny plan badge colours
const PLAN_STYLES: Record<string, string> = {
  plus: "bg-indigo-500/20 text-indigo-300 border-indigo-500/30",
  pro:  "bg-violet-500/20 text-violet-300 border-violet-500/30",
};

function Avatar({ name, avatarUrl }: { name: string | null; avatarUrl: string | null }) {
  if (avatarUrl) {
    return <img src={avatarUrl} alt={name ?? "You"} className="w-8 h-8 rounded-full object-cover" />;
  }
  return (
    <div className="w-8 h-8 rounded-full bg-indigo-500/30 border border-indigo-500/40 flex items-center justify-center">
      <span className="font-pixel text-[10px] text-indigo-300">{(name?.[0] ?? "U").toUpperCase()}</span>
    </div>
  );
}

export function AppSidebar({ active, user, onLogout }: Props) {
  const [planId, setPlanId]         = useState<string | null>(null);
  const [usage, setUsage]           = useState<{ used: number; limit: number; period: string } | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    fetch("/api/subscriptions/me")
      .then((r) => r.ok ? r.json() : null)
      .then((d) => {
        if (!d) return;
        setPlanId(d.planId);
        setUsage({
          used:   d.usage.messagesUsed,
          limit:  d.usage.messagesLimit,
          period: d.usage.periodType,
        });
      })
      .catch(() => {});
  }, []);

  const usagePct = usage ? Math.min(100, (usage.used / usage.limit) * 100) : 0;
  const barColor = usagePct >= 85 ? "bg-rose-500" : usagePct >= 60 ? "bg-amber-400" : "bg-emerald-400";

  return (
    <aside className="w-52 shrink-0 bg-[#0a0a0f] border-r border-white/[0.06] flex flex-col py-5 px-3 gap-0.5">

      {/* Logo */}
      <Link href="/dashboard">
        <div className="px-3 mb-5 cursor-pointer">
          <span className="font-pixel text-base text-indigo-400 tracking-wider">CLAWDBHAI</span>
        </div>
      </Link>

      {/* Nav items */}
      {NAV.map(({ id, href, icon: Icon, label }) => {
        const isActive = active === id;
        return (
          <Link href={href} key={id}>
            <div className={`flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer transition-all font-mono text-xs ${
              isActive
                ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/20"
                : "text-white/40 hover:text-white/70 hover:bg-white/[0.04]"
            }`}>
              <Icon className="w-4 h-4 shrink-0" />
              {label}
              {isActive && <span className="ml-auto w-1 h-1 rounded-full bg-indigo-400" />}
            </div>
          </Link>
        );
      })}

      <div className="flex-1" />

      {/* Usage meter */}
      {usage && (
        <div className="px-3 py-2 mb-1">
          <div className="flex items-center justify-between mb-1">
            <span className="font-mono text-[9px] text-white/30 tracking-wider uppercase">Usage</span>
            <span className="font-mono text-[9px] text-white/30">
              {usage.used}/{usage.limit}
            </span>
          </div>
          <div className="h-1 bg-white/[0.06] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${barColor}`}
              style={{ width: `${usagePct}%` }}
            />
          </div>
          <p className="font-mono text-[9px] text-white/20 mt-1">resets per {usage.period}</p>
        </div>
      )}

      {/* Profile section */}
      <div className="border-t border-white/[0.06] pt-3 mt-1">
        <button
          onClick={() => setProfileOpen((v) => !v)}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-white/[0.04] transition-colors"
        >
          <Avatar name={user.name} avatarUrl={user.avatarUrl} />
          <div className="flex-1 min-w-0 text-left">
            <p className="font-mono text-[10px] text-white/60 truncate">{user.name ?? user.email}</p>
            {planId && planId !== "free" && (
              <span className={`inline-flex font-mono text-[8px] px-1.5 py-0.5 rounded-full border tracking-widest ${PLAN_STYLES[planId] ?? ""}`}>
                {planId.toUpperCase()}
              </span>
            )}
          </div>
          <ChevronUp className={`w-3 h-3 text-white/25 transition-transform ${profileOpen ? "" : "rotate-180"}`} />
        </button>

        {profileOpen && (
          <div className="mt-1 px-3 py-2 flex flex-col gap-1.5">
            <p className="font-mono text-[9px] text-white/25 truncate">{user.email}</p>
            <button
              onClick={onLogout}
              className="flex items-center gap-2 font-mono text-[10px] text-white/35 hover:text-rose-400 transition-colors"
            >
              <LogOut className="w-3 h-3" />
              Sign out
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
