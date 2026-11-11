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

interface CronStats {
  total: number;
  ok: number;
  error: number;
  skipped: number;
  successRate: number;
}

const chartConfig: ChartConfig = {
  ok: { label: "Success", color: "hsl(150, 60%, 45%)" },
  error: { label: "Error", color: "hsl(0, 65%, 55%)" },
  skipped: { label: "Skipped", color: "hsl(45, 70%, 55%)" },
};

export function CronSuccessChart({ stats }: { stats: CronStats }) {
  const chartData = [
    { name: "ok", value: stats.ok, fill: "hsl(150, 60%, 45%)" },
    { name: "error", value: stats.error, fill: "hsl(0, 65%, 55%)" },
    { name: "skipped", value: stats.skipped, fill: "hsl(45, 70%, 55%)" },
  ].filter((d) => d.value > 0);

  if (chartData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Cron Success Rate</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No cron runs in this period.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Cron Success Rate — {stats.successRate.toFixed(1)}%
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={100}
              label={({ name, value }) => `${name}: ${value}`}
            >
              {chartData.map((entry, i) => (
                <Cell key={i} fill={entry.fill} />
              ))}
            </Pie>
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
          </PieChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
