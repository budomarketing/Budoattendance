import { useState, useEffect } from "react";
import { Link } from "wouter";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { leadershipLevelsApi, leadershipMembersApi, trainingItemsApi, staffApi, studentsApi, apiRequest, type LeadershipLevel, type LeadershipMember, type TrainingItem, type StaffMember, type Student } from "@/lib/api";
import { 
  Award, 
  ArrowLeft, 
  Plus,
  Pencil,
  Archive,
  ChevronUp,
  ChevronDown,
  Loader2,
  GripVertical,
  ClipboardList,
  Layers,
  BookOpen,
  Users,
  FileText,
  Video,
  Link as LinkIcon,
  Upload
} from "lucide-react";

interface Responsibility {
  id: string;
  name: string;
  description: string | null;
  isActive: number;
}

const STORAGE_KEY = "leadership_responsibilities";

function loadResponsibilitiesFromStorage(): Responsibility[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveResponsibilitiesToStorage(responsibilities: Responsibility[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(responsibilities));
}

export default function LeadershipSettings() {
  const { toast } = useToast();
  const [levels, setLevels] = useState<LeadershipLevel[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingLevel, setEditingLevel] = useState<LeadershipLevel | null>(null);
  const [archivingLevel, setArchivingLevel] = useState<LeadershipLevel | null>(null);
  
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formRequirements, setFormRequirements] = useState("");
  const [formMinMonths, setFormMinMonths] = useState("");
  const [formColour, setFormColour] = useState("");
  const [formBadgeLabel, setFormBadgeLabel] = useState("");

  const [responsibilities, setResponsibilities] = useState<Responsibility[]>([]);
  const [showAddResponsibilityDialog, setShowAddResponsibilityDialog] = useState(false);
  const [editingResponsibility, setEditingResponsibility] = useState<Responsibility | null>(null);

  const [trainingItems, setTrainingItems] = useState<TrainingItem[]>([]);
  const [trainingLoading, setTrainingLoading] = useState(true);
  const [showAddTrainingDialog, setShowAddTrainingDialog] = useState(false);
  const [editingTrainingItem, setEditingTrainingItem] = useState<TrainingItem | null>(null);
  const [archivingTrainingItem, setArchivingTrainingItem] = useState<TrainingItem | null>(null);
  const [trainingFormTitle, setTrainingFormTitle] = useState("");
  const [trainingFormDescription, setTrainingFormDescription] = useState("");
  const [trainingFormContentType, setTrainingFormContentType] = useState<string>("link");
  const [trainingFormContentUrl, setTrainingFormContentUrl] = useState("");
  const [trainingFormContentText, setTrainingFormContentText] = useState("");
  const [uploadingFile, setUploadingFile] = useState(false);

  const [mentors, setMentors] = useState<StaffMember[]>([]);
  const [mentorsLoading, setMentorsLoading] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [leadershipMembers, setLeadershipMembers] = useState<LeadershipMember[]>([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [assigningMentor, setAssigningMentor] = useState<LeadershipMember | null>(null);
  const [selectedMentorId, setSelectedMentorId] = useState<string>("");
  const [showAddMemberDialog, setShowAddMemberDialog] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState<string>("");
  const [memberTitle, setMemberTitle] = useState<string>("");
  const [archivingMember, setArchivingMember] = useState<LeadershipMember | null>(null);
  const [archivingResponsibility, setArchivingResponsibility] = useState<Responsibility | null>(null);
  const [respFormName, setRespFormName] = useState("");
  const [respFormDescription, setRespFormDescription] = useState("");

  useEffect(() => {
    loadLevels();
    loadTrainingItems();
    loadMentors();
    loadStudents();
    loadLeadershipMembers();
    setResponsibilities(loadResponsibilitiesFromStorage().filter(r => r.isActive === 1));
  }, []);

  const loadLevels = async () => {
    try {
      const data = await leadershipLevelsApi.getAll();
      setLevels(data.filter(l => l.isActive === 1));
    } catch (error) {
      toast({ title: "Error", description: "Failed to load leadership levels", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const loadTrainingItems = async () => {
    try {
      const data = await trainingItemsApi.getAll();
      setTrainingItems(data.filter(t => t.isActive === 1));
    } catch (error) {
      console.error("Failed to load training items:", error);
    } finally {
      setTrainingLoading(false);
    }
  };

  const loadMentors = async () => {
    try {
      const data = await staffApi.getAll();
      setMentors(data.filter((s: StaffMember) => s.status === "active"));
    } catch (error) {
      console.error("Failed to load mentors:", error);
    } finally {
      setMentorsLoading(false);
    }
  };

  const loadStudents = async () => {
    try {
      const data = await studentsApi.getAll();
      setStudents(data.filter((s: Student) => s.status === "active"));
    } catch (error) {
      console.error("Failed to load students:", error);
    }
  };

  const loadLeadershipMembers = async () => {
    try {
      const data = await leadershipMembersApi.getAll();
      setLeadershipMembers(data.filter(m => m.status === "active"));
    } catch (error) {
      console.error("Failed to load leadership members:", error);
    } finally {
      setMembersLoading(false);
    }
  };

  const handleAssignMentor = async () => {
    if (!assigningMentor) return;
    setSaving(true);
    try {
      await leadershipMembersApi.updateMentor(assigningMentor.id, selectedMentorId || null);
      toast({ title: "Success", description: "Mentor assigned successfully" });
      setAssigningMentor(null);
      setSelectedMentorId("");
      loadLeadershipMembers();
    } catch (error) {
      toast({ title: "Error", description: "Failed to assign mentor", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const getMentorName = (mentorStaffId: string | null) => {
    if (!mentorStaffId) return null;
    const mentor = mentors.find(m => m.id === mentorStaffId);
    return mentor ? `${mentor.firstName} ${mentor.lastName}` : null;
  };

  const getStaffName = (staffMemberId: string | null) => {
    if (!staffMemberId) return null;
    const staff = mentors.find(m => m.id === staffMemberId);
    return staff ? `${staff.firstName} ${staff.lastName}` : null;
  };

  const getStudentName = (studentId: string | null) => {
    if (!studentId) return null;
    const student = students.find(s => s.id === studentId);
    return student ? `${student.firstName} ${student.lastName}` : null;
  };

  const getMemberDisplayName = (member: LeadershipMember) => {
    if (member.memberType === "student" && member.studentId) {
      return getStudentName(member.studentId) || member.title || "Student Leader";
    }
    if (member.staffMemberId) {
      return getStaffName(member.staffMemberId) || member.title || "Leader";
    }
    return member.title || "Leader";
  };

  const handleAddMember = async () => {
    if (!selectedStaffId) return;
    setSaving(true);
    try {
      await leadershipMembersApi.create({
        staffMemberId: selectedStaffId,
        title: memberTitle.trim() || undefined,
        mentorStaffId: selectedMentorId || undefined,
      });
      toast({ title: "Success", description: "Staff member added to leadership programme" });
      setShowAddMemberDialog(false);
      setSelectedStaffId("");
      setMemberTitle("");
      setSelectedMentorId("");
      loadLeadershipMembers();
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to add member", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveMember = async () => {
    if (!archivingMember) return;
    setSaving(true);
    try {
      await leadershipMembersApi.archive(archivingMember.id);
      toast({ title: "Success", description: "Member removed from leadership programme" });
      setArchivingMember(null);
      loadLeadershipMembers();
    } catch (error) {
      toast({ title: "Error", description: "Failed to remove member", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const getAvailableStaffForLeadership = () => {
    const existingStaffIds = leadershipMembers.map(m => m.staffMemberId).filter(Boolean);
    return mentors.filter(s => !existingStaffIds.includes(s.id));
  };

  const handleAdd = async () => {
    if (!formName.trim()) return;
    setSaving(true);
    try {
      await leadershipLevelsApi.create({
        name: formName.trim(),
        description: formDescription.trim() || undefined,
        requirements: formRequirements.trim() || undefined,
        minMonths: formMinMonths ? parseInt(formMinMonths) : undefined,
        colour: formColour.trim() || undefined,
        badgeLabel: formBadgeLabel.trim() || undefined,
      });
      toast({ title: "Success", description: "Leadership level created" });
      setShowAddDialog(false);
      resetLevelForm();
      loadLevels();
    } catch (error) {
      toast({ title: "Error", description: "Failed to create level", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async () => {
    if (!editingLevel || !formName.trim()) return;
    setSaving(true);
    try {
      await leadershipLevelsApi.update(editingLevel.id, {
        name: formName.trim(),
        description: formDescription.trim() || undefined,
        requirements: formRequirements.trim() || undefined,
        minMonths: formMinMonths ? parseInt(formMinMonths) : undefined,
        colour: formColour.trim() || undefined,
        badgeLabel: formBadgeLabel.trim() || undefined,
      });
      toast({ title: "Success", description: "Leadership level updated" });
      setEditingLevel(null);
      resetLevelForm();
      loadLevels();
    } catch (error) {
      toast({ title: "Error", description: "Failed to update level", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archivingLevel) return;
    setSaving(true);
    try {
      await leadershipLevelsApi.archive(archivingLevel.id);
      toast({ title: "Success", description: "Leadership level archived" });
      setArchivingLevel(null);
      loadLevels();
    } catch (error) {
      toast({ title: "Error", description: "Failed to archive level", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleMoveUp = async (index: number) => {
    if (index === 0) return;
    const newLevels = [...levels];
    [newLevels[index - 1], newLevels[index]] = [newLevels[index], newLevels[index - 1]];
    setLevels(newLevels);
    try {
      await leadershipLevelsApi.reorder(newLevels.map(l => l.id));
    } catch (error) {
      toast({ title: "Error", description: "Failed to reorder levels", variant: "destructive" });
      loadLevels();
    }
  };

  const handleMoveDown = async (index: number) => {
    if (index === levels.length - 1) return;
    const newLevels = [...levels];
    [newLevels[index], newLevels[index + 1]] = [newLevels[index + 1], newLevels[index]];
    setLevels(newLevels);
    try {
      await leadershipLevelsApi.reorder(newLevels.map(l => l.id));
    } catch (error) {
      toast({ title: "Error", description: "Failed to reorder levels", variant: "destructive" });
      loadLevels();
    }
  };

  const resetLevelForm = () => {
    setFormName("");
    setFormDescription("");
    setFormRequirements("");
    setFormMinMonths("");
    setFormColour("");
    setFormBadgeLabel("");
  };

  const openEditDialog = (level: LeadershipLevel) => {
    setFormName(level.name);
    setFormDescription(level.description || "");
    setFormRequirements(level.requirements || "");
    setFormMinMonths(level.minMonths ? String(level.minMonths) : "");
    setFormColour(level.colour || "");
    setFormBadgeLabel(level.badgeLabel || "");
    setEditingLevel(level);
  };

  const closeDialogs = () => {
    setShowAddDialog(false);
    setEditingLevel(null);
    resetLevelForm();
  };

  const handleAddResponsibility = () => {
    if (!respFormName.trim()) return;
    const newResp: Responsibility = {
      id: crypto.randomUUID(),
      name: respFormName.trim(),
      description: respFormDescription.trim() || null,
      isActive: 1
    };
    const allResps = loadResponsibilitiesFromStorage();
    allResps.push(newResp);
    saveResponsibilitiesToStorage(allResps);
    setResponsibilities(allResps.filter(r => r.isActive === 1));
    setShowAddResponsibilityDialog(false);
    setRespFormName("");
    setRespFormDescription("");
    toast({ title: "Success", description: "Responsibility created" });
  };

  const handleEditResponsibility = () => {
    if (!editingResponsibility || !respFormName.trim()) return;
    const allResps = loadResponsibilitiesFromStorage();
    const idx = allResps.findIndex(r => r.id === editingResponsibility.id);
    if (idx !== -1) {
      allResps[idx] = {
        ...allResps[idx],
        name: respFormName.trim(),
        description: respFormDescription.trim() || null
      };
      saveResponsibilitiesToStorage(allResps);
      setResponsibilities(allResps.filter(r => r.isActive === 1));
    }
    setEditingResponsibility(null);
    setRespFormName("");
    setRespFormDescription("");
    toast({ title: "Success", description: "Responsibility updated" });
  };

  const handleArchiveResponsibility = () => {
    if (!archivingResponsibility) return;
    const allResps = loadResponsibilitiesFromStorage();
    const idx = allResps.findIndex(r => r.id === archivingResponsibility.id);
    if (idx !== -1) {
      allResps[idx].isActive = 0;
      saveResponsibilitiesToStorage(allResps);
      setResponsibilities(allResps.filter(r => r.isActive === 1));
    }
    setArchivingResponsibility(null);
    toast({ title: "Success", description: "Responsibility archived" });
  };

  const openEditResponsibilityDialog = (resp: Responsibility) => {
    setRespFormName(resp.name);
    setRespFormDescription(resp.description || "");
    setEditingResponsibility(resp);
  };

  const closeRespDialogs = () => {
    setShowAddResponsibilityDialog(false);
    setEditingResponsibility(null);
    setRespFormName("");
    setRespFormDescription("");
  };

  const handleAddTrainingItem = async () => {
    if (!trainingFormTitle.trim()) return;
    setSaving(true);
    try {
      await apiRequest("POST", "/api/training-items", {
        title: trainingFormTitle.trim(),
        description: trainingFormDescription.trim() || undefined,
        contentType: trainingFormContentType,
        contentUrl: trainingFormContentUrl.trim() || undefined,
        contentText: trainingFormContentText.trim() || undefined,
      });
      toast({ title: "Success", description: "Training item created" });
      setShowAddTrainingDialog(false);
      resetTrainingForm();
      loadTrainingItems();
    } catch (error) {
      toast({ title: "Error", description: "Failed to create training item", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleEditTrainingItem = async () => {
    if (!editingTrainingItem || !trainingFormTitle.trim()) return;
    setSaving(true);
    try {
      await apiRequest("PUT", `/api/training-items/${editingTrainingItem.id}`, {
        title: trainingFormTitle.trim(),
        description: trainingFormDescription.trim() || undefined,
        contentType: trainingFormContentType,
        contentUrl: trainingFormContentUrl.trim() || undefined,
        contentText: trainingFormContentText.trim() || undefined,
      });
      toast({ title: "Success", description: "Training item updated" });
      setEditingTrainingItem(null);
      resetTrainingForm();
      loadTrainingItems();
    } catch (error) {
      toast({ title: "Error", description: "Failed to update training item", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveTrainingItem = async () => {
    if (!archivingTrainingItem) return;
    setSaving(true);
    try {
      await apiRequest("POST", `/api/training-items/${archivingTrainingItem.id}/archive`, {});
      toast({ title: "Success", description: "Training item archived" });
      setArchivingTrainingItem(null);
      loadTrainingItems();
    } catch (error) {
      toast({ title: "Error", description: "Failed to archive training item", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const openEditTrainingDialog = (item: TrainingItem) => {
    setTrainingFormTitle(item.title);
    setTrainingFormDescription(item.description || "");
    setTrainingFormContentType(item.contentType);
    setTrainingFormContentUrl(item.contentUrl || "");
    setTrainingFormContentText(item.contentText || "");
    setEditingTrainingItem(item);
  };

  const resetTrainingForm = () => {
    setTrainingFormTitle("");
    setTrainingFormDescription("");
    setTrainingFormContentType("link");
    setTrainingFormContentUrl("");
    setTrainingFormContentText("");
  };

  const closeTrainingDialogs = () => {
    setShowAddTrainingDialog(false);
    setEditingTrainingItem(null);
    resetTrainingForm();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      
      if (!response.ok) throw new Error("Upload failed");
      
      const data = await response.json();
      setTrainingFormContentUrl(data.url);
      
      if (file.type.includes("video")) {
        setTrainingFormContentType("video");
      } else if (file.type.includes("pdf")) {
        setTrainingFormContentType("file");
      }
      
      toast({ title: "Success", description: "File uploaded successfully" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to upload file", variant: "destructive" });
    } finally {
      setUploadingFile(false);
    }
  };

  const getContentTypeIcon = (type: string) => {
    switch (type) {
      case "video": return <Video className="h-4 w-4" />;
      case "file": return <FileText className="h-4 w-4" />;
      case "text": return <ClipboardList className="h-4 w-4" />;
      default: return <LinkIcon className="h-4 w-4" />;
    }
  };

  return (
    <Layout>
      <div className="container mx-auto py-6 space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild data-testid="button-back-to-setup">
            <Link href="/leadership-setup">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Leadership Setup
            </Link>
          </Button>
        </div>

        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Award className="h-8 w-8" />
            Leadership Settings
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage levels and responsibilities for your leadership programme.
          </p>
        </div>

        <Tabs defaultValue="levels" className="space-y-6">
          <TabsList className="flex flex-wrap gap-1">
            <TabsTrigger value="levels" data-testid="tab-levels">
              <Layers className="h-4 w-4 mr-2" />
              Levels
            </TabsTrigger>
            <TabsTrigger value="responsibilities" data-testid="tab-responsibilities">
              <ClipboardList className="h-4 w-4 mr-2" />
              Responsibilities
            </TabsTrigger>
            <TabsTrigger value="training" data-testid="tab-training">
              <BookOpen className="h-4 w-4 mr-2" />
              Training
            </TabsTrigger>
            <TabsTrigger value="mentors" data-testid="tab-mentors">
              <Users className="h-4 w-4 mr-2" />
              Mentors
            </TabsTrigger>
          </TabsList>

          <TabsContent value="levels" className="space-y-4">
            <div className="flex justify-end">
              <Button onClick={() => setShowAddDialog(true)} data-testid="button-add-level">
                <Plus className="h-4 w-4 mr-2" />
                Add Level
              </Button>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Leadership Levels</CardTitle>
                <CardDescription>
                  Drag to reorder or use the arrow buttons. Levels are displayed in this order when assigning to members.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : levels.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Award className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    <p>No leadership levels defined yet.</p>
                    <p className="text-sm">Click "Add Level" to create your first level.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {levels.map((level, index) => (
                      <div
                        key={level.id}
                        className="flex items-center gap-3 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                        data-testid={`row-level-${level.id}`}
                      >
                        <div className="flex flex-col gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => handleMoveUp(index)}
                            disabled={index === 0}
                            data-testid={`button-move-up-${level.id}`}
                          >
                            <ChevronUp className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => handleMoveDown(index)}
                            disabled={index === levels.length - 1}
                            data-testid={`button-move-down-${level.id}`}
                          >
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                        </div>
                        <GripVertical className="h-5 w-5 text-muted-foreground" />
                        {level.colour && (
                          <div className="h-8 w-2 rounded-full" style={{ backgroundColor: level.colour }} />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{level.name}</span>
                            {level.badgeLabel && (
                              <Badge variant="secondary" className="text-xs">{level.badgeLabel}</Badge>
                            )}
                            {level.minMonths != null && level.minMonths > 0 && (
                              <Badge variant="outline" className="text-xs">{level.minMonths} mo min</Badge>
                            )}
                          </div>
                          {level.description && (
                            <div className="text-sm text-muted-foreground">{level.description}</div>
                          )}
                          {level.requirements && (
                            <div className="text-xs text-muted-foreground mt-1">
                              <span className="font-medium">Requirements:</span> {level.requirements}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditDialog(level)}
                            data-testid={`button-edit-${level.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setArchivingLevel(level)}
                            data-testid={`button-archive-${level.id}`}
                          >
                            <Archive className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="responsibilities" className="space-y-4">
            <div className="flex justify-end">
              <Button onClick={() => setShowAddResponsibilityDialog(true)} data-testid="button-add-responsibility">
                <Plus className="h-4 w-4 mr-2" />
                Add Responsibility
              </Button>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Responsibilities</CardTitle>
                <CardDescription>
                  Define tasks and duties that can be assigned to leadership members.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {responsibilities.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <ClipboardList className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    <p>No responsibilities defined yet.</p>
                    <p className="text-sm">Click "Add Responsibility" to create your first one.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {responsibilities.map((resp) => (
                      <div
                        key={resp.id}
                        className="flex items-center gap-3 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                        data-testid={`row-responsibility-${resp.id}`}
                      >
                        <ClipboardList className="h-5 w-5 text-muted-foreground" />
                        <div className="flex-1">
                          <div className="font-medium">{resp.name}</div>
                          {resp.description && (
                            <div className="text-sm text-muted-foreground">{resp.description}</div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditResponsibilityDialog(resp)}
                            data-testid={`button-edit-responsibility-${resp.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setArchivingResponsibility(resp)}
                            data-testid={`button-archive-responsibility-${resp.id}`}
                          >
                            <Archive className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="training" className="space-y-4">
            <div className="flex justify-end">
              <Button onClick={() => setShowAddTrainingDialog(true)} data-testid="button-add-training">
                <Plus className="h-4 w-4 mr-2" />
                Add Training Item
              </Button>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Training Library</CardTitle>
                <CardDescription>
                  Create training content (PDFs, videos, links) that can be assigned to leadership members.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {trainingLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : trainingItems.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    <p>No training items yet.</p>
                    <p className="text-sm">Click "Add Training Item" to create your first one.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {trainingItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                        data-testid={`row-training-${item.id}`}
                      >
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                          {getContentTypeIcon(item.contentType)}
                        </div>
                        <div className="flex-1">
                          <div className="font-medium">{item.title}</div>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Badge variant="outline" className="text-xs">
                              {item.contentType}
                            </Badge>
                            {item.description && <span>{item.description}</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditTrainingDialog(item)}
                            data-testid={`button-edit-training-${item.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setArchivingTrainingItem(item)}
                            data-testid={`button-archive-training-${item.id}`}
                          >
                            <Archive className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="mentors" className="space-y-4">
            <div className="flex justify-end">
              <Button onClick={() => setShowAddMemberDialog(true)} data-testid="button-add-member">
                <Plus className="h-4 w-4 mr-2" />
                Add Staff Member
              </Button>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Leadership Members & Mentors</CardTitle>
                <CardDescription>
                  Add staff members to the leadership programme and assign mentors.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {membersLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : leadershipMembers.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    <p>No leadership members yet.</p>
                    <p className="text-sm">Click "Add Staff Member" to add someone to the leadership programme.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {leadershipMembers.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center gap-3 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                        data-testid={`row-leadership-member-${member.id}`}
                      >
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <Award className="h-5 w-5 text-primary" />
                        </div>
                        <div className="flex-1">
                          <div className="font-medium">
                            {getMemberDisplayName(member)}
                          </div>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Badge variant="outline" className="text-xs capitalize">
                              {member.memberType}
                            </Badge>
                            {member.title && <span>{member.title}</span>}
                            {member.mentorStaffId ? (
                              <span>Mentor: {getMentorName(member.mentorStaffId)}</span>
                            ) : (
                              <span className="text-orange-500">No mentor assigned</span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setAssigningMentor(member);
                              setSelectedMentorId(member.mentorStaffId || "");
                            }}
                            data-testid={`button-assign-mentor-${member.id}`}
                          >
                            {member.mentorStaffId ? "Change Mentor" : "Assign Mentor"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setArchivingMember(member)}
                            data-testid={`button-remove-member-${member.id}`}
                          >
                            <Archive className="h-4 w-4" />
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
                <CardTitle>Available Mentors</CardTitle>
                <CardDescription>
                  Staff members who can be assigned as mentors.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {mentorsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : mentors.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    <p>No staff members available.</p>
                    <p className="text-sm">Add staff members in the Staff section.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {mentors.map((staff) => (
                      <div
                        key={staff.id}
                        className="flex items-center gap-3 p-4 rounded-lg border bg-card"
                        data-testid={`row-available-mentor-${staff.id}`}
                      >
                        <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                          <Users className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div className="flex-1">
                          <div className="font-medium">{staff.firstName} {staff.lastName}</div>
                          <div className="text-sm text-muted-foreground">{staff.email}</div>
                        </div>
                        <Badge variant="outline" className="capitalize">
                          {staff.role.replace('_', ' ')}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Dialog open={showAddDialog} onOpenChange={(open) => !open && closeDialogs()}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add Leadership Level</DialogTitle>
              <DialogDescription>Create a new leadership level for your programme.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="level-name">Level Name</Label>
                  <Input
                    id="level-name"
                    placeholder="e.g. Junior Leader"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    data-testid="input-level-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="level-badge">Badge Label (optional)</Label>
                  <Input
                    id="level-badge"
                    placeholder="e.g. JL, SL"
                    value={formBadgeLabel}
                    onChange={(e) => setFormBadgeLabel(e.target.value)}
                    data-testid="input-level-badge"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="level-description">Description (optional)</Label>
                <Textarea
                  id="level-description"
                  placeholder="Describe this leadership level..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  data-testid="input-level-description"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="level-requirements">Requirements (optional)</Label>
                <Textarea
                  id="level-requirements"
                  placeholder="What is needed to reach this level..."
                  value={formRequirements}
                  onChange={(e) => setFormRequirements(e.target.value)}
                  data-testid="input-level-requirements"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="level-min-months">Minimum Months (optional)</Label>
                  <Input
                    id="level-min-months"
                    type="number"
                    min="0"
                    placeholder="e.g. 6"
                    value={formMinMonths}
                    onChange={(e) => setFormMinMonths(e.target.value)}
                    data-testid="input-level-min-months"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="level-colour">Colour (optional)</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="level-colour"
                      type="color"
                      value={formColour || "#6366f1"}
                      onChange={(e) => setFormColour(e.target.value)}
                      className="w-12 h-9 p-1 cursor-pointer"
                      data-testid="input-level-colour"
                    />
                    <Input
                      placeholder="#6366f1"
                      value={formColour}
                      onChange={(e) => setFormColour(e.target.value)}
                      className="flex-1"
                      data-testid="input-level-colour-text"
                    />
                  </div>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeDialogs}>Cancel</Button>
              <Button onClick={handleAdd} disabled={!formName.trim() || saving} data-testid="button-save-level">
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Create Level
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!editingLevel} onOpenChange={(open) => !open && closeDialogs()}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Leadership Level</DialogTitle>
              <DialogDescription>Update the level details.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-level-name">Level Name</Label>
                  <Input
                    id="edit-level-name"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    data-testid="input-edit-level-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-level-badge">Badge Label (optional)</Label>
                  <Input
                    id="edit-level-badge"
                    value={formBadgeLabel}
                    onChange={(e) => setFormBadgeLabel(e.target.value)}
                    data-testid="input-edit-level-badge"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-level-description">Description (optional)</Label>
                <Textarea
                  id="edit-level-description"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  data-testid="input-edit-level-description"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-level-requirements">Requirements (optional)</Label>
                <Textarea
                  id="edit-level-requirements"
                  value={formRequirements}
                  onChange={(e) => setFormRequirements(e.target.value)}
                  data-testid="input-edit-level-requirements"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-level-min-months">Minimum Months (optional)</Label>
                  <Input
                    id="edit-level-min-months"
                    type="number"
                    min="0"
                    value={formMinMonths}
                    onChange={(e) => setFormMinMonths(e.target.value)}
                    data-testid="input-edit-level-min-months"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-level-colour">Colour (optional)</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="edit-level-colour"
                      type="color"
                      value={formColour || "#6366f1"}
                      onChange={(e) => setFormColour(e.target.value)}
                      className="w-12 h-9 p-1 cursor-pointer"
                      data-testid="input-edit-level-colour"
                    />
                    <Input
                      value={formColour}
                      onChange={(e) => setFormColour(e.target.value)}
                      className="flex-1"
                      data-testid="input-edit-level-colour-text"
                    />
                  </div>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeDialogs}>Cancel</Button>
              <Button onClick={handleEdit} disabled={!formName.trim() || saving} data-testid="button-update-level">
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Update Level
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={!!archivingLevel} onOpenChange={(open) => !open && setArchivingLevel(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Archive Leadership Level</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to archive "{archivingLevel?.name}"? This level will no longer appear in the list.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleArchive} disabled={saving} data-testid="button-confirm-archive">
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Archive
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog open={showAddResponsibilityDialog} onOpenChange={(open) => !open && closeRespDialogs()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Responsibility</DialogTitle>
              <DialogDescription>Create a new responsibility for your leadership programme.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="resp-name">Responsibility Name</Label>
                <Input
                  id="resp-name"
                  placeholder="e.g. Warm-up Leader, Equipment Setup"
                  value={respFormName}
                  onChange={(e) => setRespFormName(e.target.value)}
                  data-testid="input-responsibility-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="resp-description">Description (optional)</Label>
                <Textarea
                  id="resp-description"
                  placeholder="Describe this responsibility..."
                  value={respFormDescription}
                  onChange={(e) => setRespFormDescription(e.target.value)}
                  data-testid="input-responsibility-description"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeRespDialogs}>Cancel</Button>
              <Button onClick={handleAddResponsibility} disabled={!respFormName.trim()} data-testid="button-save-responsibility">
                Create Responsibility
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!editingResponsibility} onOpenChange={(open) => !open && closeRespDialogs()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Responsibility</DialogTitle>
              <DialogDescription>Update the responsibility details.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-resp-name">Responsibility Name</Label>
                <Input
                  id="edit-resp-name"
                  value={respFormName}
                  onChange={(e) => setRespFormName(e.target.value)}
                  data-testid="input-edit-responsibility-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-resp-description">Description (optional)</Label>
                <Textarea
                  id="edit-resp-description"
                  value={respFormDescription}
                  onChange={(e) => setRespFormDescription(e.target.value)}
                  data-testid="input-edit-responsibility-description"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeRespDialogs}>Cancel</Button>
              <Button onClick={handleEditResponsibility} disabled={!respFormName.trim()} data-testid="button-update-responsibility">
                Update Responsibility
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={!!archivingResponsibility} onOpenChange={(open) => !open && setArchivingResponsibility(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Archive Responsibility</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to archive "{archivingResponsibility?.name}"? This responsibility will no longer appear in the list.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleArchiveResponsibility} data-testid="button-confirm-archive-responsibility">
                Archive
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog open={showAddTrainingDialog} onOpenChange={(open) => !open && closeTrainingDialogs()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Training Item</DialogTitle>
              <DialogDescription>Create a new training resource for your leadership programme.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="training-title">Title</Label>
                <Input
                  id="training-title"
                  placeholder="e.g. Leadership Fundamentals"
                  value={trainingFormTitle}
                  onChange={(e) => setTrainingFormTitle(e.target.value)}
                  data-testid="input-training-title"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="training-description">Description (optional)</Label>
                <Textarea
                  id="training-description"
                  placeholder="Describe this training item..."
                  value={trainingFormDescription}
                  onChange={(e) => setTrainingFormDescription(e.target.value)}
                  data-testid="input-training-description"
                />
              </div>
              <div className="space-y-2">
                <Label>Content Type</Label>
                <Select value={trainingFormContentType} onValueChange={setTrainingFormContentType}>
                  <SelectTrigger data-testid="select-content-type">
                    <SelectValue placeholder="Select content type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="link">Link</SelectItem>
                    <SelectItem value="file">File (PDF)</SelectItem>
                    <SelectItem value="video">Video</SelectItem>
                    <SelectItem value="text">Text</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {trainingFormContentType === "text" ? (
                <div className="space-y-2">
                  <Label htmlFor="training-content-text">Content</Label>
                  <Textarea
                    id="training-content-text"
                    placeholder="Enter your training content..."
                    value={trainingFormContentText}
                    onChange={(e) => setTrainingFormContentText(e.target.value)}
                    rows={6}
                    data-testid="input-training-content-text"
                  />
                </div>
              ) : trainingFormContentType === "link" ? (
                <div className="space-y-2">
                  <Label htmlFor="training-content-url">URL</Label>
                  <Input
                    id="training-content-url"
                    placeholder="https://..."
                    value={trainingFormContentUrl}
                    onChange={(e) => setTrainingFormContentUrl(e.target.value)}
                    data-testid="input-training-content-url"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <Label>Upload File</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="file"
                      accept={trainingFormContentType === "video" ? "video/*" : ".pdf"}
                      onChange={handleFileUpload}
                      disabled={uploadingFile}
                      data-testid="input-file-upload"
                    />
                    {uploadingFile && <Loader2 className="h-4 w-4 animate-spin" />}
                  </div>
                  {trainingFormContentUrl && (
                    <p className="text-sm text-muted-foreground">
                      File uploaded: {trainingFormContentUrl.split('/').pop()}
                    </p>
                  )}
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeTrainingDialogs}>Cancel</Button>
              <Button onClick={handleAddTrainingItem} disabled={!trainingFormTitle.trim() || saving} data-testid="button-save-training">
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Create Training Item
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!editingTrainingItem} onOpenChange={(open) => !open && closeTrainingDialogs()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Training Item</DialogTitle>
              <DialogDescription>Update the training resource details.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-training-title">Title</Label>
                <Input
                  id="edit-training-title"
                  value={trainingFormTitle}
                  onChange={(e) => setTrainingFormTitle(e.target.value)}
                  data-testid="input-edit-training-title"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-training-description">Description (optional)</Label>
                <Textarea
                  id="edit-training-description"
                  value={trainingFormDescription}
                  onChange={(e) => setTrainingFormDescription(e.target.value)}
                  data-testid="input-edit-training-description"
                />
              </div>
              <div className="space-y-2">
                <Label>Content Type</Label>
                <Select value={trainingFormContentType} onValueChange={setTrainingFormContentType}>
                  <SelectTrigger data-testid="select-edit-content-type">
                    <SelectValue placeholder="Select content type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="link">Link</SelectItem>
                    <SelectItem value="file">File (PDF)</SelectItem>
                    <SelectItem value="video">Video</SelectItem>
                    <SelectItem value="text">Text</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {trainingFormContentType === "text" ? (
                <div className="space-y-2">
                  <Label htmlFor="edit-training-content-text">Content</Label>
                  <Textarea
                    id="edit-training-content-text"
                    value={trainingFormContentText}
                    onChange={(e) => setTrainingFormContentText(e.target.value)}
                    rows={6}
                    data-testid="input-edit-training-content-text"
                  />
                </div>
              ) : trainingFormContentType === "link" ? (
                <div className="space-y-2">
                  <Label htmlFor="edit-training-content-url">URL</Label>
                  <Input
                    id="edit-training-content-url"
                    value={trainingFormContentUrl}
                    onChange={(e) => setTrainingFormContentUrl(e.target.value)}
                    data-testid="input-edit-training-content-url"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <Label>Upload File</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="file"
                      accept={trainingFormContentType === "video" ? "video/*" : ".pdf"}
                      onChange={handleFileUpload}
                      disabled={uploadingFile}
                      data-testid="input-edit-file-upload"
                    />
                    {uploadingFile && <Loader2 className="h-4 w-4 animate-spin" />}
                  </div>
                  {trainingFormContentUrl && (
                    <p className="text-sm text-muted-foreground">
                      Current file: {trainingFormContentUrl.split('/').pop()}
                    </p>
                  )}
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeTrainingDialogs}>Cancel</Button>
              <Button onClick={handleEditTrainingItem} disabled={!trainingFormTitle.trim() || saving} data-testid="button-update-training">
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Update Training Item
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={!!archivingTrainingItem} onOpenChange={(open) => !open && setArchivingTrainingItem(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Archive Training Item</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to archive "{archivingTrainingItem?.title}"? This training item will no longer appear in the library.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleArchiveTrainingItem} data-testid="button-confirm-archive-training">
                Archive
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog open={!!assigningMentor} onOpenChange={(open) => !open && setAssigningMentor(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Assign Mentor</DialogTitle>
              <DialogDescription>
                Select a staff member to be the mentor for {assigningMentor ? getMemberDisplayName(assigningMentor) : "this leader"}.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Select Mentor</Label>
                <Select value={selectedMentorId || "__none__"} onValueChange={(val) => setSelectedMentorId(val === "__none__" ? "" : val)}>
                  <SelectTrigger data-testid="select-mentor">
                    <SelectValue placeholder="Choose a mentor..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">No mentor</SelectItem>
                    {mentors.map((staff) => (
                      <SelectItem key={staff.id} value={staff.id}>
                        {staff.firstName} {staff.lastName} ({(staff.role || 'staff').replace('_', ' ')})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAssigningMentor(null)}>Cancel</Button>
              <Button onClick={handleAssignMentor} disabled={saving} data-testid="button-save-mentor">
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {showAddMemberDialog && (
          <Dialog open={true} onOpenChange={(open) => { if (!open) { setShowAddMemberDialog(false); setSelectedStaffId(""); setMemberTitle(""); setSelectedMentorId(""); } }}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Staff to Leadership</DialogTitle>
                <DialogDescription>
                  Add a staff member to the leadership programme. You can optionally assign a mentor.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                {mentorsLoading ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : getAvailableStaffForLeadership().length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <p>No available staff members.</p>
                    <p className="text-sm">All staff members are already in the leadership programme, or you need to add staff first.</p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label>Staff Member</Label>
                      <Select value={selectedStaffId || undefined} onValueChange={setSelectedStaffId}>
                        <SelectTrigger data-testid="select-staff-member">
                          <SelectValue placeholder="Choose a staff member..." />
                        </SelectTrigger>
                        <SelectContent>
                          {getAvailableStaffForLeadership().map((staff) => (
                            <SelectItem key={staff.id} value={staff.id}>
                              {staff.firstName} {staff.lastName} ({(staff.role || 'staff').replace('_', ' ')})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="member-title">Title/Role (optional)</Label>
                      <Input
                        id="member-title"
                        placeholder="e.g. Junior Leader, Assistant Coach"
                        value={memberTitle}
                        onChange={(e) => setMemberTitle(e.target.value)}
                        data-testid="input-member-title"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Assign Mentor (optional)</Label>
                      <Select value={selectedMentorId || "__none__"} onValueChange={(val) => setSelectedMentorId(val === "__none__" ? "" : val)}>
                        <SelectTrigger data-testid="select-member-mentor">
                          <SelectValue placeholder="Choose a mentor..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">No mentor</SelectItem>
                          {mentors.filter(s => s.id !== selectedStaffId).map((staff) => (
                            <SelectItem key={staff.id} value={staff.id}>
                              {staff.firstName} {staff.lastName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowAddMemberDialog(false)}>Cancel</Button>
                <Button onClick={handleAddMember} disabled={!selectedStaffId || saving} data-testid="button-save-member">
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Add to Leadership
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}

        <AlertDialog open={!!archivingMember} onOpenChange={(open) => !open && setArchivingMember(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove from Leadership</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to remove {archivingMember ? getMemberDisplayName(archivingMember) : "this member"} from the leadership programme?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleArchiveMember} data-testid="button-confirm-remove-member">
                Remove
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Layout>
  );
}
