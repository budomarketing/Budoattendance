import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sparkles, AlertOctagon, AlertTriangle, CheckCircle2, TrendingUp, Activity, Calendar } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";

interface PulseSummary {
  mode: string;
  role: string;
  score: {
    retentionRiskScore: number;
    riskLevel: "red" | "amber" | "green";
    momentumScore: number;
    upgradeOpportunityScore: number | null;
    engagementScore: number;
    summary: string | null;
    calculatedAt: string | null;
  } | null;
  lastInsight: { id: string; title: string; insightType: string; priority: string; createdAt: string | null } | null;
  lastRecommendedAction: { id: string; actionType: string; status: string; message: string } | null;
  lastAttendanceDate: string | null;
  currentAiStatus: string;
}

const RISK_BADGE: Record<string, string> = {
  red: "bg-red-600 text-white",
  amber: "bg-amber-500 text-white",
  green: "bg-green-600 text-white",
};

export function StudentPulseSummary({ studentId }: { studentId: string }) {
  const { data, isLoading } = useQuery<PulseSummary>({
    queryKey: ["/api/ai-pulse/students", studentId, "pulse-summary"],
    queryFn: async () => (await apiRequest("GET", `/api/ai-pulse/students/${studentId}/pulse-summary`)).json(),
  });

  if (isLoading || !data) return null;

  const s = data.score;

  return (
    <Card data-testid="card-pulse-summary">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-purple-500" />
          Student Pulse Summary
        </CardTitle>
        <CardDescription className="text-xs">
          Mode: <Badge variant="secondary" className="ml-1">{data.currentAiStatus}</Badge>
          {s?.calculatedAt && <span className="ml-2 text-muted-foreground">Updated {format(new Date(s.calculatedAt), "PP")}</span>}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {!s ? (
          <p className="text-muted-foreground" data-testid="text-no-score">No AI score calculated yet for this student.</p>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Risk level</span>
              <Badge className={RISK_BADGE[s.riskLevel] || ""} data-testid="badge-risk-level">
                {s.riskLevel === "red" && <AlertOctagon className="w-3 h-3 mr-1" />}
                {s.riskLevel === "amber" && <AlertTriangle className="w-3 h-3 mr-1" />}
                {s.riskLevel === "green" && <CheckCircle2 className="w-3 h-3 mr-1" />}
                {s.riskLevel.toUpperCase()}
              </Badge>
            </div>
            <ScoreRow label="Retention risk" value={s.retentionRiskScore} testId="score-retention" />
            <ScoreRow label="Momentum" value={s.momentumScore} icon={<TrendingUp className="w-3 h-3" />} testId="score-momentum" />
            {s.upgradeOpportunityScore !== null && (
              <ScoreRow label="Upgrade opportunity" value={s.upgradeOpportunityScore} testId="score-upgrade" />
            )}
            <ScoreRow label="Engagement" value={s.engagementScore} icon={<Activity className="w-3 h-3" />} testId="score-engagement" />
            {s.summary && <p className="text-muted-foreground italic mt-1" data-testid="text-summary">{s.summary}</p>}
          </>
        )}

        <div className="border-t pt-3 space-y-2">
          {data.lastInsight ? (
            <div data-testid="row-last-insight">
              <p className="text-muted-foreground">Last AI Insight</p>
              <p className="font-medium">{data.lastInsight.title}</p>
              <p className="text-muted-foreground text-[10px]">
                {data.lastInsight.priority} · {data.lastInsight.insightType}
                {data.lastInsight.createdAt && ` · ${format(new Date(data.lastInsight.createdAt), "PP")}`}
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground" data-testid="text-no-insight">No AI insights yet.</p>
          )}

          {data.lastRecommendedAction && (
            <div data-testid="row-last-action">
              <p className="text-muted-foreground">Last Recommended Action</p>
              <p className="font-medium">{data.lastRecommendedAction.actionType.replace(/_/g, " ")}</p>
              <p className="text-muted-foreground text-[10px]">Status: {data.lastRecommendedAction.status}</p>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground flex items-center gap-1"><Calendar className="w-3 h-3" /> Last attended</span>
            <span data-testid="text-last-attendance">
              {data.lastAttendanceDate ? format(new Date(data.lastAttendanceDate), "PP") : "Never"}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ScoreRow({ label, value, icon, testId }: { label: string; value: number; icon?: React.ReactNode; testId?: string }) {
  return (
    <div className="flex items-center justify-between" data-testid={testId}>
      <span className="text-muted-foreground flex items-center gap-1">{icon}{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}
