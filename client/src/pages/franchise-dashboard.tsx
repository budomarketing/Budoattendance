import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  LineChart, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend, Bar, Line, CartesianGrid,
} from "recharts";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Building2, Users, Loader2, Ban, PlayCircle, XCircle, Network, UserMinus,
  PoundSterling, AlertTriangle, Shield, Bell, TrendingUp, Search, Download,
  CheckCircle2, Plus, BarChart3, Target, Eye, Upload, ClipboardList, GitCompareArrows,
  Check, Circle,
} from "lucide-react";

interface HQSummary {
  totalSchools: number;
  activeStudents: number;
  prospectsThisMonth: number;
  trialsBooked: number;
  trialsAttended: number;
  trialsConverted: number;
  trialShowRate: number;
  trialConversionRate: number;
  avgAttendancePerStudent: number;
  atRisk14: number;
  atRisk30: number;
  atRisk60: number;
}

interface LeaderboardEntry {
  schoolUserId: string;
  schoolName: string;
  studentCount: number;
  netGrowth30d: number;
  attendanceRate30d: number;
  trialsBooked: number;
  showRate: number;
  conversionRate: number;
  atRisk30d: number;
  complianceWarnings: number;
  healthScore: number;
}

interface TrendsData {
  studentGrowth: { month: string; label: string; count: number }[];
  attendanceTrend: { week: string; label: string; count: number }[];
  trialsTrend: { week: string; label: string; booked: number; attended: number; converted: number }[];
}

interface SchoolDetail {
  schoolUserId: string;
  schoolName: string;
  kpis: Record<string, any>;
  attendanceTrend: { label: string; count: number }[];
  studentTrend: { label: string; count: number }[];
  complianceItems: { id: string; title: string; category: string; effectiveDate: string; hasVersion: boolean }[];
  tasks: HQTask[];
}

interface ComplianceItem {
  id: string;
  schoolUserId: string;
  schoolName: string;
  title: string;
  category: string;
  effectiveDate: string;
  hasVersion: boolean;
}

interface HQAlert {
  id: string;
  franchiseGroupId: string;
  schoolUserId: string;
  schoolName: string;
  reason: string;
  severity: string;
  resolvedAt: string | null;
  createdAt: string;
}

interface HQTask {
  id: string;
  schoolUserId: string;
  title: string;
  priority: string;
  assignedTo: string;
  dueDate: string;
  status: string;
}

interface FranchiseGroup {
  id: string;
  name: string;
  ownerShare: number;
  isActive: number;
}

interface FranchiseMember {
  id: string;
  schoolName: string | null;
  inviteEmail: string;
  status: "active" | "pending" | "suspended" | "removed";
  studentCount: number;
  joinedAt: string | null;
  inviteCode: string | null;
}

interface FranchiseStats {
  totalSchools: number;
  pendingInvites: number;
  totalStudents: number;
  estimatedMonthlyRevenue: number;
}

interface FranchiseDashboardData {
  group: FranchiseGroup;
  members: FranchiseMember[];
  stats: FranchiseStats;
}

const memberStatusConfig: Record<string, { label: string; className: string }> = {
  active: { label: "Active", className: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 border-green-200" },
  pending: { label: "Pending", className: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200" },
  suspended: { label: "Suspended", className: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 border-red-200" },
  removed: { label: "Removed", className: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300 border-gray-200" },
};

function formatPence(pence: number): string {
  return `£${(pence / 100).toFixed(2)}`;
}

function healthScoreColor(score: number) {
  if (score >= 70) return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300";
  if (score >= 40) return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300";
  return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300";
}

const severityConfig: Record<string, { className: string }> = {
  info: { className: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200" },
  warning: { className: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200" },
  critical: { className: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 border-red-200" },
};

export default function FranchiseDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedSchool, setSelectedSchool] = useState<string | null>(null);
  const [schoolSearch, setSchoolSearch] = useState("");
  const [compCategoryFilter, setCompCategoryFilter] = useState("all");
  const [compSchoolFilter, setCompSchoolFilter] = useState("all");
  const [alertSeverityFilter, setAlertSeverityFilter] = useState("all");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState("medium");
  const [newTaskDueDate, setNewTaskDueDate] = useState("");
  const [showStudents, setShowStudents] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const { data: franchiseStatus, isLoading: statusLoading } = useQuery<{ enabled: boolean }>({
    queryKey: ["franchise-status"],
    queryFn: () => fetch("/api/franchise/status").then(r => r.json()),
  });

  const { data: summary, isLoading: summaryLoading } = useQuery<HQSummary>({
    queryKey: ["hq-summary"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/hq/summary");
      return res.json();
    },
    enabled: franchiseStatus?.enabled === true,
  });

  const { data: leaderboard = [], isLoading: leaderboardLoading } = useQuery<LeaderboardEntry[]>({
    queryKey: ["hq-leaderboard"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/hq/leaderboard");
      return res.json();
    },
    enabled: franchiseStatus?.enabled === true,
  });

  const { data: trends } = useQuery<TrendsData>({
    queryKey: ["hq-trends"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/hq/trends");
      return res.json();
    },
    enabled: franchiseStatus?.enabled === true,
  });

  const { data: schoolDetail, isLoading: schoolDetailLoading } = useQuery<SchoolDetail>({
    queryKey: ["hq-school", selectedSchool],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/hq/schools/${selectedSchool}`);
      return res.json();
    },
    enabled: !!selectedSchool,
  });

  const { data: schoolStudents = [], isLoading: studentsLoading } = useQuery<any[]>({
    queryKey: ["hq-school-students", selectedSchool],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/hq/schools/${selectedSchool}/students`);
      return res.json();
    },
    enabled: !!selectedSchool && showStudents,
  });

  const { data: selectedStudentDetail, isLoading: studentDetailLoading } = useQuery<any>({
    queryKey: ["hq-school-student", selectedSchool, selectedStudentId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/hq/schools/${selectedSchool}/students/${selectedStudentId}`);
      return res.json();
    },
    enabled: !!selectedSchool && !!selectedStudentId,
  });

  const { data: compliance = [] } = useQuery<ComplianceItem[]>({
    queryKey: ["hq-compliance"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/hq/compliance");
      return res.json();
    },
    enabled: franchiseStatus?.enabled === true,
  });

  const { data: alerts = [], refetch: refetchAlerts } = useQuery<HQAlert[]>({
    queryKey: ["hq-alerts"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/hq/alerts");
      return res.json();
    },
    enabled: franchiseStatus?.enabled === true,
  });

  const { data: franchiseData, isLoading: franchiseLoading } = useQuery<FranchiseDashboardData>({
    queryKey: ["franchise-dashboard"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/franchise/dashboard");
      return res.json();
    },
    enabled: franchiseStatus?.enabled === true,
  });

  const { data: onboardingData = [] } = useQuery<any[]>({
    queryKey: ["hq-onboarding"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/hq/onboarding-all");
      return res.json();
    },
    enabled: franchiseStatus?.enabled === true,
  });

  const resolveAlertMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("PATCH", `/api/hq/alerts/${id}/resolve`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hq-alerts"] });
      toast({ title: "Alert Resolved", description: "The alert has been marked as resolved." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to resolve alert.", variant: "destructive" });
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: async (data: { schoolUserId: string; title: string; priority: string; assignedTo: string; dueDate: string }) => {
      const res = await apiRequest("POST", "/api/hq/tasks", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hq-school", selectedSchool] });
      setNewTaskTitle("");
      setNewTaskDueDate("");
      toast({ title: "Task Created", description: "Network task has been created." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create task.", variant: "destructive" });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<HQTask> }) => {
      const res = await apiRequest("PATCH", `/api/hq/tasks/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hq-school", selectedSchool] });
      toast({ title: "Task Updated", description: "Task status has been updated." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update task.", variant: "destructive" });
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await apiRequest("PATCH", `/api/franchise/members/${id}/status`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["franchise-dashboard"] });
      toast({ title: "Status Updated", description: "Member status has been updated." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update member status.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/franchise/members/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["franchise-dashboard"] });
      toast({ title: "Member Removed", description: "The member has been removed from the network." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove member.", variant: "destructive" });
    },
  });

  const releaseMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/franchise/members/${id}/release`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["franchise-dashboard"] });
      toast({ title: "School Released", description: "The school has been released to independent." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to release member.", variant: "destructive" });
    },
  });

  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [uploadTarget, setUploadTarget] = useState<ComplianceItem | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadForm, setUploadForm] = useState({ objectPath: "", fileName: "", fileSize: 0, versionLabel: "1.0", effectiveDate: "" });
  const [showNewDocDialog, setShowNewDocDialog] = useState(false);
  const [newDocForm, setNewDocForm] = useState({ schoolUserId: "", title: "", description: "", objectPath: "", fileName: "", fileSize: 0, versionLabel: "1.0", effectiveDate: "" });
  const [compareMode, setCompareMode] = useState(false);
  const [compareSchoolIds, setCompareSchoolIds] = useState<Set<string>>(new Set());

  const handleComplianceUpload = async (file: File) => {
    setUploadingFile(true);
    try {
      const contentType = file.type || "application/octet-stream";
      const urlRes = await fetch("/api/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: file.name, size: file.size, contentType }),
      });
      if (!urlRes.ok) {
        toast({ title: "Upload failed", description: "Could not get upload URL.", variant: "destructive" });
        setUploadingFile(false);
        return;
      }
      const { uploadURL, objectPath } = await urlRes.json();
      const putRes = await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": contentType } });
      if (!putRes.ok) {
        toast({ title: "Upload failed", description: "File upload did not complete.", variant: "destructive" });
        setUploadingFile(false);
        return;
      }
      const normalizedPath = objectPath.startsWith("/objects") ? objectPath : `/objects${objectPath}`;
      setUploadForm(prev => ({ ...prev, objectPath: normalizedPath, fileName: file.name, fileSize: file.size }));
      toast({ title: "File uploaded", description: file.name });
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
    }
    setUploadingFile(false);
  };

  const handleSaveComplianceUpload = async () => {
    if (!uploadTarget || !uploadForm.objectPath) return;
    try {
      await apiRequest("POST", `/api/hq/compliance/${uploadTarget.id}/upload`, uploadForm);
      queryClient.invalidateQueries({ queryKey: ["hq-compliance"] });
      setShowUploadDialog(false);
      setUploadTarget(null);
      setUploadForm({ objectPath: "", fileName: "", fileSize: 0, versionLabel: "1.0", effectiveDate: "" });
      toast({ title: "Document uploaded", description: `Compliance document uploaded for ${uploadTarget.schoolName}.` });
    } catch {
      toast({ title: "Error", description: "Failed to save compliance document.", variant: "destructive" });
    }
  };

  const handleNewDocFileUpload = async (file: File) => {
    setUploadingFile(true);
    try {
      const contentType = file.type || "application/octet-stream";
      const urlRes = await fetch("/api/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: file.name, size: file.size, contentType }),
      });
      if (!urlRes.ok) {
        toast({ title: "Upload failed", description: "Could not get upload URL.", variant: "destructive" });
        setUploadingFile(false);
        return;
      }
      const { uploadURL, objectPath } = await urlRes.json();
      const putRes = await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": contentType } });
      if (!putRes.ok) {
        toast({ title: "Upload failed", description: "File upload did not complete.", variant: "destructive" });
        setUploadingFile(false);
        return;
      }
      const normalizedPath = objectPath.startsWith("/objects") ? objectPath : `/objects${objectPath}`;
      setNewDocForm(prev => ({ ...prev, objectPath: normalizedPath, fileName: file.name, fileSize: file.size }));
      toast({ title: "File uploaded", description: file.name });
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
    }
    setUploadingFile(false);
  };

  const handleSaveNewDoc = async () => {
    if (!newDocForm.schoolUserId || !newDocForm.title || !newDocForm.objectPath) return;
    try {
      await apiRequest("POST", "/api/hq/compliance/create-document", newDocForm);
      queryClient.invalidateQueries({ queryKey: ["hq-compliance"] });
      setShowNewDocDialog(false);
      setNewDocForm({ schoolUserId: "", title: "", description: "", objectPath: "", fileName: "", fileSize: 0, versionLabel: "1.0", effectiveDate: "" });
      toast({ title: "Document created", description: "Compliance document has been created and uploaded." });
    } catch {
      toast({ title: "Error", description: "Failed to create compliance document.", variant: "destructive" });
    }
  };

  const filteredLeaderboard = useMemo(() => {
    if (!schoolSearch) return leaderboard;
    return leaderboard.filter(s => s.schoolName.toLowerCase().includes(schoolSearch.toLowerCase()));
  }, [leaderboard, schoolSearch]);

  const filteredCompliance = useMemo(() => {
    let items = compliance;
    if (compCategoryFilter !== "all") items = items.filter(c => c.category === compCategoryFilter);
    if (compSchoolFilter !== "all") items = items.filter(c => c.schoolUserId === compSchoolFilter);
    return items;
  }, [compliance, compCategoryFilter, compSchoolFilter]);

  const filteredAlerts = useMemo(() => {
    if (alertSeverityFilter === "all") return alerts;
    return alerts.filter(a => a.severity === alertSeverityFilter);
  }, [alerts, alertSeverityFilter]);

  const compCategories = useMemo(() => Array.from(new Set(compliance.map(c => c.category))), [compliance]);
  const compSchools = useMemo(() => {
    const map = new Map<string, string>();
    compliance.forEach(c => map.set(c.schoolUserId, c.schoolName));
    return Array.from(map.entries());
  }, [compliance]);
  const networkSchools = useMemo(() => leaderboard.map(s => ({ id: s.schoolUserId, name: s.schoolName })), [leaderboard]);

  if (statusLoading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  if (!franchiseStatus?.enabled) {
    return (
      <Layout>
        <div className="min-h-screen flex flex-col items-center justify-center text-center px-4">
          <Network className="w-16 h-16 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold mb-2" data-testid="text-hq-not-enabled">Network Dashboard Not Available</h2>
          <p className="text-muted-foreground">This feature is not enabled for your account. Please contact your platform administrator.</p>
        </div>
      </Layout>
    );
  }

  const handleExportCompliance = () => {
    window.open("/api/hq/compliance/export", "_blank");
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center gap-3 flex-wrap">
          <BarChart3 className="h-8 w-8 text-purple-500" />
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold" data-testid="heading-network-dashboard">
              Network Dashboard
            </h1>
            <p className="text-muted-foreground">
              Performance overview across your franchise, licence, or association network
            </p>
          </div>
        </div>

        <Tabs defaultValue="command" className="space-y-4">
          <TabsList className="flex-wrap">
            <TabsTrigger value="command" data-testid="tab-command">
              <Target className="h-4 w-4 mr-2" />
              Command Centre
            </TabsTrigger>
            <TabsTrigger value="schools" data-testid="tab-schools">
              <Building2 className="h-4 w-4 mr-2" />
              Schools
            </TabsTrigger>
            <TabsTrigger value="compliance" data-testid="tab-compliance">
              <Shield className="h-4 w-4 mr-2" />
              Compliance
            </TabsTrigger>
            <TabsTrigger value="alerts" data-testid="tab-alerts">
              <Bell className="h-4 w-4 mr-2" />
              Alerts
            </TabsTrigger>
            <TabsTrigger value="network" data-testid="tab-network">
              <Network className="h-4 w-4 mr-2" />
              Network
            </TabsTrigger>
          </TabsList>

          <TabsContent value="command" className="space-y-6">
            {summaryLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : summary ? (
              <>
                <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Total Schools</CardTitle>
                      <Building2 className="h-4 w-4 text-purple-500" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold" data-testid="stat-hq-total-schools">{summary.totalSchools}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Active Students</CardTitle>
                      <Users className="h-4 w-4 text-purple-500" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold" data-testid="stat-hq-active-students">{summary.activeStudents}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Prospects This Month</CardTitle>
                      <TrendingUp className="h-4 w-4 text-purple-500" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold" data-testid="stat-hq-prospects">{summary.prospectsThisMonth}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Trials Booked</CardTitle>
                      <Target className="h-4 w-4 text-purple-500" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold" data-testid="stat-hq-trials-booked">{summary.trialsBooked}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Show Rate</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold" data-testid="stat-hq-show-rate">{summary.trialShowRate}%</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Conversion Rate</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold" data-testid="stat-hq-conversion-rate">{summary.trialConversionRate}%</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Avg Attendance/Student</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold" data-testid="stat-hq-avg-attendance">{summary.avgAttendancePerStudent}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">At-Risk (14d)</CardTitle>
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-amber-600" data-testid="stat-hq-at-risk-14">{summary.atRisk14}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">At-Risk (30d)</CardTitle>
                      <AlertTriangle className="h-4 w-4 text-orange-500" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-orange-600" data-testid="stat-hq-at-risk-30">{summary.atRisk30}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">At-Risk (60d)</CardTitle>
                      <AlertTriangle className="h-4 w-4 text-red-500" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-red-600" data-testid="stat-hq-at-risk-60">{summary.atRisk60}</div>
                    </CardContent>
                  </Card>
                </div>

                {trends && (
                  <div className="grid gap-6 lg:grid-cols-2">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Student Growth (12 Months)</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ResponsiveContainer width="100%" height={250}>
                          <LineChart data={trends.studentGrowth}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="label" fontSize={12} />
                            <YAxis fontSize={12} />
                            <Tooltip />
                            <Line type="monotone" dataKey="count" stroke="#7c3aed" strokeWidth={2} name="Students" />
                          </LineChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Attendance (8 Weeks)</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ResponsiveContainer width="100%" height={250}>
                          <BarChart data={trends.attendanceTrend}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="label" fontSize={12} />
                            <YAxis fontSize={12} />
                            <Tooltip />
                            <Bar dataKey="count" fill="#7c3aed" name="Attendance" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>

                    <Card className="lg:col-span-2">
                      <CardHeader>
                        <CardTitle className="text-base">Trials (8 Weeks)</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ResponsiveContainer width="100%" height={250}>
                          <BarChart data={trends.trialsTrend}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="label" fontSize={12} />
                            <YAxis fontSize={12} />
                            <Tooltip />
                            <Legend />
                            <Bar dataKey="booked" fill="#7c3aed" name="Booked" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="attended" fill="#a78bfa" name="Attended" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="converted" fill="#c4b5fd" name="Converted" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </CardContent>
                    </Card>
                  </div>
                )}

                <Card>
                  <CardHeader>
                    <CardTitle>School Health Leaderboard</CardTitle>
                    <CardDescription>Click a school to view details</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {leaderboardLoading ? (
                      <div className="flex justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>School</TableHead>
                              <TableHead className="text-right">Students</TableHead>
                              <TableHead className="text-right hidden sm:table-cell">Growth 30d</TableHead>
                              <TableHead className="text-right hidden md:table-cell">Attendance</TableHead>
                              <TableHead className="text-right hidden md:table-cell">Trials</TableHead>
                              <TableHead className="text-right hidden lg:table-cell">Show %</TableHead>
                              <TableHead className="text-right hidden lg:table-cell">Conv %</TableHead>
                              <TableHead className="text-right hidden lg:table-cell">At-Risk</TableHead>
                              <TableHead className="text-right hidden lg:table-cell">Compliance</TableHead>
                              <TableHead className="text-right">Health</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {leaderboard.map((school) => (
                              <TableRow
                                key={school.schoolUserId}
                                className="cursor-pointer hover:bg-muted/50"
                                onClick={() => setSelectedSchool(school.schoolUserId)}
                                data-testid={`row-school-${school.schoolUserId}`}
                              >
                                <TableCell className="font-medium">{school.schoolName}</TableCell>
                                <TableCell className="text-right">{school.studentCount}</TableCell>
                                <TableCell className="text-right hidden sm:table-cell">
                                  <span className={school.netGrowth30d >= 0 ? "text-green-600" : "text-red-600"}>
                                    {school.netGrowth30d >= 0 ? "+" : ""}{school.netGrowth30d}
                                  </span>
                                </TableCell>
                                <TableCell className="text-right hidden md:table-cell">{school.attendanceRate30d}%</TableCell>
                                <TableCell className="text-right hidden md:table-cell">{school.trialsBooked}</TableCell>
                                <TableCell className="text-right hidden lg:table-cell">{school.showRate}%</TableCell>
                                <TableCell className="text-right hidden lg:table-cell">{school.conversionRate}%</TableCell>
                                <TableCell className="text-right hidden lg:table-cell">{school.atRisk30d}</TableCell>
                                <TableCell className="text-right hidden lg:table-cell">{school.complianceWarnings}</TableCell>
                                <TableCell className="text-right">
                                  <Badge className={healthScoreColor(school.healthScore)} data-testid={`badge-health-${school.schoolUserId}`}>
                                    {school.healthScore}
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            ) : null}
          </TabsContent>

          <TabsContent value="schools" className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search schools..."
                  value={schoolSearch}
                  onChange={(e) => setSchoolSearch(e.target.value)}
                  className="pl-10"
                  data-testid="input-school-search"
                />
              </div>
              <Button
                variant={compareMode ? "default" : "outline"}
                size="sm"
                onClick={() => { setCompareMode(!compareMode); setCompareSchoolIds(new Set()); }}
                data-testid="button-toggle-compare"
              >
                <GitCompareArrows className="h-4 w-4 mr-1" />
                {compareMode ? "Exit Compare" : "Compare Schools"}
              </Button>
            </div>

            {compareMode && compareSchoolIds.size >= 2 && (
              <Card className="border-purple-200 dark:border-purple-800">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <GitCompareArrows className="h-4 w-4 text-purple-500" />
                    School Comparison
                  </CardTitle>
                  <CardDescription>Side-by-side KPI comparison of selected schools</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="min-w-[140px]">Metric</TableHead>
                          {Array.from(compareSchoolIds).map(id => {
                            const school = leaderboard.find(s => s.schoolUserId === id);
                            return <TableHead key={id} className="text-center min-w-[120px]">{school?.schoolName || id}</TableHead>;
                          })}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {[
                          { key: "healthScore", label: "Health Score" },
                          { key: "studentCount", label: "Students" },
                          { key: "netGrowth30d", label: "Net Growth (30d)" },
                          { key: "attendanceRate30d", label: "Attendance Rate" },
                          { key: "trialsBooked", label: "Trials Booked" },
                          { key: "showRate", label: "Show Rate" },
                          { key: "conversionRate", label: "Conversion Rate" },
                          { key: "atRisk30d", label: "At Risk (30d)" },
                          { key: "complianceWarnings", label: "Compliance Issues" },
                        ].map(metric => (
                          <TableRow key={metric.key}>
                            <TableCell className="font-medium text-sm">{metric.label}</TableCell>
                            {Array.from(compareSchoolIds).map(id => {
                              const school = leaderboard.find(s => s.schoolUserId === id);
                              const val = school ? (school as any)[metric.key] : "—";
                              const suffix = ["attendanceRate30d", "showRate", "conversionRate"].includes(metric.key) ? "%" : "";
                              return (
                                <TableCell key={id} className="text-center font-semibold" data-testid={`compare-${metric.key}-${id}`}>
                                  {val}{suffix}
                                </TableCell>
                              );
                            })}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="flex justify-end mt-3">
                    <Button variant="outline" size="sm" onClick={() => { setCompareSchoolIds(new Set()); setCompareMode(false); }} data-testid="button-clear-compare">
                      Clear Comparison
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {compareMode && compareSchoolIds.size < 2 && (
              <div className="text-center py-4 text-sm text-muted-foreground border rounded-lg border-dashed">
                Select 2–3 schools below to compare their KPIs side by side ({compareSchoolIds.size}/3 selected)
              </div>
            )}

            {selectedSchool ? (
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <Button variant="outline" size="sm" onClick={() => { setSelectedSchool(null); setShowStudents(false); setSelectedStudentId(null); setStudentSearch(""); }} data-testid="button-back-schools">
                    ← Back to Schools
                  </Button>
                  <h2 className="text-xl font-semibold" data-testid="text-school-detail-name">
                    {schoolDetail?.schoolName || "Loading..."}
                  </h2>
                </div>

                {schoolDetailLoading ? (
                  <div className="flex justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : schoolDetail ? (
                  <>
                    <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                      {Object.entries(schoolDetail.kpis).map(([key, val]) => (
                        <Card key={key}>
                          <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="text-2xl font-bold" data-testid={`stat-school-${key}`}>{String(val)}</div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>

                    <div className="grid gap-6 lg:grid-cols-2">
                      {schoolDetail.attendanceTrend && schoolDetail.attendanceTrend.length > 0 && (
                        <Card>
                          <CardHeader>
                            <CardTitle className="text-base">Attendance Trend</CardTitle>
                          </CardHeader>
                          <CardContent>
                            <ResponsiveContainer width="100%" height={200}>
                              <BarChart data={schoolDetail.attendanceTrend}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="label" fontSize={12} />
                                <YAxis fontSize={12} />
                                <Tooltip />
                                <Bar dataKey="count" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                              </BarChart>
                            </ResponsiveContainer>
                          </CardContent>
                        </Card>
                      )}
                      {schoolDetail.studentTrend && schoolDetail.studentTrend.length > 0 && (
                        <Card>
                          <CardHeader>
                            <CardTitle className="text-base">Student Trend</CardTitle>
                          </CardHeader>
                          <CardContent>
                            <ResponsiveContainer width="100%" height={200}>
                              <LineChart data={schoolDetail.studentTrend}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="label" fontSize={12} />
                                <YAxis fontSize={12} />
                                <Tooltip />
                                <Line type="monotone" dataKey="count" stroke="#7c3aed" strokeWidth={2} />
                              </LineChart>
                            </ResponsiveContainer>
                          </CardContent>
                        </Card>
                      )}
                    </div>

                    {schoolDetail.complianceItems && schoolDetail.complianceItems.length > 0 && (
                      <Card>
                        <CardHeader>
                          <CardTitle className="text-base">Compliance</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-2">
                            {schoolDetail.complianceItems.map((item) => (
                              <div key={item.id} className="flex items-center justify-between py-2 border-b last:border-0">
                                <div>
                                  <span className="font-medium text-sm">{item.title}</span>
                                  <span className="text-xs text-muted-foreground ml-2">{item.category}</span>
                                </div>
                                <Badge className={item.hasVersion ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                                  {item.hasVersion ? "Uploaded" : "Missing"}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Network Tasks</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex gap-2 flex-wrap">
                          <Input
                            placeholder="Task title..."
                            value={newTaskTitle}
                            onChange={(e) => setNewTaskTitle(e.target.value)}
                            className="flex-1 min-w-[200px]"
                            data-testid="input-task-title"
                          />
                          <Select value={newTaskPriority} onValueChange={setNewTaskPriority}>
                            <SelectTrigger className="w-[120px]" data-testid="select-task-priority">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="low">Low</SelectItem>
                              <SelectItem value="medium">Medium</SelectItem>
                              <SelectItem value="high">High</SelectItem>
                            </SelectContent>
                          </Select>
                          <Input
                            type="date"
                            value={newTaskDueDate}
                            onChange={(e) => setNewTaskDueDate(e.target.value)}
                            className="w-[160px]"
                            data-testid="input-task-due-date"
                          />
                          <Button
                            onClick={() => {
                              if (!newTaskTitle || !selectedSchool) return;
                              createTaskMutation.mutate({
                                schoolUserId: selectedSchool,
                                title: newTaskTitle,
                                priority: newTaskPriority,
                                assignedTo: "HQ",
                                dueDate: newTaskDueDate,
                              });
                            }}
                            disabled={!newTaskTitle || createTaskMutation.isPending}
                            data-testid="button-create-task"
                          >
                            <Plus className="h-4 w-4 mr-1" />
                            Add Task
                          </Button>
                        </div>

                        {schoolDetail.tasks && schoolDetail.tasks.length > 0 ? (
                          <div className="space-y-2">
                            {schoolDetail.tasks.map((task) => (
                              <div key={task.id} className="flex items-center justify-between py-2 border-b last:border-0" data-testid={`row-task-${task.id}`}>
                                <div className="flex-1">
                                  <span className="font-medium text-sm">{task.title}</span>
                                  <div className="flex gap-2 mt-1">
                                    <Badge variant="outline" className="text-xs">{task.priority}</Badge>
                                    {task.dueDate && <span className="text-xs text-muted-foreground">Due: {task.dueDate}</span>}
                                  </div>
                                </div>
                                <Select
                                  value={task.status}
                                  onValueChange={(val) => updateTaskMutation.mutate({ id: task.id, data: { status: val } })}
                                >
                                  <SelectTrigger className="w-[130px]" data-testid={`select-task-status-${task.id}`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="pending">Pending</SelectItem>
                                    <SelectItem value="in_progress">In Progress</SelectItem>
                                    <SelectItem value="done">Done</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground text-center py-4" data-testid="text-no-tasks">No tasks yet</p>
                        )}
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-base flex items-center gap-2">
                            <Users className="w-4 h-4" />
                            Students
                          </CardTitle>
                          <Button
                            size="sm"
                            variant={showStudents ? "secondary" : "outline"}
                            onClick={() => { setShowStudents(!showStudents); setSelectedStudentId(null); setStudentSearch(""); }}
                            data-testid="button-toggle-students"
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            {showStudents ? "Hide Students" : "View Students"}
                          </Button>
                        </div>
                      </CardHeader>
                      {showStudents && (
                        <CardContent className="space-y-4">
                          {selectedStudentId ? (
                            <div className="space-y-4">
                              <Button variant="outline" size="sm" onClick={() => setSelectedStudentId(null)} data-testid="button-back-student-list">
                                ← Back to Student List
                              </Button>
                              {studentDetailLoading ? (
                                <div className="flex justify-center py-8">
                                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                </div>
                              ) : selectedStudentDetail ? (
                                <div className="space-y-4">
                                  <div className="flex items-center gap-4 p-4 bg-muted/30 rounded-lg">
                                    <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                                      {selectedStudentDetail.firstName?.[0]}{selectedStudentDetail.lastName?.[0]}
                                    </div>
                                    <div>
                                      <h3 className="text-lg font-semibold" data-testid="text-student-name">
                                        {selectedStudentDetail.firstName} {selectedStudentDetail.lastName}
                                      </h3>
                                      <div className="flex flex-wrap gap-2 mt-1">
                                        <Badge variant="outline">{selectedStudentDetail.rank || "Unranked"}</Badge>
                                        <Badge className={selectedStudentDetail.status === "active" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                                          {selectedStudentDetail.status || "Active"}
                                        </Badge>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
                                    <div className="p-3 border rounded-lg">
                                      <p className="text-xs text-muted-foreground">Attendance Rate</p>
                                      <p className="text-xl font-bold" data-testid="text-student-attendance-rate">{selectedStudentDetail.attendanceRate ?? 0}%</p>
                                    </div>
                                    <div className="p-3 border rounded-lg">
                                      <p className="text-xs text-muted-foreground">Last Attendance</p>
                                      <p className="text-sm font-medium" data-testid="text-student-last-attendance">
                                        {selectedStudentDetail.lastAttendance
                                          ? new Date(selectedStudentDetail.lastAttendance + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                                          : "Never"}
                                      </p>
                                    </div>
                                    <div className="p-3 border rounded-lg">
                                      <p className="text-xs text-muted-foreground">Enrolment No.</p>
                                      <p className="text-sm font-medium" data-testid="text-student-enrolment">{selectedStudentDetail.enrollmentNumber || "N/A"}</p>
                                    </div>
                                    <div className="p-3 border rounded-lg">
                                      <p className="text-xs text-muted-foreground">Join Date</p>
                                      <p className="text-sm font-medium" data-testid="text-student-join-date">
                                        {selectedStudentDetail.joinDate
                                          ? new Date(selectedStudentDetail.joinDate + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                                          : "N/A"}
                                      </p>
                                    </div>
                                    <div className="p-3 border rounded-lg">
                                      <p className="text-xs text-muted-foreground">Email</p>
                                      <p className="text-sm font-medium truncate" data-testid="text-student-email">{selectedStudentDetail.email || "N/A"}</p>
                                    </div>
                                    <div className="p-3 border rounded-lg">
                                      <p className="text-xs text-muted-foreground">Phone</p>
                                      <p className="text-sm font-medium" data-testid="text-student-phone">{selectedStudentDetail.phone || "N/A"}</p>
                                    </div>
                                  </div>

                                  {selectedStudentDetail.emergencyContactName && (
                                    <div className="p-3 border rounded-lg">
                                      <p className="text-xs text-muted-foreground mb-1">Emergency Contact</p>
                                      <p className="text-sm font-medium">{selectedStudentDetail.emergencyContactName} ({selectedStudentDetail.emergencyContactRelation || "N/A"})</p>
                                      <p className="text-sm text-muted-foreground">{selectedStudentDetail.emergencyContactPhone || ""}</p>
                                    </div>
                                  )}

                                  {selectedStudentDetail.medicalConditions && (
                                    <div className="p-3 border rounded-lg border-amber-200 bg-amber-50/50">
                                      <p className="text-xs text-muted-foreground mb-1">Medical Notes</p>
                                      <p className="text-sm">{selectedStudentDetail.medicalConditions}</p>
                                      {selectedStudentDetail.allergies && <p className="text-sm mt-1"><strong>Allergies:</strong> {selectedStudentDetail.allergies}</p>}
                                      {selectedStudentDetail.medications && <p className="text-sm mt-1"><strong>Medications:</strong> {selectedStudentDetail.medications}</p>}
                                    </div>
                                  )}

                                  {selectedStudentDetail.beltHistory && selectedStudentDetail.beltHistory.length > 0 && (
                                    <div className="p-3 border rounded-lg">
                                      <p className="text-xs text-muted-foreground mb-2">Belt History</p>
                                      <div className="space-y-1.5">
                                        {selectedStudentDetail.beltHistory.map((entry: any, i: number) => (
                                          <div key={i} className="flex items-center justify-between text-sm">
                                            <div className="flex items-center gap-2">
                                              <div className="w-3 h-3 rounded-full border" style={{ backgroundColor: entry.beltColor || "#ccc" }} />
                                              <span>{entry.beltRank}</span>
                                            </div>
                                            <span className="text-xs text-muted-foreground">
                                              {entry.promotionDate
                                                ? new Date(entry.promotionDate + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                                                : "N/A"}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <p className="text-sm text-muted-foreground text-center py-4">Student not found</p>
                              )}
                            </div>
                          ) : (
                            <>
                              <div className="relative">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                  placeholder="Search students..."
                                  value={studentSearch}
                                  onChange={(e) => setStudentSearch(e.target.value)}
                                  className="pl-9"
                                  data-testid="input-search-school-students"
                                />
                              </div>
                              {studentsLoading ? (
                                <div className="flex justify-center py-8">
                                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                </div>
                              ) : schoolStudents.length > 0 ? (
                                <div className="border rounded-lg overflow-hidden">
                                  <Table>
                                    <TableHeader>
                                      <TableRow>
                                        <TableHead>Name</TableHead>
                                        <TableHead className="hidden sm:table-cell">Belt/Rank</TableHead>
                                        <TableHead className="hidden sm:table-cell">Attendance</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="w-[60px]"></TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {schoolStudents
                                        .filter(s => {
                                          if (!studentSearch.trim()) return true;
                                          const name = `${s.firstName} ${s.lastName}`.toLowerCase();
                                          return name.includes(studentSearch.toLowerCase());
                                        })
                                        .map((student: any) => (
                                          <TableRow key={student.id} data-testid={`row-hq-student-${student.id}`}>
                                            <TableCell>
                                              <div>
                                                <p className="font-medium text-sm">{student.firstName} {student.lastName}</p>
                                                <p className="text-xs text-muted-foreground sm:hidden">{student.rank || "Unranked"}</p>
                                              </div>
                                            </TableCell>
                                            <TableCell className="hidden sm:table-cell">
                                              <div className="flex items-center gap-1.5">
                                                <div className="w-3 h-3 rounded-full border" style={{ backgroundColor: student.beltColor || "#ccc" }} />
                                                <span className="text-sm">{student.rank || "Unranked"}</span>
                                              </div>
                                            </TableCell>
                                            <TableCell className="hidden sm:table-cell">
                                              <span className={`text-sm font-medium ${(student.attendanceRate ?? 0) >= 75 ? "text-green-600" : (student.attendanceRate ?? 0) >= 50 ? "text-amber-600" : "text-red-600"}`}>
                                                {student.attendanceRate ?? 0}%
                                              </span>
                                            </TableCell>
                                            <TableCell>
                                              <Badge className={student.status === "active" ? "bg-green-100 text-green-800 text-xs" : "bg-red-100 text-red-800 text-xs"}>
                                                {student.status || "Active"}
                                              </Badge>
                                            </TableCell>
                                            <TableCell>
                                              <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => setSelectedStudentId(student.id)}
                                                data-testid={`button-view-student-${student.id}`}
                                              >
                                                <Eye className="w-4 h-4" />
                                              </Button>
                                            </TableCell>
                                          </TableRow>
                                        ))}
                                    </TableBody>
                                  </Table>
                                </div>
                              ) : (
                                <p className="text-sm text-muted-foreground text-center py-4" data-testid="text-no-students">No students found</p>
                              )}
                            </>
                          )}
                        </CardContent>
                      )}
                    </Card>
                  </>
                ) : null}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredLeaderboard.map((school) => (
                  <Card
                    key={school.schoolUserId}
                    className={`cursor-pointer hover:shadow-md transition-shadow ${compareMode && compareSchoolIds.has(school.schoolUserId) ? "ring-2 ring-purple-500" : ""}`}
                    onClick={() => {
                      if (compareMode) {
                        const next = new Set(compareSchoolIds);
                        if (next.has(school.schoolUserId)) {
                          next.delete(school.schoolUserId);
                        } else if (next.size < 3) {
                          next.add(school.schoolUserId);
                        }
                        setCompareSchoolIds(next);
                      } else {
                        setSelectedSchool(school.schoolUserId);
                      }
                    }}
                    data-testid={`card-school-${school.schoolUserId}`}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {compareMode && (
                            <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${compareSchoolIds.has(school.schoolUserId) ? "bg-purple-500 border-purple-500" : "border-gray-300"}`}>
                              {compareSchoolIds.has(school.schoolUserId) && <Check className="h-3 w-3 text-white" />}
                            </div>
                          )}
                          <CardTitle className="text-base">{school.schoolName}</CardTitle>
                        </div>
                        <Badge className={healthScoreColor(school.healthScore)}>{school.healthScore}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-muted-foreground">Students:</span> <span className="font-medium">{school.studentCount}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Growth:</span>{" "}
                          <span className={`font-medium ${school.netGrowth30d >= 0 ? "text-green-600" : "text-red-600"}`}>
                            {school.netGrowth30d >= 0 ? "+" : ""}{school.netGrowth30d}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Attendance:</span> <span className="font-medium">{school.attendanceRate30d}%</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">At-Risk:</span> <span className="font-medium">{school.atRisk30d}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
                {filteredLeaderboard.length === 0 && (
                  <p className="text-sm text-muted-foreground col-span-full text-center py-8" data-testid="text-no-schools">
                    No schools found
                  </p>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="compliance" className="space-y-4">
            <div className="flex items-center gap-4 flex-wrap">
              <Select value={compCategoryFilter} onValueChange={setCompCategoryFilter}>
                <SelectTrigger className="w-[180px]" data-testid="select-comp-category">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {compCategories.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={compSchoolFilter} onValueChange={setCompSchoolFilter}>
                <SelectTrigger className="w-[200px]" data-testid="select-comp-school">
                  <SelectValue placeholder="All Schools" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Schools</SelectItem>
                  {compSchools.map(([id, name]) => (
                    <SelectItem key={id} value={id}>{name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={handleExportCompliance} data-testid="button-export-compliance">
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
              <Button onClick={() => {
                setNewDocForm({ schoolUserId: "", title: "", description: "", objectPath: "", fileName: "", fileSize: 0, versionLabel: "1.0", effectiveDate: "" });
                setShowNewDocDialog(true);
              }} data-testid="button-new-compliance-doc">
                <Upload className="h-4 w-4 mr-2" />
                Upload Document
              </Button>
            </div>

            <Card>
              <CardContent className="pt-6">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>School</TableHead>
                        <TableHead>Document</TableHead>
                        <TableHead className="hidden sm:table-cell">Category</TableHead>
                        <TableHead className="hidden md:table-cell">Effective Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredCompliance.map((item) => (
                        <TableRow key={item.id} data-testid={`row-compliance-${item.id}`}>
                          <TableCell className="font-medium">{item.schoolName}</TableCell>
                          <TableCell>{item.title}</TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <Badge variant="outline">{item.category}</Badge>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            {item.effectiveDate ? new Date(item.effectiveDate).toLocaleDateString("en-GB") : "—"}
                          </TableCell>
                          <TableCell>
                            <Badge className={item.hasVersion ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300" : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"} data-testid={`badge-comp-status-${item.id}`}>
                              {item.hasVersion ? "Uploaded" : "Missing"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant={item.hasVersion ? "ghost" : "default"}
                              size="sm"
                              data-testid={`button-upload-compliance-${item.id}`}
                              onClick={() => {
                                setUploadTarget(item);
                                setUploadForm({ objectPath: "", fileName: "", fileSize: 0, versionLabel: item.hasVersion ? "" : "1.0", effectiveDate: "" });
                                setShowUploadDialog(true);
                              }}
                            >
                              <Upload className="h-3.5 w-3.5 mr-1.5" />
                              {item.hasVersion ? "Update" : "Upload"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                      {filteredCompliance.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-8" data-testid="text-no-compliance">
                            <div className="space-y-3">
                              <p className="text-muted-foreground">No compliance documents found</p>
                              <Button
                                onClick={() => {
                                  setNewDocForm({ schoolUserId: "", title: "", description: "", objectPath: "", fileName: "", fileSize: 0, versionLabel: "1.0", effectiveDate: "" });
                                  setShowNewDocDialog(true);
                                }}
                                data-testid="button-empty-upload-doc"
                              >
                                <Upload className="h-4 w-4 mr-2" />
                                Upload Your First Document
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="alerts" className="space-y-4">
            <div className="flex items-center gap-4">
              <Select value={alertSeverityFilter} onValueChange={setAlertSeverityFilter}>
                <SelectTrigger className="w-[180px]" data-testid="select-alert-severity">
                  <SelectValue placeholder="All Severities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Severities</SelectItem>
                  <SelectItem value="info">Info</SelectItem>
                  <SelectItem value="warning">Warning</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                onClick={async () => {
                  await fetch("/api/hq/alerts?refresh=true");
                  refetchAlerts();
                  toast({ title: "Alerts Refreshed", description: "Network alerts have been scanned and updated." });
                }}
                data-testid="button-refresh-alerts"
              >
                <Bell className="h-4 w-4 mr-2" />
                Scan for Alerts
              </Button>
            </div>

            <div className="space-y-3">
              {filteredAlerts.map((alert) => {
                const isResolved = !!alert.resolvedAt;
                const sevConfig = severityConfig[alert.severity] || severityConfig.info;
                return (
                  <Card key={alert.id} className={isResolved ? "opacity-50" : ""} data-testid={`card-alert-${alert.id}`}>
                    <CardContent className="pt-4 pb-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge className={sevConfig.className} data-testid={`badge-severity-${alert.id}`}>
                              {alert.severity}
                            </Badge>
                            <span className="text-sm font-medium">{alert.schoolName}</span>
                            <span className="text-xs text-muted-foreground">
                              {new Date(alert.createdAt).toLocaleDateString("en-GB")}
                            </span>
                          </div>
                          <p className="text-sm" data-testid={`text-alert-reason-${alert.id}`}>{alert.reason}</p>
                          {isResolved && (
                            <p className="text-xs text-muted-foreground mt-1">
                              Resolved: {new Date(alert.resolvedAt!).toLocaleDateString("en-GB")}
                            </p>
                          )}
                        </div>
                        {!isResolved && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => resolveAlertMutation.mutate(alert.id)}
                            disabled={resolveAlertMutation.isPending}
                            data-testid={`button-resolve-${alert.id}`}
                          >
                            <CheckCircle2 className="h-4 w-4 mr-1" />
                            Mark Resolved
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
              {filteredAlerts.length === 0 && (
                <Card>
                  <CardContent className="py-8">
                    <p className="text-center text-muted-foreground" data-testid="text-no-alerts">No alerts found</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          <TabsContent value="network" className="space-y-6">
            {franchiseLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : franchiseData ? (
              <>
                <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Schools in Network</CardTitle>
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold" data-testid="stat-network-schools">{franchiseData.stats.totalSchools}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Total Students</CardTitle>
                      <Users className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold" data-testid="stat-network-students">{franchiseData.stats.totalStudents}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Your Monthly Revenue</CardTitle>
                      <PoundSterling className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-green-600" data-testid="stat-network-revenue">
                        {formatPence(franchiseData.stats.estimatedMonthlyRevenue)}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{formatPence(franchiseData.group.ownerShare)} per school</p>
                    </CardContent>
                  </Card>
                </div>

                <Card className="border-dashed border-green-200 dark:border-green-800">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">{franchiseData.group.name} — Your Revenue</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-6 text-sm">
                      <div data-testid="text-network-owner-share">
                        <span className="text-muted-foreground">Revenue per School:</span>{" "}
                        <span className="font-semibold text-green-600">{formatPence(franchiseData.group.ownerShare)}/mo</span>
                      </div>
                      <div data-testid="text-network-active-schools">
                        <span className="text-muted-foreground">Active Schools:</span>{" "}
                        <span className="font-semibold">{franchiseData.stats.totalSchools}</span>
                      </div>
                      <div data-testid="text-network-total-revenue">
                        <span className="text-muted-foreground">Total Monthly Revenue:</span>{" "}
                        <span className="font-bold text-green-600">{formatPence(franchiseData.stats.estimatedMonthlyRevenue)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Network Schools</CardTitle>
                    <CardDescription>All schools and pending invites in your franchise network.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {franchiseData.members.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-network-no-members">
                        No schools in your network yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>School Name</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead className="hidden sm:table-cell">Students</TableHead>
                              <TableHead className="hidden md:table-cell">Joined</TableHead>
                              <TableHead className="hidden md:table-cell">Invite Code</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {franchiseData.members.map((member) => {
                              const config = memberStatusConfig[member.status] || memberStatusConfig.removed;
                              return (
                                <TableRow key={member.id} data-testid={`row-network-member-${member.id}`}>
                                  <TableCell className="font-medium">
                                    {member.status === "pending" && !member.schoolName
                                      ? member.inviteEmail
                                      : member.schoolName || member.inviteEmail}
                                  </TableCell>
                                  <TableCell>
                                    <Badge className={config.className} data-testid={`badge-network-status-${member.id}`}>
                                      {config.label}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="hidden sm:table-cell" data-testid={`text-network-students-${member.id}`}>
                                    {member.studentCount}
                                  </TableCell>
                                  <TableCell className="hidden md:table-cell">
                                    {member.joinedAt ? new Date(member.joinedAt).toLocaleDateString("en-GB") : "—"}
                                  </TableCell>
                                  <TableCell className="hidden md:table-cell">
                                    {member.status === "pending" && member.inviteCode ? (
                                      <code className="text-xs bg-muted px-2 py-1 rounded" data-testid={`text-network-invite-${member.id}`}>
                                        {member.inviteCode}
                                      </code>
                                    ) : "—"}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    <div className="flex items-center justify-end gap-1">
                                      {member.status === "active" && (
                                        <>
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => statusMutation.mutate({ id: member.id, status: "suspended" })}
                                            disabled={statusMutation.isPending}
                                            data-testid={`button-network-suspend-${member.id}`}
                                          >
                                            <Ban className="h-4 w-4 mr-1" />
                                            Suspend
                                          </Button>
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            className="text-amber-600 hover:text-amber-700"
                                            onClick={() => {
                                              if (confirm("Release this school to independent? This cannot be undone.")) {
                                                releaseMutation.mutate(member.id);
                                              }
                                            }}
                                            disabled={releaseMutation.isPending}
                                            data-testid={`button-network-release-${member.id}`}
                                          >
                                            <UserMinus className="h-4 w-4 mr-1" />
                                            Release
                                          </Button>
                                        </>
                                      )}
                                      {member.status === "suspended" && (
                                        <>
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => statusMutation.mutate({ id: member.id, status: "active" })}
                                            disabled={statusMutation.isPending}
                                            data-testid={`button-network-reactivate-${member.id}`}
                                          >
                                            <PlayCircle className="h-4 w-4 mr-1" />
                                            Reactivate
                                          </Button>
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            className="text-amber-600 hover:text-amber-700"
                                            onClick={() => {
                                              if (confirm("Release this school to independent? This cannot be undone.")) {
                                                releaseMutation.mutate(member.id);
                                              }
                                            }}
                                            disabled={releaseMutation.isPending}
                                            data-testid={`button-network-release-${member.id}`}
                                          >
                                            <UserMinus className="h-4 w-4 mr-1" />
                                            Release
                                          </Button>
                                        </>
                                      )}
                                      {member.status === "pending" && (
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          className="text-destructive"
                                          onClick={() => deleteMutation.mutate(member.id)}
                                          disabled={deleteMutation.isPending}
                                          data-testid={`button-network-cancel-${member.id}`}
                                        >
                                          <XCircle className="h-4 w-4 mr-1" />
                                          Cancel
                                        </Button>
                                      )}
                                    </div>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Revenue Breakdown</CardTitle>
                    <CardDescription>Estimated monthly revenue share per active school.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {franchiseData.members.filter(m => m.status === "active").length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4" data-testid="text-network-no-revenue">
                        No active schools yet.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {franchiseData.members.filter(m => m.status === "active").map((member) => (
                          <div
                            key={member.id}
                            className="flex items-center justify-between py-2 border-b last:border-0"
                            data-testid={`row-network-revenue-${member.id}`}
                          >
                            <div className="flex items-center gap-2">
                              <Building2 className="h-4 w-4 text-muted-foreground" />
                              <span className="font-medium text-sm">{member.schoolName || member.inviteEmail}</span>
                            </div>
                            <span className="text-sm font-semibold text-green-600">
                              {formatPence(franchiseData.group.ownerShare)}
                            </span>
                          </div>
                        ))}
                        <div className="flex items-center justify-between pt-3 border-t-2">
                          <span className="font-bold text-sm">Total Estimated Revenue</span>
                          <span className="font-bold text-green-600" data-testid="text-network-total-revenue-sum">
                            {formatPence(franchiseData.stats.estimatedMonthlyRevenue)}
                          </span>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {onboardingData.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <ClipboardList className="h-4 w-4 text-purple-500" />
                        Onboarding Progress
                      </CardTitle>
                      <CardDescription>Track setup completion for each school in your network.</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {onboardingData.map((school: any) => (
                          <div key={school.memberId} className="border rounded-lg p-4" data-testid={`onboarding-${school.memberId}`}>
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-medium text-sm">{school.schoolName}</span>
                              <Badge className={school.progress === 100 ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}>
                                {school.progress}%
                              </Badge>
                            </div>
                            <Progress value={school.progress} className="h-2 mb-3" />
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {school.steps?.map((step: any) => (
                                <div key={step.key} className="flex items-center gap-2 text-xs" data-testid={`onboarding-step-${school.memberId}-${step.key}`}>
                                  {step.completed ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                                  ) : (
                                    <Circle className="h-3.5 w-3.5 text-gray-300 flex-shrink-0" />
                                  )}
                                  <span className={step.completed ? "text-muted-foreground line-through" : ""}>{step.label}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </>
            ) : (
              <Card>
                <CardContent className="pt-6">
                  <p className="text-center text-muted-foreground" data-testid="text-network-error">
                    Unable to load network data.
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {uploadTarget?.hasVersion ? "Update" : "Upload"} Compliance Document
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <p className="text-sm text-muted-foreground mb-1">School</p>
              <p className="font-medium" data-testid="text-upload-school">{uploadTarget?.schoolName}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">Document</p>
              <p className="font-medium" data-testid="text-upload-doc">{uploadTarget?.title}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="comp-file">File</Label>
              {uploadForm.fileName ? (
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="py-1" data-testid="badge-upload-filename">
                    {uploadForm.fileName}
                  </Badge>
                  <Button variant="ghost" size="sm" onClick={() => setUploadForm(prev => ({ ...prev, objectPath: "", fileName: "", fileSize: 0 }))}>
                    Change
                  </Button>
                </div>
              ) : (
                <Input
                  id="comp-file"
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                  disabled={uploadingFile}
                  data-testid="input-compliance-file"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleComplianceUpload(file);
                  }}
                />
              )}
              {uploadingFile && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Uploading...
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="comp-version">Version Label</Label>
              <Input
                id="comp-version"
                placeholder="e.g. 1.0"
                value={uploadForm.versionLabel}
                onChange={(e) => setUploadForm(prev => ({ ...prev, versionLabel: e.target.value }))}
                data-testid="input-compliance-version"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="comp-date">Effective Date</Label>
              <Input
                id="comp-date"
                type="date"
                value={uploadForm.effectiveDate}
                onChange={(e) => setUploadForm(prev => ({ ...prev, effectiveDate: e.target.value }))}
                data-testid="input-compliance-date"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUploadDialog(false)} data-testid="button-cancel-upload">
              Cancel
            </Button>
            <Button
              onClick={handleSaveComplianceUpload}
              disabled={!uploadForm.objectPath || !uploadForm.versionLabel || uploadingFile}
              data-testid="button-save-compliance-upload"
            >
              <Upload className="h-4 w-4 mr-2" />
              Save Document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showNewDocDialog} onOpenChange={setShowNewDocDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Compliance Document</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="new-doc-school">School</Label>
              <Select value={newDocForm.schoolUserId} onValueChange={(v) => setNewDocForm(prev => ({ ...prev, schoolUserId: v }))}>
                <SelectTrigger data-testid="select-new-doc-school">
                  <SelectValue placeholder="Select a school" />
                </SelectTrigger>
                <SelectContent>
                  {networkSchools.map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-doc-title">Document Title</Label>
              <Input
                id="new-doc-title"
                placeholder="e.g. Insurance Certificate 2026"
                value={newDocForm.title}
                onChange={(e) => setNewDocForm(prev => ({ ...prev, title: e.target.value }))}
                data-testid="input-new-doc-title"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-doc-desc">Description (optional)</Label>
              <Input
                id="new-doc-desc"
                placeholder="Brief description"
                value={newDocForm.description}
                onChange={(e) => setNewDocForm(prev => ({ ...prev, description: e.target.value }))}
                data-testid="input-new-doc-desc"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-doc-file">File</Label>
              {newDocForm.fileName ? (
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="py-1" data-testid="badge-new-doc-filename">
                    {newDocForm.fileName}
                  </Badge>
                  <Button variant="ghost" size="sm" onClick={() => setNewDocForm(prev => ({ ...prev, objectPath: "", fileName: "", fileSize: 0 }))}>
                    Change
                  </Button>
                </div>
              ) : (
                <Input
                  id="new-doc-file"
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                  disabled={uploadingFile}
                  data-testid="input-new-doc-file"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleNewDocFileUpload(file);
                  }}
                />
              )}
              {uploadingFile && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Uploading...
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="new-doc-version">Version Label</Label>
                <Input
                  id="new-doc-version"
                  placeholder="e.g. 1.0"
                  value={newDocForm.versionLabel}
                  onChange={(e) => setNewDocForm(prev => ({ ...prev, versionLabel: e.target.value }))}
                  data-testid="input-new-doc-version"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-doc-date">Effective Date</Label>
                <Input
                  id="new-doc-date"
                  type="date"
                  value={newDocForm.effectiveDate}
                  onChange={(e) => setNewDocForm(prev => ({ ...prev, effectiveDate: e.target.value }))}
                  data-testid="input-new-doc-date"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewDocDialog(false)} data-testid="button-cancel-new-doc">
              Cancel
            </Button>
            <Button
              onClick={handleSaveNewDoc}
              disabled={!newDocForm.schoolUserId || !newDocForm.title || !newDocForm.objectPath || !newDocForm.versionLabel || uploadingFile}
              data-testid="button-save-new-doc"
            >
              <Upload className="h-4 w-4 mr-2" />
              Create Document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}