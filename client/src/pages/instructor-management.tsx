import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { 
  Loader2, 
  Plus,
  Pencil,
  Trash2,
  FileText,
  Users,
  MessageSquare,
  Eye,
  EyeOff,
  Send,
  UserPlus,
  Link as LinkIcon,
  Upload,
  File,
  X,
  Copy,
  ExternalLink,
  Smartphone,
  Info,
  ArrowLeft,
  ClipboardList,
  GripVertical,
  ChevronUp,
  ChevronDown,
  Calendar,
  Search,
  Clock,
  Check,
  MoreHorizontal,
  Shield,
  Ban,
  RotateCw,
  Mail
} from "lucide-react";
import { Link } from "wouter";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { format } from "date-fns";

interface Instructor {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  bio: string | null;
  specialties: string[] | null;
  linkedStaffId: string | null;
  isActive: number | null;
  lastLoginAt: string | null;
  createdAt: string | null;
  appStatus?: string;
  appRole?: string | null;
}

interface ClassPlan {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  content: string | null;
  targetInstructors: string[] | null;
  isPublished: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

interface InstructorMessage {
  id: string;
  title: string;
  content: string;
  priority: string | null;
  targetInstructors: string[] | null;
  readBy: string[] | null;
  publishedAt: string | null;
  expiresAt: string | null;
  createdAt: string | null;
}

interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: string;
  status: string;
}

const CATEGORIES = [
  { value: "general", label: "General" },
  { value: "curriculum", label: "Curriculum" },
  { value: "technique", label: "Technique" },
  { value: "drill", label: "Drill" },
  { value: "warmup", label: "Warm-up" },
  { value: "conditioning", label: "Conditioning" },
];

const PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

export default function InstructorManagement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showPortalInfo, setShowPortalInfo] = useState(false);

  const { data: instructors = [], isLoading: loadingInstructors } = useQuery<Instructor[]>({
    queryKey: ['/api/instructors'],
  });

  const { data: classPlans = [], isLoading: loadingPlans } = useQuery<ClassPlan[]>({
    queryKey: ['/api/class-plans'],
  });

  const { data: messages = [], isLoading: loadingMessages } = useQuery<InstructorMessage[]>({
    queryKey: ['/api/instructor-messages'],
  });

  const { data: authUser } = useQuery<{ id: string }>({
    queryKey: ['/api/auth/user'],
  });

  const { data: schoolProfile } = useQuery<{ slug?: string }>({
    queryKey: ['/api/school-profile'],
    queryFn: () => fetch('/api/school-profile').then(r => r.json()),
  });
  const schoolSlug = schoolProfile?.slug || '';
  const appUrl = typeof window !== 'undefined' && schoolSlug ? `${window.location.origin}/${schoolSlug}/instructor/login` : '';

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied!", description: `${label} copied to clipboard` });
  };

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-4">
          <Link href="/">
            <Button variant="ghost" size="icon" className="mt-1" data-testid="button-back-dashboard">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Instructor Management</h1>
            <p className="text-muted-foreground text-sm sm:text-base">Manage instructors, class plans, and messages</p>
          </div>
        </div>
        <Dialog open={showPortalInfo} onOpenChange={setShowPortalInfo}>
          <DialogTrigger asChild>
            <Button variant="outline" data-testid="button-portal-info" className="self-start">
              <Smartphone className="w-4 h-4 mr-2" />
              <span className="hidden sm:inline">App Login Details</span>
              <span className="sm:hidden">App Info</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="w-[95vw] sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Instructor App Login Details</DialogTitle>
              <DialogDescription>
                Share these details with your instructors so they can access the instructor app
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              {!schoolSlug ? (
                <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <div className="flex items-center gap-2 text-sm font-medium text-yellow-800">
                    <Info className="w-4 h-4" />
                    School slug not configured
                  </div>
                  <p className="text-sm text-yellow-700 mt-1">Set up your school slug in Settings to enable the instructor app URL.</p>
                </div>
              ) : (
                <div className="p-4 bg-muted rounded-lg space-y-3">
                  <div>
                    <Label className="text-xs text-muted-foreground">Instructor App URL</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <code className="flex-1 px-3 py-2 bg-background rounded border text-sm break-all">
                        {appUrl}
                      </code>
                      <Button 
                        variant="ghost" 
                        size="icon"
                        onClick={() => copyToClipboard(appUrl, 'App URL')}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}
              
              <div className="p-4 border rounded-lg space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Info className="w-4 h-4 text-blue-500" />
                  Instructions for Instructors
                </div>
                <ol className="text-sm text-muted-foreground list-decimal list-inside space-y-1">
                  <li>Send an invite from the Instructors tab below</li>
                  <li>The instructor clicks the invite link to set up their account</li>
                  <li>Once set up, they can log in at the App URL with their email and password</li>
                  <li>Tap "Install" in the app to add it to their home screen</li>
                </ol>
              </div>
              
              <div className="flex gap-2">
                {schoolSlug && (
                  <Button 
                    variant="outline" 
                    className="flex-1"
                    onClick={() => window.open(appUrl, '_blank')}
                  >
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Open App
                  </Button>
                )}
                <Button 
                  className="flex-1"
                  disabled={!schoolSlug}
                  onClick={() => {
                    const text = `Instructor App Login\n\nURL: ${appUrl}\n\nUse your email and password to log in.`;
                    copyToClipboard(text, 'Login details');
                  }}
                >
                  <Copy className="w-4 h-4 mr-2" />
                  Copy All Details
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="instructors" className="space-y-4">
        <TabsList className="w-full sm:w-auto flex">
          <TabsTrigger value="instructors" className="gap-2 flex-1 sm:flex-initial" data-testid="tab-instructors">
            <Users className="w-4 h-4" />
            <span className="hidden sm:inline">Instructors</span> ({instructors.length})
          </TabsTrigger>
          <TabsTrigger value="plans" className="gap-2 flex-1 sm:flex-initial" data-testid="tab-plans">
            <FileText className="w-4 h-4" />
            <span className="hidden sm:inline">Plans</span> ({classPlans.length})
          </TabsTrigger>
          <TabsTrigger value="messages" className="gap-2 flex-1 sm:flex-initial" data-testid="tab-messages">
            <MessageSquare className="w-4 h-4" />
            <span className="hidden sm:inline">Messages</span> ({messages.length})
          </TabsTrigger>
          <TabsTrigger value="class-log" className="gap-2 flex-1 sm:flex-initial" data-testid="tab-class-log">
            <ClipboardList className="w-4 h-4" />
            <span className="hidden sm:inline">Class Log Form</span>
          </TabsTrigger>
          <TabsTrigger value="submitted-logs" className="gap-2 flex-1 sm:flex-initial" data-testid="tab-submitted-logs">
            <Clock className="w-4 h-4" />
            <span className="hidden sm:inline">Submitted Logs</span>
          </TabsTrigger>
          <TabsTrigger value="timesheets" className="gap-2 flex-1 sm:flex-initial" data-testid="tab-timesheets">
            <Calendar className="w-4 h-4" />
            <span className="hidden sm:inline">Timesheets</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="instructors">
          <InstructorsTab 
            instructors={instructors} 
            loading={loadingInstructors} 
          />
        </TabsContent>

        <TabsContent value="plans">
          <ClassPlansTab 
            plans={classPlans} 
            instructors={instructors}
            loading={loadingPlans} 
          />
        </TabsContent>

        <TabsContent value="messages">
          <MessagesTab 
            messages={messages} 
            instructors={instructors}
            loading={loadingMessages} 
          />
        </TabsContent>

        <TabsContent value="class-log">
          <ClassLogFormTab />
        </TabsContent>

        <TabsContent value="submitted-logs">
          <SubmittedLogsTab />
        </TabsContent>

        <TabsContent value="timesheets">
          <TimesheetsTab instructors={instructors} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function InstructorAppAccessCard({ instructor, onSendInvite, onResendInvite, onCopyLink, onRevokeAccess, isLoading }: {
  instructor: Instructor;
  onSendInvite: (inst: Instructor, role?: string) => void;
  onResendInvite: (inst: Instructor) => void;
  onCopyLink: (inst: Instructor) => void;
  onRevokeAccess: (inst: Instructor) => void;
  isLoading: boolean;
}) {
  const { data: accessStatus } = useQuery({
    queryKey: [`/api/admin/instructors/${instructor.id}/app-access-status`],
    queryFn: async () => {
      const r = await fetch(`/api/admin/instructors/${instructor.id}/app-access-status`, { credentials: 'include' });
      if (!r.ok) return null;
      return r.json();
    },
  });

  const status = accessStatus?.appStatus || instructor.appStatus || "not_enabled";
  const statusCfg = {
    not_enabled: { label: "Not Enabled", variant: "outline" as const, color: "text-muted-foreground" },
    invite_pending: { label: "Invite Pending", variant: "secondary" as const, color: "text-yellow-600" },
    active: { label: "Active", variant: "default" as const, color: "text-green-600" },
    expired: { label: "Expired", variant: "outline" as const, color: "text-orange-600" },
    revoked: { label: "Revoked", variant: "destructive" as const, color: "text-red-600" },
  }[status] || { label: "Unknown", variant: "outline" as const, color: "text-muted-foreground" };

  const roleCfg = APP_ROLES.find(r => r.value === (accessStatus?.role || instructor.appRole)) || { label: accessStatus?.role || "—" };

  return (
    <div className="border rounded-lg p-4 space-y-3 bg-muted/20" data-testid="card-instructor-app-access">
      <div className="flex items-center gap-2">
        <Smartphone className="w-4 h-4" />
        <span className="font-medium text-sm">Instructor App Access</span>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div>
          <p className="text-muted-foreground text-xs">App Status</p>
          <Badge variant={statusCfg.variant} className="text-xs mt-0.5">{statusCfg.label}</Badge>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">App Role</p>
          <p className="mt-0.5">{roleCfg.label}</p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">Login Email</p>
          <p className="mt-0.5 truncate">{accessStatus?.email || instructor.email}</p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">Last Login</p>
          <p className="mt-0.5">{accessStatus?.lastLoginAt ? format(new Date(accessStatus.lastLoginAt), 'dd MMM yyyy') : 'Never'}</p>
        </div>
        {accessStatus?.lastInviteSentAt && (
          <div className="col-span-2">
            <p className="text-muted-foreground text-xs">Last Invite Sent</p>
            <p className="mt-0.5">{format(new Date(accessStatus.lastInviteSentAt), 'dd MMM yyyy, HH:mm')}</p>
          </div>
        )}
        {!accessStatus?.lastInviteSentAt && status === "not_enabled" && (
          <div className="col-span-2">
            <p className="text-xs text-muted-foreground italic">No invite sent yet</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2 pt-1 border-t">
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
        ) : (
          <>
            {(status === "not_enabled" || status === "revoked" || status === "expired") && (
              <Button size="sm" variant="default" onClick={() => onSendInvite(instructor)} data-testid="button-profile-send-invite">
                <Send className="w-3.5 h-3.5 mr-1" />
                {status === "not_enabled" ? "Enable & Send Invite" : "Send New Invite"}
              </Button>
            )}
            {(status === "invite_pending" || status === "active") && (
              <>
                <Button size="sm" variant="outline" onClick={() => onCopyLink(instructor)} data-testid="button-profile-copy-link">
                  <Copy className="w-3.5 h-3.5 mr-1" />
                  Copy Link
                </Button>
                <Button size="sm" variant="outline" onClick={() => onResendInvite(instructor)} data-testid="button-profile-resend">
                  <RotateCw className="w-3.5 h-3.5 mr-1" />
                  Resend
                </Button>
              </>
            )}
            {status !== "not_enabled" && status !== "revoked" && (
              <Button size="sm" variant="ghost" className="text-red-500 hover:text-red-700" onClick={() => onRevokeAccess(instructor)} data-testid="button-profile-revoke">
                <Ban className="w-3.5 h-3.5 mr-1" />
                Revoke
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const APP_STATUS_CONFIG: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  not_enabled: { label: "Not Enabled", variant: "outline" },
  invite_pending: { label: "Invite Pending", variant: "secondary" },
  active: { label: "Active", variant: "default" },
  expired: { label: "Expired", variant: "outline" },
  revoked: { label: "Revoked", variant: "destructive" },
};

const APP_ROLES = [
  { value: "assistant_instructor", label: "Assistant Instructor" },
  { value: "instructor", label: "Instructor" },
  { value: "senior_instructor", label: "Senior Instructor" },
  { value: "head_instructor", label: "Head Instructor" },
  { value: "admin_staff", label: "Admin Staff" },
];

function InstructorsTab({ instructors, loading }: { instructors: Instructor[]; loading: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [editingInstructor, setEditingInstructor] = useState<Instructor | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [importPassword, setImportPassword] = useState('');
  const [showAppAccessDialog, setShowAppAccessDialog] = useState<Instructor | null>(null);
  const [appAccessRole, setAppAccessRole] = useState("instructor");
  const [appActionLoading, setAppActionLoading] = useState<string | null>(null);
  const [showRevokeConfirm, setShowRevokeConfirm] = useState<Instructor | null>(null);
  const [form, setForm] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    phone: '',
    bio: '',
    specialties: '',
    linkedStaffId: '',
  });

  const handleSendInvite = async (instructor: Instructor, role?: string) => {
    setAppActionLoading(instructor.id);
    try {
      const res = await fetch(`/api/admin/instructors/${instructor.id}/send-invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ role: role || 'instructor' }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast({ title: err.message || "Failed to send invite", variant: "destructive" });
        return;
      }
      const data = await res.json();
      queryClient.invalidateQueries({ queryKey: ['/api/instructors'] });
      if (data.emailSent) {
        toast({ title: "Invite sent", description: `Invite email sent to ${instructor.email}` });
      } else {
        navigator.clipboard.writeText(data.inviteUrl);
        toast({ title: "Invite created & link copied", description: "Email could not be sent — share the copied link manually." });
      }
    } catch {
      toast({ title: "Failed to send invite", variant: "destructive" });
    }
    setAppActionLoading(null);
    setShowAppAccessDialog(null);
  };

  const handleResendInvite = async (instructor: Instructor) => {
    setAppActionLoading(instructor.id);
    try {
      const res = await fetch(`/api/admin/instructors/${instructor.id}/resend-invite`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        const err = await res.json();
        toast({ title: err.message || "Failed to resend", variant: "destructive" });
        return;
      }
      const data = await res.json();
      queryClient.invalidateQueries({ queryKey: ['/api/instructors'] });
      if (data.emailSent) {
        toast({ title: "Invite resent", description: "A new invite email has been sent." });
      } else {
        navigator.clipboard.writeText(data.inviteUrl);
        toast({ title: "Invite link regenerated & copied", description: "Email could not be sent — share the copied link manually." });
      }
    } catch {
      toast({ title: "Failed to resend", variant: "destructive" });
    }
    setAppActionLoading(null);
  };

  const handleCopyLink = async (instructor: Instructor) => {
    setAppActionLoading(instructor.id);
    try {
      const res = await fetch(`/api/admin/instructors/${instructor.id}/invite-link`, { credentials: 'include' });
      if (!res.ok) {
        const err = await res.json();
        toast({ title: err.message || "Failed to get link", variant: "destructive" });
        return;
      }
      const data = await res.json();
      navigator.clipboard.writeText(data.inviteUrl);
      toast({ title: "Invite link copied" });
    } catch {
      toast({ title: "Failed to copy link", variant: "destructive" });
    }
    setAppActionLoading(null);
  };

  const handleRevokeAccess = async (instructor: Instructor) => {
    setAppActionLoading(instructor.id);
    try {
      const res = await fetch(`/api/admin/instructors/${instructor.id}/revoke-app-access`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        toast({ title: "Failed to revoke access", variant: "destructive" });
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['/api/instructors'] });
      toast({ title: "App access revoked" });
    } catch {
      toast({ title: "Failed to revoke access", variant: "destructive" });
    }
    setAppActionLoading(null);
    setShowRevokeConfirm(null);
  };

  const { data: staffMembers = [] } = useQuery<StaffMember[]>({
    queryKey: ['/api/staff'],
  });

  const linkedStaffIds = instructors.map(i => i.linkedStaffId).filter(Boolean);
  const availableStaff = staffMembers.filter(s => !linkedStaffIds.includes(s.id));

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch('/api/instructors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/instructors'] });
      toast({ title: "Success", description: "Instructor created" });
      setShowDialog(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await fetch(`/api/instructors/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/instructors'] });
      toast({ title: "Success", description: "Instructor updated" });
      setShowDialog(false);
      setEditingInstructor(null);
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/instructors/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to delete');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/instructors'] });
      toast({ title: "Success", description: "Instructor deleted" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const resetForm = () => {
    setForm({ email: '', password: '', firstName: '', lastName: '', phone: '', bio: '', specialties: '', linkedStaffId: '' });
  };

  const importFromStaffMutation = useMutation({
    mutationFn: async (data: { staffId: string; password: string }) => {
      const staff = staffMembers.find(s => s.id === data.staffId);
      if (!staff) throw new Error('Staff member not found');
      
      const res = await fetch('/api/instructors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: staff.email,
          password: data.password,
          firstName: staff.firstName,
          lastName: staff.lastName,
          phone: staff.phone || '',
          linkedStaffId: staff.id,
          specialties: [],
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/instructors'] });
      toast({ title: "Success", description: "Instructor created from staff member" });
      setShowImportDialog(false);
      setSelectedStaffId('');
      setImportPassword('');
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleImportFromStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaffId || !importPassword) {
      toast({ title: "Error", description: "Please select a staff member and set a password", variant: "destructive" });
      return;
    }
    importFromStaffMutation.mutate({ staffId: selectedStaffId, password: importPassword });
  };

  const handleEdit = (instructor: Instructor) => {
    setEditingInstructor(instructor);
    setForm({
      email: instructor.email,
      password: '',
      firstName: instructor.firstName || '',
      lastName: instructor.lastName || '',
      phone: instructor.phone || '',
      bio: instructor.bio || '',
      specialties: instructor.specialties?.join(', ') || '',
      linkedStaffId: instructor.linkedStaffId || '',
    });
    setShowDialog(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      ...form,
      specialties: form.specialties ? form.specialties.split(',').map(s => s.trim()).filter(Boolean) : [],
    };

    if (editingInstructor) {
      const updateData: any = { ...data };
      if (!updateData.password) delete updateData.password;
      updateMutation.mutate({ id: editingInstructor.id, data: updateData });
    } else {
      createMutation.mutate(data);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <CardTitle>Instructors</CardTitle>
          <CardDescription>Manage instructor portal accounts</CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Dialog open={showImportDialog} onOpenChange={(open) => {
            setShowImportDialog(open);
            if (!open) {
              setSelectedStaffId('');
              setImportPassword('');
            }
          }}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="button-import-from-staff" disabled={availableStaff.length === 0}>
                <UserPlus className="w-4 h-4 mr-2" />
                Import from Staff
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Import from Staff</DialogTitle>
                <DialogDescription>
                  Create an instructor account from an existing staff member
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleImportFromStaff} className="space-y-4">
                <div className="space-y-2">
                  <Label>Select Staff Member</Label>
                  <Select value={selectedStaffId} onValueChange={setSelectedStaffId}>
                    <SelectTrigger data-testid="select-staff-member">
                      <SelectValue placeholder="Choose a staff member..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableStaff.map(staff => (
                        <SelectItem key={staff.id} value={staff.id}>
                          {staff.firstName} {staff.lastName} ({staff.email})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {availableStaff.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      All staff members already have instructor accounts
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Set Password *</Label>
                  <Input
                    type="password"
                    value={importPassword}
                    onChange={(e) => setImportPassword(e.target.value)}
                    placeholder="Password for instructor login"
                    required
                    data-testid="input-import-password"
                  />
                </div>
                <DialogFooter>
                  <Button 
                    type="submit" 
                    disabled={importFromStaffMutation.isPending || !selectedStaffId}
                    data-testid="button-confirm-import"
                  >
                    {importFromStaffMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Create Instructor
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          
          <Dialog open={showDialog} onOpenChange={(open) => {
            setShowDialog(open);
            if (!open) {
              setEditingInstructor(null);
              resetForm();
            }
          }}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-instructor">
                <Plus className="w-4 h-4 mr-2" />
                Add Instructor
              </Button>
            </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingInstructor ? 'Edit Instructor' : 'Add Instructor'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>First Name *</Label>
                  <Input
                    value={form.firstName}
                    onChange={(e) => setForm(f => ({ ...f, firstName: e.target.value }))}
                    required
                    data-testid="input-first-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Last Name *</Label>
                  <Input
                    value={form.lastName}
                    onChange={(e) => setForm(f => ({ ...f, lastName: e.target.value }))}
                    required
                    data-testid="input-last-name"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Email *</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))}
                  required
                  data-testid="input-email"
                />
              </div>
              <div className="space-y-2">
                <Label>{editingInstructor ? 'New Password (leave blank to keep)' : 'Password *'}</Label>
                <Input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm(f => ({ ...f, password: e.target.value }))}
                  required={!editingInstructor}
                  data-testid="input-password"
                />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm(f => ({ ...f, phone: e.target.value }))}
                  data-testid="input-phone"
                />
              </div>
              <div className="space-y-2">
                <Label>Specialties (comma separated)</Label>
                <Input
                  value={form.specialties}
                  onChange={(e) => setForm(f => ({ ...f, specialties: e.target.value }))}
                  placeholder="e.g., Taekwondo, Kickboxing, Kids Classes"
                  data-testid="input-specialties"
                />
              </div>
              <div className="space-y-2">
                <Label>Bio</Label>
                <Textarea
                  value={form.bio}
                  onChange={(e) => setForm(f => ({ ...f, bio: e.target.value }))}
                  rows={3}
                  data-testid="input-bio"
                />
              </div>
              {editingInstructor && (
                <InstructorAppAccessCard
                  instructor={editingInstructor}
                  onSendInvite={handleSendInvite}
                  onResendInvite={handleResendInvite}
                  onCopyLink={handleCopyLink}
                  onRevokeAccess={(inst) => setShowRevokeConfirm(inst)}
                  isLoading={appActionLoading === editingInstructor.id}
                />
              )}
              <DialogFooter>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-save-instructor">
                  {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {editingInstructor ? 'Update' : 'Create'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {instructors.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No instructors yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden sm:table-cell">Email</TableHead>
                  <TableHead className="hidden md:table-cell">Specialties</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>App Access</TableHead>
                  <TableHead className="hidden sm:table-cell">Last Login</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {instructors.map((instructor) => {
                  const statusCfg = APP_STATUS_CONFIG[instructor.appStatus || "not_enabled"] || APP_STATUS_CONFIG.not_enabled;
                  const isLoading = appActionLoading === instructor.id;
                  return (
                  <TableRow key={instructor.id} data-testid={`row-instructor-${instructor.id}`}>
                    <TableCell className="font-medium">
                      {instructor.firstName} {instructor.lastName}
                      <div className="sm:hidden text-xs text-muted-foreground mt-0.5">{instructor.email}</div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{instructor.email}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {instructor.specialties?.slice(0, 2).map((s, i) => (
                          <Badge key={i} variant="secondary" className="text-xs">{s}</Badge>
                        ))}
                        {(instructor.specialties?.length || 0) > 2 && (
                          <Badge variant="outline" className="text-xs">+{instructor.specialties!.length - 2}</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={instructor.isActive ? "default" : "secondary"}>
                        {instructor.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5">
                        <Badge variant={statusCfg.variant} className="text-xs" data-testid={`badge-app-status-${instructor.id}`}>
                          {statusCfg.label}
                        </Badge>
                        {instructor.appRole && (
                          <span className="text-[10px] text-muted-foreground">
                            {APP_ROLES.find(r => r.value === instructor.appRole)?.label || instructor.appRole}
                          </span>
                        )}
                        </div>
                        {isLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
                        ) : (
                          <div className="flex items-center gap-0.5">
                            {(instructor.appStatus === "not_enabled" || instructor.appStatus === "revoked" || instructor.appStatus === "expired") && (
                              <Button variant="ghost" size="sm" className="h-7 px-1.5"
                                onClick={() => {
                                  if (instructor.appStatus === "not_enabled") {
                                    setAppAccessRole("instructor");
                                    setShowAppAccessDialog(instructor);
                                  } else {
                                    handleSendInvite(instructor);
                                  }
                                }}
                                title={instructor.appStatus === "not_enabled" ? "Enable App Access" : "Send New Invite"}
                                data-testid={`button-enable-app-${instructor.id}`}>
                                <Send className="w-3.5 h-3.5" />
                              </Button>
                            )}
                            {(instructor.appStatus === "invite_pending" || instructor.appStatus === "active") && (
                              <>
                                <Button variant="ghost" size="sm" className="h-7 px-1.5"
                                  onClick={() => handleCopyLink(instructor)}
                                  title="Copy Invite Link"
                                  data-testid={`button-copy-link-${instructor.id}`}>
                                  <Copy className="w-3.5 h-3.5" />
                                </Button>
                                <Button variant="ghost" size="sm" className="h-7 px-1.5"
                                  onClick={() => handleResendInvite(instructor)}
                                  title="Resend Invite"
                                  data-testid={`button-resend-app-${instructor.id}`}>
                                  <RotateCw className="w-3.5 h-3.5" />
                                </Button>
                              </>
                            )}
                            {instructor.appStatus && instructor.appStatus !== "not_enabled" && instructor.appStatus !== "revoked" && (
                              <Button variant="ghost" size="sm" className="h-7 px-1.5"
                                onClick={() => setShowRevokeConfirm(instructor)}
                                title="Revoke Access"
                                data-testid={`button-revoke-app-${instructor.id}`}>
                                <Ban className="w-3.5 h-3.5 text-red-500" />
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-muted-foreground text-sm">
                      {instructor.lastLoginAt ? format(new Date(instructor.lastLoginAt), 'dd MMM yyyy') : 'Never'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => handleEdit(instructor)} data-testid={`button-edit-${instructor.id}`}>
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="sm" data-testid={`button-delete-${instructor.id}`}>
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Instructor?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will permanently delete {instructor.firstName} {instructor.lastName}'s account. This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => deleteMutation.mutate(instructor.id)}>Delete</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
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

      <Dialog open={!!showAppAccessDialog} onOpenChange={(open) => { if (!open) setShowAppAccessDialog(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enable Instructor App Access</DialogTitle>
            <DialogDescription>
              Set up app access for {showAppAccessDialog?.firstName} {showAppAccessDialog?.lastName} ({showAppAccessDialog?.email})
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>App Role</Label>
              <Select value={appAccessRole} onValueChange={setAppAccessRole}>
                <SelectTrigger data-testid="select-app-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {APP_ROLES.map(r => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="p-3 rounded-lg bg-muted/50 border space-y-1">
              <p className="text-sm font-medium">What happens next:</p>
              <ul className="text-sm text-muted-foreground space-y-0.5 list-disc list-inside">
                <li>A secure invite link will be generated</li>
                <li>An email will be sent if your school email is configured</li>
                <li>The instructor can set their password using the link</li>
                <li>The link is valid for 7 days</li>
              </ul>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAppAccessDialog(null)}>Cancel</Button>
            <Button
              onClick={() => showAppAccessDialog && handleSendInvite(showAppAccessDialog, appAccessRole)}
              disabled={appActionLoading === showAppAccessDialog?.id}
              data-testid="button-confirm-enable-access"
            >
              {appActionLoading === showAppAccessDialog?.id ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Send className="w-4 h-4 mr-2" />
              )}
              Enable Access & Send Invite
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!showRevokeConfirm} onOpenChange={(open) => { if (!open) setShowRevokeConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke App Access?</AlertDialogTitle>
            <AlertDialogDescription>
              This will revoke instructor app access for {showRevokeConfirm?.firstName} {showRevokeConfirm?.lastName}. 
              They will no longer be able to log in to the instructor app or use existing invite links.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => showRevokeConfirm && handleRevokeAccess(showRevokeConfirm)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-revoke"
            >
              Revoke Access
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function ClassPlansTab({ plans, instructors, loading }: { plans: ClassPlan[]; instructors: Instructor[]; loading: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [editingPlan, setEditingPlan] = useState<ClassPlan | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'general',
    content: '',
    sections: [] as { name: string; content: string }[],
    targetInstructors: [] as string[],
    isPublished: 1,
    fileName: '',
    filePath: '',
    fileSize: 0,
    mimeType: '',
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch('/api/class-plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/class-plans'] });
      toast({ title: "Success", description: "Class plan created" });
      setShowDialog(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await fetch(`/api/class-plans/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/class-plans'] });
      toast({ title: "Success", description: "Class plan updated" });
      setShowDialog(false);
      setEditingPlan(null);
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/class-plans/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to delete');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/class-plans'] });
      toast({ title: "Success", description: "Class plan deleted" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const pushMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/class-plans/${id}/push`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        const text = await res.text();
        try { throw new Error(JSON.parse(text).message); } catch (e: any) { if (e.message) throw e; throw new Error("Failed to push plan"); }
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/class-plans'] });
      toast({ title: "Pushed to Instructor App", description: "This plan is now highlighted as new in the instructor app" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const resetForm = () => {
    setForm({ title: '', description: '', category: 'general', content: '', sections: [], targetInstructors: [], isPublished: 1, fileName: '', filePath: '', fileSize: 0, mimeType: '' });
    setSelectedFile(null);
  };

  const handleEdit = (plan: ClassPlan) => {
    setEditingPlan(plan);
    let parsedSections: { name: string; content: string }[] = [];
    try { if (plan.sections) parsedSections = JSON.parse(plan.sections); } catch {}
    setForm({
      title: plan.title,
      description: plan.description || '',
      category: plan.category || 'general',
      content: plan.content || '',
      sections: parsedSections,
      targetInstructors: plan.targetInstructors || [],
      isPublished: plan.isPublished || 1,
      fileName: '',
      filePath: '',
      fileSize: 0,
      mimeType: '',
    });
    setSelectedFile(null);
    setShowDialog(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type !== 'application/pdf') {
        toast({ title: "Error", description: "Only PDF files are allowed", variant: "destructive" });
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast({ title: "Error", description: "File must be smaller than 10MB", variant: "destructive" });
        return;
      }
      setSelectedFile(file);
    }
  };

  const uploadFile = async (file: File): Promise<{ filePath: string; fileName: string; fileSize: number; mimeType: string }> => {
    const urlRes = await fetch('/api/class-plans/upload-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
    });
    
    if (!urlRes.ok) throw new Error('Failed to get upload URL');
    const { uploadURL, objectPath } = await urlRes.json();
    
    const uploadRes = await fetch(uploadURL, {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': file.type },
    });
    
    if (!uploadRes.ok) throw new Error('Failed to upload file');
    
    return {
      filePath: objectPath,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      let fileData = {};
      
      if (selectedFile) {
        setUploading(true);
        fileData = await uploadFile(selectedFile);
      }
      
      const sectionsJson = form.sections.length > 0 ? JSON.stringify(form.sections) : null;
      const data = { ...form, sections: sectionsJson, ...fileData };
      
      if (editingPlan) {
        updateMutation.mutate({ id: editingPlan.id, data });
      } else {
        createMutation.mutate({ ...data, publishedAt: new Date().toISOString() });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to upload file", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <CardTitle>Class Plans</CardTitle>
          <CardDescription>Create and share class plans with instructors</CardDescription>
        </div>
        <Dialog open={showDialog} onOpenChange={(open) => {
          setShowDialog(open);
          if (!open) {
            setEditingPlan(null);
            resetForm();
          }
        }}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-plan">
              <Plus className="w-4 h-4 mr-2" />
              Add Class Plan
            </Button>
          </DialogTrigger>
          <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingPlan ? 'Edit Class Plan' : 'Add Class Plan'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Title *</Label>
                <Input
                  value={form.title}
                  onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))}
                  required
                  data-testid="input-plan-title"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select value={form.category} onValueChange={(v) => setForm(f => ({ ...f, category: v }))}>
                    <SelectTrigger data-testid="select-category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map(cat => (
                        <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={form.isPublished.toString()} onValueChange={(v) => setForm(f => ({ ...f, isPublished: parseInt(v) }))}>
                    <SelectTrigger data-testid="select-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Published</SelectItem>
                      <SelectItem value="0">Draft</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
                  rows={2}
                  data-testid="input-plan-description"
                />
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Sections</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setForm(f => ({ ...f, sections: [...f.sections, { name: '', content: '' }] }))}
                    data-testid="button-add-section"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    Add Section
                  </Button>
                </div>
                {form.sections.length === 0 ? (
                  <div className="border-2 border-dashed rounded-lg p-6 text-center text-muted-foreground text-sm">
                    <ClipboardList className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    <p>No sections yet. Add sections like "Warm Up", "Stretching", "Main Class"</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {form.sections.map((section, idx) => (
                      <div key={idx} className="border rounded-lg overflow-hidden" data-testid={`section-${idx}`}>
                        <div className="flex items-center gap-2 bg-muted/50 px-3 py-2 border-b">
                          <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center text-white text-xs font-bold shrink-0">
                            {idx + 1}
                          </div>
                          <Input
                            value={section.name}
                            onChange={(e) => {
                              const updated = [...form.sections];
                              updated[idx] = { ...updated[idx], name: e.target.value };
                              setForm(f => ({ ...f, sections: updated }));
                            }}
                            placeholder="Section name (e.g. Warm Up)"
                            className="h-8 bg-white text-sm font-medium flex-1"
                            data-testid={`input-section-name-${idx}`}
                          />
                          <div className="flex gap-0.5 shrink-0">
                            {idx > 0 && (
                              <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0"
                                onClick={() => {
                                  const updated = [...form.sections];
                                  [updated[idx - 1], updated[idx]] = [updated[idx], updated[idx - 1]];
                                  setForm(f => ({ ...f, sections: updated }));
                                }}
                              >
                                <ChevronUp className="w-3.5 h-3.5" />
                              </Button>
                            )}
                            {idx < form.sections.length - 1 && (
                              <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0"
                                onClick={() => {
                                  const updated = [...form.sections];
                                  [updated[idx], updated[idx + 1]] = [updated[idx + 1], updated[idx]];
                                  setForm(f => ({ ...f, sections: updated }));
                                }}
                              >
                                <ChevronDown className="w-3.5 h-3.5" />
                              </Button>
                            )}
                            <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                              onClick={() => setForm(f => ({ ...f, sections: f.sections.filter((_, i) => i !== idx) }))}
                            >
                              <X className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                        <Textarea
                          value={section.content}
                          onChange={(e) => {
                            const updated = [...form.sections];
                            updated[idx] = { ...updated[idx], content: e.target.value };
                            setForm(f => ({ ...f, sections: updated }));
                          }}
                          placeholder="What to cover in this section..."
                          rows={3}
                          className="border-0 rounded-none focus-visible:ring-0 text-sm"
                          data-testid={`input-section-content-${idx}`}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <Label>Additional Notes (optional)</Label>
                <Textarea
                  value={form.content}
                  onChange={(e) => setForm(f => ({ ...f, content: e.target.value }))}
                  rows={3}
                  placeholder="Any extra details, notes, or instructions..."
                  data-testid="input-plan-content"
                />
              </div>
              <div className="space-y-2">
                <Label>Target Instructors (leave empty for all)</Label>
                <div className="flex flex-wrap gap-2 p-3 border rounded-lg min-h-[60px]">
                  {instructors.map(inst => (
                    <Badge
                      key={inst.id}
                      variant={form.targetInstructors.includes(inst.id) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => setForm(f => ({
                        ...f,
                        targetInstructors: f.targetInstructors.includes(inst.id)
                          ? f.targetInstructors.filter(id => id !== inst.id)
                          : [...f.targetInstructors, inst.id]
                      }))}
                    >
                      {inst.firstName} {inst.lastName}
                    </Badge>
                  ))}
                  {instructors.length === 0 && (
                    <span className="text-muted-foreground text-sm">No instructors available</span>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <Label>PDF File (optional)</Label>
                <div className="border-2 border-dashed rounded-lg p-4">
                  {selectedFile ? (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <File className="w-5 h-5 text-red-500" />
                        <span className="text-sm font-medium">{selectedFile.name}</span>
                        <span className="text-xs text-muted-foreground">
                          ({(selectedFile.size / 1024).toFixed(1)} KB)
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedFile(null)}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center cursor-pointer py-4">
                      <Upload className="w-8 h-8 text-muted-foreground mb-2" />
                      <span className="text-sm text-muted-foreground">
                        Click to upload PDF (max 10MB)
                      </span>
                      <input
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={handleFileChange}
                        className="hidden"
                        data-testid="input-file-upload"
                      />
                    </label>
                  )}
                </div>
                {editingPlan && (editingPlan as any).fileName && !selectedFile && (
                  <p className="text-sm text-muted-foreground">
                    Current file: {(editingPlan as any).fileName}
                  </p>
                )}
              </div>
              <DialogFooter>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending || uploading} data-testid="button-save-plan">
                  {(createMutation.isPending || updateMutation.isPending || uploading) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {uploading ? 'Uploading...' : editingPlan ? 'Update' : 'Create'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {plans.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No class plans yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead className="hidden sm:table-cell">Category</TableHead>
                  <TableHead className="hidden md:table-cell">Target</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden sm:table-cell">Pushed</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plans.map((plan) => (
                  <TableRow key={plan.id} data-testid={`row-plan-${plan.id}`}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {plan.title}
                        {(() => {
                          try {
                            const s = plan.sections ? JSON.parse(plan.sections) : [];
                            return s.length > 0 ? <Badge variant="outline" className="text-xs shrink-0"><ClipboardList className="w-3 h-3 mr-1" />{s.length}</Badge> : null;
                          } catch { return null; }
                        })()}
                      </div>
                      <div className="sm:hidden">
                        <Badge variant="secondary" className="text-xs mt-1">{CATEGORIES.find(c => c.value === plan.category)?.label || plan.category}</Badge>
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <Badge variant="secondary">{CATEGORIES.find(c => c.value === plan.category)?.label || plan.category}</Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {plan.targetInstructors?.length
                        ? `${plan.targetInstructors.length} instructor(s)`
                        : 'All instructors'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={plan.isPublished ? "default" : "secondary"}>
                        {plan.isPublished ? (
                          <><Eye className="w-3 h-3 mr-1" /> Published</>
                        ) : (
                          <><EyeOff className="w-3 h-3 mr-1" /> Draft</>
                        )}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {plan.pushedAt ? (
                        <Badge variant="outline" className="text-xs text-blue-600 border-blue-200 bg-blue-50">
                          <Send className="w-3 h-3 mr-1" />
                          {format(new Date(plan.pushedAt), 'dd MMM')}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">Not pushed</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {plan.isPublished ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => pushMutation.mutate(plan.id)}
                            disabled={pushMutation.isPending}
                            title="Push to Instructor App"
                            data-testid={`button-push-plan-${plan.id}`}
                            className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                          >
                            <Send className="w-4 h-4" />
                          </Button>
                        ) : null}
                        <Button variant="ghost" size="sm" onClick={() => handleEdit(plan)} data-testid={`button-edit-plan-${plan.id}`}>
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="sm" data-testid={`button-delete-plan-${plan.id}`}>
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Class Plan?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will permanently delete "{plan.title}". This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => deleteMutation.mutate(plan.id)}>Delete</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function MessagesTab({ messages, instructors, loading }: { messages: InstructorMessage[]; instructors: Instructor[]; loading: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '',
    content: '',
    priority: 'normal',
    targetInstructors: [] as string[],
    expiresAt: '',
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch('/api/instructor-messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/instructor-messages'] });
      toast({ title: "Success", description: "Message sent" });
      setShowDialog(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await fetch(`/api/instructor-messages/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/instructor-messages'] });
      toast({ title: "Success", description: "Message updated" });
      setShowDialog(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const resendMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/instructor-messages/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ publishedAt: new Date().toISOString(), readBy: [] }),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/instructor-messages'] });
      toast({ title: "Success", description: "Message resent — marked as unread for all instructors" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/instructor-messages/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to delete');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/instructor-messages'] });
      toast({ title: "Success", description: "Message deleted" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const resetForm = () => {
    setEditingMessageId(null);
    setForm({ title: '', content: '', priority: 'normal', targetInstructors: [], expiresAt: '' });
  };

  const openEditDialog = (msg: InstructorMessage) => {
    setEditingMessageId(msg.id);
    setForm({
      title: msg.title,
      content: msg.content,
      priority: msg.priority || 'normal',
      targetInstructors: msg.targetInstructors || [],
      expiresAt: msg.expiresAt ? new Date(msg.expiresAt).toISOString().split('T')[0] : '',
    });
    setShowDialog(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingMessageId) {
      updateMutation.mutate({
        id: editingMessageId,
        data: {
          title: form.title,
          content: form.content,
          priority: form.priority,
          targetInstructors: form.targetInstructors,
          expiresAt: form.expiresAt || null,
        },
      });
    } else {
      createMutation.mutate({
        ...form,
        publishedAt: new Date().toISOString(),
        expiresAt: form.expiresAt || null,
      });
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <CardTitle>Messages</CardTitle>
          <CardDescription>Send messages to instructors</CardDescription>
        </div>
        <Dialog open={showDialog} onOpenChange={(open) => {
          setShowDialog(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button data-testid="button-send-message">
              <Send className="w-4 h-4 mr-2" />
              Send Message
            </Button>
          </DialogTrigger>
          <DialogContent className="w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingMessageId ? "Edit Message" : "Send Message to Instructors"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Title *</Label>
                <Input
                  value={form.title}
                  onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))}
                  required
                  data-testid="input-message-title"
                />
              </div>
              <div className="space-y-2">
                <Label>Priority</Label>
                <Select value={form.priority} onValueChange={(v) => setForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger data-testid="select-priority">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map(p => (
                      <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Message *</Label>
                <Textarea
                  value={form.content}
                  onChange={(e) => setForm(f => ({ ...f, content: e.target.value }))}
                  rows={4}
                  required
                  data-testid="input-message-content"
                />
              </div>
              <div className="space-y-2">
                <Label>Expires At (optional)</Label>
                <Input
                  type="date"
                  value={form.expiresAt}
                  onChange={(e) => setForm(f => ({ ...f, expiresAt: e.target.value }))}
                  data-testid="input-expires-at"
                />
              </div>
              <div className="space-y-2">
                <Label>Target Instructors (leave empty for all)</Label>
                <div className="flex flex-wrap gap-2 p-3 border rounded-lg min-h-[60px]">
                  {instructors.map(inst => (
                    <Badge
                      key={inst.id}
                      variant={form.targetInstructors.includes(inst.id) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => setForm(f => ({
                        ...f,
                        targetInstructors: f.targetInstructors.includes(inst.id)
                          ? f.targetInstructors.filter(id => id !== inst.id)
                          : [...f.targetInstructors, inst.id]
                      }))}
                    >
                      {inst.firstName} {inst.lastName}
                    </Badge>
                  ))}
                  {instructors.length === 0 && (
                    <span className="text-muted-foreground text-sm">No instructors available</span>
                  )}
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-send">
                  {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {editingMessageId ? "Save Changes" : "Send Message"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {messages.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No messages yet</p>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => (
              <Card key={msg.id} data-testid={`card-message-${msg.id}`}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-base">{msg.title}</CardTitle>
                      <CardDescription>
                        {msg.publishedAt ? format(new Date(msg.publishedAt), 'dd MMM yyyy, HH:mm') : 'N/A'}
                        {msg.priority && msg.priority !== 'normal' && (
                          <Badge variant="outline" className="ml-2">{msg.priority}</Badge>
                        )}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openEditDialog(msg)} data-testid={`button-edit-message-${msg.id}`} title="Edit">
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="sm" data-testid={`button-resend-message-${msg.id}`} title="Resend">
                            <RotateCw className="w-4 h-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Resend Message?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will republish the message with a new timestamp and mark it as unread for all instructors.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => resendMutation.mutate(msg.id)}>Resend</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="sm" data-testid={`button-delete-message-${msg.id}`} title="Delete">
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Message?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will permanently delete this message. This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => deleteMutation.mutate(msg.id)}>Delete</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                  <div className="flex flex-wrap gap-4 mt-3 text-xs text-muted-foreground">
                    <span>
                      Target: {msg.targetInstructors?.length ? `${msg.targetInstructors.length} instructor(s)` : 'All'}
                    </span>
                    <span>
                      Read by: {msg.readBy?.length || 0} instructor(s)
                    </span>
                    {msg.expiresAt && (
                      <span>Expires: {format(new Date(msg.expiresAt), 'dd MMM yyyy')}</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface ClassLogTemplate {
  id: string;
  name: string;
  isActive: number;
  createdAt: string | null;
}

interface ClassLogTemplateField {
  id: string;
  templateId: string;
  label: string;
  fieldType: string;
  options: string | null;
  required: number;
  sortOrder: number;
}

function ClassLogFormTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showTemplateDialog, setShowTemplateDialog] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ClassLogTemplate | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [showFieldDialog, setShowFieldDialog] = useState(false);
  const [editingField, setEditingField] = useState<ClassLogTemplateField | null>(null);
  const [fieldForm, setFieldForm] = useState({ label: "", fieldType: "text", options: "", required: 0 });

  const apiFetch = async (method: string, url: string, body?: any) => {
    const opts: RequestInit = { method, headers: { "Content-Type": "application/json" }, credentials: "include" };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(url, opts);
    if (!res.ok) throw new Error("Request failed");
    return res;
  };

  const { data: templates = [], isLoading } = useQuery<ClassLogTemplate[]>({
    queryKey: ["/api/class-log-templates"],
    queryFn: async () => {
      const res = await apiFetch("GET", "/api/class-log-templates");
      return res.json();
    },
  });

  const { data: fields = [], isLoading: loadingFields } = useQuery<ClassLogTemplateField[]>({
    queryKey: ["/api/class-log-templates", selectedTemplateId, "fields"],
    queryFn: async () => {
      if (!selectedTemplateId) return [];
      const res = await apiFetch("GET", `/api/class-log-templates/${selectedTemplateId}/fields`);
      return res.json();
    },
    enabled: !!selectedTemplateId,
  });

  const createTemplateMutation = useMutation({
    mutationFn: async (data: { name: string }) => {
      const res = await apiFetch("POST", "/api/class-log-templates", data);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/class-log-templates"] });
      setShowTemplateDialog(false);
      setTemplateName("");
      setSelectedTemplateId(data.id);
      toast({ title: "Template created" });
    },
    onError: () => toast({ title: "Error", description: "Failed to create template", variant: "destructive" }),
  });

  const updateTemplateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiFetch("PATCH", `/api/class-log-templates/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/class-log-templates"] });
      setShowTemplateDialog(false);
      setEditingTemplate(null);
      setTemplateName("");
      toast({ title: "Template updated" });
    },
    onError: () => toast({ title: "Error", description: "Failed to update template", variant: "destructive" }),
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiFetch("DELETE", `/api/class-log-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/class-log-templates"] });
      if (selectedTemplateId) setSelectedTemplateId(null);
      toast({ title: "Template deleted" });
    },
    onError: () => toast({ title: "Error", description: "Failed to delete template", variant: "destructive" }),
  });

  const createFieldMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiFetch("POST", `/api/class-log-templates/${selectedTemplateId}/fields`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/class-log-templates", selectedTemplateId, "fields"] });
      setShowFieldDialog(false);
      setEditingField(null);
      setFieldForm({ label: "", fieldType: "text", options: "", required: 0 });
      toast({ title: "Field added" });
    },
    onError: () => toast({ title: "Error", description: "Failed to add field", variant: "destructive" }),
  });

  const updateFieldMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiFetch("PATCH", `/api/class-log-template-fields/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/class-log-templates", selectedTemplateId, "fields"] });
      setShowFieldDialog(false);
      setEditingField(null);
      setFieldForm({ label: "", fieldType: "text", options: "", required: 0 });
      toast({ title: "Field updated" });
    },
    onError: () => toast({ title: "Error", description: "Failed to update field", variant: "destructive" }),
  });

  const deleteFieldMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiFetch("DELETE", `/api/class-log-template-fields/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/class-log-templates", selectedTemplateId, "fields"] });
      toast({ title: "Field removed" });
    },
    onError: () => toast({ title: "Error", description: "Failed to remove field", variant: "destructive" }),
  });

  const moveFieldMutation = useMutation({
    mutationFn: async ({ id, sortOrder }: { id: string; sortOrder: number }) => {
      const res = await apiFetch("PATCH", `/api/class-log-template-fields/${id}`, { sortOrder });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/class-log-templates", selectedTemplateId, "fields"] });
    },
  });

  const selectedTemplate = templates.find(t => t.id === selectedTemplateId);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Class Log Form</CardTitle>
            <CardDescription>
              Build the form that instructors fill out after each class to record what was covered.
            </CardDescription>
          </div>
          <Button onClick={() => { setEditingTemplate(null); setTemplateName(""); setShowTemplateDialog(true); }} data-testid="button-add-template">
            <Plus className="w-4 h-4 mr-2" /> New Template
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
        ) : templates.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No class log templates yet</p>
            <p className="text-sm mt-1">Create a template to define what instructors log after each class.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {templates.map(t => (
                <div key={t.id} className="flex items-center gap-1">
                  <Button
                    variant={selectedTemplateId === t.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedTemplateId(t.id)}
                    data-testid={`button-select-template-${t.id}`}
                  >
                    {t.name}
                    {t.isActive === 1 && <Badge variant="secondary" className="ml-2 text-[10px]">Active</Badge>}
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => {
                    setEditingTemplate(t);
                    setTemplateName(t.name);
                    setShowTemplateDialog(true);
                  }} data-testid={`button-edit-template-${t.id}`}>
                    <Pencil className="w-3 h-3" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => {
                    if (confirm("Delete this template and all its fields?")) {
                      deleteTemplateMutation.mutate(t.id);
                    }
                  }} data-testid={`button-delete-template-${t.id}`}>
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </div>

            {selectedTemplate && (
              <div className="mt-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-lg">{selectedTemplate.name} — Fields</h3>
                  <div className="flex gap-2">
                    {selectedTemplate.isActive !== 1 && (
                      <Button variant="outline" size="sm" onClick={() => {
                        updateTemplateMutation.mutate({ id: selectedTemplate.id, data: { isActive: 1 } });
                      }} data-testid="button-activate-template">
                        Set as Active
                      </Button>
                    )}
                    <Button size="sm" onClick={() => {
                      setEditingField(null);
                      setFieldForm({ label: "", fieldType: "text", options: "", required: 0 });
                      setShowFieldDialog(true);
                    }} data-testid="button-add-field">
                      <Plus className="w-4 h-4 mr-1" /> Add Field
                    </Button>
                  </div>
                </div>

                {loadingFields ? (
                  <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin" /></div>
                ) : fields.length === 0 ? (
                  <div className="text-center py-6 text-muted-foreground border-2 border-dashed rounded-lg">
                    <p>No fields yet. Add fields to build your class log form.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {fields.map((field, idx) => (
                      <div key={field.id} className="flex items-center gap-3 p-3 border rounded-lg bg-card" data-testid={`row-field-${field.id}`}>
                        <div className="flex flex-col gap-0.5">
                          <Button variant="ghost" size="icon" className="h-5 w-5" disabled={idx === 0} onClick={() => {
                            if (idx > 0) {
                              moveFieldMutation.mutate({ id: field.id, sortOrder: fields[idx - 1].sortOrder });
                              moveFieldMutation.mutate({ id: fields[idx - 1].id, sortOrder: field.sortOrder });
                            }
                          }}>
                            <ChevronUp className="w-3 h-3" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-5 w-5" disabled={idx === fields.length - 1} onClick={() => {
                            if (idx < fields.length - 1) {
                              moveFieldMutation.mutate({ id: field.id, sortOrder: fields[idx + 1].sortOrder });
                              moveFieldMutation.mutate({ id: fields[idx + 1].id, sortOrder: field.sortOrder });
                            }
                          }}>
                            <ChevronDown className="w-3 h-3" />
                          </Button>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm">{field.label}</div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Badge variant="outline" className="text-[10px]">
                              {field.fieldType === "text" ? "Short Text" :
                               field.fieldType === "textarea" ? "Long Text" :
                               field.fieldType === "select" ? "Dropdown" :
                               field.fieldType === "checkbox" ? "Checkbox" : field.fieldType}
                            </Badge>
                            {field.required === 1 && <Badge variant="secondary" className="text-[10px]">Required</Badge>}
                            {field.fieldType === "select" && field.options && (
                              <span className="truncate">Options: {field.options}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => {
                            setEditingField(field);
                            setFieldForm({
                              label: field.label,
                              fieldType: field.fieldType,
                              options: field.options || "",
                              required: field.required,
                            });
                            setShowFieldDialog(true);
                          }} data-testid={`button-edit-field-${field.id}`}>
                            <Pencil className="w-3 h-3" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => {
                            deleteFieldMutation.mutate(field.id);
                          }} data-testid={`button-delete-field-${field.id}`}>
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {fields.length > 0 && (
                  <div className="mt-6 p-4 border rounded-lg bg-muted/30">
                    <h4 className="font-medium mb-3 text-sm">Form Preview</h4>
                    <div className="space-y-3">
                      {fields.map(field => (
                        <div key={field.id}>
                          <Label className="text-sm">{field.label} {field.required === 1 && <span className="text-destructive">*</span>}</Label>
                          {field.fieldType === "text" && <Input disabled placeholder={`Enter ${field.label.toLowerCase()}...`} className="mt-1" />}
                          {field.fieldType === "textarea" && <Textarea disabled placeholder={`Enter ${field.label.toLowerCase()}...`} className="mt-1" />}
                          {field.fieldType === "select" && (
                            <Select disabled>
                              <SelectTrigger className="mt-1"><SelectValue placeholder="Select..." /></SelectTrigger>
                              <SelectContent>
                                {field.options?.split(",").map((opt: string, i: number) => (
                                  <SelectItem key={i} value={opt.trim()}>{opt.trim()}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                          {field.fieldType === "checkbox" && (
                            <div className="flex items-center gap-2 mt-1">
                              <input type="checkbox" disabled className="h-4 w-4" />
                              <span className="text-sm text-muted-foreground">Yes / No</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>

      <Dialog open={showTemplateDialog} onOpenChange={(open) => { setShowTemplateDialog(open); if (!open) { setEditingTemplate(null); setTemplateName(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTemplate ? "Edit Template" : "New Class Log Template"}</DialogTitle>
            <DialogDescription>{editingTemplate ? "Update the template name." : "Give your class log template a name."}</DialogDescription>
          </DialogHeader>
          <div>
            <Label>Template Name *</Label>
            <Input value={templateName} onChange={e => setTemplateName(e.target.value)} placeholder="e.g. Standard Class Log" data-testid="input-template-name" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTemplateDialog(false)}>Cancel</Button>
            <Button onClick={() => {
              if (!templateName.trim()) { toast({ title: "Name required", variant: "destructive" }); return; }
              if (editingTemplate) {
                updateTemplateMutation.mutate({ id: editingTemplate.id, data: { name: templateName } });
              } else {
                createTemplateMutation.mutate({ name: templateName });
              }
            }} disabled={createTemplateMutation.isPending || updateTemplateMutation.isPending} data-testid="button-save-template">
              {(createTemplateMutation.isPending || updateTemplateMutation.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingTemplate ? "Save" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showFieldDialog} onOpenChange={(open) => { setShowFieldDialog(open); if (!open) { setEditingField(null); setFieldForm({ label: "", fieldType: "text", options: "", required: 0 }); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingField ? "Edit Field" : "Add Field"}</DialogTitle>
            <DialogDescription>Configure the field that instructors will fill out.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Label *</Label>
              <Input value={fieldForm.label} onChange={e => setFieldForm(f => ({ ...f, label: e.target.value }))} placeholder="e.g. Techniques Covered" data-testid="input-field-label" />
            </div>
            <div>
              <Label>Field Type</Label>
              <Select value={fieldForm.fieldType} onValueChange={v => setFieldForm(f => ({ ...f, fieldType: v }))}>
                <SelectTrigger data-testid="select-field-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="text">Short Text</SelectItem>
                  <SelectItem value="textarea">Long Text</SelectItem>
                  <SelectItem value="select">Dropdown</SelectItem>
                  <SelectItem value="checkbox">Checkbox</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {fieldForm.fieldType === "select" && (
              <div>
                <Label>Options (comma-separated)</Label>
                <Input value={fieldForm.options} onChange={e => setFieldForm(f => ({ ...f, options: e.target.value }))} placeholder="e.g. Striking, Grappling, Kata, Sparring" data-testid="input-field-options" />
              </div>
            )}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={fieldForm.required === 1}
                onChange={e => setFieldForm(f => ({ ...f, required: e.target.checked ? 1 : 0 }))}
                className="h-4 w-4"
                data-testid="checkbox-field-required"
              />
              <Label className="text-sm">Required field</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowFieldDialog(false)}>Cancel</Button>
            <Button onClick={() => {
              if (!fieldForm.label.trim()) { toast({ title: "Label required", variant: "destructive" }); return; }
              const data = { ...fieldForm, sortOrder: editingField?.sortOrder ?? fields.length };
              if (editingField) {
                updateFieldMutation.mutate({ id: editingField.id, data });
              } else {
                createFieldMutation.mutate(data);
              }
            }} disabled={createFieldMutation.isPending || updateFieldMutation.isPending} data-testid="button-save-field">
              {(createFieldMutation.isPending || updateFieldMutation.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingField ? "Save" : "Add Field"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function SubmittedLogsTab() {
  const { toast } = useToast();
  const [classFilter, setClassFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedEntry, setExpandedEntry] = useState<string | null>(null);

  const apiFetch = async (url: string) => {
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) throw new Error("Request failed");
    return res.json();
  };

  const { data: entries = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/class-log-entries"],
    queryFn: () => apiFetch("/api/class-log-entries"),
  });

  const { data: classes = [] } = useQuery<any[]>({
    queryKey: ["/api/classes"],
    queryFn: () => apiFetch("/api/classes"),
  });

  const { data: templateData } = useQuery<{ templates: any[]; fieldsMap: Record<string, any[]> }>({
    queryKey: ["/api/class-log-templates-with-fields"],
    queryFn: async () => {
      const templates = await apiFetch("/api/class-log-templates");
      const fieldsMap: Record<string, any[]> = {};
      for (const t of templates) {
        fieldsMap[t.id] = await apiFetch(`/api/class-log-templates/${t.id}/fields`);
      }
      return { templates, fieldsMap };
    },
  });

  const getClassName = (classId: string) => {
    const cls = classes.find((c: any) => c.id === classId);
    return cls ? cls.name : classId;
  };

  const getFieldsForTemplate = (templateId: string | null) => {
    if (!templateId || !templateData?.fieldsMap[templateId]) return [];
    return templateData.fieldsMap[templateId];
  };

  const uniqueClasses = Array.from(new Set(entries.map((e: any) => e.classId)));

  const filteredEntries = entries
    .filter((e: any) => !classFilter || e.classId === classFilter)
    .filter((e: any) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const className = getClassName(e.classId).toLowerCase();
      const instructor = (e.instructorName || '').toLowerCase();
      const notes = (e.notes || '').toLowerCase();
      return className.includes(q) || instructor.includes(q) || notes.includes(q);
    })
    .sort((a: any, b: any) => {
      const dateA = a.submittedAt || a.sessionDate;
      const dateB = b.submittedAt || b.sessionDate;
      return new Date(dateB).getTime() - new Date(dateA).getTime();
    });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Submitted Class Logs</CardTitle>
          <CardDescription>
            Browse all class logs submitted by instructors and staff.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col sm:flex-row gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by class, instructor, or notes..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-8"
              data-testid="input-search-logs"
            />
          </div>
          <Select value={classFilter} onValueChange={v => setClassFilter(v === "all" ? "" : v)}>
            <SelectTrigger className="w-full sm:w-[200px]" data-testid="select-class-filter">
              <SelectValue placeholder="All Classes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Classes</SelectItem>
              {uniqueClasses.map(classId => (
                <SelectItem key={classId} value={classId}>{getClassName(classId)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
        ) : filteredEntries.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>{entries.length === 0 ? "No class logs have been submitted yet." : "No logs match your filters."}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredEntries.map((entry: any) => {
              const fields = getFieldsForTemplate(entry.templateId);
              let parsedValues: Record<string, string> = {};
              try { parsedValues = entry.fieldValues ? JSON.parse(entry.fieldValues) : {}; } catch {}
              const isExpanded = expandedEntry === entry.id;
              const hasFieldData = fields.length > 0 && Object.keys(parsedValues).length > 0;

              return (
                <div
                  key={entry.id}
                  className="border rounded-lg hover:bg-muted/20 transition-colors cursor-pointer"
                  onClick={() => setExpandedEntry(isExpanded ? null : entry.id)}
                  data-testid={`card-log-entry-${entry.id}`}
                >
                  <div className="flex items-center gap-3 p-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm">{getClassName(entry.classId)}</span>
                        <Badge variant="outline" className="text-[10px]">
                          <Calendar className="w-3 h-3 mr-1" />
                          {entry.sessionDate && format(new Date(entry.sessionDate + 'T00:00:00'), 'dd MMM yyyy')}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                        {entry.instructorName && (
                          <span>By: {entry.instructorName}</span>
                        )}
                        {entry.submittedAt && (
                          <span>Submitted: {format(new Date(entry.submittedAt), 'dd MMM yyyy HH:mm')}</span>
                        )}
                      </div>
                    </div>
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />}
                  </div>

                  {isExpanded && (
                    <div className="px-3 pb-3 border-t pt-3 space-y-2">
                      {hasFieldData && fields.map((field: any) => {
                        const val = parsedValues[field.id];
                        if (!val) return null;
                        return (
                          <div key={field.id} className="text-sm">
                            <span className="text-muted-foreground font-medium">{field.label}:</span>{' '}
                            <span>{field.fieldType === 'checkbox' ? (val === 'true' ? 'Yes' : 'No') : val}</span>
                          </div>
                        );
                      })}
                      {entry.notes && (
                        <div className="text-sm">
                          <span className="text-muted-foreground font-medium">Notes:</span>{' '}
                          <span className="whitespace-pre-wrap">{entry.notes}</span>
                        </div>
                      )}
                      {!hasFieldData && !entry.notes && (
                        <p className="text-sm text-muted-foreground italic">No details recorded.</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {filteredEntries.length > 0 && (
          <div className="mt-3 text-xs text-muted-foreground text-right">
            Showing {filteredEntries.length} of {entries.length} log{entries.length !== 1 ? 's' : ''}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface TimesheetData {
  id: string;
  title: string;
  weekStarting: string;
  status: string;
  publishedAt: string | null;
  createdAt: string | null;
}

interface TimesheetEntryData {
  id: string;
  timesheetId: string;
  instructorId: string;
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes: number | null;
  hourlyRatePence: number | null;
  status: string;
  role: string | null;
  location: string | null;
  notes: string | null;
}

const INSTRUCTOR_ROLES = [
  "Lead Instructor",
  "Assistant Instructor",
  "Trainee Instructor",
  "Cover Instructor",
  "Front Desk",
  "Admin",
];

function TimesheetsTab({ instructors }: { instructors: Instructor[] }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: locationsList = [] } = useQuery<{ id: string; name: string }[]>({
    queryKey: ['/api/locations'],
  });
  const [selectedSheet, setSelectedSheet] = useState<TimesheetData | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEntryDialog, setShowEntryDialog] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimesheetEntryData | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newWeekStarting, setNewWeekStarting] = useState("");
  const [entryForm, setEntryForm] = useState({
    instructorId: "",
    date: "",
    startTime: "09:00",
    endTime: "17:00",
    breakMinutes: 0,
    hourlyRate: "",
    role: "",
    location: "",
    notes: "",
  });

  const apiFetch = async (method: string, url: string, body?: any) => {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error("Request failed");
    return res.json();
  };

  const { data: sheets = [], isLoading } = useQuery<TimesheetData[]>({
    queryKey: ["/api/timesheets"],
    queryFn: async () => {
      const res = await fetch("/api/timesheets", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: entries = [], isLoading: loadingEntries } = useQuery<TimesheetEntryData[]>({
    queryKey: ["/api/timesheets", selectedSheet?.id, "entries"],
    enabled: !!selectedSheet,
    queryFn: async () => {
      const res = await fetch(`/api/timesheets/${selectedSheet!.id}/entries`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const createSheet = async () => {
    if (!newTitle || !newWeekStarting) return;
    try {
      const sheet = await apiFetch("POST", "/api/timesheets", { title: newTitle, weekStarting: newWeekStarting });
      queryClient.invalidateQueries({ queryKey: ["/api/timesheets"] });
      setSelectedSheet(sheet);
      setShowCreateDialog(false);
      setNewTitle("");
      setNewWeekStarting("");
      toast({ title: "Timesheet created" });
    } catch { toast({ title: "Error", description: "Failed to create timesheet", variant: "destructive" }); }
  };

  const deleteSheet = async (id: string) => {
    try {
      await apiFetch("DELETE", `/api/timesheets/${id}`);
      queryClient.invalidateQueries({ queryKey: ["/api/timesheets"] });
      if (selectedSheet?.id === id) setSelectedSheet(null);
      toast({ title: "Timesheet deleted" });
    } catch { toast({ title: "Error", description: "Failed to delete", variant: "destructive" }); }
  };

  const publishSheet = async (id: string) => {
    try {
      const sheet = await apiFetch("POST", `/api/timesheets/${id}/publish`);
      queryClient.invalidateQueries({ queryKey: ["/api/timesheets"] });
      setSelectedSheet(sheet);
      toast({ title: "Timesheet published", description: "Instructors can now see this timesheet" });
    } catch { toast({ title: "Error", description: "Failed to publish", variant: "destructive" }); }
  };

  const unpublishSheet = async (id: string) => {
    try {
      const sheet = await apiFetch("POST", `/api/timesheets/${id}/unpublish`);
      queryClient.invalidateQueries({ queryKey: ["/api/timesheets"] });
      setSelectedSheet(sheet);
      toast({ title: "Timesheet unpublished" });
    } catch { toast({ title: "Error", description: "Failed to unpublish", variant: "destructive" }); }
  };

  const saveEntry = async () => {
    if (!selectedSheet || !entryForm.instructorId || !entryForm.date || !entryForm.startTime || !entryForm.endTime) return;
    try {
      const hourlyRatePence = entryForm.hourlyRate ? Math.round(parseFloat(entryForm.hourlyRate) * 100) : null;
      const payload = { ...entryForm, hourlyRatePence, hourlyRate: undefined };
      if (editingEntry) {
        await apiFetch("PATCH", `/api/timesheet-entries/${editingEntry.id}`, payload);
      } else {
        await apiFetch("POST", `/api/timesheets/${selectedSheet.id}/entries`, payload);
      }
      queryClient.invalidateQueries({ queryKey: ["/api/timesheets", selectedSheet.id, "entries"] });
      setShowEntryDialog(false);
      setEditingEntry(null);
      resetEntryForm();
      toast({ title: editingEntry ? "Shift updated" : "Shift added" });
    } catch { toast({ title: "Error", description: "Failed to save shift", variant: "destructive" }); }
  };

  const deleteEntry = async (id: string) => {
    try {
      await apiFetch("DELETE", `/api/timesheet-entries/${id}`);
      queryClient.invalidateQueries({ queryKey: ["/api/timesheets", selectedSheet?.id, "entries"] });
      toast({ title: "Shift removed" });
    } catch { toast({ title: "Error", variant: "destructive" }); }
  };

  const resetEntryForm = () => {
    setEntryForm({ instructorId: "", date: "", startTime: "09:00", endTime: "17:00", breakMinutes: 0, hourlyRate: "", role: "", location: "", notes: "" });
  };

  const openEditEntry = (entry: TimesheetEntryData) => {
    setEditingEntry(entry);
    setEntryForm({
      instructorId: entry.instructorId,
      date: entry.date,
      startTime: entry.startTime,
      endTime: entry.endTime,
      breakMinutes: entry.breakMinutes || 0,
      hourlyRate: entry.hourlyRatePence ? (entry.hourlyRatePence / 100).toFixed(2) : "",
      role: entry.role || "",
      location: entry.location || "",
      notes: entry.notes || "",
    });
    setShowEntryDialog(true);
  };

  const approveEntry = async (id: string) => {
    try {
      await apiFetch("POST", `/api/timesheet-entries/${id}/approve`);
      queryClient.invalidateQueries({ queryKey: ["/api/timesheets", selectedSheet?.id, "entries"] });
      toast({ title: "Entry approved", description: "Finance transaction created if hourly rate was set" });
    } catch { toast({ title: "Error", description: "Failed to approve", variant: "destructive" }); }
  };

  const denyEntry = async (id: string) => {
    try {
      await apiFetch("POST", `/api/timesheet-entries/${id}/deny`);
      queryClient.invalidateQueries({ queryKey: ["/api/timesheets", selectedSheet?.id, "entries"] });
      toast({ title: "Entry denied" });
    } catch { toast({ title: "Error", description: "Failed to deny", variant: "destructive" }); }
  };

  const getInstructorName = (id: string) => {
    const inst = instructors.find(i => i.id === id);
    return inst ? `${inst.firstName || ''} ${inst.lastName || ''}`.trim() || inst.email : 'Unknown';
  };

  const calcHours = (start: string, end: string, breakMins: number) => {
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    const totalMins = (eh * 60 + em) - (sh * 60 + sm) - breakMins;
    return Math.max(0, totalMins / 60).toFixed(1);
  };

  const groupedEntries = entries.reduce((acc, entry) => {
    const name = getInstructorName(entry.instructorId);
    if (!acc[name]) acc[name] = [];
    acc[name].push(entry);
    return acc;
  }, {} as Record<string, TimesheetEntryData[]>);

  if (selectedSheet) {
    const totalHours = entries.reduce((sum, e) => sum + parseFloat(calcHours(e.startTime, e.endTime, e.breakMinutes || 0)), 0);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => setSelectedSheet(null)} data-testid="button-back-timesheets">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h2 className="text-lg font-semibold">{selectedSheet.title}</h2>
              <p className="text-sm text-muted-foreground">Week starting: {selectedSheet.weekStarting}</p>
            </div>
            <Badge variant={selectedSheet.status === 'published' ? 'default' : 'secondary'}>
              {selectedSheet.status === 'published' ? 'Published' : 'Draft'}
            </Badge>
          </div>
          <div className="flex gap-2">
            {selectedSheet.status === 'draft' ? (
              <Button onClick={() => publishSheet(selectedSheet.id)} data-testid="button-publish-timesheet">
                <Send className="w-4 h-4 mr-2" />
                Publish
              </Button>
            ) : (
              <Button variant="outline" onClick={() => unpublishSheet(selectedSheet.id)} data-testid="button-unpublish-timesheet">
                Unpublish
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Shifts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{entries.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Hours</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalHours.toFixed(1)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Staff Members</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{Object.keys(groupedEntries).length}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Shifts</CardTitle>
            <Button size="sm" onClick={() => { resetEntryForm(); setEditingEntry(null); setShowEntryDialog(true); }} data-testid="button-add-shift">
              <Plus className="w-4 h-4 mr-2" />
              Add Shift
            </Button>
          </CardHeader>
          <CardContent>
            {loadingEntries ? (
              <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
            ) : entries.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Calendar className="w-10 h-10 mx-auto mb-3 opacity-50" />
                <p>No shifts added yet. Click "Add Shift" to get started.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {Object.entries(groupedEntries).sort(([a], [b]) => a.localeCompare(b)).map(([name, instrEntries]) => {
                  const instrHours = instrEntries.reduce((s, e) => s + parseFloat(calcHours(e.startTime, e.endTime, e.breakMinutes || 0)), 0);
                  return (
                    <div key={name}>
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-semibold text-sm">{name}</h3>
                        <span className="text-xs text-muted-foreground">{instrHours.toFixed(1)} hrs total</span>
                      </div>
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Date</TableHead>
                              <TableHead>Start</TableHead>
                              <TableHead>End</TableHead>
                              <TableHead>Break</TableHead>
                              <TableHead>Hours</TableHead>
                              <TableHead>Rate</TableHead>
                              <TableHead>Earnings</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead className="hidden sm:table-cell">Role</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {instrEntries.map(entry => {
                              const hrs = parseFloat(calcHours(entry.startTime, entry.endTime, entry.breakMinutes || 0));
                              const earnings = entry.hourlyRatePence ? (hrs * entry.hourlyRatePence / 100).toFixed(2) : '-';
                              const statusLabel = entry.status === 'approved' ? 'Approved' : entry.status === 'denied' ? 'Denied' : entry.status === 'submitted' ? 'Submitted' : 'Pending';
                              const statusColour = entry.status === 'approved' ? 'default' : entry.status === 'denied' ? 'destructive' : entry.status === 'submitted' ? 'secondary' : 'outline';
                              return (
                                <TableRow key={entry.id}>
                                  <TableCell className="font-medium">{entry.date}</TableCell>
                                  <TableCell>{entry.startTime}</TableCell>
                                  <TableCell>{entry.endTime}</TableCell>
                                  <TableCell>{entry.breakMinutes || 0}m</TableCell>
                                  <TableCell>{hrs.toFixed(1)}h</TableCell>
                                  <TableCell>{entry.hourlyRatePence ? `£${(entry.hourlyRatePence / 100).toFixed(2)}` : '-'}</TableCell>
                                  <TableCell className={earnings !== '-' ? 'text-green-600 font-medium' : ''}>{earnings !== '-' ? `£${earnings}` : '-'}</TableCell>
                                  <TableCell><Badge variant={statusColour as any}>{statusLabel}</Badge></TableCell>
                                  <TableCell className="hidden sm:table-cell">{entry.role || '-'}</TableCell>
                                  <TableCell className="text-right">
                                    <div className="flex gap-1 justify-end">
                                      {entry.status === 'submitted' && (
                                        <>
                                          <Button variant="default" size="sm" className="h-7 text-xs" onClick={() => approveEntry(entry.id)} data-testid={`button-approve-entry-${entry.id}`}>
                                            <Check className="w-3 h-3 mr-1" /> Approve
                                          </Button>
                                          <Button variant="destructive" size="sm" className="h-7 text-xs" onClick={() => denyEntry(entry.id)} data-testid={`button-deny-entry-${entry.id}`}>
                                            <X className="w-3 h-3 mr-1" /> Deny
                                          </Button>
                                        </>
                                      )}
                                      <Button variant="ghost" size="icon" onClick={() => openEditEntry(entry)} data-testid={`button-edit-entry-${entry.id}`}>
                                        <Pencil className="w-4 h-4" />
                                      </Button>
                                      <Button variant="ghost" size="icon" onClick={() => deleteEntry(entry.id)} data-testid={`button-delete-entry-${entry.id}`}>
                                        <Trash2 className="w-4 h-4 text-red-500" />
                                      </Button>
                                    </div>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Dialog open={showEntryDialog} onOpenChange={(open) => { setShowEntryDialog(open); if (!open) setEditingEntry(null); }}>
          <DialogContent className="w-[95vw] sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingEntry ? 'Edit Shift' : 'Add Shift'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Instructor</Label>
                <Select value={entryForm.instructorId} onValueChange={v => setEntryForm(f => ({ ...f, instructorId: v }))}>
                  <SelectTrigger data-testid="select-entry-instructor"><SelectValue placeholder="Select instructor" /></SelectTrigger>
                  <SelectContent>
                    {instructors.filter(i => i.isActive === 1).map(i => (
                      <SelectItem key={i.id} value={i.id}>{i.firstName} {i.lastName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Date</Label>
                <Input type="date" value={entryForm.date} onChange={e => setEntryForm(f => ({ ...f, date: e.target.value }))} data-testid="input-entry-date" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Start Time</Label>
                  <Input type="time" value={entryForm.startTime} onChange={e => setEntryForm(f => ({ ...f, startTime: e.target.value }))} data-testid="input-entry-start" />
                </div>
                <div>
                  <Label>End Time</Label>
                  <Input type="time" value={entryForm.endTime} onChange={e => setEntryForm(f => ({ ...f, endTime: e.target.value }))} data-testid="input-entry-end" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Break (minutes)</Label>
                  <Input type="number" min={0} value={entryForm.breakMinutes} onChange={e => setEntryForm(f => ({ ...f, breakMinutes: parseInt(e.target.value) || 0 }))} data-testid="input-entry-break" />
                </div>
                <div>
                  <Label>Hourly Rate (£)</Label>
                  <Input type="number" min={0} step="0.01" value={entryForm.hourlyRate} onChange={e => setEntryForm(f => ({ ...f, hourlyRate: e.target.value }))} placeholder="e.g. 15.00" data-testid="input-entry-rate" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Role (optional)</Label>
                  <Select value={entryForm.role} onValueChange={v => setEntryForm(f => ({ ...f, role: v === "__none__" ? "" : v }))}>
                    <SelectTrigger data-testid="select-entry-role"><SelectValue placeholder="Select role" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {INSTRUCTOR_ROLES.map(r => (
                        <SelectItem key={r} value={r}>{r}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Location (optional)</Label>
                  <Select value={entryForm.location} onValueChange={v => setEntryForm(f => ({ ...f, location: v === "__none__" ? "" : v }))}>
                    <SelectTrigger data-testid="select-entry-location"><SelectValue placeholder="Select location" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {locationsList.map(l => (
                        <SelectItem key={l.id} value={l.name}>{l.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Notes (optional)</Label>
                <Textarea value={entryForm.notes} onChange={e => setEntryForm(f => ({ ...f, notes: e.target.value }))} placeholder="Any additional notes" data-testid="input-entry-notes" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setShowEntryDialog(false); setEditingEntry(null); }}>Cancel</Button>
              <Button onClick={saveEntry} data-testid="button-save-entry">{editingEntry ? 'Update' : 'Add'} Shift</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Timesheets</CardTitle>
          <CardDescription>Create and manage staff timesheets, then publish them to the instructor portal</CardDescription>
        </div>
        <Button onClick={() => setShowCreateDialog(true)} data-testid="button-create-timesheet">
          <Plus className="w-4 h-4 mr-2" />
          New Timesheet
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
        ) : sheets.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No timesheets yet. Create your first timesheet to start scheduling shifts.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sheets.map(sheet => (
              <div key={sheet.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 cursor-pointer" onClick={() => setSelectedSheet(sheet)} data-testid={`timesheet-row-${sheet.id}`}>
                <div className="flex items-center gap-3">
                  <Calendar className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <div className="font-medium">{sheet.title}</div>
                    <div className="text-sm text-muted-foreground">Week starting: {sheet.weekStarting}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={sheet.status === 'published' ? 'default' : 'secondary'}>
                    {sheet.status === 'published' ? 'Published' : 'Draft'}
                  </Badge>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon" onClick={e => e.stopPropagation()} data-testid={`button-delete-timesheet-${sheet.id}`}>
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete Timesheet</AlertDialogTitle>
                        <AlertDialogDescription>This will permanently delete this timesheet and all its shifts. This cannot be undone.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => deleteSheet(sheet.id)}>Delete</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Timesheet</DialogTitle>
            <DialogDescription>Create a timesheet for a specific week</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Title</Label>
              <Input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="e.g. Week 10 - March 2026" data-testid="input-timesheet-title" />
            </div>
            <div>
              <Label>Week Starting (Monday)</Label>
              <Input type="date" value={newWeekStarting} onChange={e => setNewWeekStarting(e.target.value)} data-testid="input-timesheet-week" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button onClick={createSheet} disabled={!newTitle || !newWeekStarting} data-testid="button-save-timesheet">Create Timesheet</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
