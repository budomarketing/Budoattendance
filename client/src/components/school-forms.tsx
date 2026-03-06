import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Plus,
  FileText,
  Pencil,
  Trash2,
  Send,
  Eye,
  ArrowUp,
  ArrowDown,
  GripVertical,
  CheckCircle2,
  Clock,
  Archive,
  ChevronLeft,
  Loader2,
  ClipboardList,
  X
} from "lucide-react";

interface SchoolForm {
  id: string;
  title: string;
  description: string | null;
  status: string;
  assignTo: string;
  createdAt: string;
  updatedAt: string;
  submissionCount?: number;
  fieldCount?: number;
}

interface FormField {
  id: string;
  formId: string;
  label: string;
  fieldType: string;
  options: string | null;
  required: number;
  sortOrder: number;
}

interface FormSubmission {
  id: string;
  formId: string;
  submittedByName: string;
  submittedByUserId: string;
  answersJson: string;
  status: string;
  submittedAt: string;
  reviewedAt: string | null;
}

const FIELD_TYPES = [
  { value: "text", label: "Short Text" },
  { value: "textarea", label: "Long Text" },
  { value: "number", label: "Number" },
  { value: "select", label: "Dropdown" },
  { value: "radio", label: "Multiple Choice" },
  { value: "checkbox", label: "Checkbox" },
  { value: "date", label: "Date" },
];

const STATUS_BADGES: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "Draft", variant: "secondary" },
  active: { label: "Active", variant: "default" },
  archived: { label: "Archived", variant: "outline" },
};

export function SchoolForms() {
  const [view, setView] = useState<"list" | "builder" | "submissions">("list");
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState<string | null>(null);
  const [viewingSubmission, setViewingSubmission] = useState<FormSubmission | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: forms = [], isLoading } = useQuery<SchoolForm[]>({
    queryKey: ["/api/school-forms"],
  });

  if (view === "builder" && selectedFormId) {
    return <FormBuilder formId={selectedFormId} onBack={() => { setView("list"); setSelectedFormId(null); }} />;
  }

  if (view === "submissions" && selectedFormId) {
    return <FormSubmissions formId={selectedFormId} onBack={() => { setView("list"); setSelectedFormId(null); }} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold" data-testid="text-forms-title">School Forms</h3>
          <p className="text-sm text-muted-foreground">Build custom forms and send them to your instructors</p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)} data-testid="button-create-form">
          <Plus className="h-4 w-4 mr-2" />
          Create Form
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : forms.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <ClipboardList className="h-12 w-12 text-muted-foreground mb-4" />
            <h4 className="text-lg font-medium mb-2">No forms yet</h4>
            <p className="text-sm text-muted-foreground mb-4">Create your first form — risk assessments, feedback forms, incident reports, and more.</p>
            <Button onClick={() => setShowCreateDialog(true)} data-testid="button-create-form-empty">
              <Plus className="h-4 w-4 mr-2" />
              Create Form
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {forms.map((form) => (
            <Card key={form.id} className="relative" data-testid={`card-form-${form.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-base truncate">{form.title}</CardTitle>
                    {form.description && (
                      <CardDescription className="mt-1 line-clamp-2">{form.description}</CardDescription>
                    )}
                  </div>
                  <Badge variant={STATUS_BADGES[form.status]?.variant || "secondary"} data-testid={`badge-form-status-${form.id}`}>
                    {STATUS_BADGES[form.status]?.label || form.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
                  <span>{form.fieldCount || 0} fields</span>
                  <span>{form.submissionCount || 0} submissions</span>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => { setSelectedFormId(form.id); setView("builder"); }}
                    data-testid={`button-edit-form-${form.id}`}
                  >
                    <Pencil className="h-3.5 w-3.5 mr-1" />
                    Edit
                  </Button>
                  {(form.submissionCount || 0) > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => { setSelectedFormId(form.id); setView("submissions"); }}
                      data-testid={`button-view-submissions-${form.id}`}
                    >
                      <Eye className="h-3.5 w-3.5 mr-1" />
                      Responses
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowDeleteDialog(form.id)}
                    className="text-destructive hover:text-destructive ml-auto"
                    data-testid={`button-delete-form-${form.id}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <CreateFormDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onCreated={(id) => { setSelectedFormId(id); setView("builder"); }}
      />

      <DeleteFormDialog
        formId={showDeleteDialog}
        onOpenChange={() => setShowDeleteDialog(null)}
      />
    </div>
  );
}

function CreateFormDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (open: boolean) => void; onCreated: (id: string) => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/school-forms", { title, description: description || null });
      return res.json();
    },
    onSuccess: (form: SchoolForm) => {
      queryClient.invalidateQueries({ queryKey: ["/api/school-forms"] });
      toast({ title: "Form created", description: "Now add fields to your form." });
      setTitle("");
      setDescription("");
      onOpenChange(false);
      onCreated(form.id);
    },
    onError: () => toast({ title: "Error", description: "Failed to create form.", variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create New Form</DialogTitle>
          <DialogDescription>Give your form a name and optional description.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Form Title</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Risk Assessment, Incident Report"
              data-testid="input-form-title"
            />
          </div>
          <div>
            <Label>Description (optional)</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of what this form is for"
              rows={3}
              data-testid="input-form-description"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => createMutation.mutate()} disabled={!title.trim() || createMutation.isPending} data-testid="button-confirm-create-form">
            {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Create Form
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteFormDialog({ formId, onOpenChange }: { formId: string | null; onOpenChange: () => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/school-forms/${formId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/school-forms"] });
      toast({ title: "Form deleted" });
      onOpenChange();
    },
    onError: () => toast({ title: "Error", description: "Failed to delete form.", variant: "destructive" }),
  });

  return (
    <Dialog open={!!formId} onOpenChange={() => onOpenChange()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete Form</DialogTitle>
          <DialogDescription>This will permanently delete this form and all its submissions. This cannot be undone.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onOpenChange}>Cancel</Button>
          <Button variant="destructive" onClick={() => deleteMutation.mutate()} disabled={deleteMutation.isPending} data-testid="button-confirm-delete-form">
            {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FormBuilder({ formId, onBack }: { formId: string; onBack: () => void }) {
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [showAddField, setShowAddField] = useState(false);
  const [editTitle, setEditTitle] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: form, isLoading } = useQuery<SchoolForm & { fields: FormField[] }>({
    queryKey: [`/api/school-forms/${formId}`],
  });

  const updateFormMutation = useMutation({
    mutationFn: async (data: Partial<SchoolForm>) => {
      const res = await apiRequest("PATCH", `/api/school-forms/${formId}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/school-forms/${formId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/school-forms"] });
    },
    onError: () => toast({ title: "Error", description: "Failed to update form.", variant: "destructive" }),
  });

  const addFieldMutation = useMutation({
    mutationFn: async (data: { label: string; fieldType: string; options?: string; required: number }) => {
      const sortOrder = (form?.fields?.length || 0);
      const res = await apiRequest("POST", `/api/school-forms/${formId}/fields`, { ...data, sortOrder });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/school-forms/${formId}`] });
      setShowAddField(false);
      toast({ title: "Field added" });
    },
    onError: () => toast({ title: "Error", description: "Failed to add field.", variant: "destructive" }),
  });

  const updateFieldMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<FormField> }) => {
      const res = await apiRequest("PATCH", `/api/school-forms/${formId}/fields/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/school-forms/${formId}`] });
      setEditingFieldId(null);
    },
    onError: () => toast({ title: "Error", description: "Failed to update field.", variant: "destructive" }),
  });

  const deleteFieldMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/school-forms/${formId}/fields/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/school-forms/${formId}`] });
      toast({ title: "Field removed" });
    },
  });

  const moveField = async (fieldId: string, direction: "up" | "down") => {
    if (!form?.fields) return;
    const idx = form.fields.findIndex(f => f.id === fieldId);
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= form.fields.length) return;
    await apiRequest("PATCH", `/api/school-forms/${formId}/fields/${fieldId}`, { sortOrder: form.fields[swapIdx].sortOrder });
    await apiRequest("PATCH", `/api/school-forms/${formId}/fields/${form.fields[swapIdx].id}`, { sortOrder: form.fields[idx].sortOrder });
    queryClient.invalidateQueries({ queryKey: [`/api/school-forms/${formId}`] });
  };

  const handleActivate = () => {
    if (!form?.fields?.length) {
      toast({ title: "Add fields first", description: "Your form needs at least one field before it can be sent.", variant: "destructive" });
      return;
    }
    updateFormMutation.mutate({ status: "active" });
    toast({ title: "Form activated", description: "Instructors can now see and fill out this form." });
  };

  if (isLoading || !form) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack} data-testid="button-back-to-forms">
          <ChevronLeft className="h-4 w-4 mr-1" />
          Back
        </Button>
        <div className="flex-1">
          {editTitle ? (
            <EditableTitle
              title={form.title}
              description={form.description || ""}
              onSave={(title, description) => {
                updateFormMutation.mutate({ title, description: description || null });
                setEditTitle(false);
              }}
              onCancel={() => setEditTitle(false)}
            />
          ) : (
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => setEditTitle(true)}>
              <h3 className="text-lg font-semibold" data-testid="text-form-title">{form.title}</h3>
              <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
          )}
          {!editTitle && form.description && (
            <p className="text-sm text-muted-foreground">{form.description}</p>
          )}
        </div>
        <Badge variant={STATUS_BADGES[form.status]?.variant || "secondary"}>
          {STATUS_BADGES[form.status]?.label || form.status}
        </Badge>
      </div>

      <div className="flex items-center gap-2">
        {form.status === "draft" && (
          <Button onClick={handleActivate} className="bg-green-600 hover:bg-green-700" data-testid="button-send-to-instructors">
            <Send className="h-4 w-4 mr-2" />
            Send to Instructors
          </Button>
        )}
        {form.status === "active" && (
          <Button variant="outline" onClick={() => updateFormMutation.mutate({ status: "draft" })} data-testid="button-deactivate-form">
            <Clock className="h-4 w-4 mr-2" />
            Pause (Set to Draft)
          </Button>
        )}
        {form.status !== "archived" && (
          <Button variant="ghost" onClick={() => updateFormMutation.mutate({ status: "archived" })} data-testid="button-archive-form">
            <Archive className="h-4 w-4 mr-2" />
            Archive
          </Button>
        )}
        {form.status === "archived" && (
          <Button variant="outline" onClick={() => updateFormMutation.mutate({ status: "draft" })} data-testid="button-unarchive-form">
            Restore to Draft
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Form Fields</CardTitle>
            <Button size="sm" onClick={() => setShowAddField(true)} data-testid="button-add-field">
              <Plus className="h-4 w-4 mr-1" />
              Add Field
            </Button>
          </div>
          <CardDescription>Define the questions and fields for your form</CardDescription>
        </CardHeader>
        <CardContent>
          {(!form.fields || form.fields.length === 0) ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No fields yet. Add your first field to get started.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {form.fields.map((field, idx) => (
                <div
                  key={field.id}
                  className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                  data-testid={`field-row-${field.id}`}
                >
                  <GripVertical className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    {editingFieldId === field.id ? (
                      <FieldEditor
                        field={field}
                        onSave={(data) => updateFieldMutation.mutate({ id: field.id, data })}
                        onCancel={() => setEditingFieldId(null)}
                      />
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="font-medium truncate">{field.label}</span>
                        {field.required === 1 && <span className="text-destructive text-xs">*</span>}
                        <Badge variant="outline" className="text-xs ml-1">
                          {FIELD_TYPES.find(t => t.value === field.fieldType)?.label || field.fieldType}
                        </Badge>
                        {field.options && (
                          <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                            ({field.options})
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {editingFieldId !== field.id && (
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => moveField(field.id, "up")} disabled={idx === 0}>
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => moveField(field.id, "down")} disabled={idx === form.fields.length - 1}>
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingFieldId(field.id)} data-testid={`button-edit-field-${field.id}`}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => deleteFieldMutation.mutate(field.id)}
                        data-testid={`button-delete-field-${field.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <AddFieldDialog
        open={showAddField}
        onOpenChange={setShowAddField}
        onAdd={(data) => addFieldMutation.mutate(data)}
        isPending={addFieldMutation.isPending}
      />
    </div>
  );
}

function EditableTitle({ title, description, onSave, onCancel }: { title: string; description: string; onSave: (t: string, d: string) => void; onCancel: () => void }) {
  const [t, setT] = useState(title);
  const [d, setD] = useState(description);
  return (
    <div className="space-y-2">
      <Input value={t} onChange={(e) => setT(e.target.value)} className="font-semibold" data-testid="input-edit-form-title" />
      <Input value={d} onChange={(e) => setD(e.target.value)} placeholder="Description (optional)" className="text-sm" data-testid="input-edit-form-description" />
      <div className="flex gap-2">
        <Button size="sm" onClick={() => onSave(t, d)} disabled={!t.trim()} data-testid="button-save-form-title">Save</Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

function AddFieldDialog({ open, onOpenChange, onAdd, isPending }: { open: boolean; onOpenChange: (o: boolean) => void; onAdd: (d: { label: string; fieldType: string; options?: string; required: number }) => void; isPending: boolean }) {
  const [label, setLabel] = useState("");
  const [fieldType, setFieldType] = useState("text");
  const [options, setOptions] = useState("");
  const [required, setRequired] = useState(false);

  const needsOptions = fieldType === "select" || fieldType === "radio";

  const handleSubmit = () => {
    onAdd({ label, fieldType, options: needsOptions ? options : undefined, required: required ? 1 : 0 });
    setLabel("");
    setFieldType("text");
    setOptions("");
    setRequired(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Field</DialogTitle>
          <DialogDescription>Add a new question or field to your form.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Label / Question</Label>
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. What hazards were identified?" data-testid="input-field-label" />
          </div>
          <div>
            <Label>Field Type</Label>
            <Select value={fieldType} onValueChange={setFieldType}>
              <SelectTrigger data-testid="select-field-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FIELD_TYPES.map(t => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {needsOptions && (
            <div>
              <Label>Options (comma-separated)</Label>
              <Input
                value={options}
                onChange={(e) => setOptions(e.target.value)}
                placeholder="e.g. Low, Medium, High"
                data-testid="input-field-options"
              />
              <p className="text-xs text-muted-foreground mt-1">Enter each option separated by a comma</p>
            </div>
          )}
          <div className="flex items-center gap-2">
            <Switch checked={required} onCheckedChange={setRequired} data-testid="switch-field-required" />
            <Label>Required field</Label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={!label.trim() || (needsOptions && !options.trim()) || isPending} data-testid="button-confirm-add-field">
            {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Add Field
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FieldEditor({ field, onSave, onCancel }: { field: FormField; onSave: (data: Partial<FormField>) => void; onCancel: () => void }) {
  const [label, setLabel] = useState(field.label);
  const [fieldType, setFieldType] = useState(field.fieldType);
  const [options, setOptions] = useState(field.options || "");
  const [required, setRequired] = useState(field.required === 1);

  const needsOptions = fieldType === "select" || fieldType === "radio";

  return (
    <div className="space-y-3 py-1">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="text-xs">Label</Label>
          <Input value={label} onChange={(e) => setLabel(e.target.value)} className="h-8 text-sm" data-testid="input-edit-field-label" />
        </div>
        <div>
          <Label className="text-xs">Type</Label>
          <Select value={fieldType} onValueChange={setFieldType}>
            <SelectTrigger className="h-8 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FIELD_TYPES.map(t => (
                <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {needsOptions && (
        <div>
          <Label className="text-xs">Options (comma-separated)</Label>
          <Input value={options} onChange={(e) => setOptions(e.target.value)} className="h-8 text-sm" />
        </div>
      )}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Switch checked={required} onCheckedChange={setRequired} />
          <span className="text-xs">Required</span>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
          <Button
            size="sm"
            onClick={() => onSave({ label, fieldType, options: needsOptions ? options : null, required: required ? 1 : 0 })}
            disabled={!label.trim()}
            data-testid="button-save-field-edit"
          >
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}

function FormSubmissions({ formId, onBack }: { formId: string; onBack: () => void }) {
  const [viewingSubmission, setViewingSubmission] = useState<FormSubmission | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: form } = useQuery<SchoolForm & { fields: FormField[] }>({
    queryKey: [`/api/school-forms/${formId}`],
  });

  const { data: submissions = [], isLoading } = useQuery<FormSubmission[]>({
    queryKey: [`/api/school-forms/${formId}/submissions`],
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await apiRequest("PATCH", `/api/school-forms/submissions/${id}/status`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/school-forms/${formId}/submissions`] });
      toast({ title: "Status updated" });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack} data-testid="button-back-from-submissions">
          <ChevronLeft className="h-4 w-4 mr-1" />
          Back
        </Button>
        <div>
          <h3 className="text-lg font-semibold">{form?.title || "Form"} — Submissions</h3>
          <p className="text-sm text-muted-foreground">{submissions.length} response{submissions.length !== 1 ? "s" : ""}</p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : submissions.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No submissions yet. Instructors will see this form in their portal once it is active.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {submissions.map((sub) => (
            <Card key={sub.id} className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => setViewingSubmission(sub)} data-testid={`card-submission-${sub.id}`}>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="font-medium">{sub.submittedByName}</p>
                  <p className="text-sm text-muted-foreground">
                    {sub.submittedAt ? new Date(sub.submittedAt).toLocaleString("en-GB") : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {sub.status === "pending" ? (
                    <Badge variant="secondary">
                      <Clock className="h-3 w-3 mr-1" />
                      Pending Review
                    </Badge>
                  ) : (
                    <Badge variant="default" className="bg-green-600">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Reviewed
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!viewingSubmission} onOpenChange={() => setViewingSubmission(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Submission from {viewingSubmission?.submittedByName}</DialogTitle>
            <DialogDescription>
              Submitted {viewingSubmission?.submittedAt ? new Date(viewingSubmission.submittedAt).toLocaleString("en-GB") : ""}
            </DialogDescription>
          </DialogHeader>
          {viewingSubmission && (
            <SubmissionDetail
              submission={viewingSubmission}
              fields={form?.fields || []}
              onMarkReviewed={() => {
                updateStatusMutation.mutate({ id: viewingSubmission.id, status: "reviewed" });
                setViewingSubmission({ ...viewingSubmission, status: "reviewed" });
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SubmissionDetail({ submission, fields, onMarkReviewed }: { submission: FormSubmission; fields: FormField[]; onMarkReviewed: () => void }) {
  let answers: Record<string, any> = {};
  try {
    answers = JSON.parse(submission.answersJson);
  } catch {}

  return (
    <div className="space-y-4">
      {fields.map((field) => {
        const value = answers[field.id];
        return (
          <div key={field.id} className="space-y-1">
            <Label className="text-sm font-medium">{field.label}</Label>
            <div className="p-2 rounded bg-muted text-sm" data-testid={`text-answer-${field.id}`}>
              {field.fieldType === "checkbox"
                ? (value ? "Yes" : "No")
                : (value !== undefined && value !== null && value !== '' ? String(value) : <span className="text-muted-foreground italic">No answer</span>)
              }
            </div>
          </div>
        );
      })}
      {submission.status === "pending" && (
        <Button onClick={onMarkReviewed} className="w-full" data-testid="button-mark-reviewed">
          <CheckCircle2 className="h-4 w-4 mr-2" />
          Mark as Reviewed
        </Button>
      )}
      {submission.status === "reviewed" && (
        <div className="text-center text-sm text-green-600 font-medium flex items-center justify-center gap-1">
          <CheckCircle2 className="h-4 w-4" />
          Reviewed {submission.reviewedAt ? `on ${new Date(submission.reviewedAt).toLocaleString("en-GB")}` : ""}
        </div>
      )}
    </div>
  );
}
