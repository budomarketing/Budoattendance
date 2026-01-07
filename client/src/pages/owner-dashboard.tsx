import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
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
}

async function fetchStaff(): Promise<StaffMember[]> {
  const res = await fetch("/api/staff", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch staff");
  return res.json();
}
import { 
  Crown, 
  Users, 
  Calendar, 
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Settings,
  UserCog,
  GraduationCap,
  ClipboardCheck,
  Pencil,
  Save,
  X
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

  const { data: attendance = [] } = useQuery({
    queryKey: ["attendance"],
    queryFn: attendanceApi.getAll,
  });

  const activeStudents = students.filter(s => s.status === "active");
  const inactiveStudents = students.filter(s => s.status !== "active");
  const todayClasses = classes.filter(c => {
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    return c.day === today;
  });

  const recentAttendance = attendance.slice(0, 7);
  const avgAttendanceRate = students.length > 0 
    ? Math.round(students.reduce((sum, s) => sum + s.attendanceRate, 0) / students.length)
    : 0;

  const handleStartEdit = (roleKey: string) => {
    setEditingRole(roleKey);
    setEditValue(labelsMap[roleKey] || roleKey);
  };

  const handleSave = () => {
    if (editingRole && editValue.trim()) {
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
            Staffing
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
                <CardTitle className="text-sm font-medium">Active Students</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid="stat-active-students">
                  {activeStudents.length}
                </div>
                <p className="text-xs text-muted-foreground">
                  currently enrolled
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Average Attendance</CardTitle>
                <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid="stat-avg-attendance">
                  {avgAttendanceRate}%
                </div>
                <p className="text-xs text-muted-foreground">
                  across all students
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Staff Members</CardTitle>
                <UserCog className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid="stat-staff-count">
                  {staff.length}
                </div>
                <p className="text-xs text-muted-foreground">
                  team members
                </p>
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
                            {cls.time} • {cls.instructor}
                          </p>
                        </div>
                        <Badge variant="outline">{cls.location}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5" />
                  Quick Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button variant="outline" className="w-full justify-start" asChild>
                  <a href="/check-in" data-testid="action-checkin">
                    <ClipboardCheck className="h-4 w-4 mr-2" />
                    Open Class Check-in
                  </a>
                </Button>
                <Button variant="outline" className="w-full justify-start" asChild>
                  <a href="/students" data-testid="action-students">
                    <Users className="h-4 w-4 mr-2" />
                    View All Students
                  </a>
                </Button>
                <Button variant="outline" className="w-full justify-start" asChild>
                  <a href="/reports" data-testid="action-reports">
                    <TrendingUp className="h-4 w-4 mr-2" />
                    View Reports
                  </a>
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="staffing" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Team Overview</CardTitle>
              <CardDescription>
                Your current staff members and their roles
              </CardDescription>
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
                      <Badge variant="secondary">
                        {labelsMap[member.role] || member.role}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="students" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                  Active Students
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-4xl font-bold text-green-600 mb-2" data-testid="count-active">
                  {activeStudents.length}
                </div>
                <p className="text-muted-foreground">
                  Students currently enrolled
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-orange-500" />
                  Inactive/Paused
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-4xl font-bold text-orange-600 mb-2" data-testid="count-inactive">
                  {inactiveStudents.length}
                </div>
                <p className="text-muted-foreground">
                  Students not currently active
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Recent Attendance</CardTitle>
            </CardHeader>
            <CardContent>
              {recentAttendance.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">
                  No recent attendance records
                </p>
              ) : (
                <div className="space-y-2">
                  {recentAttendance.map(record => (
                    <div key={record.id} className="flex items-center justify-between border-b pb-2">
                      <div>
                        <p className="font-medium">{record.className}</p>
                        <p className="text-sm text-muted-foreground">{record.date}</p>
                      </div>
                      <Badge variant={record.status === "present" ? "default" : "secondary"}>
                        {record.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="health" className="space-y-4">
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
                <CardTitle>Staff Ratio</CardTitle>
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
        </TabsContent>

        <TabsContent value="settings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserCog className="h-5 w-5" />
                Role Display Names
              </CardTitle>
              <CardDescription>
                Customise how role names appear throughout the system. 
                These labels are unique to your school.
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
                            data-testid={`input-role-${roleKey}`}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSave();
                              if (e.key === 'Escape') handleCancel();
                            }}
                          />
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
