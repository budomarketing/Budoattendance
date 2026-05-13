import { useState, useMemo } from "react";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Sparkles, AlertTriangle, TrendingUp, Trophy, GraduationCap, Activity,
  Loader2, Eye, ScanSearch, Power, Filter, X, ClipboardList, Gauge, RefreshCw,
  Newspaper,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Link } from "wouter";
import { Settings as SettingsIcon, ListChecks, AlertOctagon } from "lucide-react";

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
  draftAutomationCount?: number;
  failedTestEventCount?: number;
  activeMappings?: number;
  disabledMappings?: number;
  eventsBelowConfidence?: number;
  eventsNoMapping?: number;
  messagesAwaitingApproval?: number;
  messagesApproved?: number;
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
  ignoreReason?: string | null;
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

interface InsightDetail {
  insight: Insight;
  student: { id: string; firstName: string; lastName: string; status: string; attendanceRate: number; lastPromotedAt: string | null };
  belt: { id: string; name: string; color?: string } | null;
  programmes: { id: string; name: string }[];
  lastAttendanceDate: string | null;
  attendanceLast30Days: number;
  recentAttendance: { date: string; status: string }[];
  suggestion: {
    id: string;
    actionType: string;
    suggestedMessage: string | null;
    internalNote: string | null;
    approvalStatus: string;
  } | null;
  tasks: { id: string; title: string; status: string; priority: string; createdAt: string }[];
}

interface StudentTask {
  id: string;
  studentId: string;
  studentName: string;
  insightId: string | null;
  title: string;
  description: string | null;
  priority: string;
  status: "open" | "in_progress" | "completed";
  createdAt: string;
}

interface Programme { id: string; name: string }

interface ScoreRow {
  id: string;
  studentId: string;
  studentName: string;
  retentionRiskScore: number;
  momentumScore: number;
  upgradeOpportunityScore: number;
  engagementScore: number;
  riskLevel: "green" | "amber" | "red";
  summary: string | null;
  calculatedAt: string | null;
}

interface ScoreSummary {
  totalScored: number;
  red: number;
  amber: number;
  green: number;
  topUpgrade: ScoreRow[];
  topMomentum: ScoreRow[];
}

interface ScoreDetail {
  score: ScoreRow & { summary: string | null };
  student: { id: string; firstName: string; lastName: string; status: string };
  attendanceLast30Days: number;
  recentAttendance: { date: string; status: string }[];
  recommendedAction: string;
  relatedInsights: { id: string; title: string; insightType: string; priority: string; status: string }[];
}

const RISK_BADGE: Record<string, string> = {
  red: "bg-red-600 text-white",
  amber: "bg-amber-500 text-white",
  green: "bg-emerald-600 text-white",
};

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

const QUICK_TABS = [
  { key: "all", label: "All Active", insightType: "", status: "new" },
  { key: "at_risk", label: "At Risk", insightType: "attendance_risk", status: "new" },
  { key: "missed", label: "Missed Classes", insightType: "missed_class_warning", status: "new" },
  { key: "grading", label: "Grading Ready", insightType: "grading_ready", status: "new" },
  { key: "upgrade", label: "Upgrade Opps", insightType: "upgrade_opportunity", status: "new" },
  { key: "celebration", label: "Celebrations", insightType: "celebration_moment", status: "new" },
  { key: "completed", label: "Completed", insightType: "", status: "completed" },
];

export default function StudentPulseAI() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<string>("all");
  const [selectedInsightId, setSelectedInsightId] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    priority: "any",
    minConfidence: "",
    maxConfidence: "",
    programmeId: "any",
    sinceDate: "",
  });
  const [showFilters, setShowFilters] = useState(false);

  const { data: settings } = useQuery<AiSettings>({
    queryKey: ["/api/ai-pulse/settings"],
    queryFn: async () => (await apiRequest("GET", "/api/ai-pulse/settings")).json(),
  });

  const { data: dashboard } = useQuery<DashboardSummary>({
    queryKey: ["/api/ai-pulse/dashboard"],
    queryFn: async () => (await apiRequest("GET", "/api/ai-pulse/dashboard")).json(),
  });

  const { data: programmesList = [] } = useQuery<Programme[]>({
    queryKey: ["/api/programmes"],
    queryFn: async () => (await apiRequest("GET", "/api/programmes")).json(),
  });

  const currentTab = QUICK_TABS.find((t) => t.key === activeTab) || QUICK_TABS[0];

  const insightsQueryKey = useMemo(() => {
    const params = new URLSearchParams();
    if (currentTab.status) params.set("status", currentTab.status);
    if (currentTab.insightType) params.set("insightType", currentTab.insightType);
    if (filters.priority !== "any") params.set("priority", filters.priority);
    if (filters.minConfidence) params.set("minConfidence", filters.minConfidence);
    if (filters.maxConfidence) params.set("maxConfidence", filters.maxConfidence);
    if (filters.programmeId !== "any") params.set("programmeId", filters.programmeId);
    if (filters.sinceDate) params.set("sinceDate", filters.sinceDate);
    return ["/api/ai-pulse/insights", params.toString()];
  }, [currentTab, filters]);

  const { data: insights = [], isLoading: insightsLoading } = useQuery<Insight[]>({
    queryKey: insightsQueryKey,
    queryFn: async () => (await apiRequest("GET", `/api/ai-pulse/insights?${insightsQueryKey[1]}`)).json(),
  });

  const { data: activityLog = [] } = useQuery<ActivityLog[]>({
    queryKey: ["/api/ai-pulse/activity-log"],
    queryFn: async () => (await apiRequest("GET", "/api/ai-pulse/activity-log?limit=200")).json(),
  });

  const { data: tasks = [] } = useQuery<StudentTask[]>({
    queryKey: ["/api/student-tasks"],
    queryFn: async () => (await apiRequest("GET", "/api/student-tasks")).json(),
  });

  const mode = settings?.mode || "off";
  const isWatch = mode === "watch";
  const isSuggest = mode === "suggest";
  const isOff = mode === "off";

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/insights"] });
    queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/activity-log"] });
    queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/settings"] });
    queryClient.invalidateQueries({ queryKey: ["/api/student-tasks"] });
    if (selectedInsightId) {
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/insights", selectedInsightId, "detail"] });
    }
  };

  const setModeMutation = useMutation({
    mutationFn: async (newMode: string) => (await apiRequest("PATCH", "/api/ai-pulse/settings", { mode: newMode })).json(),
    onSuccess: (data) => {
      toast({ title: "AI Mode Updated", description: `Student Pulse AI is now in ${String(data.mode).toUpperCase()} mode.` });
      invalidateAll();
    },
    onError: (e: any) => toast({ title: "Error", description: e?.message || "Failed to change mode", variant: "destructive" }),
  });

  const scanMutation = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/ai-pulse/scan")).json(),
    onSuccess: (data) => {
      toast({
        title: "Scan Complete",
        description: `Reviewed ${data.scanned} students. ${data.createdInsightIds?.length || 0} new insight(s) created.`,
      });
      invalidateAll();
    },
    onError: (e: any) => toast({ title: "Scan Failed", description: e?.message || "Failed to run scan", variant: "destructive" }),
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
              Spot retention risk early, celebrate wins, and surface ready-for-grading students.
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
                  <SelectItem value="off"><span className="flex items-center gap-2"><Power className="h-3 w-3" /> Off</span></SelectItem>
                  <SelectItem value="watch"><span className="flex items-center gap-2"><Eye className="h-3 w-3" /> Watch</span></SelectItem>
                  <SelectItem value="suggest"><span className="flex items-center gap-2"><Sparkles className="h-3 w-3" /> Suggest</span></SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={() => scanMutation.mutate()} disabled={isOff || scanMutation.isPending} data-testid="button-run-scan">
              {scanMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ScanSearch className="h-4 w-4 mr-2" />}
              Run Scan
            </Button>
            <Link href="/student-pulse-ai/settings">
              <Button variant="outline" data-testid="button-go-to-settings">
                <SettingsIcon className="h-4 w-4 mr-2" /> Settings
              </Button>
            </Link>
          </div>
        </div>

        {isOff && (
          <Card className="border-muted bg-muted/30">
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground" data-testid="text-mode-banner-off">
                <Power className="inline h-4 w-4 mr-1" />
                Student Pulse AI is currently <strong>OFF</strong>. Switch to Watch or Suggest mode to start receiving insights.
              </p>
            </CardContent>
          </Card>
        )}
        {isWatch && (
          <Card className="border-blue-200 bg-blue-50 dark:bg-blue-950/30">
            <CardContent className="pt-6">
              <p className="text-sm" data-testid="text-mode-banner-watch">
                <Eye className="inline h-4 w-4 mr-1" />
                <strong>Watch Mode (Preview Only):</strong> AI is observing and recommending only. <em>Approve, Edit, Ignore, and Mark Complete are disabled.</em> Switch to Suggest mode to take action.
              </p>
            </CardContent>
          </Card>
        )}
        {isSuggest && (
          <Card className="border-purple-200 bg-purple-50 dark:bg-purple-950/30">
            <CardContent className="pt-6">
              <p className="text-sm" data-testid="text-mode-banner-suggest">
                <Sparkles className="inline h-4 w-4 mr-1" />
                <strong>Suggest Mode:</strong> AI prepares actions for your review. Nothing is sent externally — every approval requires your click.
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

        {/* Phase 5: Automation tiles + links */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link href="/student-pulse-ai/automation-queue" className="block">
            <div className="border rounded-lg p-4 hover:bg-muted/40 transition-colors cursor-pointer h-full" data-testid="card-draft-automation">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Draft Automation Events</p>
                  <p className="text-2xl font-bold mt-1" data-testid="stat-draft-automation">{dashboard?.draftAutomationCount ?? 0}</p>
                </div>
                <ListChecks className="h-6 w-6 text-blue-500" />
              </div>
              <p className="text-xs text-blue-600 mt-2">View Automation Queue →</p>
            </div>
          </Link>
          <Link href="/student-pulse-ai/automation-queue?status=failed" className="block">
            <div className="border rounded-lg p-4 hover:bg-muted/40 transition-colors cursor-pointer h-full" data-testid="card-failed-test-events">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Failed Test Events</p>
                  <p className="text-2xl font-bold mt-1" data-testid="stat-failed-test-events">{dashboard?.failedTestEventCount ?? 0}</p>
                </div>
                <AlertOctagon className="h-6 w-6 text-red-500" />
              </div>
              <p className="text-xs text-red-600 mt-2">Review failures →</p>
            </div>
          </Link>
          <Link href="/student-pulse-ai/settings" className="block">
            <div className="border rounded-lg p-4 hover:bg-muted/40 transition-colors cursor-pointer h-full" data-testid="card-connections">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">External Connections</p>
                  <p className="text-sm font-medium mt-1">Configure providers</p>
                </div>
                <SettingsIcon className="h-6 w-6 text-purple-500" />
              </div>
              <p className="text-xs text-purple-600 mt-2">Open Settings →</p>
            </div>
          </Link>
          <Link href="/student-pulse-ai/automation-queue" className="block">
            <div className="border rounded-lg p-4 hover:bg-muted/40 transition-colors cursor-pointer h-full" data-testid="card-automation-queue-link">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Automation Queue</p>
                  <p className="text-sm font-medium mt-1">All prepared events</p>
                </div>
                <ListChecks className="h-6 w-6 text-emerald-500" />
              </div>
              <p className="text-xs text-emerald-600 mt-2">Open Queue →</p>
            </div>
          </Link>
        </div>

        {/* Phase 7: Workflow mapping tiles */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link href="/student-pulse-ai/workflow-mappings" className="block">
            <div className="border rounded-lg p-4 hover:bg-muted/40 transition-colors cursor-pointer h-full" data-testid="card-active-mappings">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Active Workflow Mappings</p>
                  <p className="text-2xl font-bold mt-1" data-testid="stat-active-mappings">{dashboard?.activeMappings ?? 0}</p>
                </div>
                <ListChecks className="h-6 w-6 text-emerald-500" />
              </div>
              <p className="text-xs text-emerald-600 mt-2">Manage mappings →</p>
            </div>
          </Link>
          <Link href="/student-pulse-ai/workflow-mappings" className="block">
            <div className="border rounded-lg p-4 hover:bg-muted/40 transition-colors cursor-pointer h-full" data-testid="card-disabled-mappings">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Disabled Mappings</p>
                  <p className="text-2xl font-bold mt-1" data-testid="stat-disabled-mappings">{dashboard?.disabledMappings ?? 0}</p>
                </div>
                <Power className="h-6 w-6 text-gray-500" />
              </div>
              <p className="text-xs text-gray-600 mt-2">Review disabled →</p>
            </div>
          </Link>
          <Link href="/student-pulse-ai/automation-queue" className="block">
            <div className="border rounded-lg p-4 hover:bg-muted/40 transition-colors cursor-pointer h-full" data-testid="card-below-confidence">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Events Below Confidence</p>
                  <p className="text-2xl font-bold mt-1" data-testid="stat-below-confidence">{dashboard?.eventsBelowConfidence ?? 0}</p>
                </div>
                <Gauge className="h-6 w-6 text-amber-500" />
              </div>
              <p className="text-xs text-amber-600 mt-2">View in Queue →</p>
            </div>
          </Link>
          <Link href="/student-pulse-ai/daily-briefing" className="block">
            <div className="border rounded-lg p-4 hover:bg-muted/40 transition-colors cursor-pointer h-full" data-testid="card-daily-briefing">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Today's Daily Briefing</p>
                  <p className="text-sm font-semibold mt-1" data-testid="text-briefing-status">Open daily summary</p>
                </div>
                <Newspaper className="h-6 w-6 text-purple-500" />
              </div>
              <p className="text-xs text-purple-600 mt-2">Generate &amp; view →</p>
            </div>
          </Link>
          <Link href="/student-pulse-ai/outcomes" className="block">
            <div className="border rounded-lg p-4 hover:bg-muted/40 transition-colors cursor-pointer h-full" data-testid="card-outcomes">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Outcome Tracking & Learning</p>
                  <p className="text-sm font-semibold mt-1" data-testid="text-outcomes-status">View intervention results</p>
                </div>
                <Sparkles className="h-6 w-6 text-emerald-500" />
              </div>
              <p className="text-xs text-emerald-600 mt-2">See what worked →</p>
            </div>
          </Link>
          <Link href="/student-pulse-ai/suggested-messages" className="block">
            <div className="border rounded-lg p-4 hover:bg-muted/40 transition-colors cursor-pointer h-full" data-testid="card-messages-awaiting">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Suggested Messages Awaiting Approval</p>
                  <p className="text-2xl font-bold mt-1" data-testid="stat-messages-awaiting">{dashboard?.messagesAwaitingApproval ?? 0}</p>
                </div>
                <Sparkles className="h-6 w-6 text-purple-500" />
              </div>
              <p className="text-xs text-purple-600 mt-2">Review messages →</p>
            </div>
          </Link>
          <Link href="/student-pulse-ai/automation-queue" className="block">
            <div className="border rounded-lg p-4 hover:bg-muted/40 transition-colors cursor-pointer h-full" data-testid="card-no-mapping">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Events with No Mapping</p>
                  <p className="text-2xl font-bold mt-1" data-testid="stat-no-mapping">{dashboard?.eventsNoMapping ?? 0}</p>
                </div>
                <AlertOctagon className="h-6 w-6 text-orange-500" />
              </div>
              <p className="text-xs text-orange-600 mt-2">Configure mappings →</p>
            </div>
          </Link>
        </div>

        {dashboard?.lastScanAt && (
          <p className="text-xs text-muted-foreground" data-testid="text-last-scan">
            Last scan: {format(new Date(dashboard.lastScanAt), "PPp")}
          </p>
        )}

        <Tabs defaultValue="insights">
          <TabsList>
            <TabsTrigger value="insights" data-testid="tab-insights">Insights</TabsTrigger>
            <TabsTrigger value="scores" data-testid="tab-scores">Scores</TabsTrigger>
            <TabsTrigger value="tasks" data-testid="tab-tasks">Tasks ({tasks.filter((t) => t.status !== "completed").length})</TabsTrigger>
            <TabsTrigger value="activity" data-testid="tab-activity">Activity Log</TabsTrigger>
          </TabsList>

          <TabsContent value="insights" className="mt-4 space-y-4">
            {/* Quick tabs */}
            <div className="flex flex-wrap gap-2" data-testid="quick-tabs">
              {QUICK_TABS.map((t) => (
                <Button
                  key={t.key}
                  size="sm"
                  variant={activeTab === t.key ? "default" : "outline"}
                  onClick={() => setActiveTab(t.key)}
                  data-testid={`quick-tab-${t.key}`}
                >
                  {t.label}
                </Button>
              ))}
              <Button size="sm" variant="ghost" onClick={() => setShowFilters((s) => !s)} data-testid="button-toggle-filters">
                <Filter className="h-3 w-3 mr-1" /> {showFilters ? "Hide" : "Show"} Filters
              </Button>
            </div>

            {showFilters && (
              <Card>
                <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-5 gap-3">
                  <div>
                    <Label className="text-xs">Priority</Label>
                    <Select value={filters.priority} onValueChange={(v) => setFilters({ ...filters, priority: v })}>
                      <SelectTrigger data-testid="filter-priority"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="any">Any</SelectItem>
                        <SelectItem value="urgent">Urgent</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="low">Low</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Min Confidence</Label>
                    <Input type="number" min={0} max={100} value={filters.minConfidence} onChange={(e) => setFilters({ ...filters, minConfidence: e.target.value })} data-testid="filter-min-confidence" />
                  </div>
                  <div>
                    <Label className="text-xs">Max Confidence</Label>
                    <Input type="number" min={0} max={100} value={filters.maxConfidence} onChange={(e) => setFilters({ ...filters, maxConfidence: e.target.value })} data-testid="filter-max-confidence" />
                  </div>
                  <div>
                    <Label className="text-xs">Programme</Label>
                    <Select value={filters.programmeId} onValueChange={(v) => setFilters({ ...filters, programmeId: v })}>
                      <SelectTrigger data-testid="filter-programme"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="any">Any</SelectItem>
                        {programmesList.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Created Since</Label>
                    <Input type="date" value={filters.sinceDate} onChange={(e) => setFilters({ ...filters, sinceDate: e.target.value })} data-testid="filter-since-date" />
                  </div>
                  <div className="md:col-span-5">
                    <Button size="sm" variant="ghost" onClick={() => setFilters({ priority: "any", minConfidence: "", maxConfidence: "", programmeId: "any", sinceDate: "" })} data-testid="button-clear-filters">
                      <X className="h-3 w-3 mr-1" /> Clear filters
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardContent className="pt-6">
                {insightsLoading ? (
                  <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
                ) : insights.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-no-insights">
                    No insights match your filters. {isOff ? "Switch on the AI to start scanning." : "Try a different tab or run a fresh scan."}
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead>Confidence</TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {insights.map((i) => (
                        <TableRow
                          key={i.id}
                          data-testid={`row-insight-${i.id}`}
                          className="cursor-pointer hover:bg-muted/40"
                          onClick={() => setSelectedInsightId(i.id)}
                        >
                          <TableCell className="font-medium" data-testid={`text-student-name-${i.id}`}>{i.studentName}</TableCell>
                          <TableCell><Badge variant="outline">{INSIGHT_TYPE_LABELS[i.insightType] || i.insightType}</Badge></TableCell>
                          <TableCell><Badge className={PRIORITY_STYLES[i.priority] || "bg-gray-500"}>{i.priority}</Badge></TableCell>
                          <TableCell data-testid={`text-confidence-${i.id}`}>{i.confidenceScore}%</TableCell>
                          <TableCell className="max-w-md text-sm" data-testid={`text-title-${i.id}`}>{i.title}</TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setSelectedInsightId(i.id); }} data-testid={`button-view-${i.id}`}>
                              View
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="scores" className="mt-4">
            <ScoresPanel mode={mode} />
          </TabsContent>

          <TabsContent value="tasks" className="mt-4">
            <TasksPanel tasks={tasks} onChanged={invalidateAll} />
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
                        <Badge variant="outline" className="shrink-0">{(log.action || "").replace(/_/g, " ")}</Badge>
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

        {selectedInsightId && (
          <InsightDetailDialog
            insightId={selectedInsightId}
            mode={mode}
            onClose={() => setSelectedInsightId(null)}
            onChanged={invalidateAll}
          />
        )}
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

function ScoresPanel({ mode }: { mode: "off" | "watch" | "suggest" }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [riskFilter, setRiskFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("retention");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const isOff = mode === "off";

  const queryKey = useMemo(() => {
    const p = new URLSearchParams();
    if (riskFilter !== "all") p.set("riskLevel", riskFilter);
    if (sortBy !== "retention") p.set("sortBy", sortBy);
    return ["/api/ai-pulse/scores", p.toString()];
  }, [riskFilter, sortBy]);

  const { data: scores = [], isLoading } = useQuery<ScoreRow[]>({
    queryKey,
    queryFn: async () => (await apiRequest("GET", `/api/ai-pulse/scores?${queryKey[1]}`)).json(),
  });

  const { data: summary } = useQuery<ScoreSummary>({
    queryKey: ["/api/ai-pulse/scores/summary"],
    queryFn: async () => (await apiRequest("GET", "/api/ai-pulse/scores/summary")).json(),
  });

  const recalcMutation = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/ai-pulse/scores/recalculate")).json(),
    onSuccess: (data) => {
      toast({
        title: "Scores Updated",
        description: `Recalculated ${data.scanned} student(s). Red: ${data.byRisk?.red ?? 0}, Amber: ${data.byRisk?.amber ?? 0}, Green: ${data.byRisk?.green ?? 0}.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/scores"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/scores/summary"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/activity-log"] });
    },
    onError: (e: any) => toast({ title: "Recalc Failed", description: e?.message, variant: "destructive" }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 flex-1">
          <StatCard label="Red Risk" value={summary?.red ?? 0} icon={AlertTriangle} testid="stat-score-red" colorClass="text-red-600" />
          <StatCard label="Amber Risk" value={summary?.amber ?? 0} icon={AlertTriangle} testid="stat-score-amber" colorClass="text-amber-500" />
          <StatCard label="Green" value={summary?.green ?? 0} icon={Activity} testid="stat-score-green" colorClass="text-emerald-600" />
          <StatCard label="Top Upgrade Opps" value={summary?.topUpgrade?.length ?? 0} icon={TrendingUp} testid="stat-score-upgrade" colorClass="text-blue-500" />
          <StatCard label="Top Momentum" value={summary?.topMomentum?.length ?? 0} icon={Trophy} testid="stat-score-momentum" colorClass="text-yellow-500" />
        </div>
        <Button onClick={() => recalcMutation.mutate()} disabled={isOff || recalcMutation.isPending} data-testid="button-recalculate-scores">
          {recalcMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
          Recalculate Scores
        </Button>
      </div>

      {summary && (summary.topUpgrade.length > 0 || summary.topMomentum.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><TrendingUp className="h-4 w-4 text-blue-500" /> Top Upgrade Opportunities</CardTitle></CardHeader>
            <CardContent>
              {summary.topUpgrade.length === 0 ? <p className="text-xs text-muted-foreground">None yet.</p> : (
                <ul className="space-y-1 text-sm">
                  {summary.topUpgrade.map((s) => (
                    <li key={s.id} className="flex items-center justify-between" data-testid={`top-upgrade-${s.studentId}`}>
                      <button className="hover:underline text-left" onClick={() => setSelectedStudentId(s.studentId)}>{s.studentName}</button>
                      <Badge className="bg-blue-500 text-white">{s.upgradeOpportunityScore}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Trophy className="h-4 w-4 text-yellow-500" /> Strongest Momentum</CardTitle></CardHeader>
            <CardContent>
              {summary.topMomentum.length === 0 ? <p className="text-xs text-muted-foreground">None yet.</p> : (
                <ul className="space-y-1 text-sm">
                  {summary.topMomentum.map((s) => (
                    <li key={s.id} className="flex items-center justify-between" data-testid={`top-momentum-${s.studentId}`}>
                      <button className="hover:underline text-left" onClick={() => setSelectedStudentId(s.studentId)}>{s.studentName}</button>
                      <Badge className="bg-yellow-500 text-white">{s.momentumScore}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><Gauge className="h-4 w-4" /> Student Scores</CardTitle>
          <CardDescription>Sorted by highest retention risk first.</CardDescription>
          <div className="flex flex-wrap gap-2 mt-2">
            <Select value={riskFilter} onValueChange={setRiskFilter}>
              <SelectTrigger className="w-40" data-testid="filter-risk-level"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All risk levels</SelectItem>
                <SelectItem value="red">Red only</SelectItem>
                <SelectItem value="amber">Amber only</SelectItem>
                <SelectItem value="green">Green only</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-44" data-testid="filter-sort-by"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="retention">Sort: Retention Risk</SelectItem>
                <SelectItem value="momentum">Sort: Momentum</SelectItem>
                <SelectItem value="upgrade">Sort: Upgrade</SelectItem>
                <SelectItem value="engagement">Sort: Engagement</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : scores.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-no-scores">
              No scores yet. {isOff ? "Switch on the AI to enable scoring." : "Click 'Recalculate Scores' to generate."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Retention Risk</TableHead>
                  <TableHead>Risk Level</TableHead>
                  <TableHead>Momentum</TableHead>
                  <TableHead>Upgrade</TableHead>
                  <TableHead>Engagement</TableHead>
                  <TableHead>Last Calculated</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {scores.map((s) => (
                  <TableRow key={s.id} data-testid={`row-score-${s.studentId}`} className="cursor-pointer hover:bg-muted/40" onClick={() => setSelectedStudentId(s.studentId)}>
                    <TableCell className="font-medium">{s.studentName}</TableCell>
                    <TableCell data-testid={`text-retention-${s.studentId}`}>{s.retentionRiskScore}</TableCell>
                    <TableCell><Badge className={RISK_BADGE[s.riskLevel]} data-testid={`badge-risk-${s.studentId}`}>{s.riskLevel}</Badge></TableCell>
                    <TableCell>{s.momentumScore}</TableCell>
                    <TableCell>{s.upgradeOpportunityScore}</TableCell>
                    <TableCell>{s.engagementScore}</TableCell>
                    <TableCell className="text-xs">{s.calculatedAt ? format(new Date(s.calculatedAt), "PP p") : "—"}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setSelectedStudentId(s.studentId); }} data-testid={`button-view-score-${s.studentId}`}>View</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {selectedStudentId && (
        <ScoreDetailDialog studentId={selectedStudentId} onClose={() => setSelectedStudentId(null)} />
      )}
    </div>
  );
}

function ScoreDetailDialog({ studentId, onClose }: { studentId: string; onClose: () => void }) {
  const { data: detail, isLoading } = useQuery<ScoreDetail>({
    queryKey: ["/api/ai-pulse/scores", studentId],
    queryFn: async () => (await apiRequest("GET", `/api/ai-pulse/scores/${studentId}`)).json(),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="dialog-score-detail">
        {isLoading || !detail ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle data-testid="text-score-detail-name">{detail.student.firstName} {detail.student.lastName}</DialogTitle>
              <DialogDescription>
                <Badge className={RISK_BADGE[detail.score.riskLevel]} data-testid="badge-detail-risk">{detail.score.riskLevel}</Badge>
                <span className="ml-2 text-xs">Last calculated: {detail.score.calculatedAt ? format(new Date(detail.score.calculatedAt), "PPp") : "—"}</span>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <ScoreTile label="Retention Risk" value={detail.score.retentionRiskScore} colorClass="text-red-600" testid="tile-retention" />
                <ScoreTile label="Momentum" value={detail.score.momentumScore} colorClass="text-yellow-600" testid="tile-momentum" />
                <ScoreTile label="Upgrade Opp" value={detail.score.upgradeOpportunityScore} colorClass="text-blue-600" testid="tile-upgrade" />
                <ScoreTile label="Engagement" value={detail.score.engagementScore} colorClass="text-emerald-600" testid="tile-engagement" />
              </div>

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Score Explanation</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-sm" data-testid="text-score-summary">{detail.score.summary || "No summary available."}</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Recommended Next Action</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-sm" data-testid="text-recommended-action">{detail.recommendedAction}</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Recent Attendance (last 30 days)</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-sm mb-2" data-testid="text-attendance-30d">{detail.attendanceLast30Days} class(es) attended.</p>
                  {!Array.isArray(detail.recentAttendance) || detail.recentAttendance.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No attendance records.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {detail.recentAttendance.map((r, i) => (
                        <Badge key={i} variant={r.status === "present" ? "default" : "outline"} data-testid={`attendance-${i}`}>
                          {r.date} · {r.status}
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {Array.isArray(detail.relatedInsights) && detail.relatedInsights.length > 0 && (
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-sm">Related AI Insights</CardTitle></CardHeader>
                  <CardContent>
                    <ul className="space-y-1 text-sm">
                      {detail.relatedInsights.map((i) => (
                        <li key={i.id} className="flex items-center justify-between border-b pb-1 last:border-0" data-testid={`related-insight-${i.id}`}>
                          <span>{i.title}</span>
                          <span className="flex gap-2">
                            <Badge variant="outline">{(i.insightType || "").replace(/_/g, " ")}</Badge>
                            <Badge className={PRIORITY_STYLES[i.priority] || "bg-gray-500"}>{i.priority}</Badge>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ScoreTile({ label, value, colorClass, testid }: { label: string; value: number; colorClass: string; testid: string }) {
  return (
    <Card>
      <CardContent className="pt-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-3xl font-bold ${colorClass}`} data-testid={testid}>{value}</p>
        <Progress value={value} className="mt-2 h-1.5" />
      </CardContent>
    </Card>
  );
}

function TasksPanel({ tasks, onChanged }: { tasks: StudentTask[]; onChanged: () => void }) {
  const { toast } = useToast();
  const updateMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => (await apiRequest("PATCH", `/api/student-tasks/${id}`, { status })).json(),
    onSuccess: () => { toast({ title: "Task updated" }); onChanged(); },
    onError: (e: any) => toast({ title: "Error", description: e?.message, variant: "destructive" }),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ClipboardList className="h-5 w-5" /> Internal Tasks</CardTitle>
        <CardDescription>Tasks created when an action is approved. Internal only — no external messages sent.</CardDescription>
      </CardHeader>
      <CardContent>
        {tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-no-tasks">No tasks yet. Approve an insight to generate one.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.map((t) => (
                <TableRow key={t.id} data-testid={`row-task-${t.id}`}>
                  <TableCell className="font-medium">{t.studentName}</TableCell>
                  <TableCell>
                    <p className="font-medium text-sm">{t.title}</p>
                    {t.description && <p className="text-xs text-muted-foreground mt-0.5">{t.description}</p>}
                  </TableCell>
                  <TableCell><Badge className={PRIORITY_STYLES[t.priority] || "bg-gray-500"}>{t.priority}</Badge></TableCell>
                  <TableCell><Badge variant="outline">{(t.status || "").replace(/_/g, " ")}</Badge></TableCell>
                  <TableCell className="text-xs">{format(new Date(t.createdAt), "PP")}</TableCell>
                  <TableCell className="text-right">
                    {t.status !== "completed" && (
                      <div className="flex gap-1 justify-end">
                        {t.status === "open" && (
                          <Button size="sm" variant="outline" onClick={() => updateMutation.mutate({ id: t.id, status: "in_progress" })} data-testid={`button-task-start-${t.id}`}>Start</Button>
                        )}
                        <Button size="sm" variant="default" onClick={() => updateMutation.mutate({ id: t.id, status: "completed" })} data-testid={`button-task-complete-${t.id}`}>Complete</Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function InsightDetailDialog({
  insightId,
  mode,
  onClose,
  onChanged,
}: {
  insightId: string;
  mode: "off" | "watch" | "suggest";
  onClose: () => void;
  onChanged: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editMode, setEditMode] = useState(false);
  const [editFields, setEditFields] = useState<{ suggestedMessage: string; internalNote: string; actionType: string }>({
    suggestedMessage: "", internalNote: "", actionType: "notify_instructor",
  });
  const [ignoreReason, setIgnoreReason] = useState("");
  const [showIgnoreInput, setShowIgnoreInput] = useState(false);

  const { data: detail, isLoading } = useQuery<InsightDetail>({
    queryKey: ["/api/ai-pulse/insights", insightId, "detail"],
    queryFn: async () => (await apiRequest("GET", `/api/ai-pulse/insights/${insightId}/detail`)).json(),
  });

  const { data: timelineResp } = useQuery<any>({
    queryKey: ["/api/ai-pulse/students", detail?.student?.id, "timeline"],
    queryFn: async () => (await apiRequest("GET", `/api/ai-pulse/students/${detail!.student.id}/timeline`)).json(),
    enabled: !!detail?.student?.id,
  });
  const timeline: ActivityLog[] = Array.isArray(timelineResp)
    ? timelineResp
    : Array.isArray(timelineResp?.items)
      ? timelineResp.items
      : [];

  const isSuggest = mode === "suggest";
  const isOff = mode === "off";
  const actionsDisabled = !isSuggest;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/insights", insightId, "detail"] });
    queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/students", detail?.student?.id, "timeline"] });
    onChanged();
  };

  const approveMutation = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/ai-pulse/insights/${insightId}/approve`)).json(),
    onSuccess: (data) => {
      toast({ title: "Approved", description: data.taskId ? "Insight approved and an internal task was created." : "Insight approved." });
      refresh();
    },
    onError: (e: any) => toast({ title: "Error", description: e?.message, variant: "destructive" }),
  });

  const editMutation = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/ai-pulse/insights/${insightId}/edit`, editFields)).json(),
    onSuccess: () => {
      toast({ title: "Saved", description: "Suggestion updated." });
      setEditMode(false);
      refresh();
    },
    onError: (e: any) => toast({ title: "Error", description: e?.message, variant: "destructive" }),
  });

  const ignoreMutation = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/ai-pulse/insights/${insightId}/ignore`, { reason: ignoreReason || undefined })).json(),
    onSuccess: () => {
      toast({ title: "Ignored" });
      setShowIgnoreInput(false);
      setIgnoreReason("");
      refresh();
      onClose();
    },
    onError: (e: any) => toast({ title: "Error", description: e?.message, variant: "destructive" }),
  });

  const completeMutation = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/ai-pulse/insights/${insightId}/complete`)).json(),
    onSuccess: () => {
      toast({ title: "Marked complete" });
      refresh();
      onClose();
    },
    onError: (e: any) => toast({ title: "Error", description: e?.message, variant: "destructive" }),
  });

  const beginEdit = () => {
    if (!detail?.suggestion) return;
    setEditFields({
      suggestedMessage: detail.suggestion.suggestedMessage || "",
      internalNote: detail.suggestion.internalNote || "",
      actionType: detail.suggestion.actionType,
    });
    setEditMode(true);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="dialog-insight-detail">
        {isLoading || !detail ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle data-testid="text-detail-title">{detail.insight.title}</DialogTitle>
              <DialogDescription>
                <Badge variant="outline" className="mr-2">{INSIGHT_TYPE_LABELS[detail.insight.insightType] || detail.insight.insightType}</Badge>
                <Badge className={PRIORITY_STYLES[detail.insight.priority] || "bg-gray-500"}>{detail.insight.priority}</Badge>
                <span className="ml-2 text-xs">Confidence: {detail.insight.confidenceScore}%</span>
                <span className="ml-2 text-xs">Status: <strong className="capitalize">{detail.insight.status}</strong></span>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {/* Student summary */}
              <Card>
                <CardContent className="pt-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Student</p>
                      <p className="font-medium" data-testid="text-detail-student">{detail.student.firstName} {detail.student.lastName}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Programme(s)</p>
                      <p className="font-medium" data-testid="text-detail-programmes">{(Array.isArray(detail.programmes) ? detail.programmes : []).map((p) => p.name).join(", ") || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Belt / Rank</p>
                      <p className="font-medium" data-testid="text-detail-belt">{detail.belt?.name || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Last Attended</p>
                      <p className="font-medium" data-testid="text-detail-last-attended">{detail.lastAttendanceDate || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Attendance (last 30d)</p>
                      <p className="font-medium" data-testid="text-detail-30d">{detail.attendanceLast30Days} class(es)</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Attendance Rate</p>
                      <p className="font-medium">{detail.student.attendanceRate ?? 0}%</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Why flagged */}
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Why this was flagged</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-sm" data-testid="text-detail-explanation">{detail.insight.explanation}</p>
                  <Separator className="my-3" />
                  <p className="text-sm"><strong>Recommended action:</strong> {detail.insight.recommendedAction}</p>
                </CardContent>
              </Card>

              {/* Suggested message + internal note */}
              {detail.suggestion && (
                <Card>
                  <CardHeader className="pb-2 flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-sm">Suggested Action</CardTitle>
                      <CardDescription>
                        Action type: <Badge variant="outline">{detail.suggestion.actionType}</Badge>
                        <span className="ml-2 text-xs">Approval: <strong className="capitalize">{detail.suggestion.approvalStatus}</strong></span>
                      </CardDescription>
                    </div>
                    {!editMode && !actionsDisabled && (
                      <Button size="sm" variant="outline" onClick={beginEdit} data-testid="button-begin-edit">Edit</Button>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {editMode ? (
                      <>
                        <div>
                          <Label className="text-xs">Action Type</Label>
                          <Select value={editFields.actionType} onValueChange={(v) => setEditFields({ ...editFields, actionType: v })}>
                            <SelectTrigger data-testid="select-edit-action-type"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="create_task">Create Task</SelectItem>
                              <SelectItem value="notify_instructor">Notify Instructor</SelectItem>
                              <SelectItem value="send_email">Send Email (preview only)</SelectItem>
                              <SelectItem value="send_sms">Send SMS (preview only)</SelectItem>
                              <SelectItem value="apply_tag">Apply Tag (preview only)</SelectItem>
                              <SelectItem value="move_pipeline">Move Pipeline (preview only)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label className="text-xs">Suggested Message</Label>
                          <Textarea rows={4} value={editFields.suggestedMessage} onChange={(e) => setEditFields({ ...editFields, suggestedMessage: e.target.value })} data-testid="textarea-edit-message" />
                        </div>
                        <div>
                          <Label className="text-xs">Internal Note</Label>
                          <Textarea rows={2} value={editFields.internalNote} onChange={(e) => setEditFields({ ...editFields, internalNote: e.target.value })} data-testid="textarea-edit-note" />
                        </div>
                        <div className="flex gap-2 justify-end">
                          <Button size="sm" variant="ghost" onClick={() => setEditMode(false)} data-testid="button-cancel-edit">Cancel</Button>
                          <Button size="sm" onClick={() => editMutation.mutate()} disabled={editMutation.isPending} data-testid="button-save-edit">
                            {editMutation.isPending && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}Save Edit
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        {detail.suggestion.suggestedMessage && (
                          <div>
                            <Label className="text-xs">Suggested Message (internal — not sent)</Label>
                            <div className="text-sm border rounded p-2 bg-muted/30 whitespace-pre-wrap" data-testid="text-suggested-message">
                              {detail.suggestion.suggestedMessage}
                            </div>
                          </div>
                        )}
                        {detail.suggestion.internalNote && (
                          <div>
                            <Label className="text-xs">Internal Instructor Note</Label>
                            <p className="text-sm text-muted-foreground" data-testid="text-internal-note">{detail.suggestion.internalNote}</p>
                          </div>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Tasks linked to this insight */}
              {Array.isArray(detail.tasks) && detail.tasks.length > 0 && (
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><ClipboardList className="h-4 w-4" /> Linked Tasks</CardTitle></CardHeader>
                  <CardContent>
                    <ul className="space-y-1 text-sm">
                      {detail.tasks.map((t) => (
                        <li key={t.id} className="flex items-center justify-between border-b pb-1 last:border-0" data-testid={`row-detail-task-${t.id}`}>
                          <span>{t.title}</span>
                          <span className="flex items-center gap-2">
                            <Badge className={PRIORITY_STYLES[t.priority] || "bg-gray-500"}>{t.priority}</Badge>
                            <Badge variant="outline">{(t.status || "").replace(/_/g, " ")}</Badge>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {/* Ignore reason input */}
              {showIgnoreInput && (
                <Card className="border-amber-300">
                  <CardContent className="pt-4 space-y-2">
                    <Label className="text-xs">Reason for ignoring (optional)</Label>
                    <Input value={ignoreReason} onChange={(e) => setIgnoreReason(e.target.value)} placeholder="e.g. Already spoke with parent" data-testid="input-ignore-reason" />
                    <div className="flex gap-2 justify-end">
                      <Button size="sm" variant="ghost" onClick={() => { setShowIgnoreInput(false); setIgnoreReason(""); }}>Cancel</Button>
                      <Button size="sm" variant="destructive" onClick={() => ignoreMutation.mutate()} disabled={ignoreMutation.isPending} data-testid="button-confirm-ignore">
                        {ignoreMutation.isPending && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}Confirm Ignore
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Activity timeline */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Student AI Activity Timeline</CardTitle>
                  <CardDescription>Most recent first</CardDescription>
                </CardHeader>
                <CardContent>
                  {timeline.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No activity yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {timeline.map((log) => (
                        <div key={log.id} className="flex items-start gap-2 text-sm border-b pb-1 last:border-0" data-testid={`timeline-${log.id}`}>
                          <Badge variant="outline" className="shrink-0 text-[10px]">{(log.action || "").replace(/_/g, " ")}</Badge>
                          <div className="flex-1 min-w-0">
                            <p>{log.details || "—"}</p>
                            <p className="text-[11px] text-muted-foreground">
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
            </div>

            <DialogFooter className="flex-col sm:flex-row gap-2">
              {actionsDisabled && (
                <p className="text-xs text-muted-foreground italic mr-auto" data-testid="text-actions-disabled">
                  {isOff ? "AI is OFF — actions unavailable." : "Watch mode — actions are preview only. Switch to Suggest mode to take action."}
                </p>
              )}
              <div className="flex gap-2 ml-auto">
                <Button
                  variant="ghost"
                  onClick={() => setShowIgnoreInput((v) => !v)}
                  disabled={actionsDisabled || detail.insight.status === "ignored" || detail.insight.status === "completed"}
                  data-testid="button-ignore"
                >
                  Ignore
                </Button>
                <Button
                  variant="outline"
                  onClick={() => completeMutation.mutate()}
                  disabled={actionsDisabled || completeMutation.isPending || detail.insight.status === "completed" || detail.insight.status === "ignored"}
                  data-testid="button-mark-complete"
                >
                  {completeMutation.isPending && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}Mark Complete
                </Button>
                <Button
                  variant="default"
                  onClick={() => approveMutation.mutate()}
                  disabled={actionsDisabled || approveMutation.isPending || detail.insight.status !== "new"}
                  data-testid="button-approve"
                >
                  {approveMutation.isPending && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}Approve
                </Button>
              </div>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
