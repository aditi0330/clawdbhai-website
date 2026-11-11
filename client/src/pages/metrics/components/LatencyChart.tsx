import { LineChart, Line, XAxis, YAxis, CartesianGrid } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface LatencyData {
  date: string;
  avgMs: number;
  p95Ms: number;
}

const chartConfig: ChartConfig = {
  avgMs: { label: "Avg (s)", color: "hsl(220, 70%, 50%)" },
  p95Ms: { label: "P95 (s)", color: "hsl(0, 65%, 55%)" },
};

export function LatencyChart({ data }: { data: LatencyData[] }) {
  const chartData = data.map((d) => ({
    date: d.date,
    avgMs: Number((d.avgMs / 1000).toFixed(1)),
    p95Ms: Number((d.p95Ms / 1000).toFixed(1)),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Response Latency</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              tickFormatter={(d) => d.slice(5)}
              tick={{ fontSize: 12 }}
            />
            <YAxis
              tickFormatter={(v) => `${v}s`}
              tick={{ fontSize: 12 }}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value) => `${value}s`}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Line
              type="monotone"
              dataKey="avgMs"
              stroke="var(--color-avgMs)"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="p95Ms"
              stroke="var(--color-p95Ms)"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={false}
            />
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
