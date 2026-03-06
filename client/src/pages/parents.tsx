import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { Plus, MoreVertical, Pencil, Trash, Users as UsersIcon, Mail, Phone, Loader2, UserPlus, Link2, Unlink, Search, Eye, Copy, ExternalLink, Info, ArrowLeft } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { useStore } from "@/lib/store";
import { usePermissions } from "@/hooks/use-permissions";
import { useAuth } from "@/hooks/use-auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface Parent {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  status: string | null;
  lastLogin: string | null;
  createdAt: string | null;
}

interface ParentStudent {
  id: string;
  parentId: string;
  studentId: string;
  relationship: string | null;
}

interface Student {
  id: string;
  firstName: string;
  lastName: string;
}

export default function ParentsPage() {
  const { toast } = useToast();
  const { can } = usePermissions();
  const { students } = useStore();
  const { user } = useAuth();
  
  const [parents, setParents] = useState<Parent[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingParent, setEditingParent] = useState<Parent | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [selectedParentForLink, setSelectedParentForLink] = useState<Parent | null>(null);
  const [parentStudentLinks, setParentStudentLinks] = useState<Record<string, ParentStudent[]>>({});
  const [selectedStudentToLink, setSelectedStudentToLink] = useState("");
  const [linkRelationship, setLinkRelationship] = useState("parent");

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    status: "active",
  });

  useEffect(() => {
    fetchParents();
  }, []);

  const fetchParents = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/parents');
      if (response.ok) {
        const data = await response.json();
        setParents(data);
        
        // Fetch student links for each parent
        for (const parent of data) {
          const linksRes = await fetch(`/api/parents/${parent.id}/students`);
          if (linksRes.ok) {
            const links = await linksRes.json();
            setParentStudentLinks(prev => ({ ...prev, [parent.id]: links }));
          }
        }
      }
    } catch (error) {
      console.error('Failed to fetch parents:', error);
      toast({
        title: "Error",
        description: "Failed to load parents",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (parent?: Parent) => {
    if (parent) {
      setEditingParent(parent);
      setFormData({
        firstName: parent.firstName || "",
        lastName: parent.lastName || "",
        email: parent.email,
        phone: parent.phone || "",
        password: "",
        status: parent.status || "active",
      });
    } else {
      setEditingParent(null);
      setFormData({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        password: "",
        status: "active",
      });
    }
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.email) {
      toast({
        title: "Error",
        description: "Email is required",
        variant: "destructive",
      });
      return;
    }
    
    if (!editingParent && !formData.password) {
      toast({
        title: "Error",
        description: "Password is required for new parents",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        email: formData.email,
        firstName: formData.firstName || null,
        lastName: formData.lastName || null,
        phone: formData.phone || null,
        status: formData.status,
      };
      
      if (formData.password) {
        payload.password = formData.password;
      }

      const url = editingParent ? `/api/parents/${editingParent.id}` : '/api/parents';
      const method = editingParent ? 'PATCH' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        toast({
          title: editingParent ? "Parent Updated" : "Parent Created",
          description: `${formData.firstName || formData.email} has been ${editingParent ? 'updated' : 'added'}.`,
        });
        setIsDialogOpen(false);
        fetchParents();
      } else {
        const error = await response.json();
        throw new Error(error.message || 'Failed to save parent');
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to save parent",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (parent: Parent) => {
    if (!confirm(`Are you sure you want to delete ${parent.firstName || parent.email}?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/parents/${parent.id}`, { method: 'DELETE' });
      if (response.ok) {
        toast({
          title: "Parent Deleted",
          description: `${parent.firstName || parent.email} has been removed.`,
        });
        fetchParents();
      } else {
        throw new Error('Failed to delete parent');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete parent",
        variant: "destructive",
      });
    }
  };

  const handleOpenLinkDialog = (parent: Parent) => {
    setSelectedParentForLink(parent);
    setSelectedStudentToLink("");
    setLinkRelationship("parent");
    setLinkDialogOpen(true);
  };

  const handleLinkStudent = async () => {
    if (!selectedParentForLink || !selectedStudentToLink) return;

    try {
      const response = await fetch(`/api/parents/${selectedParentForLink.id}/students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          studentId: selectedStudentToLink,
          relationship: linkRelationship
        }),
      });

      if (response.ok) {
        toast({
          title: "Student Linked",
          description: "Student has been linked to the parent.",
        });
        setLinkDialogOpen(false);
        fetchParents();
      } else {
        throw new Error('Failed to link student');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to link student",
        variant: "destructive",
      });
    }
  };

  const handleUnlinkStudent = async (parentId: string, studentId: string) => {
    try {
      const response = await fetch(`/api/parents/${parentId}/students/${studentId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        toast({
          title: "Student Unlinked",
          description: "Student has been unlinked from the parent.",
        });
        fetchParents();
      } else {
        throw new Error('Failed to unlink student');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to unlink student",
        variant: "destructive",
      });
    }
  };

  const getStudentName = (studentId: string) => {
    const student = students.find(s => s.id === studentId);
    return student ? `${student.firstName} ${student.lastName}` : 'Unknown Student';
  };

  const getLinkedStudents = (parentId: string) => {
    return parentStudentLinks[parentId] || [];
  };

  const filteredParents = parents.filter(parent => {
    if (!searchQuery) return true;
    const search = searchQuery.toLowerCase();
    return (
      parent.email.toLowerCase().includes(search) ||
      (parent.firstName?.toLowerCase() || '').includes(search) ||
      (parent.lastName?.toLowerCase() || '').includes(search)
    );
  });

  return (
    <Layout>
      <div className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
            <div>
              <h1 className="text-2xl sm:text-3xl font-oswald font-bold text-foreground" data-testid="text-page-title">Student Portal Access</h1>
              <p className="text-muted-foreground mt-1">Manage parent accounts for viewing student progress</p>
            </div>
          </div>
          {can("students.manage") && (
            <Button onClick={() => handleOpenDialog()} data-testid="button-add-parent">
              <Plus className="w-4 h-4 mr-2" />
              Add Parent
            </Button>
          )}
        </div>

        <Alert className="mb-6 bg-primary/5 border-primary/20">
          <Info className="h-4 w-4" />
          <AlertTitle className="font-semibold">Student Portal Access Information</AlertTitle>
          <AlertDescription className="mt-2 space-y-2">
            <p>Parents can access the portal using the following details:</p>
            <div className="flex flex-wrap gap-4 mt-3">
              <div className="flex items-center gap-2 bg-background rounded-md px-3 py-2 border">
                <span className="text-muted-foreground text-sm">Portal URL:</span>
                <code className="font-mono text-sm font-medium">{window.location.origin}/student-portal</code>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0"
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/student-portal`);
                    toast({ title: "Copied!", description: "Portal URL copied to clipboard" });
                  }}
                  data-testid="button-copy-portal-url"
                >
                  <Copy className="w-3 h-3" />
                </Button>
              </div>
              <div className="flex items-center gap-2 bg-background rounded-md px-3 py-2 border">
                <span className="text-muted-foreground text-sm">School ID:</span>
                <code className="font-mono text-sm font-medium">{user?.ownerId || user?.id || 'Loading...'}</code>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0"
                  onClick={() => {
                    const schoolId = user?.ownerId || user?.id;
                    if (schoolId) {
                      navigator.clipboard.writeText(schoolId);
                      toast({ title: "Copied!", description: "School ID copied to clipboard" });
                    }
                  }}
                  data-testid="button-copy-school-id"
                >
                  <Copy className="w-3 h-3" />
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Share these details with parents when you create their accounts. They will also need their email and password to log in.
            </p>
          </AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <UsersIcon className="w-5 h-5" />
                  Parents ({parents.length})
                </CardTitle>
                <CardDescription>Parents can log in to view their children's progress and announcements</CardDescription>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search parents..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 w-full sm:w-64"
                  data-testid="input-search-parents"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredParents.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {searchQuery ? "No parents match your search" : "No parents added yet. Add a parent to get started."}
              </div>
            ) : (
              <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead className="hidden md:table-cell">Phone</TableHead>
                    <TableHead className="hidden sm:table-cell">Linked Students</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden lg:table-cell">Last Login</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredParents.map((parent) => (
                    <TableRow key={parent.id} data-testid={`row-parent-${parent.id}`}>
                      <TableCell className="font-medium">
                        {parent.firstName || parent.lastName 
                          ? `${parent.firstName || ''} ${parent.lastName || ''}`.trim()
                          : '-'
                        }
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Mail className="w-4 h-4 text-muted-foreground" />
                          {parent.email}
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {parent.phone ? (
                          <div className="flex items-center gap-2">
                            <Phone className="w-4 h-4 text-muted-foreground" />
                            {parent.phone}
                          </div>
                        ) : '-'}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <div className="flex flex-wrap gap-1">
                          {getLinkedStudents(parent.id).map((link) => (
                            <Badge 
                              key={link.id} 
                              variant="secondary"
                              className="flex items-center gap-1"
                            >
                              {getStudentName(link.studentId)}
                              {can("students.manage") && (
                                <button 
                                  onClick={() => handleUnlinkStudent(parent.id, link.studentId)}
                                  className="ml-1 hover:text-destructive"
                                  data-testid={`button-unlink-${link.studentId}`}
                                >
                                  <Unlink className="w-3 h-3" />
                                </button>
                              )}
                            </Badge>
                          ))}
                          {getLinkedStudents(parent.id).length === 0 && (
                            <span className="text-muted-foreground text-sm">No students linked</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={parent.status === 'active' ? 'default' : 'secondary'}>
                          {parent.status || 'active'}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-muted-foreground text-sm">
                        {parent.lastLogin 
                          ? new Date(parent.lastLogin).toLocaleDateString()
                          : 'Never'
                        }
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" data-testid={`button-actions-${parent.id}`}>
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {can("students.manage") && (
                              <>
                                <DropdownMenuItem onClick={() => handleOpenLinkDialog(parent)}>
                                  <Link2 className="w-4 h-4 mr-2" />
                                  Link Student
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleOpenDialog(parent)}>
                                  <Pencil className="w-4 h-4 mr-2" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                  onClick={() => handleDelete(parent)}
                                  className="text-destructive"
                                >
                                  <Trash className="w-4 h-4 mr-2" />
                                  Delete
                                </DropdownMenuItem>
                              </>
                            )}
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
      </div>

      {/* Add/Edit Parent Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingParent ? 'Edit Parent' : 'Add New Parent'}</DialogTitle>
            <DialogDescription>
              {editingParent 
                ? 'Update parent account details.'
                : 'Create a parent account for portal access.'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  value={formData.firstName}
                  onChange={(e) => setFormData(prev => ({ ...prev, firstName: e.target.value }))}
                  data-testid="input-parent-firstname"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  value={formData.lastName}
                  onChange={(e) => setFormData(prev => ({ ...prev, lastName: e.target.value }))}
                  data-testid="input-parent-lastname"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                data-testid="input-parent-email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                data-testid="input-parent-phone"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">
                Password {editingParent ? '(leave blank to keep current)' : '*'}
              </Label>
              <Input
                id="password"
                type="password"
                value={formData.password}
                onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                data-testid="input-parent-password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select
                value={formData.status}
                onValueChange={(value) => setFormData(prev => ({ ...prev, status: value }))}
              >
                <SelectTrigger data-testid="select-parent-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving} data-testid="button-save-parent">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {editingParent ? 'Save Changes' : 'Create Parent'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Link Student Dialog */}
      <Dialog open={linkDialogOpen} onOpenChange={setLinkDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Link Student to Parent</DialogTitle>
            <DialogDescription>
              Select a student to link to {selectedParentForLink?.firstName || selectedParentForLink?.email}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label>Student</Label>
              <Select
                value={selectedStudentToLink}
                onValueChange={setSelectedStudentToLink}
              >
                <SelectTrigger data-testid="select-student-to-link">
                  <SelectValue placeholder="Select a student" />
                </SelectTrigger>
                <SelectContent>
                  {students
                    .filter(s => !getLinkedStudents(selectedParentForLink?.id || '').find(l => l.studentId === s.id))
                    .map((student) => (
                      <SelectItem key={student.id} value={student.id}>
                        {student.firstName} {student.lastName}
                      </SelectItem>
                    ))
                  }
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Relationship</Label>
              <Select
                value={linkRelationship}
                onValueChange={setLinkRelationship}
              >
                <SelectTrigger data-testid="select-relationship">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="parent">Parent</SelectItem>
                  <SelectItem value="guardian">Guardian</SelectItem>
                  <SelectItem value="grandparent">Grandparent</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLinkDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleLinkStudent} 
              disabled={!selectedStudentToLink}
              data-testid="button-confirm-link"
            >
              Link Student
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
