import { useState } from "react";
import { MetricsDashboardLayout } from "./MetricsDashboardLayout";
import { MetricCard } from "./components/MetricCard";
import { CronSuccessChart } from "./components/CronSuccessChart";
import { AgentSessionsChart } from "./components/AgentSessionsChart";
import { DailySessionsChart } from "./components/DailySessionsChart";
import { LatencyChart } from "./components/LatencyChart";
import { CronRunsTable } from "./components/CronRunsTable";
import { usePerfMetrics } from "./hooks/useMetricsData";
import { Skeleton } from "@/components/ui/skeleton";

function formatDuration(ms: number): string {
  if (ms >= 60_000) return `${(ms / 60_000).toFixed(1)}m`;
  return `${(ms / 1_000).toFixed(1)}s`;
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-[120px] rounded-lg" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Skeleton className="h-[350px] rounded-lg" />
        <Skeleton className="h-[350px] rounded-lg" />
      </div>
      <Skeleton className="h-[350px] rounded-lg" />
    </div>
  );
}

export default function ClawdbhaiPerf() {
  const [days, setDays] = useState(1);
  const { data, isLoading, error } = usePerfMetrics(days);

  return (
    <MetricsDashboardLayout days={days} onDaysChange={setDays}>
      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg p-4 mb-4">
          Failed to load metrics: {(error as Error).message}
        </div>
      )}

      {isLoading ? (
        <LoadingSkeleton />
      ) : data ? (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Cron Success Rate"
              value={`${(data.crons?.stats?.successRate || 0).toFixed(1)}%`}
              subtitle={`${data.crons?.stats?.ok || 0}/${data.crons?.stats?.total || 0} runs OK`}
            />
            <MetricCard
              title="Avg Response Time"
              value={formatDuration(data.sessions?.latency?.avgMs || 0)}
              subtitle={`P95: ${formatDuration(data.sessions?.latency?.p95Ms || 0)}`}
            />
            <MetricCard
              title="Total Messages"
              value={String(data.sessions?.messages?.total || 0)}
              subtitle={`${data.sessions?.messages?.toolCalls || 0} tool calls`}
            />
            <MetricCard
              title="Total Cron Runs"
              value={String(data.crons?.stats?.total || 0)}
              subtitle={`${data.crons?.stats?.error || 0} errors, ${data.crons?.stats?.delivered || 0} delivered`}
            />
          </div>

          {/* Cron Success + Agent Usage */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CronSuccessChart stats={data.crons?.stats || { total: 0, ok: 0, error: 0, skipped: 0, successRate: 0 }} />
            <AgentSessionsChart data={data.sessions?.byAgent || []} />
          </div>

          {/* Daily Activity + Latency */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <DailySessionsChart data={data.sessions?.daily || []} />
            <LatencyChart data={data.sessions?.dailyLatency || []} />
          </div>

          {/* Cron Runs Table */}
          <CronRunsTable runs={data.crons?.recentRuns || []} />
        </div>
      ) : null}
    </MetricsDashboardLayout>
  );
}
