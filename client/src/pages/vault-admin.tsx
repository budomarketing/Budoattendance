import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useStore } from "@/lib/store";
import { Plus, FileText, Upload, Trash2, Edit, Download, FolderOpen, ShieldCheck, CheckCircle2, XCircle, Pin, AlertCircle, BarChart3, Share2, UserPlus, ArrowLeft } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface VaultCategory {
  id: string;
  name: string;
  description: string | null;
  sortOrder: number | null;
  isActive: number;
}

interface VaultDocumentVersion {
  id: string;
  documentId: string;
  versionLabel: string;
  effectiveDate: string | null;
  objectPath: string;
  fileName: string;
  fileSize: number | null;
  isCurrent: number;
  uploadedAt: string | null;
}

interface VaultDocument {
  id: string;
  categoryId: string | null;
  title: string;
  description: string | null;
  isPinned: number;
  isRequired: number;
  sharedToPortal: number;
  scope: string;
  isArchived: number;
  createdAt: string | null;
  updatedAt: string | null;
  locations: string[];
  currentVersion: VaultDocumentVersion | null;
}

interface ComplianceEntry {
  staffId: string;
  staffName: string;
  role: string;
  documents: { documentId: string; title: string; acknowledged: boolean }[];
  total: number;
  completed: number;
  percentage: number;
}

export default function VaultAdmin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { locations } = useStore();
  const [activeTab, setActiveTab] = useState("documents");
  const [showDocDialog, setShowDocDialog] = useState(false);
  const [showCatDialog, setShowCatDialog] = useState(false);
  const [showVersionDialog, setShowVersionDialog] = useState(false);
  const [editingDoc, setEditingDoc] = useState<VaultDocument | null>(null);
  const [editingCat, setEditingCat] = useState<VaultCategory | null>(null);
  const [versionDocId, setVersionDocId] = useState<string | null>(null);

  const [showStaffDialog, setShowStaffDialog] = useState(false);
  const [staffForm, setStaffForm] = useState({ firstName: "", lastName: "", email: "", role: "staff" });

  const [docForm, setDocForm] = useState({
    title: "", description: "", categoryId: "", isPinned: 0, isRequired: 0, scope: "GLOBAL", locationIds: [] as string[],
    initialFile: { objectPath: "", fileName: "", fileSize: 0, versionLabel: "1.0" },
  });
  const [catForm, setCatForm] = useState({ name: "", description: "", sortOrder: 0 });
  const [versionForm, setVersionForm] = useState({ versionLabel: "", effectiveDate: "", objectPath: "", fileName: "", fileSize: 0 });
  const [uploadingFile, setUploadingFile] = useState(false);

  const { data: documents = [] } = useQuery<VaultDocument[]>({ queryKey: ["/api/vault/documents"] });
  const { data: categories = [] } = useQuery<VaultCategory[]>({ queryKey: ["/api/vault/categories"] });
  const { data: complianceData } = useQuery<{ report: ComplianceEntry[]; requiredDocs: { id: string; title: string }[] }>({
    queryKey: ["/api/vault/compliance"],
  });

  const createDocMutation = useMutation({
    mutationFn: async (data: any) => { const res = await apiRequest("POST", "/api/vault/documents", data); return res.json(); },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/vault/documents"] }); setShowDocDialog(false); toast({ title: "Document created" }); },
    onError: () => toast({ title: "Error", description: "Failed to create document.", variant: "destructive" }),
  });

  const updateDocMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => { const res = await apiRequest("PATCH", `/api/vault/documents/${id}`, data); return res.json(); },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/vault/documents"] }); setShowDocDialog(false); setEditingDoc(null); toast({ title: "Document updated" }); },
    onError: () => toast({ title: "Error", description: "Failed to update document.", variant: "destructive" }),
  });

  const deleteDocMutation = useMutation({
    mutationFn: async (id: string) => { await apiRequest("DELETE", `/api/vault/documents/${id}`); },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/vault/documents"] }); toast({ title: "Document archived" }); },
  });

  const togglePortalMutation = useMutation({
    mutationFn: async ({ id, shared }: { id: string; shared: boolean }) => {
      const res = await apiRequest("PATCH", `/api/vault/documents/${id}`, { sharedToPortal: shared ? 1 : 0 });
      return res.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/vault/documents"] });
      toast({ title: variables.shared ? "Shared to Instructor Portal" : "Removed from Instructor Portal" });
    },
    onError: () => toast({ title: "Error", description: "Failed to update portal sharing.", variant: "destructive" }),
  });

  const createCatMutation = useMutation({
    mutationFn: async (data: any) => { const res = await apiRequest("POST", "/api/vault/categories", data); return res.json(); },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/vault/categories"] }); setShowCatDialog(false); toast({ title: "Category created" }); },
    onError: () => toast({ title: "Error", description: "Failed to create category.", variant: "destructive" }),
  });

  const updateCatMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => { const res = await apiRequest("PATCH", `/api/vault/categories/${id}`, data); return res.json(); },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/vault/categories"] }); setShowCatDialog(false); setEditingCat(null); toast({ title: "Category updated" }); },
    onError: () => toast({ title: "Error", description: "Failed to update category.", variant: "destructive" }),
  });

  const deleteCatMutation = useMutation({
    mutationFn: async (id: string) => { await apiRequest("DELETE", `/api/vault/categories/${id}`); },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/vault/categories"] }); toast({ title: "Category deleted" }); },
  });

  const createStaffMutation = useMutation({
    mutationFn: async (data: any) => { const res = await apiRequest("POST", "/api/staff", data); return res.json(); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vault/compliance"] });
      setShowStaffDialog(false);
      setStaffForm({ firstName: "", lastName: "", email: "", role: "staff" });
      toast({ title: "Staff member added" });
    },
    onError: () => toast({ title: "Error", description: "Failed to add staff member.", variant: "destructive" }),
  });

  const createVersionMutation = useMutation({
    mutationFn: async ({ docId, data }: { docId: string; data: any }) => { const res = await apiRequest("POST", `/api/vault/documents/${docId}/versions`, data); return res.json(); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vault/documents"] });
      setShowVersionDialog(false);
      setVersionDocId(null);
      toast({ title: "New version uploaded" });
    },
    onError: () => toast({ title: "Error", description: "Failed to upload version.", variant: "destructive" }),
  });

  const allowedFileTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ];

  const handleFileUpload = async (file: File) => {
    setUploadingFile(true);
    try {
      const contentType = file.type || "application/octet-stream";
      const urlRes = await fetch("/api/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: file.name, size: file.size, contentType }),
      });
      const { uploadURL, objectPath } = await urlRes.json();
      await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": contentType } });
      const normalizedPath = objectPath.startsWith("/objects") ? objectPath : `/objects${objectPath}`;
      setVersionForm(prev => ({ ...prev, objectPath: normalizedPath, fileName: file.name, fileSize: file.size }));
      toast({ title: "File uploaded", description: file.name });
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
    }
    setUploadingFile(false);
  };

  const openNewDoc = () => {
    setEditingDoc(null);
    setDocForm({ title: "", description: "", categoryId: "", isPinned: 0, isRequired: 0, scope: "GLOBAL", locationIds: [], initialFile: { objectPath: "", fileName: "", fileSize: 0, versionLabel: "1.0" } });
    setShowDocDialog(true);
  };

  const openEditDoc = (doc: VaultDocument) => {
    setEditingDoc(doc);
    setDocForm({
      title: doc.title, description: doc.description || "", categoryId: doc.categoryId || "",
      isPinned: doc.isPinned, isRequired: doc.isRequired, scope: doc.scope, locationIds: doc.locations,
      initialFile: { objectPath: "", fileName: "", fileSize: 0, versionLabel: "1.0" },
    });
    setShowDocDialog(true);
  };

  const openNewCat = () => {
    setEditingCat(null);
    setCatForm({ name: "", description: "", sortOrder: 0 });
    setShowCatDialog(true);
  };

  const openEditCat = (cat: VaultCategory) => {
    setEditingCat(cat);
    setCatForm({ name: cat.name, description: cat.description || "", sortOrder: cat.sortOrder || 0 });
    setShowCatDialog(true);
  };

  const openUploadVersion = (docId: string) => {
    setVersionDocId(docId);
    setVersionForm({ versionLabel: "", effectiveDate: "", objectPath: "", fileName: "", fileSize: 0 });
    setShowVersionDialog(true);
  };

  const handleDocFileUpload = async (file: File) => {
    setUploadingFile(true);
    try {
      const contentType = file.type || "application/octet-stream";
      const urlRes = await fetch("/api/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: file.name, size: file.size, contentType }),
      });
      const { uploadURL, objectPath } = await urlRes.json();
      await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": contentType } });
      const normalizedPath = objectPath.startsWith("/objects") ? objectPath : `/objects${objectPath}`;
      setDocForm(prev => ({ ...prev, initialFile: { ...prev.initialFile, objectPath: normalizedPath, fileName: file.name, fileSize: file.size } }));
      toast({ title: "File uploaded", description: file.name });
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
    }
    setUploadingFile(false);
  };

  const handleSaveDoc = async () => {
    const { initialFile, ...rest } = docForm;
    const payload = { ...rest, categoryId: rest.categoryId || null };
    if (editingDoc) {
      updateDocMutation.mutate({ id: editingDoc.id, data: payload });
    } else {
      try {
        const res = await apiRequest("POST", "/api/vault/documents", payload);
        const newDoc = await res.json();
        if (initialFile.objectPath && initialFile.fileName) {
          await apiRequest("POST", `/api/vault/documents/${newDoc.id}/versions`, {
            versionLabel: initialFile.versionLabel || "1.0",
            effectiveDate: "",
            objectPath: initialFile.objectPath,
            fileName: initialFile.fileName,
            fileSize: initialFile.fileSize,
          });
        }
        queryClient.invalidateQueries({ queryKey: ["/api/vault/documents"] });
        setShowDocDialog(false);
        toast({ title: "Document created" });
      } catch {
        toast({ title: "Error", description: "Failed to create document.", variant: "destructive" });
      }
    }
  };

  const handleSaveCat = () => {
    if (editingCat) {
      updateCatMutation.mutate({ id: editingCat.id, data: catForm });
    } else {
      createCatMutation.mutate(catForm);
    }
  };

  const handleSaveVersion = () => {
    if (!versionDocId || !versionForm.objectPath) return;
    createVersionMutation.mutate({ docId: versionDocId, data: versionForm });
  };

  const handleExportCsv = async () => {
    try {
      const res = await fetch("/api/vault/compliance/csv", { credentials: "include" });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "compliance-report.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: "CSV exported" });
    } catch {
      toast({ title: "Export failed", variant: "destructive" });
    }
  };

  const getCategoryName = (id: string | null) => {
    if (!id) return "Uncategorised";
    return categories.find(c => c.id === id)?.name || "Uncategorised";
  };

  const report = complianceData?.report || [];
  const requiredDocs = complianceData?.requiredDocs || [];

  return (
    <Layout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
            <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">Owner Compliance</h1>
          </div>
          <p className="text-muted-foreground">Manage documents, categories, and compliance</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="documents" data-testid="tab-vault-documents"><FileText className="w-4 h-4 mr-1" /> Documents</TabsTrigger>
          <TabsTrigger value="categories" data-testid="tab-vault-categories"><FolderOpen className="w-4 h-4 mr-1" /> Categories</TabsTrigger>
          <TabsTrigger value="compliance" data-testid="tab-vault-compliance"><BarChart3 className="w-4 h-4 mr-1" /> Compliance</TabsTrigger>
        </TabsList>

        <TabsContent value="documents" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={openNewDoc} data-testid="button-create-document"><Plus className="w-4 h-4 mr-2" /> New Document</Button>
          </div>
          {documents.length === 0 ? (
            <Card><CardContent className="p-8 text-center text-muted-foreground">No documents yet. Create your first document above.</CardContent></Card>
          ) : (
            <div className="space-y-2">
              {documents.map(doc => (
                <Card key={doc.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3 min-w-0">
                        <FileText className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium truncate">{doc.title}</span>
                            {doc.isPinned === 1 && <Pin className="w-3 h-3 text-blue-500" />}
                            {doc.isRequired === 1 && <Badge variant="destructive" className="text-xs">Required</Badge>}
                            {doc.sharedToPortal === 1 && <Badge variant="secondary" className="text-xs"><Share2 className="w-3 h-3 mr-1" />Portal</Badge>}
                            <Badge variant="outline" className="text-xs">{doc.scope}</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            {getCategoryName(doc.categoryId)} | {doc.currentVersion ? `v${doc.currentVersion.versionLabel}` : "No version uploaded"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => togglePortalMutation.mutate({ id: doc.id, shared: doc.sharedToPortal !== 1 })}
                          title={doc.sharedToPortal === 1 ? "Remove from Instructor Portal" : "Send to Instructor Portal"}
                          data-testid={`button-toggle-portal-${doc.id}`}
                        >
                          <Share2 className={`w-4 h-4 ${doc.sharedToPortal === 1 ? "text-blue-500" : ""}`} />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => openUploadVersion(doc.id)} title="Upload new version" data-testid={`button-upload-version-${doc.id}`}>
                          <Upload className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => openEditDoc(doc)} title="Edit document" data-testid={`button-edit-doc-${doc.id}`}>
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => deleteDocMutation.mutate(doc.id)} title="Archive document" data-testid={`button-archive-doc-${doc.id}`}>
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="categories" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={openNewCat} data-testid="button-create-category"><Plus className="w-4 h-4 mr-2" /> New Category</Button>
          </div>
          {categories.length === 0 ? (
            <Card><CardContent className="p-8 text-center text-muted-foreground">No categories yet. Create your first category above.</CardContent></Card>
          ) : (
            <div className="space-y-2">
              {categories.map(cat => (
                <Card key={cat.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-medium">{cat.name}</span>
                        {cat.description && <p className="text-xs text-muted-foreground mt-1">{cat.description}</p>}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEditCat(cat)} data-testid={`button-edit-cat-${cat.id}`}><Edit className="w-4 h-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => deleteCatMutation.mutate(cat.id)} data-testid={`button-delete-cat-${cat.id}`}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="compliance" className="space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-lg font-semibold">Compliance Report</h2>
              <p className="text-sm text-muted-foreground">Track staff acknowledgements of required documents</p>
            </div>
            <div className="flex items-center gap-2">
              <Button onClick={() => { setStaffForm({ firstName: "", lastName: "", email: "", role: "staff" }); setShowStaffDialog(true); }} data-testid="button-add-compliance-staff">
                <UserPlus className="w-4 h-4 mr-2" /> Add Staff
              </Button>
              <Button variant="outline" onClick={handleExportCsv} data-testid="button-export-compliance-csv">
                <Download className="w-4 h-4 mr-2" /> Export CSV
              </Button>
            </div>
          </div>

          {report.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center space-y-4">
                <div className="text-muted-foreground">
                  <UserPlus className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="font-medium">No staff members to track</p>
                  <p className="text-sm mt-1">Add staff members to start tracking their document compliance.</p>
                </div>
                <Button onClick={() => { setStaffForm({ firstName: "", lastName: "", email: "", role: "staff" }); setShowStaffDialog(true); }} data-testid="button-add-first-staff">
                  <UserPlus className="w-4 h-4 mr-2" /> Add Your First Staff Member
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="text-left p-3 font-medium sticky left-0 bg-muted/50">Staff Member</th>
                        <th className="text-left p-3 font-medium">Role</th>
                        {requiredDocs.map(d => (
                          <th key={d.id} className="text-center p-3 font-medium min-w-[120px]">{d.title}</th>
                        ))}
                        <th className="text-center p-3 font-medium">Completion</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.map(entry => (
                        <tr key={entry.staffId} className="border-b hover:bg-muted/30">
                          <td className="p-3 font-medium sticky left-0 bg-background">{entry.staffName}</td>
                          <td className="p-3 capitalize">{entry.role}</td>
                          {entry.documents.map(d => (
                            <td key={d.documentId} className="text-center p-3">
                              {d.acknowledged ? (
                                <CheckCircle2 className="w-5 h-5 text-green-500 mx-auto" />
                              ) : (
                                <XCircle className="w-5 h-5 text-red-400 mx-auto" />
                              )}
                            </td>
                          ))}
                          <td className="text-center p-3">
                            <Badge variant={entry.percentage === 100 ? "default" : entry.percentage >= 50 ? "secondary" : "destructive"}>
                              {entry.percentage}%
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Document Dialog */}
      <Dialog open={showDocDialog} onOpenChange={setShowDocDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingDoc ? "Edit Document" : "Create Document"}</DialogTitle>
            <DialogDescription>Fill in the document details below.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Title</Label>
              <Input value={docForm.title} onChange={e => setDocForm(prev => ({ ...prev, title: e.target.value }))} data-testid="input-doc-title" />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={docForm.description} onChange={e => setDocForm(prev => ({ ...prev, description: e.target.value }))} data-testid="input-doc-description" />
            </div>
            <div>
              <Label>Category</Label>
              <Select value={docForm.categoryId || "none"} onValueChange={v => setDocForm(prev => ({ ...prev, categoryId: v === "none" ? "" : v }))}>
                <SelectTrigger data-testid="select-doc-category"><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Category</SelectItem>
                  {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Scope</Label>
              <Select value={docForm.scope} onValueChange={v => setDocForm(prev => ({ ...prev, scope: v }))}>
                <SelectTrigger data-testid="select-doc-scope"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="GLOBAL">Global (All Locations)</SelectItem>
                  <SelectItem value="LOCATION">Specific Locations</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {docForm.scope === "LOCATION" && (
              <div>
                <Label>Locations</Label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {locations.map(loc => (
                    <Badge
                      key={loc.id}
                      variant={docForm.locationIds.includes(loc.id) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => {
                        setDocForm(prev => ({
                          ...prev,
                          locationIds: prev.locationIds.includes(loc.id)
                            ? prev.locationIds.filter(l => l !== loc.id)
                            : [...prev.locationIds, loc.id],
                        }));
                      }}
                    >
                      {loc.name}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            <div className="flex gap-6">
              <div className="flex items-center gap-2">
                <Switch checked={docForm.isPinned === 1} onCheckedChange={v => setDocForm(prev => ({ ...prev, isPinned: v ? 1 : 0 }))} data-testid="switch-doc-pinned" />
                <Label>Pinned</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={docForm.isRequired === 1} onCheckedChange={v => setDocForm(prev => ({ ...prev, isRequired: v ? 1 : 0 }))} data-testid="switch-doc-required" />
                <Label>Required</Label>
              </div>
            </div>
            {!editingDoc && (
              <div className="border rounded-lg p-4 bg-muted/30">
                <Label className="text-sm font-medium">Upload Document (PDF)</Label>
                <p className="text-xs text-muted-foreground mb-2">Optionally attach a PDF file to this document.</p>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Label className="text-xs w-20 flex-shrink-0">Version</Label>
                    <Input
                      placeholder="e.g. 1.0"
                      value={docForm.initialFile.versionLabel}
                      onChange={e => setDocForm(prev => ({ ...prev, initialFile: { ...prev.initialFile, versionLabel: e.target.value } }))}
                      className="h-8 text-sm"
                      data-testid="input-doc-version-label"
                    />
                  </div>
                  <Input
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (file) {
                        if (!allowedFileTypes.includes(file.type)) {
                          toast({ title: "Only PDF and Word documents are accepted", variant: "destructive" });
                          return;
                        }
                        handleDocFileUpload(file);
                      }
                    }}
                    data-testid="input-doc-file"
                  />
                  {uploadingFile && <p className="text-xs text-muted-foreground">Uploading...</p>}
                  {docForm.initialFile.fileName && !uploadingFile && (
                    <p className="text-xs text-green-600">Uploaded: {docForm.initialFile.fileName}</p>
                  )}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDocDialog(false)}>Cancel</Button>
            <Button onClick={handleSaveDoc} disabled={!docForm.title || uploadingFile} data-testid="button-save-document">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Category Dialog */}
      <Dialog open={showCatDialog} onOpenChange={setShowCatDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCat ? "Edit Category" : "Create Category"}</DialogTitle>
            <DialogDescription>Organise your documents into categories.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name</Label>
              <Input value={catForm.name} onChange={e => setCatForm(prev => ({ ...prev, name: e.target.value }))} data-testid="input-cat-name" />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={catForm.description} onChange={e => setCatForm(prev => ({ ...prev, description: e.target.value }))} data-testid="input-cat-description" />
            </div>
            <div>
              <Label>Sort Order</Label>
              <Input type="number" value={catForm.sortOrder} onChange={e => setCatForm(prev => ({ ...prev, sortOrder: parseInt(e.target.value) || 0 }))} data-testid="input-cat-sort" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCatDialog(false)}>Cancel</Button>
            <Button onClick={handleSaveCat} disabled={!catForm.name} data-testid="button-save-category">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Upload Version Dialog */}
      <Dialog open={showVersionDialog} onOpenChange={setShowVersionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload New Version</DialogTitle>
            <DialogDescription>Upload a PDF file as a new version of this document.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Version Label</Label>
              <Input placeholder="e.g. 1.0, 2.1, March 2025" value={versionForm.versionLabel} onChange={e => setVersionForm(prev => ({ ...prev, versionLabel: e.target.value }))} data-testid="input-version-label" />
            </div>
            <div>
              <Label>Effective Date</Label>
              <Input type="date" value={versionForm.effectiveDate} onChange={e => setVersionForm(prev => ({ ...prev, effectiveDate: e.target.value }))} data-testid="input-version-date" />
            </div>
            <div>
              <Label>File (PDF or Word)</Label>
              <div className="mt-1">
                <Input
                  type="file"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) {
                      if (!allowedFileTypes.includes(file.type)) {
                        toast({ title: "Only PDF and Word documents are accepted", variant: "destructive" });
                        return;
                      }
                      handleFileUpload(file);
                    }
                  }}
                  data-testid="input-version-file"
                />
                {uploadingFile && <p className="text-sm text-muted-foreground mt-1">Uploading...</p>}
                {versionForm.fileName && !uploadingFile && (
                  <p className="text-sm text-green-600 mt-1">Uploaded: {versionForm.fileName}</p>
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowVersionDialog(false)}>Cancel</Button>
            <Button onClick={handleSaveVersion} disabled={!versionForm.versionLabel || !versionForm.objectPath || uploadingFile} data-testid="button-save-version">
              Save Version
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Staff Dialog */}
      <Dialog open={showStaffDialog} onOpenChange={setShowStaffDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Staff Member</DialogTitle>
            <DialogDescription>Add a staff member to track their document compliance.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>First Name</Label>
                <Input value={staffForm.firstName} onChange={e => setStaffForm(prev => ({ ...prev, firstName: e.target.value }))} data-testid="input-staff-first-name" />
              </div>
              <div>
                <Label>Last Name</Label>
                <Input value={staffForm.lastName} onChange={e => setStaffForm(prev => ({ ...prev, lastName: e.target.value }))} data-testid="input-staff-last-name" />
              </div>
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" value={staffForm.email} onChange={e => setStaffForm(prev => ({ ...prev, email: e.target.value }))} data-testid="input-staff-email" />
            </div>
            <div>
              <Label>Role</Label>
              <Select value={staffForm.role} onValueChange={v => setStaffForm(prev => ({ ...prev, role: v }))}>
                <SelectTrigger data-testid="select-staff-role"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="owner">Owner</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="instructor">Instructor</SelectItem>
                  <SelectItem value="front_desk">Front Desk</SelectItem>
                  <SelectItem value="assistant">Assistant</SelectItem>
                  <SelectItem value="staff">Staff</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowStaffDialog(false)}>Cancel</Button>
            <Button
              onClick={() => createStaffMutation.mutate({ ...staffForm, locations: [] })}
              disabled={!staffForm.firstName || !staffForm.lastName || !staffForm.email}
              data-testid="button-save-staff"
            >
              Add Staff Member
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
