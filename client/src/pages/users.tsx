import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { Plus, MoreVertical, Pencil, Trash, Users as UsersIcon, Mail, Phone, Loader2, Shield, Check, X, RotateCcw, Key, Copy, CheckCircle, ArrowLeft, Send } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { useStore } from "@/lib/store";
import { useRoleLabels } from "@/hooks/use-role-labels";
import { 
  ROLE_LABELS, 
  ROLE_DESCRIPTIONS, 
  ROLE_PERMISSIONS, 
  PERMISSION_LABELS,
  type StaffRole,
  type Permission
} from "@/lib/permissions";

interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: string;
  status: string;
  createdAt: string;
  locations: string[];
  permissions: string[] | null;
}

const ROLES: { value: StaffRole; label: string; description: string }[] = [
  { value: "owner", label: ROLE_LABELS.owner, description: ROLE_DESCRIPTIONS.owner },
  { value: "admin", label: ROLE_LABELS.admin, description: ROLE_DESCRIPTIONS.admin },
  { value: "instructor", label: ROLE_LABELS.instructor, description: ROLE_DESCRIPTIONS.instructor },
  { value: "assistant", label: ROLE_LABELS.assistant, description: ROLE_DESCRIPTIONS.assistant },
  { value: "staff", label: ROLE_LABELS.staff, description: ROLE_DESCRIPTIONS.staff },
];

const ALL_PERMISSIONS: Permission[] = [
  'view_dashboard',
  'view_students',
  'manage_students',
  'view_classes',
  'manage_classes',
  'view_attendance',
  'take_attendance',
  'view_schools',
  'manage_schools',
  'view_staff',
  'manage_staff',
  'view_settings',
  'manage_integrations',
];

export default function UsersPage() {
  const { locations } = useStore();
  const { toast } = useToast();
  const { labelsMap, getDisplayName } = useRoleLabels();
  
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [filterLocation, setFilterLocation] = useState<string>("all");
  const [filterRole, setFilterRole] = useState<string>("all");
  const [credentialsDialog, setCredentialsDialog] = useState<{ open: boolean; email: string; password: string }>({ open: false, email: '', password: '' });
  const [creatingAccount, setCreatingAccount] = useState<string | null>(null);
  const [copied, setCopied] = useState<'email' | 'password' | 'both' | null>(null);
  const [sendInvite, setSendInvite] = useState(true);
  const [inviteLinkDialog, setInviteLinkDialog] = useState<{ open: boolean; url: string; email: string }>({ open: false, url: "", email: "" });
  const [sendingAppInvite, setSendingAppInvite] = useState<string | null>(null);
  const [appInvites, setAppInvites] = useState<any[]>([]);
  const [showInvites, setShowInvites] = useState(false);
  const [loadingInvites, setLoadingInvites] = useState(false);
  const [actioningInvite, setActioningInvite] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    role: "staff",
    status: "active",
    locations: [] as string[],
    permissions: ROLE_PERMISSIONS.staff as string[],
  });

  useEffect(() => {
    fetchUsers();
  }, [filterLocation]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const url = filterLocation && filterLocation !== "all" 
        ? `/api/staff?locationId=${filterLocation}`
        : '/api/staff';
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setUsers(data);
      }
    } catch (error) {
      console.error('Failed to fetch users:', error);
      toast({
        title: "Error",
        description: "Failed to load users",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (user?: User) => {
    if (user) {
      setEditingUser(user);
      const rolePermissions = ROLE_PERMISSIONS[user.role as StaffRole] || [];
      setFormData({
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone || "",
        role: user.role,
        status: user.status,
        locations: user.locations,
        permissions: user.permissions || rolePermissions,
      });
    } else {
      setEditingUser(null);
      setFormData({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        role: "staff",
        status: "active",
        locations: [],
        permissions: [...ROLE_PERMISSIONS.staff],
      });
      setSendInvite(true);
    }
    setIsDialogOpen(true);
  };

  const handleRoleChange = (newRole: string) => {
    const rolePermissions = ROLE_PERMISSIONS[newRole as StaffRole] || [];
    setFormData(prev => ({
      ...prev,
      role: newRole,
      permissions: [...rolePermissions],
    }));
  };

  const togglePermission = (permission: string) => {
    setFormData(prev => ({
      ...prev,
      permissions: prev.permissions.includes(permission)
        ? prev.permissions.filter(p => p !== permission)
        : [...prev.permissions, permission],
    }));
  };

  const resetToRoleDefaults = () => {
    const rolePermissions = ROLE_PERMISSIONS[formData.role as StaffRole] || [];
    setFormData(prev => ({
      ...prev,
      permissions: [...rolePermissions],
    }));
  };

  const handleSave = async () => {
    if (!formData.firstName || !formData.lastName || !formData.email) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    if (formData.locations.length === 0) {
      toast({
        title: "Missing Location",
        description: "Please assign at least one location.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const userData = {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        phone: formData.phone || null,
        role: formData.role,
        status: formData.status,
        locations: formData.locations,
        permissions: formData.permissions,
      };

      const response = await fetch(
        editingUser ? `/api/staff/${editingUser.id}` : '/api/staff',
        {
          method: editingUser ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(userData),
        }
      );

      if (response.ok) {
        const newStaff = await response.json();
        await fetchUsers();

        if (!editingUser && sendInvite) {
          if (!newStaff.id) {
            setIsDialogOpen(false);
            toast({
              title: "User Added (Invite Failed)",
              description: `${formData.firstName} was added but the invite couldn't be sent automatically. Use "Send Invite" from the menu.`,
              variant: "destructive",
            });
            return;
          }
        }

        if (!editingUser && sendInvite && newStaff.id) {
          try {
            const accountRes = await fetch(`/api/staff/${newStaff.id}/create-account`, {
              method: 'POST',
            });
            if (accountRes.ok) {
              const accountData = await accountRes.json();
              setIsDialogOpen(false);
              setCredentialsDialog({
                open: true,
                email: accountData.email,
                password: accountData.tempPassword,
              });
              toast({
                title: "Invite Sent",
                description: accountData.emailSent 
                  ? `${formData.firstName} ${formData.lastName} has been invited and credentials emailed.`
                  : `${formData.firstName} ${formData.lastName} has been added. Share the credentials shown below.`,
              });
            } else {
              const errData = await accountRes.json().catch(() => ({}));
              setIsDialogOpen(false);
              toast({
                title: "User Added (Invite Failed)",
                description: errData.message || `${formData.firstName} was added but the login account couldn't be created. Use "Send Invite" from the menu to try again.`,
                variant: "destructive",
              });
            }
          } catch {
            setIsDialogOpen(false);
            toast({
              title: "User Added (Invite Failed)",
              description: `${formData.firstName} was added but the invite couldn't be sent. Use "Send Invite" from the menu to try again.`,
              variant: "destructive",
            });
          }
        } else {
          setIsDialogOpen(false);
          toast({
            title: editingUser ? "User Updated" : "User Added",
            description: `${formData.firstName} ${formData.lastName} has been ${editingUser ? 'updated' : 'added'}.`,
          });
        }
      } else {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to save');
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to save user.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (user: User) => {
    if (!confirm(`Are you sure you want to remove ${user.firstName} ${user.lastName}?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/staff/${user.id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        await fetchUsers();
        toast({
          title: "User Removed",
          description: `${user.firstName} ${user.lastName} has been removed.`,
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to remove user.",
        variant: "destructive",
      });
    }
  };

  const handleCreateAccount = async (user: User) => {
    setCreatingAccount(user.id);
    try {
      const response = await fetch(`/api/staff/${user.id}/create-account`, {
        method: 'POST',
      });

      if (response.ok) {
        const data = await response.json();
        setCredentialsDialog({
          open: true,
          email: data.email,
          password: data.tempPassword,
        });
        toast({
          title: "Account Created",
          description: `Login account created for ${user.firstName} ${user.lastName}`,
        });
      } else {
        const error = await response.json();
        toast({
          title: "Error",
          description: error.message || "Failed to create account",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create account",
        variant: "destructive",
      });
    } finally {
      setCreatingAccount(null);
    }
  };

  const handleResetPassword = async (user: User) => {
    if (!confirm(`Are you sure you want to reset the password for ${user.firstName} ${user.lastName}? A new password will be generated and emailed to them.`)) {
      return;
    }

    setCreatingAccount(user.id);
    try {
      const response = await fetch(`/api/staff/${user.id}/reset-password`, {
        method: 'POST',
      });

      if (response.ok) {
        const data = await response.json();
        setCredentialsDialog({
          open: true,
          email: data.email,
          password: data.tempPassword,
        });
        toast({
          title: "Password Reset",
          description: data.emailSent 
            ? `New password sent to ${user.email}` 
            : `Password reset for ${user.firstName} ${user.lastName}. Please share the new credentials.`,
        });
      } else {
        const error = await response.json();
        toast({
          title: "Error",
          description: error.message || "Failed to reset password",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to reset password",
        variant: "destructive",
      });
    } finally {
      setCreatingAccount(null);
    }
  };

  const fetchAppInvites = async () => {
    setLoadingInvites(true);
    try {
      const res = await fetch("/api/admin/instructor-app/invites");
      if (res.ok) setAppInvites(await res.json());
    } catch {}
    setLoadingInvites(false);
  };

  useEffect(() => {
    if (showInvites) fetchAppInvites();
  }, [showInvites]);

  const handleRevokeInvite = async (id: string) => {
    setActioningInvite(id);
    try {
      const res = await fetch(`/api/admin/instructor-app/invites/${id}/revoke`, { method: "POST" });
      if (res.ok) {
        toast({ title: "Invite Revoked", description: "The invite has been revoked." });
        fetchAppInvites();
      } else {
        toast({ title: "Error", description: "Failed to revoke invite", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Failed to revoke invite", variant: "destructive" });
    }
    setActioningInvite(null);
  };

  const handleResendInvite = async (id: string) => {
    setActioningInvite(id);
    try {
      const res = await fetch(`/api/admin/instructor-app/invites/${id}/resend`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setInviteLinkDialog({ open: true, url: data.inviteUrl, email: "" });
        toast({ title: "Invite Resent", description: "A new invite link has been generated and emailed." });
        fetchAppInvites();
      } else {
        const err = await res.json().catch(() => ({}));
        toast({ title: "Error", description: err.message || "Failed to resend invite", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Failed to resend invite", variant: "destructive" });
    }
    setActioningInvite(null);
  };

  const handleSendAppInvite = async (user: User) => {
    setSendingAppInvite(user.id);
    try {
      const response = await fetch("/api/admin/instructor-app/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          staffMemberId: user.id,
        }),
      });
      if (response.ok) {
        const data = await response.json();
        setInviteLinkDialog({ open: true, url: data.inviteUrl, email: user.email });
        toast({
          title: "Instructor App Invite Sent",
          description: `Invite link created for ${user.firstName} ${user.lastName}`,
        });
      } else {
        const err = await response.json().catch(() => ({}));
        toast({ title: "Error", description: err.message || "Failed to send invite", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Failed to send invite", variant: "destructive" });
    } finally {
      setSendingAppInvite(null);
    }
  };

  const copyToClipboard = async (text: string, type: 'email' | 'password' | 'both') => {
    await navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  };

  const copyAllCredentials = async () => {
    const text = `Email: ${credentialsDialog.email}\nPassword: ${credentialsDialog.password}`;
    await copyToClipboard(text, 'both');
  };

  const toggleLocationAssignment = (locationId: string) => {
    setFormData(prev => ({
      ...prev,
      locations: prev.locations.includes(locationId)
        ? prev.locations.filter(id => id !== locationId)
        : [...prev.locations, locationId],
    }));
  };

  const getLocationName = (locationId: string) => {
    const loc = locations.find(l => l.id === locationId);
    return loc?.name || locationId;
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case "owner": return "default";
      case "admin": return "default";
      case "instructor": return "secondary";
      case "assistant": return "outline";
      default: return "outline";
    }
  };

  const filteredUsers = users.filter(user => {
    if (filterRole && filterRole !== "all" && user.role !== filterRole) return false;
    return true;
  });

  return (
    <Layout>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
            <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">Staff Users</h1>
          </div>
          <p className="text-muted-foreground">Manage staff and administrators for each location</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpenDialog()} data-testid="button-add-user">
              <Send className="w-4 h-4 mr-2" />
              Invite User
            </Button>
          </DialogTrigger>
          <DialogContent className="w-[95vw] sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingUser ? "Edit User" : "Invite Team Member"}</DialogTitle>
              <DialogDescription>
                {editingUser ? "Update user details and location assignments." : "Add a new team member and send them login credentials."}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="firstName">First Name *</Label>
                  <Input
                    id="firstName"
                    value={formData.firstName}
                    onChange={(e) => setFormData(prev => ({ ...prev, firstName: e.target.value }))}
                    placeholder="John"
                    data-testid="input-user-firstname"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="lastName">Last Name *</Label>
                  <Input
                    id="lastName"
                    value={formData.lastName}
                    onChange={(e) => setFormData(prev => ({ ...prev, lastName: e.target.value }))}
                    placeholder="Smith"
                    data-testid="input-user-lastname"
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  placeholder="john@example.com"
                  data-testid="input-user-email"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                  placeholder="+1 234 567 8900"
                  data-testid="input-user-phone"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Role *</Label>
                  <Select
                    value={formData.role}
                    onValueChange={handleRoleChange}
                  >
                    <SelectTrigger data-testid="select-user-role">
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLES.map((role) => (
                        <SelectItem key={role.value} value={role.value}>
                          {role.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>Status</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, status: value }))}
                  >
                    <SelectTrigger data-testid="select-user-status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-2">
                    <Shield className="w-4 h-4" />
                    Permissions
                  </Label>
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    className="h-7 text-xs"
                    onClick={resetToRoleDefaults}
                  >
                    <RotateCcw className="w-3 h-3 mr-1" />
                    Reset to Role Defaults
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {ROLES.find(r => r.value === formData.role)?.description}
                </p>
                <div className="p-3 border rounded-md bg-muted/20 max-h-[200px] overflow-y-auto space-y-3">
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Dashboard & Views</p>
                    <div className="grid grid-cols-2 gap-2">
                      {['view_dashboard', 'view_students', 'view_classes', 'view_attendance', 'view_schools', 'view_staff', 'view_settings'].map((permission) => (
                        <div key={permission} className="flex items-center space-x-2">
                          <Checkbox
                            id={`perm-${permission}`}
                            checked={formData.permissions.includes(permission)}
                            onCheckedChange={() => togglePermission(permission)}
                          />
                          <label 
                            htmlFor={`perm-${permission}`}
                            className="text-xs cursor-pointer"
                          >
                            {PERMISSION_LABELS[permission as Permission]}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                  <Separator />
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Management Actions</p>
                    <div className="grid grid-cols-2 gap-2">
                      {['manage_students', 'manage_classes', 'take_attendance', 'manage_schools', 'manage_staff', 'manage_integrations'].map((permission) => (
                        <div key={permission} className="flex items-center space-x-2">
                          <Checkbox
                            id={`perm-${permission}`}
                            checked={formData.permissions.includes(permission)}
                            onCheckedChange={() => togglePermission(permission)}
                          />
                          <label 
                            htmlFor={`perm-${permission}`}
                            className="text-xs cursor-pointer"
                          >
                            {PERMISSION_LABELS[permission as Permission]}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <div className="grid gap-2">
                <Label>Assigned Locations *</Label>
                <div className="flex flex-wrap gap-2 p-3 border rounded-md bg-muted/20 min-h-[60px]">
                  {locations.map((loc) => (
                    <Badge
                      key={loc.id}
                      variant={formData.locations.includes(loc.id) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => toggleLocationAssignment(loc.id)}
                      data-testid={`badge-location-${loc.id}`}
                    >
                      {loc.name}
                    </Badge>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Click to toggle location assignments</p>
              </div>
              {!editingUser && (
                <div className="flex items-start gap-3 p-3 border rounded-md bg-muted/20">
                  <Checkbox
                    id="send-invite"
                    checked={sendInvite}
                    onCheckedChange={(checked) => setSendInvite(!!checked)}
                    data-testid="checkbox-send-invite"
                  />
                  <div className="grid gap-0.5 leading-none">
                    <label htmlFor="send-invite" className="text-sm font-medium cursor-pointer flex items-center gap-2">
                      <Send className="w-3.5 h-3.5" />
                      Send login invite
                    </label>
                    <p className="text-xs text-muted-foreground">
                      Create a login account and email credentials to this person
                    </p>
                  </div>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving} data-testid="button-save-user">
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {editingUser ? "Update" : sendInvite ? "Invite" : "Add"} User
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Label className="text-xs text-muted-foreground mb-1 block">Filter by Location</Label>
              <Select value={filterLocation} onValueChange={setFilterLocation}>
                <SelectTrigger data-testid="select-filter-location">
                  <SelectValue placeholder="All Locations" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Locations</SelectItem>
                  {locations.map((loc) => (
                    <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <Label className="text-xs text-muted-foreground mb-1 block">Filter by Role</Label>
              <Select value={filterRole} onValueChange={setFilterRole}>
                <SelectTrigger data-testid="select-filter-role">
                  <SelectValue placeholder="All Roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  {ROLES.map((role) => (
                    <SelectItem key={role.value} value={role.value}>{role.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UsersIcon className="w-5 h-5" />
            Staff Directory
          </CardTitle>
          <CardDescription>
            {filteredUsers.length} staff member{filteredUsers.length !== 1 ? 's' : ''} 
            {filterLocation && filterLocation !== "all" ? ` at ${getLocationName(filterLocation)}` : ''}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <UsersIcon className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p>No team members yet</p>
              <p className="text-sm">Invite your first team member to get started</p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-6 px-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden md:table-cell">Contact</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead className="hidden lg:table-cell">Locations</TableHead>
                    <TableHead className="hidden sm:table-cell">Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((user) => (
                    <TableRow key={user.id} data-testid={`row-user-${user.id}`}>
                      <TableCell className="font-medium">
                        {user.firstName} {user.lastName}
                        <div className="md:hidden text-xs text-muted-foreground mt-0.5">{user.email}</div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="flex flex-col gap-1 text-sm">
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <Mail className="w-3 h-3" />
                            {user.email}
                          </span>
                          {user.phone && (
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <Phone className="w-3 h-3" />
                              {user.phone}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Badge variant={getRoleBadgeVariant(user.role)} className="capitalize cursor-help">
                              {getDisplayName(user.role)}
                            </Badge>
                          </TooltipTrigger>
                          <TooltipContent side="right" className="max-w-[200px]">
                            <p className="font-medium mb-1">{getDisplayName(user.role)} Permissions</p>
                            <div className="text-xs space-y-0.5">
                              {ROLE_PERMISSIONS[user.role as StaffRole]?.slice(0, 6).map((perm) => (
                                <div key={perm} className="flex items-center gap-1">
                                  <Check className="w-3 h-3 text-green-500" />
                                  {PERMISSION_LABELS[perm]}
                                </div>
                              ))}
                              {(ROLE_PERMISSIONS[user.role as StaffRole]?.length || 0) > 6 && (
                                <div className="text-muted-foreground">
                                  +{(ROLE_PERMISSIONS[user.role as StaffRole]?.length || 0) - 6} more
                                </div>
                              )}
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <div className="flex flex-wrap gap-1">
                          {user.locations.slice(0, 2).map((locId) => (
                            <Badge key={locId} variant="outline" className="text-xs">
                              {getLocationName(locId)}
                            </Badge>
                          ))}
                          {user.locations.length > 2 && (
                            <Badge variant="outline" className="text-xs">
                              +{user.locations.length - 2}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <Badge variant={user.status === "active" ? "default" : "secondary"}>
                          {user.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" data-testid={`button-user-menu-${user.id}`}>
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleOpenDialog(user)}>
                              <Pencil className="w-4 h-4 mr-2" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => handleCreateAccount(user)}
                              disabled={creatingAccount === user.id}
                            >
                              {creatingAccount === user.id ? (
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              ) : (
                                <Send className="w-4 h-4 mr-2" />
                              )}
                              Send Invite
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => handleResetPassword(user)}
                              disabled={creatingAccount === user.id}
                            >
                              {creatingAccount === user.id ? (
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              ) : (
                                <Key className="w-4 h-4 mr-2" />
                              )}
                              Reset Password
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleSendAppInvite(user)}
                              disabled={sendingAppInvite === user.id}
                            >
                              {sendingAppInvite === user.id ? (
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              ) : (
                                <Mail className="w-4 h-4 mr-2" />
                              )}
                              Instructor App Invite
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => handleDelete(user)}
                            >
                              <Trash className="w-4 h-4 mr-2" />
                              Remove
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="cursor-pointer" onClick={() => setShowInvites(!showInvites)}>
          <CardTitle className="flex items-center gap-2 text-base">
            <Mail className="w-5 h-5" />
            Instructor App Invites
            <span className="text-sm font-normal text-muted-foreground ml-auto">
              {showInvites ? "Hide" : "Show"}
            </span>
          </CardTitle>
        </CardHeader>
        {showInvites && (
          <CardContent>
            {loadingInvites ? (
              <div className="flex justify-center py-6">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : appInvites.length === 0 ? (
              <p className="text-center text-muted-foreground py-4 text-sm">No invites sent yet. Use the dropdown menu on a staff member to send one.</p>
            ) : (
              <div className="space-y-3">
                {appInvites.map((inv: any) => (
                  <div key={inv.id} className="flex items-center justify-between border rounded-lg p-3" data-testid={`invite-row-${inv.id}`}>
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{inv.firstName} {inv.lastName}</p>
                      <p className="text-xs text-muted-foreground truncate">{inv.email}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          inv.status === "pending" ? "bg-yellow-100 text-yellow-700" :
                          inv.status === "accepted" ? "bg-green-100 text-green-700" :
                          "bg-red-100 text-red-700"
                        }`}>
                          {inv.status}
                        </span>
                        {inv.expiresAt && new Date(inv.expiresAt) < new Date() && inv.status === "pending" && (
                          <span className="text-xs text-red-500">Expired</span>
                        )}
                      </div>
                    </div>
                    {inv.status === "pending" && (
                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={actioningInvite === inv.id}
                          onClick={() => handleResendInvite(inv.id)}
                          data-testid={`button-resend-invite-${inv.id}`}
                        >
                          {actioningInvite === inv.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                          <span className="ml-1">Resend</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          disabled={actioningInvite === inv.id}
                          onClick={() => handleRevokeInvite(inv.id)}
                          data-testid={`button-revoke-invite-${inv.id}`}
                        >
                          <X className="w-3 h-3" />
                          <span className="ml-1">Revoke</span>
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        )}
      </Card>

      <Dialog open={credentialsDialog.open} onOpenChange={(open) => setCredentialsDialog(prev => ({ ...prev, open }))}>
        <DialogContent className="w-[95vw] sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Key className="w-5 h-5" />
              Login Credentials Created
            </DialogTitle>
            <DialogDescription>
              Share these login details with your staff member. They can use these to log in to the system.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Email</Label>
              <div className="flex items-center gap-2">
                <Input readOnly value={credentialsDialog.email} className="font-mono" data-testid="text-login-email" />
                <Button 
                  variant="outline" 
                  size="icon"
                  onClick={() => copyToClipboard(credentialsDialog.email, 'email')}
                  data-testid="button-copy-email"
                >
                  {copied === 'email' ? <CheckCircle className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Temporary Password</Label>
              <div className="flex items-center gap-2">
                <Input readOnly value={credentialsDialog.password} className="font-mono" data-testid="text-login-password" />
                <Button 
                  variant="outline" 
                  size="icon"
                  onClick={() => copyToClipboard(credentialsDialog.password, 'password')}
                  data-testid="button-copy-password"
                >
                  {copied === 'password' ? <CheckCircle className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              The staff member should change their password after first login for security.
            </p>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={copyAllCredentials} data-testid="button-copy-all">
              {copied === 'both' ? <CheckCircle className="w-4 h-4 mr-2 text-green-500" /> : <Copy className="w-4 h-4 mr-2" />}
              Copy All
            </Button>
            <Button onClick={() => setCredentialsDialog({ open: false, email: '', password: '' })} data-testid="button-close-credentials">
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={inviteLinkDialog.open} onOpenChange={(open) => !open && setInviteLinkDialog({ open: false, url: "", email: "" })}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Instructor App Invite</DialogTitle>
            <DialogDescription>
              An invite has been created for {inviteLinkDialog.email}. Share the link below or it will be emailed automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            <Label>Invite Link</Label>
            <div className="flex items-center gap-2">
              <Input readOnly value={inviteLinkDialog.url} className="font-mono text-xs" data-testid="text-invite-url" />
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  navigator.clipboard.writeText(inviteLinkDialog.url);
                  toast({ title: "Copied", description: "Invite link copied to clipboard" });
                }}
                data-testid="button-copy-invite-url"
              >
                <Copy className="w-4 h-4" />
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setInviteLinkDialog({ open: false, url: "", email: "" })} data-testid="button-close-invite-link">
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
