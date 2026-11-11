import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { LogOut, Settings, Bell, Clock, CheckCheck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export type TopNavPage = "dashboard" | "marketplace" | "builder" | "my-agents" | "workspace" | "settings";

const FULL_NAV: { id: TopNavPage; href: string; label: string }[] = [
  { id: "dashboard",   href: "/dashboard",         label: "DASHBOARD"     },
  { id: "marketplace", href: "/agent-marketplace", label: "MARKETPLACE"   },
  { id: "builder",     href: "/agent-builder",     label: "AGENT BUILDER" },
  { id: "my-agents",   href: "/my-agents",         label: "MY AGENTS"     },
  { id: "workspace",   href: "/my-workspace",      label: "WORKSPACE"     },
  { id: "settings",    href: "/settings",          label: "SETTINGS"      },
];

const RESTRICTED_NAV: { id: TopNavPage; href: string; label: string }[] = [
  { id: "marketplace", href: "/agent-marketplace", label: "MARKETPLACE"   },
  { id: "workspace",   href: "/my-workspace",      label: "WORKSPACE"     },
];

interface NotificationItem {
  id: string;
  type: string;
  jobName: string | null;
  status: string | null;
  summary: string | null;
  error: string | null;
  durationMs: number | null;
  read: boolean;
  createdAt: string;
}

interface Props {
  active: TopNavPage;
}

export function TopNav({ active }: Props) {
  const { user, logout, isDemoUser } = useAuth();
  const [, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [notifsLoading, setNotifsLoading] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);
  const NAV = isDemoUser ? FULL_NAV : RESTRICTED_NAV;

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Poll unread count every 30s when logged in
  useEffect(() => {
    if (!user) return;
    const poll = () =>
      fetch("/api/notifications/unread-count", { credentials: "include" })
        .then((r) => r.json())
        .then((d) => setUnreadCount(d.count ?? 0))
        .catch(() => {});
    poll();
    const interval = setInterval(poll, 30_000);
    return () => clearInterval(interval);
  }, [user]);

  const openBell = () => {
    setBellOpen((v) => !v);
    setOpen(false);
    if (!bellOpen) {
      setNotifsLoading(true);
      fetch("/api/notifications?limit=15", { credentials: "include" })
        .then((r) => r.json())
        .then((data) => { if (Array.isArray(data)) setNotifs(data); })
        .catch(() => {})
        .finally(() => setNotifsLoading(false));
    }
  };

  const markAllRead = () => {
    fetch("/api/notifications/read-all", { method: "POST", credentials: "include" })
      .then(() => {
        setUnreadCount(0);
        setNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
      })
      .catch(() => {});
  };

  const handleNotifClick = (n: NotificationItem) => {
    // Mark this one as read
    if (!n.read) {
      fetch(`/api/notifications/${n.id}/read`, { method: "POST", credentials: "include" })
        .then(() => {
          setUnreadCount((c) => Math.max(0, c - 1));
          setNotifs((prev) => prev.map((x) => x.id === n.id ? { ...x, read: true } : x));
        })
        .catch(() => {});
    }
    setBellOpen(false);
    navigate("/my-workspace");
  };

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    navigate("/login");
  };

  const fmtDuration = (ms: number | null) => {
    if (!ms) return "";
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  const fmtTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    } catch { return ""; }
  };

  return (
    <header className="w-full sticky top-0 bg-white/80 backdrop-blur-md border-b border-slate-100 z-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">

        <Link href="/dashboard">
          <span className="font-pixel text-xl tracking-wider text-indigo-500 cursor-pointer hover:text-indigo-600 transition-colors">
            CLAWDBHAI
          </span>
        </Link>

        <div className="flex items-center gap-0 relative">
          {NAV.map(({ id, href, label }) => {
            const isActive = active === id;
            return (
              <Link key={id} href={href}>
                <span className={`relative font-mono text-[11px] tracking-[0.15em] uppercase px-4 py-4 transition-colors flex items-center cursor-pointer ${
                  isActive ? "text-slate-900" : "text-slate-500 hover:text-slate-700"
                }`}>
                  {label}
                  {isActive && (
                    <motion.div
                      layoutId="topnav-indicator"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500"
                      transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    />
                  )}
                </span>
              </Link>
            );
          })}

          {/* Notification bell */}
          {user && (
            <div ref={bellRef} className="relative ml-2">
              <button
                onClick={openBell}
                className="relative flex items-center justify-center w-8 h-8 rounded-full hover:bg-slate-100 transition-colors focus:outline-none"
              >
                <Bell className="w-4 h-4 text-slate-500" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-rose-500 text-white font-mono text-[9px] leading-none">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 top-10 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
                  {/* Header */}
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100">
                    <span className="font-mono text-xs text-slate-700 font-medium">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="flex items-center gap-1 font-mono text-[10px] text-indigo-500 hover:text-indigo-700 transition-colors"
                      >
                        <CheckCheck className="w-3 h-3" />
                        Mark all read
                      </button>
                    )}
                  </div>

                  {/* List */}
                  <div className="max-h-80 overflow-y-auto">
                    {notifsLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="w-4 h-4 border-2 border-slate-200 border-t-indigo-400 rounded-full animate-spin" />
                      </div>
                    ) : notifs.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-8 gap-2">
                        <Bell className="w-5 h-5 text-slate-200" />
                        <p className="font-mono text-[10px] text-slate-400">No notifications yet</p>
                        <p className="font-mono text-[10px] text-slate-300">Cron results will appear here</p>
                      </div>
                    ) : (
                      notifs.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => handleNotifClick(n)}
                          className={`w-full text-left px-4 py-3 border-b border-slate-50 hover:bg-slate-50 transition-colors ${
                            n.read ? "opacity-60" : ""
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <div className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                              n.status === "error"
                                ? "bg-rose-50 border border-rose-200"
                                : "bg-amber-50 border border-amber-200"
                            }`}>
                              <Clock className={`w-2.5 h-2.5 ${n.status === "error" ? "text-rose-500" : "text-amber-500"}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[11px] text-slate-800 truncate font-medium">
                                  {n.jobName ?? "Cron Job"}
                                </span>
                                {!n.read && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                                )}
                              </div>
                              <p className="font-mono text-[10px] text-slate-500 truncate mt-0.5">
                                {n.status === "error"
                                  ? n.error ?? "Failed"
                                  : n.summary ?? "Completed successfully"
                                }
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded ${
                                  n.status === "error"
                                    ? "bg-rose-50 text-rose-600"
                                    : "bg-emerald-50 text-emerald-600"
                                }`}>
                                  {n.status === "error" ? "FAILED" : "OK"}
                                </span>
                                {n.durationMs && (
                                  <span className="font-mono text-[9px] text-slate-400">
                                    {fmtDuration(n.durationMs)}
                                  </span>
                                )}
                                <span className="font-mono text-[9px] text-slate-300">
                                  {fmtTime(n.createdAt)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>

                  {/* Footer */}
                  {notifs.length > 0 && (
                    <div className="border-t border-slate-100 px-4 py-2">
                      <Link href="/my-workspace" onClick={() => setBellOpen(false)}>
                        <span className="font-mono text-[10px] text-indigo-500 hover:text-indigo-700 cursor-pointer transition-colors">
                          View all in workspace chat
                        </span>
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {user ? (
            <div ref={menuRef} className="relative ml-1">
              <button onClick={() => { setOpen((v) => !v); setBellOpen(false); }} className="flex items-center gap-1.5 focus:outline-none">
                <img
                  src={user.avatarUrl ?? `https://api.dicebear.com/9.x/bottts/png?seed=${user.id}&size=40`}
                  alt={user.name ?? "Profile"}
                  className="w-7 h-7 rounded-full border border-slate-200 object-cover hover:ring-2 hover:ring-indigo-300 transition-all"
                />
              </button>
              {open && (
                <div className="absolute right-0 top-10 w-48 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100">
                    <p className="font-mono text-xs text-slate-800 truncate">{user.name ?? "User"}</p>
                    <p className="font-mono text-[10px] text-slate-400 truncate">{user.email}</p>
                  </div>
                  <Link href="/settings" onClick={() => setOpen(false)}>
                    <div className="flex items-center gap-2 px-4 py-2.5 hover:bg-slate-50 cursor-pointer transition-colors">
                      <Settings className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-mono text-xs text-slate-600">Settings</span>
                    </div>
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-rose-50 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5 text-rose-400" />
                    <span className="font-mono text-xs text-rose-600">Log out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link href="/landing">
              <span className="ml-3 font-mono text-[10px] text-slate-600 hover:text-indigo-500 transition-colors tracking-wider cursor-pointer">
                Sign in
              </span>
            </Link>
          )}
        </div>

      </div>
    </header>
  );
}
