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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { Plus, MoreVertical, Pencil, Trash, Users as UsersIcon, Mail, Phone, Loader2, Shield, Check, X } from "lucide-react";
import { useStore } from "@/lib/store";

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
}

interface Permission {
  id: string;
  key: string;
  category: string;
  label: string;
  description: string | null;
  sortOrder: number;
}

interface PermissionsData {
  permissions: Permission[];
  grouped: Record<string, Permission[]>;
  roleDefaults: Record<string, Record<string, boolean>>;
}

const ROLES = [
  { value: "owner", label: "Owner" },
  { value: "admin", label: "Admin" },
  { value: "instructor", label: "Instructor" },
  { value: "assistant", label: "Assistant" },
  { value: "staff", label: "Staff" },
];

export default function UsersPage() {
  const { locations } = useStore();
  const { toast } = useToast();
  
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [filterLocation, setFilterLocation] = useState<string>("all");
  const [filterRole, setFilterRole] = useState<string>("all");
  const [activeTab, setActiveTab] = useState("details");

  const [permissionsData, setPermissionsData] = useState<PermissionsData | null>(null);
  const [userPermissions, setUserPermissions] = useState<Record<string, boolean>>({});
  const [permissionOverrides, setPermissionOverrides] = useState<Record<string, boolean | null>>({});

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    role: "staff",
    status: "active",
    locations: [] as string[],
  });

  useEffect(() => {
    fetchUsers();
    fetchPermissions();
  }, [filterLocation]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const url = filterLocation && filterLocation !== "all" 
        ? `/api/users?locationId=${filterLocation}`
        : '/api/users';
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

  const fetchPermissions = async () => {
    try {
      const response = await fetch('/api/permissions');
      if (response.ok) {
        const data = await response.json();
        setPermissionsData(data);
      }
    } catch (error) {
      console.error('Failed to fetch permissions:', error);
    }
  };

  const fetchUserPermissions = async (userId: string) => {
    try {
      const response = await fetch(`/api/users/${userId}/permissions`);
      if (response.ok) {
        const data = await response.json();
        setUserPermissions(data.permissions);
      }
    } catch (error) {
      console.error('Failed to fetch user permissions:', error);
    }
  };

  const handleOpenDialog = async (user?: User) => {
    setActiveTab("details");
    setPermissionOverrides({});
    
    if (user) {
      setEditingUser(user);
      setFormData({
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone || "",
        role: user.role,
        status: user.status,
        locations: user.locations,
      });
      await fetchUserPermissions(user.id);
    } else {
      setEditingUser(null);
      setUserPermissions({});
      setFormData({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        role: "staff",
        status: "active",
        locations: [],
      });
    }
    setIsDialogOpen(true);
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
      };

      const response = await fetch(
        editingUser ? `/api/users/${editingUser.id}` : '/api/users',
        {
          method: editingUser ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(userData),
        }
      );

      if (!response.ok) throw new Error('Failed to save');
      
      const savedUser = await response.json();

      // Save permission overrides if any
      const overridesArray = Object.entries(permissionOverrides)
        .filter(([_, allowed]) => allowed !== null)
        .map(([permissionKey, allowed]) => ({ permissionKey, allowed: allowed as boolean }));

      if (overridesArray.length > 0) {
        await fetch(`/api/users/${savedUser.id}/permissions`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ overrides: overridesArray }),
        });
      }

      await fetchUsers();
      setIsDialogOpen(false);
      toast({
        title: editingUser ? "User Updated" : "User Added",
        description: `${formData.firstName} ${formData.lastName} has been ${editingUser ? 'updated' : 'added'}.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save user.",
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
      const response = await fetch(`/api/users/${user.id}`, {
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

  const getEffectivePermission = (permKey: string): boolean => {
    // Check for override first
    if (permissionOverrides[permKey] !== undefined && permissionOverrides[permKey] !== null) {
      return permissionOverrides[permKey] as boolean;
    }
    // For existing users, use their stored permissions
    if (editingUser && userPermissions[permKey] !== undefined) {
      return userPermissions[permKey];
    }
    // For new users or no stored permission, use role defaults
    return getRoleDefault(permKey);
  };

  const getRoleDefault = (permKey: string): boolean => {
    // Safe access with fallback to false for undefined permissions
    const rolePerms = permissionsData?.roleDefaults?.[formData.role];
    if (rolePerms && permKey in rolePerms) {
      return rolePerms[permKey];
    }
    return false;
  };

  const isOverridden = (permKey: string): boolean => {
    return permissionOverrides[permKey] !== undefined && permissionOverrides[permKey] !== null;
  };

  const togglePermission = (permKey: string) => {
    const currentValue = getEffectivePermission(permKey);
    const roleDefault = getRoleDefault(permKey);
    const newValue = !currentValue;
    
    // If toggling back to role default, remove the override
    if (newValue === roleDefault) {
      setPermissionOverrides(prev => {
        const updated = { ...prev };
        delete updated[permKey];
        return updated;
      });
    } else {
      setPermissionOverrides(prev => ({
        ...prev,
        [permKey]: newValue,
      }));
    }
  };

  const resetToRoleDefaults = () => {
    setPermissionOverrides({});
    toast({
      title: "Reset to Defaults",
      description: `Permissions reset to ${formData.role} role defaults.`,
    });
  };

  const filteredUsers = users.filter(user => {
    if (filterRole && filterRole !== "all" && user.role !== filterRole) return false;
    return true;
  });

  const categoryOrder = ["Dashboard", "Students", "Classes", "Attendance", "Schools", "Staff", "Settings", "Reports"];

  return (
    <Layout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Staff Users</h1>
          <p className="text-muted-foreground">Manage staff and administrators for each location</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpenDialog()} data-testid="button-add-user">
              <Plus className="w-4 h-4 mr-2" />
              Add User
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-[700px] max-h-[90vh]">
            <DialogHeader>
              <DialogTitle>{editingUser ? "Edit User" : "Add New User"}</DialogTitle>
              <DialogDescription>
                {editingUser ? "Update user details and permissions." : "Add a new staff member and set their access level."}
              </DialogDescription>
            </DialogHeader>
            
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="details">User Details</TabsTrigger>
                <TabsTrigger value="permissions" className="flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  Permissions
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="details" className="mt-4">
                <div className="grid gap-4">
                  <div className="grid grid-cols-2 gap-4">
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
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label>Role *</Label>
                      <Select
                        value={formData.role}
                        onValueChange={(value) => {
                          setFormData(prev => ({ ...prev, role: value }));
                          setPermissionOverrides({});
                        }}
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
                </div>
              </TabsContent>
              
              <TabsContent value="permissions" className="mt-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Access Control for {ROLES.find(r => r.value === formData.role)?.label || formData.role}</p>
                      <p className="text-xs text-muted-foreground">Toggle checkboxes to grant or remove access. Blue = custom override.</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={resetToRoleDefaults}>
                      Reset to Defaults
                    </Button>
                  </div>
                  
                  <ScrollArea className="h-[350px] pr-4">
                    {permissionsData && categoryOrder.map(category => {
                      const categoryPerms = permissionsData.grouped[category];
                      if (!categoryPerms || categoryPerms.length === 0) return null;
                      
                      return (
                        <div key={category} className="mb-4">
                          <h4 className="text-sm font-semibold mb-2 text-muted-foreground uppercase tracking-wide">{category}</h4>
                          <div className="space-y-2 pl-2">
                            {categoryPerms.map(perm => {
                              const isAllowed = getEffectivePermission(perm.key);
                              const hasOverride = isOverridden(perm.key);
                              
                              return (
                                <div
                                  key={perm.key}
                                  className={`flex items-center justify-between p-2 rounded-md border ${hasOverride ? 'border-blue-500 bg-blue-50 dark:bg-blue-950' : 'border-transparent'}`}
                                  data-testid={`permission-${perm.key}`}
                                >
                                  <div className="flex items-center gap-3">
                                    <Checkbox
                                      id={perm.key}
                                      checked={isAllowed}
                                      onCheckedChange={() => togglePermission(perm.key)}
                                      data-testid={`checkbox-${perm.key}`}
                                    />
                                    <div>
                                      <Label htmlFor={perm.key} className="text-sm font-medium cursor-pointer">
                                        {perm.label}
                                      </Label>
                                      {perm.description && (
                                        <p className="text-xs text-muted-foreground">{perm.description}</p>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {hasOverride && (
                                      <Badge variant="secondary" className="text-xs">
                                        Custom
                                      </Badge>
                                    )}
                                    {isAllowed ? (
                                      <Check className="w-4 h-4 text-green-600" />
                                    ) : (
                                      <X className="w-4 h-4 text-red-500" />
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </ScrollArea>
                </div>
              </TabsContent>
            </Tabs>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving} data-testid="button-save-user">
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {editingUser ? "Update" : "Add"} User
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="flex gap-4">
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
              <p>No staff members found</p>
              <p className="text-sm">Add your first user to get started</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Locations</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((user) => (
                  <TableRow key={user.id} data-testid={`row-user-${user.id}`}>
                    <TableCell className="font-medium">
                      {user.firstName} {user.lastName}
                    </TableCell>
                    <TableCell>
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
                      <Badge variant={getRoleBadgeVariant(user.role)} className="capitalize">
                        {user.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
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
                    <TableCell>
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
          )}
        </CardContent>
      </Card>
    </Layout>
  );
}
