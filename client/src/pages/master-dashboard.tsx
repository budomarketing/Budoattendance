import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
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
  Brain,
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  Pencil,
  Trash2,
  X,
  RefreshCw,
  Clock,
  CalendarDays,
  Infinity,
  Ban,
  Play,
  Timer,
  KeyRound,
  Paintbrush,
  UserPlus,
  Eye,
  ChevronRight,
  Palette,
  ArrowLeft,
  LayoutDashboard,
  CreditCard,
  MoreHorizontal,
  Gift,
  FileText,
  Shield,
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
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Progress } from "@/components/ui/progress";
import { Activity, TrendingUp, TrendingDown, BarChart3, Target, Zap, ArrowUpDown, Network, ArrowRightLeft } from "lucide-react";

interface TenantInfo {
  id: string;
  email: string;
  name: string | null;
  status: string;
  createdAt: string | null;
  lastLoginAt: string | null;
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

interface SchoolFeature {
  id: string;
  userId: string;
  featureKey: string;
  enabled: number;
  updatedAt: string | null;
  updatedByUserId: string | null;
}

interface TenantWithAccess {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  status: string;
  createdAt: string | null;
  schoolName: string | null;
  plan: string;
  accessStartAt: string | null;
  accessExpiresAt: string | null;
  accessMode: string;
  accessStatus: string;
  billingMode: string;
}

type AccessMode = 'trial' | 'subscription' | 'unlimited';
type AccessStatus = 'active' | 'expired' | 'suspended';

const ACCESS_MODE_LABELS: Record<AccessMode, { label: string; icon: any; color: string }> = {
  trial: { label: 'Trial', icon: Timer, color: 'bg-yellow-500' },
  subscription: { label: 'Subscription', icon: CalendarDays, color: 'bg-blue-500' },
  unlimited: { label: 'Unlimited', icon: Infinity, color: 'bg-green-500' },
};

const ACCESS_STATUS_LABELS: Record<AccessStatus, { label: string; color: string }> = {
  active: { label: 'Active', color: 'bg-green-500' },
  expired: { label: 'Expired', color: 'bg-red-500' },
  suspended: { label: 'Suspended', color: 'bg-orange-500' },
};

const FEATURE_LABELS: Record<string, string> = {
  feature_leadership_module: "Leadership Module",
  feature_student_training_inbox: "Student Training Inbox",
};

interface SubscriptionPlan {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  badgeLabel: string | null;
  badgeColor: string | null;
  isActive: number;
  isDefault: number;
  paymentLink: string | null;
  monthlyPrice: string | null;
  annualPrice: string | null;
  billingPeriod: string | null;
  displayBenefits: string | null;
  sortOrder: number | null;
  features: string[];
}

interface FeatureCatalogItem {
  id: string;
  featureKey: string;
  label: string;
  description: string | null;
  category: string | null;
  sortOrder: number | null;
}

interface EngagementSchoolData {
  schoolId: string;
  schoolName: string;
  email: string;
  plan: string | null;
  lastLoginAt: string | null;
  daysSinceLogin: number | null;
  daysSinceKeyAction: number | null;
  score: number;
  status: 'ACTIVATED' | 'PASSIVE' | 'AT_RISK' | 'NEVER_LOGGED_IN';
  onboardingPct: number;
  activitySummary: { logins: number; attendanceLogs: number; studentEdits: number; reports: number; promotions: number };
  topMissingStep: string | null;
}

interface EngagementDetail {
  schoolId: string;
  schoolName: string;
  score: number;
  status: string;
  factors: { recency: number; breadth: number; frequency: number; onboarding: number; trend: number };
  daysSinceLogin: number | null;
  daysSinceKeyAction: number | null;
  onboarding: { completedSteps: string[]; totalSteps: number; percentage: number; missingSteps: { key: string; label: string }[] };
  activitySummary: { logins: number; attendanceLogs: number; studentEdits: number; reports: number; promotions: number };
  history: { date: string; events: number; keyActions: number; categories: number }[];
  eventBreakdown: Record<string, number>;
  suggestedActions: string[];
}

const ENGAGEMENT_STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  ACTIVATED: { label: 'Activated', color: 'text-green-700', bg: 'bg-green-100' },
  PASSIVE: { label: 'Passive', color: 'text-amber-700', bg: 'bg-amber-100' },
  AT_RISK: { label: 'At Risk', color: 'text-red-700', bg: 'bg-red-100' },
  NEVER_LOGGED_IN: { label: 'Never Logged In', color: 'text-gray-700', bg: 'bg-gray-100' },
};

function FranchiseTab({ tenants }: { tenants: any[] }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [selectedOwnerId, setSelectedOwnerId] = useState("");
  const [groupName, setGroupName] = useState("");
  const [hqFee, setHqFee] = useState("199");
  const [franchiseeFee, setFranchiseeFee] = useState("129");
  const [platformShareVal, setPlatformShareVal] = useState("79");
  const [ownerShareVal, setOwnerShareVal] = useState("50");
  const [groupNotes, setGroupNotes] = useState("");
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const [addSchoolGroupId, setAddSchoolGroupId] = useState<string | null>(null);
  const [addSchoolSelectedId, setAddSchoolSelectedId] = useState("");
  const [brandingGroupId, setBrandingGroupId] = useState<string | null>(null);
  const [brandingForm, setBrandingForm] = useState({ platformName: "", logoUrl: "", primaryColor: "#7c3aed", supportEmail: "", tagline: "" });

  const { data: franchiseGroups = [], isLoading } = useQuery<any[]>({
    queryKey: ["admin-franchise-groups"],
    queryFn: () => fetch("/api/admin/franchise-groups").then(r => r.json()),
  });

  const createGroupMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch("/api/admin/franchise-groups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      if (!res.ok) { const err = await res.json(); throw new Error(err.message); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-franchise-groups"] });
      setCreateDialogOpen(false);
      setSelectedOwnerId(""); setGroupName(""); setGroupNotes("");
      toast({ title: "Franchise group created" });
    },
    onError: (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const deleteGroupMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/franchise-groups/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-franchise-groups"] });
      toast({ title: "Franchise group deleted" });
    },
  });

  const addSchoolMutation = useMutation({
    mutationFn: async ({ groupId, schoolUserId, schoolEmail, schoolName }: { groupId: string; schoolUserId: string; schoolEmail: string; schoolName: string }) => {
      const res = await fetch(`/api/admin/franchise-groups/${groupId}/add-school`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schoolUserId, schoolEmail, schoolName }),
      });
      if (!res.ok) { const err = await res.json(); throw new Error(err.message); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-franchise-groups"] });
      setAddSchoolGroupId(null);
      setAddSchoolSelectedId("");
      toast({ title: "School added to franchise group" });
    },
    onError: (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const updateBrandingMutation = useMutation({
    mutationFn: async ({ groupId, branding }: { groupId: string; branding: any }) => {
      const res = await fetch(`/api/admin/franchise-groups/${groupId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(branding),
      });
      if (!res.ok) throw new Error("Failed to update branding");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-franchise-groups"] });
      setBrandingGroupId(null);
      toast({ title: "White-label branding updated" });
    },
    onError: () => toast({ title: "Error", description: "Failed to update branding.", variant: "destructive" }),
  });

  const ownerTenants = tenants.filter(t => t.status !== 'suspended');

  const getAvailableSchools = (group: any) => {
    const memberUserIds = new Set((group.members || []).filter((m: any) => m.status !== 'removed').map((m: any) => m.schoolUserId));
    memberUserIds.add(group.ownerId);
    return ownerTenants.filter(t => !memberUserIds.has(t.id));
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Franchise Groups</CardTitle>
              <CardDescription>Manage franchise/licence holders and their sub-schools</CardDescription>
            </div>
            <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-create-franchise">
                  <Plus className="h-4 w-4 mr-2" />
                  Create Franchise Group
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Franchise Group</DialogTitle>
                  <DialogDescription>Set up a new franchise/licence holder</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label>HQ Owner (School)</Label>
                    <Select value={selectedOwnerId} onValueChange={setSelectedOwnerId}>
                      <SelectTrigger data-testid="select-franchise-owner">
                        <SelectValue placeholder="Select a school owner..." />
                      </SelectTrigger>
                      <SelectContent>
                        {ownerTenants.map(t => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.schoolName || t.email} ({t.email})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Franchise Name</Label>
                    <Input data-testid="input-franchise-name" value={groupName} onChange={e => setGroupName(e.target.value)} placeholder="e.g. ABC Martial Arts Network" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>HQ Monthly Fee (£)</Label>
                      <Input data-testid="input-hq-fee" type="number" value={hqFee} onChange={e => setHqFee(e.target.value)} />
                    </div>
                    <div>
                      <Label>Franchisee Monthly Fee (£)</Label>
                      <Input data-testid="input-franchisee-fee" type="number" value={franchiseeFee} onChange={e => setFranchiseeFee(e.target.value)} />
                    </div>
                    <div>
                      <Label>Platform Share (£)</Label>
                      <Input data-testid="input-platform-share" type="number" value={platformShareVal} onChange={e => setPlatformShareVal(e.target.value)} />
                    </div>
                    <div>
                      <Label>Owner Share (£)</Label>
                      <Input data-testid="input-owner-share" type="number" value={ownerShareVal} onChange={e => setOwnerShareVal(e.target.value)} />
                    </div>
                  </div>
                  <div>
                    <Label>Notes</Label>
                    <Input data-testid="input-franchise-notes" value={groupNotes} onChange={e => setGroupNotes(e.target.value)} placeholder="Optional notes..." />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
                  <Button
                    data-testid="button-save-franchise"
                    disabled={!selectedOwnerId || !groupName || createGroupMutation.isPending}
                    onClick={() => createGroupMutation.mutate({
                      ownerId: selectedOwnerId,
                      name: groupName,
                      hqMonthlyFee: Math.round(parseFloat(hqFee) * 100),
                      franchiseeMonthlyFee: Math.round(parseFloat(franchiseeFee) * 100),
                      platformShare: Math.round(parseFloat(platformShareVal) * 100),
                      ownerShare: Math.round(parseFloat(ownerShareVal) * 100),
                      notes: groupNotes || null,
                    })}
                  >
                    {createGroupMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                    Create
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin" /></div>
          ) : franchiseGroups.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Building2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No franchise groups yet</p>
              <p className="text-sm mt-1">Create one to start offering franchise access to school owners</p>
            </div>
          ) : (
            <div className="space-y-4">
              {franchiseGroups.map((group: any) => {
                const isExpanded = expandedGroupId === group.id;
                const availableSchools = getAvailableSchools(group);
                return (
                  <div key={group.id} className="border rounded-lg" data-testid={`franchise-group-${group.id}`}>
                    <div className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-lg">{group.name}</h3>
                            <Badge variant={group.isActive ? "default" : "secondary"}>
                              {group.isActive ? "Active" : "Inactive"}
                            </Badge>
                            <Badge variant="outline" className="text-blue-600">
                              {group.memberCount} {group.memberCount === 1 ? 'school' : 'schools'}
                            </Badge>
                            {group.platformName && (
                              <Badge variant="outline" className="text-purple-600">
                                <Palette className="h-3 w-3 mr-1" />
                                White-labelled
                              </Badge>
                            )}
                          </div>
                          <div className="text-sm text-muted-foreground mb-2">
                            HQ: {group.ownerName || group.ownerEmail}
                          </div>
                          <div className="flex flex-wrap gap-4 text-sm">
                            <span>HQ Fee: <strong>£{(group.hqMonthlyFee / 100).toFixed(2)}/mo</strong></span>
                            <span>Per School: <strong>£{(group.franchiseeMonthlyFee / 100).toFixed(2)}/mo</strong></span>
                            <span className="text-green-600">Platform: <strong>£{(group.platformShare / 100).toFixed(2)}</strong></span>
                            <span className="text-blue-600">Owner: <strong>£{(group.ownerShare / 100).toFixed(2)}</strong></span>
                          </div>
                          {group.notes && <p className="text-sm text-muted-foreground mt-2 italic">{group.notes}</p>}
                          <div className="mt-3 p-3 bg-muted/30 rounded text-sm">
                            <strong>Estimated Monthly Revenue:</strong>{' '}
                            Platform: £{((group.hqMonthlyFee + group.memberCount * group.platformShare) / 100).toFixed(2)}{' · '}
                            Owner: £{((group.memberCount * group.ownerShare) / 100).toFixed(2)}
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost" size="icon"
                            data-testid={`button-add-school-${group.id}`}
                            title="Add school to group"
                            onClick={() => { setAddSchoolGroupId(addSchoolGroupId === group.id ? null : group.id); setAddSchoolSelectedId(""); }}
                          >
                            <UserPlus className="h-4 w-4 text-blue-600" />
                          </Button>
                          <Button
                            variant="ghost" size="icon"
                            data-testid={`button-branding-${group.id}`}
                            title="White-label branding"
                            onClick={() => {
                              if (brandingGroupId === group.id) { setBrandingGroupId(null); return; }
                              setBrandingGroupId(group.id);
                              setBrandingForm({
                                platformName: group.platformName || "",
                                logoUrl: group.logoUrl || "",
                                primaryColor: group.primaryColor || "#7c3aed",
                                supportEmail: group.supportEmail || "",
                                tagline: group.tagline || "",
                              });
                            }}
                          >
                            <Paintbrush className="h-4 w-4 text-purple-600" />
                          </Button>
                          <Button
                            variant="ghost" size="icon"
                            data-testid={`button-expand-franchise-${group.id}`}
                            onClick={() => setExpandedGroupId(isExpanded ? null : group.id)}
                          >
                            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </Button>
                          <Button
                            variant="ghost" size="icon"
                            data-testid={`button-delete-franchise-${group.id}`}
                            onClick={() => {
                              if (confirm("Delete this franchise group? This will remove all members and disable franchise mode for the owner.")) {
                                deleteGroupMutation.mutate(group.id);
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </div>

                    {addSchoolGroupId === group.id && (
                      <div className="border-t px-4 py-3 bg-blue-50/50 dark:bg-blue-950/20">
                        <div className="flex items-center gap-2 mb-2">
                          <UserPlus className="h-4 w-4 text-blue-600" />
                          <span className="font-medium text-sm">Add School to Group</span>
                        </div>
                        <div className="flex gap-3 items-end">
                          <div className="flex-1">
                            <Select value={addSchoolSelectedId} onValueChange={setAddSchoolSelectedId}>
                              <SelectTrigger data-testid={`select-add-school-${group.id}`}>
                                <SelectValue placeholder="Select a school to add..." />
                              </SelectTrigger>
                              <SelectContent>
                                {availableSchools.length === 0 ? (
                                  <SelectItem value="_none" disabled>No available schools</SelectItem>
                                ) : (
                                  availableSchools.map(t => (
                                    <SelectItem key={t.id} value={t.id}>
                                      {t.schoolName || t.email} ({t.email})
                                    </SelectItem>
                                  ))
                                )}
                              </SelectContent>
                            </Select>
                          </div>
                          <Button
                            size="sm"
                            disabled={!addSchoolSelectedId || addSchoolMutation.isPending}
                            data-testid={`button-confirm-add-school-${group.id}`}
                            onClick={() => {
                              const tenant = ownerTenants.find(t => t.id === addSchoolSelectedId);
                              if (tenant) {
                                addSchoolMutation.mutate({
                                  groupId: group.id,
                                  schoolUserId: tenant.id,
                                  schoolEmail: tenant.email,
                                  schoolName: tenant.schoolName || "",
                                });
                              }
                            }}
                          >
                            {addSchoolMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Plus className="h-4 w-4 mr-1" />}
                            Add
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setAddSchoolGroupId(null)}>
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}

                    {brandingGroupId === group.id && (
                      <div className="border-t px-4 py-3 bg-purple-50/50 dark:bg-purple-950/20">
                        <div className="flex items-center gap-2 mb-3">
                          <Palette className="h-4 w-4 text-purple-600" />
                          <span className="font-medium text-sm">White-Label Branding</span>
                        </div>
                        <p className="text-xs text-muted-foreground mb-3">
                          Customise how the platform appears for this franchise's schools. Leave blank to use default Budo Attendance branding.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <Label className="text-xs">Platform Name</Label>
                            <Input
                              data-testid={`input-branding-name-${group.id}`}
                              value={brandingForm.platformName}
                              onChange={e => setBrandingForm(f => ({ ...f, platformName: e.target.value }))}
                              placeholder="e.g. ABC Martial Arts System"
                            />
                          </div>
                          <div>
                            <Label className="text-xs">Logo URL</Label>
                            <Input
                              data-testid={`input-branding-logo-${group.id}`}
                              value={brandingForm.logoUrl}
                              onChange={e => setBrandingForm(f => ({ ...f, logoUrl: e.target.value }))}
                              placeholder="https://example.com/logo.png"
                            />
                          </div>
                          <div>
                            <Label className="text-xs">Primary Colour</Label>
                            <div className="flex gap-2">
                              <input
                                type="color"
                                value={brandingForm.primaryColor}
                                onChange={e => setBrandingForm(f => ({ ...f, primaryColor: e.target.value }))}
                                className="w-10 h-9 rounded border cursor-pointer"
                                data-testid={`input-branding-color-${group.id}`}
                              />
                              <Input
                                value={brandingForm.primaryColor}
                                onChange={e => setBrandingForm(f => ({ ...f, primaryColor: e.target.value }))}
                                placeholder="#7c3aed"
                                className="flex-1"
                              />
                            </div>
                          </div>
                          <div>
                            <Label className="text-xs">Support Email</Label>
                            <Input
                              data-testid={`input-branding-email-${group.id}`}
                              value={brandingForm.supportEmail}
                              onChange={e => setBrandingForm(f => ({ ...f, supportEmail: e.target.value }))}
                              placeholder="support@example.com"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Label className="text-xs">Tagline</Label>
                            <Input
                              data-testid={`input-branding-tagline-${group.id}`}
                              value={brandingForm.tagline}
                              onChange={e => setBrandingForm(f => ({ ...f, tagline: e.target.value }))}
                              placeholder="e.g. Building Champions Together"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 mt-3">
                          <Button variant="ghost" size="sm" onClick={() => setBrandingGroupId(null)}>Cancel</Button>
                          <Button
                            size="sm"
                            data-testid={`button-save-branding-${group.id}`}
                            disabled={updateBrandingMutation.isPending}
                            onClick={() => updateBrandingMutation.mutate({ groupId: group.id, branding: brandingForm })}
                          >
                            {updateBrandingMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Check className="h-4 w-4 mr-1" />}
                            Save Branding
                          </Button>
                        </div>
                      </div>
                    )}

                    {isExpanded && (
                      <div className="border-t px-4 py-3 bg-muted/30">
                        <h4 className="font-medium text-sm mb-2">Member Schools</h4>
                        {!group.members || group.members.length === 0 ? (
                          <p className="text-sm text-muted-foreground py-2">No schools added yet. Use the + button above to add schools.</p>
                        ) : (
                          <div className="space-y-2">
                            {group.members.map((member: any) => (
                              <div key={member.id} className="flex items-center justify-between py-2 px-3 bg-background rounded border text-sm">
                                <div className="flex items-center gap-3">
                                  <Building2 className="h-4 w-4 text-muted-foreground" />
                                  <span className="font-medium">{member.schoolName || member.inviteEmail}</span>
                                  <Badge variant="outline" className={
                                    member.status === 'active' ? 'text-green-600 border-green-200' :
                                    member.status === 'suspended' ? 'text-red-600 border-red-200' :
                                    member.status === 'pending' ? 'text-amber-600 border-amber-200' :
                                    'text-gray-600 border-gray-200'
                                  }>
                                    {member.status}
                                  </Badge>
                                </div>
                                <span className="text-muted-foreground text-xs">
                                  {member.joinedAt ? new Date(member.joinedAt).toLocaleDateString("en-GB") : "Pending"}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function MasterDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [planFilter, setPlanFilter] = useState("all");
  const [userSearchTerm, setUserSearchTerm] = useState("");
  const [statusAction, setStatusAction] = useState<{ tenant: TenantInfo; newStatus: 'active' | 'suspended' } | null>(null);
  const [superadminAction, setSuperadminAction] = useState<{ user: UserInfo; newStatus: boolean } | null>(null);
  const [resetPasswordUser, setResetPasswordUser] = useState<UserInfo | null>(null);
  const [newPasswordValue, setNewPasswordValue] = useState("");
  const [transferUser, setTransferUser] = useState<UserInfo | null>(null);
  const [transferToOwnerId, setTransferToOwnerId] = useState<string>("");
  const [isTransferring, setIsTransferring] = useState(false);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>("");
  const [featureSearchTerm, setFeatureSearchTerm] = useState("");
  const [featureToggleConfirm, setFeatureToggleConfirm] = useState<{ featureKey: string; featureLabel: string; newState: boolean } | null>(null);
  const [expandedPlan, setExpandedPlan] = useState<string | null>(null);
  const [planDialogOpen, setPlanDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [planFormData, setPlanFormData] = useState({ name: "", slug: "", description: "", badgeLabel: "", badgeColor: "bg-gray-500", paymentLink: "", monthlyPrice: "", annualPrice: "", billingPeriod: "monthly", features: [] as string[], displayBenefits: "" });
  const [deletePlanConfirm, setDeletePlanConfirm] = useState<SubscriptionPlan | null>(null);
  const [deleteTenantConfirm, setDeleteTenantConfirm] = useState<TenantInfo | null>(null);
  const [editSchoolDialogOpen, setEditSchoolDialogOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState<TenantInfo | null>(null);
  const [schoolProfileForm, setSchoolProfileForm] = useState({
    schoolName: "",
    contactEmail: "",
    phoneNumber: "",
    address: "",
    currency: "USD",
  });
  const [accessSearchTerm, setAccessSearchTerm] = useState("");
  const [trialDialogOpen, setTrialDialogOpen] = useState(false);
  const [selectedTenantForTrial, setSelectedTenantForTrial] = useState<TenantWithAccess | null>(null);
  const [trialDays, setTrialDays] = useState(7);
  const [engagementTagFilter, setEngagementTagFilter] = useState("all");
  const [engagementPlanFilter, setEngagementPlanFilter] = useState("all");
  const [engagementOnboardingFilter, setEngagementOnboardingFilter] = useState("all");
  const [engagementLoginFilter, setEngagementLoginFilter] = useState("all");
  const [engagementSort, setEngagementSort] = useState("score-desc");
  const [engagementSearch, setEngagementSearch] = useState("");
  const [selectedEngagementSchool, setSelectedEngagementSchool] = useState<string | null>(null);
  const [engagementDetailOpen, setEngagementDetailOpen] = useState(false);
  const [schoolDetailOpen, setSchoolDetailOpen] = useState(false);
  const [schoolDetailId, setSchoolDetailId] = useState<string | null>(null);
  const [schoolDetailTab, setSchoolDetailTab] = useState("profile");
  const [budoPulseReasonInput, setBudoPulseReasonInput] = useState("");
  const [budoPulseDialogOpen, setBudoPulseDialogOpen] = useState(false);
  const [budoPulseDialogTenant, setBudoPulseDialogTenant] = useState<TenantWithAccess | null>(null);
  const [accessStatusFilter, setAccessStatusFilter] = useState("all");
  const [accessModeFilter, setAccessModeFilter] = useState("all");
  const [selectedSchoolIds, setSelectedSchoolIds] = useState<Set<string>>(new Set());
  const [bulkNetworkAction, setBulkNetworkAction] = useState<"assign" | "remove" | "transfer" | null>(null);
  const [bulkNetworkGroupId, setBulkNetworkGroupId] = useState("");
  const [bulkNetworkTransferToId, setBulkNetworkTransferToId] = useState("");
  const [bulkNetworkBillingMode, setBulkNetworkBillingMode] = useState("keep");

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

  const { data: subscriptionPlans = [], isLoading: isLoadingPlans } = useQuery<SubscriptionPlan[]>({
    queryKey: ["/api/admin/subscription-plans"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/subscription-plans");
      return res.json();
    },
  });

  const { data: featuresCatalog = [], isLoading: isLoadingFeaturesCatalog } = useQuery<FeatureCatalogItem[]>({
    queryKey: ["/api/admin/features-catalog"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/features-catalog");
      return res.json();
    },
  });

  const { data: tenantsWithAccess = [], isLoading: isLoadingAccess } = useQuery<TenantWithAccess[]>({
    queryKey: ["/api/admin/tenants-access"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/tenants-access");
      return res.json();
    },
  });

  const { data: engagementScores = [], isLoading: isLoadingEngagement } = useQuery<EngagementSchoolData[]>({
    queryKey: ["/api/admin/engagement/scores"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/engagement/scores");
      return res.json();
    },
  });

  const { data: engagementDetail, isLoading: isLoadingEngagementDetail, isError: isEngagementDetailError } = useQuery<EngagementDetail>({
    queryKey: ["/api/admin/engagement", selectedEngagementSchool],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/admin/engagement/${selectedEngagementSchool}`);
      return res.json();
    },
    enabled: !!selectedEngagementSchool && (engagementDetailOpen || schoolDetailOpen),
  });

  const { data: dashboardSummary } = useQuery<{
    totalSchools: number; activeSchools: number; budoPulseSchools: number;
    trialSchools: number; suspendedSchools: number; expiredSchools: number;
    pastDueSchools: number; franchiseGroups: number; planBreakdown: Record<string, number>;
  }>({
    queryKey: ["/api/admin/dashboard-summary"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/dashboard-summary");
      return res.json();
    },
  });

  const { data: franchiseGroupsList = [] } = useQuery<any[]>({
    queryKey: ["admin-franchise-groups"],
    queryFn: () => fetch("/api/admin/franchise-groups", { credentials: "include" }).then(r => r.json()),
  });

  const { data: schoolDetailProfile, isLoading: isLoadingSchoolDetail } = useQuery<any>({
    queryKey: ["/api/admin/tenants", schoolDetailId, "full-profile"],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/admin/tenants/${schoolDetailId}/full-profile`);
      return res.json();
    },
    enabled: !!schoolDetailId && schoolDetailOpen,
  });

  const { data: schoolDetailEngagement, isLoading: isLoadingSchoolDetailEngagement } = useQuery<EngagementDetail>({
    queryKey: ["/api/admin/engagement", schoolDetailId, "school-detail"],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/admin/engagement/${schoolDetailId}`);
      return res.json();
    },
    enabled: !!schoolDetailId && schoolDetailOpen && schoolDetailTab === "engagement",
  });

  const setTrialMutation = useMutation({
    mutationFn: async ({ id, durationDays }: { id: string; durationDays: number }) => {
      const res = await apiRequest("POST", `/api/admin/tenants/${id}/set-trial`, { durationDays });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tenants-access"] });
      setTrialDialogOpen(false);
      setSelectedTenantForTrial(null);
      toast({ title: "Trial Set", description: `Trial period of ${trialDays} days has been set.` });
    },
    onError: () => {
      toast({ title: "Failed", description: "Could not set trial period.", variant: "destructive" });
    },
  });

  const setUnlimitedMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/admin/tenants/${id}/set-unlimited`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tenants-access"] });
      toast({ title: "Unlimited Access Set", description: "School now has unlimited access." });
    },
    onError: () => {
      toast({ title: "Failed", description: "Could not set unlimited access.", variant: "destructive" });
    },
  });

  const revokeAccessMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/admin/tenants/${id}/revoke-access`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tenants-access"] });
      toast({ title: "Access Revoked", description: "School access has been revoked." });
    },
    onError: () => {
      toast({ title: "Failed", description: "Could not revoke access.", variant: "destructive" });
    },
  });

  const reinstateAccessMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/admin/tenants/${id}/reinstate-access`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tenants-access"] });
      toast({ title: "Access Reinstated", description: "School access has been reinstated." });
    },
    onError: () => {
      toast({ title: "Failed", description: "Could not reinstate access.", variant: "destructive" });
    },
  });

  const setBudoPulseMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const res = await apiRequest("POST", `/api/admin/tenants/${id}/set-free`, { reason });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tenants-access"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/dashboard-summary"] });
      setBudoPulseDialogOpen(false);
      setBudoPulseDialogTenant(null);
      setBudoPulseReasonInput("");
      toast({ title: "Budo Pulse Access Set", description: "School now has Budo Pulse access with full features and no billing." });
    },
    onError: () => {
      toast({ title: "Failed", description: "Could not set Budo Pulse access.", variant: "destructive" });
    },
  });

  const removeBudoPulseMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/admin/tenants/${id}/remove-free`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tenants-access"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/dashboard-summary"] });
      toast({ title: "Budo Pulse Removed", description: "School's Budo Pulse access has been removed. You may need to set a trial or subscription." });
    },
    onError: () => {
      toast({ title: "Failed", description: "Could not remove Budo Pulse access.", variant: "destructive" });
    },
  });

  const setFeatureOverrideMutation = useMutation({
    mutationFn: async ({ schoolId, featureKey, overrideMode, reason }: { schoolId: string; featureKey: string; overrideMode: string; reason?: string }) => {
      const res = await apiRequest("PUT", `/api/admin/tenants/${schoolId}/feature-overrides`, { featureKey, overrideMode, reason });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tenants", schoolDetailId, "full-profile"] });
      toast({ title: "Feature Override Saved" });
    },
    onError: () => {
      toast({ title: "Failed", description: "Could not save feature override.", variant: "destructive" });
    },
  });

  const openSchoolDetail = (tenantId: string) => {
    setSchoolDetailId(tenantId);
    setSchoolDetailTab("profile");
    setSchoolDetailOpen(true);
    setSelectedSchoolId(tenantId);
  };

  const seedPlansMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/admin/seed-plans", {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/subscription-plans"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/features-catalog"] });
      toast({ title: "Plans Seeded", description: "Default plans and features have been created." });
    },
  });

  const syncFeaturesMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/admin/sync-features", {});
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/features-catalog"] });
      toast({ title: "Features Synced", description: `${data.featureCount} features now available in the catalogue.` });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to sync features catalogue.", variant: "destructive" });
    },
  });

  const createPlanMutation = useMutation({
    mutationFn: async (data: { name: string; slug: string; description: string; badgeLabel: string; badgeColor: string; paymentLink: string; monthlyPrice: string; annualPrice: string; billingPeriod: string; features: string[] }) => {
      const res = await apiRequest("POST", "/api/admin/subscription-plans", { ...data, isActive: true, sortOrder: subscriptionPlans.length });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/subscription-plans"] });
      setPlanDialogOpen(false);
      setPlanFormData({ name: "", slug: "", description: "", badgeLabel: "", badgeColor: "bg-gray-500", paymentLink: "", monthlyPrice: "", annualPrice: "", billingPeriod: "monthly", features: [], displayBenefits: "" });
      toast({ title: "Plan Created", description: "New subscription plan has been created." });
    },
    onError: () => {
      toast({ title: "Creation Failed", description: "Could not create plan. Please try again.", variant: "destructive" });
    },
  });

  const updatePlanMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<SubscriptionPlan> & { features?: string[] } }) => {
      const res = await apiRequest("PATCH", `/api/admin/subscription-plans/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/subscription-plans"] });
      setPlanDialogOpen(false);
      setEditingPlan(null);
      setPlanFormData({ name: "", slug: "", description: "", badgeLabel: "", badgeColor: "bg-gray-500", paymentLink: "", monthlyPrice: "", annualPrice: "", billingPeriod: "monthly", features: [], displayBenefits: "" });
      toast({ title: "Plan Updated", description: "Subscription plan has been updated." });
    },
    onError: () => {
      toast({ title: "Update Failed", description: "Could not update plan. Please try again.", variant: "destructive" });
    },
  });

  const deletePlanMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/admin/subscription-plans/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/subscription-plans"] });
      setDeletePlanConfirm(null);
      toast({ title: "Plan Deleted", description: "Subscription plan has been deleted." });
    },
    onError: () => {
      toast({ title: "Deletion Failed", description: "Could not delete plan. Please try again.", variant: "destructive" });
    },
  });

  const getFeatureLabel = (key: string): string => {
    const item = featuresCatalog.find(f => f.featureKey === key);
    return item?.label || key;
  };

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

  const { data: schoolFeatures = [], isLoading: isLoadingFeatures, refetch: refetchFeatures } = useQuery<SchoolFeature[]>({
    queryKey: ["/api/super-admin/schools", selectedSchoolId, "features"],
    queryFn: async () => {
      if (!selectedSchoolId) return [];
      const res = await apiRequest("GET", `/api/super-admin/schools/${selectedSchoolId}/features`);
      return res.json();
    },
    enabled: !!selectedSchoolId,
  });

  const updateSchoolFeatureMutation = useMutation({
    mutationFn: async ({ feature_key, enabled }: { feature_key: string; enabled: boolean }) => {
      const res = await apiRequest("PUT", `/api/super-admin/schools/${selectedSchoolId}/features`, { feature_key, enabled });
      return res.json();
    },
    onSuccess: () => {
      refetchFeatures();
      toast({
        title: "Feature Updated",
        description: featureToggleConfirm?.newState 
          ? "Feature has been enabled for this school."
          : "Feature has been disabled for this school.",
      });
      setFeatureToggleConfirm(null);
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Could not update feature setting. Please try again.",
        variant: "destructive",
      });
      setFeatureToggleConfirm(null);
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

  const deleteTenantMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/admin/tenants/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tenants"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/oos/tenants"] });
      toast({
        title: "School Removed",
        description: "The school and all associated data have been permanently removed.",
      });
      setDeleteTenantConfirm(null);
    },
    onError: () => {
      toast({
        title: "Removal Failed",
        description: "Could not remove the school. Please try again.",
        variant: "destructive",
      });
    },
  });

  const bulkNetworkAssignMutation = useMutation({
    mutationFn: async (data: { schoolUserIds: string[]; franchiseGroupId: string; billingMode?: string }) => {
      const res = await apiRequest("POST", "/api/admin/franchise/bulk-assign", data);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tenants"] });
      queryClient.invalidateQueries({ queryKey: ["admin-franchise-groups"] });
      const assigned = data.results?.filter((r: any) => r.status === "assigned").length || 0;
      toast({ title: "Schools Assigned", description: `${assigned} school(s) assigned to network.` });
      setSelectedSchoolIds(new Set());
      setBulkNetworkAction(null);
      setBulkNetworkGroupId("");
      setBulkNetworkBillingMode("keep");
    },
    onError: () => { toast({ title: "Failed", description: "Could not assign schools to network.", variant: "destructive" }); },
  });

  const bulkNetworkRemoveMutation = useMutation({
    mutationFn: async (data: { schoolUserIds: string[]; franchiseGroupId: string }) => {
      const res = await apiRequest("POST", "/api/admin/franchise/bulk-remove", data);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tenants"] });
      queryClient.invalidateQueries({ queryKey: ["admin-franchise-groups"] });
      const removed = data.results?.filter((r: any) => r.status === "removed").length || 0;
      toast({ title: "Schools Removed", description: `${removed} school(s) removed from network.` });
      setSelectedSchoolIds(new Set());
      setBulkNetworkAction(null);
      setBulkNetworkGroupId("");
    },
    onError: () => { toast({ title: "Failed", description: "Could not remove schools from network.", variant: "destructive" }); },
  });

  const bulkNetworkTransferMutation = useMutation({
    mutationFn: async (data: { schoolUserIds: string[]; fromGroupId: string; toGroupId: string }) => {
      const res = await apiRequest("POST", "/api/admin/franchise/bulk-transfer", data);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tenants"] });
      queryClient.invalidateQueries({ queryKey: ["admin-franchise-groups"] });
      const transferred = data.results?.filter((r: any) => r.status === "transferred").length || 0;
      toast({ title: "Schools Transferred", description: `${transferred} school(s) transferred to new network.` });
      setSelectedSchoolIds(new Set());
      setBulkNetworkAction(null);
      setBulkNetworkGroupId("");
      setBulkNetworkTransferToId("");
    },
    onError: () => { toast({ title: "Failed", description: "Could not transfer schools.", variant: "destructive" }); },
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

  const updateSchoolProfileMutation = useMutation({
    mutationFn: async ({ id, profile }: { id: string; profile: typeof schoolProfileForm }) => {
      const res = await apiRequest("PATCH", `/api/admin/tenants/${id}/profile`, profile);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/tenants"] });
      setEditSchoolDialogOpen(false);
      setEditingSchool(null);
      toast({
        title: "School Profile Updated",
        description: "The school details have been saved.",
      });
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Could not update school profile. Please try again.",
        variant: "destructive",
      });
    },
  });

  const openEditSchoolDialog = async (tenant: TenantInfo) => {
    setEditingSchool(tenant);
    try {
      const res = await apiRequest("GET", `/api/admin/tenants/${tenant.id}/profile`);
      const profile = await res.json();
      setSchoolProfileForm({
        schoolName: profile.schoolName || "",
        contactEmail: profile.contactEmail || "",
        phoneNumber: profile.phoneNumber || "",
        address: profile.address || "",
        currency: profile.currency || "USD",
      });
    } catch {
      setSchoolProfileForm({
        schoolName: tenant.schoolName || "",
        contactEmail: "",
        phoneNumber: "",
        address: "",
        currency: "USD",
      });
    }
    setEditSchoolDialogOpen(true);
  };

  const filteredTenantsForFeatures = tenants.filter((tenant) => {
    if (!featureSearchTerm) return true;
    const searchLower = featureSearchTerm.toLowerCase();
    return (
      tenant.email.toLowerCase().includes(searchLower) ||
      tenant.name?.toLowerCase().includes(searchLower) ||
      tenant.schoolName?.toLowerCase().includes(searchLower)
    );
  });

  const getFeatureStatus = (featureKey: string): boolean => {
    const feature = schoolFeatures.find(f => f.featureKey === featureKey);
    return feature ? feature.enabled === 1 : true;
  };

  const handleFeatureToggle = (featureKey: string, featureLabel: string, currentState: boolean) => {
    const newState = !currentState;
    if (!newState) {
      setFeatureToggleConfirm({ featureKey, featureLabel, newState });
    } else {
      updateSchoolFeatureMutation.mutate({ feature_key: featureKey, enabled: true });
    }
  };

  const selectedSchool = tenants.find(t => t.id === selectedSchoolId);

  const tenantPlanMap = new Map(tenantsWithAccess.map(t => [t.id, t]));

  const filteredTenants = tenants.filter((tenant) => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = (
      tenant.email.toLowerCase().includes(searchLower) ||
      tenant.name?.toLowerCase().includes(searchLower) ||
      tenant.schoolName?.toLowerCase().includes(searchLower)
    );
    if (!matchesSearch) return false;
    if (planFilter === "all") return true;
    const accessInfo = tenantPlanMap.get(tenant.id);
    if (planFilter === "__none") return !accessInfo || !accessInfo.plan;
    return accessInfo?.plan === planFilter;
  });

  const filteredEngagement = engagementScores.filter((school) => {
    if (engagementSearch) {
      const s = engagementSearch.toLowerCase();
      if (!school.schoolName.toLowerCase().includes(s) && !school.email.toLowerCase().includes(s)) return false;
    }
    if (engagementPlanFilter !== "all" && school.plan !== engagementPlanFilter) return false;
    if (engagementTagFilter !== "all" && school.status !== engagementTagFilter) return false;
    if (engagementOnboardingFilter !== "all") {
      const pct = school.onboardingPct;
      if (engagementOnboardingFilter === "0-25" && pct > 25) return false;
      if (engagementOnboardingFilter === "26-50" && (pct < 26 || pct > 50)) return false;
      if (engagementOnboardingFilter === "51-75" && (pct < 51 || pct > 75)) return false;
      if (engagementOnboardingFilter === "76-100" && pct < 76) return false;
    }
    if (engagementLoginFilter !== "all") {
      const d = school.daysSinceLogin;
      if (engagementLoginFilter === "0-3" && (d === null || d > 3)) return false;
      if (engagementLoginFilter === "4-7" && (d === null || d < 4 || d > 7)) return false;
      if (engagementLoginFilter === "8-14" && (d === null || d < 8 || d > 14)) return false;
      if (engagementLoginFilter === "15+" && (d !== null && d < 15)) return false;
    }
    return true;
  }).sort((a, b) => {
    if (engagementSort === "score-desc") return b.score - a.score;
    if (engagementSort === "score-asc") return a.score - b.score;
    if (engagementSort === "login") return (a.daysSinceLogin ?? 999) - (b.daysSinceLogin ?? 999);
    if (engagementSort === "onboarding") return b.onboardingPct - a.onboardingPct;
    return 0;
  });

  const engagementSummary = {
    total: engagementScores.length,
    activated: engagementScores.filter(s => s.status === 'ACTIVATED').length,
    passive: engagementScores.filter(s => s.status === 'PASSIVE').length,
    atRisk: engagementScores.filter(s => s.status === 'AT_RISK').length,
    neverLoggedIn: engagementScores.filter(s => s.status === 'NEVER_LOGGED_IN').length,
  };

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
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">
              Master Dashboard
            </h1>
            <p className="text-muted-foreground">
              Platform-wide administration and tenant management
            </p>
          </div>
        </div>

        <Tabs defaultValue="dashboard" className="w-full">
          <TabsList className="flex flex-wrap gap-1 w-full max-w-3xl">
            <TabsTrigger value="dashboard" data-testid="tab-dashboard">
              <LayoutDashboard className="h-4 w-4 mr-2" />
              Dashboard
            </TabsTrigger>
            <TabsTrigger value="schools" data-testid="tab-schools">
              <Building2 className="h-4 w-4 mr-2" />
              Schools
            </TabsTrigger>
            <TabsTrigger value="plans" data-testid="tab-plans">
              <Gauge className="h-4 w-4 mr-2" />
              Plans
            </TabsTrigger>
            <TabsTrigger value="billing" data-testid="tab-billing">
              <CreditCard className="h-4 w-4 mr-2" />
              Billing
            </TabsTrigger>
            <TabsTrigger value="franchise" data-testid="tab-franchise">
              <Building2 className="h-4 w-4 mr-2" />
              Franchise
            </TabsTrigger>
            <TabsTrigger value="admin" data-testid="tab-admin">
              <Shield className="h-4 w-4 mr-2" />
              Admin
            </TabsTrigger>
          </TabsList>

          {/* ===== DASHBOARD TAB ===== */}
          <TabsContent value="dashboard" className="mt-6">
            <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
              <Card data-testid="card-total-schools">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Schools</CardTitle>
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{dashboardSummary?.totalSchools ?? tenants.length}</div>
                  <p className="text-xs text-muted-foreground">
                    {dashboardSummary?.activeSchools ?? activeTenants} active
                  </p>
                </CardContent>
              </Card>
              <Card data-testid="card-active-schools">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Active Schools</CardTitle>
                  <ShieldCheck className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">{dashboardSummary?.activeSchools ?? activeTenants}</div>
                  <p className="text-xs text-muted-foreground">Currently operating</p>
                </CardContent>
              </Card>
              <Card data-testid="card-budo-pulse-schools">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Budo Pulse</CardTitle>
                  <Zap className="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600">{dashboardSummary?.budoPulseSchools ?? 0}</div>
                  <p className="text-xs text-muted-foreground">Budo Pulse access (£0 billed)</p>
                </CardContent>
              </Card>
              <Card data-testid="card-trial-schools">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">On Trial</CardTitle>
                  <Timer className="h-4 w-4 text-amber-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-amber-600">{dashboardSummary?.trialSchools ?? 0}</div>
                  <p className="text-xs text-muted-foreground">Active trial periods</p>
                </CardContent>
              </Card>
              <Card data-testid="card-suspended-schools">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Suspended</CardTitle>
                  <Ban className="h-4 w-4 text-red-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-red-600">{dashboardSummary?.suspendedSchools ?? suspendedTenants}</div>
                  <p className="text-xs text-muted-foreground">Currently blocked</p>
                </CardContent>
              </Card>
              <Card data-testid="card-past-due-schools">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Past Due</CardTitle>
                  <AlertTriangle className="h-4 w-4 text-orange-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-orange-600">{dashboardSummary?.pastDueSchools ?? 0}</div>
                  <p className="text-xs text-muted-foreground">Payment issues</p>
                </CardContent>
              </Card>
              <Card data-testid="card-total-students-dash">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Students</CardTitle>
                  <GraduationCap className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{totalStudents}</div>
                  <p className="text-xs text-muted-foreground">Across all schools</p>
                </CardContent>
              </Card>
              <Card data-testid="card-franchise-groups">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Franchise Groups</CardTitle>
                  <Building2 className="h-4 w-4 text-purple-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-purple-600">{dashboardSummary?.franchiseGroups ?? 0}</div>
                  <p className="text-xs text-muted-foreground">Active networks</p>
                </CardContent>
              </Card>
            </div>

            {dashboardSummary?.planBreakdown && Object.keys(dashboardSummary.planBreakdown).length > 0 && (
              <Card className="mt-6">
                <CardHeader>
                  <CardTitle className="text-base">Plan Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {Object.entries(dashboardSummary.planBreakdown).map(([plan, count]) => {
                      const matchedPlan = subscriptionPlans.find(p => p.slug === plan);
                      return (
                        <div key={plan} className="flex items-center justify-between p-3 border rounded-lg">
                          <div>
                            <p className="text-sm font-medium capitalize">{matchedPlan?.name || plan}</p>
                            <p className="text-xs text-muted-foreground">{count} schools</p>
                          </div>
                          {matchedPlan?.badgeColor && (
                            <Badge className={`${matchedPlan.badgeColor} text-white border-0 text-xs`}>
                              {matchedPlan.badgeLabel || matchedPlan.name}
                            </Badge>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            <Card className="mt-6">
              <CardHeader>
                <CardTitle className="text-base">Quick Stats</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="p-3 border rounded-lg text-center">
                    <div className="text-2xl font-bold">{totalStaff}</div>
                    <div className="text-xs text-muted-foreground">Total Staff</div>
                  </div>
                  <div className="p-3 border rounded-lg text-center">
                    <div className="text-2xl font-bold">{totalSuperadmins}</div>
                    <div className="text-xs text-muted-foreground">Superadmins</div>
                  </div>
                  <div className="p-3 border rounded-lg text-center">
                    <div className="text-2xl font-bold">{oosEnabledCount}</div>
                    <div className="text-xs text-muted-foreground">OOS Enabled</div>
                  </div>
                  <div className="p-3 border rounded-lg text-center">
                    <div className="text-2xl font-bold">
                      {tenants.length > 0 ? Math.round((activeTenants / tenants.length) * 100) : 0}%
                    </div>
                    <div className="text-xs text-muted-foreground">Active Rate</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {engagementScores.length > 0 && (
              <Card className="mt-6">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Activity className="h-4 w-4" />
                    Engagement Overview
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-3 border rounded-lg text-center">
                      <div className="text-2xl font-bold text-green-600">{engagementSummary.activated}</div>
                      <div className="text-xs text-muted-foreground">Activated</div>
                    </div>
                    <div className="p-3 border rounded-lg text-center">
                      <div className="text-2xl font-bold text-amber-600">{engagementSummary.passive}</div>
                      <div className="text-xs text-muted-foreground">Passive</div>
                    </div>
                    <div className="p-3 border rounded-lg text-center">
                      <div className="text-2xl font-bold text-red-600">{engagementSummary.atRisk}</div>
                      <div className="text-xs text-muted-foreground">At Risk</div>
                    </div>
                    <div className="p-3 border rounded-lg text-center">
                      <div className="text-2xl font-bold text-gray-500">{engagementSummary.neverLoggedIn}</div>
                      <div className="text-xs text-muted-foreground">Never Logged In</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="schools" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Registered Schools</CardTitle>
                <CardDescription>
                  View and manage all schools on the platform
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 mb-6">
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
                  <Select value={planFilter} onValueChange={setPlanFilter}>
                    <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-plan-filter">
                      <SelectValue placeholder="Filter by plan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Plans</SelectItem>
                      {subscriptionPlans.map(plan => (
                        <SelectItem key={plan.slug} value={plan.slug}>{plan.name}</SelectItem>
                      ))}
                      <SelectItem value="__none">No Plan Assigned</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {selectedSchoolIds.size > 0 && (
                  <div className="flex items-center gap-3 mb-4 p-3 bg-muted/50 rounded-lg border" data-testid="bulk-network-toolbar">
                    <span className="text-sm font-medium">{selectedSchoolIds.size} selected</span>
                    <Button size="sm" variant="outline" onClick={() => setBulkNetworkAction("assign")} data-testid="button-bulk-assign-network">
                      <Network className="h-3.5 w-3.5 mr-1" /> Assign to Network
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setBulkNetworkAction("remove")} data-testid="button-bulk-remove-network">
                      <X className="h-3.5 w-3.5 mr-1" /> Remove from Network
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setBulkNetworkAction("transfer")} data-testid="button-bulk-transfer-network">
                      <ArrowRightLeft className="h-3.5 w-3.5 mr-1" /> Transfer Network
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setSelectedSchoolIds(new Set())} className="ml-auto" data-testid="button-clear-selection">
                      Clear
                    </Button>
                  </div>
                )}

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
                    <div className="flex items-center gap-2 mb-2">
                      <Checkbox
                        checked={filteredTenants.length > 0 && filteredTenants.every(t => selectedSchoolIds.has(t.id))}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedSchoolIds(new Set(filteredTenants.map(t => t.id)));
                          } else {
                            setSelectedSchoolIds(new Set());
                          }
                        }}
                        data-testid="checkbox-select-all-schools"
                      />
                      <span className="text-sm text-muted-foreground">Select all</span>
                    </div>
                    {filteredTenants.map((tenant) => (
                      <div
                        key={tenant.id}
                        data-testid={`row-tenant-${tenant.id}`}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-lg gap-4"
                      >
                        <div className="flex items-start gap-3">
                          <Checkbox
                            checked={selectedSchoolIds.has(tenant.id)}
                            onCheckedChange={(checked) => {
                              const next = new Set(selectedSchoolIds);
                              if (checked) next.add(tenant.id); else next.delete(tenant.id);
                              setSelectedSchoolIds(next);
                            }}
                            className="mt-1"
                            data-testid={`checkbox-school-${tenant.id}`}
                          />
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
                            {(() => {
                              const accessInfo = tenantPlanMap.get(tenant.id);
                              if (!accessInfo?.plan) return null;
                              const matchedPlan = subscriptionPlans.find(p => p.slug === accessInfo.plan);
                              const badgeColor = matchedPlan?.badgeColor || 'bg-gray-500';
                              const label = matchedPlan?.badgeLabel || matchedPlan?.name || (accessInfo.plan.charAt(0).toUpperCase() + accessInfo.plan.slice(1));
                              return (
                                <Badge variant="outline" className={`text-[10px] ${badgeColor} text-white border-0`} data-testid={`badge-plan-${tenant.id}`}>
                                  {label}
                                </Badge>
                              );
                            })()}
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
                            <span className="flex items-center gap-1 text-xs" data-testid={`text-last-login-${tenant.id}`}>
                              <Clock className="h-3 w-3" />
                              {tenant.lastLoginAt
                                ? `Last login ${format(new Date(tenant.lastLoginAt), 'MMM d, yyyy h:mm a')}`
                                : 'Never logged in'}
                            </span>
                          </div>
                        </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Button
                            variant="default"
                            size="sm"
                            data-testid={`button-view-profile-${tenant.id}`}
                            onClick={() => openSchoolDetail(tenant.id)}
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            View
                          </Button>
                          <Select
                            value={oosTenantsData.find(t => t.id === tenant.id)?.oosSettings?.plan || 'elite'}
                            onValueChange={(value) => {
                              updateTenantPlanMutation.mutate({ id: tenant.id, plan: value as PlanName });
                            }}
                          >
                            <SelectTrigger 
                              className="w-full sm:w-[130px]" 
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
                          <Button
                            variant="ghost"
                            size="sm"
                            data-testid={`button-edit-${tenant.id}`}
                            onClick={() => openEditSchoolDialog(tenant)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            data-testid={`button-remove-${tenant.id}`}
                            onClick={() => setDeleteTenantConfirm(tenant)}
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="features" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>School Feature Toggles</CardTitle>
                <CardDescription>
                  Enable or disable features for individual schools
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <label className="text-sm font-medium mb-2 block">Select School</label>
                    <div className="relative mb-4">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        data-testid="input-search-schools-features"
                        placeholder="Search schools..."
                        value={featureSearchTerm}
                        onChange={(e) => setFeatureSearchTerm(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                    <div className="border rounded-lg max-h-80 overflow-y-auto">
                      {isLoading ? (
                        <div className="flex items-center justify-center py-8">
                          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                        </div>
                      ) : filteredTenantsForFeatures.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Building2 className="w-8 h-8 mx-auto mb-2 opacity-50" />
                          <p className="text-sm">No schools found</p>
                        </div>
                      ) : (
                        filteredTenantsForFeatures.map((tenant) => (
                          <div
                            key={tenant.id}
                            data-testid={`school-feature-row-${tenant.id}`}
                            className={`p-3 border-b last:border-b-0 cursor-pointer hover:bg-muted/50 transition-colors ${
                              selectedSchoolId === tenant.id ? 'bg-primary/10 border-l-4 border-l-primary' : ''
                            }`}
                            onClick={() => setSelectedSchoolId(tenant.id)}
                          >
                            <p className="font-medium text-sm">
                              {tenant.schoolName || tenant.name || 'Unnamed School'}
                            </p>
                            <p className="text-xs text-muted-foreground">{tenant.email}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div>
                    {!selectedSchoolId ? (
                      <div className="flex flex-col items-center justify-center h-full py-12 text-muted-foreground">
                        <Settings2 className="w-12 h-12 mb-4 opacity-30" />
                        <p>Select a school to manage features</p>
                      </div>
                    ) : (
                      <div>
                        <div className="mb-4 p-3 bg-muted/50 rounded-lg">
                          <h3 className="font-semibold" data-testid="text-selected-school-name">
                            {selectedSchool?.schoolName || selectedSchool?.name || 'Unnamed School'}
                          </h3>
                          <p className="text-sm text-muted-foreground">{selectedSchool?.email}</p>
                        </div>

                        <h4 className="font-medium mb-4">School Features</h4>

                        {isLoadingFeatures ? (
                          <div className="flex items-center justify-center py-8">
                            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {Object.entries(FEATURE_LABELS).map(([featureKey, featureLabel]) => {
                              const isEnabled = getFeatureStatus(featureKey);
                              return (
                                <div
                                  key={featureKey}
                                  className="flex items-center justify-between p-4 border rounded-lg"
                                  data-testid={`feature-toggle-${featureKey}`}
                                >
                                  <div>
                                    <p className="font-medium">{featureLabel}</p>
                                    <p className="text-sm text-muted-foreground">
                                      {isEnabled ? (
                                        <Badge variant="default" className="bg-green-500">Enabled</Badge>
                                      ) : (
                                        <Badge variant="secondary">Disabled</Badge>
                                      )}
                                    </p>
                                  </div>
                                  <Switch
                                    checked={isEnabled}
                                    onCheckedChange={() => handleFeatureToggle(featureKey, featureLabel, isEnabled)}
                                    disabled={updateSchoolFeatureMutation.isPending}
                                    data-testid={`switch-${featureKey}`}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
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
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Settings2 className="h-5 w-5" />
                      Subscription Plans
                    </CardTitle>
                    <CardDescription>
                      Manage subscription plans and their features. You can add new plans, edit existing ones, and toggle features on/off for each plan.
                    </CardDescription>
                  </div>
                  <div className="text-right">
                    <Badge variant="outline" className="mb-2">
                      {featuresCatalog.length} features available
                    </Badge>
                    <div>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => syncFeaturesMutation.mutate()}
                        disabled={syncFeaturesMutation.isPending}
                      >
                        {syncFeaturesMutation.isPending ? (
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        ) : (
                          <RefreshCw className="w-4 h-4 mr-2" />
                        )}
                        Sync Catalogue
                      </Button>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {isLoadingPlans || isLoadingFeaturesCatalog ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : subscriptionPlans.length === 0 ? (
                  <div className="text-center py-12">
                    <Settings2 className="w-12 h-12 mx-auto mb-4 opacity-50 text-muted-foreground" />
                    <p className="text-muted-foreground mb-4">No subscription plans configured yet.</p>
                    <Button onClick={() => seedPlansMutation.mutate()} disabled={seedPlansMutation.isPending}>
                      {seedPlansMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                      Create Default Plans
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex justify-end">
                      <Button size="sm" onClick={() => { setEditingPlan(null); setPlanFormData({ name: "", slug: "", description: "", badgeLabel: "", badgeColor: "bg-gray-500", paymentLink: "", monthlyPrice: "", annualPrice: "", billingPeriod: "monthly", features: [], displayBenefits: "" }); setPlanDialogOpen(true); }}>
                        <Plus className="w-4 h-4 mr-2" />
                        Add Plan
                      </Button>
                    </div>

                    {subscriptionPlans.map((plan) => (
                      <div key={plan.id} className="border rounded-lg overflow-hidden">
                        <div 
                          className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                          onClick={() => setExpandedPlan(expandedPlan === plan.id ? null : plan.id)}
                        >
                          <div className="flex items-center gap-3">
                            <div className="space-y-1">
                              <h3 className="font-semibold flex items-center gap-2">
                                {plan.name}
                                {plan.badgeLabel && (
                                  <Badge variant="secondary" className={plan.badgeColor || ""}>
                                    {plan.badgeLabel}
                                  </Badge>
                                )}
                                {plan.isDefault === 1 && (
                                  <Badge variant="outline" className="text-xs">Default</Badge>
                                )}
                                <Badge variant="outline" className="text-xs font-normal">
                                  {plan.features.length} features
                                </Badge>
                              </h3>
                              <p className="text-sm text-muted-foreground">{plan.description}</p>
                              {plan.monthlyPrice && (
                                <p className="text-xs font-medium text-green-600">£{plan.monthlyPrice}/mo{plan.annualPrice ? ` · £${plan.annualPrice}/yr` : ""}</p>
                              )}
                              {plan.paymentLink && (
                                <p className="text-xs text-blue-500 truncate max-w-xs" title={plan.paymentLink}>Payment: {plan.paymentLink}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="h-8 px-2"
                              onClick={(e) => { e.stopPropagation(); setExpandedPlan(expandedPlan === plan.id ? null : plan.id); }}
                            >
                              {expandedPlan === plan.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                              <span className="ml-1 text-xs">{plan.features.length} features</span>
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8"
                              onClick={(e) => { 
                                e.stopPropagation(); 
                                setEditingPlan(plan); 
                                setPlanFormData({ 
                                  name: plan.name, 
                                  slug: plan.slug, 
                                  description: plan.description || "", 
                                  badgeLabel: plan.badgeLabel || "", 
                                  badgeColor: plan.badgeColor || "bg-gray-500", 
                                  paymentLink: plan.paymentLink || "",
                                  monthlyPrice: plan.monthlyPrice || "",
                                  annualPrice: plan.annualPrice || "",
                                  billingPeriod: plan.billingPeriod || "monthly",
                                  features: plan.features,
                                  displayBenefits: (() => { try { const b = plan.displayBenefits ? JSON.parse(plan.displayBenefits) : []; return Array.isArray(b) ? b.join('\n') : ""; } catch { return plan.displayBenefits || ""; } })()
                                }); 
                                setPlanDialogOpen(true); 
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              onClick={(e) => { e.stopPropagation(); setDeletePlanConfirm(plan); }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                            <Switch
                              data-testid={`switch-plan-${plan.slug}`}
                              checked={plan.isActive === 1}
                              onClick={(e) => e.stopPropagation()}
                              onCheckedChange={(checked) => {
                                updatePlanMutation.mutate({ id: plan.id, data: { isActive: checked ? 1 : 0 } });
                              }}
                            />
                          </div>
                        </div>
                        {expandedPlan === plan.id && (
                          <div className="border-t bg-muted/30 p-4">
                            <h4 className="text-sm font-medium mb-3">Included Features:</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {plan.features.map((feature) => (
                                <div key={feature} className="flex items-center gap-2 text-sm">
                                  <Check className="h-4 w-4 text-green-500" />
                                  <span>{getFeatureLabel(feature)}</span>
                                </div>
                              ))}
                              {plan.features.length === 0 && (
                                <p className="text-sm text-muted-foreground col-span-2">No features assigned to this plan.</p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Dialog open={planDialogOpen} onOpenChange={setPlanDialogOpen}>
              <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editingPlan ? "Edit Plan" : "Create New Plan"}</DialogTitle>
                  <DialogDescription>
                    {editingPlan ? "Update the plan details and features." : "Create a new subscription plan with custom features."}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="plan-name">Plan Name</Label>
                      <Input
                        id="plan-name"
                        value={planFormData.name}
                        onChange={(e) => setPlanFormData(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="e.g., Premium"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="plan-slug">Slug (unique identifier)</Label>
                      <Input
                        id="plan-slug"
                        value={planFormData.slug}
                        onChange={(e) => setPlanFormData(prev => ({ ...prev, slug: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') }))}
                        placeholder="e.g., premium"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="plan-description">Description</Label>
                    <Input
                      id="plan-description"
                      value={planFormData.description}
                      onChange={(e) => setPlanFormData(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Brief description of the plan"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="plan-payment-link">Payment Link</Label>
                    <Input
                      id="plan-payment-link"
                      data-testid="input-plan-payment-link"
                      value={planFormData.paymentLink}
                      onChange={(e) => setPlanFormData(prev => ({ ...prev, paymentLink: e.target.value }))}
                      placeholder="https://pay.stripe.com/... or any payment URL"
                    />
                    <p className="text-xs text-muted-foreground">
                      After signing up, new users will be redirected to this link to complete payment. Leave blank if no payment is required.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="plan-monthly-price">Monthly Price (£)</Label>
                      <Input
                        id="plan-monthly-price"
                        data-testid="input-plan-monthly-price"
                        type="number"
                        step="0.01"
                        value={planFormData.monthlyPrice}
                        onChange={(e) => setPlanFormData(prev => ({ ...prev, monthlyPrice: e.target.value }))}
                        placeholder="29.99"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="plan-annual-price">Annual Price (£)</Label>
                      <Input
                        id="plan-annual-price"
                        data-testid="input-plan-annual-price"
                        type="number"
                        step="0.01"
                        value={planFormData.annualPrice}
                        onChange={(e) => setPlanFormData(prev => ({ ...prev, annualPrice: e.target.value }))}
                        placeholder="299.00"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="plan-billing-period">Billing Options</Label>
                      <Select value={planFormData.billingPeriod} onValueChange={(value) => setPlanFormData(prev => ({ ...prev, billingPeriod: value }))}>
                        <SelectTrigger data-testid="select-plan-billing-period">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="monthly">Monthly Only</SelectItem>
                          <SelectItem value="annual">Annual Only</SelectItem>
                          <SelectItem value="both">Monthly & Annual</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="plan-badge">Badge Label</Label>
                      <Input
                        id="plan-badge"
                        value={planFormData.badgeLabel}
                        onChange={(e) => setPlanFormData(prev => ({ ...prev, badgeLabel: e.target.value }))}
                        placeholder="e.g., Most Popular"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="plan-color">Badge Colour</Label>
                      <Select value={planFormData.badgeColor} onValueChange={(value) => setPlanFormData(prev => ({ ...prev, badgeColor: value }))}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="bg-gray-500">Grey</SelectItem>
                          <SelectItem value="bg-blue-500">Blue</SelectItem>
                          <SelectItem value="bg-green-500">Green</SelectItem>
                          <SelectItem value="bg-purple-500">Purple</SelectItem>
                          <SelectItem value="bg-amber-500">Amber</SelectItem>
                          <SelectItem value="bg-red-500">Red</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Features ({planFormData.features.length} selected)</Label>
                      <div className="flex gap-2">
                        <Button 
                          type="button" 
                          variant="outline" 
                          size="sm"
                          onClick={() => setPlanFormData(prev => ({ ...prev, features: featuresCatalog.map(f => f.featureKey) }))}
                        >
                          Select All
                        </Button>
                        <Button 
                          type="button" 
                          variant="outline" 
                          size="sm"
                          onClick={() => setPlanFormData(prev => ({ ...prev, features: [] }))}
                        >
                          Clear All
                        </Button>
                      </div>
                    </div>
                    <div className="border rounded-lg p-4 max-h-80 overflow-y-auto">
                      {Object.entries(
                        featuresCatalog.reduce((acc, feature) => {
                          const category = feature.category || 'other';
                          if (!acc[category]) acc[category] = [];
                          acc[category].push(feature);
                          return acc;
                        }, {} as Record<string, typeof featuresCatalog>)
                      ).sort(([a], [b]) => a.localeCompare(b)).map(([category, features]) => (
                        <div key={category} className="mb-4 last:mb-0">
                          <h5 className="font-medium text-sm text-muted-foreground mb-2 capitalize border-b pb-1">
                            {category.replace(/_/g, ' ')} ({features.filter(f => planFormData.features.includes(f.featureKey)).length}/{features.length})
                          </h5>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {features.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)).map((feature) => (
                              <div key={feature.id} className="flex items-center space-x-2">
                                <Checkbox
                                  id={`feature-${feature.featureKey}`}
                                  checked={planFormData.features.includes(feature.featureKey)}
                                  onCheckedChange={(checked) => {
                                    if (checked) {
                                      setPlanFormData(prev => ({ ...prev, features: [...prev.features, feature.featureKey] }));
                                    } else {
                                      setPlanFormData(prev => ({ ...prev, features: prev.features.filter(f => f !== feature.featureKey) }));
                                    }
                                  }}
                                />
                                <label htmlFor={`feature-${feature.featureKey}`} className="text-sm cursor-pointer">
                                  {feature.label}
                                </label>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Registration Page Benefits</Label>
                    <p className="text-xs text-muted-foreground">One benefit per line. These are shown on the Create Account page to help new users understand what's included.</p>
                    <Textarea
                      value={planFormData.displayBenefits}
                      onChange={(e) => setPlanFormData(prev => ({ ...prev, displayBenefits: e.target.value }))}
                      placeholder={"Attendance Tracking & Logging\nStudent Management & Profiles\nQR Code Check-in\nClass Scheduling"}
                      rows={8}
                      className="text-sm font-mono"
                      data-testid="textarea-display-benefits"
                    />
                    <p className="text-xs text-muted-foreground">{planFormData.displayBenefits ? planFormData.displayBenefits.split('\n').filter(l => l.trim()).length : 0} benefits listed</p>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setPlanDialogOpen(false)}>Cancel</Button>
                  <Button 
                    onClick={() => {
                      const benefitsArray = planFormData.displayBenefits
                        ? planFormData.displayBenefits.split('\n').map(l => l.trim()).filter(Boolean)
                        : [];
                      const submitData = {
                        ...planFormData,
                        displayBenefits: benefitsArray.length > 0 ? JSON.stringify(benefitsArray) : null,
                      };
                      if (editingPlan) {
                        updatePlanMutation.mutate({ id: editingPlan.id, data: submitData });
                      } else {
                        createPlanMutation.mutate(submitData as any);
                      }
                    }}
                    disabled={!planFormData.name || !planFormData.slug || createPlanMutation.isPending || updatePlanMutation.isPending}
                  >
                    {(createPlanMutation.isPending || updatePlanMutation.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    {editingPlan ? "Save Changes" : "Create Plan"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <AlertDialog open={!!deletePlanConfirm} onOpenChange={() => setDeletePlanConfirm(null)}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Plan</AlertDialogTitle>
                  <AlertDialogDescription>
                    Are you sure you want to delete the "{deletePlanConfirm?.name}" plan? This action cannot be undone. Tenants on this plan may lose access to features.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    onClick={() => deletePlanConfirm && deletePlanMutation.mutate(deletePlanConfirm.id)}
                  >
                    Delete Plan
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </TabsContent>

          <TabsContent value="billing" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5" />
                  Billing & Access Control
                </CardTitle>
                <CardDescription>
                  Manage trial periods, subscriptions, Budo Pulse access, and billing for school owners
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 mb-6 flex-wrap">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      data-testid="input-search-access"
                      placeholder="Search by email or school name..."
                      value={accessSearchTerm}
                      onChange={(e) => setAccessSearchTerm(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <Select value={accessStatusFilter} onValueChange={setAccessStatusFilter}>
                    <SelectTrigger className="w-[130px]" data-testid="select-billing-status-filter">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="expired">Expired</SelectItem>
                      <SelectItem value="suspended">Suspended</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={accessModeFilter} onValueChange={setAccessModeFilter}>
                    <SelectTrigger className="w-[130px]" data-testid="select-billing-mode-filter">
                      <SelectValue placeholder="Mode" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Modes</SelectItem>
                      <SelectItem value="trial">Trial</SelectItem>
                      <SelectItem value="subscription">Subscription</SelectItem>
                      <SelectItem value="unlimited">Unlimited</SelectItem>
                      <SelectItem value="budo_pulse">Budo Pulse</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {isLoadingAccess ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : tenantsWithAccess.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Building2 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No schools found</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {tenantsWithAccess
                      .filter(tenant => {
                        if (accessSearchTerm) {
                          const searchLower = accessSearchTerm.toLowerCase();
                          const matches = (
                            tenant.email.toLowerCase().includes(searchLower) ||
                            tenant.schoolName?.toLowerCase().includes(searchLower) ||
                            tenant.firstName?.toLowerCase().includes(searchLower) ||
                            tenant.lastName?.toLowerCase().includes(searchLower)
                          );
                          if (!matches) return false;
                        }
                        if (accessStatusFilter !== "all") {
                          const status = (tenant.accessStatus || 'active') as string;
                          if (status !== accessStatusFilter) return false;
                        }
                        if (accessModeFilter !== "all") {
                          if (accessModeFilter === "budo_pulse") {
                            if (tenant.billingMode !== "budo_pulse") return false;
                          } else {
                            const mode = (tenant.accessMode || 'trial') as string;
                            if (mode !== accessModeFilter) return false;
                          }
                        }
                        return true;
                      })
                      .map((tenant) => {
                        const accessMode = (tenant.accessMode || 'trial') as AccessMode;
                        const accessStatus = (tenant.accessStatus || 'active') as AccessStatus;
                        const modeInfo = ACCESS_MODE_LABELS[accessMode] || ACCESS_MODE_LABELS.trial;
                        const statusInfo = ACCESS_STATUS_LABELS[accessStatus] || ACCESS_STATUS_LABELS.active;
                        const ModeIcon = modeInfo.icon;
                        
                        const isExpiringSoon = tenant.accessExpiresAt && accessMode !== 'unlimited' && (() => {
                          const expiry = new Date(tenant.accessExpiresAt);
                          const today = new Date();
                          const diffDays = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                          return diffDays > 0 && diffDays <= 7;
                        })();

                        return (
                          <div
                            key={tenant.id}
                            data-testid={`row-access-${tenant.id}`}
                            className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-lg gap-4"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="font-semibold">
                                  {tenant.schoolName || `${tenant.firstName || ''} ${tenant.lastName || ''}`.trim() || tenant.email}
                                </h3>
                                <Badge className={`${statusInfo.color} text-white`}>
                                  {statusInfo.label}
                                </Badge>
                                <Badge variant="outline" className="flex items-center gap-1">
                                  <ModeIcon className="h-3 w-3" />
                                  {modeInfo.label}
                                </Badge>
                                {tenant.billingMode === 'budo_pulse' && (
                                  <Badge className="bg-blue-500 text-white border-0 flex items-center gap-1">
                                    <Zap className="h-3 w-3" />
                                    Budo Pulse
                                  </Badge>
                                )}
                                {isExpiringSoon && (
                                  <Badge variant="outline" className="text-orange-600 border-orange-300">
                                    <AlertTriangle className="h-3 w-3 mr-1" />
                                    Expiring Soon
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground">{tenant.email}</p>
                              <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                                {tenant.accessStartAt && (
                                  <span className="flex items-center gap-1">
                                    <Play className="h-3.5 w-3.5" />
                                    Started: {format(new Date(tenant.accessStartAt), 'dd MMM yyyy')}
                                  </span>
                                )}
                                {tenant.accessExpiresAt && accessMode !== 'unlimited' && (
                                  <span className="flex items-center gap-1">
                                    <CalendarDays className="h-3.5 w-3.5" />
                                    Expires: {format(new Date(tenant.accessExpiresAt), 'dd MMM yyyy')}
                                  </span>
                                )}
                                {accessMode === 'unlimited' && (
                                  <span className="flex items-center gap-1 text-green-600">
                                    <Infinity className="h-3.5 w-3.5" />
                                    Never expires
                                  </span>
                                )}
                                <span className="text-xs">
                                  Plan: {tenant.plan || 'Starter'}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <Button
                                variant="outline"
                                size="sm"
                                data-testid={`button-set-trial-${tenant.id}`}
                                onClick={() => {
                                  setSelectedTenantForTrial(tenant);
                                  setTrialDays(7);
                                  setTrialDialogOpen(true);
                                }}
                              >
                                <Timer className="h-4 w-4 mr-1" />
                                Set Trial
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                data-testid={`button-set-unlimited-${tenant.id}`}
                                onClick={() => setUnlimitedMutation.mutate(tenant.id)}
                                disabled={setUnlimitedMutation.isPending}
                                className="text-green-600 hover:text-green-600"
                              >
                                <Infinity className="h-4 w-4 mr-1" />
                                Unlimited
                              </Button>
                              {tenant.billingMode === 'budo_pulse' ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  data-testid={`button-remove-budo-pulse-${tenant.id}`}
                                  onClick={() => removeBudoPulseMutation.mutate(tenant.id)}
                                  disabled={removeBudoPulseMutation.isPending}
                                  className="text-orange-600 hover:text-orange-600"
                                >
                                  <Zap className="h-4 w-4 mr-1" />
                                  Remove Pulse
                                </Button>
                              ) : (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  data-testid={`button-set-budo-pulse-${tenant.id}`}
                                  onClick={() => {
                                    setBudoPulseDialogTenant(tenant);
                                    setBudoPulseReasonInput("");
                                    setBudoPulseDialogOpen(true);
                                  }}
                                  className="text-blue-600 hover:text-blue-600"
                                >
                                  <Zap className="h-4 w-4 mr-1" />
                                  Budo Pulse
                                </Button>
                              )}
                              {accessStatus === 'active' ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  data-testid={`button-revoke-${tenant.id}`}
                                  onClick={() => revokeAccessMutation.mutate(tenant.id)}
                                  disabled={revokeAccessMutation.isPending}
                                  className="text-destructive hover:text-destructive"
                                >
                                  <Ban className="h-4 w-4 mr-1" />
                                  Revoke
                                </Button>
                              ) : (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  data-testid={`button-reinstate-${tenant.id}`}
                                  onClick={() => reinstateAccessMutation.mutate(tenant.id)}
                                  disabled={reinstateAccessMutation.isPending}
                                  className="text-green-600 hover:text-green-600"
                                >
                                  <Play className="h-4 w-4 mr-1" />
                                  Reinstate
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Dialog open={trialDialogOpen} onOpenChange={setTrialDialogOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Set Trial Period</DialogTitle>
                  <DialogDescription>
                    Set a trial period for {selectedTenantForTrial?.schoolName || selectedTenantForTrial?.email}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Trial Duration</Label>
                    <Select
                      value={trialDays.toString()}
                      onValueChange={(value) => setTrialDays(parseInt(value))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="7">1 Week (7 days)</SelectItem>
                        <SelectItem value="14">2 Weeks (14 days)</SelectItem>
                        <SelectItem value="30">1 Month (30 days)</SelectItem>
                        <SelectItem value="60">2 Months (60 days)</SelectItem>
                        <SelectItem value="90">3 Months (90 days)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    The trial will start today and expire on{' '}
                    <strong>{format(new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000), 'dd MMM yyyy')}</strong>
                  </p>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setTrialDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    onClick={() => {
                      if (selectedTenantForTrial) {
                        setTrialMutation.mutate({ id: selectedTenantForTrial.id, durationDays: trialDays });
                      }
                    }}
                    disabled={setTrialMutation.isPending}
                  >
                    {setTrialMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Set Trial
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </TabsContent>

          <TabsContent value="admin" className="mt-6">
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
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => { setResetPasswordUser(user); setNewPasswordValue(""); }}
                            data-testid={`button-reset-password-${user.id}`}
                          >
                            <KeyRound className="h-3 w-3 mr-1" />
                            Reset Password
                          </Button>
                          {user.role !== 'owner' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => { setTransferUser(user); setTransferToOwnerId(""); }}
                              data-testid={`button-transfer-school-${user.id}`}
                            >
                              Move to School
                            </Button>
                          )}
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

          <TabsContent value="engagement" className="mt-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <Card>
                <CardContent className="pt-4 pb-4 text-center">
                  <div className="text-2xl font-bold text-green-600" data-testid="text-activated-count">{engagementSummary.activated}</div>
                  <div className="text-xs text-muted-foreground">Activated</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4 pb-4 text-center">
                  <div className="text-2xl font-bold text-amber-600" data-testid="text-passive-count">{engagementSummary.passive}</div>
                  <div className="text-xs text-muted-foreground">Passive</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4 pb-4 text-center">
                  <div className="text-2xl font-bold text-red-600" data-testid="text-atrisk-count">{engagementSummary.atRisk}</div>
                  <div className="text-xs text-muted-foreground">At Risk</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4 pb-4 text-center">
                  <div className="text-2xl font-bold text-gray-500" data-testid="text-neverlogged-count">{engagementSummary.neverLoggedIn}</div>
                  <div className="text-xs text-muted-foreground">Never Logged In</div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5" />
                  Engagement Quality &amp; Churn Risk
                </CardTitle>
                <CardDescription>
                  Track school engagement scores, onboarding progress, and identify at-risk accounts.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center gap-3 mb-6">
                  <div className="relative flex-1 min-w-[200px] max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      data-testid="input-engagement-search"
                      placeholder="Search schools..."
                      value={engagementSearch}
                      onChange={(e) => setEngagementSearch(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <Select value={engagementTagFilter} onValueChange={setEngagementTagFilter}>
                    <SelectTrigger className="w-[150px]" data-testid="select-engagement-status">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="ACTIVATED">Activated</SelectItem>
                      <SelectItem value="PASSIVE">Passive</SelectItem>
                      <SelectItem value="AT_RISK">At Risk</SelectItem>
                      <SelectItem value="NEVER_LOGGED_IN">Never Logged In</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={engagementPlanFilter} onValueChange={setEngagementPlanFilter}>
                    <SelectTrigger className="w-[130px]" data-testid="select-engagement-plan">
                      <SelectValue placeholder="Plan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Plans</SelectItem>
                      <SelectItem value="starter">Starter</SelectItem>
                      <SelectItem value="pro">Pro</SelectItem>
                      <SelectItem value="elite">Elite</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={engagementOnboardingFilter} onValueChange={setEngagementOnboardingFilter}>
                    <SelectTrigger className="w-[150px]" data-testid="select-engagement-onboarding">
                      <SelectValue placeholder="Onboarding" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Onboarding</SelectItem>
                      <SelectItem value="0-25">0–25%</SelectItem>
                      <SelectItem value="26-50">26–50%</SelectItem>
                      <SelectItem value="51-75">51–75%</SelectItem>
                      <SelectItem value="76-100">76–100%</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={engagementLoginFilter} onValueChange={setEngagementLoginFilter}>
                    <SelectTrigger className="w-[160px]" data-testid="select-engagement-login">
                      <SelectValue placeholder="Last Login" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Logins</SelectItem>
                      <SelectItem value="0-3">0–3 days</SelectItem>
                      <SelectItem value="4-7">4–7 days</SelectItem>
                      <SelectItem value="8-14">8–14 days</SelectItem>
                      <SelectItem value="15+">15+ days</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={engagementSort} onValueChange={setEngagementSort}>
                    <SelectTrigger className="w-[160px]" data-testid="select-engagement-sort">
                      <ArrowUpDown className="h-4 w-4 mr-1" />
                      <SelectValue placeholder="Sort" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="score-desc">Score (High→Low)</SelectItem>
                      <SelectItem value="score-asc">Score (Low→High)</SelectItem>
                      <SelectItem value="login">Last Login</SelectItem>
                      <SelectItem value="onboarding">Onboarding %</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {isLoadingEngagement ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredEngagement.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Activity className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No schools match the current filters</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredEngagement.map((school) => {
                      const statusCfg = ENGAGEMENT_STATUS_CONFIG[school.status] || ENGAGEMENT_STATUS_CONFIG.PASSIVE;
                      const scoreColor = school.score >= 70 ? 'text-green-600' : school.score >= 40 ? 'text-amber-600' : 'text-red-600';
                      const scoreBg = school.score >= 70 ? 'bg-green-50 border-green-200' : school.score >= 40 ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-200';
                      return (
                        <div
                          key={school.schoolId}
                          data-testid={`engagement-school-${school.schoolId}`}
                          className="flex flex-col md:flex-row md:items-center gap-3 p-4 border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
                          onClick={() => {
                            setSelectedEngagementSchool(school.schoolId);
                            setEngagementDetailOpen(true);
                          }}
                        >
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <div className={`flex items-center justify-center w-12 h-12 rounded-lg border ${scoreBg}`}>
                              <span className={`text-lg font-bold ${scoreColor}`}>{school.score}</span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-medium truncate">{school.schoolName}</span>
                                <Badge variant="outline" className={`text-xs ${statusCfg.bg} ${statusCfg.color} border-0`}>
                                  {statusCfg.label}
                                </Badge>
                                {school.plan && (
                                  <Badge variant="secondary" className="text-xs capitalize">{school.plan}</Badge>
                                )}
                              </div>
                              <div className="text-sm text-muted-foreground truncate">{school.email}</div>
                              {school.activitySummary && (
                                <div className="text-xs text-muted-foreground mt-0.5">
                                  {school.activitySummary.logins} logins · {school.activitySummary.attendanceLogs} attendance · {school.activitySummary.studentEdits} edits · {school.activitySummary.reports} reports
                                </div>
                              )}
                              {school.topMissingStep && (
                                <div className="text-xs text-orange-600 mt-0.5">Missing: {school.topMissingStep}</div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-4 md:gap-6">
                            <div className="min-w-[120px]">
                              <div className="text-xs text-muted-foreground mb-1">Onboarding</div>
                              <div className="flex items-center gap-2">
                                <Progress value={school.onboardingPct} className="h-2 flex-1" />
                                <span className="text-xs font-medium w-8 text-right">{school.onboardingPct}%</span>
                              </div>
                            </div>

                            <div className="text-right min-w-[100px]">
                              <div className="text-xs text-muted-foreground">Last Login</div>
                              <div className="text-sm font-medium">
                                {school.daysSinceLogin === null ? 'Never' : school.daysSinceLogin === 0 ? 'Today' : `${school.daysSinceLogin}d ago`}
                              </div>
                            </div>

                            <div className="text-right min-w-[100px] hidden lg:block">
                              <div className="text-xs text-muted-foreground">Last Key Action</div>
                              <div className="text-sm font-medium">
                                {school.daysSinceKeyAction === null ? 'Never' : school.daysSinceKeyAction === 0 ? 'Today' : `${school.daysSinceKeyAction}d ago`}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="franchise" className="mt-6">
            <FranchiseTab tenants={tenants} />
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={engagementDetailOpen} onOpenChange={(open) => {
        setEngagementDetailOpen(open);
        if (!open) setSelectedEngagementSchool(null);
      }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {isEngagementDetailError ? (
            <div className="text-center py-12 text-muted-foreground">
              <Activity className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Failed to load engagement data for this school.</p>
            </div>
          ) : isLoadingEngagementDetail || !engagementDetail ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3">
                  <span>{engagementDetail.schoolName}</span>
                  <Badge variant="outline" className={`text-xs ${(ENGAGEMENT_STATUS_CONFIG[engagementDetail.status] || ENGAGEMENT_STATUS_CONFIG.PASSIVE).bg} ${(ENGAGEMENT_STATUS_CONFIG[engagementDetail.status] || ENGAGEMENT_STATUS_CONFIG.PASSIVE).color} border-0`}>
                    {(ENGAGEMENT_STATUS_CONFIG[engagementDetail.status] || ENGAGEMENT_STATUS_CONFIG.PASSIVE).label}
                  </Badge>
                </DialogTitle>
                <DialogDescription>
                  Engagement score: <span className="font-bold">{engagementDetail.score}/100</span>
                  {engagementDetail.daysSinceLogin !== null && (
                    <> · Last login: {engagementDetail.daysSinceLogin === 0 ? 'Today' : `${engagementDetail.daysSinceLogin} days ago`}</>
                  )}
                  {engagementDetail.daysSinceKeyAction !== null && (
                    <> · Last key action: {engagementDetail.daysSinceKeyAction === 0 ? 'Today' : `${engagementDetail.daysSinceKeyAction} days ago`}</>
                  )}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-6 mt-4">
                <div>
                  <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                    <BarChart3 className="h-4 w-4" />
                    Score Factors
                  </h4>
                  <div className="grid grid-cols-5 gap-2">
                    {Object.entries(engagementDetail.factors).map(([key, value]) => (
                      <div key={key} className="text-center p-2 bg-muted/50 rounded">
                        <div className="text-lg font-bold">{Math.round(value as number)}</div>
                        <div className="text-xs text-muted-foreground capitalize">{key}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {engagementDetail.history && engagementDetail.history.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <TrendingUp className="h-4 w-4" />
                      Activity Trend (Last 30 Days — Events &amp; Key Actions)
                    </h4>
                    <div className="h-48">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={engagementDetail.history}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => { const d = new Date(v); return `${d.getDate()}/${d.getMonth()+1}`; }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip labelFormatter={(v) => format(new Date(v), 'dd MMM yyyy')} />
                          <Line type="monotone" dataKey="events" stroke="#2563eb" strokeWidth={2} name="Events" dot={false} />
                          <Line type="monotone" dataKey="keyActions" stroke="#16a34a" strokeWidth={2} name="Key Actions" dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                <div>
                  <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                    <Zap className="h-4 w-4" />
                    Activity Summary (Last 14 Days)
                  </h4>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                    <div className="p-2 bg-muted/50 rounded text-center">
                      <div className="text-lg font-bold">{engagementDetail.activitySummary?.logins ?? 0}</div>
                      <div className="text-xs text-muted-foreground">Logins</div>
                    </div>
                    <div className="p-2 bg-muted/50 rounded text-center">
                      <div className="text-lg font-bold">{engagementDetail.activitySummary?.attendanceLogs ?? 0}</div>
                      <div className="text-xs text-muted-foreground">Attendance</div>
                    </div>
                    <div className="p-2 bg-muted/50 rounded text-center">
                      <div className="text-lg font-bold">{engagementDetail.activitySummary?.studentEdits ?? 0}</div>
                      <div className="text-xs text-muted-foreground">Student Edits</div>
                    </div>
                    <div className="p-2 bg-muted/50 rounded text-center">
                      <div className="text-lg font-bold">{engagementDetail.activitySummary?.reports ?? 0}</div>
                      <div className="text-xs text-muted-foreground">Reports</div>
                    </div>
                    <div className="p-2 bg-muted/50 rounded text-center">
                      <div className="text-lg font-bold">{engagementDetail.activitySummary?.promotions ?? 0}</div>
                      <div className="text-xs text-muted-foreground">Promotions</div>
                    </div>
                  </div>
                </div>

                {engagementDetail.eventBreakdown && Object.keys(engagementDetail.eventBreakdown).length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <BarChart3 className="h-4 w-4" />
                      Event Breakdown (Last 14 Days)
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(engagementDetail.eventBreakdown).sort((a, b) => (b[1] as number) - (a[1] as number)).map(([type, count]) => (
                        <div key={type} className="flex items-center justify-between p-2 bg-muted/50 rounded text-sm">
                          <span className="text-muted-foreground truncate mr-2">{type.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase())}</span>
                          <span className="font-medium">{count as number}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                    <Target className="h-4 w-4" />
                    Onboarding Checklist ({engagementDetail.onboarding?.percentage ?? 0}%)
                  </h4>
                  <Progress value={engagementDetail.onboarding?.percentage ?? 0} className="h-2 mb-3" />
                  <div className="space-y-2">
                    {engagementDetail.onboarding?.completedSteps?.map((step: string) => (
                      <div key={step} className="flex items-center gap-2 text-sm">
                        <div className="w-5 h-5 rounded-full bg-green-100 text-green-600 flex items-center justify-center text-xs">✓</div>
                        <span>{step.replace(/_/g, ' ').replace(/^has /, '').replace(/\b\w/g, c => c.toUpperCase())}</span>
                      </div>
                    ))}
                    {engagementDetail.onboarding?.missingSteps?.map((step: { key: string; label: string }) => (
                      <div key={step.key} className="flex items-center gap-2 text-sm text-muted-foreground">
                        <div className="w-5 h-5 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-xs">✗</div>
                        <span>{step.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {engagementDetail.suggestedActions && engagementDetail.suggestedActions.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <TrendingDown className="h-4 w-4" />
                      Suggested Actions
                    </h4>
                    <div className="space-y-2">
                      {engagementDetail.suggestedActions.map((action: string, idx: number) => (
                        <div key={idx} className="flex items-start gap-2 text-sm p-2 bg-blue-50 text-blue-800 rounded">
                          <span className="font-medium">→</span>
                          <span>{action}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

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

      <AlertDialog open={!!resetPasswordUser} onOpenChange={(open) => { if (!open) { setResetPasswordUser(null); setNewPasswordValue(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset Password</AlertDialogTitle>
            <AlertDialogDescription>
              Set a new password for {resetPasswordUser?.email}. They will need to use this new password to log in.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Label htmlFor="new-password">New Password</Label>
            <Input
              id="new-password"
              type="text"
              placeholder="Enter new password (min 6 characters)"
              value={newPasswordValue}
              onChange={(e) => setNewPasswordValue(e.target.value)}
              data-testid="input-new-password"
              className="mt-2"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={newPasswordValue.length < 6}
              onClick={async () => {
                if (resetPasswordUser && newPasswordValue.length >= 6) {
                  try {
                    await apiRequest("POST", `/api/admin/users/${resetPasswordUser.id}/reset-password`, { newPassword: newPasswordValue });
                    toast({ title: "Password Reset", description: `Password has been reset for ${resetPasswordUser.email}. Please share the new password with them securely.` });
                  } catch (error: any) {
                    toast({ title: "Error", description: error?.message || "Failed to reset password", variant: "destructive" });
                  }
                  setResetPasswordUser(null);
                  setNewPasswordValue("");
                }
              }}
              data-testid="button-confirm-reset-password"
            >
              Reset Password
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!transferUser} onOpenChange={(open) => { if (!open && !isTransferring) { setTransferUser(null); setTransferToOwnerId(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Move User to Another School</AlertDialogTitle>
            <AlertDialogDescription>
              Move <strong>{transferUser?.firstName} {transferUser?.lastName}</strong> ({transferUser?.email}) to a different school. They will lose access to their current school and gain access to the destination school as a {transferUser?.role}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Label htmlFor="transfer-school-select">Destination School</Label>
            <Select value={transferToOwnerId} onValueChange={setTransferToOwnerId}>
              <SelectTrigger id="transfer-school-select" className="mt-2" data-testid="select-transfer-school">
                <SelectValue placeholder="Choose a school..." />
              </SelectTrigger>
              <SelectContent>
                {tenants
                  .slice()
                  .sort((a, b) => (a.schoolName || a.email || '').localeCompare(b.schoolName || b.email || ''))
                  .map((t) => (
                    <SelectItem key={t.id} value={t.id} data-testid={`option-school-${t.id}`}>
                      {t.schoolName || t.email} ({t.email})
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isTransferring}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!transferToOwnerId || isTransferring}
              onClick={async (e) => {
                e.preventDefault();
                if (transferUser && transferToOwnerId) {
                  setIsTransferring(true);
                  try {
                    const res = await apiRequest("PATCH", `/api/admin/users/${transferUser.id}/transfer-school`, { newOwnerId: transferToOwnerId });
                    const data = await res.json();
                    toast({ title: "User Moved", description: data.message || "User has been transferred." });
                    queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
                    setTransferUser(null);
                    setTransferToOwnerId("");
                  } catch (error: any) {
                    toast({ title: "Error", description: error?.message || "Failed to move user", variant: "destructive" });
                  } finally {
                    setIsTransferring(false);
                  }
                }
              }}
              data-testid="button-confirm-transfer"
            >
              {isTransferring && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Move User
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

      <AlertDialog open={!!deleteTenantConfirm} onOpenChange={(open) => !open && setDeleteTenantConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove School Permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{deleteTenantConfirm?.schoolName || deleteTenantConfirm?.email}</strong> and all their data including students, classes, attendance records, staff, and settings. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTenantConfirm) {
                  deleteTenantMutation.mutate(deleteTenantConfirm.id);
                }
              }}
              className="bg-destructive hover:bg-destructive/90"
              data-testid="button-confirm-remove-tenant"
            >
              {deleteTenantMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Remove Permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!featureToggleConfirm} onOpenChange={(open) => !open && setFeatureToggleConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Disable {featureToggleConfirm?.featureLabel}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Turning this off will hide the feature and restrict access. No data will be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (featureToggleConfirm) {
                  updateSchoolFeatureMutation.mutate({
                    feature_key: featureToggleConfirm.featureKey,
                    enabled: false,
                  });
                }
              }}
              className="bg-destructive hover:bg-destructive/90"
            >
              {updateSchoolFeatureMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Disable Feature
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={editSchoolDialogOpen} onOpenChange={(open) => { if (!open) { setEditSchoolDialogOpen(false); setEditingSchool(null); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit School Details</DialogTitle>
            <DialogDescription>
              Update the school profile information for {editingSchool?.email}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="schoolName">School Name</Label>
              <Input
                id="schoolName"
                data-testid="input-school-name"
                value={schoolProfileForm.schoolName}
                onChange={(e) => setSchoolProfileForm(prev => ({ ...prev, schoolName: e.target.value }))}
                placeholder="Enter school name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contactEmail">Contact Email</Label>
              <Input
                id="contactEmail"
                data-testid="input-contact-email"
                type="email"
                value={schoolProfileForm.contactEmail}
                onChange={(e) => setSchoolProfileForm(prev => ({ ...prev, contactEmail: e.target.value }))}
                placeholder="contact@school.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone Number</Label>
              <Input
                id="phoneNumber"
                data-testid="input-phone-number"
                value={schoolProfileForm.phoneNumber}
                onChange={(e) => setSchoolProfileForm(prev => ({ ...prev, phoneNumber: e.target.value }))}
                placeholder="+44 7XXX XXXXXX"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                data-testid="input-address"
                value={schoolProfileForm.address}
                onChange={(e) => setSchoolProfileForm(prev => ({ ...prev, address: e.target.value }))}
                placeholder="School address"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="currency">Currency</Label>
              <Select
                value={schoolProfileForm.currency}
                onValueChange={(value) => setSchoolProfileForm(prev => ({ ...prev, currency: value }))}
              >
                <SelectTrigger data-testid="select-currency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="GBP">GBP (£)</SelectItem>
                  <SelectItem value="USD">USD ($)</SelectItem>
                  <SelectItem value="EUR">EUR (€)</SelectItem>
                  <SelectItem value="AUD">AUD ($)</SelectItem>
                  <SelectItem value="CAD">CAD ($)</SelectItem>
                  <SelectItem value="NZD">NZD ($)</SelectItem>
                  <SelectItem value="JPY">JPY (¥)</SelectItem>
                  <SelectItem value="NOK">NOK (kr)</SelectItem>
                  <SelectItem value="DKK">DKK (kr)</SelectItem>
                  <SelectItem value="SEK">SEK (kr)</SelectItem>
                  <SelectItem value="CZK">CZK (Kč)</SelectItem>
                  <SelectItem value="PLN">PLN (zł)</SelectItem>
                  <SelectItem value="HUF">HUF (Ft)</SelectItem>
                  <SelectItem value="RON">RON (lei)</SelectItem>
                  <SelectItem value="CHF">CHF (Fr)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setEditSchoolDialogOpen(false); setEditingSchool(null); }}>
              Cancel
            </Button>
            <Button
              data-testid="button-save-school"
              onClick={() => {
                if (editingSchool) {
                  updateSchoolProfileMutation.mutate({
                    id: editingSchool.id,
                    profile: schoolProfileForm,
                  });
                }
              }}
              disabled={updateSchoolProfileMutation.isPending}
            >
              {updateSchoolProfileMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!bulkNetworkAction} onOpenChange={(open) => { if (!open) { setBulkNetworkAction(null); setBulkNetworkGroupId(""); setBulkNetworkTransferToId(""); setBulkNetworkBillingMode("keep"); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Network className="h-5 w-5 text-purple-500" />
              {bulkNetworkAction === "assign" && "Assign Schools to Network"}
              {bulkNetworkAction === "remove" && "Remove Schools from Network"}
              {bulkNetworkAction === "transfer" && "Transfer Schools Between Networks"}
            </DialogTitle>
            <DialogDescription>
              {bulkNetworkAction === "assign" && `Assign ${selectedSchoolIds.size} selected school(s) to a franchise network.`}
              {bulkNetworkAction === "remove" && `Remove ${selectedSchoolIds.size} selected school(s) from a franchise network.`}
              {bulkNetworkAction === "transfer" && `Transfer ${selectedSchoolIds.size} selected school(s) from one network to another.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {(bulkNetworkAction === "assign" || bulkNetworkAction === "remove") && (
              <div className="space-y-2">
                <Label>{bulkNetworkAction === "assign" ? "Target Network" : "Network to Remove From"}</Label>
                <Select value={bulkNetworkGroupId} onValueChange={setBulkNetworkGroupId}>
                  <SelectTrigger data-testid="select-bulk-network-group">
                    <SelectValue placeholder="Select a network..." />
                  </SelectTrigger>
                  <SelectContent>
                    {franchiseGroupsList.map((g: any) => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {bulkNetworkAction === "transfer" && (
              <>
                <div className="space-y-2">
                  <Label>Source Network</Label>
                  <Select value={bulkNetworkGroupId} onValueChange={setBulkNetworkGroupId}>
                    <SelectTrigger data-testid="select-bulk-transfer-from">
                      <SelectValue placeholder="Transfer from..." />
                    </SelectTrigger>
                    <SelectContent>
                      {franchiseGroupsList.map((g: any) => (
                        <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Target Network</Label>
                  <Select value={bulkNetworkTransferToId} onValueChange={setBulkNetworkTransferToId}>
                    <SelectTrigger data-testid="select-bulk-transfer-to">
                      <SelectValue placeholder="Transfer to..." />
                    </SelectTrigger>
                    <SelectContent>
                      {franchiseGroupsList.filter((g: any) => g.id !== bulkNetworkGroupId).map((g: any) => (
                        <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            {bulkNetworkAction === "assign" && (
              <div className="space-y-2">
                <Label>Billing Mode</Label>
                <Select value={bulkNetworkBillingMode} onValueChange={setBulkNetworkBillingMode}>
                  <SelectTrigger data-testid="select-bulk-billing-mode">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="keep">Keep Current Billing</SelectItem>
                    <SelectItem value="franchise_managed">Set to Franchise Managed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkNetworkAction(null)} data-testid="button-cancel-bulk-network">Cancel</Button>
            <Button
              data-testid="button-confirm-bulk-network"
              disabled={
                (bulkNetworkAction === "assign" && !bulkNetworkGroupId) ||
                (bulkNetworkAction === "remove" && !bulkNetworkGroupId) ||
                (bulkNetworkAction === "transfer" && (!bulkNetworkGroupId || !bulkNetworkTransferToId)) ||
                bulkNetworkAssignMutation.isPending || bulkNetworkRemoveMutation.isPending || bulkNetworkTransferMutation.isPending
              }
              onClick={() => {
                const ids = Array.from(selectedSchoolIds);
                if (bulkNetworkAction === "assign") {
                  bulkNetworkAssignMutation.mutate({
                    schoolUserIds: ids,
                    franchiseGroupId: bulkNetworkGroupId,
                    billingMode: bulkNetworkBillingMode === "franchise_managed" ? "franchise_managed" : undefined,
                  });
                } else if (bulkNetworkAction === "remove") {
                  bulkNetworkRemoveMutation.mutate({ schoolUserIds: ids, franchiseGroupId: bulkNetworkGroupId });
                } else if (bulkNetworkAction === "transfer") {
                  bulkNetworkTransferMutation.mutate({ schoolUserIds: ids, fromGroupId: bulkNetworkGroupId, toGroupId: bulkNetworkTransferToId });
                }
              }}
            >
              {(bulkNetworkAssignMutation.isPending || bulkNetworkRemoveMutation.isPending || bulkNetworkTransferMutation.isPending) && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              {bulkNetworkAction === "assign" && "Assign Schools"}
              {bulkNetworkAction === "remove" && "Remove Schools"}
              {bulkNetworkAction === "transfer" && "Transfer Schools"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={budoPulseDialogOpen} onOpenChange={(open) => {
        setBudoPulseDialogOpen(open);
        if (!open) { setBudoPulseDialogTenant(null); setBudoPulseReasonInput(""); }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-blue-500" />
              Set Budo Pulse Access
            </DialogTitle>
            <DialogDescription>
              Grant Budo Pulse access to {budoPulseDialogTenant?.schoolName || budoPulseDialogTenant?.email}. This provides full access to their assigned plan features with £0 billing.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Reason for Budo Pulse Access</Label>
              <Input
                data-testid="input-budo-pulse-reason"
                placeholder="e.g. Beta tester, Partner school, Demo account..."
                value={budoPulseReasonInput}
                onChange={(e) => setBudoPulseReasonInput(e.target.value)}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              The school will retain full access to all features in their current plan with no billing. Their plan will not change. You can remove Budo Pulse access later if needed.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBudoPulseDialogOpen(false)}>Cancel</Button>
            <Button
              data-testid="button-confirm-budo-pulse"
              onClick={() => {
                if (budoPulseDialogTenant) {
                  setBudoPulseMutation.mutate({ id: budoPulseDialogTenant.id, reason: budoPulseReasonInput || "Budo Pulse access" });
                }
              }}
              disabled={setBudoPulseMutation.isPending}
            >
              {setBudoPulseMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Set Budo Pulse Access
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={schoolDetailOpen} onOpenChange={(open) => {
        setSchoolDetailOpen(open);
        if (!open) { setSchoolDetailId(null); setSchoolDetailTab("profile"); }
      }}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              School Profile
              {schoolDetailProfile?.owner?.schoolName && (
                <span className="text-muted-foreground font-normal">— {schoolDetailProfile.owner.schoolName}</span>
              )}
            </DialogTitle>
          </DialogHeader>
          
          {isLoadingSchoolDetail ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : schoolDetailProfile ? (
            <Tabs value={schoolDetailTab} onValueChange={setSchoolDetailTab}>
              <TabsList className="flex flex-wrap gap-1">
                <TabsTrigger value="profile">Profile</TabsTrigger>
                <TabsTrigger value="entitlements">Entitlements</TabsTrigger>
                <TabsTrigger value="features">Features</TabsTrigger>
                <TabsTrigger value="oos">OOS</TabsTrigger>
                <TabsTrigger value="engagement">Engagement</TabsTrigger>
              </TabsList>

              <TabsContent value="profile" className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-muted-foreground text-xs">School Name</Label>
                    <p className="font-medium">{schoolDetailProfile.owner?.schoolName || 'Not set'}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-muted-foreground text-xs">Owner</Label>
                    <p className="font-medium">{schoolDetailProfile.owner?.firstName} {schoolDetailProfile.owner?.lastName}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-muted-foreground text-xs">Email</Label>
                    <p className="font-medium">{schoolDetailProfile.owner?.email}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-muted-foreground text-xs">Plan</Label>
                    <p className="font-medium capitalize">{schoolDetailProfile.settings?.plan || 'Starter'}</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-muted-foreground text-xs">Status</Label>
                    <Badge variant={schoolDetailProfile.owner?.status === 'active' ? 'default' : 'destructive'}>
                      {schoolDetailProfile.owner?.status || 'Unknown'}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-muted-foreground text-xs">Budo Pulse</Label>
                    <p className="font-medium">{(schoolDetailProfile.settings?.billingMode === 'budo_pulse' || schoolDetailProfile.settings?.isFree) ? (
                      <span className="flex items-center gap-1">
                        <Zap className="h-3.5 w-3.5 text-blue-500" />
                        Yes — {schoolDetailProfile.settings.freeReason || 'Budo Pulse access'}
                      </span>
                    ) : 'No'}</p>
                  </div>
                </div>
                {schoolDetailProfile.usage && (
                  <div className="mt-4 p-4 border rounded-lg">
                    <h4 className="font-medium text-sm mb-3">Usage</h4>
                    <div className="grid grid-cols-3 gap-4 text-center">
                      <div>
                        <div className="text-xl font-bold">{schoolDetailProfile.usage.students ?? 0}</div>
                        <div className="text-xs text-muted-foreground">Students</div>
                      </div>
                      <div>
                        <div className="text-xl font-bold">{schoolDetailProfile.usage.staff ?? 0}</div>
                        <div className="text-xs text-muted-foreground">Staff</div>
                      </div>
                      <div>
                        <div className="text-xl font-bold">{schoolDetailProfile.usage.locations ?? 0}</div>
                        <div className="text-xs text-muted-foreground">Locations</div>
                      </div>
                    </div>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="entitlements" className="mt-4 space-y-4">
                <div className="p-4 border rounded-lg">
                  <h4 className="font-medium text-sm mb-3">Plan Features (inherited from {schoolDetailProfile.settings?.plan || 'Starter'} plan)</h4>
                  {schoolDetailProfile.planFeatures && Object.keys(schoolDetailProfile.planFeatures).length > 0 ? (
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(schoolDetailProfile.planFeatures).map(([key, val]: [string, any]) => (
                        <div key={key} className="flex items-center justify-between p-2 border rounded text-sm">
                          <span className="capitalize">{key.replace(/_/g, ' ')}</span>
                          <Badge variant={val ? 'default' : 'secondary'} className="text-xs">
                            {val ? 'Enabled' : 'Disabled'}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No specific plan features configured. School uses plan defaults.</p>
                  )}
                </div>
                {schoolDetailProfile.overrides && schoolDetailProfile.overrides.length > 0 && (
                  <div className="p-4 border rounded-lg border-amber-200 bg-amber-50/50">
                    <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                      School-Level Overrides
                    </h4>
                    <div className="space-y-2">
                      {schoolDetailProfile.overrides.map((ov: any) => (
                        <div key={ov.id} className="flex items-center justify-between p-2 border rounded text-sm">
                          <div>
                            <span className="capitalize">{ov.featureKey.replace(/_/g, ' ')}</span>
                            {ov.reason && <span className="text-xs text-muted-foreground ml-2">({ov.reason})</span>}
                          </div>
                          <Badge variant={ov.overrideMode === 'enable' ? 'default' : 'destructive'} className="text-xs">
                            {ov.overrideMode === 'enable' ? 'Force Enabled' : 'Force Disabled'}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="features" className="mt-4">
                {(() => {
                  const tenantPlan = schoolDetailProfile?.settings?.plan || 'starter';
                  const planSettings = subscriptionPlans.find((p: any) => p.slug === tenantPlan);
                  const allFeatureKeys = [
                    'class_log', 'testing_candidates', 'timesheet', 'finance_module',
                    'elite_bi', 'budo_pulse', 'payment_health', 'ghl_integration',
                    'prospects', 'calendar_sync', 'class_booking', 'school_forms',
                    'staff_assessments', 'grading_system'
                  ];
                  return (
                    <div className="space-y-4">
                      <p className="text-sm text-muted-foreground">Features inherited from plan: <strong className="capitalize">{tenantPlan}</strong>. Add overrides to change individual features for this school.</p>
                      <div className="space-y-2">
                        {allFeatureKeys.map((featureKey) => {
                          const planEnabled = schoolDetailProfile?.planFeatures?.[featureKey] === true || (planSettings ? (planSettings as any)[featureKey] === 1 || (planSettings as any)[featureKey] === true : false);
                          const override = schoolDetailProfile?.overrides?.find((ov: any) => ov.featureKey === featureKey);
                          const effectiveEnabled = override
                            ? override.overrideMode === 'enable'
                            : planEnabled;
                          return (
                            <div key={featureKey} className="flex items-center justify-between p-3 border rounded-lg">
                              <div className="flex items-center gap-2">
                                <span className="text-sm capitalize">{featureKey.replace(/_/g, ' ')}</span>
                                {override && (
                                  <Badge variant="outline" className="text-xs text-amber-600 border-amber-300">Override</Badge>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge variant={planEnabled ? 'default' : 'secondary'} className="text-xs">
                                  Plan: {planEnabled ? 'On' : 'Off'}
                                </Badge>
                                <Select
                                  value={override ? override.overrideMode : 'inherit'}
                                  onValueChange={(value) => {
                                    if (value === 'inherit' && override) {
                                      setFeatureOverrideMutation.mutate({
                                        schoolId: schoolDetailId!,
                                        featureKey,
                                        overrideMode: 'inherit',
                                      });
                                    } else if (value !== 'inherit') {
                                      setFeatureOverrideMutation.mutate({
                                        schoolId: schoolDetailId!,
                                        featureKey,
                                        overrideMode: value,
                                      });
                                    }
                                  }}
                                >
                                  <SelectTrigger className="w-[120px]" data-testid={`select-override-${featureKey}`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="inherit">Inherit Plan</SelectItem>
                                    <SelectItem value="enable">Force On</SelectItem>
                                    <SelectItem value="disable">Force Off</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </TabsContent>

              <TabsContent value="oos" className="mt-4">
                {(() => {
                  const detailOos = oosTenantsData.find(t => t.id === schoolDetailId);
                  if (!detailOos) return <p className="text-muted-foreground">OOS data not available for this school.</p>;
                  const oos = detailOos.oosSettings;
                  return (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between p-4 border rounded-lg">
                        <div>
                          <h4 className="font-medium">OOS Enabled</h4>
                          <p className="text-sm text-muted-foreground">Owner Operating System for this school</p>
                        </div>
                        <Switch
                          checked={oos?.oosEnabled === 1}
                          onCheckedChange={(checked) => {
                            updateOosSettingsMutation.mutate({
                              id: schoolDetailId!,
                              settings: { oosEnabled: checked ? 1 : 0 },
                            });
                          }}
                          data-testid={`switch-oos-detail-${schoolDetailId}`}
                        />
                      </div>
                      {oos?.oosEnabled === 1 && (
                        <>
                          <div className="flex items-center justify-between p-4 border rounded-lg">
                            <div>
                              <h4 className="font-medium">OOS Level</h4>
                              <p className="text-sm text-muted-foreground">Controls feature depth</p>
                            </div>
                            <Select
                              value={String(oos?.oosLevel || 1)}
                              onValueChange={(value) => {
                                updateOosSettingsMutation.mutate({
                                  id: schoolDetailId!,
                                  settings: { oosLevel: parseInt(value) },
                                });
                              }}
                            >
                              <SelectTrigger className="w-[100px]" data-testid={`select-oos-level-detail-${schoolDetailId}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="1">Level 1</SelectItem>
                                <SelectItem value="2">Level 2</SelectItem>
                                <SelectItem value="3">Level 3</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="p-4 border rounded-lg">
                            <h4 className="font-medium mb-2">Retention Threshold</h4>
                            <p className="text-sm text-muted-foreground mb-2">Current: {oos?.retentionThreshold ?? 80}%</p>
                            <Input
                              type="number"
                              min={0}
                              max={100}
                              defaultValue={oos?.retentionThreshold ?? 80}
                              onBlur={(e) => {
                                const value = parseInt(e.target.value);
                                if (!isNaN(value) && value >= 0 && value <= 100) {
                                  updateOosSettingsMutation.mutate({
                                    id: schoolDetailId!,
                                    settings: { retentionThreshold: value },
                                  });
                                }
                              }}
                              className="max-w-[120px]"
                              data-testid={`input-threshold-detail-${schoolDetailId}`}
                            />
                          </div>
                        </>
                      )}
                    </div>
                  );
                })()}
              </TabsContent>

              <TabsContent value="engagement" className="mt-4">
                {isLoadingSchoolDetailEngagement ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : schoolDetailEngagement ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 border rounded-lg text-center">
                        <div className={`text-3xl font-bold ${
                          schoolDetailEngagement.score >= 70 ? 'text-green-600' :
                          schoolDetailEngagement.score >= 40 ? 'text-amber-600' : 'text-red-600'
                        }`}>
                          {schoolDetailEngagement.score}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Engagement Score</div>
                      </div>
                      <div className="p-4 border rounded-lg text-center">
                        <div className="text-3xl font-bold capitalize">
                          {schoolDetailEngagement.status}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Status</div>
                      </div>
                    </div>
                    {schoolDetailEngagement.factors && (
                      <div className="p-4 border rounded-lg">
                        <h4 className="font-medium text-sm mb-3">Engagement Factors</h4>
                        <div className="space-y-2 text-sm">
                          {Object.entries(schoolDetailEngagement.factors).map(([key, val]: [string, any]) => (
                            <div key={key} className="flex justify-between">
                              <span className="text-muted-foreground capitalize">{key.replace(/_/g, ' ')}</span>
                              <span className="font-medium">{val}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {schoolDetailEngagement.activitySummary && (
                      <div className="p-4 border rounded-lg">
                        <h4 className="font-medium text-sm mb-3">Activity Summary</h4>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                          {Object.entries(schoolDetailEngagement.activitySummary).map(([key, val]: [string, any]) => (
                            <div key={key} className="text-center p-2 border rounded">
                              <div className="font-bold">{val}</div>
                              <div className="text-xs text-muted-foreground capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {schoolDetailEngagement.suggestedActions && schoolDetailEngagement.suggestedActions.length > 0 && (
                      <div className="p-4 border rounded-lg">
                        <h4 className="font-medium text-sm mb-3">Suggested Actions</h4>
                        <ul className="space-y-1 text-sm text-muted-foreground">
                          {schoolDetailEngagement.suggestedActions.map((rec: string, i: number) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="text-amber-500 mt-0.5">•</span>
                              {rec}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-8">No engagement data available for this school.</p>
                )}
              </TabsContent>
            </Tabs>
          ) : (
            <p className="text-muted-foreground text-center py-8">School profile not found.</p>
          )}
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
