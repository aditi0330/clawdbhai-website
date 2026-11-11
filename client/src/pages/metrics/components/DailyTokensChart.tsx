import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface DailyData {
  date: string;
  tokens: number;
  cost: number;
  messages: number;
}

const chartConfig: ChartConfig = {
  tokens: { label: "Tokens", color: "hsl(220, 70%, 50%)" },
  cost: { label: "Cost ($)", color: "hsl(150, 60%, 45%)" },
};

function formatK(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

export function DailyTokensChart({ data }: { data: DailyData[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Daily Token Usage</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <AreaChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              tickFormatter={(d) => d.slice(5)}
              tick={{ fontSize: 12 }}
            />
            <YAxis tickFormatter={formatK} tick={{ fontSize: 12 }} />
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
            <Area
              type="monotone"
              dataKey="tokens"
              fill="var(--color-tokens)"
              stroke="var(--color-tokens)"
              fillOpacity={0.3}
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
