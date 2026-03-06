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
import { Separator } from "@/components/ui/separator";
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
  X,
  LayoutList,
  Image as ImageIcon,
  Type,
  Hash,
  List,
  CircleDot,
  Square,
  CalendarDays,
  AlignLeft,
  SeparatorHorizontal,
  Table2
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
  imageUrl: string | null;
  description: string | null;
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
  { value: "section", label: "Section Header", icon: LayoutList, category: "layout" },
  { value: "image", label: "Image", icon: ImageIcon, category: "layout" },
  { value: "text", label: "Short Text", icon: Type, category: "input" },
  { value: "textarea", label: "Long Text", icon: AlignLeft, category: "input" },
  { value: "number", label: "Number", icon: Hash, category: "input" },
  { value: "select", label: "Dropdown", icon: List, category: "input" },
  { value: "radio", label: "Multiple Choice", icon: CircleDot, category: "input" },
  { value: "checkbox", label: "Checkbox", icon: Square, category: "input" },
  { value: "date", label: "Date", icon: CalendarDays, category: "input" },
  { value: "table", label: "Table", icon: Table2, category: "input" },
];

function parseTableOptions(options: string | null): { columns: string[]; rowHeaders: string[] } {
  if (!options) return { columns: [], rowHeaders: [] };
  const parts = options.split('|');
  const columns = parts[0].split(',').map(o => o.trim()).filter(Boolean);
  const rowHeaders = parts[1] ? parts[1].split(',').map(o => o.trim()).filter(Boolean) : [];
  return { columns, rowHeaders };
}

const STATUS_BADGES: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "Draft", variant: "secondary" },
  active: { label: "Active", variant: "default" },
  archived: { label: "Archived", variant: "outline" },
};

function isInputField(fieldType: string) {
  return !['section', 'image'].includes(fieldType);
}

export function SchoolForms() {
  const [view, setView] = useState<"list" | "builder" | "submissions">("list");
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState<string | null>(null);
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
      toast({ title: "Form created", description: "Now add sections and fields to your form." });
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
  const [showAddElement, setShowAddElement] = useState(false);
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
    mutationFn: async (data: { label: string; fieldType: string; options?: string; required: number; imageUrl?: string; description?: string }) => {
      const sortOrder = (form?.fields?.length || 0);
      const res = await apiRequest("POST", `/api/school-forms/${formId}/fields`, { ...data, sortOrder });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/school-forms/${formId}`] });
      setShowAddElement(false);
      toast({ title: "Element added" });
    },
    onError: () => toast({ title: "Error", description: "Failed to add element.", variant: "destructive" }),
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
    onError: () => toast({ title: "Error", description: "Failed to update element.", variant: "destructive" }),
  });

  const deleteFieldMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/school-forms/${formId}/fields/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/school-forms/${formId}`] });
      toast({ title: "Element removed" });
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

  const inputFieldCount = form.fields?.filter(f => isInputField(f.fieldType)).length || 0;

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
            <div>
              <CardTitle className="text-base">Form Elements</CardTitle>
              <CardDescription>Add sections, images, and input fields to build your form</CardDescription>
            </div>
            <Button size="sm" onClick={() => setShowAddElement(true)} data-testid="button-add-field">
              <Plus className="h-4 w-4 mr-1" />
              Add Element
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {(!form.fields || form.fields.length === 0) ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="mb-1">No elements yet.</p>
              <p className="text-xs">Add sections to organise your form, images for context, and input fields for questions.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {form.fields.map((field, idx) => (
                <BuilderRow
                  key={field.id}
                  field={field}
                  index={idx}
                  total={form.fields.length}
                  isEditing={editingFieldId === field.id}
                  onEdit={() => setEditingFieldId(field.id)}
                  onCancelEdit={() => setEditingFieldId(null)}
                  onSave={(data) => updateFieldMutation.mutate({ id: field.id, data })}
                  onDelete={() => deleteFieldMutation.mutate(field.id)}
                  onMove={(dir) => moveField(field.id, dir)}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {form.fields && form.fields.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Form Preview</CardTitle>
            <CardDescription>How your form will appear to instructors</CardDescription>
          </CardHeader>
          <CardContent>
            <FormPreview fields={form.fields} />
          </CardContent>
        </Card>
      )}

      <AddElementDialog
        open={showAddElement}
        onOpenChange={setShowAddElement}
        onAdd={(data) => addFieldMutation.mutate(data)}
        isPending={addFieldMutation.isPending}
      />
    </div>
  );
}

function BuilderRow({ field, index, total, isEditing, onEdit, onCancelEdit, onSave, onDelete, onMove }: {
  field: FormField; index: number; total: number; isEditing: boolean;
  onEdit: () => void; onCancelEdit: () => void;
  onSave: (data: Partial<FormField>) => void; onDelete: () => void;
  onMove: (dir: "up" | "down") => void;
}) {
  const typeInfo = FIELD_TYPES.find(t => t.value === field.fieldType);
  const Icon = typeInfo?.icon || Type;
  const isLayout = field.fieldType === 'section' || field.fieldType === 'image';
  const isTable = field.fieldType === 'table';

  const rowClass = field.fieldType === 'section'
    ? "flex items-center gap-3 p-3 rounded-lg border-2 border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-800"
    : field.fieldType === 'image'
    ? "flex items-center gap-3 p-3 rounded-lg border-2 border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-800"
    : field.fieldType === 'table'
    ? "flex items-center gap-3 p-3 rounded-lg border-2 border-green-200 bg-green-50/50 dark:bg-green-950/20 dark:border-green-800"
    : "flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors";

  return (
    <div className={rowClass} data-testid={`field-row-${field.id}`}>
      <GripVertical className="h-4 w-4 text-muted-foreground flex-shrink-0" />
      <div className="flex-1 min-w-0">
        {isEditing ? (
          <FieldEditor field={field} onSave={onSave} onCancel={onCancelEdit} />
        ) : (
          <div className="flex items-center gap-2">
            <Icon className={`h-4 w-4 flex-shrink-0 ${isLayout ? 'text-primary' : 'text-muted-foreground'}`} />
            <span className={`font-medium truncate ${field.fieldType === 'section' ? 'text-blue-700 dark:text-blue-300' : ''}`}>
              {field.label}
            </span>
            {field.required === 1 && isInputField(field.fieldType) && <span className="text-destructive text-xs">*</span>}
            <Badge variant="outline" className="text-xs ml-1 flex-shrink-0">
              {typeInfo?.label || field.fieldType}
            </Badge>
            {field.fieldType === 'image' && field.imageUrl && (
              <span className="text-xs text-muted-foreground truncate max-w-[150px]">(image attached)</span>
            )}
            {field.description && isLayout && (
              <span className="text-xs text-muted-foreground truncate max-w-[200px]">— {field.description}</span>
            )}
            {isTable && field.options && (() => {
              const { columns, rowHeaders } = parseTableOptions(field.options);
              const rowCount = rowHeaders.length > 0 ? rowHeaders.length : parseInt(field.description || "3") || 3;
              return (
                <span className="text-xs text-muted-foreground truncate max-w-[250px]">
                  ({columns.length} cols, {rowCount} rows{rowHeaders.length > 0 ? ", row headers" : ""})
                </span>
              );
            })()}
            {field.options && !isTable && (
              <span className="text-xs text-muted-foreground truncate max-w-[200px]">({field.options})</span>
            )}
          </div>
        )}
      </div>
      {!isEditing && (
        <div className="flex items-center gap-1 flex-shrink-0">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onMove("up")} disabled={index === 0}>
            <ArrowUp className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onMove("down")} disabled={index === total - 1}>
            <ArrowDown className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onEdit} data-testid={`button-edit-field-${field.id}`}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={onDelete} data-testid={`button-delete-field-${field.id}`}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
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

function AddElementDialog({ open, onOpenChange, onAdd, isPending }: {
  open: boolean; onOpenChange: (o: boolean) => void;
  onAdd: (d: { label: string; fieldType: string; options?: string; required: number; imageUrl?: string; description?: string }) => void;
  isPending: boolean;
}) {
  const [label, setLabel] = useState("");
  const [fieldType, setFieldType] = useState("text");
  const [options, setOptions] = useState("");
  const [required, setRequired] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [fieldDesc, setFieldDesc] = useState("");
  const [tableRows, setTableRows] = useState("3");
  const [tableRowHeaders, setTableRowHeaders] = useState("");

  const needsOptions = fieldType === "select" || fieldType === "radio";
  const isImage = fieldType === "image";
  const isSection = fieldType === "section";
  const isTable = fieldType === "table";
  const isLayout = isImage || isSection;

  const handleSubmit = () => {
    let cleanOptions: string | undefined;
    if (needsOptions || isTable) {
      const cols = options.split(',').map(o => o.trim()).filter(Boolean).join(', ');
      if (isTable && tableRowHeaders.trim()) {
        const rows = tableRowHeaders.split(',').map(o => o.trim()).filter(Boolean).join(', ');
        cleanOptions = `${cols}|${rows}`;
      } else {
        cleanOptions = cols;
      }
    }
    const cleanRows = isTable ? String(Math.max(1, Math.min(20, parseInt(tableRows) || 3))) : undefined;
    onAdd({
      label,
      fieldType,
      options: cleanOptions,
      required: (!isLayout && required) ? 1 : 0,
      imageUrl: isImage ? imageUrl : undefined,
      description: isTable ? cleanRows : (fieldDesc || undefined),
    });
    setLabel("");
    setFieldType("text");
    setOptions("");
    setRequired(false);
    setImageUrl("");
    setFieldDesc("");
    setTableRows("3");
    setTableRowHeaders("");
  };

  const canSubmit = label.trim()
    && !(needsOptions && !options.trim())
    && !(isImage && !imageUrl.trim())
    && !(isTable && !options.trim());

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Element</DialogTitle>
          <DialogDescription>Add a section, image, or input field to your form.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label className="text-sm font-medium mb-2 block">Element Type</Label>
            <div className="grid grid-cols-3 gap-2">
              {FIELD_TYPES.map(t => {
                const Icon = t.icon;
                const isActive = fieldType === t.value;
                return (
                  <button
                    key={t.value}
                    onClick={() => setFieldType(t.value)}
                    className={`flex flex-col items-center gap-1 p-2.5 rounded-lg border text-xs transition-colors
                      ${isActive
                        ? t.category === 'layout'
                          ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                          : 'border-primary bg-primary/5 text-primary'
                        : 'border-border hover:bg-accent/50'
                      }`}
                    data-testid={`button-type-${t.value}`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="font-medium">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Separator />

          <div>
            <Label>{isSection ? "Section Title" : isImage ? "Image Caption" : isTable ? "Table Title" : "Label / Question"}</Label>
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={isSection ? "e.g. Hazard Identification" : isImage ? "e.g. Reference diagram" : isTable ? "e.g. Risk Assessment Table" : "e.g. What hazards were identified?"}
              data-testid="input-field-label"
            />
          </div>

          {(isSection || isImage) && (
            <div>
              <Label>Description (optional)</Label>
              <Input
                value={fieldDesc}
                onChange={(e) => setFieldDesc(e.target.value)}
                placeholder={isSection ? "Brief description for this section" : "Alt text or description for this image"}
                data-testid="input-field-description"
              />
            </div>
          )}

          {isImage && (
            <div>
              <Label>Image URL</Label>
              <Input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://example.com/image.jpg"
                data-testid="input-field-image-url"
              />
              <p className="text-xs text-muted-foreground mt-1">Paste the URL of an image to embed in your form</p>
              {imageUrl && (
                <div className="mt-2 rounded border overflow-hidden max-h-32">
                  <img src={imageUrl} alt="Preview" className="w-full h-auto object-contain max-h-32" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                </div>
              )}
            </div>
          )}

          {isTable && (
            <>
              <div>
                <Label>Column Headers (comma-separated)</Label>
                <Input
                  value={options}
                  onChange={(e) => setOptions(e.target.value)}
                  placeholder="e.g. Hazard, Who Might Be Harmed, Risk Level, Control Measures, Further Action, Responsible Person, Review Date"
                  data-testid="input-table-columns"
                />
                <p className="text-xs text-muted-foreground mt-1">Enter each column header separated by a comma</p>
              </div>
              <div>
                <Label>Row Headers (optional, comma-separated)</Label>
                <Input
                  value={tableRowHeaders}
                  onChange={(e) => setTableRowHeaders(e.target.value)}
                  placeholder="e.g. Slips and Trips, Fire, Equipment, Manual Handling"
                  data-testid="input-table-row-headers"
                />
                <p className="text-xs text-muted-foreground mt-1">Optional labels for each row. If provided, these replace the row count below.</p>
              </div>
              <div>
                <Label>Number of Rows {tableRowHeaders.trim() ? "(ignored — using row headers)" : ""}</Label>
                <Input
                  type="number"
                  min="1"
                  max="20"
                  value={tableRows}
                  onChange={(e) => setTableRows(e.target.value)}
                  className="w-24"
                  disabled={!!tableRowHeaders.trim()}
                  data-testid="input-table-rows"
                />
                <p className="text-xs text-muted-foreground mt-1">Instructors can fill in each row (1–20 rows)</p>
              </div>
            </>
          )}

          {needsOptions && !isTable && (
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

          {!isLayout && (
            <div className="flex items-center gap-2">
              <Switch checked={required} onCheckedChange={setRequired} data-testid="switch-field-required" />
              <Label>Required field</Label>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={!canSubmit || isPending} data-testid="button-confirm-add-field">
            {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Add {isLayout ? (isSection ? "Section" : "Image") : isTable ? "Table" : "Field"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FieldEditor({ field, onSave, onCancel }: { field: FormField; onSave: (data: Partial<FormField>) => void; onCancel: () => void }) {
  const parsedTable = field.fieldType === "table" ? parseTableOptions(field.options) : { columns: [], rowHeaders: [] };
  const [label, setLabel] = useState(field.label);
  const [fieldType, setFieldType] = useState(field.fieldType);
  const [options, setOptions] = useState(field.fieldType === "table" ? parsedTable.columns.join(', ') : (field.options || ""));
  const [required, setRequired] = useState(field.required === 1);
  const [imageUrl, setImageUrl] = useState(field.imageUrl || "");
  const [fieldDesc, setFieldDesc] = useState(field.description || "");
  const [tableRows, setTableRows] = useState(field.fieldType === "table" ? (field.description || "3") : "3");
  const [tableRowHeaders, setTableRowHeaders] = useState(parsedTable.rowHeaders.join(', '));

  const needsOptions = fieldType === "select" || fieldType === "radio";
  const isImage = fieldType === "image";
  const isSection = fieldType === "section";
  const isTable = fieldType === "table";
  const isLayout = isImage || isSection;

  return (
    <div className="space-y-3 py-1">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="text-xs">{isSection ? "Section Title" : isImage ? "Caption" : isTable ? "Table Title" : "Label"}</Label>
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
      {(isSection || isImage) && (
        <div>
          <Label className="text-xs">Description</Label>
          <Input value={fieldDesc} onChange={(e) => setFieldDesc(e.target.value)} className="h-8 text-sm" placeholder="Optional description" />
        </div>
      )}
      {isImage && (
        <div>
          <Label className="text-xs">Image URL</Label>
          <Input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className="h-8 text-sm" placeholder="https://..." />
        </div>
      )}
      {isTable && (
        <>
          <div>
            <Label className="text-xs">Column Headers (comma-separated)</Label>
            <Input value={options} onChange={(e) => setOptions(e.target.value)} className="h-8 text-sm" placeholder="e.g. Hazard, Risk Level, Control Measures" />
          </div>
          <div>
            <Label className="text-xs">Row Headers (optional, comma-separated)</Label>
            <Input value={tableRowHeaders} onChange={(e) => setTableRowHeaders(e.target.value)} className="h-8 text-sm" placeholder="e.g. Slips and Trips, Fire, Equipment" data-testid="input-edit-table-row-headers" />
          </div>
          <div>
            <Label className="text-xs">Number of Rows {tableRowHeaders.trim() ? "(ignored — using row headers)" : ""}</Label>
            <Input type="number" min="1" max="20" value={tableRows} onChange={(e) => setTableRows(e.target.value)} className="h-8 text-sm w-20" disabled={!!tableRowHeaders.trim()} />
          </div>
        </>
      )}
      {needsOptions && !isTable && (
        <div>
          <Label className="text-xs">Options (comma-separated)</Label>
          <Input value={options} onChange={(e) => setOptions(e.target.value)} className="h-8 text-sm" />
        </div>
      )}
      <div className="flex items-center justify-between">
        {!isLayout ? (
          <div className="flex items-center gap-2">
            <Switch checked={required} onCheckedChange={setRequired} />
            <span className="text-xs">Required</span>
          </div>
        ) : <div />}
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
          <Button
            size="sm"
            onClick={() => {
              const cleanRows = isTable ? String(Math.max(1, Math.min(20, parseInt(tableRows) || 3))) : null;
              let cleanOptions: string | null = null;
              if (needsOptions || isTable) {
                const cols = options.split(',').map(o => o.trim()).filter(Boolean).join(', ');
                if (isTable && tableRowHeaders.trim()) {
                  const rows = tableRowHeaders.split(',').map(o => o.trim()).filter(Boolean).join(', ');
                  cleanOptions = `${cols}|${rows}`;
                } else {
                  cleanOptions = cols;
                }
              }
              onSave({
                label, fieldType,
                options: cleanOptions,
                required: (!isLayout && required) ? 1 : 0,
                imageUrl: isImage ? imageUrl : null,
                description: isTable ? cleanRows : (fieldDesc || null),
              });
            }}
            disabled={!label.trim() || (isTable && !options.split(',').some(o => o.trim())) || (needsOptions && !isTable && !options.trim())}
            data-testid="button-save-field-edit"
          >
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}

function FormPreview({ fields }: { fields: FormField[] }) {
  return (
    <div className="space-y-4 max-w-lg">
      {fields.map((field) => {
        if (field.fieldType === 'section') {
          return (
            <div key={field.id} className="pt-2">
              <div className="flex items-center gap-2 mb-1">
                <SeparatorHorizontal className="h-4 w-4 text-blue-500" />
                <h4 className="font-semibold text-blue-700 dark:text-blue-300">{field.label}</h4>
              </div>
              {field.description && <p className="text-sm text-muted-foreground ml-6">{field.description}</p>}
              <Separator className="mt-2" />
            </div>
          );
        }

        if (field.fieldType === 'image') {
          return (
            <div key={field.id} className="space-y-1">
              {field.label && <p className="text-sm font-medium text-muted-foreground">{field.label}</p>}
              {field.imageUrl && (
                <div className="rounded-lg border overflow-hidden">
                  <img src={field.imageUrl} alt={field.label} className="w-full h-auto max-h-64 object-contain bg-muted" />
                </div>
              )}
              {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
            </div>
          );
        }

        const optionsList = field.options ? field.options.split(',').map(o => o.trim()).filter(Boolean) : [];

        if (field.fieldType === 'table') {
          const { columns, rowHeaders } = parseTableOptions(field.options);
          const rowCount = rowHeaders.length > 0 ? rowHeaders.length : Math.min(parseInt(field.description || "3") || 3, 20);
          const hasRowHeaders = rowHeaders.length > 0;
          return (
            <div key={field.id} className="space-y-1.5">
              <Label className="text-sm">
                {field.label}
                {field.required === 1 && <span className="text-destructive ml-1">*</span>}
              </Label>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted/60">
                      {hasRowHeaders && <th className="px-3 py-2 text-left font-medium text-foreground border-b whitespace-nowrap" />}
                      {columns.map((col, ci) => (
                        <th key={ci} className="px-3 py-2 text-left font-medium text-foreground border-b whitespace-nowrap">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: rowCount }).map((_, ri) => (
                      <tr key={ri} className="border-b last:border-b-0">
                        {hasRowHeaders && (
                          <td className="px-3 py-2 font-medium text-foreground bg-muted/30 whitespace-nowrap">{rowHeaders[ri]}</td>
                        )}
                        {columns.map((_, ci) => (
                          <td key={ci} className="px-3 py-2">
                            <div className="h-7 rounded border bg-muted/20" />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        return (
          <div key={field.id} className="space-y-1.5">
            <Label className="text-sm">
              {field.label}
              {field.required === 1 && <span className="text-destructive ml-1">*</span>}
            </Label>
            {field.fieldType === 'text' && <div className="h-9 rounded-md border bg-muted/30" />}
            {field.fieldType === 'textarea' && <div className="h-20 rounded-md border bg-muted/30" />}
            {field.fieldType === 'number' && <div className="h-9 rounded-md border bg-muted/30 w-32" />}
            {field.fieldType === 'date' && <div className="h-9 rounded-md border bg-muted/30 w-40" />}
            {field.fieldType === 'checkbox' && (
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 rounded border bg-muted/30" />
                <span className="text-sm text-muted-foreground">Yes</span>
              </div>
            )}
            {field.fieldType === 'select' && (
              <div className="h-9 rounded-md border bg-muted/30 flex items-center px-3 text-sm text-muted-foreground">
                {optionsList[0] || "Select..."}
              </div>
            )}
            {field.fieldType === 'radio' && (
              <div className="space-y-1.5">
                {optionsList.map(opt => (
                  <div key={opt} className="flex items-center gap-2">
                    <div className="h-4 w-4 rounded-full border bg-muted/30" />
                    <span className="text-sm">{opt}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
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
        if (field.fieldType === 'section') {
          return (
            <div key={field.id} className="pt-1">
              <h4 className="font-semibold text-blue-700 dark:text-blue-300 text-sm">{field.label}</h4>
              {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
              <Separator className="mt-1" />
            </div>
          );
        }
        if (field.fieldType === 'image') return null;

        const value = answers[field.id];

        if (field.fieldType === 'table') {
          const { columns, rowHeaders } = parseTableOptions(field.options);
          const hasRowHeaders = rowHeaders.length > 0;
          const tableData = Array.isArray(value) ? value : [];
          return (
            <div key={field.id} className="space-y-1" data-testid={`text-answer-${field.id}`}>
              <Label className="text-sm font-medium">{field.label}</Label>
              {tableData.length > 0 && columns.length > 0 ? (
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-muted/60">
                        {hasRowHeaders && <th className="px-3 py-2 text-left font-medium border-b whitespace-nowrap" />}
                        {columns.map((col, ci) => (
                          <th key={ci} className="px-3 py-2 text-left font-medium border-b whitespace-nowrap">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tableData.map((row: Record<string, string>, ri: number) => (
                        <tr key={ri} className="border-b last:border-b-0">
                          {hasRowHeaders && (
                            <td className="px-3 py-2 font-medium text-foreground bg-muted/30 whitespace-nowrap">{rowHeaders[ri] || ""}</td>
                          )}
                          {columns.map((col, ci) => (
                            <td key={ci} className="px-3 py-2">{row[col] || <span className="text-muted-foreground italic">—</span>}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-2 rounded bg-muted text-sm text-muted-foreground italic">No table data</div>
              )}
            </div>
          );
        }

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
