import { BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ModelData {
  provider: string;
  model: string;
  count: number;
  totals: { totalCost: number; totalTokens: number };
}

const chartConfig: ChartConfig = {
  cost: { label: "Cost ($)", color: "hsl(32, 95%, 55%)" },
};

export function CostByModelAnthropicChart({ data }: { data: ModelData[] }) {
  const chartData = data
    .filter((d) => d.provider === "anthropic" && d.totals.totalCost > 0)
    .sort((a, b) => b.totals.totalCost - a.totals.totalCost)
    .slice(0, 10)
    .map((d) => ({
      name: d.model.length > 20 ? d.model.slice(0, 18) + ".." : d.model,
      cost: Number(d.totals.totalCost.toFixed(2)),
      sessions: d.count,
    }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Cost by Model (Anthropic)</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <BarChart data={chartData} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" tickFormatter={(v) => `$${v}`} tick={{ fontSize: 12 }} />
            <YAxis
              type="category"
              dataKey="name"
              width={140}
              tick={{ fontSize: 11 }}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value) => `$${Number(value).toFixed(2)}`}
                />
              }
            />
            <Bar dataKey="cost" fill="var(--color-cost)" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
