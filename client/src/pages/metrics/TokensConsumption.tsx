import { useState } from "react";
import { MetricsDashboardLayout } from "./MetricsDashboardLayout";
import { MetricCard } from "./components/MetricCard";
import { DailyTokensChart } from "./components/DailyTokensChart";
import { CostByModelChart } from "./components/CostByModelChart";
import { CostByModelAnthropicChart } from "./components/CostByModelAnthropicChart";
import { CostByProviderChart } from "./components/CostByProviderChart";
import { ProviderQuotaBars } from "./components/ProviderQuotaBars";
import { ClaudeMaxUsage } from "./components/ClaudeMaxUsage";
import { useTokenMetrics, useProviderStatus } from "./hooks/useMetricsData";
import { Skeleton } from "@/components/ui/skeleton";

function formatCost(n: number): string {
  return `$${n.toFixed(2)}`;
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-[120px] rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-[350px] rounded-lg" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Skeleton className="h-[350px] rounded-lg" />
        <Skeleton className="h-[350px] rounded-lg" />
      </div>
    </div>
  );
}

export default function TokensConsumption() {
  const [days, setDays] = useState(1);
  const { data, isLoading, error } = useTokenMetrics(days);
  const { data: providerData } = useProviderStatus();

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
              title="Total API Cost"
              value={formatCost(
                (data.sessions?.byProvider || []).reduce(
                  (sum: number, p: any) => sum + (p.totals?.totalCost || 0),
                  0
                )
              )}
              subtitle={
                (data.sessions?.byProvider || [])
                  .filter((p: any) => (p.totals?.totalCost || 0) > 0)
                  .map((p: any) => `${p.provider}: ${formatCost(p.totals.totalCost)}`)
                  .join(" | ") || "No cost data"
              }
            />
            <MetricCard
              title="Total Tokens"
              value={formatTokens((data.openai?.totalTokens || 0) + (data.claudeMax?.totalTokens || 0))}
              subtitle={`API: ${formatTokens(data.openai?.totalTokens || 0)} | Max: ${formatTokens(data.claudeMax?.totalTokens || 0)}`}
            />
            <MetricCard
              title="Sessions"
              value={String(data.sessions?.sessionCount || 0)}
              subtitle={`${data.sessions?.messages?.total || 0} messages`}
            />
            <MetricCard
              title="Cache Hit Rate"
              value={
                data.cost?.totals?.totalTokens > 0
                  ? `${((data.cost.totals.cacheRead / data.cost.totals.totalTokens) * 100).toFixed(1)}%`
                  : "0%"
              }
              subtitle={`${formatTokens(data.cost?.totals?.cacheRead || 0)} cached`}
            />
          </div>

          {/* Claude Max Subscription Usage */}
          <ClaudeMaxUsage data={data.claudeMax || null} />

          {/* Daily Token Usage Chart */}
          <DailyTokensChart data={data.sessions?.daily || data.cost?.daily || []} />

          {/* Cost Breakdown: By Model + By Provider */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CostByModelChart data={data.sessions?.byModel || []} openaiModels={data.openai?.byModel || []} />
            <CostByModelAnthropicChart data={data.sessions?.byModel || []} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CostByProviderChart data={data.sessions?.byProvider || []} />
          </div>

          {/* Provider Quotas */}
          <ProviderQuotaBars data={providerData as any} />
        </div>
      ) : null}
    </MetricsDashboardLayout>
  );
}
