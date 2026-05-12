import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Loader2, RefreshCw, ShieldCheck, AlertTriangle, CheckCircle2, Sparkles, Webhook } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type Readiness = {
  schoolId: string;
  readinessScore: number;
  readinessLevel: "not_ready" | "testing" | "nearly_ready" | "ready_for_limited_autopilot";
  approvedActionsCount: number;
  editedActionsCount: number;
  rejectedActionsCount: number;
  successfulOutcomesCount: number;
  failedOutcomesCount: number;
  averageConfidenceScore: number;
  automationErrorCount: number;
  webhookSuccessRate: number;
  ownerTrustScore: number;
  recommendedNextStep: string;
  summary: string;
  whatWorking: string[];
  whatNeedsImprovement: string[];
  generatedBy: "template" | "openai";
  calculatedAt: string;
};

type Response = {
  readiness: Readiness | null;
  lowRiskCategories: string[];
  higherRiskCategories: string[];
};

const LEVEL_LABELS: Record<string, string> = {
  not_ready: "Not Ready",
  testing: "Testing",
  nearly_ready: "Nearly Ready",
  ready_for_limited_autopilot: "Ready for Limited Autopilot",
};
const LEVEL_TONES: Record<string, string> = {
  not_ready: "bg-red-100 text-red-800",
  testing: "bg-amber-100 text-amber-800",
  nearly_ready: "bg-blue-100 text-blue-800",
  ready_for_limited_autopilot: "bg-green-100 text-green-800",
};

export default function StudentPulseAIAutopilotReadiness() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data, isLoading } = useQuery<Response>({ queryKey: ["/api/ai-pulse/autopilot/readiness"] });

  const calc = useMutation({
    mutationFn: async () => apiRequest("POST", "/api/ai-pulse/autopilot/calculate", {}),
    onSuccess: () => {
      toast({ title: "Readiness recalculated" });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/autopilot/readiness"] });
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message || "Could not calculate", variant: "destructive" }),
  });

  const r = data?.readiness;
  const low = data?.lowRiskCategories || [];
  const higher = data?.higherRiskCategories || [];

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2"><ShieldCheck className="h-6 w-6 text-blue-600" /> Autopilot Readiness</h1>
            <p className="text-sm text-muted-foreground">Advisory only — measures how safely your AI could move toward limited automation. No autopilot is ever enabled automatically.</p>
          </div>
          <Button onClick={() => calc.mutate()} disabled={calc.isPending} data-testid="button-calculate-readiness">
            {calc.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            Calculate Autopilot Readiness
          </Button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : !r ? (
          <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No readiness calculated yet. Click "Calculate Autopilot Readiness".</CardContent></Card>
        ) : (
          <>
            <Card>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-blue-600" /> Readiness Score</CardTitle>
                  <Badge className={LEVEL_TONES[r.readinessLevel]} data-testid="badge-readiness-level">{LEVEL_LABELS[r.readinessLevel]}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-bold" data-testid="text-readiness-score">{r.readinessScore}</span>
                  <span className="text-muted-foreground">/ 100</span>
                </div>
                <Progress value={r.readinessScore} />
                <p className="text-sm text-muted-foreground" data-testid="text-summary">{r.summary}</p>
                <div className="rounded border-l-2 border-blue-400 bg-blue-50 p-3 text-sm">
                  <span className="font-medium">Recommended next step: </span>{r.recommendedNextStep}
                </div>
              </CardContent>
            </Card>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard label="Approved actions" value={r.approvedActionsCount} testid="stat-approved" />
              <StatCard label="Edited actions" value={r.editedActionsCount} testid="stat-edited" />
              <StatCard label="Rejected actions" value={r.rejectedActionsCount} testid="stat-rejected" />
              <StatCard label="Avg confidence" value={`${r.averageConfidenceScore}%`} testid="stat-confidence" />
              <StatCard label="Successful outcomes" value={r.successfulOutcomesCount} testid="stat-success" />
              <StatCard label="Failed outcomes" value={r.failedOutcomesCount} testid="stat-failed" />
              <StatCard label="Webhook success" value={`${r.webhookSuccessRate}%`} testid="stat-webhook" icon={<Webhook className="h-3 w-3" />} />
              <StatCard label="Automation errors" value={r.automationErrorCount} testid="stat-auto-err" />
              <StatCard label="Owner trust score" value={`${r.ownerTrustScore}%`} testid="stat-trust" />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2 text-base"><CheckCircle2 className="h-4 w-4 text-green-600" /> What's Working Well</CardTitle></CardHeader>
                <CardContent>
                  {r.whatWorking.length === 0 ? <p className="text-sm text-muted-foreground">Not enough positive signals yet.</p> : (
                    <ul className="text-sm space-y-1 list-disc list-inside">{r.whatWorking.map((w, i) => <li key={i} data-testid={`working-${i}`}>{w}</li>)}</ul>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2 text-base"><AlertTriangle className="h-4 w-4 text-amber-600" /> What Needs Improvement</CardTitle></CardHeader>
                <CardContent>
                  {r.whatNeedsImprovement.length === 0 ? <p className="text-sm text-muted-foreground">No improvements flagged.</p> : (
                    <ul className="text-sm space-y-1 list-disc list-inside">{r.whatNeedsImprovement.map((w, i) => <li key={i} data-testid={`improve-${i}`}>{w}</li>)}</ul>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader><CardTitle className="text-base">Limited Autopilot Categories Preview</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <div className="text-xs font-semibold text-green-700 mb-1">Low-risk (safest to consider first)</div>
                  <div className="flex flex-wrap gap-2">{low.map((c) => <Badge key={c} variant="outline" className="border-green-300 bg-green-50 text-green-800">{c}</Badge>)}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-red-700 mb-1">Higher-risk (keep manual approval)</div>
                  <div className="flex flex-wrap gap-2">{higher.map((c) => <Badge key={c} variant="outline" className="border-red-300 bg-red-50 text-red-800">{c}</Badge>)}</div>
                </div>
                <p className="text-xs text-muted-foreground pt-2">Safety: This page is advisory. Autopilot is never enabled automatically, no external messages are auto-sent, and no school settings or thresholds change based on this score.</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </Layout>
  );
}

function StatCard({ label, value, testid, icon }: { label: string; value: string | number; testid: string; icon?: React.ReactNode }) {
  return (
    <Card data-testid={testid}>
      <CardContent className="p-4">
        <div className="text-xs text-muted-foreground flex items-center gap-1">{icon}{label}</div>
        <div className="text-2xl font-semibold">{value}</div>
      </CardContent>
    </Card>
  );
}
