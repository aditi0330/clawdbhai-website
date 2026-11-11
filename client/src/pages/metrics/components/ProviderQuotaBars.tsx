import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ProviderStatus {
  updatedAt: number;
  providers: {
    provider: string;
    displayName: string;
    plan: string;
    windows: { label: string; usedPercent: number; resetAt: number }[];
  }[];
}

export function ProviderQuotaBars({ data }: { data: ProviderStatus | null }) {
  if (!data || !data.providers || data.providers.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Provider Quotas</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No provider quota data available. Providers may not expose usage
            limits via the API.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Provider Quotas</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {data.providers.map((p) => (
          <div key={p.provider}>
            <div className="flex justify-between text-sm mb-1">
              <span className="font-medium">
                {p.displayName}{" "}
                <span className="text-muted-foreground">({p.plan})</span>
              </span>
            </div>
            {p.windows.map((w, i) => (
              <div key={i} className="mb-2">
                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                  <span>{w.label}</span>
                  <span>{w.usedPercent.toFixed(1)}%</span>
                </div>
                <Progress
                  value={w.usedPercent}
                  className={
                    w.usedPercent > 80
                      ? "[&>div]:bg-red-500"
                      : w.usedPercent > 60
                        ? "[&>div]:bg-yellow-500"
                        : ""
                  }
                />
              </div>
            ))}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
