import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

interface ClaudeMaxModel {
  model: string;
  provider: string;
  input: number;
  output: number;
  totalTokens: number;
  runs: number;
  estimatedCost: number;
}

interface ClaudeMaxData {
  subscription: string;
  totalInput: number;
  totalOutput: number;
  totalTokens: number;
  totalRuns: number;
  estimatedApiCost: number;
  byModel: ClaudeMaxModel[];
  note: string;
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

export function ClaudeMaxUsage({ data }: { data: ClaudeMaxData | null }) {
  if (!data || data.totalTokens === 0) {
    return null;
  }

  // Claude Max subscription cost per month (~$100 for Pro, ~$200 for Max)
  const subscriptionCost = 200;
  const savingsPercent =
    data.estimatedApiCost > 0
      ? (((data.estimatedApiCost - subscriptionCost) / data.estimatedApiCost) * 100)
      : 0;

  return (
    <Card className="border-purple-500/30 bg-purple-500/5">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">
            Claude Max Subscription
          </CardTitle>
          <Badge variant="outline" className="border-purple-500/50 text-purple-400">
            {data.subscription}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Summary row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-muted-foreground">Total Tokens</p>
            <p className="text-lg font-bold">{formatTokens(data.totalTokens)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Cron Runs</p>
            <p className="text-lg font-bold">{data.totalRuns}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">API Equivalent</p>
            <p className="text-lg font-bold text-green-500">
              ${data.estimatedApiCost.toFixed(2)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Savings vs API</p>
            <p className={`text-lg font-bold ${savingsPercent > 0 ? "text-green-500" : "text-muted-foreground"}`}>
              {savingsPercent > 0 ? `${savingsPercent.toFixed(0)}%` : "—"}
            </p>
          </div>
        </div>

        {/* Per-model breakdown */}
        <div className="space-y-3">
          <p className="text-sm font-medium">Usage by Model</p>
          {data.byModel
            .sort((a, b) => b.totalTokens - a.totalTokens)
            .map((m) => {
              const pct =
                data.totalTokens > 0
                  ? (m.totalTokens / data.totalTokens) * 100
                  : 0;
              return (
                <div key={m.model}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium">{m.model}</span>
                    <span className="text-muted-foreground">
                      {formatTokens(m.totalTokens)} ({m.runs} runs) — ~${m.estimatedCost}
                    </span>
                  </div>
                  <Progress
                    value={pct}
                    className="[&>div]:bg-purple-500"
                  />
                </div>
              );
            })}
        </div>

        {/* Note */}
        <p className="text-xs text-muted-foreground italic">
          {data.note}
        </p>
      </CardContent>
    </Card>
  );
}
