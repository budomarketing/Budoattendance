import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useRoleLabels } from "@/hooks/use-role-labels";
import { usePermissions } from "@/hooks/use-permissions";
import { studentsApi, classesApi, attendanceApi, type Student } from "@/lib/api";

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
  staffName: string;
  startDate: string;
  endDate: string;
  type: string;
  status: string;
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
  ArrowRight
} from "lucide-react";

const ROLE_ORDER = ['owner', 'manager', 'admin', 'instructor', 'front_desk', 'assistant', 'staff'];

export default function OwnerDashboard() {
  const { t } = useTranslation();
  const { can } = usePermissions();
  const { labels, labelsMap, isLoading: labelsLoading, updateLabel, isUpdating } = useRoleLabels();
  const [editingRole, setEditingRole] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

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

  const { data: attendance = [] } = useQuery({
    queryKey: ["attendance"],
    queryFn: attendanceApi.getAll,
  });

  const activeStudents = students.filter(s => s.status === "active");
  const inactiveStudents = students.filter(s => s.status !== "active");
  
  const today = new Date();
  const todayDay = today.toLocaleDateString('en-GB', { weekday: 'long' });
  const todayClasses = classes.filter(c => c.day === todayDay);

  const studentsReadyToGrade = students.filter(s => {
    return s.status === "active" && s.attendanceRate >= 80;
  });

  const newJoinsThisMonth = students.filter(s => {
    if (!s.startDate) return false;
    const startDate = new Date(s.startDate);
    return startDate.getMonth() === today.getMonth() && 
           startDate.getFullYear() === today.getFullYear();
  });

  const leaversThisMonth = students.filter(s => {
    return s.status === "inactive" || s.status === "cancelled";
  });

  const thisMonthAttendance = attendance.filter(a => {
    const recordDate = new Date(a.date);
    return recordDate.getMonth() === today.getMonth() && 
           recordDate.getFullYear() === today.getFullYear();
  });
  const monthlyAttendanceRate = thisMonthAttendance.length > 0
    ? Math.round((thisMonthAttendance.filter(a => a.status === "present").length / thisMonthAttendance.length) * 100)
    : 0;

  const staffOffToday = staff.filter(s => s.status === "on_leave" || s.status === "sick");

  const classesWithoutInstructor = todayClasses.filter(c => !c.instructor || c.instructor === "");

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

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Crown className="h-8 w-8 text-yellow-500" />
          <div>
            <h1 className="text-3xl font-bold" data-testid="heading-owner-dashboard">
              Owner Operating System
            </h1>
            <p className="text-muted-foreground">
              Centralised command centre for your martial arts school
            </p>
          </div>
        </div>

        <Tabs defaultValue="today" className="space-y-4">
          <TabsList>
            <TabsTrigger value="today" data-testid="tab-today">
              <Clock className="h-4 w-4 mr-2" />
              Today
            </TabsTrigger>
            <TabsTrigger value="staffing" data-testid="tab-staffing">
              <Users className="h-4 w-4 mr-2" />
              Staffing Ops
            </TabsTrigger>
            <TabsTrigger value="students" data-testid="tab-students">
              <GraduationCap className="h-4 w-4 mr-2" />
              Student Ops
            </TabsTrigger>
            <TabsTrigger value="health" data-testid="tab-health">
              <TrendingUp className="h-4 w-4 mr-2" />
              Business Health
            </TabsTrigger>
            <TabsTrigger value="settings" data-testid="tab-settings">
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </TabsTrigger>
          </TabsList>

          {/* TODAY / THIS WEEK TAB */}
          <TabsContent value="today" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Today's Classes</CardTitle>
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold" data-testid="stat-today-classes">
                    {todayClasses.length}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    scheduled for today
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Staff Off Today</CardTitle>
                  <UserMinus className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold" data-testid="stat-staff-off">
                    {staffOffToday.length}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    holiday/sick
                  </p>
                </CardContent>
              </Card>

              <Card className={leaveRequests.length > 0 ? "border-orange-300 bg-orange-50/50" : ""}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Leave Requests</CardTitle>
                  <CalendarClock className="h-4 w-4 text-orange-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-orange-600" data-testid="stat-leave-requests">
                    {leaveRequests.length}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    awaiting approval
                  </p>
                  {leaveRequests.length > 0 && (
                    <Button variant="link" className="p-0 h-auto mt-1" asChild>
                      <Link href="/leave-management" data-testid="link-leave-requests">
                        View requests <ArrowRight className="h-3 w-3 ml-1" />
                      </Link>
                    </Button>
                  )}
                </CardContent>
              </Card>

              <Card className={studentsReadyToGrade.length > 0 ? "border-green-300 bg-green-50/50" : ""}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Ready to Grade</CardTitle>
                  <Award className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600" data-testid="stat-ready-to-grade">
                    {studentsReadyToGrade.length}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    students eligible
                  </p>
                  {studentsReadyToGrade.length > 0 && (
                    <Button variant="link" className="p-0 h-auto mt-1" asChild>
                      <Link href="/grading" data-testid="link-grading">
                        View candidates <ArrowRight className="h-3 w-3 ml-1" />
                      </Link>
                    </Button>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5" />
                    Today's Schedule
                  </CardTitle>
                  <CardDescription>{todayDay}</CardDescription>
                </CardHeader>
                <CardContent>
                  {todayClasses.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">
                      No classes scheduled for today
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {todayClasses.map(cls => (
                        <div key={cls.id} className="flex items-center justify-between border-b pb-2">
                          <div>
                            <p className="font-medium">{cls.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {cls.time} • {cls.instructor || <span className="text-red-500">No instructor assigned</span>}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {!cls.instructor && (
                              <Badge variant="destructive" className="text-xs">
                                <AlertCircle className="h-3 w-3 mr-1" />
                                Cover needed
                              </Badge>
                            )}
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
                  <CardTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-orange-500" />
                    Alerts &amp; Actions
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {classesWithoutInstructor.length > 0 && (
                    <div className="flex items-start gap-3 p-3 bg-red-50 rounded-lg border border-red-200">
                      <AlertCircle className="h-5 w-5 text-red-500 mt-0.5" />
                      <div>
                        <p className="font-medium text-red-700">Coverage Required</p>
                        <p className="text-sm text-red-600">
                          {classesWithoutInstructor.length} class{classesWithoutInstructor.length !== 1 ? 'es' : ''} need{classesWithoutInstructor.length === 1 ? 's' : ''} an instructor assigned
                        </p>
                      </div>
                    </div>
                  )}
                  {leaveRequests.length > 0 && (
                    <div className="flex items-start gap-3 p-3 bg-orange-50 rounded-lg border border-orange-200">
                      <CalendarClock className="h-5 w-5 text-orange-500 mt-0.5" />
                      <div>
                        <p className="font-medium text-orange-700">Leave Requests Pending</p>
                        <p className="text-sm text-orange-600">
                          {leaveRequests.length} request{leaveRequests.length !== 1 ? 's' : ''} awaiting your approval
                        </p>
                      </div>
                    </div>
                  )}
                  {classesWithoutInstructor.length === 0 && leaveRequests.length === 0 && (
                    <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg border border-green-200">
                      <CheckCircle2 className="h-5 w-5 text-green-500" />
                      <p className="text-green-700">All clear - no urgent actions needed</p>
                    </div>
                  )}

                  <Separator />

                  <div className="space-y-2">
                    <p className="text-sm font-medium text-muted-foreground">Quick Actions</p>
                    <Button variant="outline" className="w-full justify-start" asChild>
                      <Link href="/check-in" data-testid="action-checkin">
                        <ClipboardCheck className="h-4 w-4 mr-2" />
                        Open Class Check-in
                      </Link>
                    </Button>
                    <Button variant="outline" className="w-full justify-start" asChild>
                      <Link href="/students" data-testid="action-students">
                        <Users className="h-4 w-4 mr-2" />
                        View All Students
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* STAFFING OPS TAB */}
          <TabsContent value="staffing" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Total Staff</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold" data-testid="stat-total-staff">{staff.length}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Available Today</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-green-600" data-testid="stat-available-staff">
                    {staff.length - staffOffToday.length}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Off Today</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-orange-600" data-testid="stat-off-today">
                    {staffOffToday.length}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ExternalLink className="h-5 w-5" />
                    Staffing Links
                  </CardTitle>
                  <CardDescription>Manage your team and schedules</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button variant="outline" className="w-full justify-start" asChild>
                    <Link href="/schedule" data-testid="link-schedule">
                      <Calendar className="h-4 w-4 mr-2" />
                      Rota / Schedule
                    </Link>
                  </Button>
                  <Button variant="outline" className="w-full justify-start" asChild>
                    <Link href="/leave-management" data-testid="link-leave-management">
                      <CalendarClock className="h-4 w-4 mr-2" />
                      Leave Management
                      {leaveRequests.length > 0 && (
                        <Badge variant="secondary" className="ml-auto">{leaveRequests.length} pending</Badge>
                      )}
                    </Link>
                  </Button>
                  <Button variant="outline" className="w-full justify-start" asChild>
                    <Link href="/staff" data-testid="link-staff">
                      <Users className="h-4 w-4 mr-2" />
                      Staff Directory
                    </Link>
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-orange-500" />
                    Coverage Alerts
                  </CardTitle>
                  <CardDescription>Classes needing attention</CardDescription>
                </CardHeader>
                <CardContent>
                  {classesWithoutInstructor.length === 0 ? (
                    <div className="flex items-center gap-3 p-4 bg-green-50 rounded-lg">
                      <CheckCircle2 className="h-5 w-5 text-green-500" />
                      <p className="text-green-700">All classes have instructors assigned</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {classesWithoutInstructor.map(cls => (
                        <div key={cls.id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-200">
                          <div>
                            <p className="font-medium text-red-700">{cls.name}</p>
                            <p className="text-sm text-red-600">{cls.time} - {cls.location}</p>
                          </div>
                          <Badge variant="destructive">Cover needed</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Team Overview</CardTitle>
                <CardDescription>Your current staff members and their roles</CardDescription>
              </CardHeader>
              <CardContent>
                {staff.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    No staff members yet. Add staff from the Staff page.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {staff.map(member => (
                      <div key={member.id} className="flex items-center justify-between border-b pb-2">
                        <div>
                          <p className="font-medium">{member.firstName} {member.lastName}</p>
                          <p className="text-sm text-muted-foreground">{member.email}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {member.status === "on_leave" && <Badge variant="secondary">On Leave</Badge>}
                          {member.status === "sick" && <Badge variant="secondary">Sick</Badge>}
                          <Badge variant="outline">
                            {labelsMap[member.role] || member.role}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* STUDENT OPS TAB */}
          <TabsContent value="students" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Active Students</CardTitle>
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600" data-testid="count-active">
                    {activeStudents.length}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Inactive/Paused</CardTitle>
                  <AlertTriangle className="h-4 w-4 text-orange-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-orange-600" data-testid="count-inactive">
                    {inactiveStudents.length}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Ready to Grade</CardTitle>
                  <Award className="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600" data-testid="count-grading">
                    {studentsReadyToGrade.length}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Avg Attendance</CardTitle>
                  <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold" data-testid="stat-avg-attendance">
                    {students.length > 0 
                      ? Math.round(students.reduce((sum, s) => sum + s.attendanceRate, 0) / students.length)
                      : 0}%
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ExternalLink className="h-5 w-5" />
                    Student Operations
                  </CardTitle>
                  <CardDescription>Manage student progress and grading</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button variant="outline" className="w-full justify-start" asChild>
                    <Link href="/grading" data-testid="link-grading-page">
                      <Award className="h-4 w-4 mr-2" />
                      Belt Promotions
                      {studentsReadyToGrade.length > 0 && (
                        <Badge variant="secondary" className="ml-auto">{studentsReadyToGrade.length} ready</Badge>
                      )}
                    </Link>
                  </Button>
                  <Button variant="outline" className="w-full justify-start" asChild>
                    <Link href="/reports/eligibility" data-testid="link-eligibility">
                      <FileText className="h-4 w-4 mr-2" />
                      Eligibility Report
                    </Link>
                  </Button>
                  <Button variant="outline" className="w-full justify-start" asChild>
                    <Link href="/reports/attendance" data-testid="link-attendance-report">
                      <ClipboardCheck className="h-4 w-4 mr-2" />
                      Attendance Summary
                    </Link>
                  </Button>
                  <Button variant="outline" className="w-full justify-start" asChild>
                    <Link href="/students" data-testid="link-students-page">
                      <Users className="h-4 w-4 mr-2" />
                      All Students
                    </Link>
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <GraduationCap className="h-5 w-5" />
                    Grading Candidates
                  </CardTitle>
                  <CardDescription>Students meeting grading criteria</CardDescription>
                </CardHeader>
                <CardContent>
                  {studentsReadyToGrade.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">
                      No students currently meet grading criteria
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {studentsReadyToGrade.slice(0, 5).map(student => (
                        <div key={student.id} className="flex items-center justify-between p-2 bg-green-50 rounded-lg">
                          <div>
                            <p className="font-medium">{student.firstName} {student.lastName}</p>
                            <p className="text-sm text-muted-foreground">{student.beltRank}</p>
                          </div>
                          <Badge variant="secondary">{student.attendanceRate}% attendance</Badge>
                        </div>
                      ))}
                      {studentsReadyToGrade.length > 5 && (
                        <Button variant="link" className="w-full" asChild>
                          <Link href="/grading">
                            View all {studentsReadyToGrade.length} candidates
                          </Link>
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* BUSINESS HEALTH TAB */}
          <TabsContent value="health" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Active Students</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold" data-testid="health-active-students">
                    {activeStudents.length}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    currently enrolled
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Attendance This Month</CardTitle>
                  <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold" data-testid="health-monthly-attendance">
                    {monthlyAttendanceRate}%
                  </div>
                  <p className="text-xs text-muted-foreground">
                    average attendance rate
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">New Joins</CardTitle>
                  <UserPlus className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600" data-testid="health-new-joins">
                    {newJoinsThisMonth.length}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    this month
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Leavers/Cancellations</CardTitle>
                  <TrendingDown className="h-4 w-4 text-red-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-red-600" data-testid="health-leavers">
                    {leaversThisMonth.length}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    inactive/cancelled
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle>Retention Rate</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-4xl font-bold text-blue-600" data-testid="metric-retention">
                    {students.length > 0 
                      ? Math.round((activeStudents.length / students.length) * 100) 
                      : 0}%
                  </div>
                  <p className="text-muted-foreground text-sm mt-1">
                    Active vs total students
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Class Utilisation</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-4xl font-bold text-purple-600" data-testid="metric-utilisation">
                    {classes.length > 0
                      ? Math.round(classes.reduce((sum, c) => sum + (c.enrolled / c.capacity) * 100, 0) / classes.length)
                      : 0}%
                  </div>
                  <p className="text-muted-foreground text-sm mt-1">
                    Average class capacity used
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Staff to Student Ratio</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-4xl font-bold text-green-600" data-testid="metric-staff-ratio">
                    1:{staff.length > 0 ? Math.round(activeStudents.length / staff.length) : 0}
                  </div>
                  <p className="text-muted-foreground text-sm mt-1">
                    Staff to student ratio
                  </p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Reports
                </CardTitle>
                <CardDescription>Access detailed business reports</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button variant="outline" className="w-full justify-start" asChild>
                  <Link href="/reports" data-testid="link-reports">
                    <FileText className="h-4 w-4 mr-2" />
                    View All Reports
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* SETTINGS TAB */}
          <TabsContent value="settings" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserCog className="h-5 w-5" />
                  Role Display Names
                </CardTitle>
                <CardDescription>
                  Customise how role names appear throughout the system. 
                  These labels are unique to your school. Maximum 30 characters.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {labelsLoading ? (
                  <p className="text-muted-foreground">Loading role labels...</p>
                ) : (
                  <div className="space-y-4">
                    {ROLE_ORDER.map(roleKey => (
                      <div key={roleKey} className="flex items-center gap-4">
                        <div className="w-32">
                          <Label className="text-sm text-muted-foreground capitalize">
                            {roleKey.replace('_', ' ')}
                          </Label>
                        </div>
                        {editingRole === roleKey ? (
                          <div className="flex items-center gap-2 flex-1">
                            <Input
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              className="max-w-xs"
                              maxLength={30}
                              data-testid={`input-role-${roleKey}`}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSave();
                                if (e.key === 'Escape') handleCancel();
                              }}
                            />
                            <span className="text-xs text-muted-foreground">{editValue.length}/30</span>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={handleSave}
                              disabled={isUpdating}
                              data-testid={`btn-save-${roleKey}`}
                            >
                              <Save className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={handleCancel}
                              data-testid={`btn-cancel-${roleKey}`}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 flex-1">
                            <span className="font-medium" data-testid={`text-role-${roleKey}`}>
                              {labelsMap[roleKey] || roleKey}
                            </span>
                            {can("roles.rename") && (
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => handleStartEdit(roleKey)}
                                data-testid={`btn-edit-${roleKey}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Preview</CardTitle>
                <CardDescription>How your role labels will appear in the system</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {ROLE_ORDER.map(roleKey => (
                    <Badge key={roleKey} variant="outline" className="text-sm">
                      {labelsMap[roleKey] || roleKey}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Separator />

            <Card>
              <CardHeader>
                <CardTitle>About Role Labels</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground space-y-2">
                <p>
                  Role labels allow you to customise how staff roles appear in your school. 
                  For example, you might prefer "Coach" instead of "Instructor" or 
                  "Reception" instead of "Front Desk".
                </p>
                <p>
                  These changes are cosmetic only - they do not affect the actual permissions 
                  each role has. The underlying role (shown in grey) determines what actions 
                  each staff member can perform.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
