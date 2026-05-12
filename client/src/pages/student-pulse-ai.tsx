import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sparkles, AlertTriangle, TrendingUp, Trophy, GraduationCap, Activity, Loader2, Eye, ScanSearch, Power } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface AiSettings {
  id: string;
  userId: string;
  mode: "off" | "watch" | "suggest";
  lastScanAt: string | null;
}

interface DashboardSummary {
  mode: "off" | "watch" | "suggest";
  lastScanAt: string | null;
  totalActive: number;
  highPriority: number;
  studentsAtRisk: number;
  upgradeOpportunities: number;
  celebrationMoments: number;
  gradingReady: number;
}

interface Insight {
  id: string;
  studentId: string;
  studentName: string;
  insightType: string;
  priority: "low" | "medium" | "high" | "urgent";
  confidenceScore: number;
  title: string;
  explanation: string;
  recommendedAction: string;
  status: "new" | "approved" | "ignored" | "completed";
  createdAt: string;
}

interface ActivityLog {
  id: string;
  studentId: string | null;
  insightId: string | null;
  action: string;
  details: string | null;
  createdBy: string | null;
  createdAt: string;
}

const PRIORITY_STYLES: Record<string, string> = {
  urgent: "bg-red-600 text-white",
  high: "bg-red-500 text-white",
  medium: "bg-amber-500 text-white",
  low: "bg-blue-500 text-white",
};

const INSIGHT_TYPE_LABELS: Record<string, string> = {
  attendance_risk: "Attendance Risk",
  missed_class_warning: "Missed Class",
  grading_ready: "Grading Ready",
  upgrade_opportunity: "Upgrade Opportunity",
  payment_risk: "Payment Risk",
  celebration_moment: "Celebration",
  parent_engagement_needed: "Parent Engagement",
};

export default function StudentPulseAI() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("new");

  const { data: settings } = useQuery<AiSettings>({
    queryKey: ["/api/ai-pulse/settings"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/ai-pulse/settings");
      return res.json();
    },
  });

  const { data: dashboard } = useQuery<DashboardSummary>({
    queryKey: ["/api/ai-pulse/dashboard"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/ai-pulse/dashboard");
      return res.json();
    },
  });

  const { data: insights = [], isLoading: insightsLoading } = useQuery<Insight[]>({
    queryKey: ["/api/ai-pulse/insights", statusFilter],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/ai-pulse/insights?status=${statusFilter}`);
      return res.json();
    },
  });

  const { data: activityLog = [] } = useQuery<ActivityLog[]>({
    queryKey: ["/api/ai-pulse/activity-log"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/ai-pulse/activity-log?limit=100");
      return res.json();
    },
  });

  const mode = settings?.mode || "off";
  const isWatch = mode === "watch";
  const isSuggest = mode === "suggest";
  const isOff = mode === "off";

  const setModeMutation = useMutation({
    mutationFn: async (newMode: string) => {
      const res = await apiRequest("PATCH", "/api/ai-pulse/settings", { mode: newMode });
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "AI Mode Updated", description: `Student Pulse AI is now in ${data.mode.toUpperCase()} mode.` });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/activity-log"] });
    },
    onError: (e: any) => toast({ title: "Error", description: e?.message || "Failed to change mode", variant: "destructive" }),
  });

  const scanMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/ai-pulse/scan");
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Scan Complete",
        description: `Reviewed ${data.scanned} students. ${data.createdInsightIds?.length || 0} new insight(s) created.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/insights"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/activity-log"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/settings"] });
    },
    onError: (e: any) => toast({ title: "Scan Failed", description: e?.message || "Failed to run scan", variant: "destructive" }),
  });

  const updateInsightMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await apiRequest("PATCH", `/api/ai-pulse/insights/${id}`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/insights"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/activity-log"] });
    },
  });

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2" data-testid="text-page-title">
              <Sparkles className="h-7 w-7 text-purple-500" />
              Student Pulse AI
            </h1>
            <p className="text-muted-foreground mt-1">
              AI-powered insights to protect retention, spot risk early, and trigger the right follow-up actions.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex flex-col items-end">
              <span className="text-xs text-muted-foreground">Current Mode</span>
              <Select value={mode} onValueChange={(v) => setModeMutation.mutate(v)} disabled={setModeMutation.isPending}>
                <SelectTrigger className="w-40" data-testid="select-ai-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="off" data-testid="option-mode-off">
                    <span className="flex items-center gap-2"><Power className="h-3 w-3" /> Off</span>
                  </SelectItem>
                  <SelectItem value="watch" data-testid="option-mode-watch">
                    <span className="flex items-center gap-2"><Eye className="h-3 w-3" /> Watch</span>
                  </SelectItem>
                  <SelectItem value="suggest" data-testid="option-mode-suggest">
                    <span className="flex items-center gap-2"><Sparkles className="h-3 w-3" /> Suggest</span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={() => scanMutation.mutate()}
              disabled={isOff || scanMutation.isPending}
              data-testid="button-run-scan"
            >
              {scanMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ScanSearch className="h-4 w-4 mr-2" />}
              Run Scan Now
            </Button>
          </div>
        </div>

        {isOff && (
          <Card className="border-muted bg-muted/30">
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground" data-testid="text-mode-banner-off">
                <Power className="inline h-4 w-4 mr-1" />
                Student Pulse AI is currently <strong>OFF</strong>. Switch to <strong>Watch</strong> or <strong>Suggest</strong> mode to start receiving insights.
              </p>
            </CardContent>
          </Card>
        )}
        {isWatch && (
          <Card className="border-blue-200 bg-blue-50 dark:bg-blue-950/30">
            <CardContent className="pt-6">
              <p className="text-sm" data-testid="text-mode-banner-watch">
                <Eye className="inline h-4 w-4 mr-1" />
                <strong>Watch Mode:</strong> AI is observing and recommending only. No messages or automations will be sent.
              </p>
            </CardContent>
          </Card>
        )}
        {isSuggest && (
          <Card className="border-purple-200 bg-purple-50 dark:bg-purple-950/30">
            <CardContent className="pt-6">
              <p className="text-sm" data-testid="text-mode-banner-suggest">
                <Sparkles className="inline h-4 w-4 mr-1" />
                <strong>Suggest Mode:</strong> AI prepares suggestions for your review. Nothing is sent automatically — every action requires your approval.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard label="Active Insights" value={dashboard?.totalActive ?? 0} icon={Activity} testid="stat-total-active" />
          <StatCard label="High Priority" value={dashboard?.highPriority ?? 0} icon={AlertTriangle} testid="stat-high-priority" colorClass="text-red-500" />
          <StatCard label="Students at Risk" value={dashboard?.studentsAtRisk ?? 0} icon={AlertTriangle} testid="stat-students-at-risk" colorClass="text-amber-500" />
          <StatCard label="Upgrade Opps" value={dashboard?.upgradeOpportunities ?? 0} icon={TrendingUp} testid="stat-upgrade-opps" colorClass="text-emerald-500" />
          <StatCard label="Celebrations" value={dashboard?.celebrationMoments ?? 0} icon={Trophy} testid="stat-celebrations" colorClass="text-yellow-500" />
          <StatCard label="Grading Ready" value={dashboard?.gradingReady ?? 0} icon={GraduationCap} testid="stat-grading-ready" colorClass="text-purple-500" />
        </div>

        {dashboard?.lastScanAt && (
          <p className="text-xs text-muted-foreground" data-testid="text-last-scan">
            Last scan: {format(new Date(dashboard.lastScanAt), "PPp")}
          </p>
        )}

        <Tabs defaultValue="insights">
          <TabsList>
            <TabsTrigger value="insights" data-testid="tab-insights">Insights</TabsTrigger>
            <TabsTrigger value="activity" data-testid="tab-activity">Activity Log</TabsTrigger>
          </TabsList>

          <TabsContent value="insights" className="mt-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Insights</CardTitle>
                    <CardDescription>Every insight includes a "Why this was flagged" explanation.</CardDescription>
                  </div>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-40" data-testid="select-status-filter">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="new">New</SelectItem>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="ignored">Ignored</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                {insightsLoading ? (
                  <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
                ) : insights.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-no-insights">
                    No {statusFilter} insights. {isOff ? "Switch on the AI to start scanning." : "Try running a scan."}
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead>Confidence</TableHead>
                        <TableHead>Why & Recommended Action</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {insights.map((i) => (
                        <TableRow key={i.id} data-testid={`row-insight-${i.id}`}>
                          <TableCell className="font-medium" data-testid={`text-student-name-${i.id}`}>{i.studentName}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{INSIGHT_TYPE_LABELS[i.insightType] || i.insightType}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge className={PRIORITY_STYLES[i.priority] || "bg-gray-500"}>{i.priority}</Badge>
                          </TableCell>
                          <TableCell data-testid={`text-confidence-${i.id}`}>{i.confidenceScore}%</TableCell>
                          <TableCell className="max-w-md">
                            <p className="text-sm font-medium" data-testid={`text-title-${i.id}`}>{i.title}</p>
                            <p className="text-xs text-muted-foreground mt-1">{i.explanation}</p>
                            <p className="text-xs mt-1"><strong>Recommended:</strong> {i.recommendedAction}</p>
                          </TableCell>
                          <TableCell className="text-right">
                            {i.status === "new" && (
                              <div className="flex flex-col gap-1 items-end">
                                {isSuggest && (
                                  <Button
                                    size="sm"
                                    variant="default"
                                    onClick={() => updateInsightMutation.mutate({ id: i.id, status: "approved" })}
                                    disabled={updateInsightMutation.isPending}
                                    data-testid={`button-approve-${i.id}`}
                                  >
                                    Approve
                                  </Button>
                                )}
                                {isWatch && (
                                  <span className="text-[11px] text-muted-foreground italic">Watch mode — no actions available</span>
                                )}
                                <div className="flex gap-1">
                                  <Button size="sm" variant="outline" onClick={() => updateInsightMutation.mutate({ id: i.id, status: "completed" })} data-testid={`button-complete-${i.id}`}>Mark Complete</Button>
                                  <Button size="sm" variant="ghost" onClick={() => updateInsightMutation.mutate({ id: i.id, status: "ignored" })} data-testid={`button-ignore-${i.id}`}>Ignore</Button>
                                </div>
                              </div>
                            )}
                            {i.status !== "new" && <span className="text-xs text-muted-foreground capitalize">{i.status}</span>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="activity" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Activity Log</CardTitle>
                <CardDescription>Audit trail of every AI insight created and every owner action taken.</CardDescription>
              </CardHeader>
              <CardContent>
                {activityLog.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No activity yet.</p>
                ) : (
                  <div className="space-y-2">
                    {activityLog.map((log) => (
                      <div key={log.id} className="flex items-start gap-3 border-b pb-2 last:border-0" data-testid={`row-activity-${log.id}`}>
                        <Badge variant="outline" className="shrink-0">{log.action.replace(/_/g, " ")}</Badge>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm">{log.details || "—"}</p>
                          <p className="text-xs text-muted-foreground">
                            {log.createdAt ? format(new Date(log.createdAt), "PPp") : ""}
                            {log.createdBy ? " · by user" : " · by AI"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}

function StatCard({ label, value, icon: Icon, testid, colorClass }: { label: string; value: number; icon: any; testid: string; colorClass?: string }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-2xl font-bold" data-testid={testid}>{value}</p>
          </div>
          <Icon className={`h-5 w-5 ${colorClass || "text-muted-foreground"}`} />
        </div>
      </CardContent>
    </Card>
  );
}
