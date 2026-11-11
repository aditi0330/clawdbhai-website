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

interface DailyData {
  date: string;
  messages: number;
  toolCalls: number;
  errors: number;
}

const chartConfig: ChartConfig = {
  messages: { label: "Messages", color: "hsl(220, 70%, 50%)" },
  toolCalls: { label: "Tool Calls", color: "hsl(150, 60%, 45%)" },
  errors: { label: "Errors", color: "hsl(0, 65%, 55%)" },
};

export function DailySessionsChart({ data }: { data: DailyData[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Daily Activity</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              tickFormatter={(d) => d.slice(5)}
              tick={{ fontSize: 12 }}
            />
            <YAxis tick={{ fontSize: 12 }} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Line
              type="monotone"
              dataKey="messages"
              stroke="var(--color-messages)"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="toolCalls"
              stroke="var(--color-toolCalls)"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="errors"
              stroke="var(--color-errors)"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
