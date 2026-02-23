import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { leadershipApi, studentsApi, staffApi, apiRequest, leadershipDocumentsApi, type LeadershipSummary, type Student, type LeadershipDocument } from "@/lib/api";
import { 
  Award, 
  ArrowLeft, 
  Users, 
  UserCheck, 
  GraduationCap,
  Search,
  Loader2,
  ChevronRight,
  Settings,
  Shield,
  FileText,
  Upload,
  Trash2,
  Download,
  Video,
  Image,
  File,
  Plus
} from "lucide-react";

interface LeadershipSettings {
  allowStudentMembers: boolean;
  requireMentorForStudents: boolean;
  requireOwnerApproval: boolean;
  managePermission: string;
}

interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  isActive: number;
}

function getFileTypeIcon(fileType: string) {
  switch (fileType) {
    case 'pdf': return <FileText className="h-5 w-5 text-red-500" />;
    case 'video': return <Video className="h-5 w-5 text-blue-500" />;
    case 'image': return <Image className="h-5 w-5 text-green-500" />;
    default: return <File className="h-5 w-5 text-gray-500" />;
  }
}

function getFileType(mimeType: string): string {
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType === 'application/pdf') return 'pdf';
  return 'document';
}

function formatFileSize(bytes: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function LeadershipSetup() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [leadershipSummary, setLeadershipSummary] = useState<LeadershipSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadDescription, setUploadDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: documents = [], isLoading: documentsLoading } = useQuery<LeadershipDocument[]>({
    queryKey: ["leadership-documents"],
    queryFn: () => leadershipDocumentsApi.getAll(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => leadershipDocumentsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leadership-documents"] });
      toast({ title: "Document deleted", description: "The document has been removed" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete document", variant: "destructive" });
    },
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      if (!uploadTitle) {
        setUploadTitle(file.name.replace(/\.[^/.]+$/, ""));
      }
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !uploadTitle) return;

    setIsUploading(true);
    try {
      const { uploadURL, objectPath } = await leadershipDocumentsApi.requestUploadUrl({
        fileName: selectedFile.name,
        contentType: selectedFile.type,
        fileSize: selectedFile.size,
      });

      await fetch(uploadURL, {
        method: 'PUT',
        body: selectedFile,
        headers: { 'Content-Type': selectedFile.type },
      });

      await leadershipDocumentsApi.create({
        title: uploadTitle,
        description: uploadDescription || undefined,
        fileType: getFileType(selectedFile.type),
        fileName: selectedFile.name,
        filePath: objectPath,
        fileSize: selectedFile.size,
        mimeType: selectedFile.type,
      });

      queryClient.invalidateQueries({ queryKey: ["leadership-documents"] });
      toast({ title: "Document uploaded", description: "The document has been added successfully" });
      setIsUploadDialogOpen(false);
      setUploadTitle("");
      setUploadDescription("");
      setSelectedFile(null);
    } catch (error) {
      toast({ title: "Error", description: "Failed to upload document", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  const { data: students = [] } = useQuery<Student[]>({
    queryKey: ["students"],
    queryFn: studentsApi.getAll,
  });

  const { data: staff = [] } = useQuery<StaffMember[]>({
    queryKey: ["staff"],
    queryFn: staffApi.getAll,
  });

  const { data: leadershipSettings, isLoading: settingsLoading } = useQuery<LeadershipSettings>({
    queryKey: ["leadership-settings"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/schools/me/leadership-settings");
      return response.json();
    },
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (data: Partial<LeadershipSettings>) => {
      const response = await apiRequest("PUT", "/api/schools/me/leadership-settings", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leadership-settings"] });
      toast({ title: "Settings saved", description: "Leadership rules updated successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save settings", variant: "destructive" });
    },
  });

  useEffect(() => {
    leadershipApi.getSummary()
      .then(setLeadershipSummary)
      .catch(() => setLeadershipSummary(null))
      .finally(() => setLoading(false));
  }, []);

  const activeStudents = students.filter(s => s.status === "active");
  const activeStaff = staff.filter(s => s.isActive === 1);

  const filteredStudents = activeStudents.filter(s => 
    `${s.firstName} ${s.lastName}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredStaff = activeStaff.filter(s => 
    `${s.firstName} ${s.lastName}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <Layout>
      <div className="container mx-auto py-6 space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild data-testid="button-back-to-owner">
            <Link href="/owner-dashboard">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Owner Dashboard
            </Link>
          </Button>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <Award className="h-8 w-8" />
              Leadership Setup
            </h1>
            <p className="text-muted-foreground mt-1">
              Manage your leadership programme members and assign training.
            </p>
          </div>
          <Button variant="outline" asChild data-testid="button-leadership-settings">
            <Link href="/leadership-settings">
              <Settings className="h-4 w-4 mr-2" />
              Manage Levels
            </Link>
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Active Members</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <div className="text-2xl font-bold" data-testid="stat-total-members">
                    {leadershipSummary?.totalActive ?? 0}
                  </div>
                  <p className="text-xs text-muted-foreground">across all levels</p>
                </>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Staff Leaders</CardTitle>
              <UserCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <div className="text-2xl font-bold" data-testid="stat-staff-leaders">
                    {leadershipSummary?.staffCount ?? 0}
                  </div>
                  <p className="text-xs text-muted-foreground">active staff in programme</p>
                </>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Student Leaders</CardTitle>
              <GraduationCap className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <div className="text-2xl font-bold" data-testid="stat-student-leaders">
                    {leadershipSummary?.studentCount ?? 0}
                  </div>
                  <p className="text-xs text-muted-foreground">active students in programme</p>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Leadership Rules
            </CardTitle>
            <CardDescription>
              Configure how your leadership programme operates.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {settingsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="allow-students">Allow student members</Label>
                    <p className="text-sm text-muted-foreground">
                      Students can be enrolled in the leadership programme
                    </p>
                  </div>
                  <Switch
                    id="allow-students"
                    checked={leadershipSettings?.allowStudentMembers ?? true}
                    onCheckedChange={(checked) => 
                      updateSettingsMutation.mutate({ allowStudentMembers: checked })
                    }
                    disabled={updateSettingsMutation.isPending}
                    data-testid="switch-allow-students"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="require-mentor">Require mentor for students</Label>
                    <p className="text-sm text-muted-foreground">
                      Student leaders must have a staff mentor assigned
                    </p>
                  </div>
                  <Switch
                    id="require-mentor"
                    checked={leadershipSettings?.requireMentorForStudents ?? false}
                    onCheckedChange={(checked) => 
                      updateSettingsMutation.mutate({ requireMentorForStudents: checked })
                    }
                    disabled={updateSettingsMutation.isPending}
                    data-testid="switch-require-mentor"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="require-approval">Require owner approval</Label>
                    <p className="text-sm text-muted-foreground">
                      New leadership enrolments require owner approval
                    </p>
                  </div>
                  <Switch
                    id="require-approval"
                    checked={leadershipSettings?.requireOwnerApproval ?? true}
                    onCheckedChange={(checked) => 
                      updateSettingsMutation.mutate({ requireOwnerApproval: checked })
                    }
                    disabled={updateSettingsMutation.isPending}
                    data-testid="switch-require-approval"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="manage-permission">Who can manage leadership</Label>
                    <p className="text-sm text-muted-foreground">
                      Select which roles can add/remove leadership members
                    </p>
                  </div>
                  <Select
                    value={leadershipSettings?.managePermission ?? "owner_manager"}
                    onValueChange={(value) => 
                      updateSettingsMutation.mutate({ managePermission: value })
                    }
                    disabled={updateSettingsMutation.isPending}
                  >
                    <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-manage-permission">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="owner">Owner only</SelectItem>
                      <SelectItem value="owner_manager">Owner & Manager</SelectItem>
                      <SelectItem value="senior_staff">Senior Staff</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Training Documents
                </CardTitle>
                <CardDescription>
                  Upload PDFs, videos, and other resources for leadership training.
                </CardDescription>
              </div>
              <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
                <DialogTrigger asChild>
                  <Button data-testid="button-upload-document">
                    <Plus className="h-4 w-4 mr-2" />
                    Upload Document
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Upload Training Document</DialogTitle>
                    <DialogDescription>
                      Add a new document to share with leadership members.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="file">File</Label>
                      <input
                        ref={fileInputRef}
                        type="file"
                        id="file"
                        className="hidden"
                        onChange={handleFileSelect}
                        accept=".pdf,.mp4,.mov,.avi,.jpg,.jpeg,.png,.gif,.doc,.docx"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full"
                        data-testid="button-select-file"
                      >
                        <Upload className="h-4 w-4 mr-2" />
                        {selectedFile ? selectedFile.name : "Select file..."}
                      </Button>
                      {selectedFile && (
                        <p className="text-xs text-muted-foreground">
                          {formatFileSize(selectedFile.size)}
                        </p>
                      )}
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="title">Title</Label>
                      <Input
                        id="title"
                        value={uploadTitle}
                        onChange={(e) => setUploadTitle(e.target.value)}
                        placeholder="Document title"
                        data-testid="input-document-title"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="description">Description (optional)</Label>
                      <Textarea
                        id="description"
                        value={uploadDescription}
                        onChange={(e) => setUploadDescription(e.target.value)}
                        placeholder="Brief description of the document"
                        data-testid="input-document-description"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsUploadDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      onClick={handleUpload}
                      disabled={!selectedFile || !uploadTitle || isUploading}
                      data-testid="button-confirm-upload"
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4 mr-2" />
                          Upload
                        </>
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </CardHeader>
          <CardContent>
            {documentsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : documents.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No documents uploaded yet</p>
                <p className="text-sm">Upload PDFs, videos, or other resources for your leadership team</p>
              </div>
            ) : (
              <div className="space-y-2">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50"
                    data-testid={`document-row-${doc.id}`}
                  >
                    <div className="flex items-center gap-3">
                      {getFileTypeIcon(doc.fileType)}
                      <div>
                        <div className="font-medium">{doc.title}</div>
                        <div className="text-sm text-muted-foreground">
                          {doc.fileName} {doc.fileSize && `• ${formatFileSize(doc.fileSize)}`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        asChild
                        data-testid={`button-download-${doc.id}`}
                      >
                        <a
                          href={leadershipDocumentsApi.getDownloadUrl(doc.id)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteMutation.mutate(doc.id)}
                        disabled={deleteMutation.isPending}
                        data-testid={`button-delete-${doc.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Manage Leadership Members</CardTitle>
            <CardDescription>
              View and manage leadership programme members. Click on a member to edit their leadership settings.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search members..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                  data-testid="input-search-members"
                />
              </div>

              <Tabs defaultValue="students" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="students" data-testid="tab-students">
                    <GraduationCap className="h-4 w-4 mr-2" />
                    Students ({filteredStudents.length})
                  </TabsTrigger>
                  <TabsTrigger value="staff" data-testid="tab-staff">
                    <UserCheck className="h-4 w-4 mr-2" />
                    Staff ({filteredStaff.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="students" className="mt-4">
                  <div className="space-y-2 max-h-[400px] overflow-y-auto">
                    {filteredStudents.length === 0 ? (
                      <p className="text-center text-muted-foreground py-8">No students found</p>
                    ) : (
                      filteredStudents.map(student => (
                        <Link
                          key={student.id}
                          href={`/students/${student.id}`}
                          className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer"
                          data-testid={`link-student-${student.id}`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <GraduationCap className="h-5 w-5 text-primary" />
                            </div>
                            <div>
                              <div className="font-medium">{student.firstName} {student.lastName}</div>
                              <div className="text-sm text-muted-foreground">
                                {student.rank || "No belt"}
                              </div>
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        </Link>
                      ))
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="staff" className="mt-4">
                  <div className="space-y-2 max-h-[400px] overflow-y-auto">
                    {filteredStaff.length === 0 ? (
                      <p className="text-center text-muted-foreground py-8">No staff found</p>
                    ) : (
                      filteredStaff.map(member => (
                        <div
                          key={member.id}
                          className="flex items-center justify-between p-3 rounded-lg border"
                          data-testid={`row-staff-${member.id}`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <UserCheck className="h-5 w-5 text-primary" />
                            </div>
                            <div>
                              <div className="font-medium">{member.firstName} {member.lastName}</div>
                              <div className="text-sm text-muted-foreground capitalize">
                                {member.role.replace('_', ' ')}
                              </div>
                            </div>
                          </div>
                          <Badge variant="outline">{member.role}</Badge>
                        </div>
                      ))
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
