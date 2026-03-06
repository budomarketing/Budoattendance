import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { format } from "date-fns";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useRoleLabels } from "@/hooks/use-role-labels";
import { usePermissions } from "@/hooks/use-permissions";
import { useSchoolFeatures } from "@/hooks/use-school-features";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { studentsApi, classesApi, attendanceApi, leadershipApi, type Student, type LeadershipSummary } from "@/lib/api";
import { 
  Crown, 
  Users, 
  Calendar, 
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Settings,
  UserCog,
  GraduationCap,
  ClipboardCheck,
  Pencil,
  Save,
  X,
  CalendarClock,
  UserMinus,
  Award,
  FileText,
  ExternalLink,
  UserPlus,
  AlertCircle,
  ArrowRight,
  Target,
  BarChart3,
  BookOpen,
  Bell,
  Trophy,
  RefreshCw,
  Loader2,
  ChevronRight,
  ChevronDown,
  CircleDot,
  ListCheck,
  MessageSquare,
  CreditCard,
  ArrowLeft
} from "lucide-react";
import { StaffAssessments } from "@/components/staff-assessments";
import { SchoolForms } from "@/components/school-forms";

interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  status?: string;
}

interface LeaveRequest {
  id: string;
  staffMemberId: string;
  staffName: string;
  startDate: string;
  endDate: string;
  type: string;
  reason?: string;
  status: string;
}

interface OosInsight {
  id: string;
  category: 'critical' | 'important' | 'growth' | 'wins';
  type: string;
  severity: number;
  confidence: number;
  title: string;
  summary: string;
  recommendedAction: string;
  recommendedPlaybookId: string | null;
  relatedStudentIds: string[];
  status: string;
  snoozedUntil: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

interface OosWeeklyScorecard {
  id: string;
  weekStartDate: string;
  retentionHealth: 'green' | 'amber' | 'red';
  progressionFlow: 'green' | 'amber' | 'red';
  capacityEfficiency: number;
  instructorStability: 'green' | 'amber' | 'red';
  riskExposure: 'low' | 'medium' | 'high';
  nextWeekPrediction: string;
  rawMetrics: string;
  createdAt: string;
}

interface PlaybookStep {
  order: number;
  title: string;
  description: string;
  action: string;
}

interface SuggestedMessage {
  title: string;
  message: string;
}

interface OosPlaybook {
  id: string;
  title: string;
  category: string;
  description: string | null;
  steps: string;
  suggestedMessages: string;
  isSystemPlaybook: number;
  isActive: number;
  createdAt: string;
}

interface OosSettings {
  oosEnabled: number;
  oosLevel: 'lite' | 'full';
}

async function fetchStaff(): Promise<StaffMember[]> {
  const res = await fetch("/api/staff", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch staff");
  return res.json();
}

async function fetchLeaveRequests(): Promise<LeaveRequest[]> {
  try {
    const res = await fetch("/api/leave-requests?status=pending", { credentials: "include" });
    if (!res.ok) return [];
    return res.json();
  } catch {
    return [];
  }
}

async function fetchActiveLeaveToday(): Promise<LeaveRequest[]> {
  try {
    const res = await fetch("/api/leave-requests/active-today", { credentials: "include" });
    if (!res.ok) return [];
    return res.json();
  } catch {
    return [];
  }
}

async function fetchUpcomingLeave(): Promise<LeaveRequest[]> {
  try {
    const res = await fetch("/api/leave-requests/upcoming?days=14", { credentials: "include" });
    if (!res.ok) return [];
    return res.json();
  } catch {
    return [];
  }
}

const ROLE_ORDER = ['owner', 'manager', 'admin', 'instructor', 'front_desk', 'assistant', 'staff'];

const categoryConfig = {
  critical: {
    icon: AlertTriangle,
    title: "Critical",
    description: "Needs immediate attention",
    color: "text-red-500",
    bg: "bg-red-50 dark:bg-red-950/20",
    border: "border-red-200 dark:border-red-900",
  },
  important: {
    icon: Bell,
    title: "Important",
    description: "Address this week",
    color: "text-amber-500",
    bg: "bg-amber-50 dark:bg-amber-950/20",
    border: "border-amber-200 dark:border-amber-900",
  },
  growth: {
    icon: TrendingUp,
    title: "Growth Opportunities",
    description: "Ideas to grow your school",
    color: "text-blue-500",
    bg: "bg-blue-50 dark:bg-blue-950/20",
    border: "border-blue-200 dark:border-blue-900",
  },
  wins: {
    icon: Trophy,
    title: "Wins",
    description: "Celebrate your successes",
    color: "text-green-500",
    bg: "bg-green-50 dark:bg-green-950/20",
    border: "border-green-200 dark:border-green-900",
  },
};

const healthColors = {
  green: "bg-green-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
};

const healthLabels = {
  green: "Healthy",
  amber: "Needs Attention",
  red: "Critical",
};

const riskColors = {
  low: "bg-green-500",
  medium: "bg-amber-500",
  high: "bg-red-500",
};

const categoryIcons: Record<string, React.ElementType> = {
  retention: Users,
  progression: TrendingUp,
  conversion: UserCog,
  instructor: Users,
  general: BookOpen,
};

const categoryColors: Record<string, string> = {
  retention: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  progression: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  conversion: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  instructor: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  general: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300",
};

export default function OwnerDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const { features } = useSchoolFeatures();
  const { labelsMap, isLoading: labelsLoading, updateLabel, isUpdating } = useRoleLabels();
  const [editingRole, setEditingRole] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [expandedPlaybook, setExpandedPlaybook] = useState<string | null>(null);
  const [leadershipSummary, setLeadershipSummary] = useState<LeadershipSummary | null>(null);
  const [leadershipLoading, setLeadershipLoading] = useState(false);

  const isLeadershipEnabled = features.feature_leadership_module;

  useEffect(() => {
    if (isLeadershipEnabled) {
      setLeadershipLoading(true);
      leadershipApi.getSummary()
        .then(setLeadershipSummary)
        .catch(() => setLeadershipSummary(null))
        .finally(() => setLeadershipLoading(false));
    }
  }, [isLeadershipEnabled]);

  const { data: students = [] } = useQuery<Student[]>({
    queryKey: ["students"],
    queryFn: studentsApi.getAll,
  });

  const { data: classes = [] } = useQuery({
    queryKey: ["classes"],
    queryFn: classesApi.getAll,
  });

  const { data: staff = [] } = useQuery<StaffMember[]>({
    queryKey: ["staff"],
    queryFn: fetchStaff,
  });

  const { data: leaveRequests = [] } = useQuery<LeaveRequest[]>({
    queryKey: ["leave-requests-pending"],
    queryFn: fetchLeaveRequests,
  });

  const { data: activeLeaveToday = [] } = useQuery<LeaveRequest[]>({
    queryKey: ["leave-requests-active-today"],
    queryFn: fetchActiveLeaveToday,
  });

  const { data: upcomingLeave = [] } = useQuery<LeaveRequest[]>({
    queryKey: ["leave-requests-upcoming"],
    queryFn: fetchUpcomingLeave,
  });

  const { data: attendance = [] } = useQuery({
    queryKey: ["attendance"],
    queryFn: attendanceApi.getAll,
  });

  // Over-training students query
  interface OverTrainingStudent extends Student {
    weeklyAttendanceCount: number;
    maxClassesPerWeek: number;
  }
  const { data: overTrainingStudents = [] } = useQuery<OverTrainingStudent[]>({
    queryKey: ["students-over-training"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/students/over-training");
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: oosSettings } = useQuery<OosSettings>({
    queryKey: ["/api/oos/settings"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/oos/settings");
      return res.json();
    },
  });

  const { data: insights = [], isLoading: insightsLoading } = useQuery<OosInsight[]>({
    queryKey: ["/api/oos/insights"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/oos/insights");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: oosSettings?.oosEnabled === 1,
  });

  const { data: paymentTasks = [] } = useQuery<any[]>({
    queryKey: ["/api/oos/tasks", "payment"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/oos/tasks?status=pending");
      if (!res.ok) return [];
      const tasks = await res.json();
      return tasks.filter((t: any) => t.type === "FAILED_PAYMENT_FOLLOWUP");
    },
  });

  const { data: scorecard, isLoading: scorecardLoading } = useQuery<OosWeeklyScorecard>({
    queryKey: ["/api/oos/scorecard"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/oos/scorecard");
      if (!res.ok) return null;
      return res.json();
    },
    enabled: oosSettings?.oosEnabled === 1,
  });

  const { data: playbooks = [], isLoading: playbooksLoading } = useQuery<OosPlaybook[]>({
    queryKey: ["/api/oos/playbooks"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/oos/playbooks");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: oosSettings?.oosEnabled === 1 && oosSettings?.oosLevel === 'full',
  });

  const generateInsightsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/oos/insights/generate");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/oos/insights"] });
      toast({ title: "Insights Generated", description: "Your focus areas have been updated." });
    },
  });

  const generateScorecardMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/oos/scorecard/generate");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/oos/scorecard"] });
      toast({ title: "Scorecard Generated", description: "Your weekly scorecard has been updated." });
    },
  });

  const snoozeMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("PATCH", `/api/oos/insights/${id}/snooze`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/oos/insights"] });
      toast({ title: "Snoozed", description: "This insight will reappear in 7 days." });
    },
  });

  const resolveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("PATCH", `/api/oos/insights/${id}/resolve`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/oos/insights"] });
      toast({ title: "Resolved", description: "Great job taking action!" });
    },
  });

  const cancelLeaveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/leave-requests/${id}/cancel`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-requests"] });
      queryClient.invalidateQueries({ queryKey: ["leave-requests-pending"] });
      queryClient.invalidateQueries({ queryKey: ["leave-requests-active-today"] });
      queryClient.invalidateQueries({ queryKey: ["leave-requests-upcoming"] });
      toast({ title: "Leave cancelled", description: "The leave has been cancelled." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to cancel leave.", variant: "destructive" });
    },
  });

  const approveLeaveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/leave-requests/${id}/approve`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-requests"] });
      queryClient.invalidateQueries({ queryKey: ["leave-requests"] });
      queryClient.invalidateQueries({ queryKey: ["leave-requests-pending"] });
      queryClient.invalidateQueries({ queryKey: ["leave-requests-active-today"] });
      queryClient.invalidateQueries({ queryKey: ["leave-requests-upcoming"] });
      toast({ title: "Leave approved", description: "The leave request has been approved." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to approve leave request.", variant: "destructive" });
    },
  });

  const rejectLeaveMutation = useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes?: string }) => {
      const res = await apiRequest("POST", `/api/leave-requests/${id}/reject`, { notes });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-requests"] });
      queryClient.invalidateQueries({ queryKey: ["leave-requests"] });
      queryClient.invalidateQueries({ queryKey: ["leave-requests-pending"] });
      queryClient.invalidateQueries({ queryKey: ["leave-requests-active-today"] });
      queryClient.invalidateQueries({ queryKey: ["leave-requests-upcoming"] });
      toast({ title: "Leave rejected", description: "The leave request has been rejected." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to reject leave request.", variant: "destructive" });
    },
  });

  const activeStudents = students.filter(s => s.status === "active");
  const inactiveStudents = students.filter(s => s.status !== "active");
  
  const today = new Date();
  const todayDay = today.toLocaleDateString('en-GB', { weekday: 'long' });
  const todayClasses = classes.filter(c => c.day === todayDay);

  const studentsReadyToGrade = students.filter(s => s.status === "active" && s.attendanceRate >= 80);

  const newJoinsThisMonth = students.filter(s => {
    if (!s.joinDate) return false;
    const joinDate = new Date(s.joinDate);
    return joinDate.getMonth() === today.getMonth() && joinDate.getFullYear() === today.getFullYear();
  });

  const leaversTotal = students.filter(s => s.status === "inactive" || s.status === "cancelled");

  const thisMonthAttendance = attendance.filter(a => {
    const recordDate = new Date(a.date);
    return recordDate.getMonth() === today.getMonth() && recordDate.getFullYear() === today.getFullYear();
  });
  const monthlyAttendanceRate = thisMonthAttendance.length > 0
    ? Math.round((thisMonthAttendance.filter(a => a.status === "present").length / thisMonthAttendance.length) * 100)
    : 0;

  const riskStudents = (() => {
    const now = new Date();
    const missed2Sessions: typeof activeStudents = [];
    const missed7Days: typeof activeStudents = [];
    const missed14Days: typeof activeStudents = [];

    for (const student of activeStudents) {
      const studentRecords = attendance
        .filter(a => a.studentId === student.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      if (studentRecords.length === 0) {
        if (student.lastAttendance && student.lastAttendance !== "Never") {
          const daysSince = Math.floor((now.getTime() - new Date(student.lastAttendance).getTime()) / (1000 * 60 * 60 * 24));
          if (daysSince >= 14) missed14Days.push(student);
          else if (daysSince >= 7) missed7Days.push(student);
        }
        continue;
      }

      const consecutiveAbsent = studentRecords.findIndex(r => r.status?.toLowerCase() === 'present');
      const missedConsecutive = consecutiveAbsent === -1 ? studentRecords.length : consecutiveAbsent;
      if (missedConsecutive >= 2) missed2Sessions.push(student);

      const lastPresent = studentRecords.find(r => r.status?.toLowerCase() === 'present');
      if (lastPresent) {
        const daysSince = Math.floor((now.getTime() - new Date(lastPresent.date).getTime()) / (1000 * 60 * 60 * 24));
        if (daysSince >= 14) missed14Days.push(student);
        else if (daysSince >= 7) missed7Days.push(student);
      } else {
        if (student.lastAttendance && student.lastAttendance !== "Never") {
          const daysSince = Math.floor((now.getTime() - new Date(student.lastAttendance).getTime()) / (1000 * 60 * 60 * 24));
          if (daysSince >= 14) missed14Days.push(student);
          else if (daysSince >= 7) missed7Days.push(student);
        }
      }
    }

    return { missed2Sessions, missed7Days, missed14Days };
  })();

  const staffWithStatusOff = staff.filter(s => s.status === "on_leave" || s.status === "sick");
  const staffIdsOnApprovedLeave = new Set(activeLeaveToday.map(l => l.staffMemberId));
  const staffOnApprovedLeave = staff.filter(s => staffIdsOnApprovedLeave.has(s.id) && s.status !== "on_leave" && s.status !== "sick");
  const staffOffToday = [...staffWithStatusOff, ...staffOnApprovedLeave];
  const classesWithoutInstructor = todayClasses.filter(c => !c.instructor || c.instructor === "");

  const openInsights = insights.filter(i => i.status === 'open');
  const groupedInsights = {
    critical: openInsights.filter(i => i.category === 'critical'),
    important: openInsights.filter(i => i.category === 'important'),
    growth: openInsights.filter(i => i.category === 'growth'),
    wins: openInsights.filter(i => i.category === 'wins'),
  };

  const metrics = scorecard?.rawMetrics ? JSON.parse(scorecard.rawMetrics) : {};

  const parseSteps = (stepsJson: string): PlaybookStep[] => {
    try { return JSON.parse(stepsJson); } catch { return []; }
  };

  const parseMessages = (messagesJson: string): SuggestedMessage[] => {
    try { return JSON.parse(messagesJson); } catch { return []; }
  };

  const handleStartEdit = (roleKey: string) => {
    setEditingRole(roleKey);
    setEditValue(labelsMap[roleKey] || roleKey);
  };

  const handleSave = () => {
    if (editingRole && editValue.trim()) {
      if (editValue.trim().length > 30) {
        alert("Display name must be 30 characters or less");
        return;
      }
      updateLabel({ roleKey: editingRole, displayName: editValue.trim() });
      setEditingRole(null);
      setEditValue("");
    }
  };

  const handleCancel = () => {
    setEditingRole(null);
    setEditValue("");
  };

  if (!can("owner_dashboard.view")) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <Card>
            <CardContent className="pt-6">
              <p className="text-center text-muted-foreground">
                You do not have permission to access the Owner Dashboard.
              </p>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  const oosEnabled = oosSettings?.oosEnabled === 1;
  const isFullOos = oosSettings?.oosLevel === 'full';

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center gap-3 flex-wrap">
          <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
          <Crown className="h-8 w-8 text-yellow-500" />
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold" data-testid="heading-owner-dashboard">
              Owner Operating System
            </h1>
            <p className="text-muted-foreground">
              Centralised command centre for your martial arts school
            </p>
          </div>
        </div>

        <Tabs defaultValue="today" className="space-y-4">
          <TabsList className="flex-wrap">
            <TabsTrigger value="today" data-testid="tab-today">
              <Clock className="h-4 w-4 mr-2" />
              Today
            </TabsTrigger>
            <TabsTrigger value="focus" data-testid="tab-focus">
              <Target className="h-4 w-4 mr-2" />
              Focus
            </TabsTrigger>
            <TabsTrigger value="scorecard" data-testid="tab-scorecard">
              <BarChart3 className="h-4 w-4 mr-2" />
              Scorecard
            </TabsTrigger>
            <TabsTrigger value="staffing" data-testid="tab-staffing">
              <Users className="h-4 w-4 mr-2" />
              Staffing
            </TabsTrigger>
            <TabsTrigger value="students" data-testid="tab-students">
              <GraduationCap className="h-4 w-4 mr-2" />
              Students
            </TabsTrigger>
            <TabsTrigger value="health" data-testid="tab-health">
              <TrendingUp className="h-4 w-4 mr-2" />
              Health
            </TabsTrigger>
            <TabsTrigger value="assessments" data-testid="tab-assessments">
              <ClipboardCheck className="h-4 w-4 mr-2" />
              Assessments
            </TabsTrigger>
            <TabsTrigger value="forms" data-testid="tab-forms">
              <FileText className="h-4 w-4 mr-2" />
              Forms
            </TabsTrigger>
            {isFullOos && (
              <TabsTrigger value="playbooks" data-testid="tab-playbooks">
                <BookOpen className="h-4 w-4 mr-2" />
                Playbooks
              </TabsTrigger>
            )}
            <TabsTrigger value="settings" data-testid="tab-settings">
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </TabsTrigger>
          </TabsList>

          {/* TODAY TAB */}
          <TabsContent value="today" className="space-y-4">
            <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Today's Classes</CardTitle>
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold" data-testid="stat-today-classes">{todayClasses.length}</div>
                  <p className="text-xs text-muted-foreground">scheduled for today</p>
                </CardContent>
              </Card>
              <Card className={staffOffToday.length > 0 ? "border-orange-300 bg-orange-50/30" : ""}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Staff Off Today</CardTitle>
                  <UserMinus className={`h-4 w-4 ${staffOffToday.length > 0 ? 'text-orange-500' : 'text-muted-foreground'}`} />
                </CardHeader>
                <CardContent>
                  <div className={`text-2xl font-bold ${staffOffToday.length > 0 ? 'text-orange-600' : ''}`} data-testid="stat-staff-off">{staffOffToday.length}</div>
                  {staffOffToday.length > 0 ? (
                    <div className="mt-1 space-y-0.5">
                      {activeLeaveToday.slice(0, 3).map(l => (
                        <p key={l.id} className="text-xs text-orange-600 truncate">{l.staffName} — {l.type}</p>
                      ))}
                      {staffOffToday.filter(s => !activeLeaveToday.some(l => l.staffMemberId === s.id)).slice(0, 2).map(s => (
                        <p key={s.id} className="text-xs text-orange-600 truncate">{s.firstName} {s.lastName} — {s.status === 'sick' ? 'sick' : 'off'}</p>
                      ))}
                      {staffOffToday.length > 3 && <p className="text-xs text-muted-foreground">+{staffOffToday.length - 3} more</p>}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">all available</p>
                  )}
                </CardContent>
              </Card>
              <Card className={leaveRequests.length > 0 ? "border-orange-300 bg-orange-50/50" : ""}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Leave Requests</CardTitle>
                  <CalendarClock className="h-4 w-4 text-orange-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-orange-600" data-testid="stat-leave-requests">{leaveRequests.length}</div>
                  <p className="text-xs text-muted-foreground">awaiting approval</p>
                </CardContent>
              </Card>
              <Card className={studentsReadyToGrade.length > 0 ? "border-green-300 bg-green-50/50" : ""}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Ready to Grade</CardTitle>
                  <Award className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600" data-testid="stat-ready-to-grade">{studentsReadyToGrade.length}</div>
                  <p className="text-xs text-muted-foreground">students eligible</p>
                  {studentsReadyToGrade.length > 0 && (
                    <Button variant="link" className="p-0 h-auto mt-1" asChild>
                      <Link href="/bulk-promotions" data-testid="link-grading">View candidates <ArrowRight className="h-3 w-3 ml-1" /></Link>
                    </Button>
                  )}
                </CardContent>
              </Card>
            </div>
            {leaveRequests.length > 0 && (
              <Card className="border-orange-300 bg-orange-50/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CalendarClock className="h-5 w-5 text-orange-500" />
                    Pending Leave Requests
                    <Badge variant="secondary" className="ml-auto">{leaveRequests.length}</Badge>
                  </CardTitle>
                  <CardDescription>These require your approval</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {leaveRequests.map(request => {
                      const leaveTypeLabels: Record<string, string> = {
                        holiday: 'Holiday', sick: 'Sick Leave', personal: 'Personal',
                        other: 'Other', training: 'Training', compassionate: 'Compassionate',
                      };
                      const leaveTypeColors: Record<string, string> = {
                        holiday: 'bg-blue-100 text-blue-700 border-blue-200',
                        sick: 'bg-red-100 text-red-700 border-red-200',
                        personal: 'bg-purple-100 text-purple-700 border-purple-200',
                        training: 'bg-cyan-100 text-cyan-700 border-cyan-200',
                        compassionate: 'bg-pink-100 text-pink-700 border-pink-200',
                        other: 'bg-gray-100 text-gray-700 border-gray-200',
                      };
                      return (
                        <div key={request.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white rounded-lg border" data-testid={`pending-leave-${request.id}`}>
                          <div className="flex-1">
                            <p className="font-medium">{request.staffName}</p>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <Badge variant="outline" className={`text-xs ${leaveTypeColors[request.type] || leaveTypeColors.other}`}>
                                {leaveTypeLabels[request.type] || request.type}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                {new Date(request.startDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} — {new Date(request.endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                              </span>
                            </div>
                            {request.reason && <p className="text-xs text-muted-foreground mt-1">{request.reason}</p>}
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => rejectLeaveMutation.mutate({ id: request.id })}
                              disabled={rejectLeaveMutation.isPending}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              data-testid={`button-reject-leave-${request.id}`}
                            >
                              <X className="h-4 w-4 mr-1" />
                              Reject
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => approveLeaveMutation.mutate(request.id)}
                              disabled={approveLeaveMutation.isPending}
                              className="bg-green-600 hover:bg-green-700"
                              data-testid={`button-approve-leave-${request.id}`}
                            >
                              <CheckCircle2 className="h-4 w-4 mr-1" />
                              Approve
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Calendar className="h-5 w-5" />Today's Schedule</CardTitle>
                  <CardDescription>{todayDay}</CardDescription>
                </CardHeader>
                <CardContent>
                  {todayClasses.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">No classes scheduled for today</p>
                  ) : (
                    <div className="space-y-3">
                      {todayClasses.map(cls => (
                        <div key={cls.id} className="flex items-center justify-between border-b pb-2">
                          <div>
                            <p className="font-medium">{cls.name}</p>
                            <p className="text-sm text-muted-foreground">{cls.time} • {cls.instructor || <span className="text-red-500">No instructor</span>}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {!cls.instructor && <Badge variant="destructive" className="text-xs"><AlertCircle className="h-3 w-3 mr-1" />Cover needed</Badge>}
                            <Badge variant="outline">{cls.location}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-orange-500" />Alerts</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {classesWithoutInstructor.length > 0 && (
                    <div className="flex items-start gap-3 p-3 bg-red-50 rounded-lg border border-red-200">
                      <AlertCircle className="h-5 w-5 text-red-500 mt-0.5" />
                      <div>
                        <p className="font-medium text-red-700">Coverage Required</p>
                        <p className="text-sm text-red-600">{classesWithoutInstructor.length} class{classesWithoutInstructor.length !== 1 ? 'es' : ''} need an instructor</p>
                      </div>
                    </div>
                  )}
                  {overTrainingStudents.length > 0 && (
                    <div className="flex items-start gap-3 p-3 bg-orange-50 rounded-lg border border-orange-200" data-testid="alert-over-training-students">
                      <AlertTriangle className="h-5 w-5 text-orange-500 mt-0.5" />
                      <div>
                        <p className="font-medium text-orange-700">Over-Training Warning</p>
                        <p className="text-sm text-orange-600">{overTrainingStudents.length} student{overTrainingStudents.length !== 1 ? 's are' : ' is'} exceeding their weekly class limit</p>
                        <div className="mt-2 space-y-1">
                          {overTrainingStudents.slice(0, 3).map(student => (
                            <Link key={student.id} href={`/students/${student.id}`}>
                              <span className="text-xs text-orange-600 hover:underline cursor-pointer">
                                {student.firstName} {student.lastName} ({student.weeklyAttendanceCount}/{student.maxClassesPerWeek} classes)
                              </span>
                            </Link>
                          ))}
                          {overTrainingStudents.length > 3 && (
                            <p className="text-xs text-orange-500">+{overTrainingStudents.length - 3} more</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                  {classesWithoutInstructor.length === 0 && overTrainingStudents.length === 0 && (
                    <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg border border-green-200">
                      <CheckCircle2 className="h-5 w-5 text-green-500" />
                      <p className="text-green-700">All clear - no urgent actions needed</p>
                    </div>
                  )}
                  <Separator />
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-muted-foreground">Quick Actions</p>
                    <Button variant="outline" className="w-full justify-start" asChild>
                      <Link href="/classes"><ClipboardCheck className="h-4 w-4 mr-2" />Open Class Check-in</Link>
                    </Button>
                    <Button variant="outline" className="w-full justify-start" asChild>
                      <Link href="/students"><Users className="h-4 w-4 mr-2" />View All Students</Link>
                    </Button>
                    <Button variant="outline" className="w-full justify-start" asChild>
                      <Link href="/staff-leave"><CalendarClock className="h-4 w-4 mr-2" />Manage Staff Leave</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>

            {paymentTasks.length > 0 && (
              <Card className="border-red-200">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-red-500" />
                    Payment Follow-Up Tasks
                    <Badge variant="destructive" className="text-xs">{paymentTasks.filter(t => t.status === "pending").length} Open</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {paymentTasks.filter(t => t.status === "pending" || t.status === "in_progress").slice(0, 5).map(task => {
                      const isOverdue = task.dueDate && new Date(task.dueDate) < new Date();
                      const isDueToday = task.dueDate && new Date(task.dueDate).toDateString() === new Date().toDateString();
                      return (
                        <div key={task.id} className={`flex items-center justify-between p-3 rounded-lg border ${isOverdue ? "border-red-300 bg-red-50/50" : isDueToday ? "border-amber-300 bg-amber-50/50" : "border-gray-200"}`} data-testid={`task-payment-${task.id}`}>
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium">{task.title}</span>
                              {isOverdue && <Badge variant="destructive" className="text-[10px]">Overdue</Badge>}
                              {isDueToday && !isOverdue && <Badge className="bg-amber-500 text-[10px]">Due Today</Badge>}
                            </div>
                            <p className="text-xs text-muted-foreground line-clamp-2">{task.description?.split("\n")[0]}</p>
                            {task.dueDate && <p className="text-xs text-muted-foreground">Due: {new Date(task.dueDate).toLocaleDateString("en-GB")}</p>}
                          </div>
                          <div className="flex items-center gap-2">
                            {task.relatedStudentIds?.[0] && (
                              <Button variant="outline" size="sm" asChild data-testid={`link-task-student-${task.id}`}>
                                <Link href={`/students/${task.relatedStudentIds[0]}`}>View Student</Link>
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="default"
                              onClick={async () => {
                                try {
                                  const resp = await fetch(`/api/oos/tasks/${task.id}/complete`, { method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ notes: "Manually resolved" }) });
                                  if (!resp.ok) throw new Error("Failed");
                                  queryClient.invalidateQueries({ queryKey: ["/api/oos/tasks"] });
                                  toast({ title: "Task completed", description: "Payment follow-up marked as done" });
                                } catch (e) {
                                  toast({ title: "Error", description: "Could not complete task. Please try again.", variant: "destructive" });
                                }
                              }}
                              data-testid={`button-complete-task-${task.id}`}
                            >
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              Done
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* FOCUS TAB (from owner-focus) */}
          <TabsContent value="focus" className="space-y-4">
            {!oosEnabled ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                  <AlertTriangle className="w-12 h-12 mb-4" />
                  <h2 className="text-xl font-semibold mb-2">Focus Not Available</h2>
                  <p>The Owner Operating System insights are not enabled for your account.</p>
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <p className="text-muted-foreground">Your priorities based on your school's data</p>
                  <Button onClick={() => generateInsightsMutation.mutate()} disabled={generateInsightsMutation.isPending}>
                    {generateInsightsMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
                    Refresh
                  </Button>
                </div>
                {insightsLoading ? (
                  <div className="flex items-center justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>
                ) : openInsights.length === 0 ? (
                  <Card>
                    <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                      <CheckCircle2 className="w-12 h-12 mb-4 text-green-500" />
                      <h2 className="text-xl font-semibold mb-2">All Clear!</h2>
                      <p>No action items right now. Your school is running smoothly.</p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid gap-6">
                    {(['critical', 'important', 'growth', 'wins'] as const).map(category => {
                      const config = categoryConfig[category];
                      const categoryInsights = groupedInsights[category];
                      if (categoryInsights.length === 0 && category !== 'wins') return null;
                      return (
                        <Card key={category} className={`${config.border} border-2`}>
                          <CardHeader className={config.bg}>
                            <CardTitle className="flex items-center gap-2">
                              <config.icon className={`h-5 w-5 ${config.color}`} />
                              <span className={config.color}>{config.title}</span>
                              {categoryInsights.length > 0 && <Badge variant="secondary" className="ml-2">{categoryInsights.length}</Badge>}
                            </CardTitle>
                            <CardDescription>{config.description}</CardDescription>
                          </CardHeader>
                          <CardContent className="pt-4">
                            {categoryInsights.length === 0 ? (
                              <p className="text-muted-foreground text-sm py-4 text-center">
                                {category === 'wins' ? "Keep up the great work!" : "No items in this category"}
                              </p>
                            ) : (
                              <div className="space-y-3">
                                {categoryInsights.map(insight => (
                                  <div key={insight.id} className="p-4 border rounded-lg space-y-3">
                                    <div className="flex justify-between items-start gap-4">
                                      <div className="space-y-1 flex-1">
                                        <h3 className="font-medium">{insight.title}</h3>
                                        <p className="text-sm text-muted-foreground">{insight.summary}</p>
                                      </div>
                                      <Badge variant="outline" className="text-xs shrink-0">{insight.confidence}% confidence</Badge>
                                    </div>
                                    {insight.recommendedAction && (
                                      <div className="flex items-start gap-2 p-3 bg-muted/50 rounded-md">
                                        <ChevronRight className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                                        <p className="text-sm">{insight.recommendedAction}</p>
                                      </div>
                                    )}
                                    {category !== 'wins' && (
                                      <div className="flex gap-2 pt-2">
                                        <Button variant="ghost" size="sm" onClick={() => snoozeMutation.mutate(insight.id)}><Clock className="h-4 w-4 mr-1" />Snooze</Button>
                                        <Button variant="default" size="sm" onClick={() => resolveMutation.mutate(insight.id)}><CheckCircle2 className="h-4 w-4 mr-1" />Done</Button>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </TabsContent>

          {/* SCORECARD TAB (from owner-scorecard) */}
          <TabsContent value="scorecard" className="space-y-4">
            {!oosEnabled ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                  <AlertTriangle className="w-12 h-12 mb-4" />
                  <h2 className="text-xl font-semibold mb-2">Scorecard Not Available</h2>
                  <p>The Owner Operating System is not enabled for your account.</p>
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <p className="text-muted-foreground">Your school's health at a glance</p>
                  <Button onClick={() => generateScorecardMutation.mutate()} disabled={generateScorecardMutation.isPending}>
                    {generateScorecardMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
                    Refresh
                  </Button>
                </div>
                {scorecardLoading ? (
                  <div className="flex items-center justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>
                ) : !scorecard ? (
                  <Card>
                    <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                      <BarChart3 className="w-12 h-12 mb-4" />
                      <h2 className="text-xl font-semibold mb-2">No Scorecard Yet</h2>
                      <p className="text-center max-w-md mb-4">Generate your first weekly scorecard to see how your school is doing.</p>
                      <Button onClick={() => generateScorecardMutation.mutate()}>Generate Scorecard</Button>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-6">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>Week of {format(new Date(scorecard.weekStartDate), 'MMMM d, yyyy')}</span>
                    </div>
                    <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
                      <Card>
                        <CardHeader className="pb-2"><CardTitle className="text-sm font-medium flex items-center gap-2"><Users className="h-4 w-4" />Retention Health</CardTitle></CardHeader>
                        <CardContent>
                          <div className="flex items-center gap-3">
                            <div className={`h-4 w-4 rounded-full ${healthColors[scorecard.retentionHealth]}`} />
                            <span className="text-lg font-semibold">{healthLabels[scorecard.retentionHealth]}</span>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2"><CardTitle className="text-sm font-medium flex items-center gap-2"><TrendingUp className="h-4 w-4" />Progression Flow</CardTitle></CardHeader>
                        <CardContent>
                          <div className="flex items-center gap-3">
                            <div className={`h-4 w-4 rounded-full ${healthColors[scorecard.progressionFlow]}`} />
                            <span className="text-lg font-semibold">{healthLabels[scorecard.progressionFlow]}</span>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2"><CardTitle className="text-sm font-medium flex items-center gap-2"><BarChart3 className="h-4 w-4" />Capacity Efficiency</CardTitle></CardHeader>
                        <CardContent><div className="text-2xl font-bold">{scorecard.capacityEfficiency}%</div></CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2"><CardTitle className="text-sm font-medium flex items-center gap-2"><CircleDot className="h-4 w-4" />Overall Risk</CardTitle></CardHeader>
                        <CardContent>
                          <div className="flex items-center gap-3">
                            <div className={`h-4 w-4 rounded-full ${riskColors[scorecard.riskExposure]}`} />
                            <span className="text-lg font-semibold capitalize">{scorecard.riskExposure}</span>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                    <Card>
                      <CardHeader><CardTitle>Looking Ahead</CardTitle></CardHeader>
                      <CardContent><p className="text-muted-foreground">{scorecard.nextWeekPrediction}</p></CardContent>
                    </Card>
                  </div>
                )}
              </>
            )}
          </TabsContent>

          {/* STAFFING TAB */}
          <TabsContent value="staffing" className="space-y-4">
            <div className="flex justify-end">
              <Button variant="outline" size="sm" asChild>
                <Link href="/staff-leave"><CalendarClock className="h-4 w-4 mr-2" />Manage Staff Leave</Link>
              </Button>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Staff</CardTitle></CardHeader><CardContent><div className="text-3xl font-bold">{staff.length}</div></CardContent></Card>
              <Card className={staffOffToday.length > 0 ? "border-orange-300 bg-orange-50/50" : ""}>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Off Today</CardTitle></CardHeader>
                <CardContent><div className={`text-3xl font-bold ${staffOffToday.length > 0 ? 'text-orange-600' : 'text-green-600'}`}>{staffOffToday.length}</div></CardContent>
              </Card>
              <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Available Today</CardTitle></CardHeader><CardContent><div className="text-3xl font-bold text-green-600">{staff.length - staffOffToday.length}</div></CardContent></Card>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Card className={activeLeaveToday.length > 0 || staffOffToday.length > 0 ? "border-orange-300" : ""}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <UserMinus className="h-5 w-5 text-orange-500" />
                    Staff Off Today
                    {staffOffToday.length > 0 && <Badge variant="secondary" className="ml-auto">{staffOffToday.length}</Badge>}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {staffOffToday.length === 0 && activeLeaveToday.length === 0 ? (
                    <div className="flex items-center gap-3 p-4 bg-green-50 rounded-lg">
                      <CheckCircle2 className="h-5 w-5 text-green-500" />
                      <p className="text-green-700">All staff available today</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {activeLeaveToday.map(leave => {
                        const leaveTypeLabels: Record<string, string> = {
                          holiday: 'Holiday',
                          sick: 'Sick Leave',
                          personal: 'Personal',
                          other: 'Other',
                          training: 'Training',
                          compassionate: 'Compassionate',
                        };
                        const leaveTypeColors: Record<string, string> = {
                          holiday: 'bg-blue-100 text-blue-700 border-blue-200',
                          sick: 'bg-red-100 text-red-700 border-red-200',
                          personal: 'bg-purple-100 text-purple-700 border-purple-200',
                          training: 'bg-cyan-100 text-cyan-700 border-cyan-200',
                          compassionate: 'bg-pink-100 text-pink-700 border-pink-200',
                          other: 'bg-gray-100 text-gray-700 border-gray-200',
                        };
                        const daysRemaining = Math.ceil((new Date(leave.endDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
                        return (
                          <div key={leave.id} className="flex items-center justify-between p-3 bg-orange-50 rounded-lg border border-orange-200" data-testid={`staff-off-${leave.id}`}>
                            <div className="flex-1">
                              <p className="font-medium">{leave.staffName}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <Badge variant="outline" className={`text-xs ${leaveTypeColors[leave.type] || leaveTypeColors.other}`}>
                                  {leaveTypeLabels[leave.type] || leave.type}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {new Date(leave.startDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} — {new Date(leave.endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                                </span>
                              </div>
                              {leave.reason && <p className="text-xs text-muted-foreground mt-1">{leave.reason}</p>}
                            </div>
                            <div className="text-right flex flex-col items-end gap-1">
                              {daysRemaining > 0 ? (
                                <span className="text-xs text-orange-600">{daysRemaining}d left</span>
                              ) : (
                                <span className="text-xs text-green-600">Last day</span>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 text-xs text-destructive hover:text-destructive hover:bg-destructive/10 px-2"
                                onClick={() => cancelLeaveMutation.mutate(leave.id)}
                                disabled={cancelLeaveMutation.isPending}
                                data-testid={`button-cancel-leave-${leave.id}`}
                              >
                                <X className="h-3 w-3 mr-1" />
                                Cancel
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                      {staffOffToday.filter(s => !activeLeaveToday.some(l => l.staffMemberId === s.id)).map(member => (
                        <div key={member.id} className="flex items-center justify-between p-3 bg-orange-50 rounded-lg border border-orange-200">
                          <div>
                            <p className="font-medium">{member.firstName} {member.lastName}</p>
                            <Badge variant="outline" className="text-xs bg-gray-100 text-gray-700 border-gray-200 mt-1">
                              {member.status === 'sick' ? 'Sick' : 'On Leave'}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CalendarClock className="h-5 w-5 text-blue-500" />
                    Upcoming Leave (Next 14 Days)
                    {upcomingLeave.filter(l => l.startDate > new Date().toISOString().split('T')[0]).length > 0 && (
                      <Badge variant="secondary" className="ml-auto">{upcomingLeave.filter(l => l.startDate > new Date().toISOString().split('T')[0]).length}</Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {(() => {
                    const todayStr = new Date().toISOString().split('T')[0];
                    const futureLeave = upcomingLeave.filter(l => l.endDate >= todayStr);
                    if (futureLeave.length === 0) {
                      return (
                        <div className="flex items-center gap-3 p-4 bg-green-50 rounded-lg">
                          <CheckCircle2 className="h-5 w-5 text-green-500" />
                          <p className="text-green-700">No upcoming leave booked</p>
                        </div>
                      );
                    }
                    return (
                      <div className="space-y-2 max-h-80 overflow-y-auto">
                        {futureLeave.map(leave => {
                          const isToday = leave.startDate <= todayStr && leave.endDate >= todayStr;
                          const leaveTypeLabels: Record<string, string> = {
                            holiday: 'Holiday', sick: 'Sick', personal: 'Personal',
                            other: 'Other', training: 'Training', compassionate: 'Compassionate',
                          };
                          return (
                            <div key={leave.id} className={`flex items-center justify-between p-3 rounded-lg border ${isToday ? 'bg-orange-50 border-orange-200' : 'bg-blue-50 border-blue-200'}`}>
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <p className="font-medium text-sm">{leave.staffName}</p>
                                  {isToday && <Badge variant="outline" className="text-[10px] h-4 border-orange-300 text-orange-600">Today</Badge>}
                                </div>
                                <div className="flex items-center gap-2 mt-1">
                                  <span className="text-xs text-muted-foreground">
                                    {leaveTypeLabels[leave.type] || leave.type}
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    {new Date(leave.startDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} — {new Date(leave.endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </CardContent>
              </Card>
            </div>

            {leaveRequests.length > 0 && (
              <Card className="border-orange-300 bg-orange-50/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-orange-500" />
                    Pending Leave Requests
                    <Badge variant="secondary" className="ml-auto">{leaveRequests.length} awaiting approval</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {leaveRequests.map(req => {
                      const leaveLabels: Record<string, string> = {
                        holiday: 'Holiday', sick: 'Sick Leave', personal: 'Personal',
                        other: 'Other', training: 'Training', compassionate: 'Compassionate',
                      };
                      return (
                        <div key={req.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white rounded-lg border" data-testid={`staffing-pending-leave-${req.id}`}>
                          <div className="flex-1">
                            <p className="font-medium">{req.staffName}</p>
                            <p className="text-xs text-muted-foreground">
                              {leaveLabels[req.type] || req.type} — {new Date(req.startDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} to {new Date(req.endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                            </p>
                            {req.reason && <p className="text-xs text-muted-foreground mt-0.5">{req.reason}</p>}
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => rejectLeaveMutation.mutate({ id: req.id })}
                              disabled={rejectLeaveMutation.isPending}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              data-testid={`button-staffing-reject-${req.id}`}
                            >
                              <X className="h-4 w-4 mr-1" />
                              Reject
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => approveLeaveMutation.mutate(req.id)}
                              disabled={approveLeaveMutation.isPending}
                              className="bg-green-600 hover:bg-green-700"
                              data-testid={`button-staffing-approve-${req.id}`}
                            >
                              <CheckCircle2 className="h-4 w-4 mr-1" />
                              Approve
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-orange-500" />Coverage Alerts</CardTitle></CardHeader>
                <CardContent>
                  {classesWithoutInstructor.length === 0 ? (
                    <div className="flex items-center gap-3 p-4 bg-green-50 rounded-lg"><CheckCircle2 className="h-5 w-5 text-green-500" /><p className="text-green-700">All classes have instructors assigned</p></div>
                  ) : (
                    <div className="space-y-2">
                      {classesWithoutInstructor.map(cls => (
                        <div key={cls.id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-200">
                          <div><p className="font-medium text-red-700">{cls.name}</p><p className="text-sm text-red-600">{cls.time}</p></div>
                          <Badge variant="destructive">Cover needed</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><ExternalLink className="h-5 w-5" />Staffing Links</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  <Button variant="outline" className="w-full justify-start" asChild><Link href="/staff-leave"><CalendarClock className="h-4 w-4 mr-2" />Leave & Holidays{leaveRequests.length > 0 && <Badge variant="secondary" className="ml-auto">{leaveRequests.length} pending</Badge>}</Link></Button>
                  <Button variant="outline" className="w-full justify-start" asChild><Link href="/classes"><Calendar className="h-4 w-4 mr-2" />Class Schedule</Link></Button>
                  <Button variant="outline" className="w-full justify-start" asChild><Link href="/users"><Users className="h-4 w-4 mr-2" />Staff Directory</Link></Button>
                  <Button variant="outline" className="w-full justify-start" asChild><Link href="/settings"><Settings className="h-4 w-4 mr-2" />School Settings</Link></Button>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader><CardTitle>Team Overview</CardTitle></CardHeader>
              <CardContent>
                {staff.length === 0 ? <p className="text-muted-foreground text-center py-8">No staff members yet.</p> : (
                  <div className="space-y-3">
                    {staff.map(member => {
                      const isOff = staffOffToday.some(s => s.id === member.id);
                      const memberLeave = activeLeaveToday.find(l => l.staffMemberId === member.id);
                      return (
                        <div key={member.id} className={`flex items-center justify-between border-b pb-2 ${isOff ? 'opacity-60' : ''}`}>
                          <div className="flex items-center gap-3">
                            <div className={`w-2 h-2 rounded-full ${isOff ? 'bg-orange-500' : 'bg-green-500'}`} />
                            <div>
                              <p className="font-medium">{member.firstName} {member.lastName}</p>
                              <p className="text-sm text-muted-foreground">{member.email}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {isOff && (
                              <Badge variant="outline" className="text-xs border-orange-300 text-orange-600">
                                {memberLeave ? (memberLeave.type === 'holiday' ? 'Holiday' : memberLeave.type === 'sick' ? 'Sick' : memberLeave.type) : (member.status === 'sick' ? 'Sick' : 'Off')}
                              </Badge>
                            )}
                            <Badge variant="outline">{labelsMap[member.role] || member.role}</Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* STUDENTS TAB */}
          <TabsContent value="students" className="space-y-4">
            <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
              <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Active Students</CardTitle><CheckCircle2 className="h-4 w-4 text-green-500" /></CardHeader><CardContent><div className="text-2xl font-bold text-green-600">{activeStudents.length}</div></CardContent></Card>
              <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Inactive/Paused</CardTitle><AlertTriangle className="h-4 w-4 text-orange-500" /></CardHeader><CardContent><div className="text-2xl font-bold text-orange-600">{inactiveStudents.length}</div></CardContent></Card>
              <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Ready to Grade</CardTitle><Award className="h-4 w-4 text-blue-500" /></CardHeader><CardContent><div className="text-2xl font-bold text-blue-600">{studentsReadyToGrade.length}</div></CardContent></Card>
              <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Avg Attendance</CardTitle><ClipboardCheck className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{students.length > 0 ? Math.round(students.reduce((sum, s) => sum + s.attendanceRate, 0) / students.length) : 0}%</div></CardContent></Card>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><ExternalLink className="h-5 w-5" />Student Operations</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  <Button variant="outline" className="w-full justify-start" asChild><Link href="/bulk-promotions"><Award className="h-4 w-4 mr-2" />Belt Promotions{studentsReadyToGrade.length > 0 && <Badge variant="secondary" className="ml-auto">{studentsReadyToGrade.length} ready</Badge>}</Link></Button>
                  <Button variant="outline" className="w-full justify-start" asChild><Link href="/testing-candidates"><FileText className="h-4 w-4 mr-2" />Testing Candidates</Link></Button>
                  <Button variant="outline" className="w-full justify-start" asChild><Link href="/reports"><ClipboardCheck className="h-4 w-4 mr-2" />Attendance Reports</Link></Button>
                  <Button variant="outline" className="w-full justify-start" asChild><Link href="/students"><Users className="h-4 w-4 mr-2" />All Students</Link></Button>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><GraduationCap className="h-5 w-5" />Grading Candidates</CardTitle></CardHeader>
                <CardContent>
                  {studentsReadyToGrade.length === 0 ? <p className="text-muted-foreground text-center py-8">No students currently meet grading criteria</p> : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {studentsReadyToGrade.slice(0, 5).map(student => (
                        <div key={student.id} className="flex items-center justify-between p-2 bg-green-50 rounded-lg">
                          <div><p className="font-medium">{student.firstName} {student.lastName}</p><p className="text-sm text-muted-foreground">{student.rank}</p></div>
                          <Badge variant="secondary">{student.attendanceRate}%</Badge>
                        </div>
                      ))}
                      {studentsReadyToGrade.length > 5 && <Button variant="link" className="w-full" asChild><Link href="/bulk-promotions">View all {studentsReadyToGrade.length} candidates</Link></Button>}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* HEALTH TAB */}
          <TabsContent value="health" className="space-y-4">
            <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
              <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Active Students</CardTitle><Users className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{activeStudents.length}</div><p className="text-xs text-muted-foreground">currently enrolled</p></CardContent></Card>
              <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Attendance This Month</CardTitle><ClipboardCheck className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{monthlyAttendanceRate}%</div><p className="text-xs text-muted-foreground">average rate</p></CardContent></Card>
              <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">New Joins</CardTitle><UserPlus className="h-4 w-4 text-green-500" /></CardHeader><CardContent><div className="text-2xl font-bold text-green-600">{newJoinsThisMonth.length}</div><p className="text-xs text-muted-foreground">this month</p></CardContent></Card>
              <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Leavers</CardTitle><TrendingDown className="h-4 w-4 text-red-500" /></CardHeader><CardContent><div className="text-2xl font-bold text-red-600">{leaversTotal.length}</div><p className="text-xs text-muted-foreground">inactive/cancelled total</p></CardContent></Card>
            </div>
            <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
              <Card><CardHeader><CardTitle>Retention Rate</CardTitle></CardHeader><CardContent><div className="text-4xl font-bold text-blue-600">{students.length > 0 ? Math.round((activeStudents.length / students.length) * 100) : 0}%</div><p className="text-muted-foreground text-sm mt-1">Active vs total students</p></CardContent></Card>
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2">Attrition Rate <TrendingDown className="h-4 w-4 text-red-500" /></CardTitle></CardHeader>
                <CardContent>
                  <div className={`text-4xl font-bold ${students.length > 0 && Math.round((leaversTotal.length / students.length) * 100) > 20 ? 'text-red-600' : students.length > 0 && Math.round((leaversTotal.length / students.length) * 100) > 10 ? 'text-orange-500' : 'text-green-600'}`}>
                    {students.length > 0 ? Math.round((leaversTotal.length / students.length) * 100) : 0}%
                  </div>
                  <p className="text-muted-foreground text-sm mt-1">{leaversTotal.length} of {students.length} students lost</p>
                </CardContent>
              </Card>
              <Card><CardHeader><CardTitle>Class Utilisation</CardTitle></CardHeader><CardContent><div className="text-4xl font-bold text-purple-600">{classes.length > 0 ? Math.round(classes.reduce((sum, c) => sum + (c.enrolled / c.capacity) * 100, 0) / classes.length) : 0}%</div><p className="text-muted-foreground text-sm mt-1">Average capacity used</p></CardContent></Card>
              <Card><CardHeader><CardTitle>Staff Ratio</CardTitle></CardHeader><CardContent><div className="text-4xl font-bold text-green-600">1:{staff.length > 0 ? Math.round(activeStudents.length / staff.length) : 0}</div><p className="text-muted-foreground text-sm mt-1">Staff to student ratio</p></CardContent></Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-orange-500" />
                  Retention & Risk Report
                </CardTitle>
                <p className="text-sm text-muted-foreground">Active students showing signs of disengagement</p>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 grid-cols-1 md:grid-cols-3">
                  <div className="border rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="h-3 w-3 rounded-full bg-yellow-500" />
                      <h4 className="font-semibold text-sm">Missed 2+ Consecutive Sessions</h4>
                    </div>
                    <div className="text-3xl font-bold text-yellow-600 mb-2">{riskStudents.missed2Sessions.length}</div>
                    {riskStudents.missed2Sessions.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No students at risk</p>
                    ) : (
                      <div className="space-y-1 max-h-48 overflow-y-auto">
                        {riskStudents.missed2Sessions.map(s => (
                          <Link key={s.id} href={`/students/${s.id}`}>
                            <div className="flex items-center justify-between p-2 rounded-md hover:bg-yellow-50 dark:hover:bg-yellow-900/10 cursor-pointer text-sm">
                              <span className="font-medium">{s.firstName} {s.lastName}</span>
                              <span className="text-xs text-muted-foreground">{s.school}</span>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="h-3 w-3 rounded-full bg-orange-500" />
                      <h4 className="font-semibold text-sm">Absent 7+ Days</h4>
                    </div>
                    <div className="text-3xl font-bold text-orange-600 mb-2">{riskStudents.missed7Days.length}</div>
                    {riskStudents.missed7Days.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No students at risk</p>
                    ) : (
                      <div className="space-y-1 max-h-48 overflow-y-auto">
                        {riskStudents.missed7Days.map(s => (
                          <Link key={s.id} href={`/students/${s.id}`}>
                            <div className="flex items-center justify-between p-2 rounded-md hover:bg-orange-50 dark:hover:bg-orange-900/10 cursor-pointer text-sm">
                              <span className="font-medium">{s.firstName} {s.lastName}</span>
                              <span className="text-xs text-muted-foreground">{s.school}</span>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="h-3 w-3 rounded-full bg-red-500" />
                      <h4 className="font-semibold text-sm">Absent 14+ Days</h4>
                    </div>
                    <div className="text-3xl font-bold text-red-600 mb-2">{riskStudents.missed14Days.length}</div>
                    {riskStudents.missed14Days.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No students at risk</p>
                    ) : (
                      <div className="space-y-1 max-h-48 overflow-y-auto">
                        {riskStudents.missed14Days.map(s => (
                          <Link key={s.id} href={`/students/${s.id}`}>
                            <div className="flex items-center justify-between p-2 rounded-md hover:bg-red-50 dark:hover:bg-red-900/10 cursor-pointer text-sm">
                              <span className="font-medium">{s.firstName} {s.lastName}</span>
                              <span className="text-xs text-muted-foreground">{s.school}</span>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* STAFF ASSESSMENTS TAB */}
          <TabsContent value="assessments" className="space-y-4">
            <StaffAssessments />
          </TabsContent>

          {/* FORMS TAB */}
          <TabsContent value="forms" className="space-y-4">
            <SchoolForms />
          </TabsContent>

          {/* PLAYBOOKS TAB (from owner-playbooks) */}
          {isFullOos && (
            <TabsContent value="playbooks" className="space-y-4">
              {playbooksLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>
              ) : playbooks.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                    <BookOpen className="w-12 h-12 mb-4" />
                    <h2 className="text-xl font-semibold mb-2">No Playbooks Yet</h2>
                    <p>Playbooks will appear here once they're created.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4">
                  {playbooks.map(playbook => {
                    const CategoryIcon = categoryIcons[playbook.category] || BookOpen;
                    const steps = parseSteps(playbook.steps);
                    const messages = parseMessages(playbook.suggestedMessages);
                    const isExpanded = expandedPlaybook === playbook.id;
                    return (
                      <Card key={playbook.id}>
                        <Collapsible open={isExpanded} onOpenChange={() => setExpandedPlaybook(isExpanded ? null : playbook.id)}>
                          <CollapsibleTrigger className="w-full">
                            <CardHeader className="hover:bg-muted/50 transition-colors">
                              <div className="flex items-start justify-between gap-4">
                                <div className="flex items-start gap-3">
                                  <div className={`p-2 rounded-lg ${categoryColors[playbook.category] || categoryColors.general}`}><CategoryIcon className="h-5 w-5" /></div>
                                  <div className="text-left">
                                    <CardTitle className="text-lg flex items-center gap-2">{playbook.title}{playbook.isSystemPlaybook === 1 && <Badge variant="secondary" className="text-xs">Built-in</Badge>}</CardTitle>
                                    {playbook.description && <CardDescription className="mt-1">{playbook.description}</CardDescription>}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Badge variant="outline" className="capitalize">{playbook.category}</Badge>
                                  {isExpanded ? <ChevronDown className="h-5 w-5 text-muted-foreground" /> : <ChevronRight className="h-5 w-5 text-muted-foreground" />}
                                </div>
                              </div>
                            </CardHeader>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <CardContent className="pt-0 space-y-6">
                              {steps.length > 0 && (
                                <div className="space-y-3">
                                  <h4 className="font-medium flex items-center gap-2"><ListCheck className="h-4 w-4" />Steps</h4>
                                  <div className="space-y-3 pl-6">
                                    {steps.map((step, index) => (
                                      <div key={index} className="relative pl-6 pb-3 border-l-2 border-muted last:pb-0">
                                        <div className="absolute -left-[9px] top-0 h-4 w-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">{step.order}</div>
                                        <div className="space-y-1"><h5 className="font-medium">{step.title}</h5><p className="text-sm text-muted-foreground">{step.description}</p><p className="text-sm text-primary">Action: {step.action}</p></div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {messages.length > 0 && (
                                <div className="space-y-3">
                                  <h4 className="font-medium flex items-center gap-2"><MessageSquare className="h-4 w-4" />Suggested Messages</h4>
                                  <div className="space-y-3">
                                    {messages.map((msg, index) => (
                                      <div key={index} className="p-4 bg-muted/50 rounded-lg space-y-2">
                                        <div className="font-medium text-sm">{msg.title}</div>
                                        <p className="text-sm text-muted-foreground whitespace-pre-wrap">{msg.message}</p>
                                        <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(msg.message); }}>Copy Message</Button>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </CardContent>
                          </CollapsibleContent>
                        </Collapsible>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          )}

          {/* SETTINGS TAB */}
          <TabsContent value="settings" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><UserCog className="h-5 w-5" />Role Display Names</CardTitle>
                <CardDescription>Customise how role names appear. Maximum 30 characters.</CardDescription>
              </CardHeader>
              <CardContent>
                {labelsLoading ? <p className="text-muted-foreground">Loading...</p> : (
                  <div className="space-y-4">
                    {ROLE_ORDER.map(roleKey => (
                      <div key={roleKey} className="flex items-center gap-4">
                        <div className="w-32"><Label className="text-sm text-muted-foreground capitalize">{roleKey.replace('_', ' ')}</Label></div>
                        {editingRole === roleKey ? (
                          <div className="flex items-center gap-2 flex-1">
                            <Input value={editValue} onChange={(e) => setEditValue(e.target.value)} className="max-w-xs" maxLength={30} onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') handleCancel(); }} />
                            <span className="text-xs text-muted-foreground">{editValue.length}/30</span>
                            <Button size="icon" variant="ghost" onClick={handleSave} disabled={isUpdating}><Save className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" onClick={handleCancel}><X className="h-4 w-4" /></Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 flex-1">
                            <span className="font-medium">{labelsMap[roleKey] || roleKey}</span>
                            {can("roles.rename") && <Button size="icon" variant="ghost" onClick={() => handleStartEdit(roleKey)}><Pencil className="h-4 w-4" /></Button>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Preview</CardTitle></CardHeader>
              <CardContent><div className="flex flex-wrap gap-2">{ROLE_ORDER.map(roleKey => <Badge key={roleKey} variant="outline" className="text-sm">{labelsMap[roleKey] || roleKey}</Badge>)}</div></CardContent>
            </Card>

            {isLeadershipEnabled && (
              <Card data-testid="card-leadership-setup">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Award className="h-5 w-5" />Leadership Setup</CardTitle>
                  <CardDescription>Manage your leadership programme members and levels.</CardDescription>
                </CardHeader>
                <CardContent>
                  {leadershipLoading ? (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading...
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 rounded-lg bg-muted/50">
                          <div className="text-2xl font-bold" data-testid="stat-leadership-members">
                            {leadershipSummary?.totalActive ?? 0}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Active members ({leadershipSummary?.staffCount ?? 0} staff, {leadershipSummary?.studentCount ?? 0} students)
                          </p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted/50">
                          <div className="text-2xl font-bold" data-testid="stat-leadership-levels">
                            {leadershipSummary?.levelsCount ?? 0}
                          </div>
                          <p className="text-sm text-muted-foreground">Leadership levels</p>
                        </div>
                      </div>
                      <Button asChild className="w-full" data-testid="button-open-leadership-setup">
                        <Link href="/leadership-setup">
                          <Award className="h-4 w-4 mr-2" />
                          Open Leadership Setup
                        </Link>
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
