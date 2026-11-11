import { lazy, Suspense, type ReactNode } from "react";
import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider, useAuth } from "@/hooks/useAuth";

// ── Critical path — loaded eagerly ───────────────────────────────────────────
import Home from "@/pages/Home";
import AgentMarketplace from "@/pages/AgentMarketplace";
import NotFound from "@/pages/not-found";

// ── Lazy loaded — split into separate chunks ──────────────────────────────────
const OpenClawAgents   = lazy(() => import("@/pages/OpenClawAgents"));
const AgentSubmit      = lazy(() => import("@/pages/AgentSubmit"));
const AdminMarketplace = lazy(() => import("@/pages/AdminMarketplace"));
const AgentSlugPage    = lazy(() => import("@/pages/AgentSlugPage"));
const CreatorPage      = lazy(() => import("@/pages/CreatorPage"));
const ComparePage      = lazy(() => import("@/pages/ComparePage"));
const Login            = lazy(() => import("@/pages/Login"));
const CreatorDashboard = lazy(() => import("@/pages/CreatorDashboard"));
const Dashboard        = lazy(() => import("@/pages/Dashboard"));
const MyAgents         = lazy(() => import("@/pages/MyAgents"));
const AgentBuilder     = lazy(() => import("@/pages/AgentBuilder"));
const TeamSlugPage     = lazy(() => import("@/pages/TeamSlugPage"));
const MyWorkspace      = lazy(() => import("@/pages/MyWorkspace"));
const WorkspaceControl = lazy(() => import("@/pages/WorkspaceControl"));
const Settings         = lazy(() => import("@/pages/Settings"));
const Landing          = lazy(() => import("@/pages/Landing"));
const Landing2         = lazy(() => import("@/pages/Landing2"));
const Blog             = lazy(() => import("@/pages/Blog"));
const BlogPost         = lazy(() => import("@/pages/BlogPost"));
const TokensConsumption = lazy(() => import("@/pages/metrics/TokensConsumption"));
const ClawdbhaiPerf    = lazy(() => import("@/pages/metrics/ClawdbhaiPerf"));
const MetricsAuthGate  = lazy(() =>
  import("@/pages/metrics/MetricsAuthGate").then((m) => ({ default: m.MetricsAuthGate }))
);

// Renders children only for demo users; everyone else goes to /my-workspace.
// While auth is loading we render nothing to avoid a flash redirect.
function DemoOnly({ children }: { children: ReactNode }) {
  const { loading, isDemoUser } = useAuth();
  if (loading) return null;
  if (!isDemoUser) return <Redirect to="/my-workspace" />;
  return <>{children}</>;
}

function Spinner() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="font-mono text-xs text-slate-500 tracking-[0.2em] animate-pulse">
        // LOADING...
      </div>
    </div>
  );
}

function AuthedTokensConsumption() {
  return (
    <Suspense fallback={<Spinner />}>
      <MetricsAuthGate>
        <TokensConsumption />
      </MetricsAuthGate>
    </Suspense>
  );
}
function AuthedClawdbhaiPerf() {
  return (
    <Suspense fallback={<Spinner />}>
      <MetricsAuthGate>
        <ClawdbhaiPerf />
      </MetricsAuthGate>
    </Suspense>
  );
}

function Router() {
  return (
    <Suspense fallback={<Spinner />}>
      <Switch>
        {/* Root — demo users see Dashboard, everyone else goes to Workspace */}
        <Route path="/">
          <DemoOnly><Dashboard /></DemoOnly>
        </Route>

        {/* Public / unrestricted */}
        <Route path="/agent-marketplace" component={AgentMarketplace} />
        <Route path="/agent-marketplace/submit" component={AgentSubmit} />
        <Route path="/agent-marketplace/compare" component={ComparePage} />
        <Route path="/agent-marketplace/creators/:handle" component={CreatorPage} />
        <Route path="/agent-marketplace/:slug" component={AgentSlugPage} />
        <Route path="/newsletter" component={Home} />
        <Route path="/landing" component={Landing} />
        <Route path="/landing-2" component={Landing2} />
        <Route path="/blog/:slug" component={BlogPost} />
        <Route path="/blog" component={Blog} />
        <Route path="/openclawagents" component={OpenClawAgents} />
        <Route path="/login" component={Login} />
        <Route path="/my-workspace" component={MyWorkspace} />
        <Route path="/workspace-2" component={WorkspaceControl} />
        <Route path="/settings" component={Settings} />
        <Route path="/teams/:slug" component={TeamSlugPage} />

        {/* Demo-only routes */}
        <Route path="/dashboard">
          <DemoOnly><Dashboard /></DemoOnly>
        </Route>
        <Route path="/my-agents">
          <DemoOnly><MyAgents /></DemoOnly>
        </Route>
        <Route path="/agent-builder">
          <DemoOnly><AgentBuilder /></DemoOnly>
        </Route>
        <Route path="/creator/dashboard">
          <DemoOnly><CreatorDashboard /></DemoOnly>
        </Route>
        <Route path="/admin/marketplace">
          <DemoOnly><AdminMarketplace /></DemoOnly>
        </Route>
        <Route path="/p/metric-dashboard/tokens-consumption">
          <DemoOnly><AuthedTokensConsumption /></DemoOnly>
        </Route>
        <Route path="/p/metric-dashboard/clawdbhai-perf">
          <DemoOnly><AuthedClawdbhaiPerf /></DemoOnly>
        </Route>
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
