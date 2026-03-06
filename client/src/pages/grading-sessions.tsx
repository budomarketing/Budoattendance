import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { useToast } from "@/hooks/use-toast";
import { useStore } from "@/lib/store";
import { apiRequest } from "@/lib/queryClient";
import { BeltBadge } from "@/components/belt-badge";
import {
  Plus,
  ArrowLeft,
  Loader2,
  Calendar,
  Users,
  MapPin,
  Trash2,
  ClipboardCheck,
  Play,
  CheckCircle2,
  XCircle,
  Printer,
  UserCog,
  Pencil,
} from "lucide-react";

interface GradingSession {
  id: string;
  templateId: string;
  name: string;
  date: string;
  locationId: string | null;
  instructorId: string | null;
  styleId: string | null;
  beltSystemId: string | null;
  status: string;
  notes: string | null;
  templateName?: string;
  studentCount?: number;
  locationName?: string;
}

interface GradingTemplate {
  id: string;
  name: string;
  description: string | null;
  passRate: number | null;
  isActive: number;
}

interface GradingCriteria {
  id: string;
  templateId: string;
  name: string;
  description: string | null;
  scoringType: string;
  options: string | null;
  maxScore: number | null;
  passingScore: number | null;
  beltRankIds: string | null;
  points: number | null;
  sortOrder: number | null;
  isRequired: number;
}

interface SessionStudent {
  id: string;
  sessionId: string;
  studentId: string;
  targetBeltId: string | null;
  overallResult: string | null;
  notes: string | null;
  studentFirstName?: string;
  studentLastName?: string;
  studentBeltColor?: string;
  studentRank?: string;
}

interface GradingScore {
  id: string;
  sessionId: string;
  sessionStudentId: string;
  criteriaId: string;
  score: string | null;
  numericScore: number | null;
  notes: string | null;
}

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "outline" }> = {
  draft: { label: "Draft", variant: "secondary" },
  in_progress: { label: "In Progress", variant: "default" },
  completed: { label: "Completed", variant: "outline" },
};

const LAYOUT_SCORING_TYPES = ['section_header', 'image', 'table'];

function isLayoutType(scoringType: string) {
  return LAYOUT_SCORING_TYPES.includes(scoringType);
}

function getEffectivePoints(c: GradingCriteria): number {
  if (isLayoutType(c.scoringType)) return 0;
  if (c.points && c.points > 0) return c.points;
  if (c.scoringType === "pass_fail") return 1;
  if (c.scoringType === "score_1_to_5") return 5;
  if (c.scoringType === "score_1_to_10") return 10;
  return 1;
}

function getApplicableCriteria(criteria: GradingCriteria[], targetBeltId: string | null): GradingCriteria[] {
  return criteria.filter((c) => {
    if (!c.beltRankIds) return true;
    try {
      const ids: string[] = JSON.parse(c.beltRankIds);
      if (!Array.isArray(ids) || ids.length === 0) return true;
      if (!targetBeltId) return true;
      return ids.includes(targetBeltId);
    } catch {
      return true;
    }
  });
}

function SessionDetail({
  sessionId,
  onBack,
}: {
  sessionId: string;
  onBack: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { students: storeStudents, beltRanks, locations } = useStore();
  const [addStudentId, setAddStudentId] = useState("");
  const [addTargetBeltId, setAddTargetBeltId] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [studentSearch, setStudentSearch] = useState("");
  const [showAllStudents, setShowAllStudents] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "", date: "", locationId: "", instructorId: "", styleId: "", beltSystemId: "", notes: "",
  });

  const deleteSessionMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/grading-sessions/${sessionId}`);
    },
    onSuccess: () => {
      toast({ title: "Session deleted" });
      queryClient.invalidateQueries({ queryKey: ["/api/grading-sessions"] });
      onBack();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete session.", variant: "destructive" });
    },
  });

  const { data: session, isLoading: sessionLoading } = useQuery<GradingSession>({
    queryKey: ["grading-session", sessionId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/grading-sessions/${sessionId}`);
      return res.json();
    },
  });

  const { data: sessionStudents = [], isLoading: studentsLoading } = useQuery<SessionStudent[]>({
    queryKey: ["grading-session-students", sessionId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/grading-sessions/${sessionId}/students`);
      return res.json();
    },
  });

  const { data: scores = [] } = useQuery<GradingScore[]>({
    queryKey: ["grading-session-scores", sessionId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/grading-sessions/${sessionId}/scores`);
      return res.json();
    },
  });

  const templateId = session?.templateId;
  const { data: template } = useQuery<GradingTemplate>({
    queryKey: ["grading-template-detail", templateId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/grading-templates/${templateId}`);
      return res.json();
    },
    enabled: !!templateId,
  });
  const { data: criteria = [] } = useQuery<GradingCriteria[]>({
    queryKey: ["grading-criteria", templateId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/grading-templates/${templateId}/criteria`);
      return res.json();
    },
    enabled: !!templateId,
  });

  const sessionStyleId = session?.styleId;
  const sessionBeltSystemId = session?.beltSystemId;

  const { data: styleStudentIds } = useQuery<string[]>({
    queryKey: ["students-by-style", sessionStyleId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/students-by-style/${sessionStyleId}`);
      return res.json();
    },
    enabled: !!sessionStyleId,
  });

  const { data: allStyles = [] } = useQuery<any[]>({
    queryKey: ["/api/styles"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/styles");
      return res.json();
    },
  });

  const { data: allBeltSystems = [] } = useQuery<any[]>({
    queryKey: ["/api/belt-systems"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/belt-systems");
      return res.json();
    },
  });

  const { data: staffListForEdit = [] } = useQuery<any[]>({
    queryKey: ["/api/staff"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/staff");
      return res.json();
    },
  });

  const { data: templatesList = [] } = useQuery<GradingTemplate[]>({
    queryKey: ["/api/grading-templates"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/grading-templates");
      return res.json();
    },
  });

  const filteredBeltSystemsForEdit = editForm.styleId && editForm.styleId !== "none"
    ? allBeltSystems.filter((bs: any) => bs.styleId === editForm.styleId)
    : allBeltSystems;

  const editSessionMutation = useMutation({
    mutationFn: async (data: typeof editForm) => {
      const payload: Record<string, string | null | undefined> = {
        name: data.name,
        date: data.date,
        notes: data.notes || null,
        locationId: data.locationId && data.locationId !== "none" ? data.locationId : null,
        instructorId: data.instructorId && data.instructorId !== "none" ? data.instructorId : null,
        styleId: data.styleId && data.styleId !== "none" ? data.styleId : null,
        beltSystemId: data.beltSystemId && data.beltSystemId !== "none" ? data.beltSystemId : null,
      };
      const res = await apiRequest("PATCH", `/api/grading-sessions/${sessionId}`, payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grading-session", sessionId] });
      queryClient.invalidateQueries({ queryKey: ["/api/grading-sessions"] });
      setIsEditOpen(false);
      toast({ title: "Session updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update session.", variant: "destructive" });
    },
  });

  const openEditDialog = () => {
    if (session) {
      setEditForm({
        name: session.name || "",
        date: session.date || "",
        locationId: session.locationId || "none",
        instructorId: session.instructorId || "none",
        styleId: session.styleId || "none",
        beltSystemId: session.beltSystemId || "none",
        notes: session.notes || "",
      });
      setIsEditOpen(true);
    }
  };

  const handleEditSubmit = () => {
    if (!editForm.name.trim()) {
      toast({ title: "Error", description: "Please enter a session name.", variant: "destructive" });
      return;
    }
    if (!editForm.date) {
      toast({ title: "Error", description: "Please select a date.", variant: "destructive" });
      return;
    }
    editSessionMutation.mutate(editForm);
  };

  const filteredBeltRanks = sessionBeltSystemId
    ? beltRanks.filter(b => b.beltSystemId === sessionBeltSystemId)
    : beltRanks;

  const passRate = template?.passRate ?? 70;

  const addStudentMutation = useMutation({
    mutationFn: async (data: { studentId: string; targetBeltId?: string }) => {
      const res = await apiRequest("POST", `/api/grading-sessions/${sessionId}/students`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grading-session-students", sessionId] });
      queryClient.invalidateQueries({ queryKey: ["/api/grading-sessions"] });
      setAddStudentId("");
      setAddTargetBeltId("");
      toast({ title: "Student added", description: "Student has been added to this grading session." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add student.", variant: "destructive" });
    },
  });

  const batchAddMutation = useMutation({
    mutationFn: async (data: { studentIds: string[]; targetBeltId?: string }) => {
      const res = await apiRequest("POST", `/api/grading-sessions/${sessionId}/students/batch`, data);
      return res.json();
    },
    onSuccess: (data: { added: number }) => {
      queryClient.invalidateQueries({ queryKey: ["grading-session-students", sessionId] });
      queryClient.invalidateQueries({ queryKey: ["/api/grading-sessions"] });
      setSelectedStudentIds(new Set());
      toast({ title: `${data.added} student${data.added !== 1 ? "s" : ""} added` });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add students.", variant: "destructive" });
    },
  });

  const removeStudentMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/grading-session-students/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grading-session-students", sessionId] });
      queryClient.invalidateQueries({ queryKey: ["grading-session-scores", sessionId] });
      queryClient.invalidateQueries({ queryKey: ["/api/grading-sessions"] });
      toast({ title: "Student removed", description: "Student has been removed from this session." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove student.", variant: "destructive" });
    },
  });

  const saveScoreMutation = useMutation({
    mutationFn: async (data: { sessionStudentId: string; criteriaId: string; score: string; numericScore?: number }) => {
      const res = await apiRequest("POST", `/api/grading-sessions/${sessionId}/scores`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grading-session-scores", sessionId] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save score.", variant: "destructive" });
    },
  });

  const updateResultMutation = useMutation({
    mutationFn: async ({ id, overallResult }: { id: string; overallResult: string }) => {
      const res = await apiRequest("PATCH", `/api/grading-session-students/${id}`, { overallResult });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grading-session-students", sessionId] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update result.", variant: "destructive" });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (status: string) => {
      const res = await apiRequest("PATCH", `/api/grading-sessions/${sessionId}`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grading-session", sessionId] });
      queryClient.invalidateQueries({ queryKey: ["/api/grading-sessions"] });
      toast({ title: "Status updated", description: "Session status has been updated." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update status.", variant: "destructive" });
    },
  });

  const getScore = (sessionStudentId: string, criteriaId: string): string | null => {
    const found = scores.find((s) => s.sessionStudentId === sessionStudentId && s.criteriaId === criteriaId);
    return found?.score ?? null;
  };

  const getScoreData = (sessionStudentId: string, criteriaId: string): GradingScore | undefined => {
    return scores.find((s) => s.sessionStudentId === sessionStudentId && s.criteriaId === criteriaId);
  };

  const calculateStudentPoints = (sessionStudentId: string, applicableCriteria: GradingCriteria[]) => {
    let totalPoints = 0;
    let earnedPoints = 0;
    for (const c of applicableCriteria) {
      if (isLayoutType(c.scoringType)) continue;
      const pts = getEffectivePoints(c);
      const maxScore = c.scoringType === "score_1_to_5" ? 5 : c.scoringType === "score_1_to_10" ? 10 : 1;
      totalPoints += pts;
      const scoreData = getScoreData(sessionStudentId, c.id);
      if (!scoreData || !scoreData.score) continue;
      if (c.scoringType === "pass_fail") {
        if (scoreData.score === "pass") earnedPoints += pts;
      } else if (c.scoringType === "score_1_to_5" || c.scoringType === "score_1_to_10") {
        const numScore = scoreData.numericScore ?? parseInt(scoreData.score);
        if (!isNaN(numScore) && maxScore > 0) {
          earnedPoints += Math.round((numScore / maxScore) * pts);
        }
      } else if (c.scoringType === "multiple_choice") {
        earnedPoints += pts;
      }
    }
    const percentage = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
    const passed = percentage >= passRate;
    return { totalPoints, earnedPoints, percentage, passed };
  };

  const handleScoreChange = (sessionStudentId: string, criteriaId: string, score: string, numericScore?: number) => {
    saveScoreMutation.mutate({ sessionStudentId, criteriaId, score, numericScore });
  };

  const handleAddStudent = () => {
    if (!addStudentId) {
      toast({ title: "Error", description: "Please select a student.", variant: "destructive" });
      return;
    }
    const data: { studentId: string; targetBeltId?: string } = { studentId: addStudentId };
    if (addTargetBeltId) data.targetBeltId = addTargetBeltId;
    addStudentMutation.mutate(data);
  };

  const enrolledStudentIds = new Set(sessionStudents.map((ss) => ss.studentId));
  const availableStudents = storeStudents.filter((s) => {
    if (enrolledStudentIds.has(s.id)) return false;
    return true;
  });
  const styleFilteredStudents = sessionStyleId && styleStudentIds
    ? availableStudents.filter(s => styleStudentIds.includes(s.id))
    : availableStudents;
  const displayStudents = showAllStudents ? availableStudents : styleFilteredStudents;

  if (sessionLoading) {
    return (
      <Layout>
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  if (!session) {
    return (
      <Layout>
        <div className="text-center py-12 text-muted-foreground">Session not found.</div>
      </Layout>
    );
  }

  const locationName = session.locationId
    ? locations.find((l) => l.id === session.locationId)?.name
    : null;
  const styleName = session.styleId
    ? allStyles.find((s: any) => s.id === session.styleId)?.name
    : null;
  const beltSystemName = session.beltSystemId
    ? allBeltSystems.find((bs: any) => bs.id === session.beltSystemId)?.name
    : null;
  const statusInfo = statusConfig[session.status] || statusConfig.draft;

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onBack} data-testid="button-back" className="print:hidden">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight" data-testid="heading-session-detail">
              {session.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-muted-foreground text-sm mt-1">
              <span className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {session.date}
              </span>
              {styleName && (
                <span className="flex items-center gap-1" data-testid="text-session-style">
                  {styleName}{beltSystemName ? ` — ${beltSystemName}` : ''}
                </span>
              )}
              {locationName && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  {locationName}
                </span>
              )}
              <Badge variant={statusInfo.variant} data-testid="badge-session-status">
                {statusInfo.label}
              </Badge>
              <span className="text-xs">Pass rate: {passRate}%</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            {session.status === "draft" && (
              <Button
                onClick={() => updateStatusMutation.mutate("in_progress")}
                disabled={updateStatusMutation.isPending}
                data-testid="button-start-session"
              >
                <Play className="h-4 w-4 mr-2" />
                Start Grading
              </Button>
            )}
            {session.status === "in_progress" && (
              <Button
                onClick={() => updateStatusMutation.mutate("completed")}
                disabled={updateStatusMutation.isPending}
                data-testid="button-complete-session"
              >
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Complete Session
              </Button>
            )}
            <Button
              variant="outline"
              onClick={openEditDialog}
              data-testid="button-edit-session"
            >
              <Pencil className="h-4 w-4 mr-2" />
              Edit
            </Button>
            <Button
              variant="outline"
              onClick={() => window.print()}
              data-testid="button-print-session"
            >
              <Printer className="h-4 w-4 mr-2" />
              Print
            </Button>
            <Button
              variant="destructive"
              size="icon"
              onClick={() => setShowDeleteConfirm(true)}
              data-testid="button-delete-session"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {session.status === "draft" && (
        <Card className="print:hidden">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Add Students
              {displayStudents.length > 0 && (
                <Badge variant="secondary" className="ml-1">{displayStudents.length} available</Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-[200px] space-y-2">
                <Label>Target Belt (optional, applies to all)</Label>
                <Select value={addTargetBeltId} onValueChange={setAddTargetBeltId}>
                  <SelectTrigger data-testid="select-target-belt">
                    <SelectValue placeholder="Select target belt..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No target belt</SelectItem>
                    {filteredBeltRanks.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {sessionStyleId && styleFilteredStudents.length !== availableStudents.length && (
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showAllStudents}
                    onChange={(e) => setShowAllStudents(e.target.checked)}
                    className="h-4 w-4 rounded"
                    data-testid="checkbox-show-all-students"
                  />
                  Show all students (not just this style)
                </label>
                {!showAllStudents && styleFilteredStudents.length === 0 && availableStudents.length > 0 && (
                  <span className="text-xs text-amber-600">No students assigned to this style — tick to show all</span>
                )}
              </div>
            )}

            {displayStudents.length > 0 && (
              <>
                <div className="flex items-center gap-3">
                  <Input
                    placeholder="Search students..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="max-w-xs"
                    data-testid="input-student-search"
                  />
                  <div className="flex gap-2 ml-auto">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const filtered = displayStudents.filter(s => {
                          if (!studentSearch) return true;
                          const name = `${s.firstName} ${s.lastName}`.toLowerCase();
                          return name.includes(studentSearch.toLowerCase());
                        });
                        setSelectedStudentIds(new Set(filtered.map(s => s.id)));
                      }}
                      data-testid="button-select-all"
                    >
                      Select All{studentSearch ? " Filtered" : ""}
                    </Button>
                    {selectedStudentIds.size > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedStudentIds(new Set())}
                        data-testid="button-clear-selection"
                      >
                        Clear ({selectedStudentIds.size})
                      </Button>
                    )}
                  </div>
                </div>
                <div className="border rounded-lg max-h-[300px] overflow-y-auto">
                  {displayStudents
                    .filter(s => {
                      if (!studentSearch) return true;
                      const name = `${s.firstName} ${s.lastName}`.toLowerCase();
                      return name.includes(studentSearch.toLowerCase());
                    })
                    .map((s) => (
                    <label
                      key={s.id}
                      className="flex items-center gap-3 px-3 py-2 hover:bg-accent/50 cursor-pointer border-b last:border-b-0"
                      data-testid={`student-checkbox-${s.id}`}
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-gray-300"
                        checked={selectedStudentIds.has(s.id)}
                        onChange={(e) => {
                          const next = new Set(selectedStudentIds);
                          if (e.target.checked) next.add(s.id);
                          else next.delete(s.id);
                          setSelectedStudentIds(next);
                        }}
                      />
                      <span className="text-sm">{s.firstName} {s.lastName}</span>
                    </label>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      const ids = Array.from(selectedStudentIds);
                      if (ids.length === 0) {
                        toast({ title: "No students selected", description: "Please select at least one student.", variant: "destructive" });
                        return;
                      }
                      const data: { studentIds: string[]; targetBeltId?: string } = { studentIds: ids };
                      if (addTargetBeltId && addTargetBeltId !== "none") data.targetBeltId = addTargetBeltId;
                      batchAddMutation.mutate(data);
                    }}
                    disabled={batchAddMutation.isPending || selectedStudentIds.size === 0}
                    data-testid="button-add-selected"
                  >
                    {batchAddMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4 mr-2" />
                    )}
                    Add Selected ({selectedStudentIds.size})
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      const allIds = displayStudents.map(s => s.id);
                      const data: { studentIds: string[]; targetBeltId?: string } = { studentIds: allIds };
                      if (addTargetBeltId && addTargetBeltId !== "none") data.targetBeltId = addTargetBeltId;
                      batchAddMutation.mutate(data);
                    }}
                    disabled={batchAddMutation.isPending || displayStudents.length === 0}
                    data-testid="button-add-all"
                  >
                    {batchAddMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Users className="h-4 w-4 mr-2" />
                    )}
                    Add All ({displayStudents.length})
                  </Button>
                </div>
              </>
            )}
            {displayStudents.length === 0 && !sessionStyleId && (
              <p className="text-sm text-muted-foreground">All students have been added to this session.</p>
            )}
          </CardContent>
        </Card>
        )}

        {studentsLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : sessionStudents.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Users className="h-10 w-10 mb-3" />
              <p data-testid="text-no-students">No students added yet. Use the section above to add students.</p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Grading Sheet</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b-2">
                      <th className="text-left px-4 py-3 font-semibold text-sm sticky left-0 bg-card min-w-[180px] border-r" style={{ zIndex: 2 }}>
                        Test Question
                      </th>
                      {sessionStudents.map((ss) => {
                        const student = storeStudents.find((s) => s.id === ss.studentId);
                        const studentName = ss.studentFirstName && ss.studentLastName
                          ? `${ss.studentFirstName} ${ss.studentLastName}`
                          : student
                          ? `${student.firstName} ${student.lastName}`
                          : "Unknown";
                        return (
                          <th key={ss.id} className="px-3 py-3 text-center min-w-[90px] border-r last:border-r-0">
                            <div className="text-xs font-semibold truncate" data-testid={`text-student-name-${ss.id}`}>
                              {studentName}
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-5 w-5 mt-1 print:hidden"
                              onClick={() => removeStudentMutation.mutate(ss.id)}
                              disabled={removeStudentMutation.isPending || session.status !== 'draft'}
                              data-testid={`button-remove-student-${ss.id}`}
                            >
                              <Trash2 className="h-3 w-3 text-destructive" />
                            </Button>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {criteria
                      .slice()
                      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
                      .map((c, idx) => {
                        if (c.scoringType === "section_header") {
                          return (
                            <tr key={c.id} className="border-b bg-blue-50">
                              <td colSpan={sessionStudents.length + 1} className="px-4 py-2">
                                <span className="text-sm font-bold text-blue-800">{c.name}</span>
                                {c.description && <span className="text-xs text-blue-600 ml-2">{c.description}</span>}
                              </td>
                            </tr>
                          );
                        }
                        if (c.scoringType === "image") {
                          return (
                            <tr key={c.id} className="border-b bg-amber-50">
                              <td colSpan={sessionStudents.length + 1} className="px-4 py-2">
                                <span className="text-sm font-medium text-amber-800">{c.name}</span>
                                {c.options && (
                                  <div className="mt-1">
                                    <img src={c.options} alt={c.description || c.name} className="max-h-32 rounded border" />
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        }
                        if (c.scoringType === "table") {
                          const optionsRaw = c.options || "";
                          const pipeIdx = optionsRaw.indexOf("|");
                          const colPart = pipeIdx >= 0 ? optionsRaw.substring(0, pipeIdx) : optionsRaw;
                          const rowPart = pipeIdx >= 0 ? optionsRaw.substring(pipeIdx + 1) : "";
                          const columns = colPart ? colPart.split(",").map((h: string) => h.trim()).filter(Boolean) : [];
                          const rowHeaders = rowPart ? rowPart.split(",").map((r: string) => r.trim()).filter(Boolean) : [];
                          const rowCount = rowHeaders.length > 0 ? rowHeaders.length : (c.maxScore || 3);
                          const hasRowHeaders = rowHeaders.length > 0;
                          return (
                            <tr key={c.id} className="border-b bg-green-50">
                              <td colSpan={sessionStudents.length + 1} className="px-4 py-3">
                                <span className="text-sm font-semibold text-green-800">{c.name}</span>
                                {columns.length > 0 && (
                                  <div className="mt-2 overflow-x-auto rounded border border-green-200">
                                    <table className="w-full text-sm">
                                      <thead>
                                        <tr className="bg-green-100/60">
                                          {hasRowHeaders && <th className="px-3 py-1.5 text-left font-medium text-green-700 border-b border-green-200 whitespace-nowrap"></th>}
                                          {columns.map((col, ci) => (
                                            <th key={ci} className="px-3 py-1.5 text-left font-medium text-green-700 border-b border-green-200 whitespace-nowrap">{col}</th>
                                          ))}
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {Array.from({ length: rowCount }).map((_, ri) => (
                                          <tr key={ri} className="border-b border-green-100 last:border-b-0">
                                            {hasRowHeaders && (
                                              <td className="px-3 py-1.5 font-medium text-green-700 bg-green-50/80 whitespace-nowrap border-r border-green-200">{rowHeaders[ri]}</td>
                                            )}
                                            {columns.map((_, ci) => (
                                              <td key={ci} className="px-3 py-1.5">
                                                <div className="h-6 rounded border border-green-200 bg-white/60" />
                                              </td>
                                            ))}
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        }
                        return (
                        <tr key={c.id} className={`border-b ${idx % 2 === 0 ? "bg-muted/30" : ""}`}>
                          <td className="px-4 py-2.5 sticky left-0 bg-inherit border-r" style={{ zIndex: 1 }}>
                            <span className="text-sm font-medium">{c.name}</span>
                          </td>
                          {sessionStudents.map((ss) => {
                            const applicableCriteria = getApplicableCriteria(criteria, ss.targetBeltId);
                            const isApplicable = applicableCriteria.some((ac) => ac.id === c.id);
                            if (!isApplicable) {
                              return (
                                <td key={ss.id} className="px-3 py-2.5 text-center border-r last:border-r-0">
                                  <span className="text-muted-foreground text-xs">—</span>
                                </td>
                              );
                            }
                            const currentScore = getScore(ss.id, c.id);

                            if (c.scoringType === "pass_fail") {
                              const isPassed = currentScore === "pass";
                              return (
                                <td key={ss.id} className="px-3 py-2.5 text-center border-r last:border-r-0">
                                  <input
                                    type="checkbox"
                                    checked={isPassed}
                                    onChange={(e) => {
                                      handleScoreChange(ss.id, c.id, e.target.checked ? "pass" : "fail");
                                    }}
                                    data-testid={`checkbox-${ss.id}-${c.id}`}
                                    className="h-5 w-5 cursor-pointer accent-green-600"
                                  />
                                </td>
                              );
                            }

                            return (
                              <td key={ss.id} className="px-3 py-2.5 text-center border-r last:border-r-0">
                                <ScoringInput
                                  criteria={c}
                                  currentScore={currentScore}
                                  onScoreChange={(score, numericScore) =>
                                    handleScoreChange(ss.id, c.id, score, numericScore)
                                  }
                                  sessionStudentId={ss.id}
                                />
                              </td>
                            );
                          })}
                        </tr>
                        );
                      })}

                    <tr className="border-t-2 bg-muted/50 font-semibold">
                      <td className="px-4 py-3 sticky left-0 bg-muted/50 border-r text-sm" style={{ zIndex: 1 }}>
                        Score
                      </td>
                      {sessionStudents.map((ss) => {
                        const applicableCriteria = getApplicableCriteria(criteria, ss.targetBeltId);
                        const result = calculateStudentPoints(ss.id, applicableCriteria);
                        return (
                          <td key={ss.id} className="px-3 py-3 text-center border-r last:border-r-0" data-testid={`text-score-${ss.id}`}>
                            <div className="text-sm font-bold">{result.earnedPoints}/{result.totalPoints}</div>
                            <div className={`text-xs ${result.passed ? "text-green-600" : "text-red-500"}`}>
                              {result.percentage}%
                            </div>
                          </td>
                        );
                      })}
                    </tr>

                    <tr className="bg-muted/50">
                      <td className="px-4 py-3 sticky left-0 bg-muted/50 border-r text-sm font-semibold" style={{ zIndex: 1 }}>
                        Result
                      </td>
                      {sessionStudents.map((ss) => (
                        <td key={ss.id} className="px-2 py-3 text-center border-r last:border-r-0">
                          <div className="flex justify-center gap-1 print:hidden">
                            <button
                              type="button"
                              onClick={() => updateResultMutation.mutate({ id: ss.id, overallResult: "pass" })}
                              className={`p-1.5 rounded transition-colors ${
                                ss.overallResult === "pass"
                                  ? "bg-green-100 text-green-700"
                                  : "text-gray-400 hover:text-green-500"
                              }`}
                              title="Pass"
                              data-testid={`button-pass-${ss.id}`}
                            >
                              <CheckCircle2 className="h-5 w-5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateResultMutation.mutate({ id: ss.id, overallResult: "fail" })}
                              className={`p-1.5 rounded transition-colors ${
                                ss.overallResult === "fail"
                                  ? "bg-red-100 text-red-700"
                                  : "text-gray-400 hover:text-red-500"
                              }`}
                              title="Fail"
                              data-testid={`button-fail-${ss.id}`}
                            >
                              <XCircle className="h-5 w-5" />
                            </button>
                          </div>
                          <span className="hidden print:inline text-xs font-semibold">
                            {ss.overallResult === "pass" ? "PASS" : ss.overallResult === "fail" ? "FAIL" : "—"}
                          </span>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Grading Session</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this session? All student scores and results will be permanently removed. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-session">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteSessionMutation.mutate()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-session"
            >
              {deleteSessionMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Grading Session</DialogTitle>
            <DialogDescription>Update the details for this grading session.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Session Name</Label>
              <Input
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                placeholder="e.g. Spring Grading 2026"
                data-testid="input-edit-session-name"
              />
            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="date"
                value={editForm.date}
                onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                data-testid="input-edit-session-date"
              />
            </div>
            <div className="space-y-2">
              <Label>Style (optional)</Label>
              <Select
                value={editForm.styleId || "none"}
                onValueChange={(v) => setEditForm({ ...editForm, styleId: v, beltSystemId: "" })}
              >
                <SelectTrigger data-testid="select-edit-session-style">
                  <SelectValue placeholder="Select style..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">All styles</SelectItem>
                  {allStyles
                    .filter((s: any) => s.isActive === 1)
                    .map((s: any) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            {filteredBeltSystemsForEdit.length > 0 && (
            <div className="space-y-2">
              <Label>Belt System</Label>
              <Select
                value={editForm.beltSystemId || "none"}
                onValueChange={(v) => setEditForm({ ...editForm, beltSystemId: v })}
              >
                <SelectTrigger data-testid="select-edit-session-belt-system">
                  <SelectValue placeholder="Select belt system..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">All belt systems</SelectItem>
                  {filteredBeltSystemsForEdit
                    .filter((bs: any) => bs.isActive === 1)
                    .map((bs: any) => (
                      <SelectItem key={bs.id} value={bs.id}>
                        {bs.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            )}
            <div className="space-y-2">
              <Label>Location (optional)</Label>
              <Select
                value={editForm.locationId || "none"}
                onValueChange={(v) => setEditForm({ ...editForm, locationId: v })}
              >
                <SelectTrigger data-testid="select-edit-session-location">
                  <SelectValue placeholder="Select location..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No location</SelectItem>
                  {locations.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Instructor (optional)</Label>
              <Select
                value={editForm.instructorId || "none"}
                onValueChange={(v) => setEditForm({ ...editForm, instructorId: v })}
              >
                <SelectTrigger data-testid="select-edit-session-instructor">
                  <SelectValue placeholder="Select instructor..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No instructor</SelectItem>
                  {staffListForEdit.map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.firstName} {s.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Notes (optional)</Label>
              <Textarea
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                placeholder="Add any notes about this session..."
                data-testid="input-edit-session-notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)} data-testid="button-cancel-edit">
              Cancel
            </Button>
            <Button onClick={handleEditSubmit} disabled={editSessionMutation.isPending} data-testid="button-submit-edit">
              {editSessionMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}

function ScoringInput({
  criteria,
  currentScore,
  onScoreChange,
  sessionStudentId,
}: {
  criteria: GradingCriteria;
  currentScore: string | null;
  onScoreChange: (score: string, numericScore?: number) => void;
  sessionStudentId: string;
}) {
  const testIdBase = `score-${sessionStudentId}-${criteria.id}`;

  switch (criteria.scoringType) {
    case "pass_fail":
      return (
        <div className="flex gap-1">
          <Button
            size="sm"
            variant={currentScore === "pass" ? "default" : "outline"}
            onClick={() => onScoreChange("pass")}
            data-testid={`${testIdBase}-pass`}
            className="h-7 px-2 text-xs"
          >
            Pass
          </Button>
          <Button
            size="sm"
            variant={currentScore === "fail" ? "destructive" : "outline"}
            onClick={() => onScoreChange("fail")}
            data-testid={`${testIdBase}-fail`}
            className="h-7 px-2 text-xs"
          >
            Fail
          </Button>
        </div>
      );

    case "score_1_to_5":
      return (
        <Select
          value={currentScore || ""}
          onValueChange={(v) => onScoreChange(v, parseInt(v))}
        >
          <SelectTrigger className="w-[80px] h-8" data-testid={`${testIdBase}-select`}>
            <SelectValue placeholder="—" />
          </SelectTrigger>
          <SelectContent>
            {[1, 2, 3, 4, 5].map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );

    case "score_1_to_10":
      return (
        <Select
          value={currentScore || ""}
          onValueChange={(v) => onScoreChange(v, parseInt(v))}
        >
          <SelectTrigger className="w-[80px] h-8" data-testid={`${testIdBase}-select`}>
            <SelectValue placeholder="—" />
          </SelectTrigger>
          <SelectContent>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );

    case "multiple_choice": {
      let options: string[] = [];
      if (criteria.options) {
        try {
          options = JSON.parse(criteria.options);
        } catch {
          options = criteria.options.split(",").map((o) => o.trim());
        }
      }
      return (
        <Select
          value={currentScore || ""}
          onValueChange={(v) => onScoreChange(v)}
        >
          <SelectTrigger className="w-[120px] h-8" data-testid={`${testIdBase}-select`}>
            <SelectValue placeholder="—" />
          </SelectTrigger>
          <SelectContent>
            {options.map((opt) => (
              <SelectItem key={opt} value={opt}>
                {opt}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }

    default:
      return <span className="text-muted-foreground text-xs">—</span>;
  }
}

export default function GradingSessions() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { locations } = useStore();
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [deleteSessionId, setDeleteSessionId] = useState<string | null>(null);

  const deleteSessionFromListMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/grading-sessions/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Session deleted" });
      queryClient.invalidateQueries({ queryKey: ["/api/grading-sessions"] });
      setDeleteSessionId(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete session.", variant: "destructive" });
    },
  });
  const [newSession, setNewSession] = useState({
    name: "",
    date: "",
    templateId: "",
    locationId: "",
    instructorId: "",
    styleId: "",
    beltSystemId: "",
    notes: "",
  });

  const { data: sessions = [], isLoading } = useQuery<GradingSession[]>({
    queryKey: ["/api/grading-sessions"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/grading-sessions");
      return res.json();
    },
  });

  const { data: templates = [] } = useQuery<GradingTemplate[]>({
    queryKey: ["/api/grading-templates"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/grading-templates");
      return res.json();
    },
  });

  const { data: staffList = [] } = useQuery<any[]>({
    queryKey: ["/api/staff"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/staff");
      return res.json();
    },
  });

  const { data: stylesList = [] } = useQuery<any[]>({
    queryKey: ["/api/styles"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/styles");
      return res.json();
    },
  });

  const { data: beltSystemsList = [] } = useQuery<any[]>({
    queryKey: ["/api/belt-systems"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/belt-systems");
      return res.json();
    },
  });

  const filteredBeltSystemsForCreate = newSession.styleId && newSession.styleId !== "none"
    ? beltSystemsList.filter((bs: any) => bs.styleId === newSession.styleId)
    : beltSystemsList;

  const createMutation = useMutation({
    mutationFn: async (data: typeof newSession) => {
      const payload: Record<string, string | undefined> = {
        name: data.name,
        date: data.date,
        templateId: data.templateId,
        notes: data.notes || undefined,
      };
      if (data.locationId && data.locationId !== "none") {
        payload.locationId = data.locationId;
      }
      if (data.instructorId && data.instructorId !== "none") {
        payload.instructorId = data.instructorId;
      }
      if (data.styleId && data.styleId !== "none") {
        payload.styleId = data.styleId;
      }
      if (data.beltSystemId && data.beltSystemId !== "none") {
        payload.beltSystemId = data.beltSystemId;
      }
      const res = await apiRequest("POST", "/api/grading-sessions", payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/grading-sessions"] });
      setIsCreateOpen(false);
      setNewSession({ name: "", date: "", templateId: "", locationId: "", instructorId: "", styleId: "", beltSystemId: "", notes: "" });
      toast({ title: "Session created", description: "Grading session has been created." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create grading session.", variant: "destructive" });
    },
  });

  const handleCreate = () => {
    if (!newSession.name.trim()) {
      toast({ title: "Error", description: "Please enter a session name.", variant: "destructive" });
      return;
    }
    if (!newSession.date) {
      toast({ title: "Error", description: "Please select a date.", variant: "destructive" });
      return;
    }
    if (!newSession.templateId) {
      toast({ title: "Error", description: "Please select a template.", variant: "destructive" });
      return;
    }
    createMutation.mutate(newSession);
  };

  if (selectedSessionId) {
    return (
      <SessionDetail
        sessionId={selectedSessionId}
        onBack={() => setSelectedSessionId(null)}
      />
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight" data-testid="heading-grading-sessions">
              Grading Sessions
            </h1>
            <p className="text-muted-foreground">
              Manage grading and graduation events
            </p>
          </div>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-session">
                <Plus className="h-4 w-4 mr-2" />
                Create Session
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Grading Session</DialogTitle>
                <DialogDescription>Set up a new grading or graduation event.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Session Name</Label>
                  <Input
                    value={newSession.name}
                    onChange={(e) => setNewSession({ ...newSession, name: e.target.value })}
                    placeholder="e.g. Spring Grading 2026"
                    data-testid="input-session-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Date</Label>
                  <Input
                    type="date"
                    value={newSession.date}
                    onChange={(e) => setNewSession({ ...newSession, date: e.target.value })}
                    data-testid="input-session-date"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Template</Label>
                  <Select
                    value={newSession.templateId}
                    onValueChange={(v) => setNewSession({ ...newSession, templateId: v })}
                  >
                    <SelectTrigger data-testid="select-session-template">
                      <SelectValue placeholder="Select template..." />
                    </SelectTrigger>
                    <SelectContent>
                      {templates
                        .filter((t) => t.isActive)
                        .map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Style (optional)</Label>
                  <Select
                    value={newSession.styleId}
                    onValueChange={(v) => setNewSession({ ...newSession, styleId: v, beltSystemId: "" })}
                  >
                    <SelectTrigger data-testid="select-session-style">
                      <SelectValue placeholder="Select style..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">All styles</SelectItem>
                      {stylesList
                        .filter((s: any) => s.isActive === 1)
                        .map((s: any) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                {filteredBeltSystemsForCreate.length > 0 && (
                <div className="space-y-2">
                  <Label>Belt System</Label>
                  <Select
                    value={newSession.beltSystemId}
                    onValueChange={(v) => setNewSession({ ...newSession, beltSystemId: v })}
                  >
                    <SelectTrigger data-testid="select-session-belt-system">
                      <SelectValue placeholder="Select belt system..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">All belt systems</SelectItem>
                      {filteredBeltSystemsForCreate
                        .filter((bs: any) => bs.isActive === 1)
                        .map((bs: any) => (
                          <SelectItem key={bs.id} value={bs.id}>
                            {bs.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                )}
                <div className="space-y-2">
                  <Label>Location (optional)</Label>
                  <Select
                    value={newSession.locationId}
                    onValueChange={(v) => setNewSession({ ...newSession, locationId: v })}
                  >
                    <SelectTrigger data-testid="select-session-location">
                      <SelectValue placeholder="Select location..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No location</SelectItem>
                      {locations.map((l) => (
                        <SelectItem key={l.id} value={l.id}>
                          {l.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Instructor (optional)</Label>
                  <Select
                    value={newSession.instructorId}
                    onValueChange={(v) => setNewSession({ ...newSession, instructorId: v })}
                  >
                    <SelectTrigger data-testid="select-session-instructor">
                      <SelectValue placeholder="Select instructor..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No instructor</SelectItem>
                      {staffList.map((s: any) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.firstName} {s.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Notes (optional)</Label>
                  <Textarea
                    value={newSession.notes}
                    onChange={(e) => setNewSession({ ...newSession, notes: e.target.value })}
                    placeholder="Add any notes about this session..."
                    data-testid="input-session-notes"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateOpen(false)} data-testid="button-cancel-create">
                  Cancel
                </Button>
                <Button onClick={handleCreate} disabled={createMutation.isPending} data-testid="button-submit-session">
                  {createMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Create Session
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : sessions.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <ClipboardCheck className="h-12 w-12 mb-4" />
              <h2 className="text-xl font-semibold mb-2">No Grading Sessions</h2>
              <p>Create your first grading session to get started.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {sessions.map((session) => {
              const template = templates.find((t) => t.id === session.templateId);
              const location = session.locationId
                ? locations.find((l) => l.id === session.locationId)
                : null;
              const statusInfo = statusConfig[session.status] || statusConfig.draft;

              return (
                <Card
                  key={session.id}
                  className="cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => setSelectedSessionId(session.id)}
                  data-testid={`card-session-${session.id}`}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <CardTitle className="text-lg" data-testid={`text-session-name-${session.id}`}>
                        {session.name}
                      </CardTitle>
                      <div className="flex items-center gap-2">
                        <Badge variant={statusInfo.variant} data-testid={`badge-status-${session.id}`}>
                          {statusInfo.label}
                        </Badge>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-2 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
                          onClick={(e) => { e.stopPropagation(); setDeleteSessionId(session.id); }}
                          data-testid={`button-delete-session-${session.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span data-testid={`text-session-date-${session.id}`}>{session.date}</span>
                    </div>
                    {(template || session.templateName) && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <ClipboardCheck className="h-4 w-4" />
                        <span data-testid={`text-session-template-${session.id}`}>
                          {session.templateName || template?.name}
                        </span>
                      </div>
                    )}
                    {(location || session.locationName) && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <MapPin className="h-4 w-4" />
                        <span data-testid={`text-session-location-${session.id}`}>
                          {session.locationName || location?.name}
                        </span>
                      </div>
                    )}
                    {session.instructorId && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <UserCog className="h-4 w-4" />
                        <span data-testid={`text-session-instructor-${session.id}`}>
                          {staffList.find((s: any) => s.id === session.instructorId)
                            ? `${staffList.find((s: any) => s.id === session.instructorId)?.firstName} ${staffList.find((s: any) => s.id === session.instructorId)?.lastName}`
                            : 'Instructor assigned'}
                        </span>
                      </div>
                    )}
                    {session.studentCount !== undefined && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Users className="h-4 w-4" />
                        <span data-testid={`text-session-students-${session.id}`}>
                          {session.studentCount} student{session.studentCount !== 1 ? "s" : ""}
                        </span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <AlertDialog open={!!deleteSessionId} onOpenChange={(open) => { if (!open) setDeleteSessionId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Grading Session</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this session? All student scores and results will be permanently removed. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-session-list">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteSessionId && deleteSessionFromListMutation.mutate(deleteSessionId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-session-list"
            >
              {deleteSessionFromListMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}