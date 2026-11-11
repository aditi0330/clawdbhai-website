import { BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface AgentData {
  agentId: string;
  totals: { totalCost: number; totalTokens: number };
}

const chartConfig: ChartConfig = {
  tokens: { label: "Tokens", color: "hsl(280, 60%, 55%)" },
};

function formatK(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

export function AgentSessionsChart({ data }: { data: AgentData[] }) {
  const chartData = data
    .filter((d) => d.totals.totalTokens > 0)
    .sort((a, b) => b.totals.totalTokens - a.totals.totalTokens)
    .map((d) => ({
      name: d.agentId,
      tokens: d.totals.totalTokens,
      cost: Number(d.totals.totalCost.toFixed(2)),
    }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Token Usage by Agent</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <BarChart data={chartData} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" tickFormatter={formatK} tick={{ fontSize: 12 }} />
            <YAxis
              type="category"
              dataKey="name"
              width={100}
              tick={{ fontSize: 12 }}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, name) =>
                    name === "cost"
                      ? `$${Number(value).toFixed(2)}`
                      : formatK(Number(value))
                  }
                />
              }
            />
            <Bar dataKey="tokens" fill="var(--color-tokens)" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
