import { Link } from "wouter";

interface UsageMeterProps {
  messagesUsed: number;
  messagesLimit: number;
  messagesRemaining: number;
  periodType: string;
  periodStart: string;
}

export function UsageMeter({ messagesUsed, messagesLimit, messagesRemaining, periodType, periodStart }: UsageMeterProps) {
  const pct = messagesLimit > 0 ? (messagesUsed / messagesLimit) * 100 : 0;
  const exhausted = messagesRemaining === 0;

  // Color thresholds
  const barColor =
    pct >= 85 ? "bg-rose-500"
    : pct >= 60 ? "bg-amber-500"
    : "bg-emerald-500";

  // Period reset label
  const resetLabel = periodType === "day" ? "Resets daily at midnight UTC" : "Resets monthly";

  return (
    <div className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06] flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/30">Messages</span>
        <span className={`font-mono text-[10px] ${exhausted ? "text-rose-400" : "text-white/40"}`}>
          {messagesUsed} / {messagesLimit}
        </span>
      </div>

      {/* Progress bar */}
      <div className="w-full h-1 rounded-full bg-white/[0.06] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>

      {exhausted ? (
        <Link href="#">
          <span className="font-mono text-[10px] text-rose-400 hover:text-rose-300 transition-colors cursor-pointer">
            Limit reached — upgrade
          </span>
        </Link>
      ) : (
        <span className="font-mono text-[9px] text-white/20">{resetLabel}</span>
      )}
    </div>
  );
}
