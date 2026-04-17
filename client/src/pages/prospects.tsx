import { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient as qc } from "@/lib/queryClient";
import { Plus, Search, Eye, Edit, Users, UserPlus, CalendarPlus, ArrowRightCircle, Loader2, PhoneCall, CheckCircle2, ChevronLeft, ChevronRight, Trash2, MoreHorizontal, Download, X, Key } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { DndContext, DragOverlay, closestCenter, PointerSensor, useSensor, useSensors, type DragStartEvent, type DragEndEvent, type DragOverEvent, useDroppable } from "@dnd-kit/core";
import { useDraggable } from "@dnd-kit/core";
import type { Prospect, PipelineStage, TrialType, TrialBooking, ProspectOutcome, ClassSession } from "@shared/schema";

interface KpiData {
  totalActive: number;
  newLeadsLast30: number;
  trialsBookedLast30: number;
  trialsAttendedLast30: number;
  showRate: number;
  joinRate: number;
  totalConverted: number;
  totalLost: number;
  stageBreakdown: Record<string, number>;
  sourceBreakdown: Record<string, number>;
}

const AGE_GROUPS = ["CHILDREN", "TEENS", "ADULTS"] as const;
const LEAD_SOURCES = ["WALK_IN", "WEBSITE", "SOCIAL_MEDIA", "REFERRAL", "ADVERT", "OTHER"] as const;
const STATUSES = ["ACTIVE", "CONVERTED", "LOST", "ARCHIVED"] as const;

function DroppableColumn({ stageKey, children }: { stageKey: string; children: React.ReactNode }) {
  const { isOver, setNodeRef } = useDroppable({ id: `stage-${stageKey}` });
  return (
    <div
      ref={setNodeRef}
      className={`min-w-[280px] max-w-[320px] flex-shrink-0 rounded-lg p-2 transition-colors ${isOver ? "bg-primary/10 ring-2 ring-primary/30" : ""}`}
      data-testid={`pipeline-column-${stageKey}`}
    >
      {children}
    </div>
  );
}

function DraggableProspectCard({
  prospect, stageIdx, totalStages, onMoveLeft, onMoveRight, onClick
}: {
  prospect: Prospect; stageIdx: number; totalStages: number;
  onMoveLeft: () => void; onMoveRight: () => void; onClick: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `prospect-${prospect.id}`,
    data: { prospect },
  });
  const style = transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined;

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className={`group hover:shadow-md transition-shadow ${isDragging ? "opacity-50 shadow-lg" : ""}`}
      data-testid={`card-prospect-${prospect.id}`}
    >
      <CardContent className="p-3">
        <div className="flex items-start justify-between gap-1">
          <div className="flex-1 cursor-grab touch-none" {...listeners} {...attributes}>
            <p className="font-medium text-sm">{prospect.firstName} {prospect.lastName}</p>
            <p className="text-xs text-muted-foreground mt-1">{prospect.ageGroup} · {prospect.leadSource || "Unknown"}</p>
            {prospect.nextActionDueAt && (
              <p className="text-xs text-muted-foreground mt-1">
                Next: {new Date(prospect.nextActionDueAt).toLocaleDateString("en-GB")}
              </p>
            )}
          </div>
          <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={onClick} data-testid={`button-view-prospect-${prospect.id}`}>
            <Eye className="w-3.5 h-3.5" />
          </Button>
        </div>
        <div className="flex items-center justify-between mt-2 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          <Button
            variant="outline"
            size="sm"
            className="h-6 px-2 text-xs"
            disabled={stageIdx === 0}
            onClick={(e) => { e.stopPropagation(); onMoveLeft(); }}
            data-testid={`button-move-left-${prospect.id}`}
          >
            <ChevronLeft className="w-3 h-3 mr-1" /> Back
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-6 px-2 text-xs"
            disabled={stageIdx >= totalStages - 1}
            onClick={(e) => { e.stopPropagation(); onMoveRight(); }}
            data-testid={`button-move-right-${prospect.id}`}
          >
            Next <ChevronRight className="w-3 h-3 ml-1" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function stageBadgeVariant(stage: string): "default" | "secondary" | "destructive" | "outline" {
  switch (stage) {
    case "NEW_LEAD": return "default";
    case "CONTACTED": return "secondary";
    case "TRIAL_BOOKED": return "outline";
    case "TRIAL_ATTENDED": return "secondary";
    case "OFFER_MADE": return "default";
    case "CONVERTED": return "default";
    case "LOST": return "destructive";
    default: return "outline";
  }
}

export default function Prospects() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState("inbox");
  const [searchTerm, setSearchTerm] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const clearSelection = () => setSelectedIds(new Set());

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [showBookTrialDialog, setShowBookTrialDialog] = useState(false);
  const [showConvertDialog, setShowConvertDialog] = useState(false);
  const [showAddTrialTypeDialog, setShowAddTrialTypeDialog] = useState(false);
  const [editingTrialType, setEditingTrialType] = useState<any>(null);
  const [showEditTrialDialog, setShowEditTrialDialog] = useState(false);
  const [editingTrial, setEditingTrial] = useState<TrialBooking | null>(null);
  const [editTrialForm, setEditTrialForm] = useState({ classId: "", startAt: "", status: "BOOKED" });
  const [selectedProspect, setSelectedProspect] = useState<Prospect | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [newTrialType, setNewTrialType] = useState({ name: "", trialKind: "FREE", price: "", paymentLink: "", durationMode: "ONE_CLASS", durationValue: 0 });
  const [draggedProspect, setDraggedProspect] = useState<Prospect | null>(null);
  const [showGhlSyncDialog, setShowGhlSyncDialog] = useState(false);
  const [ghlSelectedTags, setGhlSelectedTags] = useState<Set<string>>(new Set());
  const [ghlAvailableTags, setGhlAvailableTags] = useState<string[]>([]);
  const [ghlTagsLoading, setGhlTagsLoading] = useState(false);
  const [ghlSyncStage, setGhlSyncStage] = useState("NEW_LEAD");
  const [ghlTagInput, setGhlTagInput] = useState("");
  const [ghlSyncAll, setGhlSyncAll] = useState(true);
  const [ghlTestResult, setGhlTestResult] = useState<any>(null);
  const [ghlTesting, setGhlTesting] = useState(false);
  const [ghlNewKey, setGhlNewKey] = useState("");
  const [ghlUpdatingKey, setGhlUpdatingKey] = useState(false);
  const [ghlShowKeyUpdate, setGhlShowKeyUpdate] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [showDeleteExternalDialog, setShowDeleteExternalDialog] = useState(false);

  const pointerSensor = useSensor(PointerSensor, { activationConstraint: { distance: 8 } });
  const sensors = useSensors(pointerSensor);

  const [addForm, setAddForm] = useState({
    firstName: "", lastName: "", phone: "", email: "",
    ageGroup: "ADULTS", guardianName: "", leadSource: "", notes: "",
  });

  const [editForm, setEditForm] = useState({
    firstName: "", lastName: "", phone: "", email: "",
    ageGroup: "ADULTS", guardianName: "", leadSource: "", notes: "",
    stage: "", status: "", nextActionType: "NONE", nextActionDueAt: "",
  });

  const [bookingForm, setBookingForm] = useState({
    trialTypeId: "", classId: "", startAt: "",
  });

  const [convertForm, setConvertForm] = useState({
    firstName: "", lastName: "", email: "", phone: "",
    enrollmentNumber: "", rank: "", beltColor: "white", joinDate: "", country: "", school: "",
  });

  const { data: prospects = [] } = useQuery<Prospect[]>({ queryKey: ["/api/prospects"] });
  const { data: stages = [] } = useQuery<PipelineStage[]>({ queryKey: ["/api/pipeline-stages"] });
  const { data: kpis } = useQuery<KpiData>({ queryKey: ["/api/prospects-kpis"] });
  const { data: trialTypes = [] } = useQuery<TrialType[]>({ queryKey: ["/api/trial-types"] });
  const { data: classes = [] } = useQuery<ClassSession[]>({ queryKey: ["/api/classes"] });

  const ghlSyncMutation = useMutation({
    mutationFn: async (data: { selectedTags: string[]; stage: string }) => {
      const res = await apiRequest("POST", "/api/ghl/sync-contacts", data);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/prospects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prospects-kpis"] });
      toast({
        title: "GHL Sync Complete",
        description: `${data.synced} new prospect(s) imported, ${data.merged || 0} merged with existing, ${data.unchanged || 0} unchanged. ${data.totalFetched} total contacts found in GHL.`,
      });
      setShowGhlSyncDialog(false);
      setGhlSelectedTags(new Set());
      setGhlSyncStage("NEW_LEAD");
      setGhlTagInput("");
      setGhlSyncAll(true);
    },
    onError: (error: any) => {
      toast({ title: "Sync Failed", description: error.message || "Could not pull contacts from GoHighLevel", variant: "destructive" });
    },
  });

  const { data: trialBookings = [] } = useQuery<TrialBooking[]>({
    queryKey: ["/api/trial-bookings/prospect", selectedProspect?.id],
    queryFn: async () => {
      if (!selectedProspect?.id) return [];
      const res = await apiRequest("GET", `/api/trial-bookings/prospect/${selectedProspect.id}`);
      return res.json();
    },
    enabled: !!selectedProspect?.id,
  });

  const { data: outcomes = [] } = useQuery<ProspectOutcome[]>({
    queryKey: ["/api/prospect-outcomes", selectedProspect?.id],
    queryFn: async () => {
      if (!selectedProspect?.id) return [];
      const res = await apiRequest("GET", `/api/prospect-outcomes/${selectedProspect.id}`);
      return res.json();
    },
    enabled: !!selectedProspect?.id,
  });

  const createMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await apiRequest("POST", "/api/prospects", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/prospects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prospects-kpis"] });
      setShowAddDialog(false);
      setAddForm({ firstName: "", lastName: "", phone: "", email: "", ageGroup: "ADULTS", guardianName: "", leadSource: "", notes: "" });
      toast({ title: "Prospect created" });
    },
    onError: () => toast({ title: "Error", description: "Failed to create prospect.", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const res = await apiRequest("PATCH", `/api/prospects/${id}`, data);
      return res.json();
    },
    onSuccess: (updated: Prospect) => {
      queryClient.invalidateQueries({ queryKey: ["/api/prospects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prospects-kpis"] });
      setSelectedProspect(updated);
      setIsEditing(false);
      toast({ title: "Prospect updated" });
    },
    onError: () => toast({ title: "Error", description: "Failed to update prospect.", variant: "destructive" }),
  });

  const bookTrialMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await apiRequest("POST", "/api/trial-bookings", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trial-bookings/prospect", selectedProspect?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/prospects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prospects-kpis"] });
      setShowBookTrialDialog(false);
      setBookingForm({ trialTypeId: "", classId: "", startAt: "" });
      toast({ title: "Trial booked" });
    },
    onError: () => toast({ title: "Error", description: "Failed to book trial.", variant: "destructive" }),
  });

  const updateTrialMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const res = await apiRequest("PATCH", `/api/trial-bookings/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trial-bookings/prospect", selectedProspect?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/prospects"] });
      setShowEditTrialDialog(false);
      setEditingTrial(null);
      toast({ title: "Trial updated" });
    },
    onError: () => toast({ title: "Error", description: "Failed to update trial.", variant: "destructive" }),
  });

  const deleteTrialMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/trial-bookings/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trial-bookings/prospect", selectedProspect?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/prospects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prospects-kpis"] });
      toast({ title: "Trial booking deleted" });
    },
    onError: () => toast({ title: "Error", description: "Failed to delete trial.", variant: "destructive" }),
  });

  const createTrialTypeMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await apiRequest("POST", "/api/trial-types", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trial-types"] });
      setShowAddTrialTypeDialog(false);
      setNewTrialType({ name: "", trialKind: "FREE", price: "", paymentLink: "", durationMode: "ONE_CLASS", durationValue: 0 });
      toast({ title: "Trial type created" });
    },
    onError: () => toast({ title: "Error", description: "Failed to create trial type.", variant: "destructive" }),
  });

  const deleteTrialTypeMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/trial-types/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trial-types"] });
      toast({ title: "Trial type removed" });
    },
    onError: () => toast({ title: "Error", description: "Failed to remove trial type.", variant: "destructive" }),
  });

  const updateTrialTypeMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const res = await apiRequest("PATCH", `/api/trial-types/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trial-types"] });
      setEditingTrialType(null);
      setShowAddTrialTypeDialog(false);
      setNewTrialType({ name: "", trialKind: "FREE", price: "", paymentLink: "", durationMode: "ONE_CLASS", durationValue: 0 });
      toast({ title: "Trial type updated" });
    },
    onError: () => toast({ title: "Error", description: "Failed to update trial type.", variant: "destructive" }),
  });

  const convertMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const res = await apiRequest("POST", `/api/prospects/${id}/convert`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/prospects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prospects-kpis"] });
      setShowConvertDialog(false);
      setShowDetailDialog(false);
      setSelectedProspect(null);
      toast({ title: "Prospect converted to member" });
    },
    onError: () => toast({ title: "Error", description: "Failed to convert prospect.", variant: "destructive" }),
  });

  const filteredProspects = useMemo(() => {
    return prospects.filter(p => {
      const matchesSearch = !searchTerm ||
        `${p.firstName} ${p.lastName}`.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStage = stageFilter === "all" || p.stage === stageFilter;
      const matchesStatus = statusFilter === "all" || p.status === statusFilter;
      const matchesSource = sourceFilter === "all"
        || (sourceFilter === "ghl" && (p.leadSource === "GO_HIGH_LEVEL" || p.leadSource === "GHL_APPOINTMENT"))
        || (sourceFilter !== "ghl" && (p as any).source === sourceFilter);
      return matchesSearch && matchesStage && matchesStatus && matchesSource;
    });
  }, [prospects, searchTerm, stageFilter, statusFilter, sourceFilter]);

  const sortedStages = useMemo(() =>
    [...stages].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [stages]
  );

  const prospectsByStage = useMemo(() => {
    const map: Record<string, Prospect[]> = {};
    for (const s of sortedStages) {
      map[s.key] = [];
    }
    for (const p of prospects.filter(pp => pp.status === "ACTIVE")) {
      if (map[p.stage]) map[p.stage].push(p);
    }
    return map;
  }, [prospects, sortedStages]);

  const moveProspectToStage = useCallback(async (prospect: Prospect, newStageKey: string) => {
    if (!newStageKey || prospect.stage === newStageKey) return;
    try {
      await apiRequest("PATCH", `/api/prospects/${prospect.id}`, { stage: newStageKey });
      queryClient.invalidateQueries({ queryKey: ["/api/prospects"] });
      const stageLabel = sortedStages.find(s => s.key === newStageKey)?.label || newStageKey;
      toast({ title: `${prospect.firstName} moved to ${stageLabel}` });
    } catch {
      toast({ title: "Failed to move prospect", variant: "destructive" });
    }
  }, [sortedStages, queryClient, toast]);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const { active } = event;
    const prospect = (active.data.current as any)?.prospect;
    if (prospect) setDraggedProspect(prospect);
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    setDraggedProspect(null);
    if (!over) return;
    const overId = String(over.id);
    if (!overId.startsWith("stage-")) return;
    const newStageKey = overId.replace("stage-", "");
    const prospect = (active.data.current as any)?.prospect as Prospect;
    if (prospect && prospect.stage !== newStageKey) {
      moveProspectToStage(prospect, newStageKey);
    }
  }, [moveProspectToStage]);

  const openDetail = (prospect: Prospect) => {
    setSelectedProspect(prospect);
    setEditForm({
      firstName: prospect.firstName, lastName: prospect.lastName,
      phone: prospect.phone || "", email: prospect.email || "",
      ageGroup: prospect.ageGroup || "ADULTS", guardianName: prospect.guardianName || "",
      leadSource: prospect.leadSource || "", notes: prospect.notes || "",
      stage: prospect.stage, status: prospect.status,
      nextActionType: prospect.nextActionType || "NONE",
      nextActionDueAt: prospect.nextActionDueAt || "",
    });
    setIsEditing(false);
    setShowDetailDialog(true);
  };

  const openBookTrial = () => {
    setBookingForm({ trialTypeId: "", classId: "", startAt: "" });
    setShowBookTrialDialog(true);
  };

  const openConvert = () => {
    if (!selectedProspect) return;
    setConvertForm({
      firstName: selectedProspect.firstName,
      lastName: selectedProspect.lastName,
      email: selectedProspect.email || "",
      phone: selectedProspect.phone || "",
      enrollmentNumber: "", rank: "", beltColor: "white",
      joinDate: new Date().toISOString().split("T")[0],
      country: "", school: "",
    });
    setShowConvertDialog(true);
  };

  const handleCreate = () => {
    if (!addForm.firstName || !addForm.lastName) return;
    createMutation.mutate(addForm);
  };

  const handleUpdate = () => {
    if (!selectedProspect) return;
    updateMutation.mutate({ id: selectedProspect.id, data: editForm });
  };

  const handleBookTrial = () => {
    if (!selectedProspect || !bookingForm.trialTypeId || !bookingForm.startAt) return;
    bookTrialMutation.mutate({
      prospectId: selectedProspect.id,
      trialTypeId: bookingForm.trialTypeId,
      classId: bookingForm.classId || null,
      startAt: bookingForm.startAt,
    });
  };

  const handleConvert = () => {
    if (!selectedProspect || !convertForm.enrollmentNumber || !convertForm.rank) return;
    convertMutation.mutate({ id: selectedProspect.id, data: convertForm });
  };

  const handleMarkContacted = () => {
    if (!selectedProspect) return;
    updateMutation.mutate({ id: selectedProspect.id, data: { stage: "CONTACTED" } });
  };

  const handleMarkTrialAttended = () => {
    if (!selectedProspect) return;
    updateMutation.mutate({ id: selectedProspect.id, data: { stage: "TRIAL_ATTENDED" } });
  };

  return (
    <Layout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight" data-testid="text-prospects-title">Prospects</h1>
          <p className="text-muted-foreground">Manage leads, trials, and conversions</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowGhlSyncDialog(true)} data-testid="button-pull-ghl">
            <Download className="w-4 h-4 mr-2" /> Pull from GHL
          </Button>
          <Button onClick={() => setShowAddDialog(true)} data-testid="button-add-prospect">
            <Plus className="w-4 h-4 mr-2" /> Add Prospect
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
        <Card><CardContent className="p-4 text-center">
          <p className="text-xs text-muted-foreground">Total Active</p>
          <p className="text-2xl font-bold" data-testid="text-kpi-total-active">{kpis?.totalActive ?? 0}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <p className="text-xs text-muted-foreground">New Leads (30d)</p>
          <p className="text-2xl font-bold" data-testid="text-kpi-new-leads">{kpis?.newLeadsLast30 ?? 0}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <p className="text-xs text-muted-foreground">Trials Booked (30d)</p>
          <p className="text-2xl font-bold" data-testid="text-kpi-trials-booked">{kpis?.trialsBookedLast30 ?? 0}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <p className="text-xs text-muted-foreground">Show Rate %</p>
          <p className="text-2xl font-bold" data-testid="text-kpi-show-rate">{kpis?.showRate ?? 0}%</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <p className="text-xs text-muted-foreground">Join Rate %</p>
          <p className="text-2xl font-bold" data-testid="text-kpi-join-rate">{kpis?.joinRate ?? 0}%</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <p className="text-xs text-muted-foreground">Total Converted</p>
          <p className="text-2xl font-bold" data-testid="text-kpi-total-converted">{kpis?.totalConverted ?? 0}</p>
        </CardContent></Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-4 overflow-x-auto whitespace-nowrap">
          <TabsTrigger value="inbox" data-testid="tab-inbox">Inbox</TabsTrigger>
          <TabsTrigger value="pipeline" data-testid="tab-pipeline">Pipeline</TabsTrigger>
          <TabsTrigger value="settings" data-testid="tab-settings">Settings</TabsTrigger>
        </TabsList>

        {/* Inbox Tab */}
        <TabsContent value="inbox">
          <Card>
            <CardHeader>
              <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by name..."
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="pl-9"
                    data-testid="input-search-prospects"
                  />
                </div>
                <Select value={stageFilter} onValueChange={(v) => { setStageFilter(v); clearSelection(); }}>
                  <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-stage-filter">
                    <SelectValue placeholder="All Stages" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Stages</SelectItem>
                    {sortedStages.map(s => (
                      <SelectItem key={s.id} value={s.key}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); clearSelection(); }}>
                  <SelectTrigger className="w-full sm:w-[160px]" data-testid="select-status-filter">
                    <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    {STATUSES.map(s => (
                      <SelectItem key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={sourceFilter} onValueChange={(v) => { setSourceFilter(v); clearSelection(); }}>
                  <SelectTrigger className="w-full sm:w-[160px]" data-testid="select-source-filter">
                    <SelectValue placeholder="All Sources" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sources</SelectItem>
                    <SelectItem value="manual">Manual</SelectItem>
                    <SelectItem value="ghl">GoHighLevel</SelectItem>
                    <SelectItem value="budo_pulse">Budo Pulse</SelectItem>
                    <SelectItem value="import">Import</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {selectedIds.size > 0 && (
                <div className="flex items-center gap-3 mt-3 p-3 rounded-lg border bg-muted/50">
                  <span className="text-sm font-medium">{selectedIds.size} selected</span>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={bulkDeleting}
                    onClick={async () => {
                      if (!confirm(`Delete ${selectedIds.size} selected prospect(s)? This cannot be undone.`)) return;
                      setBulkDeleting(true);
                      try {
                        await apiRequest("POST", "/api/prospects/bulk-delete", { ids: Array.from(selectedIds) });
                        toast({ title: "Deleted", description: `${selectedIds.size} prospect(s) removed.` });
                        setSelectedIds(new Set());
                        qc.invalidateQueries({ queryKey: ["/api/prospects"] });
                      } catch (err: any) {
                        toast({ title: "Error", description: err.message, variant: "destructive" });
                      }
                      setBulkDeleting(false);
                    }}
                    data-testid="button-bulk-delete"
                  >
                    {bulkDeleting ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Trash2 className="w-3 h-3 mr-1" />}
                    Delete Selected
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())} data-testid="button-clear-selection">
                    Clear
                  </Button>
                </div>
              )}
              {(() => {
                const ghlCount = prospects.filter(p => p.leadSource === "GO_HIGH_LEVEL" || p.leadSource === "GHL_APPOINTMENT").length;
                return ghlCount > 0 ? (
                  <div className="flex items-center gap-2 mt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive border-destructive/30 hover:bg-destructive/10"
                      onClick={() => setShowDeleteExternalDialog(true)}
                      data-testid="button-delete-all-ghl"
                    >
                      <Trash2 className="w-3 h-3 mr-1" />
                      Delete All GHL Prospects ({ghlCount})
                    </Button>
                  </div>
                ) : null;
              })()}
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">
                        <Checkbox
                          checked={filteredProspects.length > 0 && filteredProspects.every(p => selectedIds.has(p.id))}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setSelectedIds(new Set(filteredProspects.map(p => p.id)));
                            } else {
                              setSelectedIds(new Set());
                            }
                          }}
                          data-testid="checkbox-select-all"
                        />
                      </TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead className="hidden sm:table-cell">Age Group</TableHead>
                      <TableHead className="hidden sm:table-cell">Source</TableHead>
                      <TableHead>Stage</TableHead>
                      <TableHead className="hidden md:table-cell">Next Action</TableHead>
                      <TableHead className="hidden md:table-cell">Created</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProspects.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                          No prospects found
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredProspects.map(p => (
                        <TableRow
                          key={p.id}
                          className={`cursor-pointer hover:bg-muted/50 ${selectedIds.has(p.id) ? "bg-primary/5" : ""}`}
                          onClick={() => openDetail(p)}
                          data-testid={`row-prospect-${p.id}`}
                        >
                          <TableCell className="w-10" onClick={e => e.stopPropagation()}>
                            <Checkbox
                              checked={selectedIds.has(p.id)}
                              onCheckedChange={(checked) => {
                                const next = new Set(selectedIds);
                                if (checked) next.add(p.id);
                                else next.delete(p.id);
                                setSelectedIds(next);
                              }}
                              data-testid={`checkbox-prospect-${p.id}`}
                            />
                          </TableCell>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-2">
                              {p.firstName} {p.lastName}
                              {(p as any).source === "budo_pulse" && (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-800" data-testid={`badge-source-${p.id}`}>Budo Pulse</Badge>
                              )}
                              {(p.leadSource === "GO_HIGH_LEVEL" || p.leadSource === "GHL_APPOINTMENT") && (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950 dark:text-orange-300 dark:border-orange-800" data-testid={`badge-ghl-${p.id}`}>GHL</Badge>
                              )}
                            </div>
                            {(p as any).trialStartAt && (
                              <div className="text-xs text-muted-foreground mt-0.5">
                                Trial: {new Date((p as any).trialStartAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                                {(p as any).ghlCalendarName && <span className="ml-1">({(p as any).ghlCalendarName})</span>}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">{p.phone || "—"}</div>
                            <div className="text-xs text-muted-foreground">{p.email || "—"}</div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">{p.ageGroup}</TableCell>
                          <TableCell className="hidden sm:table-cell">{p.leadSource || "—"}</TableCell>
                          <TableCell>
                            <Badge variant={stageBadgeVariant(p.stage)} data-testid={`badge-stage-${p.id}`}>
                              {p.stage?.replace(/_/g, " ")}
                            </Badge>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            <div className="text-sm">
                              {p.nextActionType && p.nextActionType !== "NONE"
                                ? p.nextActionType.replace(/_/g, " ")
                                : "—"}
                            </div>
                            {p.nextActionDueAt && (
                              <div className="text-xs text-muted-foreground">
                                {new Date(p.nextActionDueAt).toLocaleDateString("en-GB")}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            {p.createdAt ? new Date(p.createdAt).toLocaleDateString("en-GB") : "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button variant="ghost" size="icon" className="h-8 w-8" title="View" onClick={e => { e.stopPropagation(); openDetail(p); }} data-testid={`button-view-prospect-${p.id}`}>
                                <Eye className="w-4 h-4" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8" title="Book Trial" onClick={e => {
                                e.stopPropagation();
                                setSelectedProspect(p);
                                setShowDetailDialog(false);
                                setBookingForm({ trialTypeId: "", classId: "", startAt: "" });
                                setShowBookTrialDialog(true);
                              }} data-testid={`button-book-trial-${p.id}`}>
                                <CalendarPlus className="w-4 h-4" />
                              </Button>
                              {p.status !== "CONVERTED" && (
                                <Button variant="ghost" size="icon" className="h-8 w-8" title="Convert to Member" onClick={e => {
                                  e.stopPropagation();
                                  setSelectedProspect(p);
                                  setConvertForm({
                                    firstName: p.firstName,
                                    lastName: p.lastName,
                                    email: p.email || "",
                                    phone: p.phone || "",
                                    enrollmentNumber: "", rank: "", beltColor: "white",
                                    joinDate: new Date().toISOString().split("T")[0],
                                    country: "", school: "",
                                  });
                                  setShowConvertDialog(true);
                                }} data-testid={`button-convert-prospect-${p.id}`}>
                                  <ArrowRightCircle className="w-4 h-4" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Pipeline Tab */}
        <TabsContent value="pipeline">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <div className="flex gap-4 overflow-x-auto pb-4" style={{ WebkitOverflowScrolling: "touch" }}>
              {sortedStages.map((stage, stageIdx) => {
                const stageProspects = prospectsByStage[stage.key] || [];
                return (
                  <DroppableColumn key={stage.id} stageKey={stage.key}>
                    <div className="flex items-center justify-between mb-3 px-1">
                      <h3 className="font-semibold text-sm">{stage.label}</h3>
                      <Badge variant="secondary" data-testid={`badge-count-${stage.key}`}>{stageProspects.length}</Badge>
                    </div>
                    <div className="space-y-2 min-h-[60px]">
                      {stageProspects.length === 0 ? (
                        <Card className="border-dashed">
                          <CardContent className="p-4 text-center text-sm text-muted-foreground">
                            No prospects
                          </CardContent>
                        </Card>
                      ) : (
                        stageProspects.map(p => (
                          <DraggableProspectCard
                            key={p.id}
                            prospect={p}
                            stageIdx={stageIdx}
                            totalStages={sortedStages.length}
                            onMoveLeft={() => moveProspectToStage(p, sortedStages[stageIdx - 1]?.key)}
                            onMoveRight={() => moveProspectToStage(p, sortedStages[stageIdx + 1]?.key)}
                            onClick={() => openDetail(p)}
                          />
                        ))
                      )}
                    </div>
                  </DroppableColumn>
                );
              })}
            </div>
            <DragOverlay>
              {draggedProspect ? (
                <Card className="shadow-lg border-primary w-[280px] opacity-90">
                  <CardContent className="p-3">
                    <p className="font-medium text-sm">{draggedProspect.firstName} {draggedProspect.lastName}</p>
                    <p className="text-xs text-muted-foreground mt-1">{draggedProspect.ageGroup} · {draggedProspect.leadSource || "Unknown"}</p>
                  </CardContent>
                </Card>
              ) : null}
            </DragOverlay>
          </DndContext>
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Trial Types</CardTitle>
                <Button size="sm" onClick={() => setShowAddTrialTypeDialog(true)} data-testid="button-settings-add-trial-type">
                  <Plus className="w-4 h-4 mr-2" /> Add Trial Type
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {trialTypes.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No trial types set up yet. Click "Add Trial Type" to create one.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Kind</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead className="w-20">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {trialTypes.map(t => (
                      <TableRow key={t.id} data-testid={`row-trial-type-${t.id}`}>
                        <TableCell className="font-medium">{t.name}</TableCell>
                        <TableCell>
                          <Badge variant={t.trialKind === "FREE" ? "secondary" : "default"}>
                            {t.trialKind === "FREE" ? "Free" : "Paid"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {t.trialKind === "PAID" && t.price ? (
                            <span className="flex items-center gap-1">
                              £{t.price}
                              {t.paymentLink && <span className="text-[10px] text-blue-500" title={t.paymentLink}>🔗</span>}
                            </span>
                          ) : "—"}
                        </TableCell>
                        <TableCell>
                          {t.durationMode === "ONE_CLASS" ? "One Class" :
                           t.durationMode === "DAYS" ? `${t.durationValue} Days` :
                           `${t.durationValue} Classes`}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingTrialType(t);
                                setNewTrialType({
                                  name: t.name,
                                  trialKind: t.trialKind || "FREE",
                                  price: t.price || "",
                                  paymentLink: t.paymentLink || "",
                                  durationMode: t.durationMode || "ONE_CLASS",
                                  durationValue: t.durationValue || 0,
                                });
                                setShowAddTrialTypeDialog(true);
                              }}
                              data-testid={`button-edit-trial-type-${t.id}`}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => deleteTrialTypeMutation.mutate(t.id)}
                              data-testid={`button-delete-trial-type-${t.id}`}
                            >
                              Remove
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Prospect Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Prospect</DialogTitle>
            <DialogDescription>Enter the prospect's details below.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>First Name *</Label>
                <Input value={addForm.firstName} onChange={e => setAddForm(f => ({ ...f, firstName: e.target.value }))} data-testid="input-add-first-name" />
              </div>
              <div>
                <Label>Last Name *</Label>
                <Input value={addForm.lastName} onChange={e => setAddForm(f => ({ ...f, lastName: e.target.value }))} data-testid="input-add-last-name" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Phone</Label>
                <Input value={addForm.phone} onChange={e => setAddForm(f => ({ ...f, phone: e.target.value }))} data-testid="input-add-phone" />
              </div>
              <div>
                <Label>Email</Label>
                <Input value={addForm.email} onChange={e => setAddForm(f => ({ ...f, email: e.target.value }))} data-testid="input-add-email" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Age Group</Label>
                <Select value={addForm.ageGroup} onValueChange={v => setAddForm(f => ({ ...f, ageGroup: v }))}>
                  <SelectTrigger data-testid="select-add-age-group"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {AGE_GROUPS.map(g => <SelectItem key={g} value={g}>{g.charAt(0) + g.slice(1).toLowerCase()}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Lead Source</Label>
                <Select value={addForm.leadSource} onValueChange={v => setAddForm(f => ({ ...f, leadSource: v }))}>
                  <SelectTrigger data-testid="select-add-lead-source"><SelectValue placeholder="Select source" /></SelectTrigger>
                  <SelectContent>
                    {LEAD_SOURCES.map(s => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {addForm.ageGroup !== "ADULTS" && (
              <div>
                <Label>Guardian Name</Label>
                <Input value={addForm.guardianName} onChange={e => setAddForm(f => ({ ...f, guardianName: e.target.value }))} data-testid="input-add-guardian-name" />
              </div>
            )}
            <div>
              <Label>Notes</Label>
              <Textarea value={addForm.notes} onChange={e => setAddForm(f => ({ ...f, notes: e.target.value }))} data-testid="input-add-notes" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending} data-testid="button-submit-add-prospect">
              {createMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Prospect Detail Dialog */}
      <Dialog open={showDetailDialog} onOpenChange={v => { setShowDetailDialog(v); if (!v) setSelectedProspect(null); }}>
        <DialogContent className="max-w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedProspect ? `${selectedProspect.firstName} ${selectedProspect.lastName}` : "Prospect Details"}
            </DialogTitle>
            <DialogDescription>View and manage prospect information.</DialogDescription>
          </DialogHeader>
          {selectedProspect && (
            <div className="space-y-6">
              {/* Info Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">Details</h3>
                  <Button variant="outline" size="sm" onClick={() => setIsEditing(!isEditing)} data-testid="button-toggle-edit">
                    <Edit className="w-4 h-4 mr-1" /> {isEditing ? "Cancel" : "Edit"}
                  </Button>
                </div>
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>First Name</Label>
                        <Input value={editForm.firstName} onChange={e => setEditForm(f => ({ ...f, firstName: e.target.value }))} data-testid="input-edit-first-name" />
                      </div>
                      <div>
                        <Label>Last Name</Label>
                        <Input value={editForm.lastName} onChange={e => setEditForm(f => ({ ...f, lastName: e.target.value }))} data-testid="input-edit-last-name" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>Phone</Label>
                        <Input value={editForm.phone} onChange={e => setEditForm(f => ({ ...f, phone: e.target.value }))} data-testid="input-edit-phone" />
                      </div>
                      <div>
                        <Label>Email</Label>
                        <Input value={editForm.email} onChange={e => setEditForm(f => ({ ...f, email: e.target.value }))} data-testid="input-edit-email" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>Age Group</Label>
                        <Select value={editForm.ageGroup} onValueChange={v => setEditForm(f => ({ ...f, ageGroup: v }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {AGE_GROUPS.map(g => <SelectItem key={g} value={g}>{g.charAt(0) + g.slice(1).toLowerCase()}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>Lead Source</Label>
                        <Select value={editForm.leadSource} onValueChange={v => setEditForm(f => ({ ...f, leadSource: v }))}>
                          <SelectTrigger><SelectValue placeholder="Select source" /></SelectTrigger>
                          <SelectContent>
                            {LEAD_SOURCES.map(s => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    {editForm.ageGroup !== "ADULTS" && (
                      <div>
                        <Label>Guardian Name</Label>
                        <Input value={editForm.guardianName} onChange={e => setEditForm(f => ({ ...f, guardianName: e.target.value }))} />
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>Stage</Label>
                        <Select value={editForm.stage} onValueChange={v => setEditForm(f => ({ ...f, stage: v }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {sortedStages.map(s => <SelectItem key={s.id} value={s.key}>{s.label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>Status</Label>
                        <Select value={editForm.status} onValueChange={v => setEditForm(f => ({ ...f, status: v }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {STATUSES.map(s => <SelectItem key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>Next Action</Label>
                        <Select value={editForm.nextActionType} onValueChange={v => setEditForm(f => ({ ...f, nextActionType: v }))}>
                          <SelectTrigger data-testid="select-next-action"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="NONE">None</SelectItem>
                            <SelectItem value="CALL">Call</SelectItem>
                            <SelectItem value="EMAIL">Email</SelectItem>
                            <SelectItem value="TEXT">Text</SelectItem>
                            <SelectItem value="FOLLOW_UP">Follow Up</SelectItem>
                            <SelectItem value="BOOK_TRIAL">Book Trial</SelectItem>
                            <SelectItem value="CHASE_PAYMENT">Chase Payment</SelectItem>
                            <SelectItem value="INVITE_BACK">Invite Back</SelectItem>
                            <SelectItem value="OTHER">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>Due Date</Label>
                        <Input type="date" value={editForm.nextActionDueAt} onChange={e => setEditForm(f => ({ ...f, nextActionDueAt: e.target.value }))} />
                      </div>
                    </div>
                    <div>
                      <Label>Notes</Label>
                      <Textarea value={editForm.notes} onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))} data-testid="input-edit-notes" />
                    </div>
                    <Button onClick={handleUpdate} disabled={updateMutation.isPending} data-testid="button-save-prospect">
                      {updateMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Save Changes
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div><span className="text-muted-foreground">Phone:</span> {selectedProspect.phone || "—"}</div>
                    <div><span className="text-muted-foreground">Email:</span> {selectedProspect.email || "—"}</div>
                    <div><span className="text-muted-foreground">Age Group:</span> {selectedProspect.ageGroup}</div>
                    <div><span className="text-muted-foreground">Source:</span> {selectedProspect.leadSource || "—"}</div>
                    {selectedProspect.guardianName && (
                      <div className="col-span-2"><span className="text-muted-foreground">Guardian:</span> {selectedProspect.guardianName}</div>
                    )}
                    <div>
                      <span className="text-muted-foreground">Stage:</span>{" "}
                      <Badge variant={stageBadgeVariant(selectedProspect.stage)}>{selectedProspect.stage?.replace(/_/g, " ")}</Badge>
                    </div>
                    <div><span className="text-muted-foreground">Status:</span> {selectedProspect.status}</div>
                    <div><span className="text-muted-foreground">Next Action:</span> {selectedProspect.nextActionType && selectedProspect.nextActionType !== "NONE" ? selectedProspect.nextActionType.replace(/_/g, " ") : "None"}</div>
                    <div><span className="text-muted-foreground">Due:</span> {selectedProspect.nextActionDueAt ? new Date(selectedProspect.nextActionDueAt).toLocaleDateString("en-GB") : "—"}</div>
                    {selectedProspect.notes && (
                      <div className="col-span-2"><span className="text-muted-foreground">Notes:</span> {selectedProspect.notes}</div>
                    )}
                    <div><span className="text-muted-foreground">Created:</span> {selectedProspect.createdAt ? new Date(selectedProspect.createdAt).toLocaleDateString("en-GB") : "—"}</div>
                  </div>
                )}

                {(selectedProspect as any).source === "budo_pulse" && (
                  <div className="mt-4 p-3 rounded-lg border border-purple-200 bg-purple-50 dark:bg-purple-950/30 dark:border-purple-800" data-testid="section-ghl-booking">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="outline" className="bg-purple-100 text-purple-700 border-purple-300 dark:bg-purple-900 dark:text-purple-300 dark:border-purple-700">Budo Pulse</Badge>
                      {(selectedProspect as any).lastEventType && (
                        <span className="text-xs text-muted-foreground">Last event: {(selectedProspect as any).lastEventType?.replace(/_/g, " ")}</span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      {(selectedProspect as any).trialStartAt && (
                        <div>
                          <span className="text-muted-foreground">Trial:</span>{" "}
                          {new Date((selectedProspect as any).trialStartAt).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </div>
                      )}
                      {(selectedProspect as any).ghlCalendarName && (
                        <div><span className="text-muted-foreground">Calendar:</span> {(selectedProspect as any).ghlCalendarName}</div>
                      )}
                      {(selectedProspect as any).programme && (
                        <div><span className="text-muted-foreground">Programme:</span> {(selectedProspect as any).programme}</div>
                      )}
                      {(selectedProspect as any).lastEventAt && (
                        <div><span className="text-muted-foreground">Last sync:</span> {new Date((selectedProspect as any).lastEventAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-2">
                {selectedProspect.stage !== "CONTACTED" && selectedProspect.stage !== "TRIAL_BOOKED" && selectedProspect.stage !== "TRIAL_ATTENDED" && selectedProspect.stage !== "FOLLOW_UP" && selectedProspect.stage !== "ENROLLED" && (
                  <Button variant="outline" onClick={handleMarkContacted} disabled={updateMutation.isPending} data-testid="button-mark-contacted">
                    <PhoneCall className="w-4 h-4 mr-2" /> Contacted
                  </Button>
                )}
                {selectedProspect.stage !== "TRIAL_ATTENDED" && selectedProspect.stage !== "FOLLOW_UP" && selectedProspect.stage !== "ENROLLED" && (
                  <Button variant="outline" onClick={handleMarkTrialAttended} disabled={updateMutation.isPending} data-testid="button-mark-trial-attended">
                    <CheckCircle2 className="w-4 h-4 mr-2" /> Trial Attended
                  </Button>
                )}
                <Button variant="outline" onClick={openBookTrial} data-testid="button-book-trial">
                  <CalendarPlus className="w-4 h-4 mr-2" /> Book Trial
                </Button>
                {selectedProspect.status !== "CONVERTED" && (
                  <Button onClick={openConvert} data-testid="button-convert-to-member">
                    <ArrowRightCircle className="w-4 h-4 mr-2" /> Convert to Member
                  </Button>
                )}
              </div>

              {/* Trial History */}
              <div>
                <h3 className="font-semibold mb-2">Trial History</h3>
                {trialBookings.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No trial bookings yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Class</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Paid</TableHead>
                          <TableHead className="w-[80px]"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {trialBookings.map(tb => {
                          const linkedClass = classes.find(c => c.id === tb.classId);
                          return (
                            <TableRow key={tb.id} data-testid={`row-trial-${tb.id}`}>
                              <TableCell>{tb.startAt ? new Date(tb.startAt + 'T00:00:00').toLocaleDateString("en-GB") : "—"}</TableCell>
                              <TableCell className="text-xs">{linkedClass ? linkedClass.name : "—"}</TableCell>
                              <TableCell><Badge variant="outline">{tb.status}</Badge></TableCell>
                              <TableCell>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {tb.paidStatus === "UNPAID" ? (
                                    <>
                                      <Badge variant="destructive" className="text-[10px] cursor-pointer" onClick={() => {
                                        updateTrialMutation.mutate({ id: tb.id, data: { paidStatus: "PAID" } });
                                      }}>Unpaid{tb.amountPaid ? ` (£${tb.amountPaid})` : ""}</Badge>
                                      {tb.paymentLink && (
                                        <a href={tb.paymentLink} target="_blank" rel="noopener noreferrer" className="text-[10px] text-blue-600 underline hover:text-blue-800" data-testid={`link-payment-${tb.id}`}>
                                          Take Payment
                                        </a>
                                      )}
                                    </>
                                  ) : tb.paidStatus === "PAID" ? (
                                    <Badge variant="default" className="text-[10px] bg-green-600">Paid{tb.amountPaid ? ` (£${tb.amountPaid})` : ""}</Badge>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">Free</span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7"
                                    onClick={() => {
                                      setEditingTrial(tb);
                                      setEditTrialForm({
                                        classId: tb.classId || "",
                                        startAt: tb.startAt || "",
                                        status: tb.status,
                                      });
                                      setShowEditTrialDialog(true);
                                    }}
                                    data-testid={`button-edit-trial-${tb.id}`}
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-destructive hover:text-destructive"
                                    onClick={() => {
                                      if (confirm("Delete this trial booking?")) {
                                        deleteTrialMutation.mutate(tb.id);
                                      }
                                    }}
                                    data-testid={`button-delete-trial-${tb.id}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>

              {/* Outcomes */}
              <div>
                <h3 className="font-semibold mb-2">Outcomes</h3>
                {outcomes.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No outcomes recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {outcomes.map(o => (
                      <div key={o.id} className="flex items-center gap-2 text-sm border rounded-md p-2" data-testid={`outcome-${o.id}`}>
                        <Badge variant="secondary">{o.outcome}</Badge>
                        {o.notes && <span className="text-muted-foreground">{o.notes}</span>}
                        <span className="ml-auto text-xs text-muted-foreground">
                          {o.createdAt ? new Date(o.createdAt).toLocaleDateString("en-GB") : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Book Trial Dialog */}
      <Dialog open={showBookTrialDialog} onOpenChange={setShowBookTrialDialog}>
        <DialogContent className="max-w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Book Trial</DialogTitle>
            <DialogDescription>Schedule a trial session for {selectedProspect?.firstName} {selectedProspect?.lastName}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <Label>Trial Type *</Label>
                <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => setShowAddTrialTypeDialog(true)} data-testid="button-add-trial-type">
                  <Plus className="w-3 h-3 mr-1" /> Add Type
                </Button>
              </div>
              <Select value={bookingForm.trialTypeId} onValueChange={v => setBookingForm(f => ({ ...f, trialTypeId: v }))}>
                <SelectTrigger data-testid="select-trial-type"><SelectValue placeholder="Select trial type" /></SelectTrigger>
                <SelectContent>
                  {trialTypes.map(t => <SelectItem key={t.id} value={t.id}>{t.name} {t.trialKind === "PAID" && t.price ? `(£${t.price})` : "(Free)"}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Class</Label>
              <Select value={bookingForm.classId} onValueChange={v => setBookingForm(f => ({ ...f, classId: v }))}>
                <SelectTrigger data-testid="select-trial-class"><SelectValue placeholder="Select class (optional)" /></SelectTrigger>
                <SelectContent>
                  {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name} ({c.day} {c.time})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Date *</Label>
              <Input type="date" value={bookingForm.startAt} onChange={e => setBookingForm(f => ({ ...f, startAt: e.target.value }))} data-testid="input-trial-date" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBookTrialDialog(false)}>Cancel</Button>
            <Button onClick={handleBookTrial} disabled={bookTrialMutation.isPending} data-testid="button-submit-book-trial">
              {bookTrialMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Book Trial
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Trial Dialog */}
      <Dialog open={showEditTrialDialog} onOpenChange={setShowEditTrialDialog}>
        <DialogContent className="max-w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Trial Booking</DialogTitle>
            <DialogDescription>Update the trial booking details.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Class</Label>
              <Select value={editTrialForm.classId} onValueChange={v => setEditTrialForm(f => ({ ...f, classId: v }))}>
                <SelectTrigger data-testid="select-edit-trial-class"><SelectValue placeholder="Select class (optional)" /></SelectTrigger>
                <SelectContent>
                  {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name} ({c.day} {c.time})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Date *</Label>
              <Input type="date" value={editTrialForm.startAt} onChange={e => setEditTrialForm(f => ({ ...f, startAt: e.target.value }))} data-testid="input-edit-trial-date" />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={editTrialForm.status} onValueChange={v => setEditTrialForm(f => ({ ...f, status: v }))}>
                <SelectTrigger data-testid="select-edit-trial-status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="BOOKED">Booked</SelectItem>
                  <SelectItem value="ATTENDED">Attended</SelectItem>
                  <SelectItem value="NO_SHOW">No Show</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditTrialDialog(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!editingTrial) return;
                updateTrialMutation.mutate({
                  id: editingTrial.id,
                  data: {
                    classId: editTrialForm.classId || null,
                    startAt: editTrialForm.startAt,
                    status: editTrialForm.status,
                  },
                });
              }}
              disabled={updateTrialMutation.isPending}
              data-testid="button-submit-edit-trial"
            >
              {updateTrialMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Convert to Member Dialog */}
      <Dialog open={showConvertDialog} onOpenChange={setShowConvertDialog}>
        <DialogContent className="max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Convert to Member</DialogTitle>
            <DialogDescription>Complete the details to convert {selectedProspect?.firstName} {selectedProspect?.lastName} into a student member.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>First Name</Label>
                <Input value={convertForm.firstName} onChange={e => setConvertForm(f => ({ ...f, firstName: e.target.value }))} data-testid="input-convert-first-name" />
              </div>
              <div>
                <Label>Last Name</Label>
                <Input value={convertForm.lastName} onChange={e => setConvertForm(f => ({ ...f, lastName: e.target.value }))} data-testid="input-convert-last-name" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Email</Label>
                <Input value={convertForm.email} onChange={e => setConvertForm(f => ({ ...f, email: e.target.value }))} data-testid="input-convert-email" />
              </div>
              <div>
                <Label>Phone</Label>
                <Input value={convertForm.phone} onChange={e => setConvertForm(f => ({ ...f, phone: e.target.value }))} data-testid="input-convert-phone" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Enrolment Number *</Label>
                <Input value={convertForm.enrollmentNumber} onChange={e => setConvertForm(f => ({ ...f, enrollmentNumber: e.target.value }))} data-testid="input-convert-enrollment" />
              </div>
              <div>
                <Label>Rank *</Label>
                <Input value={convertForm.rank} onChange={e => setConvertForm(f => ({ ...f, rank: e.target.value }))} data-testid="input-convert-rank" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Belt Colour</Label>
                <Input value={convertForm.beltColor} onChange={e => setConvertForm(f => ({ ...f, beltColor: e.target.value }))} data-testid="input-convert-belt-colour" />
              </div>
              <div>
                <Label>Join Date</Label>
                <Input type="date" value={convertForm.joinDate} onChange={e => setConvertForm(f => ({ ...f, joinDate: e.target.value }))} data-testid="input-convert-join-date" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Country *</Label>
                <Input value={convertForm.country} onChange={e => setConvertForm(f => ({ ...f, country: e.target.value }))} data-testid="input-convert-country" />
              </div>
              <div>
                <Label>School *</Label>
                <Input value={convertForm.school} onChange={e => setConvertForm(f => ({ ...f, school: e.target.value }))} data-testid="input-convert-school" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConvertDialog(false)}>Cancel</Button>
            <Button onClick={handleConvert} disabled={convertMutation.isPending} data-testid="button-submit-convert">
              {convertMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Convert to Member
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Add/Edit Trial Type Dialog */}
      <Dialog open={showAddTrialTypeDialog} onOpenChange={(open) => {
        setShowAddTrialTypeDialog(open);
        if (!open) {
          setEditingTrialType(null);
          setNewTrialType({ name: "", trialKind: "FREE", price: "", paymentLink: "", durationMode: "ONE_CLASS", durationValue: 0 });
        }
      }}>
        <DialogContent className="max-w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingTrialType ? "Edit Trial Type" : "Add Trial Type"}</DialogTitle>
            <DialogDescription>{editingTrialType ? "Update this trial type's details." : "Create a new trial type for booking prospects."}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name *</Label>
              <Input value={newTrialType.name} onChange={e => setNewTrialType(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Free Trial Class" data-testid="input-trial-type-name" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Kind</Label>
                <Select value={newTrialType.trialKind} onValueChange={v => setNewTrialType(f => ({ ...f, trialKind: v }))}>
                  <SelectTrigger data-testid="select-trial-kind"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FREE">Free</SelectItem>
                    <SelectItem value="PAID">Paid</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {newTrialType.trialKind === "PAID" && (
                <div>
                  <Label>Price (£)</Label>
                  <Input type="number" step="0.01" value={newTrialType.price} onChange={e => setNewTrialType(f => ({ ...f, price: e.target.value }))} placeholder="10.00" data-testid="input-trial-type-price" />
                </div>
              )}
            </div>
            {newTrialType.trialKind === "PAID" && (
              <div>
                <Label>Payment Link</Label>
                <Input value={newTrialType.paymentLink} onChange={e => setNewTrialType(f => ({ ...f, paymentLink: e.target.value }))} placeholder="https://pay.stripe.com/..." data-testid="input-trial-type-payment-link" />
                <p className="text-xs text-muted-foreground mt-1">Paste your Stripe, SumUp, or other payment link here</p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Duration Mode</Label>
                <Select value={newTrialType.durationMode} onValueChange={v => setNewTrialType(f => ({ ...f, durationMode: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ONE_CLASS">One Class</SelectItem>
                    <SelectItem value="DAYS">Number of Days</SelectItem>
                    <SelectItem value="CLASSES">Number of Classes</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {newTrialType.durationMode !== "ONE_CLASS" && (
                <div>
                  <Label>{newTrialType.durationMode === "DAYS" ? "Days" : "Classes"}</Label>
                  <Input type="number" value={newTrialType.durationValue} onChange={e => setNewTrialType(f => ({ ...f, durationValue: parseInt(e.target.value) || 0 }))} data-testid="input-trial-type-duration" />
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddTrialTypeDialog(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!newTrialType.name.trim()) {
                  toast({ title: "Name is required", variant: "destructive" });
                  return;
                }
                if (editingTrialType) {
                  updateTrialTypeMutation.mutate({ id: editingTrialType.id, data: newTrialType });
                } else {
                  createTrialTypeMutation.mutate(newTrialType);
                }
              }}
              disabled={createTrialTypeMutation.isPending || updateTrialTypeMutation.isPending}
              data-testid="button-submit-trial-type"
            >
              {(createTrialTypeMutation.isPending || updateTrialTypeMutation.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingTrialType ? "Save Changes" : "Create Trial Type"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showGhlSyncDialog} onOpenChange={(open) => {
        setShowGhlSyncDialog(open);
        if (!open) { setGhlSelectedTags(new Set()); setGhlTagInput(""); setGhlSyncAll(true); setGhlSyncStage("NEW_LEAD"); setGhlTestResult(null); setGhlShowKeyUpdate(false); setGhlNewKey(""); }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Pull Prospects from GoHighLevel</DialogTitle>
            <DialogDescription>Import contacts from GHL into your prospects pipeline.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={ghlTesting}
                onClick={async () => {
                  setGhlTesting(true);
                  setGhlTestResult(null);
                  try {
                    const res = await apiRequest("GET", "/api/ghl/test-connection");
                    const data = await res.json();
                    setGhlTestResult(data);
                  } catch (err: any) {
                    setGhlTestResult({ ok: false, error: err.message });
                  }
                  setGhlTesting(false);
                }}
                data-testid="button-ghl-test"
              >
                {ghlTesting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-1" />}
                Test Connection
              </Button>
              {ghlTestResult && (
                <Badge className={ghlTestResult.ok ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                  {ghlTestResult.ok ? "Connected" : "Failed"}
                </Badge>
              )}
            </div>
            {ghlTestResult && !ghlTestResult.ok && (
              <div className="p-3 rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/30 text-sm space-y-2">
                <p className="font-medium text-red-700">Connection failed — API key rejected by GoHighLevel</p>
                <p className="text-xs text-muted-foreground">The stored key may have expired. Paste a fresh key below to update it.</p>
                {!ghlShowKeyUpdate ? (
                  <Button variant="outline" size="sm" onClick={() => setGhlShowKeyUpdate(true)} data-testid="button-show-update-key">
                    <Key className="w-3 h-3 mr-1" /> Update API Key
                  </Button>
                ) : (
                  <div className="space-y-2">
                    <Input
                      type="password"
                      value={ghlNewKey}
                      onChange={(e) => setGhlNewKey(e.target.value)}
                      placeholder="Paste your GHL API key or Private Integration Token..."
                      data-testid="input-ghl-new-key"
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={!ghlNewKey.trim() || ghlUpdatingKey}
                        onClick={async () => {
                          setGhlUpdatingKey(true);
                          try {
                            await apiRequest("PATCH", "/api/ghl/update-key", { apiKey: ghlNewKey.trim() });
                            setGhlNewKey("");
                            setGhlShowKeyUpdate(false);
                            setGhlTestResult(null);
                            toast({ title: "API key updated", description: "Hit Test Connection to verify it works." });
                          } catch (err: any) {
                            toast({ title: "Error", description: err.message, variant: "destructive" });
                          }
                          setGhlUpdatingKey(false);
                        }}
                        data-testid="button-save-ghl-key"
                      >
                        {ghlUpdatingKey ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : null}
                        Save Key
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => { setGhlShowKeyUpdate(false); setGhlNewKey(""); }}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
            {ghlTestResult && ghlTestResult.ok && (
              <div className="p-3 rounded-lg border border-green-200 bg-green-50 dark:bg-green-950/30 text-sm">
                <p className="font-medium text-green-700">GHL connection working</p>
                {ghlTestResult.attempts?.filter((a: any) => a.ok).map((a: any, i: number) => (
                  <p key={i} className="text-xs text-green-600">{a.endpoint}: {a.body}</p>
                ))}
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ghl-sync-all"
                  checked={ghlSyncAll}
                  onCheckedChange={(checked) => {
                    setGhlSyncAll(!!checked);
                    if (checked) setGhlSelectedTags(new Set());
                  }}
                  data-testid="checkbox-ghl-sync-all"
                />
                <Label htmlFor="ghl-sync-all" className="cursor-pointer font-medium">Sync all contacts</Label>
              </div>

              {!ghlSyncAll && (
                <div className="space-y-2 pl-6">
                  <Label className="text-sm">Filter by tags from GoHighLevel</Label>
                  <div className="flex gap-2">
                    <Input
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
                      placeholder="Type any tag (e.g. ladies, kickboxing)..."
                      data-testid="input-ghl-tag"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!ghlTagInput.trim()}
                      onClick={() => {
                        if (ghlTagInput.trim()) {
                          const next = new Set(ghlSelectedTags);
                          next.add(ghlTagInput.trim());
                          setGhlSelectedTags(next);
                          setGhlTagInput("");
                        }
                      }}
                      data-testid="button-add-ghl-tag"
                    >
                      Add
                    </Button>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={ghlTagsLoading}
                      onClick={async () => {
                        setGhlTagsLoading(true);
                        try {
                          const res = await fetch("/api/ghl/tags", { credentials: "include" });
                          if (!res.ok) {
                            const err = await res.json().catch(() => ({}));
                            toast({ title: "Couldn't load tags", description: err.message || "Check your GoHighLevel connection in Settings.", variant: "destructive" });
                            return;
                          }
                          const data = await res.json();
                          setGhlAvailableTags(Array.isArray(data) ? data.map((t: any) => t.name).sort() : []);
                        } catch (e: any) {
                          toast({ title: "Couldn't load tags", description: e?.message || "Network error", variant: "destructive" });
                        } finally {
                          setGhlTagsLoading(false);
                        }
                      }}
                      data-testid="button-load-ghl-tags"
                    >
                      {ghlTagsLoading ? "Loading..." : ghlAvailableTags.length > 0 ? "Reload my GHL tags" : "Load my GHL tags"}
                    </Button>
                    {ghlAvailableTags.length > 0 && (
                      <span className="text-xs text-muted-foreground">{ghlAvailableTags.length} tag{ghlAvailableTags.length === 1 ? "" : "s"} found — click to add</span>
                    )}
                  </div>
                  {ghlAvailableTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto border rounded-md p-2 bg-muted/30">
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
                            data-testid={`badge-available-tag-${tag}`}
                          >
                            {tag}
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                  {ghlSelectedTags.size > 0 && (
                    <div>
                      <p className="text-xs font-medium mb-1">Selected:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {Array.from(ghlSelectedTags).map((tag) => (
                          <Badge key={tag} variant="secondary" className="gap-1 cursor-pointer" onClick={() => {
                            const next = new Set(ghlSelectedTags);
                            next.delete(tag);
                            setGhlSelectedTags(next);
                          }}>
                            {tag}
                            <X className="w-3 h-3" />
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {ghlSelectedTags.size === 0 && (
                    <p className="text-xs text-muted-foreground">Type a tag (any name from your GHL — including "ladies" or "kickboxing"), or click "Load my GHL tags" to pick from a list.</p>
                  )}
                </div>
              )}
            </div>

            <div>
              <Label>Import as Stage</Label>
              <Select value={ghlSyncStage} onValueChange={setGhlSyncStage}>
                <SelectTrigger data-testid="select-ghl-stage">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NEW_LEAD">New Lead</SelectItem>
                  <SelectItem value="CONTACTED">Contacted</SelectItem>
                  <SelectItem value="TRIAL_BOOKED">Trial Booked</SelectItem>
                  <SelectItem value="TRIAL_ATTENDED">Trial Attended</SelectItem>
                  <SelectItem value="FOLLOW_UP">Follow Up</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowGhlSyncDialog(false)}>Cancel</Button>
            <Button
              disabled={(!ghlSyncAll && ghlSelectedTags.size === 0) || ghlSyncMutation.isPending}
              onClick={() => ghlSyncMutation.mutate({
                selectedTags: ghlSyncAll ? [] : Array.from(ghlSelectedTags),
                stage: ghlSyncStage,
              })}
              data-testid="button-ghl-sync-submit"
            >
              {ghlSyncMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {ghlSyncAll ? "Pull All Contacts" : "Pull Filtered Contacts"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={showDeleteExternalDialog} onOpenChange={setShowDeleteExternalDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete All GHL Prospects</DialogTitle>
            <DialogDescription>
              This will permanently remove all prospects imported from GoHighLevel. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowDeleteExternalDialog(false)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={bulkDeleting}
              onClick={async () => {
                setBulkDeleting(true);
                try {
                  await apiRequest("DELETE", "/api/prospects/by-source/GO_HIGH_LEVEL");
                  await apiRequest("DELETE", "/api/prospects/by-source/GHL_APPOINTMENT");
                  toast({ title: "Deleted", description: "All GoHighLevel prospects have been removed." });
                  setShowDeleteExternalDialog(false);
                  setSelectedIds(new Set());
                  qc.invalidateQueries({ queryKey: ["/api/prospects"] });
                } catch (err: any) {
                  toast({ title: "Error", description: err.message, variant: "destructive" });
                }
                setBulkDeleting(false);
              }}
              data-testid="button-confirm-delete-all-ghl"
            >
              {bulkDeleting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Trash2 className="w-4 h-4 mr-1" />}
              Delete All
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
