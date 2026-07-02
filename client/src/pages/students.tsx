
import Layout from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Student, MOCK_BELTS } from "@/lib/mock-data";
import { ArrowLeft, Search, Plus, Filter, MoreHorizontal, UserPlus, X, Upload, FileSpreadsheet, Loader2, Download, Trash2, Award, UserCheck, GraduationCap, Shield, FileText, Video, Image, File, ChevronRight, Swords, Settings, Users, CheckSquare, Mail } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { studentAwardsApi, leadershipApi, staffApi, apiRequest, leadershipDocumentsApi, studentsApi, classesApi, type LeadershipSummary, type LeadershipDocument, type Student as ApiStudent, type StaffMember as ApiStaffMember, type ClassSession } from "@/lib/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { usePermissions } from "@/hooks/use-permissions";
import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Link, useLocation, useSearch } from "wouter";
import { BeltBadge, findBeltRankDisplay } from "@/components/belt-badge";
import { useStore } from "@/lib/store";

interface LeadershipSettings {
  allowStudentMembers: boolean;
  requireMentorForStudents: boolean;
  requireOwnerApproval: boolean;
  managePermission: string;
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

function LeadershipTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [leadershipSummary, setLeadershipSummary] = useState<LeadershipSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadDescription, setUploadDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<globalThis.File | null>(null);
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

  const { data: leadershipStudents = [] } = useQuery<ApiStudent[]>({
    queryKey: ["students"],
    queryFn: studentsApi.getAll,
  });

  const { data: staff = [] } = useQuery<ApiStaffMember[]>({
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

  const activeStudents = leadershipStudents.filter(s => s.status === "active");
  const activeStaff = staff.filter(s => s.status === "active");

  const filteredLeadershipStudents = activeStudents.filter(s => 
    `${s.firstName} ${s.lastName}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredStaff = activeStaff.filter(s => 
    `${s.firstName} ${s.lastName}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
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

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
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
                    <Label htmlFor="leadership-file">File</Label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      id="leadership-file"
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
                    <Label htmlFor="leadership-title">Title</Label>
                    <Input
                      id="leadership-title"
                      value={uploadTitle}
                      onChange={(e) => setUploadTitle(e.target.value)}
                      placeholder="Document title"
                      data-testid="input-document-title"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="leadership-description">Description (optional)</Label>
                    <Textarea
                      id="leadership-description"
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
                      data-testid={`button-delete-doc-${doc.id}`}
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
                <TabsTrigger value="students" data-testid="tab-leadership-students">
                  <GraduationCap className="h-4 w-4 mr-2" />
                  Students ({filteredLeadershipStudents.length})
                </TabsTrigger>
                <TabsTrigger value="staff" data-testid="tab-leadership-staff">
                  <UserCheck className="h-4 w-4 mr-2" />
                  Staff ({filteredStaff.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="students" className="mt-4">
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {filteredLeadershipStudents.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">No students found</p>
                  ) : (
                    filteredLeadershipStudents.map(student => (
                      <Link
                        key={student.id}
                        href={`/students/${student.id}`}
                        className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer"
                        data-testid={`link-leadership-student-${student.id}`}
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
                        data-testid={`row-leadership-staff-${member.id}`}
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
  );
}

// Validation schema for student
const studentSchema = z.object({
  firstName: z.string().min(2, "First name is required"),
  lastName: z.string().min(2, "Last name is required"),
  enrollmentNumber: z.string().optional().nullable().or(z.literal("")),
  email: z.string().email("Invalid email address"),
  secondaryEmail: z.string().email("Invalid email address").optional().nullable().or(z.literal("")),
  dateOfBirth: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  role: z.string().min(1, "Role is required"),
  rank: z.string().min(1, "Rank is required"),
  country: z.string().min(1, "Country is required"),
  nationality: z.string().optional().nullable(),
  school: z.string().min(1, "School is required"),
  status: z.enum(["active", "inactive", "suspended"]),
  address: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  postalCode: z.string().optional().nullable(),
  emergencyContactName: z.string().optional().nullable(),
  emergencyContactPhone: z.string().optional().nullable(),
  emergencyContactRelation: z.string().optional().nullable(),
});

type StudentFormValues = z.infer<typeof studentSchema>;

export default function Students() {
  const { students, addStudent, deleteStudent, refreshStudents, beltRanks, locations } = useStore();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const canManageClasses = can("classes.manage" as any);
  const searchString = useSearch();
  const urlParams = new URLSearchParams(searchString);
  const initialTab = urlParams.get("tab") === "leadership" ? "leadership" : "students";
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    const params = new URLSearchParams(searchString);
    const tab = params.get("tab");
    if (tab === "leadership") {
      setActiveTab("leadership");
    }
  }, [searchString]);
  
  // Use saved belt ranks if available, otherwise fall back to defaults
  const availableBelts = beltRanks.length > 0 ? beltRanks : MOCK_BELTS;
  
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const { data: classesList = [] } = useQuery<ClassSession[]>({
    queryKey: ["classes"],
    queryFn: classesApi.getAll,
  });
  const [isEmailDialogOpen, setIsEmailDialogOpen] = useState(false);
  const [isGhlDialogOpen, setIsGhlDialogOpen] = useState(false);
  const [ghlSelectedTags, setGhlSelectedTags] = useState<Set<string>>(new Set());
  const [ghlAvailableTags, setGhlAvailableTags] = useState<string[]>([]);
  const [ghlTagsLoading, setGhlTagsLoading] = useState(false);
  const [ghlTagInput, setGhlTagInput] = useState("");
  const [ghlSyncAll, setGhlSyncAll] = useState(false);
  const [ghlOnlyNew, setGhlOnlyNew] = useState(true);
  const [ghlSyncing, setGhlSyncing] = useState(false);
  const [isMergeDialogOpen, setIsMergeDialogOpen] = useState(false);
  const [mergePrimaryId, setMergePrimaryId] = useState<string>("");
  const [merging, setMerging] = useState(false);
  const [emailClassId, setEmailClassId] = useState<string>("");
  const [emailRecipientIds, setEmailRecipientIds] = useState<Set<string>>(new Set());
  const [emailSubject, setEmailSubject] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [emailSending, setEmailSending] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [isAssignClassOpen, setIsAssignClassOpen] = useState(false);
  const [assignClassIds, setAssignClassIds] = useState<Set<string>>(new Set());
  const [assignClassSearch, setAssignClassSearch] = useState("");
  const [bulkAssigning, setBulkAssigning] = useState(false);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredStudents.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredStudents.map(s => s.id)));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    setBulkDeleting(true);
    try {
      const res = await fetch("/api/students/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ studentIds: Array.from(selectedIds) }),
      });
      const data = await res.json();
      if (res.ok) {
        toast({ title: `${data.deleted} student${data.deleted !== 1 ? 's' : ''} deleted` });
        setSelectedIds(new Set());
        refreshStudents();
      } else {
        toast({ title: data.message || "Failed to delete", variant: "destructive" });
      }
    } catch {
      toast({ title: "Failed to delete students", variant: "destructive" });
    }
    setBulkDeleting(false);
    setBulkDeleteConfirm(false);
  };

  const handleBulkAssignClasses = async () => {
    if (selectedIds.size === 0 || assignClassIds.size === 0) return;
    setBulkAssigning(true);
    const studentIds = Array.from(selectedIds);
    let totalEnrolled = 0;
    let totalAlready = 0;
    let totalFailed = 0;
    let totalSkippedTenant = 0;
    for (const classId of Array.from(assignClassIds)) {
      try {
        const res = await fetch(`/api/classes/${classId}/bulk-enroll`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ studentIds }),
        });
        const data = await res.json();
        if (res.ok) {
          totalEnrolled += data.enrolled || 0;
          totalAlready += data.alreadyEnrolled || 0;
          totalSkippedTenant += data.skippedNotInTenant || 0;
          totalFailed += Array.isArray(data.failed) ? data.failed.length : 0;
        } else {
          totalFailed += studentIds.length;
        }
      } catch {
        totalFailed += studentIds.length;
      }
    }
    setBulkAssigning(false);
    setIsAssignClassOpen(false);
    setAssignClassIds(new Set());
    setAssignClassSearch("");
    queryClient.invalidateQueries({ queryKey: ["classes"] });
    const parts: string[] = [];
    if (totalEnrolled) parts.push(`${totalEnrolled} enrolled`);
    if (totalAlready) parts.push(`${totalAlready} already in class`);
    if (totalSkippedTenant) parts.push(`${totalSkippedTenant} skipped (not in school)`);
    if (totalFailed) parts.push(`${totalFailed} failed`);
    toast({
      title: "Bulk assign complete",
      description: parts.length ? parts.join(" · ") : "No changes.",
      variant: totalFailed > 0 && totalEnrolled === 0 ? "destructive" : "default",
    });
  };

  const handleDeleteStudent = async () => {
    if (!deleteConfirm) return;
    try {
      await deleteStudent(deleteConfirm.id);
      toast({ title: "Student Removed", description: `${deleteConfirm.name} has been removed.` });
    } catch (error) {
      toast({ title: "Delete Failed", description: "Could not delete the student.", variant: "destructive" });
    } finally {
      setDeleteConfirm(null);
    }
  };

  const handleExportPoints = async () => {
    setIsExporting(true);
    try {
      const blob = await studentAwardsApi.exportCsv();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'student-points.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: "Export Complete", description: "Student points exported to CSV." });
    } catch (error) {
      toast({ title: "Export Failed", description: "Could not export student points.", variant: "destructive" });
    }
    setIsExporting(false);
  };

  const [isDownloadingStudents, setIsDownloadingStudents] = useState(false);
  const handleDownloadStudents = async () => {
    setIsDownloadingStudents(true);
    try {
      const res = await fetch('/api/reports/students', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to download');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'students.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: "Download Complete", description: "Student list exported to CSV." });
    } catch (error) {
      toast({ title: "Download Failed", description: "Could not download student list.", variant: "destructive" });
    }
    setIsDownloadingStudents(false);
  };
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0 });
  const [importResults, setImportResults] = useState<{ success: number; failed: number; errors: string[] }>({ success: 0, failed: 0, errors: [] });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [filters, setFilters] = useState({
    role: "all",
    rank: "all",
    status: "active",
    location: "all",
  });
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const parseCSV = (text: string): Record<string, string>[] => {
    const lines = text.trim().split('\n');
    if (lines.length < 2) return [];
    
    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
    const rows: Record<string, string>[] = [];
    
    for (let i = 1; i < lines.length; i++) {
      const values: string[] = [];
      let current = '';
      let inQuotes = false;
      
      for (const char of lines[i]) {
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          values.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      values.push(current.trim());
      
      const row: Record<string, string> = {};
      headers.forEach((header, index) => {
        row[header.toLowerCase().replace(/\s+/g, '')] = values[index] || '';
      });
      rows.push(row);
    }
    
    return rows;
  };

  const handleCSVImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setImportResults({ success: 0, failed: 0, errors: [] });

    try {
      const text = await file.text();
      const rows = parseCSV(text);
      
      if (rows.length === 0) {
        toast({ title: "Empty File", description: "No data found in CSV file", variant: "destructive" });
        setIsImporting(false);
        return;
      }

      setImportProgress({ current: 0, total: rows.length });
      let success = 0;
      let failed = 0;
      const errors: string[] = [];

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        try {
          const studentData = {
            firstName: row.firstname || row.first || row.name?.split(' ')[0] || '',
            lastName: row.lastname || row.last || row.name?.split(' ').slice(1).join(' ') || '',
            email: row.email || '',
            enrollmentNumber: row.enrollmentnumber || row.enrollment || row.studentid || row.id || `STU-${Date.now()}-${i}`,
            role: row.role || 'Student',
            rank: row.rank || row.belt || 'White Belt',
            beltColor: row.beltcolor || row.belt || 'white',
            status: (row.status as 'active' | 'inactive' | 'suspended') || 'active',
            country: row.country || '',
            school: row.school || row.location || '',
            phone: row.phone || row.telephone || null,
            address: row.address || null,
            city: row.city || null,
            postalCode: row.postalcode || row.zip || row.zipcode || null,
            emergencyContactName: row.emergencycontactname || row.emergencycontact || null,
            emergencyContactPhone: row.emergencycontactphone || row.emergencyphone || null,
            emergencyContactRelation: row.emergencycontactrelation || row.emergencyrelation || null,
            joinDate: row.joindate || new Date().toISOString().split('T')[0],
            attendanceRate: parseInt(row.attendancerate || '0') || 0,
          };

          if (!studentData.firstName || !studentData.lastName || !studentData.email) {
            throw new Error(`Row ${i + 2}: Missing required fields (firstName, lastName, or email)`);
          }

          await addStudent(studentData);
          success++;
        } catch (err: any) {
          failed++;
          errors.push(err.message || `Row ${i + 2}: Failed to import`);
        }
        setImportProgress({ current: i + 1, total: rows.length });
      }

      setImportResults({ success, failed, errors });
      
      if (success > 0) {
        toast({ 
          title: "Import Complete", 
          description: `Successfully imported ${success} student${success !== 1 ? 's' : ''}${failed > 0 ? `. ${failed} failed.` : ''}` 
        });
      } else {
        toast({ title: "Import Failed", description: "No students were imported", variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: "Import Error", description: err.message || "Failed to parse CSV file", variant: "destructive" });
    }

    setIsImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const form = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      enrollmentNumber: "",
      email: "",
      secondaryEmail: "",
      dateOfBirth: "",
      phone: "",
      role: "Student",
      rank: "",
      country: "",
      nationality: "",
      school: "",
      status: "active",
      address: "",
      city: "",
      postalCode: "",
      emergencyContactName: "",
      emergencyContactPhone: "",
      emergencyContactRelation: "",
    },
  });

  const filteredStudents = students.filter(student => {
    const matchesSearch = 
      student.firstName.toLowerCase().includes(searchTerm.toLowerCase()) || 
      student.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (student.enrollmentNumber && student.enrollmentNumber.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesRole = filters.role === "all" || student.role === filters.role;
    const matchesRank = filters.rank === "all" || student.rank === filters.rank;
    const matchesStatus = filters.status === "all" || student.status === filters.status;
    const matchesLocation = filters.location === "all" || student.school === filters.location;

    return matchesSearch && matchesRole && matchesRank && matchesStatus && matchesLocation;
  }).sort((a, b) => {
    const lastCmp = (a.lastName || "").localeCompare(b.lastName || "", undefined, { sensitivity: "base" });
    if (lastCmp !== 0) return lastCmp;
    return (a.firstName || "").localeCompare(b.firstName || "", undefined, { sensitivity: "base" });
  });

  const filteredIds = new Set(filteredStudents.map(s => s.id));
  useEffect(() => {
    setSelectedIds(prev => {
      const pruned = new Set([...prev].filter(id => filteredIds.has(id)));
      return pruned.size !== prev.size ? pruned : prev;
    });
  }, [searchTerm, filters.role, filters.rank, filters.status, filters.location]);

  const activeFilterCount = Object.values(filters).filter(v => v !== "all").length;

  const resetFilters = () => {
    setFilters({
      role: "all",
      rank: "all",
      status: "active",
      location: "all",
    });
  };

  const onSubmit = async (data: StudentFormValues) => {
    try {
      // Find belt color based on rank name from available belt ranks
      const selectedBelt = availableBelts.find(b => b.name === data.rank);
      
      const newStudent = {
        ...data,
        joinDate: new Date().toISOString().split('T')[0],
        beltColor: selectedBelt ? selectedBelt.color : "white",
        beltStripe: selectedBelt?.stripe || undefined,
        attendanceRate: 0,
        lastAttendance: "Never",
      };

      await addStudent(newStudent);
      setIsAddDialogOpen(false);
      form.reset();
      toast({
        title: "Student Added",
        description: `${data.firstName} ${data.lastName} has been successfully registered.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add student. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <Layout>
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back">
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">Students</h1>
          </div>
          <p className="text-muted-foreground">Manage profiles, ranks, and attendance</p>
        </div>
        
        <div className="flex gap-2 flex-wrap">
          <Button 
            variant="outline" 
            onClick={handleDownloadStudents}
            disabled={isDownloadingStudents}
            data-testid="button-download-csv"
          >
            {isDownloadingStudents ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Download className="w-4 h-4 mr-2" />
            )}
            Download CSV
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setIsEmailDialogOpen(true);
              setEmailClassId("");
              setEmailRecipientIds(new Set());
              setEmailSubject("");
              setEmailMessage("");
            }}
            data-testid="button-email-class"
          >
            <Mail className="w-4 h-4 mr-2" />
            Email Class
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setIsGhlDialogOpen(true);
              setGhlSelectedTags(new Set());
              setGhlTagInput("");
              setGhlSyncAll(false);
              setGhlOnlyNew(true);
            }}
            data-testid="button-ghl-import-students"
          >
            <Download className="w-4 h-4 mr-2" />
            Import from GHL
          </Button>
          <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="button-import-csv">
                <Upload className="w-4 h-4 mr-2" />
                Import CSV
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-[95vw] sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Import Students from CSV</DialogTitle>
                <DialogDescription>
                  Upload a CSV file with student data. Required columns: firstName, lastName, email
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-4 py-4">
                <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-8 text-center">
                  <FileSpreadsheet className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-sm text-muted-foreground mb-4">
                    Upload a CSV file with student information
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv"
                    onChange={handleCSVImport}
                    className="hidden"
                    data-testid="input-csv-file"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isImporting}
                    data-testid="button-select-csv"
                  >
                    {isImporting ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Importing ({importProgress.current}/{importProgress.total})
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-2" />
                        Select CSV File
                      </>
                    )}
                  </Button>
                </div>

                {importResults.success > 0 || importResults.failed > 0 ? (
                  <div className="space-y-2">
                    <div className="flex gap-4 text-sm">
                      <span className="text-green-600">Imported: {importResults.success}</span>
                      {importResults.failed > 0 && (
                        <span className="text-red-600">Failed: {importResults.failed}</span>
                      )}
                    </div>
                    {importResults.errors.length > 0 && (
                      <div className="max-h-32 overflow-y-auto text-xs text-red-600 bg-red-50 dark:bg-red-950 p-2 rounded">
                        {importResults.errors.map((err, i) => (
                          <div key={i}>{err}</div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}

                <div className="text-xs text-muted-foreground space-y-1">
                  <p><strong>Supported columns:</strong></p>
                  <p>firstName, lastName, email (required)</p>
                  <p>enrollmentNumber, role, rank, beltColor, status, country, school, phone, address, city, postalCode</p>
                  <p>emergencyContactName, emergencyContactPhone, emergencyContactRelation</p>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setIsImportDialogOpen(false)}>
                  Close
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={isEmailDialogOpen} onOpenChange={(open) => { if (!emailSending) setIsEmailDialogOpen(open); }}>
            <DialogContent className="max-w-[95vw] sm:max-w-[640px] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Email a Class</DialogTitle>
                <DialogDescription>
                  Choose a class, pick which students to include, then write your message.
                </DialogDescription>
              </DialogHeader>
              {(() => {
                const selectedClass = classesList.find(c => c.id === emailClassId);
                const roster = selectedClass
                  ? students.filter(s => selectedClass.studentIds?.includes(s.id))
                  : [];
                const rosterWithEmail = roster.filter(s => !!(s.email || (s as any).billingEmail || (s as any).secondaryEmail));
                const allChecked = rosterWithEmail.length > 0 && rosterWithEmail.every(s => emailRecipientIds.has(s.id));
                const toggleAll = () => {
                  if (allChecked) {
                    setEmailRecipientIds(new Set());
                  } else {
                    setEmailRecipientIds(new Set(rosterWithEmail.map(s => s.id)));
                  }
                };
                const toggleOne = (id: string) => {
                  const next = new Set(emailRecipientIds);
                  if (next.has(id)) next.delete(id); else next.add(id);
                  setEmailRecipientIds(next);
                };
                return (
                  <div className="space-y-4 py-2">
                    <div>
                      <Label className="mb-1 block">Class</Label>
                      <Select
                        value={emailClassId}
                        onValueChange={(v) => {
                          setEmailClassId(v);
                          const cls = classesList.find(c => c.id === v);
                          const ids = cls ? students
                            .filter(s => cls.studentIds?.includes(s.id))
                            .filter(s => !!(s.email || (s as any).billingEmail || (s as any).secondaryEmail))
                            .map(s => s.id) : [];
                          setEmailRecipientIds(new Set(ids));
                        }}
                      >
                        <SelectTrigger data-testid="select-email-class">
                          <SelectValue placeholder="Select a class..." />
                        </SelectTrigger>
                        <SelectContent>
                          {classesList.map(c => (
                            <SelectItem key={c.id} value={c.id} data-testid={`option-email-class-${c.id}`}>
                              {c.name} — {c.day} {c.time}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {selectedClass && (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <Label>Recipients ({emailRecipientIds.size} selected)</Label>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={toggleAll}
                            disabled={rosterWithEmail.length === 0}
                            data-testid="button-email-toggle-all"
                          >
                            {allChecked ? "Deselect all" : "Select all"}
                          </Button>
                        </div>
                        <div className="border rounded-md max-h-56 overflow-y-auto divide-y">
                          {roster.length === 0 ? (
                            <p className="p-4 text-sm text-muted-foreground">No students in this class.</p>
                          ) : (
                            roster.map(s => {
                              const recipientEmail = s.email || (s as any).billingEmail || (s as any).secondaryEmail;
                              const hasEmail = !!recipientEmail;
                              return (
                                <label
                                  key={s.id}
                                  className={`flex items-center gap-3 px-3 py-2 ${hasEmail ? "cursor-pointer hover-elevate" : "opacity-60"}`}
                                  data-testid={`row-email-recipient-${s.id}`}
                                >
                                  <Checkbox
                                    checked={emailRecipientIds.has(s.id)}
                                    onCheckedChange={() => hasEmail && toggleOne(s.id)}
                                    disabled={!hasEmail}
                                    data-testid={`checkbox-email-recipient-${s.id}`}
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="text-sm font-medium truncate">{s.firstName} {s.lastName}</div>
                                    <div className="text-xs text-muted-foreground truncate">
                                      {hasEmail ? recipientEmail : "No email on file"}
                                    </div>
                                  </div>
                                </label>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}

                    <div>
                      <Label htmlFor="email-subject" className="mb-1 block">Subject</Label>
                      <Input
                        id="email-subject"
                        value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)}
                        placeholder="e.g. Class cancelled this Friday"
                        data-testid="input-email-subject"
                      />
                    </div>

                    <div>
                      <Label htmlFor="email-message" className="mb-1 block">Message</Label>
                      <Textarea
                        id="email-message"
                        value={emailMessage}
                        onChange={(e) => setEmailMessage(e.target.value)}
                        placeholder="Write your message to the class..."
                        rows={8}
                        data-testid="textarea-email-message"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        Each student will receive a personal greeting at the top.
                      </p>
                    </div>
                  </div>
                );
              })()}
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setIsEmailDialogOpen(false)}
                  disabled={emailSending}
                  data-testid="button-email-cancel"
                >
                  Cancel
                </Button>
                <Button
                  onClick={async () => {
                    if (!emailSubject.trim() || !emailMessage.trim() || emailRecipientIds.size === 0) {
                      toast({ title: "Missing info", description: "Pick at least one student and fill in the subject and message.", variant: "destructive" });
                      return;
                    }
                    setEmailSending(true);
                    try {
                      const res = await apiRequest("POST", "/api/students/email-bulk", {
                        studentIds: Array.from(emailRecipientIds),
                        subject: emailSubject.trim(),
                        message: emailMessage,
                      });
                      const data = await res.json();
                      const parts = [`${data.sent} sent`];
                      if (data.failed) parts.push(`${data.failed} failed`);
                      if (data.skippedNoEmail) parts.push(`${data.skippedNoEmail} no email`);
                      toast({
                        title: data.sent > 0 ? "Emails sent" : "No emails sent",
                        description: parts.join(" · "),
                        variant: data.sent > 0 ? "default" : "destructive",
                      });
                      if (data.sent > 0) setIsEmailDialogOpen(false);
                    } catch (e: any) {
                      toast({ title: "Failed to send", description: e?.message || "Could not send emails.", variant: "destructive" });
                    } finally {
                      setEmailSending(false);
                    }
                  }}
                  disabled={emailSending || emailRecipientIds.size === 0 || !emailSubject.trim() || !emailMessage.trim()}
                  data-testid="button-email-send"
                >
                  {emailSending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Mail className="w-4 h-4 mr-2" />}
                  Send to {emailRecipientIds.size} {emailRecipientIds.size === 1 ? "student" : "students"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={isMergeDialogOpen} onOpenChange={(open) => { if (!merging) setIsMergeDialogOpen(open); }}>
            <DialogContent className="max-w-[95vw] sm:max-w-[640px] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Merge {selectedIds.size} Students</DialogTitle>
                <DialogDescription>
                  Pick the student to keep. All attendance, payments, enrollments, awards, badges, messages, and other records from the others will be transferred to the kept student. The other student records will then be deleted. This cannot be undone.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2 py-2 max-h-[50vh] overflow-y-auto">
                {Array.from(selectedIds).map((id) => {
                  const s = students.find((st) => st.id === id);
                  if (!s) return null;
                  const isPrimary = id === mergePrimaryId;
                  return (
                    <label
                      key={id}
                      className={`flex items-center gap-3 p-3 border rounded-md cursor-pointer ${isPrimary ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}
                      data-testid={`merge-option-${id}`}
                    >
                      <input
                        type="radio"
                        name="merge-primary"
                        checked={isPrimary}
                        onChange={() => setMergePrimaryId(id)}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium">{s.firstName} {s.lastName}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {s.email || "no email"} · {s.phone || "no phone"} · {s.enrollmentNumber || "no enrolment"}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {s.rank} · {s.school} · joined {s.joinDate}
                        </div>
                      </div>
                      {isPrimary ? (
                        <Badge variant="default">Keep</Badge>
                      ) : (
                        <Badge variant="outline" className="text-destructive border-destructive/40">Will be deleted</Badge>
                      )}
                    </label>
                  );
                })}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsMergeDialogOpen(false)} disabled={merging}>Cancel</Button>
                <Button
                  variant="destructive"
                  disabled={merging || !mergePrimaryId || selectedIds.size < 2}
                  onClick={async () => {
                    setMerging(true);
                    try {
                      const duplicateIds = Array.from(selectedIds).filter(id => id !== mergePrimaryId);
                      const resp = await fetch("/api/students/merge", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        credentials: "include",
                        body: JSON.stringify({ primaryId: mergePrimaryId, duplicateIds }),
                      });
                      const data = await resp.json();
                      if (!resp.ok) throw new Error(data.message || "Merge failed");
                      const fields = data.profileFieldsFilled?.length ? ` Filled: ${data.profileFieldsFilled.join(", ")}.` : "";
                      toast({ title: "Merge complete", description: `Merged ${data.merged} student${data.merged === 1 ? "" : "s"} into 1.${fields}` });
                      setIsMergeDialogOpen(false);
                      setSelectedIds(new Set());
                      setMergePrimaryId("");
                      await refreshStudents();
                      queryClient.invalidateQueries({ queryKey: ["students"] });
                    } catch (e: any) {
                      toast({ title: "Merge failed", description: e.message, variant: "destructive" });
                    } finally {
                      setMerging(false);
                    }
                  }}
                  data-testid="button-confirm-merge"
                >
                  {merging ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Users className="w-4 h-4 mr-2" />}
                  Merge into selected
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={isGhlDialogOpen} onOpenChange={(open) => { if (!ghlSyncing) setIsGhlDialogOpen(open); }}>
            <DialogContent className="max-w-[95vw] sm:max-w-[640px] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Import Students from GoHighLevel</DialogTitle>
                <DialogDescription>
                  Pulls contacts from your connected GHL location and creates student records. Existing students (matched by email, phone, or name) are never duplicated.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Filter by tags (leave empty to import everyone)</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        setGhlTagsLoading(true);
                        try {
                          const resp = await fetch("/api/ghl/tags", { credentials: "include" });
                          if (!resp.ok) throw new Error(await resp.text());
                          const data = await resp.json();
                          const list = Array.isArray(data) ? data : (data.tags || []);
                          const names: string[] = list.map((t: any) => typeof t === "string" ? t : (t?.name || "")).filter(Boolean);
                          setGhlAvailableTags(Array.from(new Set(names)));
                        } catch (e: any) {
                          toast({ title: "Failed to load tags", description: e.message, variant: "destructive" });
                        } finally {
                          setGhlTagsLoading(false);
                        }
                      }}
                      disabled={ghlTagsLoading}
                      data-testid="button-load-ghl-tags"
                    >
                      {ghlTagsLoading ? <Loader2 className="w-3 h-3 mr-2 animate-spin" /> : null}
                      Load my GHL tags
                    </Button>
                  </div>
                  {ghlAvailableTags.length > 0 && (
                    <div className="flex flex-wrap gap-1 p-2 border rounded-md bg-muted/30 max-h-40 overflow-y-auto">
                      {ghlAvailableTags.map((tag) => {
                        const selected = ghlSelectedTags.has(tag);
                        return (
                          <Badge
                            key={tag}
                            variant={selected ? "default" : "outline"}
                            className="cursor-pointer"
                            onClick={() => {
                              const next = new Set(ghlSelectedTags);
                              if (selected) next.delete(tag); else next.add(tag);
                              setGhlSelectedTags(next);
                            }}
                            data-testid={`chip-ghl-tag-${tag}`}
                          >
                            {tag}
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <Input
                      placeholder="Type a tag and press Enter"
                      value={ghlTagInput}
                      onChange={(e) => setGhlTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && ghlTagInput.trim()) {
                          e.preventDefault();
                          const next = new Set(ghlSelectedTags);
                          next.add(ghlTagInput.trim());
                          setGhlSelectedTags(next);
                          setGhlTagInput("");
                        }
                      }}
                      data-testid="input-ghl-tag"
                    />
                  </div>
                  {ghlSelectedTags.size > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {Array.from(ghlSelectedTags).map((tag) => (
                        <Badge key={tag} variant="default" className="cursor-pointer" onClick={() => {
                          const next = new Set(ghlSelectedTags);
                          next.delete(tag);
                          setGhlSelectedTags(next);
                        }}>
                          {tag} ×
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={ghlSyncAll} onCheckedChange={(v) => setGhlSyncAll(!!v)} data-testid="checkbox-ghl-sync-all" />
                  Import all contacts (ignore tag filter)
                </label>
                <label className="flex items-start gap-2 text-sm">
                  <Checkbox className="mt-0.5" checked={ghlOnlyNew} onCheckedChange={(v) => setGhlOnlyNew(!!v)} data-testid="checkbox-ghl-only-new" />
                  <span>
                    Only import new contacts
                    <span className="block text-xs text-muted-foreground font-normal">
                      Students already in the app (matched by email, phone, or name) are left untouched. Untick to also update existing students with missing details from GHL.
                    </span>
                  </span>
                </label>
                <p className="text-xs text-muted-foreground">
                  New students get a default belt rank, today's join date, and your school's default location/country. You can edit these after import.
                </p>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsGhlDialogOpen(false)} disabled={ghlSyncing}>Cancel</Button>
                <Button
                  onClick={async () => {
                    if (!ghlSyncAll && ghlSelectedTags.size === 0) {
                      toast({ title: "Pick at least one tag", description: "Or check 'Import all contacts'.", variant: "destructive" });
                      return;
                    }
                    setGhlSyncing(true);
                    try {
                      const resp = await fetch("/api/ghl/sync-students", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        credentials: "include",
                        body: JSON.stringify({ selectedTags: ghlSyncAll ? [] : Array.from(ghlSelectedTags), onlyNew: ghlOnlyNew }),
                      });
                      const data = await resp.json();
                      if (!resp.ok) throw new Error(data.message || "Sync failed");
                      toast({
                        title: "GHL import complete",
                        description: ghlOnlyNew
                          ? `${data.synced} new student${data.synced === 1 ? "" : "s"} imported, ${data.unchanged} already in the app (skipped), ${data.skipped} skipped (of ${data.matchedTags} matched / ${data.totalFetched} total).`
                          : `${data.synced} new, ${data.merged} updated, ${data.unchanged} unchanged, ${data.skipped} skipped (of ${data.matchedTags} matched / ${data.totalFetched} total).`,
                      });
                      queryClient.invalidateQueries({ queryKey: ["students"] });
                      setIsGhlDialogOpen(false);
                    } catch (e: any) {
                      toast({ title: "Import failed", description: e.message, variant: "destructive" });
                    } finally {
                      setGhlSyncing(false);
                    }
                  }}
                  disabled={ghlSyncing}
                  data-testid="button-ghl-sync-students-confirm"
                >
                  {ghlSyncing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
                  {ghlSyncAll ? "Import all" : `Import ${ghlSelectedTags.size} tag${ghlSelectedTags.size === 1 ? "" : "s"}`}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-primary hover:bg-primary/90 text-white" data-testid="button-add-student">
                <UserPlus className="w-4 h-4 mr-2" />
                Add Student
              </Button>
            </DialogTrigger>
          <DialogContent className="max-w-[95vw] sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Student</DialogTitle>
              <DialogDescription>
                Enter the student's details. Click save when you're done.
              </DialogDescription>
            </DialogHeader>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Doe" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="enrollmentNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Enrollment No.</FormLabel>
                        <FormControl>
                          <Input placeholder="Auto-generated if left blank" {...field} value={field.value || ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input placeholder="john@example.com" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="secondaryEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Secondary Email (optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="parent@example.com" {...field} value={field.value || ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="dateOfBirth"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Date of Birth</FormLabel>
                        <FormControl>
                          <Input type="date" data-testid="input-date-of-birth" {...field} value={field.value || ''} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone</FormLabel>
                        <FormControl>
                          <Input placeholder="Optional" data-testid="input-phone-add" {...field} value={field.value || ''} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="rank"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Rank</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select rank" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {availableBelts.map((belt) => (
                              <SelectItem key={belt.id} value={belt.name}>{belt.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="role"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Role</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select role" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Student">Student</SelectItem>
                            <SelectItem value="Assistant">Assistant</SelectItem>
                            <SelectItem value="Instructor">Instructor</SelectItem>
                            <SelectItem value="Master">Master</SelectItem>
                            <SelectItem value="Program Director">Program Director</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                  
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="active">Active</SelectItem>
                          <SelectItem value="inactive">Inactive</SelectItem>
                          <SelectItem value="suspended">Suspended</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                   <FormField
                    control={form.control}
                    name="country"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Country</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ""}>
                          <FormControl>
                            <SelectTrigger data-testid="select-country">
                              <SelectValue placeholder="Select country..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {["England", "Scotland", "Wales", "Northern Ireland", "Ireland", "United Kingdom", "United States", "Canada", "Australia", "New Zealand", "South Africa", "France", "Germany", "Spain", "Italy", "Netherlands", "Belgium", "Portugal", "Brazil", "Japan", "South Korea", "China", "India", "Philippines", "Thailand", "Poland", "Sweden", "Norway", "Denmark", "Finland", "Austria", "Switzerland", "Mexico", "Argentina", "Colombia", "Nigeria", "Kenya", "Ghana", "Egypt", "Other"].map((c) => (
                              <SelectItem key={c} value={c}>{c}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="nationality"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nationality (optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. British" {...field} value={field.value || ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="school"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>School Branch</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ""}>
                          <FormControl>
                            <SelectTrigger data-testid="select-school-branch">
                              <SelectValue placeholder="Select a branch" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {locations.map((location) => (
                              <SelectItem key={location.id} value={location.name}>
                                {location.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <Separator className="my-4" />
                <h4 className="font-medium text-sm mb-3">Contact Details (Optional)</h4>

                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ""} placeholder="+1 234 567 8900" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Street Address</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ""} placeholder="123 Main Street" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>City</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value || ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="postalCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Postal Code</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value || ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <Separator className="my-4" />
                <h4 className="font-medium text-sm mb-3">Emergency Contact (Optional)</h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="emergencyContactName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contact Name</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value || ""} placeholder="Jane Doe" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="emergencyContactRelation"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Relationship</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value || ""} placeholder="Parent, Spouse, etc." />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="emergencyContactPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Emergency Phone</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value || ""} placeholder="+1 234 567 8900" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter className="mt-6">
                  <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button>
                  <Button type="submit">Save Student</Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="students" data-testid="tab-students">
            <Users className="h-4 w-4 mr-2" />
            Students
          </TabsTrigger>
          <TabsTrigger value="leadership" data-testid="tab-leadership">
            <Award className="h-4 w-4 mr-2" />
            Leadership
          </TabsTrigger>
        </TabsList>

        <TabsContent value="students">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <CardTitle>All Students</CardTitle>
              {activeFilterCount > 0 && (
                <Button variant="ghost" size="sm" onClick={resetFilters} className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground">
                  <X className="mr-2 h-3 w-3" />
                  Reset Filters
                </Button>
              )}
            </div>
            
            <div className="flex flex-col md:flex-row gap-3 items-start md:items-center justify-between">
              <div className="relative w-full md:w-72">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Search students..." 
                  className="pl-8" 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              
              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                <Select value={filters.role} onValueChange={(val) => setFilters({...filters, role: val})}>
                  <SelectTrigger className="w-full md:w-[140px] h-9 text-xs">
                    <SelectValue placeholder="Filter Role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    <SelectItem value="Student">Student</SelectItem>
                    <SelectItem value="Assistant">Assistant</SelectItem>
                    <SelectItem value="Instructor">Instructor</SelectItem>
                    <SelectItem value="Master">Master</SelectItem>
                    <SelectItem value="Program Director">Program Director</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={filters.rank} onValueChange={(val) => setFilters({...filters, rank: val})}>
                  <SelectTrigger className="w-full md:w-[140px] h-9 text-xs">
                    <SelectValue placeholder="Filter Rank" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Ranks</SelectItem>
                    {availableBelts.map((belt) => (
                      <SelectItem key={belt.id} value={belt.name}>{belt.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={filters.status} onValueChange={(val) => setFilters({...filters, status: val})}>
                  <SelectTrigger className="w-full md:w-[140px] h-9 text-xs">
                    <SelectValue placeholder="Filter Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={filters.location} onValueChange={(val) => setFilters({...filters, location: val})}>
                  <SelectTrigger className="w-full md:w-[160px] h-9 text-xs" data-testid="select-filter-location">
                    <SelectValue placeholder="Filter Location" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Locations</SelectItem>
                    {locations.map((loc) => (
                      <SelectItem key={loc.id} value={loc.name}>{loc.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {selectedIds.size > 0 && (
            <div className="flex items-center gap-3 p-3 mb-4 rounded-lg border bg-destructive/5 border-destructive/20">
              <CheckSquare className="w-4 h-4 text-destructive" />
              <span className="text-sm font-medium">{selectedIds.size} student{selectedIds.size !== 1 ? 's' : ''} selected</span>
              <div className="flex-1" />
              <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())} data-testid="button-clear-selection">
                Clear
              </Button>
              {selectedIds.size >= 2 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setMergePrimaryId(Array.from(selectedIds)[0]);
                    setIsMergeDialogOpen(true);
                  }}
                  data-testid="button-bulk-merge"
                >
                  <Users className="w-4 h-4 mr-1" />
                  Merge Selected
                </Button>
              )}
              {canManageClasses && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsAssignClassOpen(true)}
                  data-testid="button-bulk-assign-class"
                >
                  <Swords className="w-4 h-4 mr-1" />
                  Assign to Class
                </Button>
              )}
              <Button variant="destructive" size="sm" onClick={() => setBulkDeleteConfirm(true)} data-testid="button-bulk-delete">
                <Trash2 className="w-4 h-4 mr-1" />
                Delete Selected
              </Button>
            </div>
          )}
          <div className="overflow-x-auto -mx-6 px-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={filteredStudents.length > 0 && selectedIds.size === filteredStudents.length}
                    onCheckedChange={toggleSelectAll}
                    data-testid="checkbox-select-all"
                  />
                </TableHead>
                <TableHead>Student</TableHead>
                <TableHead className="hidden md:table-cell">Enrollment No.</TableHead>
                <TableHead>Rank</TableHead>
                <TableHead className="hidden sm:table-cell">Status</TableHead>
                <TableHead className="hidden lg:table-cell">Time at Grade</TableHead>
                <TableHead className="hidden md:table-cell">Attendance</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredStudents.length > 0 ? (
                filteredStudents.map((student) => (
                  <TableRow 
                    key={student.id} 
                    className="group cursor-pointer hover:bg-muted/50"
                    onClick={() => setLocation(`/students/${student.id}`)}
                  >
                    <TableCell className="w-10" onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedIds.has(student.id)}
                        onCheckedChange={() => toggleSelect(student.id)}
                        data-testid={`checkbox-student-${student.id}`}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 border">
                          <AvatarImage src={student.photoUrl || undefined} alt={`${student.firstName} ${student.lastName}`} />
                          <AvatarFallback className="text-xs font-medium">
                            {student.firstName[0]}{student.lastName[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col">
                          <span className="text-base flex items-center gap-2">
                            {student.firstName} {student.lastName}
                            {student.role && student.role !== 'Student' && (
                              <Badge variant="secondary" className="text-[10px] h-4 px-1">{student.role}</Badge>
                            )}
                          </span>
                          <span className="text-xs text-muted-foreground">{student.email}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <span className="font-mono text-sm text-muted-foreground">{student.enrollmentNumber || "N/A"}</span>
                    </TableCell>
                    <TableCell>
                      {student.beltColor && student.rank ? (
                        <BeltBadge color={student.beltColor} stripe={student.beltStripe} stripeCount={student.stripeCount || 0} {...findBeltRankDisplay(availableBelts, student.beltColor, student.rank)} className="px-4 py-1.5 text-xs font-medium">
                          {student.rank}
                        </BeltBadge>
                      ) : (
                        <span className="text-xs text-muted-foreground">No Belt</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${student.status === 'active' ? 'bg-green-500' : 'bg-red-400'}`}></span>
                        <span className="capitalize text-sm">{student.status}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {(() => {
                        const promoDate = student.lastPromotedAt;
                        if (!promoDate) {
                          const joinDate = student.joinDate;
                          if (!joinDate) return <span className="text-xs text-muted-foreground">-</span>;
                          const days = Math.floor((Date.now() - new Date(joinDate).getTime()) / (1000 * 60 * 60 * 24));
                          const months = Math.floor(days / 30);
                          const label = months >= 12 ? `${Math.floor(months / 12)}y ${months % 12}m` : months > 0 ? `${months}m` : `${days}d`;
                          return (
                            <div className="flex flex-col">
                              <span className={`text-sm font-medium ${months >= 12 ? 'text-red-600' : months >= 6 ? 'text-amber-600' : 'text-foreground'}`}>{label}</span>
                              <span className="text-[10px] text-muted-foreground">since joined</span>
                            </div>
                          );
                        }
                        const days = Math.floor((Date.now() - new Date(promoDate).getTime()) / (1000 * 60 * 60 * 24));
                        const months = Math.floor(days / 30);
                        const label = months >= 12 ? `${Math.floor(months / 12)}y ${months % 12}m` : months > 0 ? `${months}m` : `${days}d`;
                        const dateStr = new Date(promoDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit" });
                        return (
                          <div className="flex flex-col">
                            <span className={`text-sm font-medium ${months >= 12 ? 'text-red-600' : months >= 6 ? 'text-amber-600' : 'text-foreground'}`} data-testid={`text-time-at-grade-${student.id}`}>{label}</span>
                            <span className="text-[10px] text-muted-foreground">{dateStr}</span>
                          </div>
                        );
                      })()}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-2 bg-secondary rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-primary" 
                            style={{ width: `${student.attendanceRate}%` }}
                          ></div>
                        </div>
                        <span className="text-xs text-muted-foreground">{student.attendanceRate}%</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setLocation(`/students/${student.id}`)}>
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem 
                            className="text-destructive focus:text-destructive"
                            onClick={() => setDeleteConfirm({ id: student.id, name: `${student.firstName} ${student.lastName}` })}
                            data-testid={`button-delete-student-${student.id}`}
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete Student
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center">
                    No results found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          </div>
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Student</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deleteConfirm?.name}"? This will remove all their attendance records and cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteStudent} data-testid="button-confirm-delete">Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isAssignClassOpen} onOpenChange={(o) => { setIsAssignClassOpen(o); if (!o) { setAssignClassIds(new Set()); setAssignClassSearch(""); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Assign {selectedIds.size} Student{selectedIds.size !== 1 ? 's' : ''} to Classes</DialogTitle>
            <DialogDescription>
              Pick one or more classes (e.g. Kickboxing, Karate, Jiu Jitsu). Students already enrolled in a class will be skipped.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              placeholder="Search classes…"
              value={assignClassSearch}
              onChange={(e) => setAssignClassSearch(e.target.value)}
              data-testid="input-assign-class-search"
            />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{assignClassIds.size} class{assignClassIds.size !== 1 ? 'es' : ''} selected</span>
              {assignClassIds.size > 0 && (
                <button
                  type="button"
                  className="hover:underline"
                  onClick={() => setAssignClassIds(new Set())}
                  data-testid="button-clear-class-selection"
                >
                  Clear class selection
                </button>
              )}
            </div>
            <div className="max-h-72 overflow-y-auto border rounded-md divide-y">
              {(() => {
                const q = assignClassSearch.trim().toLowerCase();
                const filtered = classesList.filter((c: any) => {
                  if (!q) return true;
                  return [c.name, c.location, c.instructor, c.day, c.level]
                    .filter(Boolean)
                    .some((v: string) => String(v).toLowerCase().includes(q));
                });
                if (filtered.length === 0) {
                  return <p className="text-sm text-muted-foreground p-4 text-center">No classes match.</p>;
                }
                return filtered.map((c: any) => {
                  const checked = assignClassIds.has(c.id);
                  return (
                    <label
                      key={c.id}
                      className="flex items-start gap-3 p-3 cursor-pointer hover:bg-muted/40"
                      data-testid={`row-assign-class-${c.id}`}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => {
                          setAssignClassIds(prev => {
                            const next = new Set(prev);
                            if (next.has(c.id)) next.delete(c.id); else next.add(c.id);
                            return next;
                          });
                        }}
                        data-testid={`checkbox-assign-class-${c.id}`}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{c.name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {[c.day, c.time, c.location, c.instructor].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <Badge variant="outline" className="shrink-0 text-xs">
                        {c.enrolled ?? 0}/{c.capacity ?? "∞"}
                      </Badge>
                    </label>
                  );
                });
              })()}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAssignClassOpen(false)}>Cancel</Button>
            <Button
              onClick={handleBulkAssignClasses}
              disabled={bulkAssigning || assignClassIds.size === 0 || selectedIds.size === 0}
              data-testid="button-confirm-bulk-assign"
            >
              {bulkAssigning ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <UserPlus className="w-4 h-4 mr-2" />}
              Assign to {assignClassIds.size} Class{assignClassIds.size !== 1 ? 'es' : ''}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkDeleteConfirm} onOpenChange={setBulkDeleteConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {selectedIds.size} Student{selectedIds.size !== 1 ? 's' : ''}?</DialogTitle>
            <DialogDescription>
              This will permanently delete {selectedIds.size} student{selectedIds.size !== 1 ? 's' : ''} and all their attendance records. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkDeleteConfirm(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleBulkDelete} disabled={bulkDeleting} data-testid="button-confirm-bulk-delete">
              {bulkDeleting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
              Delete {selectedIds.size} Student{selectedIds.size !== 1 ? 's' : ''}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
        </TabsContent>

        <TabsContent value="leadership">
          <LeadershipTab />
        </TabsContent>
      </Tabs>
    </Layout>
  );
}
