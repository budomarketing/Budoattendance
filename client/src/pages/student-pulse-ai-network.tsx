import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, RefreshCw, Download, Network, AlertTriangle, TrendingUp, Award, Building2, Eye, CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type SchoolMetrics = {
  schoolId: string;
  schoolName: string;
  activeStudents: number;
  cancelledStudents: number;
  redRisk: number;
  amberRisk: number;
  greenRisk: number;
  retentionRate: number;
  recoveryRate: number;
  upgradeConversionRate: number;
  openRecommendations: number;
  recoveredThisMonth: number;
  avgAttendancePerWeek: number;
  highEngagedFamilies: number;
  interventionAttempts: number;
  interventionSuccesses: number;
  interventionSuccessRate: number;
  lastBriefingDate: string | null;
  healthScore: number;
  healthStatus: "healthy" | "watch" | "needs_support" | "urgent";
  summary: string;
};

type Dashboard = {
  networkId: string;
  networkName: string;
  totals: {
    schools: number;
    activeStudents: number;
    redRisk: number;
    amberRisk: number;
    recoveredThisMonth: number;
    openRecommendations: number;
    upgradeOpportunities: number;
    avgRetentionRate: number;
    avgAttendancePerWeek: number;
    interventionSuccessRate: number;
    schoolsNeedingSupport: number;
  };
  schools: SchoolMetrics[];
  highlights: Record<string, SchoolMetrics | null>;
  insights: string[];
  computedAt: string;
};

type NetworkAlert = {
  id: string;
  networkId: string;
  schoolId: string;
  alertType: string;
  priority: string;
  title: string;
  description: string;
  recommendedAction: string;
  status: string;
  createdAt: string;
};

const STATUS_BADGE: Record<string, string> = {
  healthy: "bg-green-100 text-green-700",
  watch: "bg-amber-100 text-amber-700",
  needs_support: "bg-orange-100 text-orange-700",
  urgent: "bg-red-100 text-red-700",
};

function Stat({ label, value, accent }: { label: string; value: any; accent?: string }) {
  return (
    <div className="border rounded-lg p-4" data-testid={`stat-${label.toLowerCase().replace(/[^a-z0-9]/g, "-")}`}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-2xl font-bold ${accent || ""}`}>{value}</p>
    </div>
  );
}

function HighlightCard({ title, school, metric, format = (v: number) => String(v) }: { title: string; school: SchoolMetrics | null; metric: keyof SchoolMetrics; format?: (v: any) => string }) {
  if (!school) return <Card><CardHeader className="pb-2"><CardTitle className="text-sm">{title}</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">No data yet</CardContent></Card>;
  return (
    <Card data-testid={`highlight-${title.toLowerCase().replace(/[^a-z0-9]/g, "-")}`}>
      <CardHeader className="pb-2"><CardTitle className="text-sm">{title}</CardTitle></CardHeader>
      <CardContent>
        <p className="font-semibold">{school.schoolName}</p>
        <p className="text-2xl font-bold mt-1">{format(school[metric])}</p>
      </CardContent>
    </Card>
  );
}

export default function StudentPulseAINetwork() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [drilldownSchoolId, setDrilldownSchoolId] = useState<string | null>(null);
  const access = useQuery<any>({ queryKey: ["/api/ai-pulse/network/access"] });
  const dashboard = useQuery<Dashboard>({
    queryKey: ["/api/ai-pulse/network/dashboard"],
    enabled: access.data?.kind === "network_owner" || access.data?.kind === "super_admin",
  });
  const alerts = useQuery<NetworkAlert[]>({
    queryKey: ["/api/ai-pulse/network/alerts"],
    enabled: access.data?.kind === "network_owner" || access.data?.kind === "super_admin",
  });

  const recalc = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/ai-pulse/network/recalculate", {})).json(),
    onSuccess: () => {
      toast({ title: "Network recalculated" });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/network/dashboard"] });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/network/alerts"] });
    },
    onError: (e: any) => toast({ title: "Recalculation failed", description: e?.message, variant: "destructive" }),
  });

  const ackAlert = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => (await apiRequest("PATCH", `/api/ai-pulse/network/alerts/${id}`, { status })).json(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/ai-pulse/network/alerts"] }),
  });

  const drilldown = useQuery<{ metrics: SchoolMetrics; recentBriefings: any[] }>({
    queryKey: ["/api/ai-pulse/network/schools", drilldownSchoolId, "drilldown"],
    queryFn: async () => (await apiRequest("GET", `/api/ai-pulse/network/schools/${drilldownSchoolId}/drilldown`)).json(),
    enabled: !!drilldownSchoolId,
  });

  if (access.isLoading) return <Layout><div className="p-6"><Loader2 className="h-6 w-6 animate-spin" /></div></Layout>;

  if (access.data?.kind !== "network_owner" && access.data?.kind !== "super_admin") {
    return (
      <Layout>
        <div className="p-6">
          <Card><CardContent className="py-8 text-center">
            <Network className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <h2 className="text-lg font-semibold">Network Intelligence is for network owners</h2>
            <p className="text-sm text-muted-foreground mt-2">This dashboard is reserved for franchise / association owners managing multiple schools. Single-school owners will see their data via the standard Pulse AI dashboards.</p>
          </CardContent></Card>
        </div>
      </Layout>
    );
  }

  if (dashboard.isLoading || !dashboard.data) return <Layout><div className="p-6"><Loader2 className="h-6 w-6 animate-spin" /></div></Layout>;
  const d = dashboard.data;

  const downloadCsv = (type: string) => window.open(`/api/ai-pulse/network/export?type=${type}`, "_blank");

  return (
    <Layout>
      <div className="space-y-6 p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="heading-network">
              <Network className="h-6 w-6" /> {d.networkName} — Network Intelligence
            </h1>
            <p className="text-sm text-muted-foreground mt-1">Cross-school retention, intervention performance, alerts and benchmarking.</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" onClick={() => downloadCsv("school-comparison")} data-testid="button-export-comparison"><Download className="h-4 w-4 mr-2" />Comparison</Button>
            <Button variant="outline" onClick={() => downloadCsv("retention")} data-testid="button-export-retention"><Download className="h-4 w-4 mr-2" />Retention</Button>
            <Button variant="outline" onClick={() => downloadCsv("risk")} data-testid="button-export-risk"><Download className="h-4 w-4 mr-2" />Risk</Button>
            <Button variant="outline" onClick={() => downloadCsv("intervention")} data-testid="button-export-intervention"><Download className="h-4 w-4 mr-2" />Intervention</Button>
            <Button onClick={() => recalc.mutate()} disabled={recalc.isPending} data-testid="button-recalculate">
              {recalc.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
              Recalculate
            </Button>
          </div>
        </div>

        {/* Network totals */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Schools" value={d.totals.schools} />
          <Stat label="Active Students" value={d.totals.activeStudents} />
          <Stat label="Network Retention" value={`${d.totals.avgRetentionRate}%`} accent="text-green-600" />
          <Stat label="Intervention Success" value={`${d.totals.interventionSuccessRate}%`} accent="text-blue-600" />
          <Stat label="Red Risk" value={d.totals.redRisk} accent="text-red-600" />
          <Stat label="Amber Risk" value={d.totals.amberRisk} accent="text-amber-600" />
          <Stat label="Recovered This Month" value={d.totals.recoveredThisMonth} accent="text-green-600" />
          <Stat label="Upgrade Opportunities" value={d.totals.upgradeOpportunities} />
          <Stat label="Avg Attendance / Week" value={d.totals.avgAttendancePerWeek} />
          <Stat label="Open Recommendations" value={d.totals.openRecommendations} />
          <Stat label="Schools Needing Support" value={d.totals.schoolsNeedingSupport} accent="text-orange-600" />
        </div>

        {/* Highlights */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <HighlightCard title="Best Performing School" school={d.highlights.bestPerforming} metric="healthScore" />
          <HighlightCard title="School Needing Most Support" school={d.highlights.needsMostSupport} metric="healthScore" />
          <HighlightCard title="Highest Recovery Rate" school={d.highlights.highestRecovery} metric="recoveryRate" format={(v) => `${v}%`} />
          <HighlightCard title="Most At-Risk Students" school={d.highlights.mostAtRisk} metric="redRisk" />
          <HighlightCard title="Most Open Recommendations" school={d.highlights.mostOpenRecommendations} metric="openRecommendations" />
          <HighlightCard title="Strongest Upgrade Conversion" school={d.highlights.strongestUpgrade} metric="upgradeConversionRate" format={(v) => `${v}%`} />
        </div>

        {/* Alerts */}
        <Card data-testid="section-alerts">
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center"><AlertTriangle className="h-4 w-4 mr-2" />Network Alerts</CardTitle></CardHeader>
          <CardContent>
            {(alerts.data || []).filter((a) => a.status !== "resolved").length === 0 ? (
              <p className="text-sm text-muted-foreground">No active alerts. Recalculate to scan for new issues.</p>
            ) : (
              <div className="space-y-2">
                {(alerts.data || []).filter((a) => a.status !== "resolved").slice(0, 12).map((a) => (
                  <div key={a.id} className="border rounded-lg p-3 flex items-start justify-between gap-3" data-testid={`alert-${a.id}`}>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant={a.priority === "urgent" || a.priority === "high" ? "destructive" : "secondary"}>{a.priority}</Badge>
                        <Badge variant="outline">{a.alertType.replace(/_/g, " ")}</Badge>
                        {a.status === "acknowledged" && <Badge variant="outline">Acknowledged</Badge>}
                        <span className="font-medium">{a.title}</span>
                      </div>
                      {a.description && <p className="text-sm text-muted-foreground mt-1">{a.description}</p>}
                      {a.recommendedAction && <p className="text-sm mt-1"><span className="font-medium">Action:</span> {a.recommendedAction}</p>}
                    </div>
                    <div className="flex flex-col gap-1">
                      {a.status === "new" && (
                        <Button size="sm" variant="outline" onClick={() => ackAlert.mutate({ id: a.id, status: "acknowledged" })} data-testid={`button-ack-${a.id}`}>Acknowledge</Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => ackAlert.mutate({ id: a.id, status: "resolved" })} data-testid={`button-resolve-${a.id}`}>
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />Resolve
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Comparison table */}
        <Card data-testid="section-comparison">
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center"><Building2 className="h-4 w-4 mr-2" />School Comparison</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b">
                  <th className="text-left py-2">School</th>
                  <th>Health</th><th>Status</th>
                  <th className="text-right">Active</th>
                  <th className="text-right">Retention %</th>
                  <th className="text-right">Red</th>
                  <th className="text-right">Amber</th>
                  <th className="text-right">Recovery %</th>
                  <th className="text-right">Upgrade %</th>
                  <th className="text-right">Open Recs</th>
                  <th className="text-right">Last Briefing</th>
                  <th></th>
                </tr></thead>
                <tbody>
                  {d.schools.map((s) => (
                    <tr key={s.schoolId} className="border-b" data-testid={`row-school-${s.schoolId}`}>
                      <td className="py-2 font-medium">{s.schoolName}</td>
                      <td className="text-center font-bold">{s.healthScore}</td>
                      <td className="text-center"><Badge className={STATUS_BADGE[s.healthStatus]}>{s.healthStatus.replace(/_/g, " ")}</Badge></td>
                      <td className="text-right">{s.activeStudents}</td>
                      <td className="text-right">{s.retentionRate}%</td>
                      <td className="text-right text-red-600">{s.redRisk}</td>
                      <td className="text-right text-amber-600">{s.amberRisk}</td>
                      <td className="text-right">{s.recoveryRate}%</td>
                      <td className="text-right">{s.upgradeConversionRate}%</td>
                      <td className="text-right">{s.openRecommendations}</td>
                      <td className="text-right text-xs text-muted-foreground">{s.lastBriefingDate || "—"}</td>
                      <td className="text-right">
                        <Button size="sm" variant="ghost" onClick={() => setDrilldownSchoolId(s.schoolId)} data-testid={`button-drilldown-${s.schoolId}`}><Eye className="h-3.5 w-3.5" /></Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Network insights */}
        <Card data-testid="section-insights">
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center"><TrendingUp className="h-4 w-4 mr-2" />Network Insights</CardTitle></CardHeader>
          <CardContent>
            {d.insights.length === 0 ? (
              <p className="text-sm text-muted-foreground">No insights yet — run a recalculation.</p>
            ) : (
              <ul className="space-y-2 text-sm" data-testid="list-insights">
                {d.insights.map((i, idx) => <li key={idx} className="border-l-4 border-primary pl-3 py-1">{i}</li>)}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Drilldown dialog */}
        <Dialog open={!!drilldownSchoolId} onOpenChange={(o) => !o && setDrilldownSchoolId(null)}>
          <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
            <DialogHeader><DialogTitle>School Drill-down</DialogTitle></DialogHeader>
            {drilldown.isLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : drilldown.data ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold">{drilldown.data.metrics.schoolName}</h3>
                  <Badge className={STATUS_BADGE[drilldown.data.metrics.healthStatus]}>{drilldown.data.metrics.healthStatus.replace(/_/g, " ")}</Badge>
                  <span className="ml-2 text-sm">Health score: <span className="font-bold">{drilldown.data.metrics.healthScore}</span></span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <Stat label="Active Students" value={drilldown.data.metrics.activeStudents} />
                  <Stat label="Retention %" value={`${drilldown.data.metrics.retentionRate}%`} />
                  <Stat label="Recovery %" value={`${drilldown.data.metrics.recoveryRate}%`} />
                  <Stat label="Red Risk" value={drilldown.data.metrics.redRisk} accent="text-red-600" />
                  <Stat label="Amber Risk" value={drilldown.data.metrics.amberRisk} accent="text-amber-600" />
                  <Stat label="Open Recommendations" value={drilldown.data.metrics.openRecommendations} />
                  <Stat label="Recovered This Month" value={drilldown.data.metrics.recoveredThisMonth} />
                  <Stat label="Upgrade Conversion" value={`${drilldown.data.metrics.upgradeConversionRate}%`} />
                  <Stat label="Avg Attendance / Week" value={drilldown.data.metrics.avgAttendancePerWeek} />
                </div>
                <div className="text-sm border-l-4 border-primary pl-3">{drilldown.data.metrics.summary}</div>
                {drilldown.data.recentBriefings?.length > 0 && (
                  <div>
                    <h4 className="font-medium mb-2 flex items-center"><Award className="h-4 w-4 mr-1" />Recent Daily Briefings</h4>
                    <ul className="space-y-2 text-sm">
                      {drilldown.data.recentBriefings.map((b: any) => (
                        <li key={b.id} className="border rounded p-2"><span className="font-medium">{b.briefingDate}</span> — {b.summary || "No summary"}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="text-xs text-muted-foreground italic">Note: Network owners see school-level aggregates only. Private student notes remain visible only to staff with student-level permission.</p>
              </div>
            ) : null}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
