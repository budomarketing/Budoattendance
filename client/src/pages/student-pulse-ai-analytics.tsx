import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, RefreshCw, Download, TrendingUp, AlertCircle, Award, Heart, Users, Activity } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type Dashboard = {
  mode: "off" | "watch" | "suggest";
  cached: boolean;
  computedAt: string;
  retention: {
    activeStudents: number;
    cancelledStudents: number;
    atRiskStudents: number;
    studentsRecovered30d: number;
    studentsRecoveredThisMonth: number;
    retentionPct: number;
    attendanceRecoveryRate: number;
    avgAttendancePerWeek: number;
    avgEngagementScore: number;
    avgMomentumScore: number;
  };
  attendanceTrends: { weekStart: string; presentCount: number }[];
  programmes: { programmeId: string; programmeName: string; active: number; cancelled: number; retentionPct: number }[];
  riskBuckets: { red: number; amber: number; green: number };
  intervention: {
    totalAttempts: number;
    successful: number;
    failed: number;
    successRate: number;
    pendingApproval: number;
    approvedThisMonth: number;
    bestTone: string | null;
    bestAction: string | null;
    bestEventType: string | null;
  };
  grading: { last90dCount: number; uniqueStudents: number };
  parentEngagement: { high: number; medium: number; low: number };
  observations: string[];
};

function Stat({ label, value, accent }: { label: string; value: any; accent?: string }) {
  return (
    <div className="border rounded-lg p-4" data-testid={`stat-${label.toLowerCase().replace(/[^a-z0-9]/g, "-")}`}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-2xl font-bold ${accent || ""}`}>{value}</p>
    </div>
  );
}

export default function StudentPulseAIAnalytics() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const dashboard = useQuery<Dashboard>({ queryKey: ["/api/ai-pulse/analytics/dashboard"] });

  const refresh = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/ai-pulse/analytics/refresh", {});
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Analytics refreshed" });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/analytics/dashboard"] });
    },
    onError: (e: any) => toast({ title: "Could not refresh", description: e?.message, variant: "destructive" }),
  });

  const downloadCsv = (type: string) => {
    window.open(`/api/ai-pulse/analytics/export?type=${type}`, "_blank");
  };

  if (dashboard.isLoading || !dashboard.data) {
    return <Layout><div className="p-6"><Loader2 className="h-6 w-6 animate-spin" /></div></Layout>;
  }
  const d = dashboard.data;

  return (
    <Layout>
      <div className="space-y-6 p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold" data-testid="heading-analytics">Student Pulse AI Analytics</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Internal business intelligence — retention, intervention performance, and engagement trends.
              {d.cached && <span className="ml-2 italic">(cached at {new Date(d.computedAt).toLocaleTimeString()})</span>}
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => refresh.mutate()} disabled={refresh.isPending} data-testid="button-refresh">
              {refresh.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
              Refresh
            </Button>
          </div>
        </div>

        {d.mode === "off" && (
          <Card><CardContent className="py-4 text-sm text-muted-foreground">AI is off — showing historical analytics only. Switch to Watch or Suggest mode to enable new insights and intervention tracking.</CardContent></Card>
        )}

        {/* Top stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Retention Rate" value={`${d.retention.retentionPct}%`} accent="text-green-600" />
          <Stat label="Recovery Rate" value={`${d.retention.attendanceRecoveryRate}%`} accent="text-blue-600" />
          <Stat label="Engagement Avg" value={d.retention.avgEngagementScore} />
          <Stat label="Momentum Avg" value={d.retention.avgMomentumScore} />
          <Stat label="Active Students" value={d.retention.activeStudents} />
          <Stat label="Students at Risk" value={d.retention.atRiskStudents} accent="text-red-600" />
          <Stat label="Recovered This Month" value={d.retention.studentsRecoveredThisMonth} accent="text-green-600" />
          <Stat label="Open AI Recommendations" value={d.intervention.pendingApproval} />
        </div>

        {/* Risk + Engagement */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card data-testid="section-risk">
            <CardHeader className="pb-2"><CardTitle className="text-base flex items-center"><AlertCircle className="h-4 w-4 mr-2" />Risk Trends</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-3 rounded bg-red-50"><p className="text-xs">Red</p><p className="text-2xl font-bold text-red-600">{d.riskBuckets.red}</p></div>
                <div className="p-3 rounded bg-amber-50"><p className="text-xs">Amber</p><p className="text-2xl font-bold text-amber-600">{d.riskBuckets.amber}</p></div>
                <div className="p-3 rounded bg-green-50"><p className="text-xs">Green</p><p className="text-2xl font-bold text-green-600">{d.riskBuckets.green}</p></div>
              </div>
            </CardContent>
          </Card>

          <Card data-testid="section-parent-engagement">
            <CardHeader className="pb-2"><CardTitle className="text-base flex items-center"><Heart className="h-4 w-4 mr-2" />Parent Engagement</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-3 rounded bg-green-50"><p className="text-xs">High</p><p className="text-2xl font-bold text-green-600">{d.parentEngagement.high}</p></div>
                <div className="p-3 rounded bg-amber-50"><p className="text-xs">Medium</p><p className="text-2xl font-bold text-amber-600">{d.parentEngagement.medium}</p></div>
                <div className="p-3 rounded bg-red-50"><p className="text-xs">Low</p><p className="text-2xl font-bold text-red-600">{d.parentEngagement.low}</p></div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* AI Intervention Performance */}
        <Card data-testid="section-intervention">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base flex items-center"><Activity className="h-4 w-4 mr-2" />AI Intervention Performance</CardTitle>
            <Button size="sm" variant="outline" onClick={() => downloadCsv("intervention")} data-testid="button-export-intervention"><Download className="h-3.5 w-3.5 mr-1" />CSV</Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              <Stat label="Total Attempts" value={d.intervention.totalAttempts} />
              <Stat label="Successful" value={d.intervention.successful} accent="text-green-600" />
              <Stat label="Failed" value={d.intervention.failed} accent="text-red-600" />
              <Stat label="Success Rate" value={`${d.intervention.successRate}%`} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
              <div className="border rounded p-3"><p className="text-xs text-muted-foreground">Most effective tone</p><p className="font-medium">{d.intervention.bestTone?.replace(/_/g, " ") || "—"}</p></div>
              <div className="border rounded p-3"><p className="text-xs text-muted-foreground">Most effective action</p><p className="font-medium">{d.intervention.bestAction?.replace(/_/g, " ") || "—"}</p></div>
              <div className="border rounded p-3"><p className="text-xs text-muted-foreground">Best-handled insight type</p><p className="font-medium">{d.intervention.bestEventType?.replace(/_/g, " ") || "—"}</p></div>
            </div>
          </CardContent>
        </Card>

        {/* Programme Retention */}
        <Card data-testid="section-programmes">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base flex items-center"><Users className="h-4 w-4 mr-2" />Programme Retention</CardTitle>
            <Button size="sm" variant="outline" onClick={() => downloadCsv("programmes")} data-testid="button-export-programmes"><Download className="h-3.5 w-3.5 mr-1" />CSV</Button>
          </CardHeader>
          <CardContent>
            {d.programmes.length === 0 ? (
              <p className="text-sm text-muted-foreground">No programme enrollments yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b"><th className="text-left py-2">Programme</th><th className="text-right">Active</th><th className="text-right">Cancelled</th><th className="text-right">Retention %</th></tr></thead>
                  <tbody>
                    {d.programmes.map((p) => (
                      <tr key={p.programmeId} className="border-b" data-testid={`row-programme-${p.programmeId}`}>
                        <td className="py-2">{p.programmeName}</td>
                        <td className="text-right">{p.active}</td>
                        <td className="text-right">{p.cancelled}</td>
                        <td className={`text-right font-medium ${p.retentionPct >= 75 ? "text-green-600" : p.retentionPct < 50 ? "text-red-600" : ""}`}>{p.retentionPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Attendance trends */}
        <Card data-testid="section-attendance">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base flex items-center"><TrendingUp className="h-4 w-4 mr-2" />Attendance Trends (last 90 days, weekly)</CardTitle>
            <Button size="sm" variant="outline" onClick={() => downloadCsv("attendance")} data-testid="button-export-attendance"><Download className="h-3.5 w-3.5 mr-1" />CSV</Button>
          </CardHeader>
          <CardContent>
            {d.attendanceTrends.length === 0 ? (
              <p className="text-sm text-muted-foreground">No attendance recorded in the last 90 days.</p>
            ) : (
              <div className="space-y-1">
                {(() => {
                  const max = Math.max(...d.attendanceTrends.map((a) => a.presentCount), 1);
                  return d.attendanceTrends.map((a) => (
                    <div key={a.weekStart} className="flex items-center gap-3 text-sm">
                      <span className="w-24 text-xs text-muted-foreground">{a.weekStart}</span>
                      <div className="flex-1 bg-secondary rounded h-4 overflow-hidden">
                        <div className="bg-primary h-full" style={{ width: `${(a.presentCount / max) * 100}%` }} />
                      </div>
                      <span className="w-12 text-right font-medium">{a.presentCount}</span>
                    </div>
                  ));
                })()}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Grading + Retention export */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card data-testid="section-grading">
            <CardHeader className="pb-2"><CardTitle className="text-base flex items-center"><Award className="h-4 w-4 mr-2" />Grading Progression (last 90d)</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Promotions" value={d.grading.last90dCount} />
                <Stat label="Unique Students" value={d.grading.uniqueStudents} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0"><CardTitle className="text-base">Retention Report</CardTitle>
              <Button size="sm" variant="outline" onClick={() => downloadCsv("retention")} data-testid="button-export-retention"><Download className="h-3.5 w-3.5 mr-1" />CSV</Button>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">Download retention metrics as CSV for offline analysis or board reports.</p>
            </CardContent>
          </Card>
        </div>

        {/* Observations */}
        <Card data-testid="section-observations">
          <CardHeader className="pb-2"><CardTitle className="text-base">Owner Observations</CardTitle></CardHeader>
          <CardContent>
            {d.observations.length === 0 ? (
              <p className="text-sm text-muted-foreground">No observations yet — recalculate scores and intervention outcomes to populate.</p>
            ) : (
              <ul className="space-y-2 text-sm" data-testid="list-observations">
                {d.observations.map((o, i) => <li key={i} className="border-l-4 border-primary pl-3 py-1">{o}</li>)}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
