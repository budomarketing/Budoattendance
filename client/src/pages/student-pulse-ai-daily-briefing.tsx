import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowLeft, Loader2, Sparkles, Newspaper, AlertTriangle, AlertOctagon, TrendingUp, Trophy, GraduationCap, Eye, RefreshCw, ListChecks, Clock, X } from "lucide-react";
import { format } from "date-fns";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface BriefingPriority {
  studentId: string;
  studentName: string;
  insightId: string | null;
  issue: string;
  insightType: string;
  priorityLevel: string;
  confidenceScore: number;
  recommendedAction: string;
}

interface DailyBriefing {
  id: string;
  briefingDate: string;
  totalStudentsChecked: number;
  redRiskCount: number;
  amberRiskCount: number;
  greenCount: number;
  missedClassWarnings: number;
  attendanceRiskAlerts: number;
  upgradeOpportunities: number;
  gradingReadyStudents: number;
  celebrationMoments: number;
  paymentRiskAlerts: number;
  parentEngagementAlerts: number;
  automationEventsAwaiting: number;
  failedEventsCount: number;
  suggestionsAwaitingApproval: number;
  summaryText: string | null;
  summaryGenerator: string;
  mode: string;
  topPriorities: BriefingPriority[];
  recommendedActions: string[];
  createdAt: string;
  updatedAt: string;
}

interface AiSettings { mode: "off" | "watch" | "suggest" }

const PRIORITY_BADGE: Record<string, string> = {
  urgent: "bg-red-600 text-white",
  high: "bg-red-500 text-white",
  medium: "bg-amber-500 text-white",
  low: "bg-blue-500 text-white",
};

export default function StudentPulseAIDailyBriefing() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, setLocation] = useLocation();
  const [historyOpen, setHistoryOpen] = useState<DailyBriefing | null>(null);

  const { data: settings } = useQuery<AiSettings>({
    queryKey: ["/api/ai-pulse/settings"],
    queryFn: async () => (await apiRequest("GET", "/api/ai-pulse/settings")).json(),
  });

  const { data: today, isLoading: loadingToday } = useQuery<DailyBriefing | null>({
    queryKey: ["/api/ai-pulse/daily-briefing/today"],
    queryFn: async () => (await apiRequest("GET", "/api/ai-pulse/daily-briefing/today")).json(),
  });

  const { data: history = [] } = useQuery<DailyBriefing[]>({
    queryKey: ["/api/ai-pulse/daily-briefing/history"],
    queryFn: async () => (await apiRequest("GET", "/api/ai-pulse/daily-briefing/history?limit=30")).json(),
  });

  const generateMutation = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/ai-pulse/daily-briefing/generate")).json(),
    onSuccess: () => {
      toast({ title: "Briefing generated", description: "Today's briefing is ready." });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/daily-briefing/today"] });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/daily-briefing/history"] });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/dashboard"] });
    },
    onError: (e: any) => toast({ title: "Could not generate briefing", description: e?.message, variant: "destructive" }),
  });

  const isOff = settings?.mode === "off";
  const isWatch = settings?.mode === "watch";

  return (
    <Layout>
      <div className="space-y-6 max-w-7xl">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <Link href="/student-pulse-ai">
              <Button variant="ghost" size="sm" className="mb-2" data-testid="link-back">
                <ArrowLeft className="h-4 w-4 mr-1" /> Back to Student Pulse AI
              </Button>
            </Link>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <Newspaper className="h-7 w-7 text-purple-500" />
              Daily Briefing
            </h1>
            <p className="text-muted-foreground mt-1">
              A simple daily summary of what's happening across your students. Internal only — never sent to parents or students.
            </p>
          </div>
          <Button
            onClick={() => generateMutation.mutate()}
            disabled={generateMutation.isPending || isOff}
            data-testid="button-generate-briefing"
          >
            {generateMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            Generate Today's Briefing
          </Button>
        </div>

        {isOff && (
          <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/20">
            <CardContent className="py-4 flex items-start gap-3">
              <AlertOctagon className="h-5 w-5 text-amber-600 mt-0.5" />
              <p className="text-sm" data-testid="text-off-warning">
                Student Pulse AI is currently turned off. Turn on Watch or Suggest mode in Settings to generate a briefing.
              </p>
            </CardContent>
          </Card>
        )}

        {loadingToday ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : !today ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground" data-testid="text-no-briefing">
              No briefing generated yet today. Click "Generate Today's Briefing" to create one.
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-purple-500" /> Today's Summary
                    </CardTitle>
                    <CardDescription>
                      {format(new Date(today.briefingDate), "EEEE, MMMM d")} · Mode: <Badge variant="secondary" className="ml-1">{today.mode}</Badge>
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="text-xs">{today.summaryGenerator === "openai" ? "AI summary" : "Template summary"}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-base leading-relaxed" data-testid="text-summary">{today.summaryText}</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
                  <Stat label="Students checked" value={today.totalStudentsChecked} testId="stat-total" />
                  <Stat label="Red risk" value={today.redRiskCount} icon={<AlertOctagon className="h-4 w-4 text-red-600" />} testId="stat-red" />
                  <Stat label="Amber risk" value={today.amberRiskCount} icon={<AlertTriangle className="h-4 w-4 text-amber-500" />} testId="stat-amber" />
                  <Stat label="Healthy (green)" value={today.greenCount} testId="stat-green" />
                  <Stat label="Missed class warnings" value={today.missedClassWarnings} testId="stat-missed" />
                  <Stat label="Attendance alerts" value={today.attendanceRiskAlerts} testId="stat-attendance" />
                  <Stat label="Upgrade opportunities" value={today.upgradeOpportunities} icon={<TrendingUp className="h-4 w-4 text-emerald-600" />} testId="stat-upgrade" />
                  <Stat label="Grading ready" value={today.gradingReadyStudents} icon={<GraduationCap className="h-4 w-4 text-blue-600" />} testId="stat-grading" />
                  <Stat label="Celebration moments" value={today.celebrationMoments} icon={<Trophy className="h-4 w-4 text-yellow-500" />} testId="stat-celebrations" />
                  <Stat label="Payment risks" value={today.paymentRiskAlerts} testId="stat-payment" />
                  <Stat label="Parent engagement" value={today.parentEngagementAlerts} testId="stat-parent" />
                  <Stat label="Automations awaiting" value={today.automationEventsAwaiting} testId="stat-automations" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2"><ListChecks className="h-5 w-5" /> Top Priorities</CardTitle>
                <CardDescription>Up to 5 students who need your attention first.</CardDescription>
              </CardHeader>
              <CardContent>
                {today.topPriorities.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4" data-testid="text-no-priorities">No priorities right now — looking great.</p>
                ) : (
                  <div className="space-y-3">
                    {today.topPriorities.map((p, idx) => (
                      <div key={`${p.studentId}-${p.insightId || idx}`} className="border rounded-lg p-4" data-testid={`priority-${idx}`}>
                        <div className="flex items-start justify-between flex-wrap gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm text-muted-foreground">#{idx + 1}</span>
                              <h4 className="font-semibold" data-testid={`priority-name-${idx}`}>{p.studentName}</h4>
                              <Badge className={PRIORITY_BADGE[p.priorityLevel] || ""}>{p.priorityLevel}</Badge>
                              <Badge variant="outline">Confidence {p.confidenceScore}%</Badge>
                            </div>
                            <p className="text-sm mt-2"><span className="font-medium">Issue:</span> {p.issue}</p>
                            <p className="text-sm text-muted-foreground mt-1"><span className="font-medium">Recommended next action:</span> {p.recommendedAction}</p>
                          </div>
                          {!isWatch && (
                            <div className="flex gap-2">
                              <Button size="sm" variant="outline" onClick={() => setLocation(`/students/${p.studentId}`)} data-testid={`button-view-student-${idx}`}>
                                <Eye className="h-3 w-3 mr-1" /> View Student
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => setLocation(`/student-pulse-ai`)} data-testid={`button-view-insight-${idx}`}>
                                View Insight
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {today.recommendedActions.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Recommended Actions</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc pl-5 space-y-1 text-sm">
                    {today.recommendedActions.map((a, i) => <li key={i} data-testid={`action-${i}`}>{a}</li>)}
                  </ul>
                </CardContent>
              </Card>
            )}

            {!isWatch && (today.suggestionsAwaitingApproval > 0 || today.automationEventsAwaiting > 0 || today.failedEventsCount > 0) && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Awaiting You</CardTitle>
                  <CardDescription>Items needing your review or attention.</CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {today.suggestionsAwaitingApproval > 0 && (
                    <Link href="/student-pulse-ai/suggested-messages">
                      <div className="border rounded-lg p-4 hover:bg-muted/40 cursor-pointer" data-testid="card-link-suggestions">
                        <p className="text-xs text-muted-foreground">Suggested messages awaiting approval</p>
                        <p className="text-2xl font-bold mt-1">{today.suggestionsAwaitingApproval}</p>
                        <p className="text-xs text-purple-600 mt-2">Review messages →</p>
                      </div>
                    </Link>
                  )}
                  {today.automationEventsAwaiting > 0 && (
                    <Link href="/student-pulse-ai/automation-queue">
                      <div className="border rounded-lg p-4 hover:bg-muted/40 cursor-pointer" data-testid="card-link-automations">
                        <p className="text-xs text-muted-foreground">Automation events waiting</p>
                        <p className="text-2xl font-bold mt-1">{today.automationEventsAwaiting}</p>
                        <p className="text-xs text-purple-600 mt-2">View queue →</p>
                      </div>
                    </Link>
                  )}
                  {today.failedEventsCount > 0 && (
                    <Link href="/student-pulse-ai/automation-queue">
                      <div className="border rounded-lg p-4 hover:bg-muted/40 cursor-pointer border-red-200" data-testid="card-link-failed">
                        <p className="text-xs text-muted-foreground">Failed events needing attention</p>
                        <p className="text-2xl font-bold mt-1 text-red-600">{today.failedEventsCount}</p>
                        <p className="text-xs text-red-600 mt-2">Investigate →</p>
                      </div>
                    </Link>
                  )}
                </CardContent>
              </Card>
            )}
          </>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><Clock className="h-5 w-5" /> Briefing History</CardTitle>
            <CardDescription>Your past 30 daily briefings.</CardDescription>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6" data-testid="text-no-history">No previous briefings yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Summary</TableHead>
                    <TableHead className="text-right">Red</TableHead>
                    <TableHead className="text-right">Upgrades</TableHead>
                    <TableHead className="text-right">Awaiting</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((b) => (
                    <TableRow key={b.id} data-testid={`row-history-${b.id}`}>
                      <TableCell className="whitespace-nowrap">{format(new Date(b.briefingDate), "PP")}</TableCell>
                      <TableCell className="max-w-md truncate">{b.summaryText}</TableCell>
                      <TableCell className="text-right">{b.redRiskCount}</TableCell>
                      <TableCell className="text-right">{b.upgradeOpportunities}</TableCell>
                      <TableCell className="text-right">{b.suggestionsAwaitingApproval}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => setHistoryOpen(b)} data-testid={`button-view-history-${b.id}`}>
                          <Eye className="h-3 w-3 mr-1" /> View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Dialog open={!!historyOpen} onOpenChange={(o) => !o && setHistoryOpen(null)}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Briefing — {historyOpen && format(new Date(historyOpen.briefingDate), "PPP")}</DialogTitle>
              <DialogDescription>Mode: {historyOpen?.mode}</DialogDescription>
            </DialogHeader>
            {historyOpen && (
              <div className="space-y-4">
                <p className="text-sm" data-testid="text-history-summary">{historyOpen.summaryText}</p>
                <div className="grid grid-cols-3 gap-3">
                  <Stat label="Students checked" value={historyOpen.totalStudentsChecked} />
                  <Stat label="Red" value={historyOpen.redRiskCount} />
                  <Stat label="Amber" value={historyOpen.amberRiskCount} />
                  <Stat label="Celebrations" value={historyOpen.celebrationMoments} />
                  <Stat label="Upgrade opps" value={historyOpen.upgradeOpportunities} />
                  <Stat label="Grading ready" value={historyOpen.gradingReadyStudents} />
                </div>
                {historyOpen.topPriorities.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-2">Top priorities</h4>
                    <ul className="space-y-2 text-sm">
                      {historyOpen.topPriorities.map((p, i) => (
                        <li key={i}>
                          <span className="font-medium">{p.studentName}</span> — {p.issue}
                          <Badge className={`ml-2 ${PRIORITY_BADGE[p.priorityLevel] || ""}`}>{p.priorityLevel}</Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="flex justify-end">
                  <Button variant="outline" onClick={() => setHistoryOpen(null)}><X className="h-3 w-3 mr-1" /> Close</Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}

function Stat({ label, value, icon, testId }: { label: string; value: number; icon?: React.ReactNode; testId?: string }) {
  return (
    <div className="border rounded-lg p-3" data-testid={testId}>
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">{label}</p>
        {icon}
      </div>
      <p className="text-2xl font-bold mt-1">{value}</p>
    </div>
  );
}
