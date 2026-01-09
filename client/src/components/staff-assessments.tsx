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
  const [newCategory, setNewCategory] = useState({ name: "", description: "" });
  const [newQuestion, setNewQuestion] = useState({ question: "", categoryId: "", questionType: "rating" });
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");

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
    mutationFn: async (data: { name: string; description: string }) => {
      if (!selectedTemplate) return;
      const res = await apiRequest("POST", `/api/assessment-templates/${selectedTemplate.id}/categories`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-templates", selectedTemplate?.id, "categories"] });
      setNewCategory({ name: "", description: "" });
      toast({ title: "Category Added" });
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
    mutationFn: async (data: { question: string; categoryId: string; questionType: string }) => {
      const res = await apiRequest("POST", `/api/assessment-categories/${data.categoryId}/questions`, {
        question: data.question,
        questionType: data.questionType,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessment-templates", selectedTemplate?.id, "questions"] });
      setNewQuestion({ question: "", categoryId: "", questionType: "rating" });
      toast({ title: "Question Added" });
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

  const handleAddCategory = () => {
    if (!newCategory.name) return;
    createCategoryMutation.mutate(newCategory);
  };

  const handleAddQuestion = () => {
    if (!newQuestion.question || !newQuestion.categoryId) return;
    createQuestionMutation.mutate(newQuestion);
  };

  const handleStartAssessment = () => {
    if (!selectedStaffId || !selectedTemplateId) {
      toast({ title: "Error", description: "Please select both staff member and template", variant: "destructive" });
      return;
    }
    createInstanceMutation.mutate({ templateId: selectedTemplateId, staffMemberId: selectedStaffId });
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
                    <div key={instance.id} className="flex items-center justify-between border rounded-lg p-3" data-testid={`assessment-${instance.id}`}>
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
                        <Button variant="ghost" size="sm" data-testid={`btn-view-${instance.id}`}>
                          <ChevronRight className="h-4 w-4" />
                        </Button>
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
                      <h4 className="font-medium mb-2">Categories</h4>
                      <div className="space-y-2 mb-3">
                        {categories.map(cat => (
                          <div key={cat.id} className="flex items-center justify-between p-2 border rounded">
                            <span>{cat.name}</span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteCategoryMutation.mutate(cat.id)}
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <Input
                          placeholder="Category name"
                          value={newCategory.name}
                          onChange={e => setNewCategory({ ...newCategory, name: e.target.value })}
                          className="flex-1"
                          data-testid="input-category-name"
                        />
                        <Button size="sm" onClick={handleAddCategory} data-testid="btn-add-category">
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <Separator />

                    <div>
                      <h4 className="font-medium mb-2">Questions</h4>
                      <div className="space-y-2 mb-3 max-h-40 overflow-y-auto">
                        {questions.map(q => (
                          <div key={q.id} className="flex items-center justify-between p-2 border rounded text-sm">
                            <div className="flex-1">
                              <p>{q.question}</p>
                              <p className="text-xs text-muted-foreground">{q.questionType} • {categories.find(c => c.id === q.categoryId)?.name || "Unknown"}</p>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteQuestionMutation.mutate(q.id)}
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </div>
                        ))}
                      </div>
                      {categories.length > 0 && (
                        <div className="space-y-2">
                          <Input
                            placeholder="Question text"
                            value={newQuestion.question}
                            onChange={e => setNewQuestion({ ...newQuestion, question: e.target.value })}
                            data-testid="input-question-text"
                          />
                          <div className="flex gap-2">
                            <Select
                              value={newQuestion.categoryId}
                              onValueChange={value => setNewQuestion({ ...newQuestion, categoryId: value })}
                            >
                              <SelectTrigger className="flex-1" data-testid="select-question-category">
                                <SelectValue placeholder="Category" />
                              </SelectTrigger>
                              <SelectContent>
                                {categories.map(cat => (
                                  <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Select
                              value={newQuestion.questionType}
                              onValueChange={value => setNewQuestion({ ...newQuestion, questionType: value })}
                            >
                              <SelectTrigger className="w-32" data-testid="select-question-type">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="rating">Rating</SelectItem>
                                <SelectItem value="text">Text</SelectItem>
                                <SelectItem value="yes_no">Yes/No</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button size="sm" onClick={handleAddQuestion} data-testid="btn-add-question">
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
