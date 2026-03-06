import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  ClipboardCheck, 
  Plus, 
  Pencil, 
  Trash2, 
  Play, 
  CheckCircle2,
  Clock,
  FileText,
  Users,
  ChevronRight,
  Star,
  AlertCircle,
  Calendar
} from "lucide-react";

interface AssessmentTemplate {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  frequency: string;
  isActive: number;
  createdAt: string;
  updatedAt: string;
}

interface AssessmentCategory {
  id: string;
  userId: string;
  templateId: string;
  name: string;
  description: string | null;
  weight: number;
  sortOrder: number;
}

interface AssessmentQuestion {
  id: string;
  userId: string;
  categoryId: string;
  question: string;
  questionType: string;
  options: string | null;
  minRating: number;
  maxRating: number;
  weight: number;
  sortOrder: number;
  isRequired: number;
}

interface AssessmentInstance {
  id: string;
  userId: string;
  templateId: string;
  staffMemberId: string;
  assessorId: string | null;
  status: string;
  dueDate: string | null;
  completedAt: string | null;
  acknowledgedAt: string | null;
  overallScore: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
}

const frequencyOptions = [
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "annually", label: "Annually" },
  { value: "ad_hoc", label: "Ad-hoc" },
];

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  in_progress: "bg-blue-100 text-blue-800",
  completed: "bg-green-100 text-green-800",
  acknowledged: "bg-purple-100 text-purple-800",
};

export function StaffAssessments() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedTemplate, setSelectedTemplate] = useState<AssessmentTemplate | null>(null);
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false);
  const [isAssessDialogOpen, setIsAssessDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Partial<AssessmentTemplate>>({});
  const [newCategory, setNewCategory] = useState({ name: "", description: "", weight: 100 });
  const [editingCategory, setEditingCategory] = useState<AssessmentCategory | null>(null);
  const [newQuestion, setNewQuestion] = useState({ question: "", categoryId: "", questionType: "rating", options: "", minRating: 1, maxRating: 5, weight: 100 });
  const [editingQuestion, setEditingQuestion] = useState<AssessmentQuestion | null>(null);
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const [isQuestionDialogOpen, setIsQuestionDialogOpen] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [selectedInstance, setSelectedInstance] = useState<AssessmentInstance | null>(null);
  const [isFillingDialogOpen, setIsFillingDialogOpen] = useState(false);
  const [assessmentResponses, setAssessmentResponses] = useState<Record<string, number | string>>({});
  const [assessmentNotes, setAssessmentNotes] = useState("");
  const [tableRowHeaders, setTableRowHeaders] = useState("");

  const { data: templates = [], isLoading: templatesLoading } = useQuery<AssessmentTemplate[]>({
    queryKey: ["/api/assessment-templates"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/assessment-templates");
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: instances = [], isLoading: instancesLoading } = useQuery<AssessmentInstance[]>({
    queryKey: ["/api/assessment-instances"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/assessment-instances");
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: staff = [] } = useQuery<StaffMember[]>({
    queryKey: ["staff"],
    queryFn: async () => {
      const res = await fetch("/api/staff", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: categories = [] } = useQuery<AssessmentCategory[]>({
    queryKey: ["/api/assessment-templates", selectedTemplate?.id, "categories"],
    queryFn: async () => {
      if (!selectedTemplate) return [];
      const res = await apiRequest("GET", `/api/assessment-templates/${selectedTemplate.id}/categories`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedTemplate,
  });

  const { data: questions = [] } = useQuery<AssessmentQuestion[]>({
    queryKey: ["/api/assessment-templates", selectedTemplate?.id, "questions"],
    queryFn: async () => {
      if (!selectedTemplate) return [];
      const res = await apiRequest("GET", `/api/assessment-templates/${selectedTemplate.id}/questions`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedTemplate,
  });

  const { data: fillingCategories = [] } = useQuery<AssessmentCategory[]>({
    queryKey: ["/api/assessment-templates", selectedInstance?.templateId, "categories", "filling"],
    queryFn: async () => {
      if (!selectedInstance) return [];
      const res = await apiRequest("GET", `/api/assessment-templates/${selectedInstance.templateId}/categories`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedInstance,
  });

  const { data: fillingQuestions = [] } = useQuery<AssessmentQuestion[]>({
    queryKey: ["/api/assessment-templates", selectedInstance?.templateId, "questions", "filling"],
    queryFn: async () => {
      if (!selectedInstance) return [];
      const res = await apiRequest("GET", `/api/assessment-templates/${selectedInstance.templateId}/questions`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedInstance,
  });

  const createTemplateMutation = useMutation({
    mutationFn: async (data: Partial<AssessmentTemplate>) => {
      const res = await apiRequest("POST", "/api/assessment-templates", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-templates"] });
      setIsTemplateDialogOpen(false);
      setEditingTemplate({});
      toast({ title: "Template Created", description: "Your assessment template has been created." });
    },
  });

  const updateTemplateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<AssessmentTemplate> }) => {
      const res = await apiRequest("PATCH", `/api/assessment-templates/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-templates"] });
      setIsTemplateDialogOpen(false);
      setEditingTemplate({});
      toast({ title: "Template Updated", description: "Your assessment template has been updated." });
    },
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/assessment-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-templates"] });
      setSelectedTemplate(null);
      toast({ title: "Template Deleted", description: "The assessment template has been removed." });
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: async (data: { name: string; description: string; weight: number }) => {
      if (!selectedTemplate) return;
      const res = await apiRequest("POST", `/api/assessment-templates/${selectedTemplate.id}/categories`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-templates", selectedTemplate?.id, "categories"] });
      setNewCategory({ name: "", description: "", weight: 100 });
      setIsCategoryDialogOpen(false);
      toast({ title: "Section Added" });
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<AssessmentCategory> }) => {
      const res = await apiRequest("PATCH", `/api/assessment-categories/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-templates", selectedTemplate?.id, "categories"] });
      setEditingCategory(null);
      setIsCategoryDialogOpen(false);
      toast({ title: "Section Updated" });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/assessment-categories/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-templates", selectedTemplate?.id, "categories"] });
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-templates", selectedTemplate?.id, "questions"] });
      toast({ title: "Category Removed" });
    },
  });

  const createQuestionMutation = useMutation({
    mutationFn: async (data: { question: string; categoryId: string; questionType: string; options: string; minRating: number; maxRating: number; weight: number }) => {
      const res = await apiRequest("POST", `/api/assessment-categories/${data.categoryId}/questions`, {
        question: data.question,
        questionType: data.questionType,
        options: data.options || null,
        minRating: data.minRating,
        maxRating: data.maxRating,
        weight: data.weight,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-templates", selectedTemplate?.id, "questions"] });
      setNewQuestion({ question: "", categoryId: "", questionType: "rating", options: "", minRating: 1, maxRating: 5, weight: 100 });
      setIsQuestionDialogOpen(false);
      toast({ title: "Question Added" });
    },
  });

  const updateQuestionMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<AssessmentQuestion> }) => {
      const res = await apiRequest("PATCH", `/api/assessment-questions/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-templates", selectedTemplate?.id, "questions"] });
      setEditingQuestion(null);
      setIsQuestionDialogOpen(false);
      toast({ title: "Question Updated" });
    },
  });

  const deleteQuestionMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/assessment-questions/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-templates", selectedTemplate?.id, "questions"] });
      toast({ title: "Question Removed" });
    },
  });

  const createInstanceMutation = useMutation({
    mutationFn: async (data: { templateId: string; staffMemberId: string }) => {
      const res = await apiRequest("POST", "/api/assessment-instances", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-instances"] });
      setIsAssessDialogOpen(false);
      setSelectedStaffId("");
      setSelectedTemplateId("");
      toast({ title: "Assessment Started", description: "The staff assessment has been scheduled." });
    },
  });

  const saveResponsesMutation = useMutation({
    mutationFn: async (data: { instanceId: string; responses: Array<{ questionId: string; rating: number; comment?: string }> }) => {
      const res = await apiRequest("POST", `/api/assessment-instances/${data.instanceId}/responses/batch`, { responses: data.responses });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-instances"] });
    },
  });

  const completeAssessmentMutation = useMutation({
    mutationFn: async (data: { instanceId: string; notes?: string }) => {
      const res = await apiRequest("POST", `/api/assessment-instances/${data.instanceId}/complete`, { notes: data.notes });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-instances"] });
      setIsFillingDialogOpen(false);
      setSelectedInstance(null);
      setAssessmentResponses({});
      setAssessmentNotes("");
      toast({ title: "Assessment Completed", description: "The assessment has been saved and marked complete." });
    },
  });

  const handleSaveTemplate = () => {
    if (!editingTemplate.name) {
      toast({ title: "Error", description: "Template name is required", variant: "destructive" });
      return;
    }
    if (editingTemplate.id) {
      updateTemplateMutation.mutate({ id: editingTemplate.id, data: editingTemplate });
    } else {
      createTemplateMutation.mutate(editingTemplate);
    }
  };

  const handleSaveCategory = () => {
    if (!newCategory.name) return;
    if (editingCategory) {
      updateCategoryMutation.mutate({ id: editingCategory.id, data: { name: newCategory.name, description: newCategory.description, weight: newCategory.weight } });
    } else {
      createCategoryMutation.mutate(newCategory);
    }
  };

  const handleSaveQuestion = () => {
    if (!newQuestion.question || !newQuestion.categoryId) return;
    let finalOptions = newQuestion.options || "";
    if (newQuestion.questionType === "table" && tableRowHeaders.trim()) {
      finalOptions = finalOptions + "|" + tableRowHeaders.trim();
    }
    if (editingQuestion) {
      updateQuestionMutation.mutate({ 
        id: editingQuestion.id, 
        data: { 
          question: newQuestion.question, 
          questionType: newQuestion.questionType,
          options: finalOptions || null,
          minRating: newQuestion.minRating,
          maxRating: newQuestion.maxRating,
          weight: newQuestion.weight,
        } 
      });
    } else {
      createQuestionMutation.mutate({ ...newQuestion, options: finalOptions });
    }
  };

  const openCategoryDialog = (category?: AssessmentCategory) => {
    if (category) {
      setEditingCategory(category);
      setNewCategory({ name: category.name, description: category.description || "", weight: category.weight });
    } else {
      setEditingCategory(null);
      setNewCategory({ name: "", description: "", weight: 100 });
    }
    setIsCategoryDialogOpen(true);
  };

  const openQuestionDialog = (question?: AssessmentQuestion, defaultCategoryId?: string) => {
    if (question) {
      setEditingQuestion(question);
      let opts = question.options || "";
      let rowHdrs = "";
      if (question.questionType === "table" && opts.includes("|")) {
        const parts = opts.split("|");
        opts = parts[0];
        rowHdrs = parts[1] || "";
      }
      setNewQuestion({ 
        question: question.question, 
        categoryId: question.categoryId, 
        questionType: question.questionType,
        options: opts,
        minRating: question.minRating,
        maxRating: question.maxRating,
        weight: question.weight,
      });
      setTableRowHeaders(rowHdrs);
    } else {
      setEditingQuestion(null);
      setNewQuestion({ 
        question: "", 
        categoryId: defaultCategoryId || categories[0]?.id || "", 
        questionType: "rating", 
        options: "",
        minRating: 1, 
        maxRating: 5, 
        weight: 100 
      });
      setTableRowHeaders("");
    }
    setIsQuestionDialogOpen(true);
  };

  const handleStartAssessment = () => {
    if (!selectedStaffId || !selectedTemplateId) {
      toast({ title: "Error", description: "Please select both staff member and template", variant: "destructive" });
      return;
    }
    createInstanceMutation.mutate({ templateId: selectedTemplateId, staffMemberId: selectedStaffId });
  };

  const openAssessmentFilling = (instance: AssessmentInstance) => {
    setSelectedInstance(instance);
    setAssessmentResponses({});
    setAssessmentNotes(instance.notes || "");
    setIsFillingDialogOpen(true);
  };

  const handleCompleteAssessment = async () => {
    if (!selectedInstance) return;
    
    const responses = fillingQuestions
      .filter(q => !["image", "table"].includes(q.questionType) && assessmentResponses[q.id] !== undefined)
      .map(q => {
        const val = assessmentResponses[q.id];
        if (q.questionType === "yes_no") {
          return { questionId: q.id, booleanValue: val === "yes" || val === "1" ? 1 : 0 };
        }
        if (q.questionType === "text" || q.questionType === "scale") {
          return { questionId: q.id, textValue: String(val) };
        }
        return { questionId: q.id, ratingValue: Number(val) };
      });
    
    if (responses.length > 0) {
      await saveResponsesMutation.mutateAsync({ instanceId: selectedInstance.id, responses });
    }
    
    completeAssessmentMutation.mutate({ instanceId: selectedInstance.id, notes: assessmentNotes });
  };

  const getStaffName = (staffId: string) => {
    const member = staff.find(s => s.id === staffId);
    return member ? `${member.firstName} ${member.lastName}` : "Unknown";
  };

  const getTemplateName = (templateId: string) => {
    const template = templates.find(t => t.id === templateId);
    return template?.name || "Unknown Template";
  };

  const pendingCount = instances.filter(i => i.status === "pending").length;
  const completedCount = instances.filter(i => i.status === "completed" || i.status === "acknowledged").length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5" />
            Staff Assessments
          </h2>
          <p className="text-sm text-muted-foreground">Evaluate and track staff performance</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={isAssessDialogOpen} onOpenChange={setIsAssessDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="btn-start-assessment">
                <Play className="h-4 w-4 mr-2" />
                Start Assessment
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Start Staff Assessment</DialogTitle>
                <DialogDescription>Select a staff member and assessment template</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Staff Member</Label>
                  <Select value={selectedStaffId} onValueChange={setSelectedStaffId}>
                    <SelectTrigger data-testid="select-staff">
                      <SelectValue placeholder="Select staff member..." />
                    </SelectTrigger>
                    <SelectContent>
                      {staff.map(s => (
                        <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Assessment Template</Label>
                  <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                    <SelectTrigger data-testid="select-template">
                      <SelectValue placeholder="Select template..." />
                    </SelectTrigger>
                    <SelectContent>
                      {templates.filter(t => t.isActive === 1).map(t => (
                        <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsAssessDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleStartAssessment} data-testid="btn-confirm-start">Start Assessment</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Templates</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{templates.length}</div>
            <p className="text-xs text-muted-foreground">assessment templates</p>
          </CardContent>
        </Card>
        <Card className={pendingCount > 0 ? "border-yellow-300 bg-yellow-50/50" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{pendingCount}</div>
            <p className="text-xs text-muted-foreground">assessments awaiting</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{completedCount}</div>
            <p className="text-xs text-muted-foreground">this period</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="assessments" className="space-y-4">
        <TabsList>
          <TabsTrigger value="assessments" data-testid="tab-assessments">
            <FileText className="h-4 w-4 mr-2" />
            Assessments
          </TabsTrigger>
          <TabsTrigger value="templates" data-testid="tab-templates">
            <ClipboardCheck className="h-4 w-4 mr-2" />
            Templates
          </TabsTrigger>
        </TabsList>

        <TabsContent value="assessments" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Active Assessments</CardTitle>
              <CardDescription>Ongoing and recent staff assessments</CardDescription>
            </CardHeader>
            <CardContent>
              {instancesLoading ? (
                <p className="text-muted-foreground text-center py-8">Loading...</p>
              ) : instances.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No assessments yet. Start one using the button above.</p>
              ) : (
                <div className="space-y-3">
                  {instances.map(instance => (
                    <div 
                      key={instance.id} 
                      className="flex items-center justify-between border rounded-lg p-3 cursor-pointer hover:bg-muted/50 transition-colors" 
                      data-testid={`assessment-${instance.id}`}
                      onClick={() => openAssessmentFilling(instance)}
                    >
                      <div className="flex items-center gap-3">
                        <Users className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{getStaffName(instance.staffMemberId)}</p>
                          <p className="text-sm text-muted-foreground">{getTemplateName(instance.templateId)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {instance.overallScore !== null && (
                          <div className="flex items-center gap-1">
                            <Star className="h-4 w-4 text-yellow-500" />
                            <span className="font-medium">{instance.overallScore}%</span>
                          </div>
                        )}
                        <Badge className={statusColors[instance.status] || ""}>
                          {instance.status.replace("_", " ")}
                        </Badge>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates" className="space-y-4">
          <div className="flex justify-end">
            <Dialog open={isTemplateDialogOpen} onOpenChange={setIsTemplateDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" onClick={() => setEditingTemplate({})} data-testid="btn-new-template">
                  <Plus className="h-4 w-4 mr-2" />
                  New Template
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>{editingTemplate.id ? "Edit Template" : "Create Template"}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="template-name">Name</Label>
                    <Input
                      id="template-name"
                      value={editingTemplate.name || ""}
                      onChange={e => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                      placeholder="e.g., Monthly Performance Review"
                      data-testid="input-template-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="template-desc">Description</Label>
                    <Textarea
                      id="template-desc"
                      value={editingTemplate.description || ""}
                      onChange={e => setEditingTemplate({ ...editingTemplate, description: e.target.value })}
                      placeholder="Brief description of the assessment..."
                      data-testid="input-template-desc"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Frequency</Label>
                    <Select
                      value={editingTemplate.frequency || "monthly"}
                      onValueChange={value => setEditingTemplate({ ...editingTemplate, frequency: value })}
                    >
                      <SelectTrigger data-testid="select-frequency">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {frequencyOptions.map(opt => (
                          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsTemplateDialogOpen(false)}>Cancel</Button>
                  <Button onClick={handleSaveTemplate} data-testid="btn-save-template">Save Template</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Templates</CardTitle>
                <CardDescription>Click a template to edit its structure</CardDescription>
              </CardHeader>
              <CardContent>
                {templatesLoading ? (
                  <p className="text-muted-foreground">Loading...</p>
                ) : templates.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">No templates yet. Create one to get started.</p>
                ) : (
                  <div className="space-y-2">
                    {templates.map(template => (
                      <div
                        key={template.id}
                        className={`p-3 border rounded-lg cursor-pointer transition-colors ${selectedTemplate?.id === template.id ? "bg-primary/10 border-primary" : "hover:bg-muted/50"}`}
                        onClick={() => setSelectedTemplate(template)}
                        data-testid={`template-${template.id}`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium">{template.name}</p>
                            <p className="text-sm text-muted-foreground">{template.description || "No description"}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs">{template.frequency}</Badge>
                            {template.isActive === 1 ? (
                              <Badge className="bg-green-100 text-green-800">Active</Badge>
                            ) : (
                              <Badge variant="secondary">Inactive</Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Template Builder</CardTitle>
                <CardDescription>
                  {selectedTemplate ? `Editing: ${selectedTemplate.name}` : "Select a template to edit"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!selectedTemplate ? (
                  <p className="text-muted-foreground text-center py-8">Select a template from the list to edit its categories and questions.</p>
                ) : (
                  <div className="space-y-4">
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingTemplate(selectedTemplate);
                          setIsTemplateDialogOpen(true);
                        }}
                        data-testid="btn-edit-template"
                      >
                        <Pencil className="h-4 w-4 mr-1" />
                        Edit
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => deleteTemplateMutation.mutate(selectedTemplate.id)}
                        data-testid="btn-delete-template"
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Delete
                      </Button>
                    </div>

                    <Separator />

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-medium">Sections</h4>
                        <Button size="sm" variant="outline" onClick={() => openCategoryDialog()} data-testid="btn-add-section">
                          <Plus className="h-4 w-4 mr-1" />
                          Add Section
                        </Button>
                      </div>
                      <div className="space-y-2">
                        {categories.length === 0 ? (
                          <p className="text-sm text-muted-foreground text-center py-4">No sections yet. Add one to start building your template.</p>
                        ) : (
                          categories.map(cat => (
                            <div key={cat.id} className="border rounded-lg p-3 space-y-2" data-testid={`section-${cat.id}`}>
                              <div className="flex items-center justify-between">
                                <div>
                                  <p className="font-medium">{cat.name}</p>
                                  <p className="text-xs text-muted-foreground">Weight: {cat.weight}%</p>
                                </div>
                                <div className="flex gap-1">
                                  <Button variant="ghost" size="sm" onClick={() => openCategoryDialog(cat)} data-testid={`btn-edit-section-${cat.id}`}>
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button variant="ghost" size="sm" onClick={() => deleteCategoryMutation.mutate(cat.id)} data-testid={`btn-delete-section-${cat.id}`}>
                                    <Trash2 className="h-4 w-4 text-red-500" />
                                  </Button>
                                </div>
                              </div>
                              <div className="pl-3 border-l-2 border-muted space-y-1">
                                {questions.filter(q => q.categoryId === cat.id).map(q => (
                                  <div key={q.id} className={`flex items-center justify-between py-1 text-sm ${q.questionType === "image" ? "bg-amber-50/50 rounded px-2" : q.questionType === "table" ? "bg-green-50/50 rounded px-2" : ""}`} data-testid={`question-${q.id}`}>
                                    <div className="flex-1">
                                      <p>{q.question}</p>
                                      {q.questionType === "image" ? (
                                        <div>
                                          <p className="text-xs text-muted-foreground">Image (non-scoring)</p>
                                          {q.options && (
                                            <img src={q.options} alt={q.question} className="mt-1 max-h-24 rounded border object-cover" />
                                          )}
                                        </div>
                                      ) : q.questionType === "table" ? (
                                        <div>
                                          {(() => {
                                            const opts = q.options || "";
                                            const hasPipe = opts.includes("|");
                                            const colPart = hasPipe ? opts.split("|")[0] : opts;
                                            const rowPart = hasPipe ? opts.split("|")[1] : "";
                                            const rowHeaders = rowPart ? rowPart.split(",").map(r => r.trim()).filter(Boolean) : [];
                                            const rowCount = rowHeaders.length > 0 ? rowHeaders.length : q.minRating;
                                            return (
                                              <p className="text-xs text-muted-foreground">
                                                Table (non-scoring) • {rowCount} rows • Columns: {colPart || "No columns"}
                                                {rowHeaders.length > 0 && ` • Row Headers: ${rowHeaders.join(", ")}`}
                                              </p>
                                            );
                                          })()}
                                        </div>
                                      ) : (
                                        <p className="text-xs text-muted-foreground">
                                          {q.questionType === "rating" ? `Score: ${q.minRating}-${q.maxRating}` : q.questionType} • Weight: {q.weight}%
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex gap-1">
                                      <Button variant="ghost" size="sm" onClick={() => openQuestionDialog(q)} data-testid={`btn-edit-question-${q.id}`}>
                                        <Pencil className="h-3 w-3" />
                                      </Button>
                                      <Button variant="ghost" size="sm" onClick={() => deleteQuestionMutation.mutate(q.id)} data-testid={`btn-delete-question-${q.id}`}>
                                        <Trash2 className="h-3 w-3 text-red-500" />
                                      </Button>
                                    </div>
                                  </div>
                                ))}
                                <Button variant="ghost" size="sm" className="w-full justify-start text-muted-foreground" onClick={() => openQuestionDialog(undefined, cat.id)} data-testid={`btn-add-question-${cat.id}`}>
                                  <Plus className="h-3 w-3 mr-1" />
                                  Add Question
                                </Button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={isCategoryDialogOpen} onOpenChange={setIsCategoryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCategory ? "Edit Section" : "Add Section"}</DialogTitle>
            <DialogDescription>Sections group related questions together</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="section-name">Section Name</Label>
              <Input
                id="section-name"
                value={newCategory.name}
                onChange={e => setNewCategory({ ...newCategory, name: e.target.value })}
                placeholder="e.g., Teaching Skills, Professionalism"
                data-testid="input-section-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="section-desc">Description (Optional)</Label>
              <Textarea
                id="section-desc"
                value={newCategory.description}
                onChange={e => setNewCategory({ ...newCategory, description: e.target.value })}
                placeholder="Brief description of what this section evaluates..."
                data-testid="input-section-desc"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="section-weight">Weight (%)</Label>
              <p className="text-xs text-muted-foreground">How much this section contributes to the overall score</p>
              <Input
                id="section-weight"
                type="number"
                min="0"
                max="100"
                value={newCategory.weight}
                onChange={e => setNewCategory({ ...newCategory, weight: parseInt(e.target.value) || 0 })}
                data-testid="input-section-weight"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCategoryDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveCategory} data-testid="btn-save-section">
              {editingCategory ? "Save Changes" : "Add Section"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isQuestionDialogOpen} onOpenChange={setIsQuestionDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingQuestion ? "Edit Question" : "Add Question"}</DialogTitle>
            <DialogDescription>Configure the question and its scoring</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="question-text">
                {newQuestion.questionType === "image" ? "Caption" : newQuestion.questionType === "table" ? "Table Title" : "Question"}
              </Label>
              <Textarea
                id="question-text"
                value={newQuestion.question}
                onChange={e => setNewQuestion({ ...newQuestion, question: e.target.value })}
                placeholder={
                  newQuestion.questionType === "image" 
                    ? "e.g., Reference image for uniform standard" 
                    : newQuestion.questionType === "table"
                    ? "e.g., Weekly Schedule"
                    : "e.g., How well does the instructor demonstrate techniques?"
                }
                data-testid="input-question-text"
              />
            </div>
            <div className="space-y-2">
              <Label>Section</Label>
              <Select
                value={newQuestion.categoryId}
                onValueChange={value => setNewQuestion({ ...newQuestion, categoryId: value })}
              >
                <SelectTrigger data-testid="select-question-section">
                  <SelectValue placeholder="Select a section" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map(cat => (
                    <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Question Type</Label>
              <Select
                value={newQuestion.questionType}
                onValueChange={value => setNewQuestion({ ...newQuestion, questionType: value })}
              >
                <SelectTrigger data-testid="select-question-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="rating">Rating Scale</SelectItem>
                  <SelectItem value="text">Text Response</SelectItem>
                  <SelectItem value="yes_no">Yes/No</SelectItem>
                  <SelectItem value="image">Image</SelectItem>
                  <SelectItem value="table">Table</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {newQuestion.questionType === "image" && (
              <div className="space-y-2">
                <Label htmlFor="image-url">Image URL</Label>
                <Input
                  id="image-url"
                  value={newQuestion.options}
                  onChange={e => setNewQuestion({ ...newQuestion, options: e.target.value })}
                  placeholder="https://example.com/image.jpg"
                  data-testid="input-image-url"
                />
                {newQuestion.options && (
                  <img src={newQuestion.options} alt="Preview" className="mt-2 max-h-40 rounded border object-cover" />
                )}
                <p className="text-xs text-muted-foreground">This image will display inline and does not affect scoring.</p>
              </div>
            )}
            {newQuestion.questionType === "table" && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="table-columns">Column Headers</Label>
                  <Input
                    id="table-columns"
                    value={newQuestion.options}
                    onChange={e => setNewQuestion({ ...newQuestion, options: e.target.value })}
                    placeholder="Column 1, Column 2, Column 3"
                    data-testid="input-table-columns"
                  />
                  <p className="text-xs text-muted-foreground">Comma-separated column headers for the table.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="table-row-headers">Row Headers (optional)</Label>
                  <Input
                    id="table-row-headers"
                    value={tableRowHeaders}
                    onChange={e => setTableRowHeaders(e.target.value)}
                    placeholder="Row 1, Row 2, Row 3"
                    data-testid="input-table-row-headers"
                  />
                  <p className="text-xs text-muted-foreground">Comma-separated row headers. When set, these replace the row count below.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="table-rows">Number of Rows</Label>
                  <Input
                    id="table-rows"
                    type="number"
                    min="1"
                    max="50"
                    value={newQuestion.minRating}
                    onChange={e => setNewQuestion({ ...newQuestion, minRating: parseInt(e.target.value) || 1 })}
                    disabled={tableRowHeaders.trim().length > 0}
                    data-testid="input-table-rows"
                  />
                  <p className="text-xs text-muted-foreground">
                    {tableRowHeaders.trim().length > 0 
                      ? `Row count is determined by row headers (${tableRowHeaders.split(",").filter(r => r.trim()).length} rows).`
                      : "This table will be fillable during assessments and does not affect scoring."}
                  </p>
                </div>
              </>
            )}
            {newQuestion.questionType === "rating" && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="min-score">Minimum Score</Label>
                  <Input
                    id="min-score"
                    type="number"
                    min="0"
                    max="10"
                    value={newQuestion.minRating}
                    onChange={e => setNewQuestion({ ...newQuestion, minRating: parseInt(e.target.value) || 0 })}
                    data-testid="input-min-score"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="max-score">Maximum Score</Label>
                  <Input
                    id="max-score"
                    type="number"
                    min="1"
                    max="10"
                    value={newQuestion.maxRating}
                    onChange={e => setNewQuestion({ ...newQuestion, maxRating: parseInt(e.target.value) || 5 })}
                    data-testid="input-max-score"
                  />
                </div>
              </div>
            )}
            {!["image", "table"].includes(newQuestion.questionType) && (
              <div className="space-y-2">
                <Label htmlFor="question-weight">Weight (%)</Label>
                <p className="text-xs text-muted-foreground">How much this question contributes to the section score</p>
                <Input
                  id="question-weight"
                  type="number"
                  min="0"
                  max="100"
                  value={newQuestion.weight}
                  onChange={e => setNewQuestion({ ...newQuestion, weight: parseInt(e.target.value) || 0 })}
                  data-testid="input-question-weight"
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsQuestionDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveQuestion} data-testid="btn-save-question">
              {editingQuestion ? "Save Changes" : "Add Question"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isFillingDialogOpen} onOpenChange={setIsFillingDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedInstance?.status === "completed" || selectedInstance?.status === "acknowledged" 
                ? "View Assessment" 
                : "Complete Assessment"}
            </DialogTitle>
            <DialogDescription>
              {selectedInstance && (
                <>
                  <span className="font-medium">{getStaffName(selectedInstance.staffMemberId)}</span>
                  {" - "}
                  {getTemplateName(selectedInstance.templateId)}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
            {fillingCategories.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">No sections defined for this template.</p>
            ) : (
              fillingCategories.map(cat => (
                <div key={cat.id} className="space-y-3">
                  <div className="border-b pb-2">
                    <h4 className="font-medium">{cat.name}</h4>
                    {cat.description && <p className="text-sm text-muted-foreground">{cat.description}</p>}
                  </div>
                  <div className="space-y-4 pl-2">
                    {fillingQuestions.filter(q => q.categoryId === cat.id).map(q => (
                      <div key={q.id} className="space-y-2" data-testid={`fill-question-${q.id}`}>
                        {q.questionType === "image" ? (
                          <div className="space-y-1">
                            <Label className="text-sm text-muted-foreground">{q.question}</Label>
                            {q.options && (
                              <img src={q.options} alt={q.question} className="max-h-48 rounded border object-cover" />
                            )}
                          </div>
                        ) : q.questionType === "table" ? (
                          <div className="space-y-2">
                            <Label className="text-sm font-medium">{q.question}</Label>
                            {(() => {
                              const opts = q.options || "";
                              const hasPipe = opts.includes("|");
                              const colPart = hasPipe ? opts.split("|")[0] : opts;
                              const rowPart = hasPipe ? opts.split("|")[1] : "";
                              const columns = colPart.split(",").map(c => c.trim()).filter(Boolean);
                              const rowHeaders = rowPart ? rowPart.split(",").map(r => r.trim()).filter(Boolean) : [];
                              const rowCount = rowHeaders.length > 0 ? rowHeaders.length : (q.minRating || 3);
                              return (
                                <div className="border rounded overflow-x-auto">
                                  <table className="w-full text-sm">
                                    <thead>
                                      <tr className="bg-muted/50">
                                        <th className="p-2 text-left border-b font-medium">{rowHeaders.length > 0 ? "" : "#"}</th>
                                        {columns.map((col, ci) => (
                                          <th key={ci} className="p-2 text-left border-b font-medium">{col}</th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {Array.from({ length: rowCount }, (_, ri) => (
                                        <tr key={ri} className="border-b last:border-0">
                                          <td className="p-2 text-muted-foreground font-medium whitespace-nowrap">
                                            {rowHeaders.length > 0 ? rowHeaders[ri] : ri + 1}
                                          </td>
                                          {columns.map((_, ci) => (
                                            <td key={ci} className="p-1">
                                              <Input
                                                className="h-8 text-sm"
                                                value={String((assessmentResponses[`${q.id}_r${ri}_c${ci}`]) || "")}
                                                onChange={e => setAssessmentResponses(prev => ({ ...prev, [`${q.id}_r${ri}_c${ci}`]: e.target.value }))}
                                                disabled={selectedInstance?.status === "completed" || selectedInstance?.status === "acknowledged"}
                                                data-testid={`input-table-${q.id}-r${ri}-c${ci}`}
                                              />
                                            </td>
                                          ))}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              );
                            })()}
                          </div>
                        ) : (
                          <>
                            <Label className="text-sm">{q.question}</Label>
                            {q.questionType === "rating" ? (
                              <div className="flex items-center gap-2">
                                <Input
                                  type="number"
                                  min={q.minRating}
                                  max={q.maxRating}
                                  value={assessmentResponses[q.id] || ""}
                                  onChange={e => setAssessmentResponses(prev => ({ ...prev, [q.id]: parseInt(e.target.value) || 0 }))}
                                  className="w-20"
                                  disabled={selectedInstance?.status === "completed" || selectedInstance?.status === "acknowledged"}
                                  data-testid={`input-score-${q.id}`}
                                />
                                <span className="text-sm text-muted-foreground">
                                  (Score: {q.minRating} - {q.maxRating})
                                </span>
                              </div>
                            ) : q.questionType === "yes_no" ? (
                              <Select
                                value={String(assessmentResponses[q.id] || "")}
                                onValueChange={value => setAssessmentResponses(prev => ({ ...prev, [q.id]: value }))}
                                disabled={selectedInstance?.status === "completed" || selectedInstance?.status === "acknowledged"}
                              >
                                <SelectTrigger className="w-32">
                                  <SelectValue placeholder="Select..." />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="yes">Yes</SelectItem>
                                  <SelectItem value="no">No</SelectItem>
                                </SelectContent>
                              </Select>
                            ) : (
                              <Textarea
                                value={String(assessmentResponses[q.id] || "")}
                                onChange={e => setAssessmentResponses(prev => ({ ...prev, [q.id]: e.target.value }))}
                                placeholder="Enter response..."
                                disabled={selectedInstance?.status === "completed" || selectedInstance?.status === "acknowledged"}
                              />
                            )}
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
            <div className="space-y-2 pt-4 border-t">
              <Label>Notes</Label>
              <Textarea
                value={assessmentNotes}
                onChange={e => setAssessmentNotes(e.target.value)}
                placeholder="Add any additional notes or feedback..."
                disabled={selectedInstance?.status === "completed" || selectedInstance?.status === "acknowledged"}
                data-testid="input-assessment-notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsFillingDialogOpen(false)}>
              {selectedInstance?.status === "completed" || selectedInstance?.status === "acknowledged" ? "Close" : "Cancel"}
            </Button>
            {selectedInstance?.status !== "completed" && selectedInstance?.status !== "acknowledged" && (
              <Button 
                onClick={handleCompleteAssessment} 
                disabled={completeAssessmentMutation.isPending || saveResponsesMutation.isPending}
                data-testid="btn-complete-assessment"
              >
                {completeAssessmentMutation.isPending ? "Saving..." : "Complete Assessment"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
