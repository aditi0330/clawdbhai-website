import { Link, useLocation } from "wouter";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ThemeToggle } from "@/components/ThemeToggle";

interface MetricsDashboardLayoutProps {
  children: React.ReactNode;
  days: number;
  onDaysChange: (days: number) => void;
}

const NAV_ITEMS = [
  {
    label: "Token Consumption",
    href: "/p/metric-dashboard/tokens-consumption",
  },
  {
    label: "Bot Performance",
    href: "/p/metric-dashboard/clawdbhai-perf",
  },
];

export function MetricsDashboardLayout({
  children,
  days,
  onDaysChange,
}: MetricsDashboardLayoutProps) {
  const [location] = useLocation();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <Link href="/">
                <span className="text-xs text-muted-foreground hover:text-foreground cursor-pointer">
                  clawdbhai.com
                </span>
              </Link>
              <h1 className="text-xl font-bold text-foreground mt-1">
                Metric Dashboard
              </h1>
            </div>
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <Select
                value={String(days)}
                onValueChange={(v) => onDaysChange(Number(v))}
              >
                <SelectTrigger className="w-[120px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Last 24 hours</SelectItem>
                  <SelectItem value="7">Last 7 days</SelectItem>
                  <SelectItem value="14">Last 14 days</SelectItem>
                  <SelectItem value="30">Last 30 days</SelectItem>
                  <SelectItem value="90">Last 90 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Tab Navigation */}
          <nav className="flex gap-1 mt-4">
            {NAV_ITEMS.map((item) => {
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href}>
                  <span
                    className={`px-4 py-2 text-sm font-medium rounded-md cursor-pointer transition-colors ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-8 py-4 text-center text-xs text-muted-foreground">
        Clawdbhai Metric Dashboard — Updated in real-time
      </footer>
    </div>
  );
}
