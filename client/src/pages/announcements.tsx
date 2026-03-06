import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { Plus, MoreVertical, Pencil, Trash, Megaphone, Calendar, Loader2, Eye, EyeOff, AlertTriangle, AlertCircle, Info, Bell, Link, ExternalLink, Clock, ArrowLeft } from "lucide-react";
import { usePermissions } from "@/hooks/use-permissions";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Announcement {
  id: string;
  title: string;
  content: string;
  priority: string | null;
  targetAudience: string | null;
  linkUrl: string | null;
  linkText: string | null;
  publishedAt: string | null;
  expiresAt: string | null;
  isPublished: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

interface ParentExternalLink {
  id: string;
  name: string;
  url: string;
  description: string | null;
  icon: string | null;
  sortOrder: number | null;
  isActive: number | null;
}

const PRIORITY_CONFIG = {
  low: { label: 'Low', icon: Info, color: 'text-muted-foreground', badge: 'secondary' },
  normal: { label: 'Normal', icon: Bell, color: 'text-foreground', badge: 'secondary' },
  high: { label: 'High', icon: AlertCircle, color: 'text-amber-500', badge: 'outline' },
  urgent: { label: 'Urgent', icon: AlertTriangle, color: 'text-destructive', badge: 'destructive' },
};

export default function AnnouncementsPage() {
  const { toast } = useToast();
  const { can } = usePermissions();
  
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [previewAnnouncement, setPreviewAnnouncement] = useState<Announcement | null>(null);

  const [formData, setFormData] = useState({
    title: "",
    content: "",
    priority: "normal",
    targetAudience: "all",
    linkUrl: "",
    linkText: "",
    publishedAt: "",
    expiresAt: "",
    isPublished: false,
  });

  // External links state
  const [externalLinks, setExternalLinks] = useState<ParentExternalLink[]>([]);
  const [linksLoading, setLinksLoading] = useState(true);
  const [linksSaving, setLinksSaving] = useState(false);
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<ParentExternalLink | null>(null);
  const [linkFormData, setLinkFormData] = useState({
    name: "",
    url: "",
    description: "",
    isActive: true,
  });

  useEffect(() => {
    fetchAnnouncements();
    fetchExternalLinks();
  }, []);

  const fetchAnnouncements = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/announcements', { credentials: 'include' });
      if (response.ok) {
        const data = await response.json();
        setAnnouncements(data);
      }
    } catch (error) {
      console.error('Failed to fetch announcements:', error);
      toast({
        title: "Error",
        description: "Failed to load announcements",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Convert ISO string to datetime-local format (YYYY-MM-DDTHH:mm)
  const toDateTimeLocal = (isoString: string) => {
    const date = new Date(isoString);
    // Format as YYYY-MM-DDTHH:mm in local timezone
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const handleOpenDialog = (announcement?: Announcement) => {
    if (announcement) {
      setEditingAnnouncement(announcement);
      setFormData({
        title: announcement.title,
        content: announcement.content,
        priority: announcement.priority || "normal",
        targetAudience: announcement.targetAudience || "all",
        linkUrl: announcement.linkUrl || "",
        linkText: announcement.linkText || "",
        // Convert ISO string back to datetime-local format for editing
        publishedAt: announcement.publishedAt ? toDateTimeLocal(announcement.publishedAt) : "",
        expiresAt: announcement.expiresAt ? toDateTimeLocal(announcement.expiresAt) : "",
        isPublished: announcement.isPublished === 1,
      });
    } else {
      setEditingAnnouncement(null);
      setFormData({
        title: "",
        content: "",
        priority: "normal",
        targetAudience: "all",
        linkUrl: "",
        linkText: "",
        publishedAt: "",
        expiresAt: "",
        isPublished: false,
      });
    }
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.title || !formData.content) {
      toast({
        title: "Error",
        description: "Title and content are required",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      // Convert datetime-local values to ISO strings with timezone
      const toIsoString = (dateTimeLocal: string) => {
        if (!dateTimeLocal) return null;
        // datetime-local format is "YYYY-MM-DDTHH:mm" - parse as local time and convert to ISO
        const date = new Date(dateTimeLocal);
        return date.toISOString();
      };
      
      const payload = {
        title: formData.title,
        content: formData.content,
        priority: formData.priority,
        targetAudience: formData.targetAudience,
        linkUrl: formData.linkUrl || null,
        linkText: formData.linkText || null,
        publishedAt: toIsoString(formData.publishedAt),
        expiresAt: toIsoString(formData.expiresAt),
        isPublished: formData.isPublished ? 1 : 0,
      };

      const url = editingAnnouncement ? `/api/announcements/${editingAnnouncement.id}` : '/api/announcements';
      const method = editingAnnouncement ? 'PATCH' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        toast({
          title: editingAnnouncement ? "Announcement Updated" : "Announcement Created",
          description: `"${formData.title}" has been ${editingAnnouncement ? 'updated' : 'created'}.`,
        });
        setIsDialogOpen(false);
        fetchAnnouncements();
      } else {
        const error = await response.json();
        throw new Error(error.message || 'Failed to save announcement');
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to save announcement",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePublishScheduled = async () => {
    try {
      const response = await fetch('/api/announcements/publish-scheduled', { 
        method: 'POST', 
        credentials: 'include' 
      });
      const data = await response.json();
      console.log("Publish scheduled response:", data);
      if (response.ok) {
        // Show detailed info about scheduled announcements
        const scheduledInfo = data.debug?.filter((a: any) => a.isPublished === 0 && a.publishedAt) || [];
        let description = data.message;
        if (scheduledInfo.length > 0 && data.count === 0) {
          const futureOnes = scheduledInfo.filter((a: any) => !a.isPastDue);
          if (futureOnes.length > 0) {
            description = `${scheduledInfo.length} announcement(s) scheduled but time hasn't arrived yet. Current server time: ${new Date(data.currentTime).toLocaleString()}`;
          }
        }
        toast({
          title: "Scheduled Announcements",
          description: description,
        });
        fetchAnnouncements();
      } else {
        throw new Error(data.error || 'Failed to publish scheduled announcements');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to publish scheduled announcements",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (announcement: Announcement) => {
    if (!confirm(`Are you sure you want to delete "${announcement.title}"?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/announcements/${announcement.id}`, { method: 'DELETE', credentials: 'include' });
      if (response.ok) {
        toast({
          title: "Announcement Deleted",
          description: `"${announcement.title}" has been removed.`,
        });
        fetchAnnouncements();
      } else {
        throw new Error('Failed to delete announcement');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete announcement",
        variant: "destructive",
      });
    }
  };

  const handleTogglePublish = async (announcement: Announcement) => {
    try {
      const response = await fetch(`/api/announcements/${announcement.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isPublished: announcement.isPublished === 1 ? 0 : 1 }),
      });

      if (response.ok) {
        toast({
          title: announcement.isPublished === 1 ? "Unpublished" : "Published",
          description: `"${announcement.title}" is now ${announcement.isPublished === 1 ? 'hidden from' : 'visible to'} the student portal.`,
        });
        fetchAnnouncements();
      } else {
        throw new Error('Failed to update');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update announcement",
        variant: "destructive",
      });
    }
  };

  const getPriorityConfig = (priority: string | null) => {
    return PRIORITY_CONFIG[priority as keyof typeof PRIORITY_CONFIG] || PRIORITY_CONFIG.normal;
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    // Show both date and time for scheduled announcements
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const isExpired = (announcement: Announcement) => {
    if (!announcement.expiresAt) return false;
    return new Date(announcement.expiresAt) < new Date();
  };

  // External Links Functions
  const fetchExternalLinks = async () => {
    setLinksLoading(true);
    try {
      const response = await fetch('/api/parent-external-links', { credentials: 'include' });
      if (response.ok) {
        const data = await response.json();
        setExternalLinks(data);
      }
    } catch (error) {
      console.error('Failed to fetch external links:', error);
    } finally {
      setLinksLoading(false);
    }
  };

  const handleOpenLinkDialog = (link?: ParentExternalLink) => {
    if (link) {
      setEditingLink(link);
      setLinkFormData({
        name: link.name,
        url: link.url,
        description: link.description || "",
        isActive: link.isActive === 1,
      });
    } else {
      setEditingLink(null);
      setLinkFormData({
        name: "",
        url: "",
        description: "",
        isActive: true,
      });
    }
    setIsLinkDialogOpen(true);
  };

  const handleSaveLink = async () => {
    if (!linkFormData.name || !linkFormData.url) {
      toast({
        title: "Error",
        description: "Name and URL are required",
        variant: "destructive",
      });
      return;
    }

    setLinksSaving(true);
    try {
      const payload = {
        name: linkFormData.name,
        url: linkFormData.url,
        description: linkFormData.description || null,
        isActive: linkFormData.isActive ? 1 : 0,
      };

      const url = editingLink ? `/api/parent-external-links/${editingLink.id}` : '/api/parent-external-links';
      const method = editingLink ? 'PATCH' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        toast({
          title: editingLink ? "Link Updated" : "Link Created",
          description: `"${linkFormData.name}" has been ${editingLink ? 'updated' : 'added'}.`,
        });
        setIsLinkDialogOpen(false);
        fetchExternalLinks();
      } else {
        throw new Error('Failed to save link');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save link",
        variant: "destructive",
      });
    } finally {
      setLinksSaving(false);
    }
  };

  const handleDeleteLink = async (link: ParentExternalLink) => {
    if (!confirm(`Are you sure you want to delete "${link.name}"?`)) return;

    try {
      const response = await fetch(`/api/parent-external-links/${link.id}`, { method: 'DELETE', credentials: 'include' });
      if (response.ok) {
        toast({
          title: "Link Deleted",
          description: `"${link.name}" has been removed.`,
        });
        fetchExternalLinks();
      } else {
        throw new Error('Failed to delete link');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete link",
        variant: "destructive",
      });
    }
  };

  const handleToggleLinkActive = async (link: ParentExternalLink) => {
    try {
      const response = await fetch(`/api/parent-external-links/${link.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isActive: link.isActive === 1 ? 0 : 1 }),
      });

      if (response.ok) {
        toast({
          title: link.isActive === 1 ? "Link Disabled" : "Link Enabled",
          description: `"${link.name}" is now ${link.isActive === 1 ? 'hidden from' : 'visible to'} parents.`,
        });
        fetchExternalLinks();
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update link",
        variant: "destructive",
      });
    }
  };

  return (
    <Layout>
      <div className="p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-2">
          <div>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
              <h1 className="text-2xl sm:text-3xl font-oswald font-bold text-foreground" data-testid="text-page-title">Student Portal Content</h1>
            </div>
            <p className="text-muted-foreground mt-1 text-sm sm:text-base">Manage announcements and external links for the student portal</p>
          </div>
        </div>

        <Tabs defaultValue="announcements" className="space-y-4">
          <TabsList className="w-full sm:w-auto flex">
            <TabsTrigger value="announcements" className="flex items-center gap-2 flex-1 sm:flex-initial">
              <Megaphone className="w-4 h-4" />
              <span className="hidden sm:inline">Announcements</span>
            </TabsTrigger>
            <TabsTrigger value="links" className="flex items-center gap-2 flex-1 sm:flex-initial">
              <Link className="w-4 h-4" />
              <span className="hidden sm:inline">External Links</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="announcements">
            <div className="flex flex-wrap justify-end gap-2 mb-4">
              {can("settings.manage") && (
                <>
                  <Button variant="outline" size="sm" onClick={handlePublishScheduled} data-testid="button-publish-scheduled">
                    <Clock className="w-4 h-4 sm:mr-2" />
                    <span className="hidden sm:inline">Publish Scheduled</span>
                  </Button>
                  <Button size="sm" onClick={() => handleOpenDialog()} data-testid="button-add-announcement">
                    <Plus className="w-4 h-4 sm:mr-2" />
                    <span className="hidden sm:inline">New Announcement</span>
                  </Button>
                </>
              )}
            </div>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Megaphone className="w-5 h-5" />
                  All Announcements ({announcements.length})
                </CardTitle>
                <CardDescription>Announcements are visible in the student portal</CardDescription>
              </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : announcements.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No announcements yet. Create your first announcement to get started.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead className="hidden sm:table-cell">Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden sm:table-cell">Published</TableHead>
                    <TableHead className="hidden md:table-cell">Expires</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {announcements.map((announcement) => {
                    const priorityConfig = getPriorityConfig(announcement.priority);
                    const PriorityIcon = priorityConfig.icon;
                    const expired = isExpired(announcement);
                    
                    return (
                      <TableRow key={announcement.id} data-testid={`row-announcement-${announcement.id}`}>
                        <TableCell>
                          <div className="font-medium">{announcement.title}</div>
                          <div className="text-sm text-muted-foreground line-clamp-1">
                            {announcement.content.substring(0, 60)}...
                          </div>
                          <div className="sm:hidden flex items-center gap-1 mt-1">
                            <PriorityIcon className={`w-3 h-3 ${priorityConfig.color}`} />
                            <span className={`text-xs ${priorityConfig.color}`}>{priorityConfig.label}</span>
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <div className="flex items-center gap-1">
                            <PriorityIcon className={`w-4 h-4 ${priorityConfig.color}`} />
                            <span className={priorityConfig.color}>{priorityConfig.label}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {expired ? (
                            <Badge variant="secondary">Expired</Badge>
                          ) : announcement.isPublished === 1 ? (
                            <Badge variant="default">Published</Badge>
                          ) : announcement.publishedAt ? (
                            <Badge variant="outline" className="border-blue-500 text-blue-500">Scheduled</Badge>
                          ) : (
                            <Badge variant="outline">Draft</Badge>
                          )}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-muted-foreground">
                          {formatDate(announcement.publishedAt)}
                        </TableCell>
                        <TableCell className={`hidden md:table-cell ${expired ? 'text-destructive' : 'text-muted-foreground'}`}>
                          {formatDate(announcement.expiresAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" data-testid={`button-actions-${announcement.id}`}>
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => {
                                setPreviewAnnouncement(announcement);
                                setPreviewDialogOpen(true);
                              }}>
                                <Eye className="w-4 h-4 mr-2" />
                                Preview
                              </DropdownMenuItem>
                              {can("settings.manage") && (
                                <>
                                  <DropdownMenuItem onClick={() => handleTogglePublish(announcement)}>
                                    {announcement.isPublished === 1 ? (
                                      <>
                                        <EyeOff className="w-4 h-4 mr-2" />
                                        Unpublish
                                      </>
                                    ) : (
                                      <>
                                        <Eye className="w-4 h-4 mr-2" />
                                        Publish
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleOpenDialog(announcement)}>
                                    <Pencil className="w-4 h-4 mr-2" />
                                    Edit
                                  </DropdownMenuItem>
                                  <DropdownMenuItem 
                                    onClick={() => handleDelete(announcement)}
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
                    );
                  })}
                </TableBody>
              </Table>
              </div>
            )}
          </CardContent>
          </Card>
          </TabsContent>

          <TabsContent value="links">
            <div className="flex justify-end mb-4">
              {can("settings.manage") && (
                <Button onClick={() => handleOpenLinkDialog()} data-testid="button-add-link">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Link
                </Button>
              )}
            </div>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Link className="w-5 h-5" />
                  External Links ({externalLinks.length})
                </CardTitle>
                <CardDescription>Links shown in the student portal sidebar</CardDescription>
              </CardHeader>
              <CardContent>
                {linksLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : externalLinks.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No external links yet. Add a link to display it in the student portal.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead className="hidden sm:table-cell">URL</TableHead>
                        <TableHead className="hidden md:table-cell">Description</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {externalLinks.map((link) => (
                        <TableRow key={link.id} data-testid={`row-link-${link.id}`}>
                          <TableCell className="font-medium">
                            {link.name}
                            <div className="sm:hidden text-xs text-primary truncate max-w-[150px]">{link.url}</div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <a 
                              href={link.url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-primary hover:underline"
                            >
                              {link.url.length > 40 ? link.url.substring(0, 40) + '...' : link.url}
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </TableCell>
                          <TableCell className="hidden md:table-cell text-muted-foreground">
                            {link.description || '-'}
                          </TableCell>
                          <TableCell>
                            {link.isActive === 1 ? (
                              <Badge variant="default">Active</Badge>
                            ) : (
                              <Badge variant="outline">Inactive</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" data-testid={`button-link-actions-${link.id}`}>
                                  <MoreVertical className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {can("settings.manage") && (
                                  <>
                                    <DropdownMenuItem onClick={() => handleToggleLinkActive(link)}>
                                      {link.isActive === 1 ? (
                                        <>
                                          <EyeOff className="w-4 h-4 mr-2" />
                                          Disable
                                        </>
                                      ) : (
                                        <>
                                          <Eye className="w-4 h-4 mr-2" />
                                          Enable
                                        </>
                                      )}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => handleOpenLinkDialog(link)}>
                                      <Pencil className="w-4 h-4 mr-2" />
                                      Edit
                                    </DropdownMenuItem>
                                    <DropdownMenuItem 
                                      onClick={() => handleDeleteLink(link)}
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
          </TabsContent>
        </Tabs>
      </div>

      {/* Add/Edit Link Dialog */}
      <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingLink ? 'Edit Link' : 'Add External Link'}</DialogTitle>
            <DialogDescription>
              {editingLink 
                ? 'Update the link details.'
                : 'Add a new external link for parents.'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="linkName">Name *</Label>
              <Input
                id="linkName"
                value={linkFormData.name}
                onChange={(e) => setLinkFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Payment Portal"
                data-testid="input-link-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="linkUrl">URL *</Label>
              <Input
                id="linkUrl"
                type="url"
                value={linkFormData.url}
                onChange={(e) => setLinkFormData(prev => ({ ...prev, url: e.target.value }))}
                placeholder="https://..."
                data-testid="input-link-url"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="linkDescription">Description (optional)</Label>
              <Input
                id="linkDescription"
                value={linkFormData.description}
                onChange={(e) => setLinkFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Brief description of the link"
                data-testid="input-link-description"
              />
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                id="linkActive"
                checked={linkFormData.isActive}
                onCheckedChange={(checked) => setLinkFormData(prev => ({ ...prev, isActive: checked }))}
                data-testid="switch-link-active"
              />
              <Label htmlFor="linkActive">Active (visible to parents)</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsLinkDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveLink} disabled={linksSaving} data-testid="button-save-link">
              {linksSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {editingLink ? 'Save Changes' : 'Add Link'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add/Edit Announcement Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingAnnouncement ? 'Edit Announcement' : 'New Announcement'}</DialogTitle>
            <DialogDescription>
              {editingAnnouncement 
                ? 'Update the announcement details.'
                : 'Create a new announcement for parents.'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Enter announcement title"
                data-testid="input-announcement-title"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="content">Content *</Label>
              <Textarea
                id="content"
                value={formData.content}
                onChange={(e) => setFormData(prev => ({ ...prev, content: e.target.value }))}
                placeholder="Write your announcement..."
                rows={5}
                data-testid="input-announcement-content"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="priority">Priority</Label>
                <Select
                  value={formData.priority}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, priority: value }))}
                >
                  <SelectTrigger data-testid="select-priority">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="targetAudience">Target Audience</Label>
                <Select
                  value={formData.targetAudience}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, targetAudience: value }))}
                >
                  <SelectTrigger data-testid="select-audience">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Parents</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="linkUrl">Link URL (optional)</Label>
                <Input
                  id="linkUrl"
                  type="url"
                  placeholder="https://example.com"
                  value={formData.linkUrl}
                  onChange={(e) => setFormData(prev => ({ ...prev, linkUrl: e.target.value }))}
                  data-testid="input-link-url"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="linkText">Link Text (optional)</Label>
                <Input
                  id="linkText"
                  placeholder="Click here"
                  value={formData.linkText}
                  onChange={(e) => setFormData(prev => ({ ...prev, linkText: e.target.value }))}
                  data-testid="input-link-text"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="publishedAt">Publish Date (optional)</Label>
                <Input
                  id="publishedAt"
                  type="datetime-local"
                  value={formData.publishedAt}
                  onChange={(e) => setFormData(prev => ({ ...prev, publishedAt: e.target.value }))}
                  data-testid="input-published-at"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="expiresAt">Expiry Date (optional)</Label>
                <Input
                  id="expiresAt"
                  type="datetime-local"
                  value={formData.expiresAt}
                  onChange={(e) => setFormData(prev => ({ ...prev, expiresAt: e.target.value }))}
                  data-testid="input-expires-at"
                />
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                id="isPublished"
                checked={formData.isPublished}
                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, isPublished: checked }))}
                data-testid="switch-is-published"
              />
              <Label htmlFor="isPublished">Publish immediately</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving} data-testid="button-save-announcement">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {editingAnnouncement ? 'Save Changes' : 'Create Announcement'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={previewDialogOpen} onOpenChange={setPreviewDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Announcement Preview</DialogTitle>
          </DialogHeader>
          {previewAnnouncement && (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold">{previewAnnouncement.title}</h3>
                {previewAnnouncement.priority === 'urgent' && (
                  <Badge variant="destructive" className="mt-1">Urgent</Badge>
                )}
                {previewAnnouncement.priority === 'high' && (
                  <Badge variant="outline" className="mt-1 border-amber-500 text-amber-500">High Priority</Badge>
                )}
              </div>
              <div className="text-muted-foreground text-sm">
                {previewAnnouncement.publishedAt && (
                  <span>Published: {formatDate(previewAnnouncement.publishedAt)}</span>
                )}
              </div>
              <div className="prose prose-sm max-w-none">
                <p className="whitespace-pre-wrap">{previewAnnouncement.content}</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
