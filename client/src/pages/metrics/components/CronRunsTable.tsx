import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface CronRun {
  ts: number;
  jobId: string;
  jobName?: string;
  status: "ok" | "error" | "skipped";
  durationMs: number;
  model?: string;
  provider?: string;
  deliveryStatus: string;
  error?: string;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "America/Los_Angeles",
  });
}

function statusVariant(status: string): "default" | "destructive" | "secondary" | "outline" {
  if (status === "ok") return "default";
  if (status === "error") return "destructive";
  return "secondary";
}

function deliveryBadge(status: string): "default" | "destructive" | "secondary" | "outline" {
  if (status === "delivered") return "outline";
  if (status === "not-delivered") return "destructive";
  return "secondary";
}

export function CronRunsTable({ runs }: { runs: CronRun[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Recent Cron Runs</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time (PST)</TableHead>
                <TableHead>Job</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Model</TableHead>
                <TableHead>Delivery</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {runs.map((run, i) => (
                <TableRow key={`${run.jobId}-${run.ts}-${i}`}>
                  <TableCell className="text-xs whitespace-nowrap">
                    {formatTime(run.ts)}
                  </TableCell>
                  <TableCell className="text-sm font-medium">
                    {run.jobName || run.jobId}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(run.status)}>
                      {run.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs">
                    {run.durationMs > 0
                      ? `${(run.durationMs / 1000).toFixed(1)}s`
                      : "-"}
                  </TableCell>
                  <TableCell className="text-xs">
                    {run.model
                      ? `${run.model}${run.provider ? ` (${run.provider})` : ""}`
                      : "-"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={deliveryBadge(run.deliveryStatus)}>
                      {run.deliveryStatus || "-"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
              {runs.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    No cron runs found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
