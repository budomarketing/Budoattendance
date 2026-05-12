import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, RefreshCw, TrendingUp, TrendingDown, Sparkles, Target, Award, Activity } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type DashboardData = {
  mode: "off" | "watch" | "suggest";
  totals: { total: number; successful: number; failed: number; noChange: number; recoveryRate: number };
  rates: { attendanceRecovery: number; upgradeConversion: number; engagementImprovement: number };
  byOutcomeType: Record<string, number>;
  byMessageTone: Array<{ key: string; total: number; success: number; successRate: number; avgScore: number }>;
  byActionType: Array<{ key: string; total: number; success: number; successRate: number; avgScore: number }>;
  byEventType: Array<{ key: string; total: number; success: number; successRate: number; avgScore: number }>;
  mostEffectiveTone: { key: string; successRate: number; total: number } | null;
  mostEffectiveAction: { key: string; successRate: number; total: number } | null;
  highestPerformingWorkflow: { key: string; successRate: number; total: number } | null;
};

type PerformanceData = {
  mode: string;
  items: Array<{
    eventType: string | null;
    actionType: string | null;
    messageTone: string | null;
    totalAttempts: number;
    successfulOutcomes: number;
    failedOutcomes: number;
    averageOutcomeScore: number;
    successRate: number;
  }>;
};

type SchoolInsightsData = { mode: string; observations: string[] };

function pretty(s: string | null | undefined): string {
  if (!s) return "—";
  return s.replace(/_/g, " ");
}

function StatCard({ label, value, icon: Icon, accent, suffix }: { label: string; value: number | string; icon: any; accent: string; suffix?: string }) {
  return (
    <div className="border rounded-lg p-4" data-testid={`card-${label.toLowerCase().replace(/\s+/g, "-")}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold mt-1">{value}{suffix}</p>
        </div>
        <Icon className={`h-6 w-6 ${accent}`} />
      </div>
    </div>
  );
}

export default function StudentPulseAIOutcomes() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const dashboard = useQuery<DashboardData>({
    queryKey: ["/api/ai-pulse/outcomes/dashboard"],
  });
  const performance = useQuery<PerformanceData>({
    queryKey: ["/api/ai-pulse/outcomes/recommendation-performance"],
  });
  const schoolInsights = useQuery<SchoolInsightsData>({
    queryKey: ["/api/ai-pulse/outcomes/school-insights"],
  });

  const evaluate = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/ai-pulse/outcomes/evaluate", {});
      return await res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Outcomes evaluated", description: `${data.created || 0} new outcome${data.created === 1 ? "" : "s"} recorded.` });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/outcomes/dashboard"] });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/outcomes/recommendation-performance"] });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/outcomes/school-insights"] });
    },
    onError: (err: any) => {
      toast({ title: "Could not evaluate outcomes", description: err?.message || "Please try again.", variant: "destructive" });
    },
  });

  const d = dashboard.data;
  const mode = d?.mode || schoolInsights.data?.mode || "off";

  return (
    <Layout>
      <div className="space-y-6 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold" data-testid="heading-outcomes">AI Outcome Tracking & Learning</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Track which interventions actually improve retention, attendance and upgrades. Tracking only — no automatic changes to scoring.
            </p>
          </div>
          <Button
            onClick={() => evaluate.mutate()}
            disabled={evaluate.isPending || mode === "off"}
            data-testid="button-evaluate-outcomes"
          >
            {evaluate.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            Evaluate Outcomes Now
          </Button>
        </div>

        {mode === "off" && (
          <Card>
            <CardContent className="py-6 text-sm text-muted-foreground">
              Student Pulse AI is currently <strong>off</strong>. Turn on Watch or Suggest mode in AI Settings to start collecting outcome data.
            </CardContent>
          </Card>
        )}

        {/* Top stat cards */}
        {d && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Recovery Rate" value={d.totals.recoveryRate} suffix="%" icon={TrendingUp} accent="text-green-500" />
            <StatCard label="Attendance Recovery" value={d.rates.attendanceRecovery} suffix="%" icon={Activity} accent="text-blue-500" />
            <StatCard label="Upgrade Conversion" value={d.rates.upgradeConversion} suffix="%" icon={Target} accent="text-purple-500" />
            <StatCard label="Engagement Improvement" value={d.rates.engagementImprovement} suffix="%" icon={Sparkles} accent="text-amber-500" />
            <StatCard label="Total Outcomes" value={d.totals.total} icon={Award} accent="text-slate-500" />
            <StatCard label="Successful" value={d.totals.successful} icon={TrendingUp} accent="text-green-500" />
            <StatCard label="Failed" value={d.totals.failed} icon={TrendingDown} accent="text-red-500" />
            <StatCard label="No Change" value={d.totals.noChange} icon={Activity} accent="text-slate-400" />
          </div>
        )}

        {/* Most effective callouts */}
        {d && mode === "suggest" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Most Effective Tone</CardTitle></CardHeader>
              <CardContent data-testid="card-best-tone">
                {d.mostEffectiveTone ? (
                  <>
                    <p className="text-lg font-semibold">{pretty(d.mostEffectiveTone.key)}</p>
                    <p className="text-xs text-muted-foreground">{d.mostEffectiveTone.successRate}% success across {d.mostEffectiveTone.total} attempts</p>
                  </>
                ) : <p className="text-sm text-muted-foreground">Not enough data yet.</p>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Most Effective Intervention</CardTitle></CardHeader>
              <CardContent data-testid="card-best-action">
                {d.mostEffectiveAction ? (
                  <>
                    <p className="text-lg font-semibold">{pretty(d.mostEffectiveAction.key)}</p>
                    <p className="text-xs text-muted-foreground">{d.mostEffectiveAction.successRate}% success across {d.mostEffectiveAction.total} attempts</p>
                  </>
                ) : <p className="text-sm text-muted-foreground">Not enough data yet.</p>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Highest-Performing Workflow</CardTitle></CardHeader>
              <CardContent data-testid="card-best-workflow">
                {d.highestPerformingWorkflow ? (
                  <>
                    <p className="text-lg font-semibold">{pretty(d.highestPerformingWorkflow.key)}</p>
                    <p className="text-xs text-muted-foreground">{d.highestPerformingWorkflow.successRate}% success across {d.highestPerformingWorkflow.total} attempts</p>
                  </>
                ) : <p className="text-sm text-muted-foreground">Not enough data yet.</p>}
              </CardContent>
            </Card>
          </div>
        )}

        {/* AI Insights About Your School */}
        <Card>
          <CardHeader>
            <CardTitle>Insights About Your School</CardTitle>
          </CardHeader>
          <CardContent>
            {schoolInsights.isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : schoolInsights.data?.observations?.length ? (
              <ul className="space-y-2 text-sm" data-testid="list-school-insights">
                {schoolInsights.data.observations.map((o, i) => (
                  <li key={i} className="border-l-4 border-primary pl-3 py-1">{o}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No observations yet.</p>
            )}
          </CardContent>
        </Card>

        {/* Recommendation Performance Table */}
        <Card>
          <CardHeader>
            <CardTitle>AI Recommendation Performance</CardTitle>
          </CardHeader>
          <CardContent>
            {performance.isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : performance.data?.mode === "watch" ? (
              <p className="text-sm text-muted-foreground">Switch to Suggest mode to see intervention performance breakdowns.</p>
            ) : performance.data?.items?.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Insight Type</TableHead>
                      <TableHead>Action Type</TableHead>
                      <TableHead>Message Tone</TableHead>
                      <TableHead className="text-right">Attempts</TableHead>
                      <TableHead className="text-right">Success</TableHead>
                      <TableHead className="text-right">Failed</TableHead>
                      <TableHead className="text-right">Avg Score</TableHead>
                      <TableHead className="text-right">Success Rate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {performance.data.items.map((it, idx) => (
                      <TableRow key={idx} data-testid={`row-perf-${idx}`}>
                        <TableCell>{pretty(it.eventType)}</TableCell>
                        <TableCell>{pretty(it.actionType)}</TableCell>
                        <TableCell>{pretty(it.messageTone)}</TableCell>
                        <TableCell className="text-right">{it.totalAttempts}</TableCell>
                        <TableCell className="text-right text-green-600">{it.successfulOutcomes}</TableCell>
                        <TableCell className="text-right text-red-600">{it.failedOutcomes}</TableCell>
                        <TableCell className="text-right">{it.averageOutcomeScore}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant={it.successRate >= 70 ? "default" : it.successRate >= 40 ? "secondary" : "outline"}>
                            {it.successRate}%
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No outcome data yet. Click "Evaluate Outcomes Now" to scan approved suggestions.</p>
            )}
          </CardContent>
        </Card>

        {/* Outcome breakdown by type */}
        {d && Object.keys(d.byOutcomeType || {}).length > 0 && (
          <Card>
            <CardHeader><CardTitle>Outcomes by Type</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm" data-testid="grid-outcomes-by-type">
                {Object.entries(d.byOutcomeType).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between border rounded p-2">
                    <span>{pretty(k)}</span>
                    <Badge variant="secondary">{v}</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  );
}
