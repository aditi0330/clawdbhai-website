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

interface OpenAIModel {
  model: string;
  cost: number;
  total_tokens: number;
  requests: number;
}

const chartConfig: ChartConfig = {
  cost: { label: "Cost ($)", color: "hsl(220, 70%, 50%)" },
};

export function CostByModelChart({
  data,
  openaiModels,
}: {
  data: ModelData[];
  openaiModels?: OpenAIModel[];
}) {
  // Use real OpenAI cost data if available, otherwise fall back to session data
  const chartData = openaiModels && openaiModels.length > 0
    ? openaiModels
        .filter((d) => d.cost > 0)
        .sort((a, b) => b.cost - a.cost)
        .slice(0, 10)
        .map((d) => ({
          name: d.model.length > 20 ? d.model.slice(0, 18) + ".." : d.model,
          cost: Number(d.cost.toFixed(2)),
          sessions: d.requests,
        }))
    : data
        .filter((d) => d.totals.totalCost > 0)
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
        <CardTitle className="text-base">
          Cost by Model{openaiModels && openaiModels.length > 0 ? " (OpenAI)" : ""}
        </CardTitle>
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
