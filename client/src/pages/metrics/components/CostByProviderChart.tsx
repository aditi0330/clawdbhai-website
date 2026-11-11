import { PieChart, Pie, Cell } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ProviderData {
  provider: string;
  count: number;
  totals: { totalCost: number };
}

const COLORS = [
  "hsl(220, 70%, 50%)",
  "hsl(150, 60%, 45%)",
  "hsl(35, 80%, 55%)",
  "hsl(0, 65%, 55%)",
  "hsl(280, 60%, 55%)",
];

export function CostByProviderChart({ data }: { data: ProviderData[] }) {
  const chartData = data
    .filter((d) => d.totals.totalCost > 0)
    .map((d, i) => ({
      name: d.provider,
      cost: Number(d.totals.totalCost.toFixed(2)),
      fill: COLORS[i % COLORS.length],
    }));

  const chartConfig: ChartConfig = Object.fromEntries(
    chartData.map((d) => [d.name, { label: d.name, color: d.fill }]),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Cost by Provider</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="cost"
              nameKey="name"
              cx="50%"
              cy="50%"
              outerRadius={100}
              label={({ name, cost }) => `${name}: $${cost}`}
            >
              {chartData.map((entry, i) => (
                <Cell key={i} fill={entry.fill} />
              ))}
            </Pie>
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value) => `$${Number(value).toFixed(2)}`}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
          </PieChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
