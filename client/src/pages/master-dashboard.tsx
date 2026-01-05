import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { 
  Building2, 
  Users, 
  GraduationCap, 
  MapPin, 
  Search,
  ShieldAlert,
  ShieldCheck,
  Loader2,
  AlertTriangle,
  Crown,
  UserCog,
  Gauge,
  Settings2,
  Brain
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";

interface TenantInfo {
  id: string;
  email: string;
  name: string | null;
  status: string;
  createdAt: string | null;
  studentCount: number;
  staffCount: number;
  locationCount: number;
  schoolName: string | null;
}

interface UserInfo {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: string | null;
  isSuperadmin: boolean;
  status: string;
  createdAt: string | null;
}

interface OosSettings {
  userId: string;
  plan: 'starter' | 'pro' | 'elite';
  oosEnabled: number;
  oosLevel: 'lite' | 'full';
  oosThresholdProfile: 'small' | 'standard' | 'advanced';
  oosDailyDigestEnabled: number;
  oosEnabledAt: string | null;
}

type PlanName = 'starter' | 'pro' | 'elite';

const PLAN_LABELS: Record<PlanName, { label: string; color: string }> = {
  starter: { label: 'Starter', color: 'bg-gray-500' },
  pro: { label: 'Pro', color: 'bg-blue-500' },
  elite: { label: 'Elite', color: 'bg-purple-500' },
};

interface AppSettings {
  id: string;
  starterPlanEnabled: number;
  proPlanEnabled: number;
  elitePlanEnabled: number;
  updatedAt: string | null;
  updatedBy: string | null;
}

interface TenantWithOos extends TenantInfo {
  oosSettings: OosSettings | null;
}

export default function MasterDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [userSearchTerm, setUserSearchTerm] = useState("");
  const [statusAction, setStatusAction] = useState<{ tenant: TenantInfo; newStatus: 'active' | 'suspended' } | null>(null);
  const [superadminAction, setSuperadminAction] = useState<{ user: UserInfo; newStatus: boolean } | null>(null);

  const { data: tenants = [], isLoading, error } = useQuery<TenantInfo[]>({
    queryKey: ["/api/admin/tenants"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/tenants");
      return res.json();
    },
  });

  const { data: allUsers = [], isLoading: isLoadingUsers } = useQuery<UserInfo[]>({
    queryKey: ["/api/admin/users"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/users");
      return res.json();
    },
  });

  const { data: oosTenantsData = [], isLoading: isLoadingOos } = useQuery<TenantWithOos[]>({
    queryKey: ["/api/admin/oos/tenants"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/oos/tenants");
      return res.json();
    },
  });

  const { data: appSettings, isLoading: isLoadingAppSettings } = useQuery<AppSettings>({
    queryKey: ["/api/admin/app-settings"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/app-settings");
      return res.json();
    },
  });

  const updateAppSettingsMutation = useMutation({
    mutationFn: async (settings: Partial<Pick<AppSettings, 'starterPlanEnabled' | 'proPlanEnabled' | 'elitePlanEnabled'>>) => {
      const res = await apiRequest("PATCH", "/api/admin/app-settings", settings);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/app-settings"] });
      toast({
        title: "Plan Settings Updated",
        description: "The plan availability settings have been updated.",
      });
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Could not update plan settings. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateOosSettingsMutation = useMutation({
    mutationFn: async ({ id, settings }: { id: string; settings: Record<string, unknown> }) => {
      const res = await apiRequest("PATCH", `/api/admin/oos/tenants/${id}`, settings);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/oos/tenants"] });
      toast({
        title: "OOS Settings Updated",
        description: "The Owner Operating System settings have been updated.",
      });
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Could not update OOS settings. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateSuperadminMutation = useMutation({
    mutationFn: async ({ id, isSuperadmin }: { id: string; isSuperadmin: boolean }) => {
      const res = await apiRequest("PATCH", `/api/admin/users/${id}/superadmin`, { isSuperadmin });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      toast({
        title: "Superadmin Status Updated",
        description: superadminAction?.newStatus 
          ? "User has been granted superadmin access." 
          : "Superadmin access has been revoked.",
      });
      setSuperadminAction(null);
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error?.message || "Could not update superadmin status. Please try again.",
        variant: "destructive",
      });
      setSuperadminAction(null);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'active' | 'suspended' }) => {
      const res = await apiRequest("PATCH", `/api/admin/tenants/${id}/status`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tenants"] });
      toast({
        title: "Status Updated",
        description: statusAction?.newStatus === 'suspended' 
          ? "The school has been suspended." 
          : "The school has been reactivated.",
      });
      setStatusAction(null);
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Could not update the school status. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateTenantPlanMutation = useMutation({
    mutationFn: async ({ id, plan }: { id: string; plan: PlanName }) => {
      const res = await apiRequest("PATCH", `/api/admin/tenants/${id}/plan`, { plan });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to update plan");
      }
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/oos/tenants"] });
      toast({
        title: "Plan Updated",
        description: `School plan has been changed to ${PLAN_LABELS[variables.plan].label}.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error?.message || "Could not update the school plan. Please try again.",
        variant: "destructive",
      });
    },
  });

  const filteredTenants = tenants.filter((tenant) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      tenant.email.toLowerCase().includes(searchLower) ||
      tenant.name?.toLowerCase().includes(searchLower) ||
      tenant.schoolName?.toLowerCase().includes(searchLower)
    );
  });

  const filteredUsers = allUsers.filter((user) => {
    const searchLower = userSearchTerm.toLowerCase();
    return (
      user.email.toLowerCase().includes(searchLower) ||
      user.firstName?.toLowerCase().includes(searchLower) ||
      user.lastName?.toLowerCase().includes(searchLower)
    );
  });

  const activeTenants = tenants.filter((t) => t.status === 'active').length;
  const suspendedTenants = tenants.filter((t) => t.status === 'suspended').length;
  const totalStudents = tenants.reduce((sum, t) => sum + t.studentCount, 0);
  const totalStaff = tenants.reduce((sum, t) => sum + t.staffCount, 0);
  const totalSuperadmins = allUsers.filter((u) => u.isSuperadmin).length;
  const oosEnabledCount = oosTenantsData.filter((t) => t.oosSettings?.oosEnabled === 1).length;

  if (error) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-muted-foreground">
          <AlertTriangle className="w-12 h-12 mb-4 text-destructive" />
          <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
          <p>You do not have permission to view this page.</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">
            Master Dashboard
          </h1>
          <p className="text-muted-foreground">
            Platform-wide administration and tenant management
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-5">
          <Card data-testid="card-total-schools">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Schools</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{tenants.length}</div>
              <p className="text-xs text-muted-foreground">
                {activeTenants} active, {suspendedTenants} suspended
              </p>
            </CardContent>
          </Card>

          <Card data-testid="card-total-students">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              <GraduationCap className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalStudents}</div>
              <p className="text-xs text-muted-foreground">Across all schools</p>
            </CardContent>
          </Card>

          <Card data-testid="card-total-staff">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Staff</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalStaff}</div>
              <p className="text-xs text-muted-foreground">Across all schools</p>
            </CardContent>
          </Card>

          <Card data-testid="card-active-rate">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Rate</CardTitle>
              <ShieldCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {tenants.length > 0 
                  ? Math.round((activeTenants / tenants.length) * 100) 
                  : 0}%
              </div>
              <p className="text-xs text-muted-foreground">Of all registered schools</p>
            </CardContent>
          </Card>

          <Card data-testid="card-superadmins">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Superadmins</CardTitle>
              <Crown className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalSuperadmins}</div>
              <p className="text-xs text-muted-foreground">Platform administrators</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="schools" className="w-full">
          <TabsList className="grid w-full grid-cols-4 max-w-2xl">
            <TabsTrigger value="schools" data-testid="tab-schools">
              <Building2 className="h-4 w-4 mr-2" />
              Schools
            </TabsTrigger>
            <TabsTrigger value="oos" data-testid="tab-oos">
              <Brain className="h-4 w-4 mr-2" />
              OOS
            </TabsTrigger>
            <TabsTrigger value="plans" data-testid="tab-plans">
              <Settings2 className="h-4 w-4 mr-2" />
              Plans
            </TabsTrigger>
            <TabsTrigger value="superadmins" data-testid="tab-superadmins">
              <Crown className="h-4 w-4 mr-2" />
              Superadmins
            </TabsTrigger>
          </TabsList>

          <TabsContent value="schools" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Registered Schools</CardTitle>
                <CardDescription>
                  View and manage all schools on the platform
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 mb-6">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      data-testid="input-search-tenants"
                      placeholder="Search by email, name, or school..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>

                {isLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredTenants.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Building2 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No schools found</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredTenants.map((tenant) => (
                      <div
                        key={tenant.id}
                        data-testid={`row-tenant-${tenant.id}`}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-lg gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold">
                              {tenant.schoolName || tenant.name || 'Unnamed School'}
                            </h3>
                            <Badge 
                              variant={tenant.status === 'active' ? 'default' : 'destructive'}
                              data-testid={`badge-status-${tenant.id}`}
                            >
                              {tenant.status === 'active' ? 'Active' : 'Suspended'}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">{tenant.email}</p>
                          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <GraduationCap className="h-3.5 w-3.5" />
                              {tenant.studentCount} students
                            </span>
                            <span className="flex items-center gap-1">
                              <Users className="h-3.5 w-3.5" />
                              {tenant.staffCount} staff
                            </span>
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {tenant.locationCount} locations
                            </span>
                            {tenant.createdAt && (
                              <span className="text-xs">
                                Joined {format(new Date(tenant.createdAt), 'MMM d, yyyy')}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <Select
                            value={oosTenantsData.find(t => t.id === tenant.id)?.oosSettings?.plan || 'elite'}
                            onValueChange={(value) => {
                              updateTenantPlanMutation.mutate({ id: tenant.id, plan: value as PlanName });
                            }}
                          >
                            <SelectTrigger 
                              className="w-[140px]" 
                              data-testid={`select-plan-${tenant.id}`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem 
                                value="starter" 
                                disabled={appSettings?.starterPlanEnabled !== 1}
                              >
                                Starter
                              </SelectItem>
                              <SelectItem 
                                value="pro" 
                                disabled={appSettings?.proPlanEnabled !== 1}
                              >
                                Pro
                              </SelectItem>
                              <SelectItem 
                                value="elite" 
                                disabled={appSettings?.elitePlanEnabled !== 1}
                              >
                                Elite
                              </SelectItem>
                            </SelectContent>
                          </Select>
                          {tenant.status === 'active' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              data-testid={`button-suspend-${tenant.id}`}
                              onClick={() => setStatusAction({ tenant, newStatus: 'suspended' })}
                              className="text-destructive hover:text-destructive"
                            >
                              <ShieldAlert className="h-4 w-4 mr-1" />
                              Suspend
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              data-testid={`button-reactivate-${tenant.id}`}
                              onClick={() => setStatusAction({ tenant, newStatus: 'active' })}
                              className="text-green-600 hover:text-green-600"
                            >
                              <ShieldCheck className="h-4 w-4 mr-1" />
                              Reactivate
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="oos" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Brain className="h-5 w-5" />
                  Owner Operating System
                </CardTitle>
                <CardDescription>
                  Enable and configure the Owner Operating System for schools. OOS provides insights, playbooks, and weekly scorecards to help owners manage their schools more effectively.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="mb-4 p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-2 text-sm">
                    <Gauge className="h-4 w-4" />
                    <span className="font-medium">{oosEnabledCount}</span>
                    <span className="text-muted-foreground">schools with OOS enabled</span>
                  </div>
                </div>

                {isLoadingOos ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : oosTenantsData.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Building2 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No schools found</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {oosTenantsData.map((tenant) => {
                      const isOosEnabled = tenant.oosSettings?.oosEnabled === 1;
                      const oosLevel = tenant.oosSettings?.oosLevel || 'lite';
                      const thresholdProfile = tenant.oosSettings?.oosThresholdProfile || 'small';
                      
                      return (
                        <div
                          key={tenant.id}
                          data-testid={`row-oos-${tenant.id}`}
                          className="p-4 border rounded-lg space-y-4"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold">
                                  {tenant.schoolName || tenant.name || 'Unnamed School'}
                                </h3>
                                {isOosEnabled && (
                                  <Badge variant="default" className="bg-green-600 hover:bg-green-700">
                                    <Brain className="h-3 w-3 mr-1" />
                                    OOS Active
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground">{tenant.email}</p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-sm text-muted-foreground">
                                {isOosEnabled ? 'Enabled' : 'Disabled'}
                              </span>
                              <Switch
                                data-testid={`switch-oos-${tenant.id}`}
                                checked={isOosEnabled}
                                onCheckedChange={(checked) => {
                                  updateOosSettingsMutation.mutate({
                                    id: tenant.id,
                                    settings: { oosEnabled: checked },
                                  });
                                }}
                              />
                            </div>
                          </div>
                          
                          {isOosEnabled && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t">
                              <div className="space-y-2">
                                <label className="text-sm font-medium flex items-center gap-2">
                                  <Settings2 className="h-4 w-4" />
                                  OOS Level
                                </label>
                                <Select
                                  value={oosLevel}
                                  onValueChange={(value) => {
                                    updateOosSettingsMutation.mutate({
                                      id: tenant.id,
                                      settings: { oosLevel: value },
                                    });
                                  }}
                                >
                                  <SelectTrigger data-testid={`select-level-${tenant.id}`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="lite">Lite - Focus + Scorecard only</SelectItem>
                                    <SelectItem value="full">Full - All features + Playbooks</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              
                              <div className="space-y-2">
                                <label className="text-sm font-medium flex items-center gap-2">
                                  <Gauge className="h-4 w-4" />
                                  Alert Sensitivity
                                </label>
                                <Select
                                  value={thresholdProfile}
                                  onValueChange={(value) => {
                                    updateOosSettingsMutation.mutate({
                                      id: tenant.id,
                                      settings: { oosThresholdProfile: value },
                                    });
                                  }}
                                >
                                  <SelectTrigger data-testid={`select-profile-${tenant.id}`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="small">Small School (fewer alerts)</SelectItem>
                                    <SelectItem value="standard">Standard School</SelectItem>
                                    <SelectItem value="advanced">Advanced (more alerts)</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="plans" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings2 className="h-5 w-5" />
                  Plan Availability
                </CardTitle>
                <CardDescription>
                  Control which subscription plans are available across the platform. Disabling a plan will hide its features from all tenants.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingAppSettings ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="space-y-1">
                        <h3 className="font-semibold flex items-center gap-2">
                          Starter Plan
                          <Badge variant="secondary">Attendance Only</Badge>
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Basic attendance tracking, student management, and class scheduling.
                        </p>
                      </div>
                      <Switch
                        data-testid="switch-starter-plan"
                        checked={appSettings?.starterPlanEnabled === 1}
                        onCheckedChange={(checked) => {
                          updateAppSettingsMutation.mutate({ starterPlanEnabled: checked ? 1 : 0 });
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="space-y-1">
                        <h3 className="font-semibold flex items-center gap-2">
                          Pro Plan
                          <Badge variant="default" className="bg-blue-500">Progress & Grading</Badge>
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Belt progress tracking, grading readiness, requirements management, and workshops.
                        </p>
                      </div>
                      <Switch
                        data-testid="switch-pro-plan"
                        checked={appSettings?.proPlanEnabled === 1}
                        onCheckedChange={(checked) => {
                          updateAppSettingsMutation.mutate({ proPlanEnabled: checked ? 1 : 0 });
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="space-y-1">
                        <h3 className="font-semibold flex items-center gap-2">
                          Elite Plan
                          <Badge variant="default" className="bg-purple-500">Retention & Insights</Badge>
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Owner Operating System (OOS), advanced analytics, retention insights, and automated playbooks.
                        </p>
                      </div>
                      <Switch
                        data-testid="switch-elite-plan"
                        checked={appSettings?.elitePlanEnabled === 1}
                        onCheckedChange={(checked) => {
                          updateAppSettingsMutation.mutate({ elitePlanEnabled: checked ? 1 : 0 });
                        }}
                      />
                    </div>

                    {appSettings?.updatedAt && (
                      <p className="text-xs text-muted-foreground">
                        Last updated: {format(new Date(appSettings.updatedAt), 'MMM d, yyyy h:mm a')}
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="superadmins" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Crown className="h-5 w-5" />
                  Superadmin Management
                </CardTitle>
                <CardDescription>
                  Grant or revoke superadmin privileges. Superadmins have full access to the master dashboard.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 mb-6">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      data-testid="input-search-users"
                      placeholder="Search by email or name..."
                      value={userSearchTerm}
                      onChange={(e) => setUserSearchTerm(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>

                {isLoadingUsers ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredUsers.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <UserCog className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No users found</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredUsers.map((user) => (
                      <div
                        key={user.id}
                        data-testid={`row-user-${user.id}`}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-lg gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold">
                              {user.firstName && user.lastName 
                                ? `${user.firstName} ${user.lastName}` 
                                : user.email}
                            </h3>
                            {user.isSuperadmin && (
                              <Badge variant="default" className="bg-amber-500 hover:bg-amber-600">
                                <Crown className="h-3 w-3 mr-1" />
                                Superadmin
                              </Badge>
                            )}
                            {user.role && (
                              <Badge variant="outline" className="capitalize">
                                {user.role}
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{user.email}</p>
                          {user.createdAt && (
                            <p className="text-xs text-muted-foreground">
                              Joined {format(new Date(user.createdAt), 'MMM d, yyyy')}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground">
                            {user.isSuperadmin ? 'Superadmin' : 'Regular User'}
                          </span>
                          <Switch
                            data-testid={`switch-superadmin-${user.id}`}
                            checked={user.isSuperadmin}
                            onCheckedChange={(checked) => {
                              setSuperadminAction({ user, newStatus: checked });
                            }}
                          />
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

      <AlertDialog open={!!superadminAction} onOpenChange={(open) => !open && setSuperadminAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {superadminAction?.newStatus ? 'Grant Superadmin Access?' : 'Revoke Superadmin Access?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {superadminAction?.newStatus 
                ? `This will grant ${superadminAction.user.email} full access to the master dashboard, including the ability to manage all schools and other superadmins.`
                : `This will revoke superadmin access for ${superadminAction?.user.email}. They will no longer be able to access the master dashboard.`
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (superadminAction) {
                  updateSuperadminMutation.mutate({
                    id: superadminAction.user.id,
                    isSuperadmin: superadminAction.newStatus,
                  });
                }
              }}
              className={!superadminAction?.newStatus ? 'bg-destructive hover:bg-destructive/90' : ''}
            >
              {updateSuperadminMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              {superadminAction?.newStatus ? 'Grant Access' : 'Revoke Access'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!statusAction} onOpenChange={(open) => !open && setStatusAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {statusAction?.newStatus === 'suspended' ? 'Suspend School?' : 'Reactivate School?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {statusAction?.newStatus === 'suspended' 
                ? `This will immediately block ${statusAction.tenant.schoolName || statusAction.tenant.email} and all their staff from accessing the platform. They will be logged out if currently active.`
                : `This will restore access for ${statusAction?.tenant.schoolName || statusAction?.tenant.email} and all their staff members.`
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (statusAction) {
                  updateStatusMutation.mutate({
                    id: statusAction.tenant.id,
                    status: statusAction.newStatus,
                  });
                }
              }}
              className={statusAction?.newStatus === 'suspended' ? 'bg-destructive hover:bg-destructive/90' : ''}
            >
              {updateStatusMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              {statusAction?.newStatus === 'suspended' ? 'Suspend' : 'Reactivate'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
