import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Plus,
  Pencil,
  Trash2,
  ArrowLeft,
  ClipboardList,
  GripVertical,
  Loader2,
  FileText,
  ListChecks,
  SeparatorHorizontal,
  Image as ImageIcon,
  Table2,
} from "lucide-react";

interface GradingTemplate {
  id: string;
  name: string;
  styleId: string | null;
  beltSystemId: string | null;
  description: string | null;
  passRate: number | null;
  isActive: number;
  criteriaCount?: number;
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

interface StyleOption {
  id: string;
  name: string;
}

interface BeltSystem {
  id: string;
  name: string;
  styleId: string;
}

const SCORING_TYPES = [
  { value: "pass_fail", label: "Pass / Fail" },
  { value: "score_1_to_5", label: "Score 1–5" },
  { value: "score_1_to_10", label: "Score 1–10" },
  { value: "multiple_choice", label: "Multiple Choice" },
  { value: "section_header", label: "Section Header" },
  { value: "image", label: "Image" },
  { value: "table", label: "Table" },
];

const LAYOUT_TYPES = ["section_header", "image", "table"];

function isLayoutType(scoringType: string) {
  return LAYOUT_TYPES.includes(scoringType);
}

export default function GradingTemplates() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { beltRanks } = useStore();

  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [deleteTemplateId, setDeleteTemplateId] = useState<string | null>(null);
  const [editingCriteriaId, setEditingCriteriaId] = useState<string | null>(null);
  const [isAddCriteriaOpen, setIsAddCriteriaOpen] = useState(false);
  const [quickAddName, setQuickAddName] = useState("");
  const [quickAddPoints, setQuickAddPoints] = useState("10");

  const [newTemplate, setNewTemplate] = useState({
    name: "",
    styleId: "",
    beltSystemId: "",
    description: "",
    passRate: "70",
  });

  const [newCriteria, setNewCriteria] = useState({
    name: "",
    description: "",
    scoringType: "pass_fail",
    options: "",
    maxScore: "",
    passingScore: "",
    points: "10",
    beltRankIds: [] as string[],
    isRequired: true,
    sortOrder: "0",
  });

  const { data: templates = [], isLoading: templatesLoading } = useQuery<GradingTemplate[]>({
    queryKey: ["/api/grading-templates"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/grading-templates");
      return res.json();
    },
  });

  const { data: stylesData = [] } = useQuery<StyleOption[]>({
    queryKey: ["/api/styles"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/styles");
      return res.json();
    },
  });

  const { data: beltSystems = [] } = useQuery<BeltSystem[]>({
    queryKey: ["/api/belt-systems"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/belt-systems");
      return res.json();
    },
  });

  const { data: criteria = [], isLoading: criteriaLoading } = useQuery<GradingCriteria[]>({
    queryKey: ["grading-criteria", selectedTemplateId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/grading-templates/${selectedTemplateId}/criteria`);
      return res.json();
    },
    enabled: !!selectedTemplateId,
  });

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId);

  const createTemplateMutation = useMutation({
    mutationFn: async (data: typeof newTemplate) => {
      const res = await apiRequest("POST", "/api/grading-templates", {
        name: data.name,
        styleId: data.styleId || null,
        beltSystemId: data.beltSystemId || null,
        description: data.description || null,
        passRate: parseInt(data.passRate) || 70,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/grading-templates"] });
      setIsCreateOpen(false);
      setNewTemplate({ name: "", styleId: "", beltSystemId: "", description: "", passRate: "70" });
      toast({ title: "Template created", description: "Your grading sheet template has been created." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create template.", variant: "destructive" });
    },
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/grading-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/grading-templates"] });
      if (selectedTemplateId === deleteTemplateId) {
        setSelectedTemplateId(null);
      }
      setDeleteTemplateId(null);
      toast({ title: "Template deleted", description: "The grading sheet template has been removed." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete template.", variant: "destructive" });
    },
  });

  const createCriteriaMutation = useMutation({
    mutationFn: async (data: typeof newCriteria) => {
      const isLayout = isLayoutType(data.scoringType);
      const payload: Record<string, unknown> = {
        templateId: selectedTemplateId,
        name: data.name,
        description: data.description || null,
        scoringType: data.scoringType,
        options: data.scoringType === "multiple_choice" && data.options ? JSON.stringify(data.options.split(",").map((o) => o.trim()))
          : data.scoringType === "image" && data.options ? data.options
          : data.scoringType === "table" && data.options ? data.options
          : null,
        maxScore: data.scoringType === "table" && data.maxScore ? parseInt(data.maxScore)
          : !isLayout && data.scoringType !== "pass_fail" && data.scoringType !== "multiple_choice" && data.maxScore ? parseInt(data.maxScore) : null,
        passingScore: !isLayout && data.scoringType !== "pass_fail" && data.scoringType !== "multiple_choice" && data.passingScore ? parseInt(data.passingScore) : null,
        beltRankIds: !isLayout && data.beltRankIds.length > 0 ? JSON.stringify(data.beltRankIds) : null,
        points: isLayout ? 0 : (parseInt(data.points) || 0),
        isRequired: isLayout ? 0 : (data.isRequired ? 1 : 0),
        sortOrder: parseInt(data.sortOrder) || 0,
      };
      const res = await apiRequest("POST", `/api/grading-templates/${selectedTemplateId}/criteria`, payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grading-criteria", selectedTemplateId] });
      queryClient.invalidateQueries({ queryKey: ["/api/grading-templates"] });
      setIsAddCriteriaOpen(false);
      resetCriteriaForm();
      toast({ title: "Test question added", description: "The question has been added to the grading sheet." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add question.", variant: "destructive" });
    },
  });

  const updateCriteriaMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof newCriteria }) => {
      const isLayout = isLayoutType(data.scoringType);
      const payload: Record<string, unknown> = {
        name: data.name,
        description: data.description || null,
        scoringType: data.scoringType,
        options: data.scoringType === "multiple_choice" && data.options ? JSON.stringify(data.options.split(",").map((o) => o.trim()))
          : data.scoringType === "image" && data.options ? data.options
          : data.scoringType === "table" && data.options ? data.options
          : null,
        maxScore: data.scoringType === "table" && data.maxScore ? parseInt(data.maxScore)
          : !isLayout && data.scoringType !== "pass_fail" && data.scoringType !== "multiple_choice" && data.maxScore ? parseInt(data.maxScore) : null,
        passingScore: !isLayout && data.scoringType !== "pass_fail" && data.scoringType !== "multiple_choice" && data.passingScore ? parseInt(data.passingScore) : null,
        beltRankIds: !isLayout && data.beltRankIds.length > 0 ? JSON.stringify(data.beltRankIds) : null,
        points: isLayout ? 0 : (parseInt(data.points) || 0),
        isRequired: isLayout ? 0 : (data.isRequired ? 1 : 0),
        sortOrder: parseInt(data.sortOrder) || 0,
      };
      const res = await apiRequest("PATCH", `/api/grading-criteria/${id}`, payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grading-criteria", selectedTemplateId] });
      queryClient.invalidateQueries({ queryKey: ["/api/grading-templates"] });
      setEditingCriteriaId(null);
      toast({ title: "Question updated", description: "The test question has been updated." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update question.", variant: "destructive" });
    },
  });

  const deleteCriteriaMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/grading-criteria/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grading-criteria", selectedTemplateId] });
      queryClient.invalidateQueries({ queryKey: ["/api/grading-templates"] });
      toast({ title: "Question removed", description: "The test question has been removed from the grading sheet." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove question.", variant: "destructive" });
    },
  });

  const quickAddMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        templateId: selectedTemplateId,
        name: quickAddName.trim(),
        scoringType: "pass_fail",
        points: parseInt(quickAddPoints) || 10,
        isRequired: 1,
        sortOrder: criteria.length,
      };
      const res = await apiRequest("POST", `/api/grading-templates/${selectedTemplateId}/criteria`, payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grading-criteria", selectedTemplateId] });
      queryClient.invalidateQueries({ queryKey: ["/api/grading-templates"] });
      setQuickAddName("");
      toast({ title: "Test question added", description: `"${quickAddName.trim()}" added as a pass/fail question.` });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add test question.", variant: "destructive" });
    },
  });

  function handleQuickAdd() {
    if (!quickAddName.trim()) {
      toast({ title: "Error", description: "Please enter a question name.", variant: "destructive" });
      return;
    }
    quickAddMutation.mutate();
  }

  function resetCriteriaForm() {
    setNewCriteria({
      name: "",
      description: "",
      scoringType: "pass_fail",
      options: "",
      maxScore: "",
      passingScore: "",
      points: "10",
      beltRankIds: [],
      isRequired: true,
      sortOrder: "0",
    });
  }

  function loadCriteriaForEdit(c: GradingCriteria) {
    let parsedOptions = "";
    if (c.options) {
      try {
        const arr = JSON.parse(c.options);
        parsedOptions = Array.isArray(arr) ? arr.join(", ") : c.options;
      } catch {
        parsedOptions = c.options;
      }
    }
    let parsedBeltRankIds: string[] = [];
    if (c.beltRankIds) {
      try {
        parsedBeltRankIds = JSON.parse(c.beltRankIds);
      } catch {
        parsedBeltRankIds = [];
      }
    }
    setNewCriteria({
      name: c.name,
      description: c.description || "",
      scoringType: c.scoringType,
      options: parsedOptions,
      maxScore: c.maxScore?.toString() || "",
      passingScore: c.passingScore?.toString() || "",
      points: c.points?.toString() || "0",
      beltRankIds: parsedBeltRankIds,
      isRequired: c.isRequired === 1,
      sortOrder: c.sortOrder?.toString() || "0",
    });
    setEditingCriteriaId(c.id);
  }

  function handleCreateTemplate() {
    if (!newTemplate.name.trim()) {
      toast({ title: "Error", description: "Template name is required.", variant: "destructive" });
      return;
    }
    createTemplateMutation.mutate(newTemplate);
  }

  function handleSaveCriteria() {
    if (!newCriteria.name.trim()) {
      toast({ title: "Error", description: "Question name is required.", variant: "destructive" });
      return;
    }
    if (editingCriteriaId) {
      updateCriteriaMutation.mutate({ id: editingCriteriaId, data: newCriteria });
    } else {
      createCriteriaMutation.mutate(newCriteria);
    }
  }

  function toggleBeltRank(beltId: string) {
    setNewCriteria((prev) => ({
      ...prev,
      beltRankIds: prev.beltRankIds.includes(beltId)
        ? prev.beltRankIds.filter((id) => id !== beltId)
        : [...prev.beltRankIds, beltId],
    }));
  }

  function getStyleName(styleId: string | null) {
    if (!styleId) return null;
    const style = stylesData.find((s) => s.id === styleId);
    return style?.name || null;
  }

  const sortedCriteria = [...criteria].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  const filteredBeltSystems = newTemplate.styleId
    ? beltSystems.filter((bs) => bs.styleId === newTemplate.styleId)
    : beltSystems;

  if (selectedTemplateId && selectedTemplate) {
    return (
      <Layout>
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between gap-4">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setSelectedTemplateId(null);
                  setEditingCriteriaId(null);
                  resetCriteriaForm();
                }}
                data-testid="button-back-to-templates"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div>
                <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight" data-testid="heading-template-detail">
                  {selectedTemplate.name}
                </h1>
                <p className="text-muted-foreground">
                  {selectedTemplate.description || "Manage test questions for this grading sheet"}
                  {" "}<span className="text-sm font-medium">| Pass Rate: {selectedTemplate.passRate ?? 70}%</span>
                </p>
              </div>
            </div>
            <Button variant="outline" onClick={() => { resetCriteriaForm(); setIsAddCriteriaOpen(true); }} data-testid="button-add-criterion">
              <Plus className="h-4 w-4 mr-2" />
              Advanced Question
            </Button>
          </div>

          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-wrap gap-3 items-end">
                <div className="flex-1 min-w-0 sm:min-w-[200px] space-y-1">
                  <Label>Quick Add Test Question (Pass / Fail)</Label>
                  <Input
                    value={quickAddName}
                    onChange={(e) => setQuickAddName(e.target.value)}
                    placeholder="e.g. Jab, Front Kick, Kata 1..."
                    onKeyDown={(e) => { if (e.key === "Enter") handleQuickAdd(); }}
                    data-testid="input-quick-add-name"
                  />
                </div>
                <div className="w-24 space-y-1">
                  <Label>Points</Label>
                  <Input
                    type="number"
                    value={quickAddPoints}
                    onChange={(e) => setQuickAddPoints(e.target.value)}
                    min="0"
                    data-testid="input-quick-add-points"
                  />
                </div>
                <Button
                  onClick={handleQuickAdd}
                  disabled={quickAddMutation.isPending || !quickAddName.trim()}
                  data-testid="button-quick-add"
                >
                  {quickAddMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4 mr-2" />
                  )}
                  Add
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-2">Type a technique or skill name and press Enter or click Add. Each question gets a Pass/Fail tick box.</p>
            </CardContent>
          </Card>

          {criteriaLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : sortedCriteria.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <ListChecks className="h-12 w-12 mb-4" />
                <h2 className="text-xl font-semibold mb-2">No Test Questions Yet</h2>
                <p>Use the quick add bar above to add test questions like Jab, Front Kick, Kata etc.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {sortedCriteria.map((c) => {
                const isEditing = editingCriteriaId === c.id;
                const isLayout = isLayoutType(c.scoringType);
                let parsedBeltIds: string[] = [];
                if (c.beltRankIds) {
                  try { parsedBeltIds = JSON.parse(c.beltRankIds); } catch { /* ignore */ }
                }
                const matchedBelts = beltRanks.filter((b) => parsedBeltIds.includes(b.id));

                if (isEditing) {
                  return (
                    <Card key={c.id} className="border-primary" data-testid={`card-criteria-edit-${c.id}`}>
                      <CardContent className="pt-6 space-y-4">
                        {renderCriteriaForm()}
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" onClick={() => { setEditingCriteriaId(null); resetCriteriaForm(); }} data-testid="button-cancel-edit-criterion">
                            Cancel
                          </Button>
                          <Button onClick={handleSaveCriteria} disabled={updateCriteriaMutation.isPending} data-testid="button-save-criterion">
                            {updateCriteriaMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                            Save Changes
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                }

                if (c.scoringType === "section_header") {
                  return (
                    <div key={c.id} className="border-2 border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-800 rounded-lg p-4" data-testid={`card-criteria-${c.id}`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 flex-1">
                          <SeparatorHorizontal className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                          <div>
                            <h3 className="font-bold text-blue-700 dark:text-blue-300 text-lg" data-testid={`text-criteria-name-${c.id}`}>{c.name}</h3>
                            {c.description && <p className="text-sm text-blue-600/70 dark:text-blue-400/70">{c.description}</p>}
                          </div>
                          <Badge variant="outline" className="text-xs border-blue-300 text-blue-600" data-testid={`badge-scoring-type-${c.id}`}>Section Header</Badge>
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          <Button variant="outline" size="sm" onClick={() => loadCriteriaForEdit(c)} data-testid={`button-edit-criterion-${c.id}`}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => deleteCriteriaMutation.mutate(c.id)} disabled={deleteCriteriaMutation.isPending} data-testid={`button-delete-criterion-${c.id}`}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                }

                if (c.scoringType === "image") {
                  return (
                    <div key={c.id} className="border-2 border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-800 rounded-lg p-4" data-testid={`card-criteria-${c.id}`}>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3 flex-1">
                          <ImageIcon className="h-5 w-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                          <div className="space-y-2 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-semibold" data-testid={`text-criteria-name-${c.id}`}>{c.name}</h3>
                              <Badge variant="outline" className="text-xs border-amber-300 text-amber-600" data-testid={`badge-scoring-type-${c.id}`}>Image</Badge>
                            </div>
                            {c.description && <p className="text-xs text-muted-foreground">{c.description}</p>}
                            {c.options && (
                              <div className="mt-2">
                                <img src={c.options} alt={c.description || c.name} className="max-h-32 rounded-md border object-contain" />
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          <Button variant="outline" size="sm" onClick={() => loadCriteriaForEdit(c)} data-testid={`button-edit-criterion-${c.id}`}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => deleteCriteriaMutation.mutate(c.id)} disabled={deleteCriteriaMutation.isPending} data-testid={`button-delete-criterion-${c.id}`}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                }

                if (c.scoringType === "table") {
                  const optionsRaw = c.options || "";
                  const pipeIdx = optionsRaw.indexOf("|");
                  const colPart = pipeIdx >= 0 ? optionsRaw.substring(0, pipeIdx) : optionsRaw;
                  const rowPart = pipeIdx >= 0 ? optionsRaw.substring(pipeIdx + 1) : "";
                  const columns = colPart ? colPart.split(",").map((col) => col.trim()).filter(Boolean) : [];
                  const rowHeaders = rowPart ? rowPart.split(",").map((r) => r.trim()).filter(Boolean) : [];
                  const rowCount = rowHeaders.length > 0 ? rowHeaders.length : (c.maxScore || 3);
                  const hasRowHeaders = rowHeaders.length > 0;
                  return (
                    <div key={c.id} className="border-2 border-green-200 bg-green-50/50 dark:bg-green-950/20 dark:border-green-800 rounded-lg p-4" data-testid={`card-criteria-${c.id}`}>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3 flex-1">
                          <Table2 className="h-5 w-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                          <div className="space-y-2 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-semibold" data-testid={`text-criteria-name-${c.id}`}>{c.name}</h3>
                              <Badge variant="outline" className="text-xs border-green-300 text-green-600" data-testid={`badge-scoring-type-${c.id}`}>Table</Badge>
                              <span className="text-xs text-muted-foreground">{rowCount} rows × {columns.length || 1} columns</span>
                            </div>
                            {columns.length > 0 && (
                              <div className="overflow-x-auto">
                                <table className="text-xs border-collapse border border-green-200 dark:border-green-700 rounded">
                                  <thead>
                                    <tr>
                                      {hasRowHeaders && (
                                        <th className="border border-green-200 dark:border-green-700 px-3 py-1.5 bg-green-100 dark:bg-green-900/40 text-left font-medium"></th>
                                      )}
                                      {columns.map((col, i) => (
                                        <th key={i} className="border border-green-200 dark:border-green-700 px-3 py-1.5 bg-green-100 dark:bg-green-900/40 text-left font-medium">{col}</th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {Array.from({ length: Math.min(rowCount, 3) }).map((_, rIdx) => (
                                      <tr key={rIdx}>
                                        {hasRowHeaders && (
                                          <td className="border border-green-200 dark:border-green-700 px-3 py-1.5 bg-green-50 dark:bg-green-900/20 font-medium text-green-700 dark:text-green-300">{rowHeaders[rIdx]}</td>
                                        )}
                                        {columns.map((_, cIdx) => (
                                          <td key={cIdx} className="border border-green-200 dark:border-green-700 px-3 py-1.5 text-muted-foreground">—</td>
                                        ))}
                                      </tr>
                                    ))}
                                    {rowCount > 3 && (
                                      <tr>
                                        <td colSpan={columns.length + (hasRowHeaders ? 1 : 0)} className="border border-green-200 dark:border-green-700 px-3 py-1 text-center text-muted-foreground italic">
                                          ...{rowCount - 3} more rows
                                        </td>
                                      </tr>
                                    )}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          <Button variant="outline" size="sm" onClick={() => loadCriteriaForEdit(c)} data-testid={`button-edit-criterion-${c.id}`}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => deleteCriteriaMutation.mutate(c.id)} disabled={deleteCriteriaMutation.isPending} data-testid={`button-delete-criterion-${c.id}`}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <Card key={c.id} data-testid={`card-criteria-${c.id}`}>
                    <CardContent className="pt-6">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="flex items-start gap-3 flex-1">
                          <GripVertical className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                          <div className="space-y-1 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-semibold" data-testid={`text-criteria-name-${c.id}`}>{c.name}</h3>
                              <Badge variant="outline" data-testid={`badge-scoring-type-${c.id}`}>
                                {SCORING_TYPES.find((s) => s.value === c.scoringType)?.label || c.scoringType}
                              </Badge>
                              {c.isRequired === 1 && <Badge variant="secondary">Required</Badge>}
                              <Badge variant="default" className="text-xs">{c.points ?? 0} pts</Badge>
                              <Badge variant="outline" className="text-xs">Order: {c.sortOrder ?? 0}</Badge>
                            </div>
                            {c.description && (
                              <p className="text-sm text-muted-foreground">{c.description}</p>
                            )}
                            {c.maxScore != null && (
                              <p className="text-xs text-muted-foreground">
                                Max score: {c.maxScore} | Passing score: {c.passingScore ?? "—"}
                              </p>
                            )}
                            {c.scoringType === "multiple_choice" && c.options && (
                              <p className="text-xs text-muted-foreground">
                                Options: {(() => { try { return JSON.parse(c.options).join(", "); } catch { return c.options; } })()}
                              </p>
                            )}
                            {matchedBelts.length > 0 && (
                              <div className="flex items-center gap-1 flex-wrap mt-1">
                                <span className="text-xs text-muted-foreground">Belts:</span>
                                {matchedBelts.map((b) => (
                                  <Badge key={b.id} variant="outline" className="text-xs" style={{ borderColor: b.color }}>
                                    {b.name}
                                  </Badge>
                                ))}
                              </div>
                            )}
                            {parsedBeltIds.length === 0 && (
                              <p className="text-xs text-muted-foreground italic">Applies to all belt ranks</p>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => loadCriteriaForEdit(c)}
                            data-testid={`button-edit-criterion-${c.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => deleteCriteriaMutation.mutate(c.id)}
                            disabled={deleteCriteriaMutation.isPending}
                            data-testid={`button-delete-criterion-${c.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          <Dialog open={isAddCriteriaOpen} onOpenChange={setIsAddCriteriaOpen}>
            <DialogContent className="w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Add Advanced Test Question</DialogTitle>
                <DialogDescription>Add a test question with custom scoring options.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                {renderCriteriaForm()}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsAddCriteriaOpen(false)}>Cancel</Button>
                <Button onClick={handleSaveCriteria} disabled={createCriteriaMutation.isPending} data-testid="button-submit-criterion">
                  {createCriteriaMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Add Question
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </Layout>
    );
  }

  function renderCriteriaForm() {
    const isLayout = isLayoutType(newCriteria.scoringType);
    const isSectionHeader = newCriteria.scoringType === "section_header";
    const isImage = newCriteria.scoringType === "image";
    const isTable = newCriteria.scoringType === "table";

    return (
      <>
        <div className="space-y-2">
          <Label>Scoring Type</Label>
          <Select
            value={newCriteria.scoringType}
            onValueChange={(v) => setNewCriteria({ ...newCriteria, scoringType: v })}
          >
            <SelectTrigger data-testid="select-scoring-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SCORING_TYPES.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>{isSectionHeader ? "Title" : isImage ? "Caption" : isTable ? "Table Title" : "Question Name"}</Label>
          <Input
            value={newCriteria.name}
            onChange={(e) => setNewCriteria({ ...newCriteria, name: e.target.value })}
            placeholder={isSectionHeader ? "e.g. Striking Techniques" : isImage ? "e.g. Reference diagram" : isTable ? "e.g. Skill Assessment Grid" : "e.g. Jab, Front Kick, Kata Performance"}
            data-testid="input-criteria-name"
          />
        </div>

        <div className="space-y-2">
          <Label>{isSectionHeader ? "Subtitle" : isImage ? "Alt Text" : "Description"}</Label>
          <Textarea
            value={newCriteria.description}
            onChange={(e) => setNewCriteria({ ...newCriteria, description: e.target.value })}
            placeholder={isSectionHeader ? "Optional subtitle for this section" : isImage ? "Describe the image for accessibility" : "Describe what is being assessed..."}
            data-testid="input-criteria-description"
          />
        </div>

        {isImage && (
          <div className="space-y-2">
            <Label>Image URL</Label>
            <Input
              value={newCriteria.options}
              onChange={(e) => setNewCriteria({ ...newCriteria, options: e.target.value })}
              placeholder="https://example.com/image.jpg"
              data-testid="input-criteria-image-url"
            />
            {newCriteria.options && (
              <div className="mt-2">
                <img src={newCriteria.options} alt={newCriteria.description || "Preview"} className="max-h-40 rounded-md border object-contain" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
              </div>
            )}
          </div>
        )}

        {isTable && (() => {
          const pipeIdx = newCriteria.options.indexOf("|");
          const colPart = pipeIdx >= 0 ? newCriteria.options.substring(0, pipeIdx) : newCriteria.options;
          const rowPart = pipeIdx >= 0 ? newCriteria.options.substring(pipeIdx + 1) : "";
          return (
            <>
              <div className="space-y-2">
                <Label>Column Headers (comma-separated)</Label>
                <Input
                  value={colPart}
                  onChange={(e) => {
                    const newCol = e.target.value;
                    setNewCriteria({ ...newCriteria, options: rowPart ? `${newCol}|${rowPart}` : newCol });
                  }}
                  placeholder="e.g. Technique, Score, Notes"
                  data-testid="input-criteria-table-columns"
                />
              </div>
              <div className="space-y-2">
                <Label>Row Headers (optional, comma-separated)</Label>
                <Input
                  value={rowPart}
                  onChange={(e) => {
                    const newRow = e.target.value;
                    setNewCriteria({ ...newCriteria, options: newRow ? `${colPart}|${newRow}` : colPart });
                  }}
                  placeholder="e.g. Round 1, Round 2, Round 3"
                  data-testid="input-criteria-table-row-headers"
                />
                <p className="text-xs text-muted-foreground">Optional labels for each row. If provided, these replace the row count.</p>
              </div>
              {!rowPart && (
                <div className="space-y-2">
                  <Label>Row Count</Label>
                  <Input
                    type="number"
                    value={newCriteria.maxScore}
                    onChange={(e) => setNewCriteria({ ...newCriteria, maxScore: e.target.value })}
                    placeholder="3"
                    min="1"
                    data-testid="input-criteria-table-rows"
                  />
                  <p className="text-xs text-muted-foreground">Number of rows in the table (used when no row headers are specified).</p>
                </div>
              )}
            </>
          );
        })()}

        {newCriteria.scoringType === "multiple_choice" && (
          <div className="space-y-2">
            <Label>Options (comma-separated)</Label>
            <Input
              value={newCriteria.options}
              onChange={(e) => setNewCriteria({ ...newCriteria, options: e.target.value })}
              placeholder="e.g. Excellent, Good, Satisfactory, Needs Improvement"
              data-testid="input-criteria-options"
            />
          </div>
        )}

        {(newCriteria.scoringType === "score_1_to_5" || newCriteria.scoringType === "score_1_to_10") && (
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Max Score</Label>
              <Input
                type="number"
                value={newCriteria.maxScore}
                onChange={(e) => setNewCriteria({ ...newCriteria, maxScore: e.target.value })}
                placeholder={newCriteria.scoringType === "score_1_to_5" ? "5" : "10"}
                data-testid="input-criteria-max-score"
              />
            </div>
            <div className="space-y-2">
              <Label>Passing Score</Label>
              <Input
                type="number"
                value={newCriteria.passingScore}
                onChange={(e) => setNewCriteria({ ...newCriteria, passingScore: e.target.value })}
                placeholder="3"
                data-testid="input-criteria-passing-score"
              />
            </div>
          </div>
        )}

        {!isLayout && (
          <div className="space-y-2">
            <Label>Points</Label>
            <Input
              type="number"
              value={newCriteria.points}
              onChange={(e) => setNewCriteria({ ...newCriteria, points: e.target.value })}
              placeholder="10"
              min="0"
              data-testid="input-criteria-points"
            />
            <p className="text-xs text-muted-foreground">How many points this criterion is worth.</p>
          </div>
        )}

        <div className={`grid ${isLayout ? '' : 'grid-cols-2'} gap-4`}>
          <div className="space-y-2">
            <Label>Sort Order</Label>
            <Input
              type="number"
              value={newCriteria.sortOrder}
              onChange={(e) => setNewCriteria({ ...newCriteria, sortOrder: e.target.value })}
              data-testid="input-criteria-sort-order"
            />
          </div>
          {!isLayout && (
            <div className="flex items-center gap-2 pt-6">
              <Checkbox
                id="is-required"
                checked={newCriteria.isRequired}
                onCheckedChange={(checked) => setNewCriteria({ ...newCriteria, isRequired: !!checked })}
                data-testid="checkbox-criteria-required"
              />
              <Label htmlFor="is-required" className="cursor-pointer">Required</Label>
            </div>
          )}
        </div>

        {!isLayout && (
          <div className="space-y-2">
            <Label>Belt Rank Filter</Label>
            <p className="text-xs text-muted-foreground">Select which belt ranks this criterion applies to. Leave empty for all belts.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto border rounded-md p-3">
              {beltRanks.map((belt) => (
                <div key={belt.id} className="flex items-center gap-2">
                  <Checkbox
                    id={`belt-${belt.id}`}
                    checked={newCriteria.beltRankIds.includes(belt.id)}
                    onCheckedChange={() => toggleBeltRank(belt.id)}
                    data-testid={`checkbox-belt-${belt.id}`}
                  />
                  <Label htmlFor={`belt-${belt.id}`} className="cursor-pointer text-sm flex items-center gap-1">
                    <span className="inline-block w-3 h-3 rounded-full border" style={{ backgroundColor: belt.color }} />
                    {belt.name}
                  </Label>
                </div>
              ))}
              {beltRanks.length === 0 && (
                <p className="text-xs text-muted-foreground col-span-full">No belt ranks configured.</p>
              )}
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight" data-testid="heading-grading-sheets">
              Grading Sheets
            </h1>
            <p className="text-muted-foreground">
              Build and manage custom grading sheet templates with criteria
            </p>
          </div>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-template">
                <Plus className="h-4 w-4 mr-2" />
                New Template
              </Button>
            </DialogTrigger>
            <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Grading Sheet Template</DialogTitle>
                <DialogDescription>Define a new grading sheet for assessments.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Template Name</Label>
                  <Input
                    value={newTemplate.name}
                    onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })}
                    placeholder="e.g. Karate Grading Sheet"
                    data-testid="input-template-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Style</Label>
                  <Select
                    value={newTemplate.styleId}
                    onValueChange={(v) => setNewTemplate({ ...newTemplate, styleId: v, beltSystemId: "" })}
                  >
                    <SelectTrigger data-testid="select-template-style">
                      <SelectValue placeholder="Select a style (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      {stylesData.map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Belt System</Label>
                  <Select
                    value={newTemplate.beltSystemId}
                    onValueChange={(v) => setNewTemplate({ ...newTemplate, beltSystemId: v })}
                  >
                    <SelectTrigger data-testid="select-template-belt-system">
                      <SelectValue placeholder="Select a belt system (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredBeltSystems.map((bs) => (
                        <SelectItem key={bs.id} value={bs.id}>{bs.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea
                    value={newTemplate.description}
                    onChange={(e) => setNewTemplate({ ...newTemplate, description: e.target.value })}
                    placeholder="Describe this grading sheet..."
                    data-testid="input-template-description"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Pass Rate (%)</Label>
                  <Input
                    type="number"
                    value={newTemplate.passRate}
                    onChange={(e) => setNewTemplate({ ...newTemplate, passRate: e.target.value })}
                    placeholder="70"
                    min="0"
                    max="100"
                    data-testid="input-template-pass-rate"
                  />
                  <p className="text-xs text-muted-foreground">Percentage of total points a student needs to pass the grading.</p>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
                <Button onClick={handleCreateTemplate} disabled={createTemplateMutation.isPending} data-testid="button-submit-template">
                  {createTemplateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Create Template
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {templatesLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : templates.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <ClipboardList className="h-12 w-12 mb-4" />
              <h2 className="text-xl font-semibold mb-2">No Grading Sheets</h2>
              <p>Create your first grading sheet template to get started.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((template) => (
              <Card
                key={template.id}
                className="cursor-pointer hover:border-primary transition-colors"
                onClick={() => setSelectedTemplateId(template.id)}
                data-testid={`card-template-${template.id}`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="h-5 w-5 text-primary" />
                      <CardTitle className="text-lg" data-testid={`text-template-name-${template.id}`}>
                        {template.name}
                      </CardTitle>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={(e) => { e.stopPropagation(); setDeleteTemplateId(template.id); }}
                      data-testid={`button-delete-template-${template.id}`}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                  {template.description && (
                    <CardDescription data-testid={`text-template-description-${template.id}`}>
                      {template.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2 flex-wrap">
                    {getStyleName(template.styleId) && (
                      <Badge variant="secondary" data-testid={`badge-template-style-${template.id}`}>
                        {getStyleName(template.styleId)}
                      </Badge>
                    )}
                    <Badge variant="outline" data-testid={`badge-template-criteria-count-${template.id}`}>
                      <ListChecks className="h-3 w-3 mr-1" />
                      {template.criteriaCount ?? 0} {(template.criteriaCount ?? 0) === 1 ? "criterion" : "criteria"}
                    </Badge>
                    <Badge variant="outline" data-testid={`badge-template-pass-rate-${template.id}`}>
                      Pass rate: {template.passRate ?? 70}%
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <AlertDialog open={!!deleteTemplateId} onOpenChange={(open) => { if (!open) setDeleteTemplateId(null); }}>
          <AlertDialogContent className="w-[95vw] sm:max-w-md">
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Grading Sheet Template</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete this template? This will also remove all associated criteria. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel data-testid="button-cancel-delete-template">Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => deleteTemplateId && deleteTemplateMutation.mutate(deleteTemplateId)}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                data-testid="button-confirm-delete-template"
              >
                {deleteTemplateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Layout>
  );
}
