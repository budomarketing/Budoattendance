import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import Layout from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, RefreshCw, Sparkles, CheckCircle2, XCircle, Eye, Lightbulb } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type Prediction = {
  id: string;
  schoolId: string;
  studentId: string;
  predictionType: string;
  probabilityScore: number;
  confidenceLevel: "low" | "medium" | "high";
  predictionSummary: string;
  keyFactorsJson: string | null;
  recommendedNextAction: string | null;
  predictionWindowDays: number;
  status: string;
  expiresAt: string | null;
  createdInsightId: string | null;
  generatedBy: string;
  createdAt: string | null;
};

type Dashboard = {
  totals: {
    active: number;
    likelyDropout: number;
    attendanceDecline: number;
    likelyRecovery: number;
    likelyUpgrade: number;
    gradingDelayRisk: number;
    engagementDrop: number;
    referralOpportunity: number;
    awaitingReview: number;
  };
  predictions: Prediction[];
};

const TYPE_LABELS: Record<string, string> = {
  likely_dropout: "Likely Dropout",
  attendance_decline: "Attendance Decline",
  likely_recovery: "Likely Recovery",
  likely_upgrade: "Likely Upgrade",
  grading_delay_risk: "Grading Delay Risk",
  engagement_drop: "Engagement Drop",
  referral_opportunity: "Referral Opportunity",
};

const TYPE_TONES: Record<string, string> = {
  likely_dropout: "bg-red-100 text-red-800",
  attendance_decline: "bg-orange-100 text-orange-800",
  likely_recovery: "bg-green-100 text-green-800",
  likely_upgrade: "bg-blue-100 text-blue-800",
  grading_delay_risk: "bg-amber-100 text-amber-800",
  engagement_drop: "bg-purple-100 text-purple-800",
  referral_opportunity: "bg-emerald-100 text-emerald-800",
};

function PredictionCard({ p, onCreateInsight, onConfirm, onDismiss, busy }: { p: Prediction; onCreateInsight: (id: string) => void; onConfirm: (id: string) => void; onDismiss: (id: string) => void; busy: boolean }) {
  let factors: any = {};
  try { factors = p.keyFactorsJson ? JSON.parse(p.keyFactorsJson) : {}; } catch {}
  const present: { label: string; weight: number }[] = factors?.present || [];
  const missing: string[] = factors?.missingData || [];
  return (
    <Card data-testid={`card-prediction-${p.id}`}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <Badge className={TYPE_TONES[p.predictionType] || ""}>{TYPE_LABELS[p.predictionType] || p.predictionType}</Badge>
            <CardTitle className="text-base">Probability {p.probabilityScore}% · {p.confidenceLevel} confidence</CardTitle>
          </div>
          <Badge variant="outline" data-testid={`badge-window-${p.id}`}>{p.predictionWindowDays}-day window</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground" data-testid={`text-summary-${p.id}`}>{p.predictionSummary}</p>
        {present.length > 0 && (
          <div>
            <div className="text-xs font-medium mb-1">Key factors</div>
            <ul className="text-xs list-disc list-inside text-muted-foreground space-y-0.5">
              {present.slice(0, 6).map((f, i) => <li key={i}>{f.label} <span className="opacity-60">(+{f.weight})</span></li>)}
            </ul>
          </div>
        )}
        {missing.length > 0 && (
          <div className="text-xs text-amber-700">Missing data: {missing.join(", ")}</div>
        )}
        {p.recommendedNextAction && (
          <div className="rounded border-l-2 border-blue-400 bg-blue-50 p-2 text-sm">
            <span className="font-medium">Recommended action: </span>{p.recommendedNextAction}
          </div>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href={`/students/${p.studentId}`}>
            <Button variant="outline" size="sm" data-testid={`button-view-student-${p.id}`}><Eye className="h-3 w-3 mr-1" /> View Student</Button>
          </Link>
          <Button variant="outline" size="sm" disabled={busy || !!p.createdInsightId} onClick={() => onCreateInsight(p.id)} data-testid={`button-create-insight-${p.id}`}>
            <Lightbulb className="h-3 w-3 mr-1" /> {p.createdInsightId ? "Insight created" : "Create Insight"}
          </Button>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => onConfirm(p.id)} data-testid={`button-confirm-${p.id}`}>
            <CheckCircle2 className="h-3 w-3 mr-1" /> Confirm
          </Button>
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => onDismiss(p.id)} data-testid={`button-dismiss-${p.id}`}>
            <XCircle className="h-3 w-3 mr-1" /> Dismiss
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function StudentPulseAIPredictions() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [filter, setFilter] = useState<string>("all");

  const { data, isLoading } = useQuery<Dashboard>({ queryKey: ["/api/ai-pulse/predictions/dashboard"] });

  const generate = useMutation({
    mutationFn: async () => apiRequest("POST", "/api/ai-pulse/predictions/generate", {}),
    onSuccess: async (r: any) => {
      const j = await r.json();
      toast({ title: "Predictions generated", description: `${j.created} created · ${j.updated} updated · ${j.skipped} below threshold` });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/predictions/dashboard"] });
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message || "Could not generate predictions", variant: "destructive" }),
  });

  const action = useMutation({
    mutationFn: async ({ id, kind }: { id: string; kind: "confirm" | "dismiss" | "create-insight" }) => apiRequest("POST", `/api/ai-pulse/predictions/${id}/${kind}`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/ai-pulse/predictions/dashboard"] }),
    onError: (e: any) => toast({ title: "Action failed", description: e?.message || "Could not update prediction", variant: "destructive" }),
  });

  const totals = data?.totals;
  const predictions = (data?.predictions || []).filter((p) => filter === "all" || p.predictionType === filter);

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2"><Sparkles className="h-6 w-6 text-blue-600" /> Student Pulse AI Predictions</h1>
            <p className="text-sm text-muted-foreground">Pattern-based predictions across your active students. Recommendations only — never auto-actioned.</p>
          </div>
          <Button onClick={() => generate.mutate()} disabled={generate.isPending} data-testid="button-generate-predictions">
            {generate.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            Generate Predictions
          </Button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
              <StatCard label="Active" value={totals?.active || 0} testid="stat-active" />
              <StatCard label="Likely Dropout" value={totals?.likelyDropout || 0} testid="stat-dropout" />
              <StatCard label="Likely Upgrade" value={totals?.likelyUpgrade || 0} testid="stat-upgrade" />
              <StatCard label="Referral Opps" value={totals?.referralOpportunity || 0} testid="stat-referral" />
              <StatCard label="Awaiting Review" value={totals?.awaitingReview || 0} testid="stat-awaiting" />
              <StatCard label="Attendance Decline" value={totals?.attendanceDecline || 0} testid="stat-att-decline" />
              <StatCard label="Likely Recovery" value={totals?.likelyRecovery || 0} testid="stat-recovery" />
              <StatCard label="Grading Delay Risk" value={totals?.gradingDelayRisk || 0} testid="stat-grading-delay" />
              <StatCard label="Engagement Drop" value={totals?.engagementDrop || 0} testid="stat-engagement-drop" />
            </div>

            <div className="flex flex-wrap gap-2">
              {["all", ...Object.keys(TYPE_LABELS)].map((t) => (
                <Button key={t} size="sm" variant={filter === t ? "default" : "outline"} onClick={() => setFilter(t)} data-testid={`button-filter-${t}`}>
                  {t === "all" ? "All" : TYPE_LABELS[t]}
                </Button>
              ))}
            </div>

            {predictions.length === 0 ? (
              <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No active predictions yet. Click "Generate Predictions" to run a fresh scan.</CardContent></Card>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {predictions.map((p) => (
                  <PredictionCard
                    key={p.id}
                    p={p}
                    busy={action.isPending}
                    onCreateInsight={(id) => action.mutate({ id, kind: "create-insight" })}
                    onConfirm={(id) => action.mutate({ id, kind: "confirm" })}
                    onDismiss={(id) => action.mutate({ id, kind: "dismiss" })}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}

function StatCard({ label, value, testid }: { label: string; value: number; testid: string }) {
  return (
    <Card data-testid={testid}>
      <CardContent className="p-4">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-2xl font-semibold">{value}</div>
      </CardContent>
    </Card>
  );
}
