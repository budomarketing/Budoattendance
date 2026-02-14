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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
} from "lucide-react";

interface GradingSession {
  id: string;
  templateId: string;
  name: string;
  date: string;
  locationId: string | null;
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
      const pts = c.points ?? 0;
      totalPoints += pts;
      const scoreData = getScoreData(sessionStudentId, c.id);
      if (!scoreData || !scoreData.score) continue;
      if (c.scoringType === "pass_fail") {
        if (scoreData.score === "pass") earnedPoints += pts;
      } else if (c.scoringType === "score_1_to_5" || c.scoringType === "score_1_to_10") {
        const numScore = scoreData.numericScore ?? parseInt(scoreData.score);
        const maxScore = c.maxScore || (c.scoringType === "score_1_to_5" ? 5 : 10);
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
  const availableStudents = storeStudents.filter((s) => !enrolledStudentIds.has(s.id));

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
  const statusInfo = statusConfig[session.status] || statusConfig.draft;

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onBack} data-testid="button-back">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight" data-testid="heading-session-detail">
              {session.name}
            </h1>
            <div className="flex items-center gap-3 text-muted-foreground text-sm mt-1">
              <span className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {session.date}
              </span>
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
          <div className="flex gap-2">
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
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Add Students
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-[200px] space-y-2">
                <Label>Student</Label>
                <Select value={addStudentId} onValueChange={setAddStudentId}>
                  <SelectTrigger data-testid="select-add-student">
                    <SelectValue placeholder="Select student..." />
                  </SelectTrigger>
                  <SelectContent>
                    {availableStudents.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.firstName} {s.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1 min-w-[200px] space-y-2">
                <Label>Target Belt (optional)</Label>
                <Select value={addTargetBeltId} onValueChange={setAddTargetBeltId}>
                  <SelectTrigger data-testid="select-target-belt">
                    <SelectValue placeholder="Select target belt..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No target belt</SelectItem>
                    {beltRanks.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={handleAddStudent}
                disabled={addStudentMutation.isPending}
                data-testid="button-add-student"
              >
                {addStudentMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4 mr-2" />
                )}
                Add
              </Button>
            </div>
          </CardContent>
        </Card>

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
          <div className="space-y-4">
            {sessionStudents.map((ss) => {
              const student = storeStudents.find((s) => s.id === ss.studentId);
              const studentName = ss.studentFirstName && ss.studentLastName
                ? `${ss.studentFirstName} ${ss.studentLastName}`
                : student
                ? `${student.firstName} ${student.lastName}`
                : "Unknown Student";
              const beltColor = ss.studentBeltColor || student?.beltColor || "";
              const rank = ss.studentRank || student?.rank || "";
              const targetBelt = ss.targetBeltId
                ? beltRanks.find((b) => b.id === ss.targetBeltId)
                : null;
              const applicableCriteria = getApplicableCriteria(criteria, ss.targetBeltId);
              const result = calculateStudentPoints(ss.id, applicableCriteria);

              return (
                <Card key={ss.id} className="border-2" data-testid={`card-student-sheet-${ss.id}`}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div>
                          <CardTitle className="text-lg" data-testid={`text-student-name-${ss.id}`}>
                            {studentName}
                          </CardTitle>
                          <div className="flex items-center gap-2 mt-1">
                            <BeltBadge color={beltColor}>{rank}</BeltBadge>
                            {targetBelt && (
                              <>
                                <span className="text-xs text-muted-foreground">→</span>
                                <BeltBadge color={targetBelt.color}>{targetBelt.name}</BeltBadge>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeStudentMutation.mutate(ss.id)}
                        disabled={removeStudentMutation.isPending}
                        data-testid={`button-remove-student-${ss.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="border rounded-lg divide-y">
                      {applicableCriteria
                        .slice()
                        .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
                        .map((c) => {
                          const currentScore = getScore(ss.id, c.id);
                          const isPassed = currentScore === "pass";
                          const isFailed = currentScore === "fail";

                          if (c.scoringType === "pass_fail") {
                            return (
                              <div
                                key={c.id}
                                className="flex items-center justify-between px-4 py-3 hover:bg-muted/50 transition-colors"
                                data-testid={`row-question-${ss.id}-${c.id}`}
                              >
                                <div className="flex items-center gap-3 flex-1">
                                  <Checkbox
                                    checked={isPassed}
                                    onCheckedChange={(checked) => {
                                      handleScoreChange(ss.id, c.id, checked ? "pass" : "fail");
                                    }}
                                    data-testid={`checkbox-pass-${ss.id}-${c.id}`}
                                    className="h-5 w-5"
                                  />
                                  <div className="flex-1">
                                    <span className={`text-sm font-medium ${isPassed ? "text-green-700" : isFailed ? "text-red-500 line-through" : ""}`}>
                                      {c.name}
                                    </span>
                                    {c.description && (
                                      <p className="text-xs text-muted-foreground">{c.description}</p>
                                    )}
                                  </div>
                                  <span className="text-xs text-muted-foreground">{c.points ?? 0} pts</span>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={c.id}
                              className="flex items-center justify-between px-4 py-3 hover:bg-muted/50 transition-colors"
                              data-testid={`row-question-${ss.id}-${c.id}`}
                            >
                              <div className="flex items-center gap-3 flex-1">
                                <div className="flex-1">
                                  <span className="text-sm font-medium">{c.name}</span>
                                  {c.description && (
                                    <p className="text-xs text-muted-foreground">{c.description}</p>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <ScoringInput
                                    criteria={c}
                                    currentScore={currentScore}
                                    onScoreChange={(score, numericScore) =>
                                      handleScoreChange(ss.id, c.id, score, numericScore)
                                    }
                                    sessionStudentId={ss.id}
                                  />
                                  <span className="text-xs text-muted-foreground w-12 text-right">{c.points ?? 0} pts</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>

                    <div className="flex items-center justify-between mt-4 pt-3 border-t">
                      <div className="flex items-center gap-4">
                        <div data-testid={`text-score-${ss.id}`}>
                          <span className="text-sm text-muted-foreground">Score: </span>
                          <span className="font-bold text-lg">{result.earnedPoints}/{result.totalPoints}</span>
                          <span className={`ml-2 text-sm font-medium ${result.passed ? "text-green-600" : "text-red-500"}`}>
                            ({result.percentage}%)
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => updateResultMutation.mutate({ id: ss.id, overallResult: "pass" })}
                          className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-semibold border-2 transition-colors ${
                            ss.overallResult === "pass"
                              ? "bg-green-100 border-green-500 text-green-700"
                              : "bg-white border-gray-300 text-gray-500 hover:border-green-400"
                          }`}
                          data-testid={`button-pass-${ss.id}`}
                        >
                          <CheckCircle2 className={`h-5 w-5 ${ss.overallResult === "pass" ? "text-green-600" : "text-gray-400"}`} />
                          Pass
                        </button>
                        <button
                          type="button"
                          onClick={() => updateResultMutation.mutate({ id: ss.id, overallResult: "fail" })}
                          className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-semibold border-2 transition-colors ${
                            ss.overallResult === "fail"
                              ? "bg-red-100 border-red-500 text-red-700"
                              : "bg-white border-gray-300 text-gray-500 hover:border-red-400"
                          }`}
                          data-testid={`button-fail-${ss.id}`}
                        >
                          <XCircle className={`h-5 w-5 ${ss.overallResult === "fail" ? "text-red-600" : "text-gray-400"}`} />
                          Fail
                        </button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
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
  const [newSession, setNewSession] = useState({
    name: "",
    date: "",
    templateId: "",
    locationId: "",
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
      const res = await apiRequest("POST", "/api/grading-sessions", payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/grading-sessions"] });
      setIsCreateOpen(false);
      setNewSession({ name: "", date: "", templateId: "", locationId: "", notes: "" });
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
            <DialogContent>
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
                      <Badge variant={statusInfo.variant} data-testid={`badge-status-${session.id}`}>
                        {statusInfo.label}
                      </Badge>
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
    </Layout>
  );
}