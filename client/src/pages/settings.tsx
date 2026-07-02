import { useQuery, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES } from "@/i18n";
import { Belt, Location, LocationSchedule } from "@/lib/mock-data";
import { awardTypesApi, awardSettingsApi, programmesApi, programmeSectionsApi, paymentLinksApi, starLevelsApi, starRewardsApi, beltRequirementsApi, beltRanksApi, stylesApi, beltSystemsApi, type AwardType, type AwardSettings, type Programme, type ProgrammeSection, type PaymentLink, type StarLevel, type StarReward, type BeltRequirement, type BeltRank, type Style, type BeltSystem } from "@/lib/api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, MapPin, Edit, X, Clock, Image as ImageIcon, CreditCard, Building2, Users, CheckCircle2, AlertCircle, Loader2, ExternalLink, Eye, EyeOff, GripVertical, Award, Star, ChevronDown, ChevronRight, CalendarDays, Copy, RefreshCw, Link2, ArrowUp, ArrowDown, Zap, ArrowLeft, Smartphone, Send, RotateCw, Globe, Ban, UserCheck, Mail, Upload, Handshake, Palette, Sun, Moon, RotateCcw, Type } from "lucide-react";
import { applyBrandingToDOM, hexToHSL, getContrastColor } from "@/hooks/use-branding";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BeltBadge } from "@/components/belt-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useStore } from "@/lib/store";
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent, DragOverEvent, useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface IntegrationSetting {
  id?: string;
  provider: string;
  apiKey: string | null;
  secretKey: string | null;
  webhookSecret: string | null;
  isEnabled: boolean;
  isConfigured: boolean;
  lastTestedAt: string | null;
  metadata?: string | null;
}

function SortableBeltRow({ belt, onEdit, onDelete }: { belt: Belt; onEdit: (belt: Belt) => void; onDelete: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: belt.id });
  
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <TableRow ref={setNodeRef} style={style} className={isDragging ? "bg-muted" : ""}>
      <TableCell className="w-10">
        <button {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing p-1 hover:bg-secondary rounded">
          <GripVertical className="w-4 h-4 text-muted-foreground" />
        </button>
      </TableCell>
      <TableCell className="font-medium">{belt.name}</TableCell>
      <TableCell>
        <BeltBadge color={belt.color} secondaryColor={belt.secondaryColor} beltDisplayType={belt.beltDisplayType} stripe={belt.stripe} stripeCount={belt.stripeCount || 0} endStripeColor={belt.endStripeColor} className="px-6 py-2" />
      </TableCell>
      <TableCell className="text-right">
        <Button 
          variant="ghost" 
          size="icon" 
          className="text-muted-foreground hover:text-primary"
          onClick={() => onEdit(belt)}
        >
          <Edit className="w-4 h-4" />
        </Button>
        <Button 
          variant="ghost" 
          size="icon" 
          className="text-muted-foreground hover:text-destructive"
          onClick={() => onDelete(belt.id)}
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </TableCell>
    </TableRow>
  );
}

function ProspectsSettingsTab() {
  const { toast } = useToast();
  const [showAddTrialType, setShowAddTrialType] = useState(false);
  const [showAddStage, setShowAddStage] = useState(false);
  const [editingTrialType, setEditingTrialType] = useState<any>(null);
  const [editingStage, setEditingStage] = useState<any>(null);

  const [ttName, setTtName] = useState("");
  const [ttKind, setTtKind] = useState("FREE");
  const [ttPrice, setTtPrice] = useState("");
  const [ttDurationMode, setTtDurationMode] = useState("ONE_CLASS");
  const [ttDurationValue, setTtDurationValue] = useState(0);

  const [stageKey, setStageKey] = useState("");
  const [stageLabel, setStageLabel] = useState("");

  const { data: trialTypes = [], isLoading: loadingTT, refetch: refetchTT } = useQuery<any[]>({
    queryKey: ["/api/trial-types"],
  });

  const { data: pipelineStages = [], isLoading: loadingStages, refetch: refetchStages } = useQuery<any[]>({
    queryKey: ["/api/pipeline-stages"],
  });

  const resetTrialTypeForm = () => {
    setTtName(""); setTtKind("FREE"); setTtPrice(""); setTtDurationMode("ONE_CLASS"); setTtDurationValue(0);
    setEditingTrialType(null);
  };

  const resetStageForm = () => {
    setStageKey(""); setStageLabel("");
    setEditingStage(null);
  };

  const handleSaveTrialType = async () => {
    if (!ttName.trim()) { toast({ title: "Name is required", variant: "destructive" }); return; }
    try {
      const body: any = { name: ttName, trialKind: ttKind, durationMode: ttDurationMode };
      if (ttKind === "PAID") body.price = ttPrice;
      if (ttDurationMode !== "ONE_CLASS") body.durationValue = ttDurationValue;

      if (editingTrialType) {
        await fetch(`/api/trial-types/${editingTrialType.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      } else {
        await fetch("/api/trial-types", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      }
      refetchTT();
      setShowAddTrialType(false);
      resetTrialTypeForm();
      toast({ title: editingTrialType ? "Trial type updated" : "Trial type created" });
    } catch { toast({ title: "Error saving trial type", variant: "destructive" }); }
  };

  const handleDeleteTrialType = async (id: string) => {
    try {
      await fetch(`/api/trial-types/${id}`, { method: "DELETE" });
      refetchTT();
      toast({ title: "Trial type removed" });
    } catch { toast({ title: "Error removing trial type", variant: "destructive" }); }
  };

  const handleSaveStage = async () => {
    if (!stageLabel.trim()) { toast({ title: "Label is required", variant: "destructive" }); return; }
    try {
      const body: any = { label: stageLabel, key: stageKey || stageLabel.toUpperCase().replace(/\s+/g, "_") };
      if (editingStage) {
        await fetch(`/api/pipeline-stages/${editingStage.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      } else {
        body.sortOrder = pipelineStages.length;
        await fetch("/api/pipeline-stages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      }
      refetchStages();
      setShowAddStage(false);
      resetStageForm();
      toast({ title: editingStage ? "Stage updated" : "Stage created" });
    } catch { toast({ title: "Error saving stage", variant: "destructive" }); }
  };

  const handleDeleteStage = async (id: string) => {
    try {
      await fetch(`/api/pipeline-stages/${id}`, { method: "DELETE" });
      refetchStages();
      toast({ title: "Pipeline stage removed" });
    } catch { toast({ title: "Error removing stage", variant: "destructive" }); }
  };

  const openEditTrialType = (tt: any) => {
    setTtName(tt.name); setTtKind(tt.trialKind); setTtPrice(tt.price || ""); setTtDurationMode(tt.durationMode); setTtDurationValue(tt.durationValue || 0);
    setEditingTrialType(tt);
    setShowAddTrialType(true);
  };

  const openEditStage = (s: any) => {
    setStageKey(s.key); setStageLabel(s.label);
    setEditingStage(s);
    setShowAddStage(true);
  };

  return (
    <div className="space-y-6">
      {/* Trial Types */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Trial Types</CardTitle>
              <CardDescription>Configure the types of trials you offer to prospective students.</CardDescription>
            </div>
            <Button size="sm" onClick={() => { resetTrialTypeForm(); setShowAddTrialType(true); }} data-testid="button-add-trial-type-settings">
              <Plus className="w-4 h-4 mr-2" /> Add Trial Type
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loadingTT ? (
            <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
          ) : trialTypes.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No trial types configured. Click "Add Trial Type" to create one.</p>
          ) : (
            <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Kind</TableHead>
                  <TableHead className="hidden sm:table-cell">Price</TableHead>
                  <TableHead className="hidden sm:table-cell">Duration</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {trialTypes.map((t: any) => (
                  <TableRow key={t.id} data-testid={`settings-row-trial-type-${t.id}`}>
                    <TableCell className="font-medium">{t.name}</TableCell>
                    <TableCell>
                      <Badge variant={t.trialKind === "FREE" ? "secondary" : "default"}>
                        {t.trialKind === "FREE" ? "Free" : "Paid"}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{t.trialKind === "PAID" && t.price ? `£${t.price}` : "—"}</TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {t.durationMode === "ONE_CLASS" ? "One Class" :
                       t.durationMode === "DAYS" ? `${t.durationValue} Days` :
                       `${t.durationValue} Classes`}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEditTrialType(t)} data-testid={`button-edit-trial-type-${t.id}`}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDeleteTrialType(t.id)} data-testid={`button-delete-trial-type-${t.id}`}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pipeline Stages */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Pipeline Stages</CardTitle>
              <CardDescription>Customise the stages prospects move through in your pipeline.</CardDescription>
            </div>
            <Button size="sm" onClick={() => { resetStageForm(); setShowAddStage(true); }} data-testid="button-add-stage-settings">
              <Plus className="w-4 h-4 mr-2" /> Add Stage
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loadingStages ? (
            <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
          ) : pipelineStages.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No pipeline stages configured yet.</p>
          ) : (
            <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Label</TableHead>
                  <TableHead className="hidden sm:table-cell">Key</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...pipelineStages].sort((a: any, b: any) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).map((s: any, idx: number) => (
                  <TableRow key={s.id} data-testid={`settings-row-stage-${s.id}`}>
                    <TableCell className="text-muted-foreground">{idx + 1}</TableCell>
                    <TableCell className="font-medium">{s.label}</TableCell>
                    <TableCell className="hidden sm:table-cell"><Badge variant="outline">{s.key}</Badge></TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEditStage(s)} data-testid={`button-edit-stage-${s.id}`}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDeleteStage(s.id)} data-testid={`button-delete-stage-${s.id}`}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Lead Sources Reference */}
      <Card>
        <CardHeader>
          <CardTitle>Lead Sources</CardTitle>
          <CardDescription>These are the available lead source options when adding a prospect.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {["Walk-in", "Website", "Social Media", "Referral", "Advert", "Other"].map(s => (
              <Badge key={s} variant="outline" className="text-sm py-1 px-3">{s}</Badge>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3">Lead sources are system-defined. Contact support if you need custom sources.</p>
        </CardContent>
      </Card>

      {/* Add/Edit Trial Type Dialog */}
      <Dialog open={showAddTrialType} onOpenChange={v => { if (!v) resetTrialTypeForm(); setShowAddTrialType(v); }}>
        <DialogContent className="max-w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingTrialType ? "Edit Trial Type" : "Add Trial Type"}</DialogTitle>
            <DialogDescription>
              {editingTrialType ? "Update this trial type's details." : "Create a new trial type for booking prospects."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name *</Label>
              <Input value={ttName} onChange={e => setTtName(e.target.value)} placeholder="e.g. Free Trial Class" data-testid="input-tt-name" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Kind</Label>
                <Select value={ttKind} onValueChange={setTtKind}>
                  <SelectTrigger data-testid="select-tt-kind"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FREE">Free</SelectItem>
                    <SelectItem value="PAID">Paid</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {ttKind === "PAID" && (
                <div>
                  <Label>Price (£)</Label>
                  <Input type="number" step="0.01" value={ttPrice} onChange={e => setTtPrice(e.target.value)} placeholder="10.00" data-testid="input-tt-price" />
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Duration Mode</Label>
                <Select value={ttDurationMode} onValueChange={setTtDurationMode}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ONE_CLASS">One Class</SelectItem>
                    <SelectItem value="DAYS">Number of Days</SelectItem>
                    <SelectItem value="CLASSES">Number of Classes</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {ttDurationMode !== "ONE_CLASS" && (
                <div>
                  <Label>{ttDurationMode === "DAYS" ? "Days" : "Classes"}</Label>
                  <Input type="number" value={ttDurationValue} onChange={e => setTtDurationValue(parseInt(e.target.value) || 0)} data-testid="input-tt-duration" />
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowAddTrialType(false); resetTrialTypeForm(); }}>Cancel</Button>
            <Button onClick={handleSaveTrialType} data-testid="button-save-trial-type">
              {editingTrialType ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add/Edit Pipeline Stage Dialog */}
      <Dialog open={showAddStage} onOpenChange={v => { if (!v) resetStageForm(); setShowAddStage(v); }}>
        <DialogContent className="max-w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingStage ? "Edit Pipeline Stage" : "Add Pipeline Stage"}</DialogTitle>
            <DialogDescription>
              {editingStage ? "Update this pipeline stage." : "Add a new stage to your prospect pipeline."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Label *</Label>
              <Input value={stageLabel} onChange={e => setStageLabel(e.target.value)} placeholder="e.g. Follow-Up" data-testid="input-stage-label" />
            </div>
            <div>
              <Label>Key</Label>
              <Input value={stageKey || stageLabel.toUpperCase().replace(/\s+/g, "_")} onChange={e => setStageKey(e.target.value)} placeholder="Auto-generated from label" data-testid="input-stage-key" />
              <p className="text-xs text-muted-foreground mt-1">Used internally. Auto-generated from label if left empty.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowAddStage(false); resetStageForm(); }}>Cancel</Button>
            <Button onClick={handleSaveStage} data-testid="button-save-stage">
              {editingStage ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function GhlAppointmentSyncCard() {
  const { toast } = useToast();
  const [ghlSettings, setGhlSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ghlLocationId: "", inboundWebhookSecret: "", isEnabled: true, studentSyncTags: "" });
  const [calendarMappings, setCalendarMappings] = useState<any[]>([]);
  const [newMapping, setNewMapping] = useState({ ghlCalendarId: "", ghlCalendarName: "", programmeName: "" });
  const [webhookLogs, setWebhookLogs] = useState<any[]>([]);
  const [showLogs, setShowLogs] = useState(false);
  const [showSetup, setShowSetup] = useState(false);

  useEffect(() => {
    fetch("/api/integrations/ghl", { credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) {
          setGhlSettings(data);
          setForm({ ghlLocationId: data.ghlLocationId || "", inboundWebhookSecret: data.inboundWebhookSecret || "", isEnabled: !!data.isEnabled, studentSyncTags: data.studentSyncTags || "" });
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));

    fetch("/api/integrations/ghl/calendar-map", { credentials: "include" })
      .then(r => r.ok ? r.json() : [])
      .then(setCalendarMappings)
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const r = await fetch("/api/integrations/ghl", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      if (r.ok) {
        const data = await r.json();
        setGhlSettings(data);
        toast({ title: "Saved", description: "GHL appointment sync settings updated" });
      }
    } catch (e) {
      toast({ title: "Error", description: "Failed to save settings", variant: "destructive" });
    }
    setSaving(false);
  };

  const handleAddMapping = async () => {
    if (!newMapping.programmeName) return;
    try {
      const r = await fetch("/api/integrations/ghl/calendar-map", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(newMapping),
      });
      if (r.ok) {
        const created = await r.json();
        setCalendarMappings(prev => [...prev, created]);
        setNewMapping({ ghlCalendarId: "", ghlCalendarName: "", programmeName: "" });
        toast({ title: "Mapping added" });
      }
    } catch (e) {
      toast({ title: "Error", variant: "destructive" });
    }
  };

  const handleDeleteMapping = async (id: string) => {
    try {
      await fetch(`/api/integrations/ghl/calendar-map/${id}`, { method: "DELETE", credentials: "include" });
      setCalendarMappings(prev => prev.filter(m => m.id !== id));
    } catch (e) {}
  };

  const loadLogs = async () => {
    try {
      const r = await fetch("/api/integrations/ghl/webhook-logs", { credentials: "include" });
      if (r.ok) setWebhookLogs(await r.json());
    } catch (e) {}
    setShowLogs(true);
  };

  const generateSecret = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let result = "";
    for (let i = 0; i < 32; i++) result += chars.charAt(Math.floor(Math.random() * chars.length));
    setForm(f => ({ ...f, inboundWebhookSecret: result }));
  };

  if (loading) return null;

  const webhookUrl = `${window.location.origin}/api/integrations/ghl/appointment-event`;
  const newStudentWebhookUrl = `${window.location.origin}/api/integrations/ghl/new-student`;

  return (
    <>
      <Card data-testid="card-integration-ghl-appointments">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-orange-100 dark:bg-orange-950 flex items-center justify-center">
                <Zap className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <CardTitle className="text-lg">GHL Appointment Sync</CardTitle>
                <CardDescription>Auto-create prospects when appointments are booked in GoHighLevel</CardDescription>
              </div>
            </div>
            <Switch
              checked={form.isEnabled}
              onCheckedChange={v => setForm(f => ({ ...f, isEnabled: v }))}
              data-testid="switch-ghl-appt-enabled"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            <div>
              <Label>GHL Location ID</Label>
              <Input
                value={form.ghlLocationId}
                onChange={e => setForm(f => ({ ...f, ghlLocationId: e.target.value }))}
                placeholder="Your GHL Location ID"
                data-testid="input-ghl-location-id"
              />
            </div>
            <div>
              <Label>Webhook Secret</Label>
              <div className="flex gap-2">
                <Input
                  value={form.inboundWebhookSecret}
                  onChange={e => setForm(f => ({ ...f, inboundWebhookSecret: e.target.value }))}
                  placeholder="Shared secret for webhook authentication"
                  data-testid="input-ghl-webhook-secret"
                />
                <Button variant="outline" size="sm" onClick={generateSecret} data-testid="button-generate-secret">
                  Generate
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">Use this secret as the X-AP-SECRET header in your GHL workflows</p>
            </div>
            <div>
              <Label>Student Auto-Create Tags</Label>
              <Input
                value={form.studentSyncTags}
                onChange={e => setForm(f => ({ ...f, studentSyncTags: e.target.value }))}
                placeholder="e.g. student, member (comma-separated)"
                data-testid="input-ghl-student-sync-tags"
              />
              <p className="text-xs text-muted-foreground mt-1">
                When a GHL contact with one of these tags is created (or tagged), they're instantly added as a student — duplicates are automatically skipped. Leave empty to disable auto-create.
              </p>
            </div>
          </div>

          {form.ghlLocationId && form.inboundWebhookSecret && (
            <div className="p-4 rounded-lg border-2 border-green-200 bg-green-50 dark:bg-green-950/30 dark:border-green-800 space-y-3">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                Copy These Into Your GHL Workflow
              </h4>
              <div>
                <Label className="text-xs text-muted-foreground">Webhook URL</Label>
                <div className="flex gap-2 mt-1">
                  <Input readOnly value={webhookUrl} className="font-mono text-xs bg-background" data-testid="input-ghl-webhook-url" />
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-shrink-0"
                    onClick={() => { navigator.clipboard.writeText(webhookUrl); toast({ title: "Copied!", description: "Webhook URL copied to clipboard" }); }}
                    data-testid="button-copy-webhook-url"
                  >
                    <Copy className="w-3.5 h-3.5 mr-1" /> Copy
                  </Button>
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Header (add as Custom Header in GHL)</Label>
                <div className="flex gap-2 mt-1">
                  <Input readOnly value={`X-AP-SECRET: ${form.inboundWebhookSecret}`} className="font-mono text-xs bg-background" data-testid="input-ghl-header-value" />
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-shrink-0"
                    onClick={() => { navigator.clipboard.writeText(form.inboundWebhookSecret); toast({ title: "Copied!", description: "Webhook secret copied to clipboard" }); }}
                    data-testid="button-copy-webhook-secret"
                  >
                    <Copy className="w-3.5 h-3.5 mr-1" /> Copy
                  </Button>
                </div>
              </div>
              {form.studentSyncTags.trim() && (
                <div>
                  <Label className="text-xs text-muted-foreground">New Student Webhook URL (for tag-based auto-create)</Label>
                  <div className="flex gap-2 mt-1">
                    <Input readOnly value={newStudentWebhookUrl} className="font-mono text-xs bg-background" data-testid="input-ghl-new-student-webhook-url" />
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-shrink-0"
                      onClick={() => { navigator.clipboard.writeText(newStudentWebhookUrl); toast({ title: "Copied!", description: "New student webhook URL copied to clipboard" }); }}
                      data-testid="button-copy-new-student-webhook-url"
                    >
                      <Copy className="w-3.5 h-3.5 mr-1" /> Copy
                    </Button>
                  </div>
                </div>
              )}
              <p className="text-xs text-muted-foreground">Paste the URL and header into each GHL workflow action (Appointment Booked, Cancelled, No Show{form.studentSyncTags.trim() ? ", and Tag Added for student auto-create" : ""}).</p>
            </div>
          )}

          <div className="pt-2 border-t space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium">Calendar → Programme Mapping</h4>
              <Badge variant="secondary" className="text-xs">{calendarMappings.length} mapped</Badge>
            </div>
            <p className="text-xs text-muted-foreground">Map each GHL calendar name to a programme. Add as many as you need — one row per calendar.</p>

            {calendarMappings.length > 0 && (
              <div className="space-y-1.5 p-2 rounded-lg border bg-muted/20">
                {calendarMappings.map(m => (
                  <div key={m.id} className="flex items-center justify-between py-2 px-3 rounded-md border bg-background text-sm" data-testid={`mapping-row-${m.id}`}>
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <span className="truncate">{m.ghlCalendarName || m.ghlCalendarId}</span>
                      <ChevronRight className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                      <strong className="truncate">{m.programmeName}</strong>
                    </div>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0 ml-2 flex-shrink-0 text-muted-foreground hover:text-destructive" onClick={() => handleDeleteMapping(m.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <Label className="text-xs text-muted-foreground">GHL Calendar Name</Label>
                <Input
                  value={newMapping.ghlCalendarName}
                  onChange={e => setNewMapping(m => ({ ...m, ghlCalendarName: e.target.value }))}
                  placeholder="e.g. Childs - Sedgeford Pre Assessment"
                  data-testid="input-ghl-calendar-name"
                />
              </div>
              <div className="flex-1">
                <Label className="text-xs text-muted-foreground">Programme Name</Label>
                <Input
                  value={newMapping.programmeName}
                  onChange={e => setNewMapping(m => ({ ...m, programmeName: e.target.value }))}
                  placeholder="e.g. Pre Assessment"
                  data-testid="input-ghl-programme-name"
                />
              </div>
              <Button variant="outline" onClick={handleAddMapping} disabled={!newMapping.ghlCalendarName || !newMapping.programmeName} className="flex-shrink-0" data-testid="button-add-mapping">
                <Plus className="w-4 h-4 mr-1" /> Add
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setShowSetup(!showSetup)} data-testid="button-ghl-setup-guide">
              {showSetup ? "Hide" : "Show"} Setup Guide
            </Button>
            <Button variant="outline" size="sm" onClick={loadLogs} data-testid="button-ghl-webhook-logs">
              Webhook Logs
            </Button>
          </div>

          {showSetup && (
            <div className="p-3 rounded-lg border bg-muted/30 text-sm space-y-2">
              <h4 className="font-semibold">GHL Workflow Setup</h4>
              <p>Create 3 workflows in GoHighLevel with these triggers and webhook actions:</p>
              <div className="space-y-2 text-xs">
                <div className="p-2 rounded border bg-background">
                  <strong>1. Appointment Booked</strong>
                  <p>Trigger: Calendar → Appointment Booked</p>
                  <p>Action: Webhook (POST) → <code className="bg-muted px-1 rounded break-all">{webhookUrl}</code></p>
                </div>
                <div className="p-2 rounded border bg-background">
                  <strong>2. Appointment Cancelled</strong>
                  <p>Trigger: Calendar → Appointment Cancelled</p>
                  <p>Action: Webhook (POST) → same URL</p>
                </div>
                <div className="p-2 rounded border bg-background">
                  <strong>3. Appointment No Show</strong>
                  <p>Trigger: Calendar → Appointment No Show</p>
                  <p>Action: Webhook (POST) → same URL</p>
                </div>
                <div className="p-2 rounded border bg-background">
                  <strong>4. New Student (tag-based auto-create)</strong>
                  <p>Trigger: Contact → Tag Added (or Contact Created)</p>
                  <p>Action: Webhook (POST) → <code className="bg-muted px-1 rounded break-all">{newStudentWebhookUrl}</code></p>
                  <p className="mt-1">Only contacts whose tags match your "Student Auto-Create Tags" above will be added as students. Duplicates (matched by email, phone, or name) are skipped automatically.</p>
                  <p className="mt-1">JSON Body fields:</p>
                  <pre className="mt-1 whitespace-pre-wrap text-[11px]">{`{
  "location_id": "{{location.id}}",
  "contact_id": "{{contact.id}}",
  "first_name": "{{contact.first_name}}",
  "last_name": "{{contact.last_name}}",
  "email": "{{contact.email}}",
  "phone": "{{contact.phone}}",
  "tags": "{{contact.tags}}"
}`}</pre>
                </div>
              </div>
              <div className="p-2 rounded border bg-background text-xs">
                <strong>Headers:</strong> <code>X-AP-SECRET: {form.inboundWebhookSecret || "your-secret-here"}</code>
              </div>
              <div className="p-2 rounded border bg-background text-xs">
                <strong>JSON Body fields:</strong>
                <pre className="mt-1 whitespace-pre-wrap text-[11px]">{`{
  "event": "appointment_booked",
  "location_id": "{{location.id}}",
  "contact_id": "{{contact.id}}",
  "appointment_id": "{{appointment.id}}",
  "calendar_id": "{{calendar.id}}",
  "calendar_name": "{{calendar.name}}",
  "start_time": "{{appointment.startTime}}",
  "end_time": "{{appointment.endTime}}",
  "first_name": "{{contact.first_name}}",
  "last_name": "{{contact.last_name}}",
  "email": "{{contact.email}}",
  "phone": "{{contact.phone}}"
}`}</pre>
              </div>
            </div>
          )}
        </CardContent>
        <CardFooter className="flex gap-2">
          <Button onClick={handleSave} disabled={saving} data-testid="button-save-ghl-appt">
            {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Save Settings
          </Button>
        </CardFooter>
      </Card>

      <Dialog open={showLogs} onOpenChange={setShowLogs}>
        <DialogContent className="max-w-[95vw] sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Webhook Event Logs</DialogTitle>
            <DialogDescription>Last 50 inbound webhook events from GoHighLevel</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {webhookLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No webhook events received yet</p>
            ) : (
              webhookLogs.map(log => (
                <div key={log.id} className={`p-2 rounded border text-xs ${log.status === "ERROR" ? "border-red-200 bg-red-50 dark:bg-red-950/30 dark:border-red-800" : "border-green-200 bg-green-50 dark:bg-green-950/30 dark:border-green-800"}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant={log.status === "OK" ? "default" : "destructive"} className="text-[10px]">{log.status}</Badge>
                      <span className="font-medium">{log.eventType}</span>
                    </div>
                    <span className="text-muted-foreground">{log.receivedAt ? new Date(log.receivedAt).toLocaleString("en-GB") : ""}</span>
                  </div>
                  {log.appointmentId && <div className="mt-1 text-muted-foreground">Appointment: {log.appointmentId}</div>}
                  {log.errorMessage && <div className="mt-1 text-red-600">{log.errorMessage}</div>}
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function BulkSendAppLink({ appUrl, appEnabled }: { appUrl: string; appEnabled: boolean }) {
  const { toast } = useToast();
  const { data: studentList = [], error: studentsError } = useQuery<any[]>({
    queryKey: ["/api/students"],
    queryFn: async () => {
      const r = await fetch("/api/students");
      if (!r.ok) throw new Error(`Failed to load students (${r.status})`);
      const d = await r.json();
      return Array.isArray(d) ? d : [];
    },
  });

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);

  const studentsWithEmail = useMemo(
    () => studentList.filter((s: any) => s.email && s.email.trim() !== ""),
    [studentList]
  );
  const studentsNoEmail = studentList.length - studentsWithEmail.length;

  const filteredStudents = useMemo(() => {
    return studentsWithEmail.filter((s: any) => {
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (search) {
        const term = search.toLowerCase();
        const fullName = `${s.firstName || ""} ${s.lastName || ""}`.toLowerCase();
        const email = (s.email || "").toLowerCase();
        if (!fullName.includes(term) && !email.includes(term)) return false;
      }
      return true;
    });
  }, [studentsWithEmail, search, statusFilter]);

  const allFilteredSelected =
    filteredStudents.length > 0 && filteredStudents.every((s: any) => selectedIds.has(s.id));

  const toggle = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleAllVisible = () => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredStudents.forEach((s: any) => next.delete(s.id));
      } else {
        filteredStudents.forEach((s: any) => next.add(s.id));
      }
      return next;
    });
  };

  const handleSend = async () => {
    if (selectedIds.size === 0) {
      toast({ title: "No students selected", variant: "destructive" });
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/students/bulk-send-app-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ studentIds: Array.from(selectedIds) }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Failed to send");
      }
      const data = await res.json();
      const parts: string[] = [];
      if (data.sent > 0) parts.push(`${data.sent} sent`);
      if (data.failed > 0) parts.push(`${data.failed} failed`);
      if (data.skippedNoEmail > 0) parts.push(`${data.skippedNoEmail} had no email`);
      toast({
        title: data.sent > 0 ? "App links sent" : "Send completed",
        description: parts.join(" · ") || "No emails sent",
        variant: data.failed > 0 && data.sent === 0 ? "destructive" : undefined,
      });
      if (data.sent > 0) {
        setSelectedIds(new Set());
        setOpen(false);
      }
    } catch (e: any) {
      toast({ title: "Failed", description: e?.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Send className="w-4 h-4" />
              Send App Links to Students
            </CardTitle>
            <CardDescription>Email the student app link to many students at once.</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {!appEnabled || !appUrl ? (
          <div className="flex items-center gap-2 p-3 rounded-md border border-yellow-300 bg-yellow-50 dark:bg-yellow-950/40 text-sm text-yellow-800 dark:text-yellow-200">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>Set up your school slug above and enable the student app first.</span>
          </div>
        ) : (
          <div className="text-xs text-muted-foreground p-2 rounded bg-muted/40 break-all">
            Will send link: <span className="font-mono">{appUrl}</span>
          </div>
        )}
        {studentsError && (
          <div className="flex items-center gap-2 p-3 rounded-md border border-red-300 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>Could not load students. {(studentsError as Error).message}</span>
          </div>
        )}
        {studentsNoEmail > 0 && (
          <p className="text-xs text-muted-foreground">
            {studentsNoEmail} student{studentsNoEmail !== 1 ? "s" : ""} hidden because they have no email address.
          </p>
        )}

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            onClick={() => setOpen(o => !o)}
            disabled={!appEnabled || !appUrl || studentsWithEmail.length === 0}
            data-testid="button-toggle-bulk-send"
          >
            <ChevronDown className={`w-4 h-4 mr-2 transition-transform ${open ? "rotate-180" : ""}`} />
            {selectedIds.size > 0 ? `${selectedIds.size} student${selectedIds.size !== 1 ? "s" : ""} selected` : "Choose students"}
          </Button>
          <Button
            onClick={handleSend}
            disabled={sending || selectedIds.size === 0 || !appEnabled || !appUrl}
            data-testid="button-bulk-send-app-link"
          >
            {sending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
            Send App Link {selectedIds.size > 0 ? `to ${selectedIds.size}` : ""}
          </Button>
          {selectedIds.size > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>
              Clear
            </Button>
          )}
        </div>

        {open && (
          <div className="border rounded-lg overflow-hidden">
            <div className="p-3 border-b bg-muted/30 flex flex-col sm:flex-row gap-2">
              <Input
                placeholder="Search by name or email..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="flex-1"
                data-testid="input-search-students-bulk"
              />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-40" data-testid="select-status-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="active">Active only</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" size="sm" onClick={toggleAllVisible} data-testid="button-select-all-visible">
                {allFilteredSelected ? "Deselect" : "Select"} all ({filteredStudents.length})
              </Button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y">
              {filteredStudents.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No students match</p>
              ) : (
                filteredStudents.map((s: any) => {
                  const checked = selectedIds.has(s.id);
                  return (
                    <label
                      key={s.id}
                      htmlFor={`bulk-${s.id}`}
                      className="flex items-center gap-3 px-3 py-2 hover:bg-muted/50 cursor-pointer"
                      data-testid={`row-bulk-student-${s.id}`}
                    >
                      <Checkbox
                        id={`bulk-${s.id}`}
                        checked={checked}
                        onCheckedChange={() => toggle(s.id)}
                        data-testid={`checkbox-bulk-student-${s.id}`}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">
                          {s.firstName} {s.lastName}
                          {s.status === "inactive" && (
                            <span className="ml-2 text-xs text-muted-foreground">(inactive)</span>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground truncate">{s.email}</div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function StudentAppSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: profile } = useQuery({ queryKey: ["/api/school-profile"], queryFn: () => fetch("/api/school-profile").then(r => r.json()) });
  const { data: invites = [], refetch: refetchInvites } = useQuery({ queryKey: ["/api/app-invites"], queryFn: async () => { const r = await fetch("/api/app-invites"); if (!r.ok) return []; const d = await r.json(); return Array.isArray(d) ? d : []; } });
  const { data: appUsers = [], refetch: refetchAppUsers } = useQuery({ queryKey: ["/api/parents"], queryFn: async () => { const r = await fetch("/api/parents"); if (!r.ok) return []; const d = await r.json(); return Array.isArray(d) ? d : []; } });
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);
  const [slugInput, setSlugInput] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#dc2626");
  const [secondaryColor, setSecondaryColor] = useState("#1e40af");
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [appEnabled, setAppEnabled] = useState(false);
  const [enabledModules, setEnabledModules] = useState("dashboard,attendance,progress,timetable,announcements");
  const [saving, setSaving] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteFirst, setInviteFirst] = useState("");
  const [inviteLast, setInviteLast] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [smtpEmail, setSmtpEmail] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [showSmtpPassword, setShowSmtpPassword] = useState(false);

  const { data: partnerBusinessesList = [], refetch: refetchPartners } = useQuery({
    queryKey: ["/api/partner-businesses"],
    queryFn: async () => { const r = await fetch("/api/partner-businesses"); if (!r.ok) return []; return r.json(); }
  });
  const [showPartnerForm, setShowPartnerForm] = useState(false);
  const [editingPartner, setEditingPartner] = useState<any>(null);
  const [partnerName, setPartnerName] = useState("");
  const [partnerUrl, setPartnerUrl] = useState("");
  const [partnerDescription, setPartnerDescription] = useState("");
  const [partnerLogoPath, setPartnerLogoPath] = useState("");
  const [savingPartner, setSavingPartner] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const handleLogoUpload = async (file: File) => {
    setUploadingLogo(true);
    try {
      const metaRes = await fetch("/api/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });
      if (!metaRes.ok) throw new Error("Failed to get upload URL");
      const { uploadURL, objectPath } = await metaRes.json();
      const putRes = await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      if (!putRes.ok) throw new Error("Failed to upload file");
      setPartnerLogoPath(objectPath);
      toast({ title: "Logo uploaded" });
    } catch {
      toast({ title: "Failed to upload logo", variant: "destructive" });
    }
    setUploadingLogo(false);
  };

  const openPartnerForm = (partner?: any) => {
    if (partner) {
      setEditingPartner(partner);
      setPartnerName(partner.name);
      setPartnerUrl(partner.url);
      setPartnerDescription(partner.description || "");
      setPartnerLogoPath(partner.logoPath || "");
    } else {
      setEditingPartner(null);
      setPartnerName("");
      setPartnerUrl("");
      setPartnerDescription("");
      setPartnerLogoPath("");
    }
    setShowPartnerForm(true);
  };

  const handleSavePartner = async () => {
    if (!partnerName || !partnerUrl) return;
    setSavingPartner(true);
    try {
      const url = editingPartner ? `/api/partner-businesses/${editingPartner.id}` : "/api/partner-businesses";
      const method = editingPartner ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: partnerName, url: partnerUrl, description: partnerDescription, logoPath: partnerLogoPath || null }),
      });
      if (!res.ok) throw new Error();
      toast({ title: editingPartner ? "Partner updated" : "Partner added" });
      setShowPartnerForm(false);
      refetchPartners();
    } catch {
      toast({ title: "Failed to save partner", variant: "destructive" });
    }
    setSavingPartner(false);
  };

  const handleDeletePartner = async (id: string) => {
    try {
      await fetch(`/api/partner-businesses/${id}`, { method: "DELETE" });
      toast({ title: "Partner removed" });
      refetchPartners();
    } catch {
      toast({ title: "Failed to remove partner", variant: "destructive" });
    }
  };

  useEffect(() => {
    if (profile) {
      setSlugInput(profile.slug || "");
      setPrimaryColor(profile.primaryColor || "#dc2626");
      setSecondaryColor(profile.secondaryColor || "#1e40af");
      setWelcomeMessage(profile.welcomeMessage || "");
      setAppEnabled(!!profile.appAccessEnabled);
      setEnabledModules(profile.enabledModules || "dashboard,attendance,progress,timetable,announcements");
      setSmtpEmail(profile.smtpEmail || "");
      setSmtpPassword("");
    }
  }, [profile]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/school-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: slugInput.toLowerCase().replace(/[^a-z0-9-]/g, ""),
          primaryColor,
          secondaryColor,
          welcomeMessage,
          appAccessEnabled: appEnabled,
          enabledModules,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast({ title: err.message || "Failed to save", variant: "destructive" });
      } else {
        toast({ title: "Student App settings saved" });
        queryClient.invalidateQueries({ queryKey: ["/api/school-profile"] });
      }
    } catch {
      toast({ title: "Failed to save settings", variant: "destructive" });
    }
    setSaving(false);
  };

  const handleSendInvite = async () => {
    if (!inviteEmail) return;
    setSendingInvite(true);
    try {
      const res = await fetch("/api/app-invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, firstName: inviteFirst, lastName: inviteLast, role: "student" }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast({ title: err.message || "Failed to send invite", variant: "destructive" });
      } else {
        toast({ title: "Invite created" });
        setInviteEmail(""); setInviteFirst(""); setInviteLast("");
        setShowInviteForm(false);
        refetchInvites();
      }
    } catch {
      toast({ title: "Failed to send invite", variant: "destructive" });
    }
    setSendingInvite(false);
  };

  const handleResend = async (id: string) => {
    try {
      const res = await fetch(`/api/app-invites/${id}/resend`, { method: "POST" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Failed to resend" }));
        toast({ title: err.message || "Failed to resend", variant: "destructive" });
        return;
      }
      const data = await res.json();
      refetchInvites();
      if (data.emailSent) {
        toast({ title: "Invite resent", description: "A new invite email has been sent." });
      } else {
        const inviteUrl = `${window.location.origin}/${slugInput}/invite/${data.token}`;
        navigator.clipboard.writeText(inviteUrl);
        toast({ title: "Invite link regenerated & copied", description: "Email could not be sent — share the copied link manually." });
      }
    } catch {
      toast({ title: "Failed to resend", variant: "destructive" });
    }
  };

  const handleRevoke = async (id: string) => {
    try {
      await fetch(`/api/app-invites/${id}`, { method: "DELETE" });
      toast({ title: "Invite revoked" });
      refetchInvites();
    } catch {
      toast({ title: "Failed to revoke", variant: "destructive" });
    }
  };

  const handleToggleAccess = async (parentId: string, currentStatus: string) => {
    setTogglingUserId(parentId);
    const newStatus = currentStatus === "active" ? "inactive" : "active";
    try {
      const res = await fetch(`/api/parents/${parentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        toast({ title: newStatus === "active" ? "Access restored" : "Access removed" });
        refetchAppUsers();
      } else {
        toast({ title: "Failed to update access", variant: "destructive" });
      }
    } catch {
      toast({ title: "Failed to update access", variant: "destructive" });
    }
    setTogglingUserId(null);
  };

  const appUrl = slugInput ? `${window.location.origin}/${slugInput}` : "";

  const allModules = [
    { key: "dashboard", label: "Dashboard" },
    { key: "attendance", label: "Attendance History" },
    { key: "progress", label: "Progress & Belt" },
    { key: "awards", label: "Awards & Points" },
    { key: "timetable", label: "Timetable" },
    { key: "announcements", label: "Announcements" },
    { key: "training", label: "Leadership Training" },
    { key: "partners", label: "Partner Businesses" },
  ];

  const activeModules = enabledModules.split(",").filter(Boolean);

  const toggleModule = (key: string) => {
    if (activeModules.includes(key)) {
      setEnabledModules(activeModules.filter(m => m !== key).join(","));
    } else {
      setEnabledModules([...activeModules, key].join(","));
    }
  };

  return (
    <div className="space-y-6">
      {/* Quick Start guide */}
      <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/20">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-blue-600" /> Quick Start — Get your Student App live in 3 steps
          </CardTitle>
          <CardDescription>Share one link with your students and parents. They sign in with the email you invite.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-start gap-3" data-testid="step-enable">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold ${appEnabled ? "bg-green-600 text-white" : "bg-gray-300 text-gray-700"}`}>{appEnabled ? "✓" : "1"}</div>
            <div className="flex-1">
              <p className="font-medium text-sm">Turn the Student App on</p>
              <p className="text-xs text-muted-foreground">Use the toggle below. Status: <strong>{appEnabled ? "Enabled" : "Disabled"}</strong>.</p>
            </div>
          </div>
          <div className="flex items-start gap-3" data-testid="step-slug">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold ${slugInput ? "bg-green-600 text-white" : "bg-gray-300 text-gray-700"}`}>{slugInput ? "✓" : "2"}</div>
            <div className="flex-1">
              <p className="font-medium text-sm">Set your school link name</p>
              <p className="text-xs text-muted-foreground">Short, lowercase, no spaces (e.g. <code>budo</code> or <code>toshiryu</code>). Current: <strong>{slugInput || "not set"}</strong>.</p>
            </div>
          </div>
          <div className="flex items-start gap-3" data-testid="step-share">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold ${appEnabled && slugInput ? "bg-green-600 text-white" : "bg-gray-300 text-gray-700"}`}>{appEnabled && slugInput ? "✓" : "3"}</div>
            <div className="flex-1">
              <p className="font-medium text-sm">Share this link with your students &amp; parents</p>
              {appEnabled && slugInput ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <code className="px-2 py-1 bg-white dark:bg-gray-900 border rounded text-xs break-all" data-testid="text-public-app-url">{appUrl}</code>
                  <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(appUrl); toast({ title: "Link copied!" }); }} data-testid="button-copy-public-link"><Copy className="w-3.5 h-3.5 mr-1" /> Copy</Button>
                  <Button size="sm" onClick={() => window.open(appUrl, "_blank")} data-testid="button-open-public-app"><Globe className="w-3.5 h-3.5 mr-1" /> Open App</Button>
                  <Button size="sm" variant="outline" onClick={() => { const subj = encodeURIComponent("Your school app link"); const body = encodeURIComponent(`Hi,\n\nHere is the link to our school app:\n${appUrl}\n\nSign in with the email we invited you with.`); window.location.href = `mailto:?subject=${subj}&body=${body}`; }} data-testid="button-email-link"><Mail className="w-3.5 h-3.5 mr-1" /> Email link</Button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Finish steps 1 &amp; 2 above, then your link will appear here ready to share.</p>
              )}
            </div>
          </div>
          <p className="text-xs text-muted-foreground border-t pt-2">Don't forget to invite individual students using <strong>App Invites</strong> below — only invited people can sign in.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5" />
            <CardTitle>Student App Configuration</CardTitle>
          </div>
          <CardDescription>Configure the student-facing web app that parents and students can access.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between p-4 rounded-lg border bg-muted/30">
            <div>
              <p className="font-medium">Enable Student App</p>
              <p className="text-sm text-muted-foreground">Allow students and parents to access the app via your school's unique link</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" checked={appEnabled} onChange={e => setAppEnabled(e.target.checked)} className="sr-only peer" data-testid="toggle-app-enabled" />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
            </label>
          </div>

          <div className="space-y-2">
            <Label>School Slug (URL)</Label>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 text-sm text-muted-foreground whitespace-nowrap">
                <Globe className="w-4 h-4" />
                {window.location.origin}/
              </div>
              <Input value={slugInput} onChange={e => setSlugInput(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                placeholder="my-school" className="flex-1" data-testid="input-slug" />
            </div>
            {appUrl && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground truncate">{appUrl}</span>
                <Button variant="ghost" size="sm" onClick={() => { navigator.clipboard.writeText(appUrl); toast({ title: "Link copied!" }); }} data-testid="button-copy-link">
                  <Copy className="w-3.5 h-3.5" />
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Primary Colour</Label>
              <div className="flex items-center gap-2">
                <input type="color" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)} className="w-10 h-10 rounded border cursor-pointer" data-testid="input-primary-color" />
                <Input value={primaryColor} onChange={e => setPrimaryColor(e.target.value)} className="flex-1 font-mono text-sm" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Secondary Colour</Label>
              <div className="flex items-center gap-2">
                <input type="color" value={secondaryColor} onChange={e => setSecondaryColor(e.target.value)} className="w-10 h-10 rounded border cursor-pointer" data-testid="input-secondary-color" />
                <Input value={secondaryColor} onChange={e => setSecondaryColor(e.target.value)} className="flex-1 font-mono text-sm" />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Welcome Message</Label>
            <Input value={welcomeMessage} onChange={e => setWelcomeMessage(e.target.value)}
              placeholder="Welcome to our school!" data-testid="input-welcome-message" />
          </div>

          <div className="space-y-3">
            <Label>Enabled Modules</Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {allModules.map(m => (
                <label key={m.key} className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${activeModules.includes(m.key) ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30" : "hover:bg-muted/50"}`}>
                  <input type="checkbox" checked={activeModules.includes(m.key)} onChange={() => toggleModule(m.key)} className="rounded" />
                  <span className="text-sm">{m.label}</span>
                </label>
              ))}
            </div>
          </div>
        </CardContent>
        <CardFooter className="border-t bg-muted/50 px-6 py-4">
          <Button onClick={handleSave} disabled={saving} data-testid="button-save-app-settings">
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
            Save Settings
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5" />
            <div>
              <CardTitle className="text-base">Email Settings (Gmail)</CardTitle>
              <CardDescription>Connect your Gmail account to send invite emails and notifications to students.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 rounded-lg border bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 space-y-3">
            <p className="text-sm font-semibold text-blue-900 dark:text-blue-100">How to set up Gmail (step by step):</p>
            <ol className="text-sm text-blue-800 dark:text-blue-200 space-y-2 list-decimal list-inside">
              <li>
                <strong>Turn on 2-Step Verification</strong> — Go to{" "}
                <a href="https://myaccount.google.com/security" target="_blank" rel="noopener noreferrer" className="underline font-medium">
                  Google Account Security
                </a>
                {" "}and enable "2-Step Verification" if it's not already on. You cannot create an App Password without this.
              </li>
              <li>
                <strong>Create an App Password</strong> — Once 2-Step Verification is on, go to{" "}
                <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" className="underline font-medium">
                  myaccount.google.com/apppasswords
                </a>
                . Enter a name (e.g. "Budo Attendance") and click <strong>Create</strong>.
              </li>
              <li>
                <strong>Copy the 16-character password</strong> — Google will show a password like <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">abcd efgh ijkl mnop</code>. Copy it.
              </li>
              <li>
                <strong>Paste it below</strong> — Enter your Gmail address and paste the 16-character App Password (not your normal Gmail password).
              </li>
            </ol>
            <p className="text-xs text-blue-600 dark:text-blue-300">
              Your regular Gmail password will not work here — Google blocks it for security. You must use an App Password.
            </p>
          </div>
          <div className="space-y-2">
            <Label>Gmail Address</Label>
            <Input
              type="email"
              value={smtpEmail}
              onChange={e => setSmtpEmail(e.target.value)}
              placeholder="yourschool@gmail.com"
              data-testid="input-smtp-email"
            />
          </div>
          <div className="space-y-2">
            <Label>App Password</Label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Input
                  type={showSmtpPassword ? "text" : "password"}
                  value={smtpPassword}
                  onChange={e => setSmtpPassword(e.target.value)}
                  placeholder="xxxx xxxx xxxx xxxx"
                  data-testid="input-smtp-password"
                />
                <button
                  type="button"
                  onClick={() => setShowSmtpPassword(!showSmtpPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showSmtpPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
          {profile?.smtpConfigured && !smtpPassword && (
            <div className="flex items-center gap-2 p-2 rounded bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              <span className="text-sm text-green-700 dark:text-green-300">Gmail connected — emails will be sent from {smtpEmail || profile.smtpEmail}</span>
            </div>
          )}
          {!profile?.smtpConfigured && !smtpPassword && (
            <div className="flex items-center gap-2 p-2 rounded bg-yellow-50 dark:bg-yellow-950/30 border border-yellow-200 dark:border-yellow-800">
              <AlertCircle className="w-4 h-4 text-yellow-600" />
              <span className="text-sm text-yellow-700 dark:text-yellow-300">No email account configured — invite emails won't be sent until you set this up</span>
            </div>
          )}
        </CardContent>
        <CardFooter className="border-t bg-muted/50 px-6 py-4 gap-2">
          <Button
            onClick={async () => {
              setSavingSmtp(true);
              try {
                const smtpUpdates: any = { smtpEmail };
                if (smtpPassword) smtpUpdates.smtpPassword = smtpPassword;
                const res = await fetch("/api/school-profile", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(smtpUpdates),
                });
                if (res.ok) {
                  toast({ title: "Email settings saved" });
                  queryClient.invalidateQueries({ queryKey: ["/api/school-profile"] });
                } else {
                  toast({ title: "Failed to save email settings", variant: "destructive" });
                }
              } catch {
                toast({ title: "Failed to save email settings", variant: "destructive" });
              }
              setSavingSmtp(false);
            }}
            disabled={savingSmtp}
            data-testid="button-save-smtp"
          >
            {savingSmtp ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
            Save Email Settings
          </Button>
          <Button
            variant="outline"
            onClick={async () => {
              if (!smtpEmail || !smtpPassword) {
                toast({ title: "Please enter your Gmail address and app password first", variant: "destructive" });
                return;
              }
              setTestingSmtp(true);
              try {
                const res = await fetch("/api/test-smtp", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ smtpEmail, smtpPassword }),
                });
                const data = await res.json();
                if (res.ok) {
                  toast({ title: "Test email sent! Check your inbox." });
                } else {
                  toast({ title: data.message || "Failed to send test email", variant: "destructive" });
                }
              } catch {
                toast({ title: "Failed to send test email", variant: "destructive" });
              }
              setTestingSmtp(false);
            }}
            disabled={testingSmtp}
            data-testid="button-test-smtp"
          >
            {testingSmtp ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
            Send Test Email
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">App Invites</CardTitle>
              <CardDescription>Send invitations to students and parents to join the app.</CardDescription>
            </div>
            <Button size="sm" onClick={() => setShowInviteForm(!showInviteForm)} data-testid="button-new-invite">
              <Plus className="w-4 h-4 mr-1" /> New Invite
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {showInviteForm && (
            <div className="mb-4 p-4 rounded-lg border bg-muted/30 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">First Name</Label>
                  <Input value={inviteFirst} onChange={e => setInviteFirst(e.target.value)} placeholder="First" data-testid="input-invite-first" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Last Name</Label>
                  <Input value={inviteLast} onChange={e => setInviteLast(e.target.value)} placeholder="Last" data-testid="input-invite-last" />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Email Address</Label>
                <Input type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="student@email.com" data-testid="input-invite-email" />
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSendInvite} disabled={sendingInvite || !inviteEmail} data-testid="button-send-invite">
                  {sendingInvite ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Send className="w-3.5 h-3.5 mr-1" />}
                  Send Invite
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setShowInviteForm(false)}>Cancel</Button>
              </div>
            </div>
          )}

          {invites.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No invites sent yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sent</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invites.map((inv: any) => {
                  const isExpired = inv.status === "pending" && inv.expiresAt && new Date(inv.expiresAt) < new Date();
                  const displayStatus = isExpired ? "expired" : inv.status;
                  const canResend = inv.status !== "accepted";
                  return (
                  <TableRow key={inv.id} data-testid={`row-invite-${inv.id}`}>
                    <TableCell className="text-sm">{inv.email}</TableCell>
                    <TableCell className="text-sm">{inv.firstName} {inv.lastName}</TableCell>
                    <TableCell>
                      <Badge variant={displayStatus === "accepted" ? "default" : displayStatus === "revoked" ? "destructive" : displayStatus === "expired" ? "outline" : "secondary"} className="text-xs">
                        {displayStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {inv.createdAt ? new Date(inv.createdAt).toLocaleDateString("en-GB") : ""}
                    </TableCell>
                    <TableCell className="text-right">
                      {canResend && (
                        <div className="flex items-center justify-end gap-1">
                          {inv.status === "pending" && !isExpired && (
                            <Button variant="ghost" size="sm" onClick={() => {
                              const inviteUrl = `${window.location.origin}/${slugInput}/invite/${inv.token}`;
                              navigator.clipboard.writeText(inviteUrl);
                              toast({ title: "Invite link copied!" });
                            }} title="Copy invite link" data-testid={`button-copy-invite-${inv.id}`}>
                              <Copy className="w-3.5 h-3.5" />
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => handleResend(inv.id)} title="Resend invite" data-testid={`button-resend-${inv.id}`}>
                            <RotateCw className="w-3.5 h-3.5 mr-1" />
                            <span className="text-xs">Resend</span>
                          </Button>
                          {inv.status === "pending" && (
                            <Button variant="ghost" size="sm" onClick={() => handleRevoke(inv.id)} title="Revoke" data-testid={`button-revoke-${inv.id}`}>
                              <Trash2 className="w-3.5 h-3.5 text-red-500" />
                            </Button>
                          )}
                        </div>
                      )}
                      {inv.status === "accepted" && (
                        <span className="text-xs text-green-600 flex items-center justify-end gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Accepted
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <BulkSendAppLink appUrl={appUrl} appEnabled={appEnabled} />

      {appUsers.length > 0 && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-4 h-4" />
                App Users
              </CardTitle>
              <CardDescription>Manage who has access to your student app. Removing access will prevent them from logging in.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Login</TableHead>
                  <TableHead className="text-right">Access</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {appUsers.map((user: any) => (
                  <TableRow key={user.id} data-testid={`row-app-user-${user.id}`}>
                    <TableCell className="text-sm font-medium">{user.firstName} {user.lastName}</TableCell>
                    <TableCell className="text-sm">{user.email}</TableCell>
                    <TableCell>
                      <Badge variant={user.status === "active" ? "default" : "destructive"} className="text-xs" data-testid={`badge-status-${user.id}`}>
                        {user.status === "active" ? "Active" : "Blocked"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {user.lastLogin ? new Date(user.lastLogin).toLocaleDateString("en-GB") : "Never"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant={user.status === "active" ? "ghost" : "outline"}
                        size="sm"
                        disabled={togglingUserId === user.id}
                        onClick={() => handleToggleAccess(user.id, user.status)}
                        data-testid={`button-toggle-access-${user.id}`}
                      >
                        {togglingUserId === user.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : user.status === "active" ? (
                          <>
                            <Ban className="w-3.5 h-3.5 mr-1 text-red-500" />
                            <span className="text-red-500">Remove Access</span>
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3.5 h-3.5 mr-1 text-green-600" />
                            <span className="text-green-600">Restore Access</span>
                          </>
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Handshake className="w-5 h-5" />
              <CardTitle>Partner Businesses</CardTitle>
            </div>
            <Button size="sm" onClick={() => openPartnerForm()} data-testid="button-add-partner">
              <Plus className="w-4 h-4 mr-1" /> Add Partner
            </Button>
          </div>
          <CardDescription>Businesses and sponsors shown to students in the app. Enable the "Partner Businesses" module above to display them.</CardDescription>
        </CardHeader>
        <CardContent>
          {showPartnerForm && (
            <div className="border rounded-lg p-4 mb-4 space-y-3 bg-muted/30">
              <div className="space-y-2">
                <Label>Business Name *</Label>
                <Input value={partnerName} onChange={e => setPartnerName(e.target.value)} placeholder="Partner name" data-testid="input-partner-name" />
              </div>
              <div className="space-y-2">
                <Label>Website URL *</Label>
                <Input value={partnerUrl} onChange={e => setPartnerUrl(e.target.value)} placeholder="https://example.com" data-testid="input-partner-url" />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Input value={partnerDescription} onChange={e => setPartnerDescription(e.target.value)} placeholder="Brief description (optional)" data-testid="input-partner-description" />
              </div>
              <div className="space-y-2">
                <Label>Logo</Label>
                <div className="flex items-center gap-3">
                  {partnerLogoPath && (
                    <img src={partnerLogoPath} alt="Logo preview" className="w-12 h-12 object-contain border rounded" />
                  )}
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border rounded-md hover:bg-muted transition-colors">
                    <Upload className="w-4 h-4" />
                    {uploadingLogo ? "Uploading..." : partnerLogoPath ? "Change Logo" : "Upload Logo"}
                    <input type="file" accept="image/*" className="hidden" disabled={uploadingLogo}
                      onChange={e => { const f = e.target.files?.[0]; if (f) handleLogoUpload(f); }} data-testid="input-partner-logo" />
                  </label>
                  {partnerLogoPath && (
                    <Button variant="ghost" size="sm" onClick={() => setPartnerLogoPath("")}>
                      <X className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <Button size="sm" onClick={handleSavePartner} disabled={savingPartner || !partnerName || !partnerUrl} data-testid="button-save-partner">
                  {savingPartner ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
                  {editingPartner ? "Update" : "Add"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowPartnerForm(false)}>Cancel</Button>
              </div>
            </div>
          )}

          {partnerBusinessesList.length === 0 && !showPartnerForm ? (
            <div className="text-center py-8 text-muted-foreground">
              <Handshake className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>No partner businesses added yet</p>
              <p className="text-sm mt-1">Add sponsors and local businesses to show in the student app</p>
            </div>
          ) : (
            <div className="space-y-2">
              {partnerBusinessesList.map((p: any) => (
                <div key={p.id} className="flex items-center gap-3 p-3 border rounded-lg" data-testid={`partner-${p.id}`}>
                  {p.logoPath ? (
                    <img src={p.logoPath} alt={p.name} className="w-10 h-10 object-contain rounded" />
                  ) : (
                    <div className="w-10 h-10 bg-muted rounded flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{p.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{p.url}</p>
                    {p.description && <p className="text-xs text-muted-foreground truncate">{p.description}</p>}
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openPartnerForm(p)} data-testid={`button-edit-partner-${p.id}`}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleDeletePartner(p.id)} data-testid={`button-delete-partner-${p.id}`}>
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function InstructorAppSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: profile } = useQuery({ queryKey: ["/api/school-profile"], queryFn: () => fetch("/api/school-profile").then(r => r.json()) });
  const { data: invites = [], refetch: refetchInvites } = useQuery({
    queryKey: ["/api/admin/instructor-app/invites"],
    queryFn: async () => { const r = await fetch("/api/admin/instructor-app/invites"); if (!r.ok) return []; const d = await r.json(); return Array.isArray(d) ? d : []; }
  });
  const { data: instructorsList = [], refetch: refetchInstructors } = useQuery({
    queryKey: ["/api/instructors"],
    queryFn: async () => { const r = await fetch("/api/instructors"); if (!r.ok) return []; const d = await r.json(); return Array.isArray(d) ? d : []; }
  });
  const [instructorAppEnabled, setInstructorAppEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteFirst, setInviteFirst] = useState("");
  const [inviteLast, setInviteLast] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);
  const [showInviteForm, setShowInviteForm] = useState(false);

  useEffect(() => {
    if (profile) {
      setInstructorAppEnabled(!!profile.instructorAppEnabled);
    }
  }, [profile]);

  const slugInput = profile?.slug || "";
  const instructorAppUrl = slugInput ? `${window.location.origin}/${slugInput}/instructor/login` : "";

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/school-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instructorAppEnabled }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast({ title: err.message || "Failed to save", variant: "destructive" });
      } else {
        toast({ title: "Instructor App settings saved" });
        queryClient.invalidateQueries({ queryKey: ["/api/school-profile"] });
      }
    } catch {
      toast({ title: "Failed to save settings", variant: "destructive" });
    }
    setSaving(false);
  };

  const handleSendInvite = async () => {
    if (!inviteEmail) return;
    setSendingInvite(true);
    try {
      const res = await fetch("/api/admin/instructor-app/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, firstName: inviteFirst, lastName: inviteLast }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast({ title: err.message || "Failed to send invite", variant: "destructive" });
      } else {
        const data = await res.json();
        toast({ title: "Invite created" });
        setInviteEmail(""); setInviteFirst(""); setInviteLast("");
        setShowInviteForm(false);
        refetchInvites();
        if (!data.emailSent) {
          const inviteUrl = `${window.location.origin}/${slugInput}/instructor/invite/${data.token}`;
          navigator.clipboard.writeText(inviteUrl);
          toast({ title: "Invite link copied", description: "Email could not be sent — share the copied link manually." });
        }
      }
    } catch {
      toast({ title: "Failed to send invite", variant: "destructive" });
    }
    setSendingInvite(false);
  };

  const handleResend = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/instructor-app/invites/${id}/resend`, { method: "POST" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Failed to resend" }));
        toast({ title: err.message || "Failed to resend", variant: "destructive" });
        return;
      }
      const data = await res.json();
      refetchInvites();
      if (data.emailSent) {
        toast({ title: "Invite resent", description: "A new invite email has been sent." });
      } else {
        const inviteUrl = `${window.location.origin}/${slugInput}/instructor/invite/${data.token}`;
        navigator.clipboard.writeText(inviteUrl);
        toast({ title: "Invite link regenerated & copied", description: "Email could not be sent — share the copied link manually." });
      }
    } catch {
      toast({ title: "Failed to resend", variant: "destructive" });
    }
  };

  const handleRevoke = async (id: string) => {
    try {
      await fetch(`/api/admin/instructor-app/invites/${id}/revoke`, { method: "POST" });
      toast({ title: "Invite revoked" });
      refetchInvites();
    } catch {
      toast({ title: "Failed to revoke", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5" />
            <CardTitle>Instructor App Configuration</CardTitle>
          </div>
          <CardDescription>Configure the instructor-facing web app that your staff can use to manage classes, take attendance, and view lesson plans.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between p-4 rounded-lg border bg-muted/30">
            <div>
              <p className="font-medium">Enable Instructor App</p>
              <p className="text-sm text-muted-foreground">Allow instructors to access the app via your school's unique link</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" checked={instructorAppEnabled} onChange={e => setInstructorAppEnabled(e.target.checked)} className="sr-only peer" data-testid="toggle-instructor-app-enabled" />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
            </label>
          </div>

          {slugInput ? (
            <div className="space-y-2">
              <Label>Instructor App URL</Label>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground truncate flex-1">{instructorAppUrl}</span>
                <Button variant="ghost" size="sm" onClick={() => { navigator.clipboard.writeText(instructorAppUrl); toast({ title: "Link copied!" }); }} data-testid="button-copy-instructor-link">
                  <Copy className="w-3.5 h-3.5" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => window.open(instructorAppUrl, "_blank")} data-testid="button-open-instructor-app">
                  <ExternalLink className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 p-3 rounded-lg border bg-yellow-50 dark:bg-yellow-950/30 border-yellow-200 dark:border-yellow-800">
              <AlertCircle className="w-4 h-4 text-yellow-600" />
              <span className="text-sm text-yellow-700 dark:text-yellow-300">Set up your school slug in the Student App tab first to generate the instructor app URL.</span>
            </div>
          )}
        </CardContent>
        <CardFooter className="border-t bg-muted/50 px-6 py-4">
          <Button onClick={handleSave} disabled={saving} data-testid="button-save-instructor-settings">
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
            Save Settings
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Instructor Invites</CardTitle>
              <CardDescription>Send invitations to instructors and staff to join the instructor app.</CardDescription>
            </div>
            <Button size="sm" onClick={() => setShowInviteForm(!showInviteForm)} data-testid="button-new-instructor-invite">
              <Plus className="w-4 h-4 mr-1" /> New Invite
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {showInviteForm && (
            <div className="mb-4 p-4 rounded-lg border bg-muted/30 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">First Name</Label>
                  <Input value={inviteFirst} onChange={e => setInviteFirst(e.target.value)} placeholder="First" data-testid="input-instructor-invite-first" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Last Name</Label>
                  <Input value={inviteLast} onChange={e => setInviteLast(e.target.value)} placeholder="Last" data-testid="input-instructor-invite-last" />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Email Address</Label>
                <Input type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="instructor@email.com" data-testid="input-instructor-invite-email" />
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSendInvite} disabled={sendingInvite || !inviteEmail} data-testid="button-send-instructor-invite">
                  {sendingInvite ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Send className="w-3.5 h-3.5 mr-1" />}
                  Send Invite
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setShowInviteForm(false)}>Cancel</Button>
              </div>
            </div>
          )}

          {invites.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No instructor invites sent yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sent</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invites.map((inv: any) => {
                  const isExpired = inv.status === "pending" && inv.expiresAt && new Date(inv.expiresAt) < new Date();
                  const displayStatus = isExpired ? "expired" : inv.status;
                  const canResend = inv.status !== "accepted";
                  return (
                  <TableRow key={inv.id} data-testid={`row-instructor-invite-${inv.id}`}>
                    <TableCell className="text-sm">{inv.email}</TableCell>
                    <TableCell className="text-sm">{inv.firstName} {inv.lastName}</TableCell>
                    <TableCell>
                      <Badge variant={displayStatus === "accepted" ? "default" : displayStatus === "revoked" ? "destructive" : displayStatus === "expired" ? "outline" : "secondary"} className="text-xs">
                        {displayStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {inv.createdAt ? new Date(inv.createdAt).toLocaleDateString("en-GB") : ""}
                    </TableCell>
                    <TableCell className="text-right">
                      {canResend && (
                        <div className="flex items-center justify-end gap-1">
                          {inv.status === "pending" && !isExpired && (
                            <Button variant="ghost" size="sm" onClick={() => {
                              const inviteUrl = `${window.location.origin}/${slugInput}/instructor/invite/${inv.token}`;
                              navigator.clipboard.writeText(inviteUrl);
                              toast({ title: "Invite link copied!" });
                            }} title="Copy invite link" data-testid={`button-copy-instructor-invite-${inv.id}`}>
                              <Copy className="w-3.5 h-3.5" />
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => handleResend(inv.id)} title="Resend invite" data-testid={`button-resend-instructor-${inv.id}`}>
                            <RotateCw className="w-3.5 h-3.5 mr-1" />
                            <span className="text-xs">Resend</span>
                          </Button>
                          {inv.status === "pending" && (
                            <Button variant="ghost" size="sm" onClick={() => handleRevoke(inv.id)} title="Revoke" data-testid={`button-revoke-instructor-${inv.id}`}>
                              <Trash2 className="w-3.5 h-3.5 text-red-500" />
                            </Button>
                          )}
                        </div>
                      )}
                      {inv.status === "accepted" && (
                        <span className="text-xs text-green-600 flex items-center justify-end gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Accepted
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {instructorsList.length > 0 && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-4 h-4" />
                Instructor App Users
              </CardTitle>
              <CardDescription>Instructors who have accepted their invite and can access the instructor app.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {instructorsList.map((inst: any) => (
                  <TableRow key={inst.id} data-testid={`row-instructor-user-${inst.id}`}>
                    <TableCell className="text-sm font-medium">{inst.firstName} {inst.lastName}</TableCell>
                    <TableCell className="text-sm">{inst.email}</TableCell>
                    <TableCell>
                      <Badge variant={inst.status === "active" ? "default" : "destructive"} className="text-xs" data-testid={`badge-instructor-status-${inst.id}`}>
                        {inst.status === "active" ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {inst.createdAt ? new Date(inst.createdAt).toLocaleDateString("en-GB") : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

const PRESET_THEMES = [
  { name: "Classic Red", primary: "#dc2626", accent: "#E11D48", sidebar: "dark" as const },
  { name: "Ocean Blue", primary: "#2563EB", accent: "#3B82F6", sidebar: "dark" as const },
  { name: "Forest Green", primary: "#16A34A", accent: "#22C55E", sidebar: "dark" as const },
  { name: "Royal Purple", primary: "#7C3AED", accent: "#8B5CF6", sidebar: "dark" as const },
  { name: "Sunset Orange", primary: "#EA580C", accent: "#F97316", sidebar: "dark" as const },
  { name: "Midnight Gold", primary: "#D97706", accent: "#F59E0B", sidebar: "dark" as const },
  { name: "Clean Light", primary: "#2563EB", accent: "#3B82F6", sidebar: "light" as const },
  { name: "Soft Rose", primary: "#E11D48", accent: "#F43F5E", sidebar: "light" as const },
];

function BrandingSettings() {
  const { toast } = useToast();
  const { refreshSchoolProfile } = useStore();
  const queryClient = useQueryClient();
  const { data: profile } = useQuery({
    queryKey: ["/api/school-profile"],
    queryFn: () => fetch("/api/school-profile").then(r => r.json()),
  });

  const DEFAULTS = { primaryColor: "#dc2626", accentColor: "#E11D48", sidebarStyle: "dark" as const };

  const [customName, setCustomName] = useState("");
  const [primaryColor, setPrimaryColor] = useState(DEFAULTS.primaryColor);
  const [accentColor, setAccentColor] = useState(DEFAULTS.accentColor);
  const [sidebarStyle, setSidebarStyle] = useState<"dark" | "light">(DEFAULTS.sidebarStyle);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (profile) {
      setCustomName(profile.schoolName || "");
      setPrimaryColor(profile.primaryColor || DEFAULTS.primaryColor);
      setAccentColor(profile.accentColor || DEFAULTS.accentColor);
      setSidebarStyle(profile.sidebarStyle || DEFAULTS.sidebarStyle);
      setLogoUrl(profile.logoUrl || null);
    }
  }, [profile]);

  useEffect(() => {
    if (profile) {
      const changed = primaryColor !== (profile.primaryColor || DEFAULTS.primaryColor) ||
        accentColor !== (profile.accentColor || DEFAULTS.accentColor) ||
        sidebarStyle !== (profile.sidebarStyle || DEFAULTS.sidebarStyle) ||
        logoUrl !== (profile.logoUrl || null) ||
        customName !== (profile.schoolName || "");
      setHasChanges(changed);
    }
  }, [primaryColor, accentColor, sidebarStyle, logoUrl, customName, profile]);

  const { setBrandingPreview } = useStore();

  useEffect(() => {
    setBrandingPreview({ primaryColor, accentColor, sidebarStyle, logoUrl, schoolName: customName });
  }, [primaryColor, accentColor, sidebarStyle, logoUrl, customName]);

  useEffect(() => {
    return () => { setBrandingPreview(null); };
  }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please select an image file.", variant: "destructive" });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "File too large", description: "Logo must be under 2MB.", variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const urlRes = await fetch("/api/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });
      if (!urlRes.ok) throw new Error("Failed to get upload URL");
      const { uploadURL, objectPath } = await urlRes.json();
      const uploadRes = await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      if (!uploadRes.ok) throw new Error("Upload failed");
      setLogoUrl(objectPath);
      toast({ title: "Logo uploaded", description: "Save your changes to apply the new logo." });
    } catch (err) {
      toast({ title: "Upload failed", description: "Could not upload logo. Please try again.", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/school-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ primaryColor, accentColor, sidebarStyle, logoUrl, schoolName: customName }),
      });
      if (!res.ok) throw new Error("Save failed");
      setBrandingPreview(null);
      await queryClient.invalidateQueries({ queryKey: ["/api/school-profile"] });
      await refreshSchoolProfile();
      setHasChanges(false);
      toast({ title: "Branding saved", description: "Your branding changes have been applied." });
    } catch (err) {
      toast({ title: "Save failed", description: "Could not save branding. Please try again.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setCustomName(profile?.schoolName || "");
    setPrimaryColor(profile?.primaryColor || DEFAULTS.primaryColor);
    setAccentColor(profile?.accentColor || DEFAULTS.accentColor);
    setSidebarStyle(profile?.sidebarStyle || DEFAULTS.sidebarStyle);
    setLogoUrl(profile?.logoUrl || null);
  };

  const handleResetToDefaults = () => {
    setPrimaryColor(DEFAULTS.primaryColor);
    setAccentColor(DEFAULTS.accentColor);
    setSidebarStyle(DEFAULTS.sidebarStyle);
    setLogoUrl(null);
  };

  const applyPreset = (preset: typeof PRESET_THEMES[0]) => {
    setPrimaryColor(preset.primary);
    setAccentColor(preset.accent);
    setSidebarStyle(preset.sidebar);
  };

  const logoSrc = logoUrl && logoUrl.startsWith("/objects/")
    ? logoUrl
    : logoUrl || undefined;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="w-5 h-5" />
            School Branding
          </CardTitle>
          <CardDescription>Customise colors, logo, and sidebar style. Changes preview instantly.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
          <div>
            <h3 className="text-sm font-semibold mb-3">Preset Themes</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {PRESET_THEMES.map((preset) => (
                <button
                  key={preset.name}
                  onClick={() => applyPreset(preset)}
                  className="group rounded-xl border p-3 text-left hover:border-primary/50 hover:shadow-md transition-all duration-200"
                  data-testid={`preset-${preset.name.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <div className="flex gap-1.5 mb-2">
                    <div className="w-6 h-6 rounded-full border-2 border-white shadow-sm" style={{ backgroundColor: preset.primary }} />
                    <div className="w-6 h-6 rounded-full border-2 border-white shadow-sm" style={{ backgroundColor: preset.accent }} />
                    <div className={`w-6 h-6 rounded-full border-2 border-white shadow-sm ${preset.sidebar === "light" ? "bg-slate-100" : "bg-slate-900"}`} />
                  </div>
                  <p className="text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors">{preset.name}</p>
                </button>
              ))}
            </div>
          </div>

          <Separator />

          <div className="space-y-4">
            <h3 className="text-sm font-semibold flex items-center gap-2"><Type className="w-4 h-4" /> School Display Name</h3>
            <div className="max-w-sm">
              <Input
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Your school name"
                data-testid="input-school-display-name"
              />
              <p className="text-xs text-muted-foreground mt-1">Shown in the sidebar and student app.</p>
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="text-sm font-semibold">Colors</h3>
              <div className="space-y-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Primary Color</Label>
                  <div className="flex items-center gap-3 mt-1">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-10 h-10 rounded-lg border cursor-pointer"
                      data-testid="input-primary-color"
                    />
                    <Input
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-28 font-mono text-sm"
                      data-testid="input-primary-color-hex"
                    />
                    <span className="text-xs text-muted-foreground">Buttons, active states</span>
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Accent Color</Label>
                  <div className="flex items-center gap-3 mt-1">
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="w-10 h-10 rounded-lg border cursor-pointer"
                      data-testid="input-accent-color"
                    />
                    <Input
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="w-28 font-mono text-sm"
                      data-testid="input-accent-color-hex"
                    />
                    <span className="text-xs text-muted-foreground">Sidebar highlights</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-semibold">Sidebar Style</h3>
              <div className="flex gap-3">
                <button
                  onClick={() => setSidebarStyle("dark")}
                  className={`flex-1 rounded-xl border-2 p-4 transition-all duration-200 ${sidebarStyle === "dark" ? "border-primary bg-primary/5 shadow-md" : "border-muted hover:border-primary/30"}`}
                  data-testid="button-sidebar-dark"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Moon className="w-4 h-4" />
                    <span className="text-sm font-medium">Dark</span>
                  </div>
                  <div className="h-16 rounded-lg bg-slate-900 border border-slate-700/50 flex items-center px-2">
                    <div className="space-y-1">
                      <div className="h-1.5 w-12 rounded bg-slate-600" />
                      <div className="h-1.5 w-8 rounded bg-slate-700" />
                      <div className="h-1.5 w-10 rounded bg-slate-700" />
                    </div>
                  </div>
                </button>
                <button
                  onClick={() => setSidebarStyle("light")}
                  className={`flex-1 rounded-xl border-2 p-4 transition-all duration-200 ${sidebarStyle === "light" ? "border-primary bg-primary/5 shadow-md" : "border-muted hover:border-primary/30"}`}
                  data-testid="button-sidebar-light"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Sun className="w-4 h-4" />
                    <span className="text-sm font-medium">Light</span>
                  </div>
                  <div className="h-16 rounded-lg bg-slate-50 border border-slate-200 flex items-center px-2">
                    <div className="space-y-1">
                      <div className="h-1.5 w-12 rounded bg-slate-300" />
                      <div className="h-1.5 w-8 rounded bg-slate-200" />
                      <div className="h-1.5 w-10 rounded bg-slate-200" />
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>

          <Separator />

          <div className="space-y-4">
            <h3 className="text-sm font-semibold">School Logo</h3>
            <div className="flex items-start gap-6">
              <div className="w-24 h-24 rounded-xl border-2 border-dashed border-muted-foreground/25 flex items-center justify-center bg-muted/30 overflow-hidden">
                {logoSrc ? (
                  <img src={logoSrc} alt="School logo" className="w-full h-full object-contain" />
                ) : (
                  <ImageIcon className="w-8 h-8 text-muted-foreground/40" />
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="logo-upload" className="cursor-pointer">
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border bg-background hover:bg-muted/50 transition-colors text-sm">
                    <Upload className="w-4 h-4" />
                    {uploading ? "Uploading..." : "Upload Logo"}
                  </div>
                </Label>
                <input
                  id="logo-upload"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoUpload}
                  disabled={uploading}
                  data-testid="input-logo-upload"
                />
                <p className="text-xs text-muted-foreground">PNG, JPG or SVG. Max 2MB. Square aspect ratio recommended.</p>
                {logoUrl && (
                  <Button variant="ghost" size="sm" className="text-xs text-destructive hover:text-destructive" onClick={() => setLogoUrl(null)} data-testid="button-remove-logo">
                    <Trash2 className="w-3 h-3 mr-1" /> Remove logo
                  </Button>
                )}
              </div>
            </div>
          </div>

          <Separator />

          <div>
            <h3 className="text-sm font-semibold mb-3">Live Preview</h3>
            <div className="rounded-xl border bg-muted/20 p-4">
              <div className="flex gap-4">
                <div className={`w-44 rounded-lg ${sidebarStyle === "light" ? "bg-slate-50 border border-slate-200" : "bg-slate-900 border border-slate-700/50"} p-3 space-y-2`}>
                  <div className="flex items-center gap-2 mb-3">
                    {logoSrc ? (
                      <img src={logoSrc} alt="Logo preview" className="w-5 h-5 rounded object-contain" />
                    ) : (
                      <div className="w-5 h-5 rounded" style={{ backgroundColor: primaryColor }} />
                    )}
                    <div className={`text-xs font-bold uppercase truncate ${sidebarStyle === "light" ? "text-slate-800" : "text-white"}`}>{customName || "School"}</div>
                  </div>
                  <div className="h-2 w-full rounded" style={{ backgroundColor: accentColor, opacity: 0.8 }} />
                  <div className={`h-2 w-3/4 rounded ${sidebarStyle === "light" ? "bg-slate-200" : "bg-slate-700"}`} />
                  <div className={`h-2 w-5/6 rounded ${sidebarStyle === "light" ? "bg-slate-200" : "bg-slate-700"}`} />
                  <div className={`h-2 w-2/3 rounded ${sidebarStyle === "light" ? "bg-slate-200" : "bg-slate-700"}`} />
                </div>
                <div className="flex-1 space-y-3">
                  <div className="flex gap-2">
                    <div className="h-8 px-4 rounded-lg flex items-center text-xs font-medium" style={{ backgroundColor: primaryColor, color: getContrastColor(primaryColor) }}>
                      Primary Button
                    </div>
                    <div className="h-8 px-4 rounded-lg flex items-center text-xs font-medium" style={{ backgroundColor: accentColor, color: getContrastColor(accentColor) }}>
                      Accent Button
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: primaryColor }} />
                    <span className="text-xs">Primary: {primaryColor}</span>
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: accentColor }} />
                    <span className="text-xs">Accent: {accentColor}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">Sidebar: {sidebarStyle === "dark" ? "Dark mode" : "Light mode"}</div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex flex-wrap items-center gap-3 border-t pt-6">
          <Button variant="outline" onClick={handleReset} disabled={!hasChanges || saving} data-testid="button-reset-branding">
            <RotateCcw className="w-4 h-4 mr-2" /> Undo Changes
          </Button>
          <Button variant="ghost" onClick={handleResetToDefaults} disabled={saving} className="text-muted-foreground hover:text-destructive" data-testid="button-reset-defaults">
            Reset to Defaults
          </Button>
          <div className="flex-1" />
          <Button onClick={handleSave} disabled={!hasChanges || saving} data-testid="button-save-branding">
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
            Save Branding
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

function ProgrammesDndContent({
  programmesList, setProgrammesList, sectionsList, setSectionsList,
  collapsedSections, toggleSectionCollapse,
  editingSectionId, setEditingSectionId, editingSectionName, setEditingSectionName,
  renameSection, deleteSection,
  isAddSectionOpen, setIsAddSectionOpen, newSectionName, setNewSectionName, createSection,
  formatBillingType, formatAmount, openEditProgramme, deleteProgramme,
}: {
  programmesList: Programme[];
  setProgrammesList: React.Dispatch<React.SetStateAction<Programme[]>>;
  sectionsList: ProgrammeSection[];
  setSectionsList: React.Dispatch<React.SetStateAction<ProgrammeSection[]>>;
  collapsedSections: Set<string>;
  toggleSectionCollapse: (id: string) => void;
  editingSectionId: string | null;
  setEditingSectionId: (id: string | null) => void;
  editingSectionName: string;
  setEditingSectionName: (name: string) => void;
  renameSection: (id: string) => void;
  deleteSection: (id: string) => void;
  isAddSectionOpen: boolean;
  setIsAddSectionOpen: (open: boolean) => void;
  newSectionName: string;
  setNewSectionName: (name: string) => void;
  createSection: () => void;
  formatBillingType: (type: string) => string;
  formatAmount: (amount: number, currency: string) => string;
  openEditProgramme: (p: Programme) => void;
  deleteProgramme: (id: string) => void;
}) {
  const { toast } = useToast();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const sectionMap = new Map(sectionsList.map(s => [s.id, s]));

  const getSectionProgrammes = (sectionId: string | null) => {
    if (sectionId === null) {
      return programmesList
        .filter(p => !p.sectionId || !sectionMap.has(p.sectionId))
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    }
    return programmesList
      .filter(p => p.sectionId === sectionId)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  };

  const findProgrammeSection = (programmeId: string): string | null => {
    const prog = programmesList.find(p => p.id === programmeId);
    if (!prog) return null;
    if (!prog.sectionId || !sectionMap.has(prog.sectionId)) return null;
    return prog.sectionId;
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    if (activeId.startsWith("section-") && overId.startsWith("section-")) {
      const activeSecId = activeId.replace("section-", "");
      const overSecId = overId.replace("section-", "");
      if (activeSecId === overSecId) return;

      const oldIndex = sectionsList.findIndex(s => s.id === activeSecId);
      const newIndex = sectionsList.findIndex(s => s.id === overSecId);
      if (oldIndex === -1 || newIndex === -1) return;

      const newOrder = arrayMove(sectionsList, oldIndex, newIndex);
      setSectionsList(newOrder);
      try {
        await programmeSectionsApi.reorder(newOrder.map(s => s.id));
      } catch {
        toast({ title: "Error", description: "Failed to save section order", variant: "destructive" });
      }
      return;
    }

    if (!activeId.startsWith("section-")) {
      const activeSectionId = findProgrammeSection(activeId);

      let targetSectionId: string | null = null;
      if (overId.startsWith("section-drop-")) {
        targetSectionId = overId.replace("section-drop-", "");
        if (targetSectionId === "uncategorised") targetSectionId = null;
      } else if (overId.startsWith("section-")) {
        targetSectionId = overId.replace("section-", "");
      } else {
        targetSectionId = findProgrammeSection(overId);
      }

      const currentSectionProgs = getSectionProgrammes(targetSectionId);
      let newList = [...programmesList];
      const draggedProg = newList.find(p => p.id === activeId);
      if (!draggedProg) return;

      if (activeSectionId === targetSectionId && !overId.startsWith("section-drop-")) {
        const sectionProgs = [...currentSectionProgs];
        const oldIdx = sectionProgs.findIndex(p => p.id === activeId);
        const newIdx = sectionProgs.findIndex(p => p.id === overId);
        if (oldIdx === -1 || newIdx === -1 || oldIdx === newIdx) return;

        const reordered = arrayMove(sectionProgs, oldIdx, newIdx);
        const updates = reordered.map((p, i) => ({ id: p.id, sectionId: targetSectionId, sortOrder: i }));
        newList = newList.map(p => {
          const u = updates.find(x => x.id === p.id);
          return u ? { ...p, sortOrder: u.sortOrder } : p;
        });
        setProgrammesList(newList);
        try {
          await programmesApi.reorder(updates);
        } catch {
          toast({ title: "Error", description: "Failed to save order", variant: "destructive" });
        }
      } else {
        const newSectionId = targetSectionId;
        const targetProgs = getSectionProgrammes(newSectionId).filter(p => p.id !== activeId);

        let insertIdx = targetProgs.length;
        if (!overId.startsWith("section-drop-") && !overId.startsWith("section-")) {
          const overIdx = targetProgs.findIndex(p => p.id === overId);
          if (overIdx !== -1) insertIdx = overIdx;
        }

        targetProgs.splice(insertIdx, 0, { ...draggedProg, sectionId: newSectionId });

        const updates = targetProgs.map((p, i) => ({ id: p.id, sectionId: newSectionId, sortOrder: i }));

        const oldSectionProgs = getSectionProgrammes(activeSectionId).filter(p => p.id !== activeId);
        const oldUpdates = oldSectionProgs.map((p, i) => ({ id: p.id, sectionId: activeSectionId, sortOrder: i }));

        const allUpdates = [...updates, ...oldUpdates];
        newList = newList.map(p => {
          const u = allUpdates.find(x => x.id === p.id);
          return u ? { ...p, sectionId: u.sectionId, sortOrder: u.sortOrder } : p;
        });
        setProgrammesList(newList);
        try {
          await programmesApi.reorder(allUpdates);
        } catch {
          toast({ title: "Error", description: "Failed to save order", variant: "destructive" });
        }
      }
    }
  };

  const allSectionIds = sectionsList.map(s => `section-${s.id}`);
  const uncategorisedProgs = getSectionProgrammes(null);
  const hasSections = sectionsList.length > 0;

  const renderSectionHeader = (sectionId: string | null, sectionName: string, count: number) => (
    <div
      className="flex items-center justify-between flex-1 py-3 pr-4 bg-muted/50 cursor-pointer hover:bg-muted/70 transition-colors"
      onClick={() => sectionId && toggleSectionCollapse(sectionId)}
    >
      <div className="flex items-center gap-2">
        {sectionId && (
          collapsedSections.has(sectionId) ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
        )}
        {sectionId !== null && editingSectionId === sectionId ? (
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <Input
              value={editingSectionName}
              onChange={(e) => setEditingSectionName(e.target.value)}
              className="h-7 w-48"
              data-testid={`input-rename-section-${sectionId}`}
              onKeyDown={(e) => { if (e.key === "Enter") renameSection(sectionId!); }}
              autoFocus
            />
            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => renameSection(sectionId!)}>
              <CheckCircle2 className="w-3 h-3" />
            </Button>
            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => { setEditingSectionId(null); setEditingSectionName(""); }}>
              <X className="w-3 h-3" />
            </Button>
          </div>
        ) : (
          <span className="font-semibold text-sm">{sectionName}</span>
        )}
        <Badge variant="secondary" className="text-xs">{count}</Badge>
      </div>
      {sectionId && editingSectionId !== sectionId && (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingSectionId(sectionId); setEditingSectionName(sectionName); }} data-testid={`button-rename-section-${sectionId}`}>
            <Edit className="w-3 h-3" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteSection(sectionId)} data-testid={`button-delete-section-${sectionId}`}>
            <Trash2 className="w-3 h-3 text-destructive" />
          </Button>
        </div>
      )}
    </div>
  );

  const renderProgrammeTable = (sectionId: string | null) => {
    const progs = getSectionProgrammes(sectionId);
    const dropId = sectionId || "uncategorised";
    return (
      <DroppableSection sectionId={dropId}>
        {progs.length === 0 ? (
          <div className="px-4 py-4 text-sm text-muted-foreground text-center">
            Drag programmes here or add a new one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8"></TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden sm:table-cell">Billing</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <SortableContext items={progs.map(p => p.id)} strategy={verticalListSortingStrategy}>
                  {progs.map((programme) => (
                    <SortableProgrammeRow
                      key={programme.id}
                      programme={programme}
                      formatBillingType={formatBillingType}
                      formatAmount={formatAmount}
                      onEdit={openEditProgramme}
                      onDelete={deleteProgramme}
                    />
                  ))}
                </SortableContext>
              </TableBody>
            </Table>
          </div>
        )}
      </DroppableSection>
    );
  };

  if (programmesList.length === 0 && sectionsList.length === 0) {
    return (
      <div className="space-y-4">
        <div className="text-center py-8 text-muted-foreground">
          <p>No programmes created yet. Add your first programme to get started.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        {isAddSectionOpen ? (
          <div className="flex items-center gap-2">
            <Input
              value={newSectionName}
              onChange={(e) => setNewSectionName(e.target.value)}
              placeholder="Section name, e.g. Accelerator"
              className="w-56"
              data-testid="input-new-section-name"
              onKeyDown={(e) => e.key === "Enter" && createSection()}
            />
            <Button size="sm" onClick={createSection} data-testid="button-save-section">Save</Button>
            <Button size="sm" variant="ghost" onClick={() => { setIsAddSectionOpen(false); setNewSectionName(""); }}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <Button variant="outline" size="sm" onClick={() => setIsAddSectionOpen(true)} data-testid="button-add-section">
            <Plus className="w-4 h-4 mr-1" />
            Add Section
          </Button>
        )}
        <p className="text-xs text-muted-foreground">Drag the grip handle to reorder sections and programmes, or move programmes between sections.</p>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={allSectionIds} strategy={verticalListSortingStrategy}>
          {sectionsList.map((section) => {
            const isCollapsed = collapsedSections.has(section.id);
            const sectionProgs = getSectionProgrammes(section.id);
            return (
              <SortableSection key={section.id} section={section}>
                <div className="flex-1">
                  {renderSectionHeader(section.id, section.name, sectionProgs.length)}
                  {!isCollapsed && renderProgrammeTable(section.id)}
                </div>
              </SortableSection>
            );
          })}
        </SortableContext>

        {(uncategorisedProgs.length > 0 || !hasSections) && (
          <div className="border rounded-lg overflow-hidden">
            <div className="px-4">
              {renderSectionHeader(null, hasSections ? "Uncategorised" : "All Programmes", uncategorisedProgs.length)}
            </div>
            {renderProgrammeTable(null)}
          </div>
        )}
      </DndContext>
    </div>
  );
}

function SortableProgrammeRow({ programme, formatBillingType, formatAmount, onEdit, onDelete }: {
  programme: Programme;
  formatBillingType: (type: string) => string;
  formatAmount: (amount: number, currency: string) => string;
  onEdit: (p: Programme) => void;
  onDelete: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: programme.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <TableRow ref={setNodeRef} style={style} className={isDragging ? "bg-muted" : ""}>
      <TableCell className="w-8">
        <div {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing p-1">
          <GripVertical className="w-4 h-4 text-muted-foreground" />
        </div>
      </TableCell>
      <TableCell>
        <div>
          <div className="flex items-center gap-2">
            <p className="font-medium">{programme.name}</p>
            {programme.freeTrialEnabled === 1 && (
              <Badge variant="outline" className="text-xs border-green-500 text-green-700 bg-green-50">
                {programme.freeTrialDays ? `${programme.freeTrialDays}-day trial` : "Free trial"}
              </Badge>
            )}
          </div>
          {programme.description && (
            <p className="text-xs text-muted-foreground">{programme.description}</p>
          )}
        </div>
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        <div className="flex flex-col gap-1">
          <Badge variant="outline">{formatBillingType(programme.billingType)}</Badge>
          {programme.billingDuration && (
            <span className="text-xs text-muted-foreground">{programme.billingDuration} payments</span>
          )}
        </div>
      </TableCell>
      <TableCell className="font-mono">
        {formatAmount(programme.amount, programme.currency)}
      </TableCell>
      <TableCell>
        <Badge variant={programme.isActive === 1 ? "default" : "secondary"}>
          {programme.isActive === 1 ? "Active" : "Inactive"}
        </Badge>
      </TableCell>
      <TableCell className="text-right">
        <Button variant="ghost" size="icon" onClick={() => onEdit(programme)} data-testid={`button-edit-programme-${programme.id}`}>
          <Edit className="w-4 h-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={() => onDelete(programme.id)} data-testid={`button-delete-programme-${programme.id}`}>
          <Trash2 className="w-4 h-4 text-destructive" />
        </Button>
      </TableCell>
    </TableRow>
  );
}

function DroppableSection({ sectionId, children }: { sectionId: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `section-drop-${sectionId}` });
  return (
    <div ref={setNodeRef} className={`min-h-[40px] transition-colors ${isOver ? "bg-primary/5 ring-2 ring-primary/20 rounded" : ""}`}>
      {children}
    </div>
  );
}

function SortableSection({ section, children }: { section: ProgrammeSection; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: `section-${section.id}` });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className={`border rounded-lg overflow-hidden ${isDragging ? "ring-2 ring-primary" : ""}`}>
      <div className="flex items-center gap-1 px-2">
        <div {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing p-1">
          <GripVertical className="w-4 h-4 text-muted-foreground" />
        </div>
        {children}
      </div>
    </div>
  );
}

export default function Settings() {
  const { toast } = useToast();
  const { locations, addLocation: storeAddLocation, updateLocation: storeUpdateLocation, deleteLocation: storeDeleteLocation, refreshSchoolProfile, externalLinks, refreshExternalLinks, beltRanks, refreshBeltRanks } = useStore();
  const [belts, setBelts] = useState<Belt[]>([]);
  const [loadingBelts, setLoadingBelts] = useState(false);
  
  // Sync belts from store
  useEffect(() => {
    if (beltRanks && beltRanks.length > 0) {
      setBelts(beltRanks.map(br => ({
        id: br.id,
        name: br.name,
        color: br.color,
        secondaryColor: br.secondaryColor || undefined,
        stripe: br.stripe || undefined,
        stripeCount: br.stripeCount || 0,
        endStripeColor: br.endStripeColor || undefined,
      })));
    }
  }, [beltRanks]);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);

  const [beltRequirements, setBeltRequirements] = useState<BeltRequirement[]>([]);
  const [loadingBeltRequirements, setLoadingBeltRequirements] = useState(false);
  const [isAddRequirementOpen, setIsAddRequirementOpen] = useState(false);
  const [editingRequirement, setEditingRequirement] = useState<BeltRequirement | null>(null);
  const [reqBeltRankId, setReqBeltRankId] = useState("");
  const [reqAttendanceCount, setReqAttendanceCount] = useState(0);
  const [reqWorkshopCount, setReqWorkshopCount] = useState(0);
  const [reqAttendanceWindow, setReqAttendanceWindow] = useState(0);
  const [reqWorkshopWindow, setReqWorkshopWindow] = useState(0);
  const [reqThreshold, setReqThreshold] = useState(80);
  const [savingRequirement, setSavingRequirement] = useState(false);

  // Styles State
  const [stylesList, setStylesList] = useState<Style[]>([]);
  const [loadingStyles, setLoadingStyles] = useState(false);
  const [isAddStyleOpen, setIsAddStyleOpen] = useState(false);
  const [editingStyle, setEditingStyle] = useState<Style | null>(null);
  const [styleName, setStyleName] = useState("");
  const [savingStyle, setSavingStyle] = useState(false);
  const [expandedStyleId, setExpandedStyleId] = useState<string | null>(null);
  const [styleBeltsMap, setStyleBeltsMap] = useState<Record<string, BeltRank[]>>({});
  const [loadingStyleBelts, setLoadingStyleBelts] = useState<string | null>(null);
  const [styleBeltSystemMap, setStyleBeltSystemMap] = useState<Record<string, BeltSystem>>({});

  // Belt Systems State (kept for backward compatibility)
  const [beltSystemsList, setBeltSystemsList] = useState<BeltSystem[]>([]);
  const [loadingBeltSystems, setLoadingBeltSystems] = useState(false);
  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(null);
  const [isAddBeltSystemOpen, setIsAddBeltSystemOpen] = useState(false);
  const [editingBeltSystem, setEditingBeltSystem] = useState<BeltSystem | null>(null);
  const [beltSystemName, setBeltSystemName] = useState("");
  const [savingBeltSystem, setSavingBeltSystem] = useState(false);

  const [selectedBeltSystemForBelts, setSelectedBeltSystemForBelts] = useState<BeltSystem | null>(null);
  const [beltRanksForSystem, setBeltRanksForSystem] = useState<BeltRank[]>([]);
  const [loadingBeltRanksForSystem, setLoadingBeltRanksForSystem] = useState(false);
  const [isAddBeltRankOpen, setIsAddBeltRankOpen] = useState(false);
  const [editingBeltRank, setEditingBeltRank] = useState<BeltRank | null>(null);
  const [beltRankName, setBeltRankName] = useState("");
  const [beltRankColor, setBeltRankColor] = useState("#FFFFFF");
  const [beltRankSecondaryColor, setBeltRankSecondaryColor] = useState<string | null>(null);
  const [beltRankDisplayType, setBeltRankDisplayType] = useState<string>("solid");
  const [beltRankStripe, setBeltRankStripe] = useState<string | null>(null);
  const [beltRankStripeCount, setBeltRankStripeCount] = useState(0);
  const [beltRankEndStripeColor, setBeltRankEndStripeColor] = useState<string | null>(null);
  const [beltRankRequirementsEnabled, setBeltRankRequirementsEnabled] = useState(false);
  const [beltRankReqAttendance, setBeltRankReqAttendance] = useState(20);
  const [beltRankReqWorkshops, setBeltRankReqWorkshops] = useState(0);
  const [beltRankReqAttendanceWindow, setBeltRankReqAttendanceWindow] = useState(90);
  const [beltRankReqWorkshopWindow, setBeltRankReqWorkshopWindow] = useState(0);
  const [beltRankReqThreshold, setBeltRankReqThreshold] = useState(80);
  const [beltRankExistingRequirement, setBeltRankExistingRequirement] = useState<BeltRequirement | null>(null);
  const [styleRequirementsCache, setStyleRequirementsCache] = useState<BeltRequirement[]>([]);
  const [savingBeltRank, setSavingBeltRank] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const handleBeltDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = belts.findIndex((item) => item.id === active.id);
      const newIndex = belts.findIndex((item) => item.id === over.id);
      const reordered = arrayMove(belts, oldIndex, newIndex);
      setBelts(reordered);
      
      try {
        await beltRanksApi.reorder(reordered.map(b => b.id));
        toast({
          title: "Belt Order Updated",
          description: "The belt ranking order has been saved.",
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to save belt order.",
          variant: "destructive",
        });
      }
    }
  };
  
  // Belt State
  const [isAddBeltOpen, setIsAddBeltOpen] = useState(false);
  const [isEditBeltOpen, setIsEditBeltOpen] = useState(false);
  const [editingBelt, setEditingBelt] = useState<Belt | null>(null);
  const [newBeltName, setNewBeltName] = useState("");
  const [newBeltColor, setNewBeltColor] = useState("white");
  const [newBeltSecondaryColor, setNewBeltSecondaryColor] = useState("none");
  const [newBeltDisplayType, setNewBeltDisplayType] = useState("solid");
  const [newBeltStripe, setNewBeltStripe] = useState("none");
  const [newBeltStripeCount, setNewBeltStripeCount] = useState(0);
  const [newBeltEndStripeColor, setNewBeltEndStripeColor] = useState("none");

  // Location State
  const [isAddLocationOpen, setIsAddLocationOpen] = useState(false);
  const [isEditLocationOpen, setIsEditLocationOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  
  const [locationFormName, setLocationFormName] = useState("");
  const [locationFormAddress, setLocationFormAddress] = useState("");
  const [locationFormCountry, setLocationFormCountry] = useState("");
  const [locationFormLogo, setLocationFormLogo] = useState("");
  const [locationFormSchedule, setLocationFormSchedule] = useState<LocationSchedule[]>([]);

  // Schedule Entry State
  const [scheduleDay, setScheduleDay] = useState("Monday");
  const [scheduleTime, setScheduleTime] = useState("");
  const [scheduleActivity, setScheduleActivity] = useState("");

  // Integration State
  const [integrations, setIntegrations] = useState<IntegrationSetting[]>([]);
  const [loadingIntegrations, setLoadingIntegrations] = useState(true);
  const [savingProvider, setSavingProvider] = useState<string | null>(null);
  const [testingProvider, setTestingProvider] = useState<string | null>(null);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

  // Security State
  const [securityCurrentPassword, setSecurityCurrentPassword] = useState("");
  const [securityNewPassword, setSecurityNewPassword] = useState("");
  const [securityConfirmPassword, setSecurityConfirmPassword] = useState("");
  const [securityNewEmail, setSecurityNewEmail] = useState("");
  const [securityEmailPassword, setSecurityEmailPassword] = useState("");
  const [securitySaving, setSecuritySaving] = useState(false);

  // Calendar Sync State
  const [calendarFeedUrl, setCalendarFeedUrl] = useState<string | null>(null);
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [calendarCopied, setCalendarCopied] = useState(false);

  useEffect(() => {
    fetch("/api/account/calendar-token").then(r => r.json()).then(data => {
      setCalendarFeedUrl(data.feedUrl || null);
    }).catch(() => {}).finally(() => setCalendarLoading(false));
  }, []);

  // School Profile State
  const [schoolName, setSchoolName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [savingProfile, setSavingProfile] = useState(false);
  const [calendarShowClasses, setCalendarShowClasses] = useState(true);
  const [calendarShowGradingSessions, setCalendarShowGradingSessions] = useState(true);
  const [savingCalendarSettings, setSavingCalendarSettings] = useState(false);
  const [defaultClassCapacity, setDefaultClassCapacity] = useState(20);
  const [savingCapacity, setSavingCapacity] = useState(false);
  const [language, setLanguage] = useState("en");
  const [savingLanguage, setSavingLanguage] = useState(false);
  const { i18n, t } = useTranslation();
  
  // Integration form state
  const [stripeApiKey, setStripeApiKey] = useState("");
  const [stripeSecretKey, setStripeSecretKey] = useState("");
  const [gocardlessApiKey, setGocardlessApiKey] = useState("");
  const [gocardlessSecretKey, setGocardlessSecretKey] = useState("");
  const [sumupApiKey, setSumupApiKey] = useState("");
  const [gohighlevelApiKey, setGohighlevelApiKey] = useState("");
  const [gohighlevelLocationId, setGohighlevelLocationId] = useState("");
  const [ghlSyncOpen, setGhlSyncOpen] = useState(false);
  const [ghlTags, setGhlTags] = useState<Array<{id: string; name: string}>>([]);
  const [ghlSelectedTags, setGhlSelectedTags] = useState<string[]>([]);
  const [ghlLoadingTags, setGhlLoadingTags] = useState(false);
  const [ghlSyncing, setGhlSyncing] = useState(false);
  const [ghlSyncResult, setGhlSyncResult] = useState<{totalFetched: number; matchedTags: number; synced: number; merged?: number; unchanged?: number; skipped?: number} | null>(null);

  const [budoPulse, setBudoPulse] = useState<any>(null);
  const [budoPulseLoading, setBudoPulseLoading] = useState(true);
  const [budoPulseSaving, setBudoPulseSaving] = useState(false);
  const [budoPulseTesting, setBudoPulseTesting] = useState(false);
  const [bpEnabled, setBpEnabled] = useState(false);
  const [bpWebhookFailed, setBpWebhookFailed] = useState("");
  const [bpWebhookEscalation, setBpWebhookEscalation] = useState("");
  const [bpWebhookRecovered, setBpWebhookRecovered] = useState("");
  const [bpQuietStart, setBpQuietStart] = useState("");
  const [bpQuietEnd, setBpQuietEnd] = useState("");
  const [ghlTagsError, setGhlTagsError] = useState<string | null>(null);
  const [ghlSyncStage, setGhlSyncStage] = useState("NEW_LEAD");

  // External Links State
  const [isAddLinkOpen, setIsAddLinkOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<{ id: string; name: string; url: string } | null>(null);
  const [linkName, setLinkName] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [savingLink, setSavingLink] = useState(false);

  // Award Types State
  const [awardTypes, setAwardTypes] = useState<AwardType[]>([]);
  const [awardSettings, setAwardSettings] = useState<AwardSettings>({ accumulationPeriod: "monthly" });
  const [loadingAwards, setLoadingAwards] = useState(true);
  const [isAddAwardOpen, setIsAddAwardOpen] = useState(false);
  const [editingAward, setEditingAward] = useState<AwardType | null>(null);
  const [awardName, setAwardName] = useState("");
  const [awardPoints, setAwardPoints] = useState(1);
  const [savingAward, setSavingAward] = useState(false);
  const [savingAwardSettings, setSavingAwardSettings] = useState(false);

  // Task Stripe Types State
  interface TaskStripeType {
    id: string;
    name: string;
    colour: string;
    category: 'physical' | 'life_skills';
    description?: string | null;
    displayOrder?: number;
    isActive?: number;
  }
  const [taskStripeTypes, setTaskStripeTypes] = useState<TaskStripeType[]>([]);
  const [loadingTaskStripes, setLoadingTaskStripes] = useState(true);
  const [isAddTaskStripeOpen, setIsAddTaskStripeOpen] = useState(false);
  const [editingTaskStripe, setEditingTaskStripe] = useState<TaskStripeType | null>(null);
  const [taskStripeName, setTaskStripeName] = useState("");
  const [taskStripeColour, setTaskStripeColour] = useState("#3B82F6");
  const [taskStripeCategory, setTaskStripeCategory] = useState<'physical' | 'life_skills'>('physical');
  const [taskStripeDescription, setTaskStripeDescription] = useState("");
  const [savingTaskStripe, setSavingTaskStripe] = useState(false);

  // Programmes State
  const [programmesList, setProgrammesList] = useState<Programme[]>([]);
  const [loadingProgrammes, setLoadingProgrammes] = useState(true);
  const [isAddProgrammeOpen, setIsAddProgrammeOpen] = useState(false);
  const [editingProgramme, setEditingProgramme] = useState<Programme | null>(null);
  const [programmeName, setProgrammeName] = useState("");
  const [programmeDescription, setProgrammeDescription] = useState("");
  const [programmeBillingType, setProgrammeBillingType] = useState("monthly");
  const [programmeAmount, setProgrammeAmount] = useState("");
  const [programmeCurrency, setProgrammeCurrency] = useState("GBP");
  const [programmeBillingDuration, setProgrammeBillingDuration] = useState("");
  const [programmeFreeTrialEnabled, setProgrammeFreeTrialEnabled] = useState(false);
  const [programmeFreeTrialDays, setProgrammeFreeTrialDays] = useState("");
  const [programmeSectionId, setProgrammeSectionId] = useState<string>("");
  const [savingProgramme, setSavingProgramme] = useState(false);

  // Programme Sections State
  const [sectionsList, setSectionsList] = useState<ProgrammeSection[]>([]);
  const [isAddSectionOpen, setIsAddSectionOpen] = useState(false);
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editingSectionName, setEditingSectionName] = useState("");
  const [newSectionName, setNewSectionName] = useState("");
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());

  // Payment Links State
  const [paymentLinksList, setPaymentLinksList] = useState<PaymentLink[]>([]);
  const [loadingPaymentLinks, setLoadingPaymentLinks] = useState(true);
  const [isAddPaymentLinkOpen, setIsAddPaymentLinkOpen] = useState(false);
  const [editingPaymentLink, setEditingPaymentLink] = useState<PaymentLink | null>(null);
  const [paymentLinkName, setPaymentLinkName] = useState("");
  const [paymentLinkUrl, setPaymentLinkUrl] = useState("");
  const [paymentLinkDescription, setPaymentLinkDescription] = useState("");
  const [paymentLinkProgrammeId, setPaymentLinkProgrammeId] = useState<string>("none");
  const [savingPaymentLink, setSavingPaymentLink] = useState(false);

  // Star Levels State
  const [starLevels, setStarLevels] = useState<StarLevel[]>([]);
  const [loadingStarLevels, setLoadingStarLevels] = useState(true);
  const [savingStarLevels, setSavingStarLevels] = useState(false);

  // Star Rewards State (physical rewards at star levels)
  const [starRewards, setStarRewards] = useState<StarReward[]>([]);
  const [loadingStarRewards, setLoadingStarRewards] = useState(true);
  const [isAddStarRewardOpen, setIsAddStarRewardOpen] = useState(false);
  const [editingStarReward, setEditingStarReward] = useState<StarReward | null>(null);
  const [starRewardName, setStarRewardName] = useState("");
  const [starRewardDescription, setStarRewardDescription] = useState("");
  const [starRewardLevelId, setStarRewardLevelId] = useState("");
  const [savingStarReward, setSavingStarReward] = useState(false);

  // Notification Settings State
  const [newStudentNotification, setNewStudentNotification] = useState(true);
  const [attendanceAlerts, setAttendanceAlerts] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [loadingNotifications, setLoadingNotifications] = useState(true);

  const fetchBeltRequirements = async () => {
    setLoadingBeltRequirements(true);
    try {
      const data = await beltRequirementsApi.getAll();
      setBeltRequirements(data);
    } catch (error) {
      console.error('Failed to fetch belt requirements:', error);
    } finally {
      setLoadingBeltRequirements(false);
    }
  };

  useEffect(() => {
    fetchBeltRequirements();
    fetchStyles();
  }, []);

  const fetchStyles = async () => {
    setLoadingStyles(true);
    try {
      const data = await stylesApi.getAll();
      setStylesList(data);
      if (data.length > 0 && !selectedStyleId) {
        setSelectedStyleId(data[0].id);
      }
    } catch (error) {
      console.error('Failed to fetch styles:', error);
    } finally {
      setLoadingStyles(false);
    }
  };

  const loadBeltsForStyle = async (styleId: string): Promise<BeltSystem | null> => {
    if (styleBeltsMap[styleId] && styleBeltSystemMap[styleId]) {
      return styleBeltSystemMap[styleId];
    }
    setLoadingStyleBelts(styleId);
    try {
      const beltSystem = await stylesApi.getDefaultBeltSystem(styleId);
      setStyleBeltSystemMap(prev => ({ ...prev, [styleId]: beltSystem }));
      const belts = await beltSystemsApi.getBeltRanks(beltSystem.id);
      setStyleBeltsMap(prev => ({ ...prev, [styleId]: belts }));
      return beltSystem;
    } catch (error) {
      console.error('Failed to fetch belts for style:', error);
      setStyleBeltsMap(prev => ({ ...prev, [styleId]: [] }));
      return null;
    } finally {
      setLoadingStyleBelts(null);
    }
  };

  const handleStyleExpand = async (styleId: string) => {
    if (expandedStyleId === styleId) {
      setExpandedStyleId(null);
      setSelectedBeltSystemForBelts(null);
    } else {
      setExpandedStyleId(styleId);
      const beltSystem = await loadBeltsForStyle(styleId);
      if (beltSystem) {
        setSelectedBeltSystemForBelts(beltSystem);
        try {
          const reqs = await beltRequirementsApi.getAll();
          setStyleRequirementsCache(reqs);
        } catch (error) {
          console.error('Failed to fetch belt requirements:', error);
        }
      }
    }
  };

  const handleAddBeltToStyle = async (styleId: string) => {
    const beltSystem = styleBeltSystemMap[styleId];
    if (beltSystem) {
      setSelectedBeltSystemForBelts(beltSystem);
      setIsAddBeltRankOpen(true);
    }
  };

  const refreshBeltsForStyle = async (styleId: string) => {
    const beltSystem = styleBeltSystemMap[styleId];
    if (beltSystem) {
      const belts = await beltSystemsApi.getBeltRanks(beltSystem.id);
      setStyleBeltsMap(prev => ({ ...prev, [styleId]: belts }));
    }
  };

  const handleMoveBelt = async (styleId: string, index: number, direction: "up" | "down") => {
    const belts = styleBeltsMap[styleId];
    const beltSystem = styleBeltSystemMap[styleId];
    if (!belts || !beltSystem) return;
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= belts.length) return;
    const reordered = [...belts];
    [reordered[index], reordered[newIndex]] = [reordered[newIndex], reordered[index]];
    setStyleBeltsMap(prev => ({ ...prev, [styleId]: reordered }));
    try {
      await beltSystemsApi.reorderBeltRanks(beltSystem.id, reordered.map(b => b.id));
    } catch (error) {
      console.error("Failed to reorder belts:", error);
      setStyleBeltsMap(prev => ({ ...prev, [styleId]: belts }));
    }
  };

  const fetchBeltSystems = async (styleId: string) => {
    setLoadingBeltSystems(true);
    try {
      const data = await beltSystemsApi.getAll(styleId);
      setBeltSystemsList(data);
    } catch (error) {
      console.error('Failed to fetch belt systems:', error);
    } finally {
      setLoadingBeltSystems(false);
    }
  };

  useEffect(() => {
    if (selectedStyleId) {
      fetchBeltSystems(selectedStyleId);
      setSelectedBeltSystemForBelts(null);
      setBeltRanksForSystem([]);
    }
  }, [selectedStyleId]);

  const handleSaveStyle = async () => {
    if (!styleName.trim()) {
      toast({ title: "Error", description: "Please enter a style name", variant: "destructive" });
      return;
    }
    setSavingStyle(true);
    try {
      if (editingStyle) {
        await stylesApi.update(editingStyle.id, { name: styleName });
        toast({ title: "Style Updated", description: "The style has been updated successfully." });
      } else {
        await stylesApi.create({ name: styleName, isActive: 1, isDefault: stylesList.length === 0 ? 1 : 0, sortOrder: stylesList.length });
        toast({ title: "Style Added", description: "The new style has been added successfully." });
      }
      await fetchStyles();
      setIsAddStyleOpen(false);
      setEditingStyle(null);
      setStyleName("");
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to save style", variant: "destructive" });
    } finally {
      setSavingStyle(false);
    }
  };

  const handleDeleteStyle = async (id: string) => {
    try {
      await stylesApi.delete(id);
      toast({ title: "Style Deleted", description: "The style has been deleted successfully." });
      await fetchStyles();
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete style", variant: "destructive" });
    }
  };

  const handleSetDefaultStyle = async (id: string) => {
    try {
      await stylesApi.setDefault(id);
      toast({ title: "Default Style Set", description: "The default style has been updated." });
      await fetchStyles();
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to set default style", variant: "destructive" });
    }
  };

  const handleSaveBeltSystem = async () => {
    if (!beltSystemName.trim() || !selectedStyleId) {
      toast({ title: "Error", description: "Please enter a belt system name", variant: "destructive" });
      return;
    }
    setSavingBeltSystem(true);
    try {
      if (editingBeltSystem) {
        await beltSystemsApi.update(editingBeltSystem.id, { name: beltSystemName });
        toast({ title: "Belt System Updated", description: "The belt system has been updated successfully." });
      } else {
        await beltSystemsApi.create({ 
          name: beltSystemName, 
          styleId: selectedStyleId, 
          isActive: 1, 
          isDefaultForStyle: beltSystemsList.length === 0 ? 1 : 0 
        });
        toast({ title: "Belt System Added", description: "The new belt system has been added successfully." });
      }
      await fetchBeltSystems(selectedStyleId);
      setIsAddBeltSystemOpen(false);
      setEditingBeltSystem(null);
      setBeltSystemName("");
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to save belt system", variant: "destructive" });
    } finally {
      setSavingBeltSystem(false);
    }
  };

  const handleDeleteBeltSystem = async (id: string) => {
    try {
      await beltSystemsApi.delete(id);
      toast({ title: "Belt System Deleted", description: "The belt system has been deleted successfully." });
      if (selectedStyleId) {
        await fetchBeltSystems(selectedStyleId);
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete belt system", variant: "destructive" });
    }
  };

  const handleSetDefaultBeltSystem = async (beltSystemId: string) => {
    if (!selectedStyleId) return;
    try {
      await beltSystemsApi.setDefault(beltSystemId, selectedStyleId);
      toast({ title: "Default Belt System Set", description: "The default belt system has been updated." });
      await fetchBeltSystems(selectedStyleId);
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to set default belt system", variant: "destructive" });
    }
  };

  const fetchBeltRanksForSystem = async (beltSystemId: string) => {
    setLoadingBeltRanksForSystem(true);
    try {
      const data = await beltSystemsApi.getBeltRanks(beltSystemId);
      setBeltRanksForSystem(data);
    } catch (error) {
      toast({ title: "Error", description: "Failed to fetch belt ranks", variant: "destructive" });
      setBeltRanksForSystem([]);
    } finally {
      setLoadingBeltRanksForSystem(false);
    }
  };

  const handleManageBelts = (system: BeltSystem) => {
    setSelectedBeltSystemForBelts(system);
    fetchBeltRanksForSystem(system.id);
  };

  const handleSaveBeltRank = async () => {
    if (!beltRankName.trim() || !selectedBeltSystemForBelts) {
      toast({ title: "Error", description: "Please enter a belt name", variant: "destructive" });
      return;
    }
    setSavingBeltRank(true);
    try {
      let savedBeltId: string;
      if (editingBeltRank) {
        await beltSystemsApi.updateBeltRank(selectedBeltSystemForBelts.id, editingBeltRank.id, {
          name: beltRankName,
          color: beltRankColor,
          secondaryColor: beltRankSecondaryColor,
          beltDisplayType: beltRankDisplayType,
          stripe: beltRankStripe,
          stripeCount: beltRankStripeCount,
          endStripeColor: beltRankEndStripeColor,
        });
        savedBeltId = editingBeltRank.id;
      } else {
        const created = await beltSystemsApi.createBeltRank(selectedBeltSystemForBelts.id, {
          name: beltRankName,
          color: beltRankColor,
          secondaryColor: beltRankSecondaryColor,
          beltDisplayType: beltRankDisplayType,
          sortOrder: beltRanksForSystem.length,
          stripe: beltRankStripe,
          stripeCount: beltRankStripeCount,
          endStripeColor: beltRankEndStripeColor,
        } as any);
        savedBeltId = created.id;
      }

      if (beltRankRequirementsEnabled) {
        if (beltRankExistingRequirement) {
          await beltRequirementsApi.update(beltRankExistingRequirement.id, {
            requiredAttendanceCount: beltRankReqAttendance,
            requiredWorkshopCount: beltRankReqWorkshops,
            attendanceWindowDays: beltRankReqAttendanceWindow,
            workshopWindowDays: beltRankReqWorkshopWindow,
            nearlyReadyThreshold: beltRankReqThreshold,
          });
        } else {
          await beltRequirementsApi.create({
            beltRankId: savedBeltId,
            requiredAttendanceCount: beltRankReqAttendance,
            requiredWorkshopCount: beltRankReqWorkshops,
            attendanceWindowDays: beltRankReqAttendanceWindow,
            workshopWindowDays: beltRankReqWorkshopWindow,
            nearlyReadyThreshold: beltRankReqThreshold,
          });
        }
      } else if (beltRankExistingRequirement) {
        await beltRequirementsApi.delete(beltRankExistingRequirement.id);
      }

      const updatedReqs = await beltRequirementsApi.getAll();
      setStyleRequirementsCache(updatedReqs);
      setBeltRequirements(updatedReqs);

      toast({ title: editingBeltRank ? "Belt Updated" : "Belt Added", description: editingBeltRank ? "The belt has been updated successfully." : "The new belt has been added successfully." });
      setIsAddBeltRankOpen(false);
      setEditingBeltRank(null);
      setBeltRankName("");
      setBeltRankColor("#FFFFFF");
      setBeltRankSecondaryColor(null);
      setBeltRankDisplayType("solid");
      setBeltRankStripe(null);
      setBeltRankStripeCount(0);
      setBeltRankEndStripeColor(null);
      setBeltRankRequirementsEnabled(false);
      setBeltRankReqAttendance(20);
      setBeltRankReqWorkshops(0);
      setBeltRankReqAttendanceWindow(90);
      setBeltRankReqWorkshopWindow(0);
      setBeltRankReqThreshold(80);
      setBeltRankExistingRequirement(null);
      await fetchBeltRanksForSystem(selectedBeltSystemForBelts.id);
      if (expandedStyleId) {
        await refreshBeltsForStyle(expandedStyleId);
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to save belt", variant: "destructive" });
    } finally {
      setSavingBeltRank(false);
    }
  };

  const handleDeleteBeltRank = async (id: string) => {
    if (!selectedBeltSystemForBelts) return;
    try {
      await beltSystemsApi.deleteBeltRank(selectedBeltSystemForBelts.id, id);
      toast({ title: "Belt Deleted", description: "The belt has been deleted successfully." });
      await fetchBeltRanksForSystem(selectedBeltSystemForBelts.id);
      if (expandedStyleId) {
        await refreshBeltsForStyle(expandedStyleId);
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete belt", variant: "destructive" });
    }
  };

  const handleBeltRankDragEnd = async (event: any) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !selectedBeltSystemForBelts) return;

    const oldIndex = beltRanksForSystem.findIndex(b => b.id === active.id);
    const newIndex = beltRanksForSystem.findIndex(b => b.id === over.id);

    const newOrder = [...beltRanksForSystem];
    const [removed] = newOrder.splice(oldIndex, 1);
    newOrder.splice(newIndex, 0, removed);
    setBeltRanksForSystem(newOrder);

    try {
      await beltSystemsApi.reorderBeltRanks(selectedBeltSystemForBelts.id, newOrder.map(b => b.id));
      if (expandedStyleId) {
        await refreshBeltsForStyle(expandedStyleId);
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to reorder belts", variant: "destructive" });
      fetchBeltRanksForSystem(selectedBeltSystemForBelts.id);
    }
  };

  const resetRequirementForm = () => {
    setReqBeltRankId("");
    setReqAttendanceCount(0);
    setReqWorkshopCount(0);
    setReqAttendanceWindow(0);
    setReqWorkshopWindow(0);
    setReqThreshold(80);
    setEditingRequirement(null);
  };

  const openAddRequirement = () => {
    resetRequirementForm();
    setIsAddRequirementOpen(true);
  };

  const openEditRequirement = (req: BeltRequirement) => {
    setEditingRequirement(req);
    setReqBeltRankId(req.beltRankId);
    setReqAttendanceCount(req.requiredAttendanceCount);
    setReqWorkshopCount(req.requiredWorkshopCount);
    setReqAttendanceWindow(req.attendanceWindowDays);
    setReqWorkshopWindow(req.workshopWindowDays);
    setReqThreshold(req.nearlyReadyThreshold);
    setIsAddRequirementOpen(true);
  };

  const saveRequirement = async () => {
    if (!reqBeltRankId) return;
    setSavingRequirement(true);
    try {
      if (editingRequirement) {
        const updated = await beltRequirementsApi.update(editingRequirement.id, {
          requiredAttendanceCount: reqAttendanceCount,
          requiredWorkshopCount: reqWorkshopCount,
          attendanceWindowDays: reqAttendanceWindow,
          workshopWindowDays: reqWorkshopWindow,
          nearlyReadyThreshold: reqThreshold,
        });
        setBeltRequirements(prev => prev.map(r => r.id === updated.id ? updated : r));
        toast({ title: "Updated", description: "Belt requirement updated" });
      } else {
        const created = await beltRequirementsApi.create({
          beltRankId: reqBeltRankId,
          requiredAttendanceCount: reqAttendanceCount,
          requiredWorkshopCount: reqWorkshopCount,
          attendanceWindowDays: reqAttendanceWindow,
          workshopWindowDays: reqWorkshopWindow,
          nearlyReadyThreshold: reqThreshold,
        });
        setBeltRequirements(prev => [...prev, created]);
        toast({ title: "Created", description: "Belt requirement created" });
      }
      setIsAddRequirementOpen(false);
      resetRequirementForm();
    } catch (error) {
      toast({ title: "Error", description: "Failed to save belt requirement", variant: "destructive" });
    } finally {
      setSavingRequirement(false);
    }
  };

  const deleteRequirement = async (id: string) => {
    try {
      await beltRequirementsApi.delete(id);
      setBeltRequirements(prev => prev.filter(r => r.id !== id));
      toast({ title: "Deleted", description: "Belt requirement deleted" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete requirement", variant: "destructive" });
    }
  };

  // Load notification settings
  useEffect(() => {
    const loadNotificationSettings = async () => {
      try {
        const response = await fetch('/api/integration-settings/notifications');
        if (response.ok) {
          const data = await response.json();
          if (data && data.metadata) {
            const settings = JSON.parse(data.metadata);
            setNewStudentNotification(settings.newStudentNotification ?? true);
            setAttendanceAlerts(settings.attendanceAlerts ?? false);
          }
        }
      } catch (error) {
        console.error('Failed to load notification settings:', error);
      } finally {
        setLoadingNotifications(false);
      }
    };
    loadNotificationSettings();
  }, []);

  const saveNotificationSettings = async () => {
    setSavingNotifications(true);
    try {
      const response = await fetch('/api/integration-settings/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'notifications',
          metadata: JSON.stringify({
            newStudentNotification,
            attendanceAlerts,
          }),
          isEnabled: 1,
          isConfigured: 1,
        }),
      });
      if (response.ok) {
        toast({
          title: "Settings Saved",
          description: "Notification preferences have been updated.",
        });
      } else {
        throw new Error('Failed to save');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save notification settings.",
        variant: "destructive",
      });
    } finally {
      setSavingNotifications(false);
    }
  };

  const saveExternalLink = async () => {
    if (!linkName || !linkUrl) {
      toast({ title: "Error", description: "Please fill in both name and URL", variant: "destructive" });
      return;
    }
    setSavingLink(true);
    try {
      const method = editingLink ? 'PATCH' : 'POST';
      const url = editingLink ? `/api/external-links/${editingLink.id}` : '/api/external-links';
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: linkName, url: linkUrl }),
      });
      if (response.ok) {
        await refreshExternalLinks();
        setIsAddLinkOpen(false);
        setEditingLink(null);
        setLinkName("");
        setLinkUrl("");
        toast({ title: "Success", description: editingLink ? "Link updated" : "Link added" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to save link", variant: "destructive" });
    } finally {
      setSavingLink(false);
    }
  };

  const deleteExternalLink = async (id: string) => {
    try {
      const response = await fetch(`/api/external-links/${id}`, { method: 'DELETE' });
      if (response.ok) {
        await refreshExternalLinks();
        toast({ title: "Deleted", description: "Link removed from sidebar" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete link", variant: "destructive" });
    }
  };

  const openEditLink = (link: { id: string; name: string; url: string }) => {
    setEditingLink(link);
    setLinkName(link.name);
    setLinkUrl(link.url);
    setIsAddLinkOpen(true);
  };

  useEffect(() => {
    fetchIntegrations();
    fetchSchoolProfile();
    fetchLocale();
    fetchAwardData();
    fetchTaskStripes();
    fetchProgrammes();
    fetchProgrammeSections();
    fetchPaymentLinks();
    fetchStarLevels();
    fetchStarRewards();
    fetchBudoPulse();
  }, []);

  const fetchBudoPulse = async () => {
    try {
      const r = await fetch("/api/integrations/budo-pulse", { credentials: "include" });
      if (r.ok) {
        const data = await r.json();
        if (data) {
          setBudoPulse(data);
          setBpEnabled(!!data.enabled);
          setBpWebhookFailed(data.webhookUrlPaymentFailed || "");
          setBpWebhookEscalation(data.webhookUrlPaymentFailedEscalation || "");
          setBpWebhookRecovered(data.webhookUrlPaymentRecovered || "");
          setBpQuietStart(data.quietHoursStart || "");
          setBpQuietEnd(data.quietHoursEnd || "");
        }
      }
    } catch (e) {}
    setBudoPulseLoading(false);
  };

  const saveBudoPulse = async () => {
    setBudoPulseSaving(true);
    try {
      const r = await fetch("/api/integrations/budo-pulse", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          enabled: bpEnabled,
          webhookUrlPaymentFailed: bpWebhookFailed || null,
          webhookUrlPaymentFailedEscalation: bpWebhookEscalation || null,
          webhookUrlPaymentRecovered: bpWebhookRecovered || null,
          quietHoursStart: bpQuietStart || null,
          quietHoursEnd: bpQuietEnd || null,
        }),
      });
      if (r.ok) {
        const data = await r.json();
        setBudoPulse(data);
        toast({ title: "Saved", description: "Budo Pulse settings updated" });
      }
    } catch (e) {
      toast({ title: "Error", description: "Failed to save settings", variant: "destructive" });
    }
    setBudoPulseSaving(false);
  };

  const testBudoPulse = async () => {
    setBudoPulseTesting(true);
    try {
      const r = await fetch("/api/integrations/budo-pulse/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const data = await r.json();
      if (data.success) {
        toast({ title: "Test Sent", description: "Test webhook delivered successfully" });
      } else {
        toast({ title: "Test Failed", description: `Webhook returned status ${data.status}`, variant: "destructive" });
      }
    } catch (e) {
      toast({ title: "Error", description: "Test request failed", variant: "destructive" });
    }
    setBudoPulseTesting(false);
  };

  // Award Functions
  const fetchAwardData = async () => {
    setLoadingAwards(true);
    try {
      const [types, settings] = await Promise.all([
        awardTypesApi.getAll(),
        awardSettingsApi.get(),
      ]);
      setAwardTypes(types);
      setAwardSettings(settings);
    } catch (error) {
      console.error('Failed to fetch award data:', error);
    } finally {
      setLoadingAwards(false);
    }
  };

  const saveAwardType = async () => {
    if (!awardName.trim()) {
      toast({ title: "Error", description: "Please enter an award name", variant: "destructive" });
      return;
    }
    setSavingAward(true);
    try {
      if (editingAward) {
        const updated = await awardTypesApi.update(editingAward.id, { name: awardName, pointValue: awardPoints });
        setAwardTypes(prev => prev.map(a => a.id === updated.id ? updated : a));
        toast({ title: "Success", description: "Award type updated" });
      } else {
        const created = await awardTypesApi.create({ name: awardName, pointValue: awardPoints, isActive: 1 });
        setAwardTypes(prev => [...prev, created]);
        toast({ title: "Success", description: "Award type created" });
      }
      setIsAddAwardOpen(false);
      setEditingAward(null);
      setAwardName("");
      setAwardPoints(1);
    } catch (error) {
      toast({ title: "Error", description: "Failed to save award type", variant: "destructive" });
    } finally {
      setSavingAward(false);
    }
  };

  const deleteAwardType = async (id: string) => {
    try {
      await awardTypesApi.delete(id);
      setAwardTypes(prev => prev.filter(a => a.id !== id));
      toast({ title: "Deleted", description: "Award type removed" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete award type", variant: "destructive" });
    }
  };

  const toggleAwardActive = async (award: AwardType) => {
    try {
      const updated = await awardTypesApi.update(award.id, { isActive: award.isActive === 1 ? 0 : 1 });
      setAwardTypes(prev => prev.map(a => a.id === updated.id ? updated : a));
    } catch (error) {
      toast({ title: "Error", description: "Failed to update award", variant: "destructive" });
    }
  };

  const openEditAward = (award: AwardType) => {
    setEditingAward(award);
    setAwardName(award.name);
    setAwardPoints(award.pointValue);
    setIsAddAwardOpen(true);
  };

  // Task Stripe Functions
  const fetchTaskStripes = async () => {
    setLoadingTaskStripes(true);
    try {
      const response = await fetch('/api/task-stripe-types');
      if (response.ok) {
        const data = await response.json();
        setTaskStripeTypes(data);
      }
    } catch (error) {
      console.error('Failed to fetch task stripes:', error);
    } finally {
      setLoadingTaskStripes(false);
    }
  };

  const saveTaskStripe = async () => {
    if (!taskStripeName.trim()) {
      toast({ title: "Error", description: "Please enter a stripe name", variant: "destructive" });
      return;
    }
    setSavingTaskStripe(true);
    try {
      if (editingTaskStripe) {
        const response = await fetch(`/api/task-stripe-types/${editingTaskStripe.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: taskStripeName,
            colour: taskStripeColour,
            category: taskStripeCategory,
            description: taskStripeDescription || null,
          }),
        });
        if (response.ok) {
          const updated = await response.json();
          setTaskStripeTypes(prev => prev.map(s => s.id === updated.id ? updated : s));
          toast({ title: "Success", description: "Task stripe updated" });
        }
      } else {
        const response = await fetch('/api/task-stripe-types', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: taskStripeName,
            colour: taskStripeColour,
            category: taskStripeCategory,
            description: taskStripeDescription || null,
          }),
        });
        if (response.ok) {
          const created = await response.json();
          setTaskStripeTypes(prev => [...prev, created]);
          toast({ title: "Success", description: "Task stripe created" });
        }
      }
      setIsAddTaskStripeOpen(false);
      setEditingTaskStripe(null);
      setTaskStripeName("");
      setTaskStripeColour("#3B82F6");
      setTaskStripeCategory('physical');
      setTaskStripeDescription("");
    } catch (error) {
      toast({ title: "Error", description: "Failed to save task stripe", variant: "destructive" });
    } finally {
      setSavingTaskStripe(false);
    }
  };

  const deleteTaskStripe = async (id: string) => {
    try {
      const response = await fetch(`/api/task-stripe-types/${id}`, { method: 'DELETE' });
      if (response.ok) {
        setTaskStripeTypes(prev => prev.filter(s => s.id !== id));
        toast({ title: "Deleted", description: "Task stripe removed" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete task stripe", variant: "destructive" });
    }
  };

  const openEditTaskStripe = (stripe: TaskStripeType) => {
    setEditingTaskStripe(stripe);
    setTaskStripeName(stripe.name);
    setTaskStripeColour(stripe.colour);
    setTaskStripeCategory(stripe.category);
    setTaskStripeDescription(stripe.description || "");
    setIsAddTaskStripeOpen(true);
  };

  // Programme Section Functions
  const fetchProgrammeSections = async () => {
    try {
      const sections = await programmeSectionsApi.getAll();
      setSectionsList(sections);
    } catch (error) {
      console.error("Failed to fetch programme sections:", error);
    }
  };

  const createSection = async () => {
    if (!newSectionName.trim()) return;
    try {
      const created = await programmeSectionsApi.create({ name: newSectionName.trim(), sortOrder: sectionsList.length });
      setSectionsList(prev => [...prev, created]);
      setNewSectionName("");
      setIsAddSectionOpen(false);
      toast({ title: "Created", description: "Section created" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to create section", variant: "destructive" });
    }
  };

  const renameSection = async (id: string) => {
    if (!editingSectionName.trim()) return;
    try {
      const updated = await programmeSectionsApi.update(id, { name: editingSectionName.trim() });
      setSectionsList(prev => prev.map(s => s.id === id ? updated : s));
      setEditingSectionId(null);
      setEditingSectionName("");
    } catch (error) {
      toast({ title: "Error", description: "Failed to rename section", variant: "destructive" });
    }
  };

  const deleteSection = async (id: string) => {
    try {
      await programmeSectionsApi.delete(id);
      setSectionsList(prev => prev.filter(s => s.id !== id));
      setProgrammesList(prev => prev.map(p => p.sectionId === id ? { ...p, sectionId: null } : p));
      toast({ title: "Deleted", description: "Section removed. Programmes moved to Uncategorised." });
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete section", variant: "destructive" });
    }
  };

  const toggleSectionCollapse = (sectionId: string) => {
    setCollapsedSections(prev => {
      const next = new Set(prev);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  };

  // Programme Functions
  const fetchProgrammes = async () => {
    setLoadingProgrammes(true);
    try {
      const progs = await programmesApi.getAll();
      setProgrammesList(progs);
    } catch (error) {
      console.error("Failed to fetch programmes:", error);
      toast({ title: "Error", description: "Failed to load programmes", variant: "destructive" });
    } finally {
      setLoadingProgrammes(false);
    }
  };

  const saveProgramme = async () => {
    if (!programmeName) {
      toast({ title: "Error", description: "Programme name is required", variant: "destructive" });
      return;
    }
    const parsedAmount = programmeAmount ? parseFloat(programmeAmount) : 0;
    if (isNaN(parsedAmount) || parsedAmount < 0) {
      toast({ title: "Error", description: "Amount must be zero or a positive number", variant: "destructive" });
      return;
    }
    setSavingProgramme(true);
    try {
      const amountInPence = Math.round(parsedAmount * 100);
      if (editingProgramme) {
        const updated = await programmesApi.update(editingProgramme.id, {
          name: programmeName,
          description: programmeDescription || null,
          sectionId: programmeSectionId || null,
          billingType: programmeBillingType,
          billingDuration: programmeBillingDuration && programmeBillingDuration !== "custom" ? parseInt(programmeBillingDuration) : null,
          amount: amountInPence,
          currency: programmeCurrency,
          freeTrialEnabled: programmeFreeTrialEnabled ? 1 : 0,
          freeTrialDays: programmeFreeTrialEnabled && programmeFreeTrialDays ? parseInt(programmeFreeTrialDays) : null,
        });
        setProgrammesList(prev => prev.map(p => p.id === updated.id ? updated : p));
        toast({ title: "Updated", description: "Programme updated successfully" });
      } else {
        const created = await programmesApi.create({
          name: programmeName,
          description: programmeDescription || null,
          sectionId: programmeSectionId || null,
          billingType: programmeBillingType,
          billingDuration: programmeBillingDuration && programmeBillingDuration !== "custom" ? parseInt(programmeBillingDuration) : null,
          amount: amountInPence,
          currency: programmeCurrency,
          freeTrialEnabled: programmeFreeTrialEnabled ? 1 : 0,
          freeTrialDays: programmeFreeTrialEnabled && programmeFreeTrialDays ? parseInt(programmeFreeTrialDays) : null,
          isActive: 1,
        });
        setProgrammesList(prev => [...prev, created]);
        toast({ title: "Created", description: "Programme created successfully" });
      }
      resetProgrammeForm();
    } catch (error) {
      toast({ title: "Error", description: "Failed to save programme", variant: "destructive" });
    } finally {
      setSavingProgramme(false);
    }
  };

  const deleteProgramme = async (id: string) => {
    try {
      await programmesApi.delete(id);
      setProgrammesList(prev => prev.filter(p => p.id !== id));
      toast({ title: "Deleted", description: "Programme removed" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete programme", variant: "destructive" });
    }
  };

  const openEditProgramme = (programme: Programme) => {
    setEditingProgramme(programme);
    setProgrammeName(programme.name);
    setProgrammeDescription(programme.description || "");
    setProgrammeSectionId(programme.sectionId || "");
    setProgrammeBillingType(programme.billingType);
    setProgrammeBillingDuration(programme.billingDuration ? String(programme.billingDuration) : "");
    setProgrammeAmount((programme.amount / 100).toFixed(2));
    setProgrammeCurrency(programme.currency);
    setProgrammeFreeTrialEnabled(programme.freeTrialEnabled === 1);
    setProgrammeFreeTrialDays(programme.freeTrialDays ? String(programme.freeTrialDays) : "");
    setIsAddProgrammeOpen(true);
  };

  const resetProgrammeForm = () => {
    setEditingProgramme(null);
    setProgrammeName("");
    setProgrammeDescription("");
    setProgrammeSectionId("");
    setProgrammeBillingType("monthly");
    setProgrammeBillingDuration("");
    setProgrammeAmount("");
    setProgrammeCurrency("GBP");
    setProgrammeFreeTrialEnabled(false);
    setProgrammeFreeTrialDays("");
    setIsAddProgrammeOpen(false);
  };

  const formatBillingType = (type: string) => {
    const types: Record<string, string> = {
      monthly: "Monthly",
      weekly: "Weekly",
      annual: "Annual",
      one_time: "One-time",
    };
    return types[type] || type;
  };

  const formatAmount = (amount: number, currency: string) => {
    const symbols: Record<string, string> = { GBP: "£", USD: "$", EUR: "€", NOK: "kr ", DKK: "kr ", SEK: "kr ", CZK: "Kč ", PLN: "zł ", HUF: "Ft ", RON: "lei ", CHF: "Fr ", JPY: "¥", AUD: "A$", CAD: "C$", NZD: "NZ$" };
    return `${symbols[currency] || currency}${(amount / 100).toFixed(2)}`;
  };

  // Payment Link Functions
  const fetchPaymentLinks = async () => {
    setLoadingPaymentLinks(true);
    try {
      const links = await paymentLinksApi.getAll();
      setPaymentLinksList(links);
    } catch (error) {
      console.error("Failed to fetch payment links:", error);
      toast({ title: "Error", description: "Failed to load payment links", variant: "destructive" });
    } finally {
      setLoadingPaymentLinks(false);
    }
  };

  const savePaymentLink = async () => {
    if (!paymentLinkName || !paymentLinkUrl) {
      toast({ title: "Error", description: "Name and URL are required", variant: "destructive" });
      return;
    }
    setSavingPaymentLink(true);
    try {
      const programmeIdValue = paymentLinkProgrammeId === "none" || !paymentLinkProgrammeId ? null : paymentLinkProgrammeId;
      if (editingPaymentLink) {
        const updated = await paymentLinksApi.update(editingPaymentLink.id, {
          name: paymentLinkName,
          url: paymentLinkUrl,
          description: paymentLinkDescription || null,
          programmeId: programmeIdValue,
        });
        setPaymentLinksList(prev => prev.map(l => l.id === updated.id ? updated : l));
        toast({ title: "Updated", description: "Payment link updated successfully" });
      } else {
        const created = await paymentLinksApi.create({
          name: paymentLinkName,
          url: paymentLinkUrl,
          description: paymentLinkDescription || null,
          programmeId: programmeIdValue,
          isActive: 1,
        });
        setPaymentLinksList(prev => [...prev, created]);
        toast({ title: "Created", description: "Payment link created successfully" });
      }
      resetPaymentLinkForm();
    } catch (error) {
      toast({ title: "Error", description: "Failed to save payment link", variant: "destructive" });
    } finally {
      setSavingPaymentLink(false);
    }
  };

  const deletePaymentLink = async (id: string) => {
    try {
      await paymentLinksApi.delete(id);
      setPaymentLinksList(prev => prev.filter(l => l.id !== id));
      toast({ title: "Deleted", description: "Payment link removed" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete payment link", variant: "destructive" });
    }
  };

  const openEditPaymentLink = (link: PaymentLink) => {
    setEditingPaymentLink(link);
    setPaymentLinkName(link.name);
    setPaymentLinkUrl(link.url);
    setPaymentLinkDescription(link.description || "");
    setPaymentLinkProgrammeId(link.programmeId || "none");
    setIsAddPaymentLinkOpen(true);
  };

  const resetPaymentLinkForm = () => {
    setEditingPaymentLink(null);
    setPaymentLinkName("");
    setPaymentLinkUrl("");
    setPaymentLinkDescription("");
    setPaymentLinkProgrammeId("none");
    setIsAddPaymentLinkOpen(false);
  };

  const saveAwardSettings = async () => {
    setSavingAwardSettings(true);
    try {
      const updated = await awardSettingsApi.update(awardSettings);
      setAwardSettings(updated);
      toast({ title: "Success", description: "Award settings saved" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to save settings", variant: "destructive" });
    } finally {
      setSavingAwardSettings(false);
    }
  };

  // Star Levels Functions
  const fetchStarLevels = async () => {
    setLoadingStarLevels(true);
    try {
      const levels = await starLevelsApi.getAll();
      setStarLevels(levels);
    } catch (error) {
      console.error('Failed to fetch star levels:', error);
    } finally {
      setLoadingStarLevels(false);
    }
  };

  const updateStarLevel = (index: number, field: keyof StarLevel, value: number | string) => {
    setStarLevels(prev => prev.map((level, i) => 
      i === index ? { ...level, [field]: value } : level
    ));
  };

  const saveStarLevels = async () => {
    setSavingStarLevels(true);
    try {
      const levelsToSave = starLevels.map(({ level, minPoints, color, label }) => ({
        level,
        minPoints,
        color,
        label,
      }));
      const updated = await starLevelsApi.update(levelsToSave);
      setStarLevels(updated);
      toast({ title: "Success", description: "Star levels saved" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to save star levels", variant: "destructive" });
    } finally {
      setSavingStarLevels(false);
    }
  };

  // Star Rewards Functions
  const fetchStarRewards = async () => {
    setLoadingStarRewards(true);
    try {
      const rewards = await starRewardsApi.getAll();
      setStarRewards(rewards);
    } catch (error) {
      console.error('Failed to fetch star rewards:', error);
    } finally {
      setLoadingStarRewards(false);
    }
  };

  const openEditStarReward = (reward: StarReward) => {
    setEditingStarReward(reward);
    setStarRewardName(reward.name);
    setStarRewardDescription(reward.description || "");
    setStarRewardLevelId(reward.starLevelId);
    setIsAddStarRewardOpen(true);
  };

  const saveStarReward = async () => {
    if (!starRewardName || !starRewardLevelId) {
      toast({ title: "Error", description: "Please provide a name and select a star level", variant: "destructive" });
      return;
    }
    setSavingStarReward(true);
    try {
      if (editingStarReward) {
        await starRewardsApi.update(editingStarReward.id, {
          name: starRewardName,
          description: starRewardDescription || null,
          starLevelId: starRewardLevelId,
        });
      } else {
        await starRewardsApi.create({
          name: starRewardName,
          description: starRewardDescription || null,
          starLevelId: starRewardLevelId,
        });
      }
      await fetchStarRewards();
      setIsAddStarRewardOpen(false);
      setEditingStarReward(null);
      setStarRewardName("");
      setStarRewardDescription("");
      setStarRewardLevelId("");
      toast({ title: "Success", description: editingStarReward ? "Reward updated" : "Reward created" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to save reward", variant: "destructive" });
    } finally {
      setSavingStarReward(false);
    }
  };

  const deleteStarReward = async (id: string) => {
    try {
      await starRewardsApi.delete(id);
      await fetchStarRewards();
      toast({ title: "Deleted", description: "Reward removed" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete reward", variant: "destructive" });
    }
  };

  const fetchSchoolProfile = async () => {
    try {
      const response = await fetch('/api/school-profile');
      if (response.ok) {
        const data = await response.json();
        setSchoolName(data.schoolName || "");
        setContactEmail(data.contactEmail || "");
        setPhoneNumber(data.phoneNumber || "");
        setAddress(data.address || "");
        setCurrency(data.currency || "USD");
        setCalendarShowClasses(data.calendarShowClasses !== false);
        setCalendarShowGradingSessions(data.calendarShowGradingSessions !== false);
        setDefaultClassCapacity(data.defaultClassCapacity || 20);
      }
    } catch (error) {
      console.error('Failed to fetch school profile:', error);
    }
  };

  const fetchLocale = async () => {
    try {
      const response = await fetch('/api/locale', { credentials: 'include' });
      if (response.ok) {
        const data = await response.json();
        const locale = data.locale || 'en';
        setLanguage(locale);
        i18n.changeLanguage(locale);
      }
    } catch (error) {
      console.error('Failed to fetch locale:', error);
    }
  };

  const saveLanguage = async (newLocale: string) => {
    setSavingLanguage(true);
    try {
      const response = await fetch('/api/locale', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale: newLocale }),
      });
      if (response.ok) {
        setLanguage(newLocale);
        i18n.changeLanguage(newLocale);
        toast({ title: t('settings.languageUpdated'), description: t('settings.languageUpdatedDesc') });
      } else {
        throw new Error('Failed to save language');
      }
    } catch (error) {
      toast({ title: t('common.error'), description: t('settings.languageUpdateFailed'), variant: "destructive" });
    } finally {
      setSavingLanguage(false);
    }
  };

  const saveDefaultCapacity = async (capacity: number) => {
    setSavingCapacity(true);
    try {
      const response = await fetch('/api/school-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ defaultClassCapacity: capacity }),
      });
      if (response.ok) {
        toast({ title: "Saved", description: "Default class capacity updated." });
      } else {
        throw new Error("Failed to save");
      }
    } catch {
      toast({ title: "Error", description: "Failed to update default class capacity.", variant: "destructive" });
    } finally {
      setSavingCapacity(false);
    }
  };

  const saveSchoolProfile = async () => {
    setSavingProfile(true);
    try {
      const response = await fetch('/api/school-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schoolName, contactEmail, phoneNumber, address, currency }),
      });
      
      if (response.ok) {
        await refreshSchoolProfile();
        toast({
          title: "Settings Saved",
          description: "School profile has been updated successfully.",
        });
      } else {
        const errorData = await response.json().catch(() => ({}));
        console.error('Save failed:', response.status, errorData);
        throw new Error(errorData?.error || errorData?.message || `Server returned ${response.status}`);
      }
    } catch (error: any) {
      console.error('Save error:', error);
      toast({
        title: "Error",
        description: error?.message || "Failed to update school profile",
        variant: "destructive",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const saveCalendarSettings = async (showClasses: boolean, showGrading: boolean) => {
    setSavingCalendarSettings(true);
    try {
      const response = await fetch('/api/school-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolName, contactEmail, phoneNumber, address, currency,
          calendarShowClasses: showClasses,
          calendarShowGradingSessions: showGrading,
        }),
      });
      if (response.ok) {
        toast({ title: "Calendar Settings Saved", description: "Calendar visibility has been updated." });
      } else {
        throw new Error("Failed to save");
      }
    } catch (error: any) {
      toast({ title: "Error", description: error?.message || "Failed to update calendar settings", variant: "destructive" });
    } finally {
      setSavingCalendarSettings(false);
    }
  };

  const fetchIntegrations = async () => {
    try {
      const response = await fetch('/api/integrations');
      if (response.ok) {
        const data = await response.json();
        setIntegrations(data);
      }
    } catch (error) {
      console.error('Failed to fetch integrations:', error);
    } finally {
      setLoadingIntegrations(false);
    }
  };

  const getIntegrationByProvider = (provider: string): IntegrationSetting | undefined => {
    return integrations.find(i => i.provider === provider);
  };

  const saveIntegration = async (provider: string, apiKey: string, secretKey?: string, metadata?: string) => {
    setSavingProvider(provider);
    try {
      const response = await fetch('/api/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          apiKey,
          secretKey: secretKey || null,
          isEnabled: true,
          isConfigured: true,
          metadata: metadata || null,
        }),
      });
      
      if (response.ok) {
        await fetchIntegrations();
        toast({
          title: "Integration Saved",
          description: `${provider.charAt(0).toUpperCase() + provider.slice(1)} credentials have been saved securely.`,
        });
      } else {
        throw new Error('Failed to save');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save integration settings.",
        variant: "destructive",
      });
    } finally {
      setSavingProvider(null);
    }
  };

  const testIntegration = async (provider: string) => {
    setTestingProvider(provider);
    try {
      const response = await fetch(`/api/integrations/${provider}/test`, {
        method: 'POST',
      });
      
      const data = await response.json();
      
      if (data.success) {
        await fetchIntegrations();
        toast({
          title: "Connection Successful",
          description: `${provider.charAt(0).toUpperCase() + provider.slice(1)} connection verified.`,
        });
      } else {
        throw new Error(data.error || 'Test failed');
      }
    } catch (error) {
      toast({
        title: "Connection Failed",
        description: "Could not verify the connection. Please check your credentials.",
        variant: "destructive",
      });
    } finally {
      setTestingProvider(null);
    }
  };

  const toggleIntegration = async (provider: string) => {
    try {
      const response = await fetch(`/api/integrations/${provider}/toggle`, {
        method: 'PATCH',
      });
      
      if (response.ok) {
        await fetchIntegrations();
        toast({
          title: "Integration Updated",
          description: `${provider.charAt(0).toUpperCase() + provider.slice(1)} has been toggled.`,
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to toggle integration.",
        variant: "destructive",
      });
    }
  };

  const disconnectIntegration = async (provider: string) => {
    try {
      const response = await fetch(`/api/integrations/${provider}`, {
        method: 'DELETE',
      });
      
      if (response.ok) {
        await fetchIntegrations();
        toast({
          title: "Integration Disconnected",
          description: `${provider.charAt(0).toUpperCase() + provider.slice(1)} has been disconnected.`,
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to disconnect integration.",
        variant: "destructive",
      });
    }
  };

  const fetchGhlTags = async () => {
    setGhlLoadingTags(true);
    setGhlSyncResult(null);
    setGhlTagsError(null);
    try {
      const response = await fetch("/api/ghl/tags", { credentials: "include" });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to fetch tags");
      }
      const tags = await response.json();
      setGhlTags(tags);
    } catch (error: any) {
      const msg = error.message || "Failed to fetch tags from GoHighLevel.";
      setGhlTagsError(msg);
      toast({
        title: "Error",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setGhlLoadingTags(false);
    }
  };

  const handleGhlSync = async () => {
    if (!ghlSelectedTags.length) {
      toast({ title: "No tags selected", description: "Please select at least one tag to filter contacts.", variant: "destructive" });
      return;
    }
    setGhlSyncing(true);
    setGhlSyncResult(null);
    try {
      const response = await fetch("/api/ghl/sync-contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ selectedTags: ghlSelectedTags, stage: ghlSyncStage }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Sync failed");
      }
      const result = await response.json();
      setGhlSyncResult(result);
      toast({
        title: "Sync Complete",
        description: `${result.synced} new prospect${result.synced !== 1 ? 's' : ''} added from GoHighLevel.`,
      });
    } catch (error: any) {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync contacts from GoHighLevel.",
        variant: "destructive",
      });
    } finally {
      setGhlSyncing(false);
    }
  };

  const toggleGhlTag = (tagName: string) => {
    setGhlSelectedTags(prev =>
      prev.includes(tagName) ? prev.filter(t => t !== tagName) : [...prev, tagName]
    );
  };

  const handleSave = (section: string) => {
    toast({
      title: "Settings Saved",
      description: `${section} settings have been updated successfully.`,
    });
  };

  const addBelt = async () => {
    if (!newBeltName) return;
    setLoadingBelts(true);
    try {
      const created = await beltRanksApi.create({
        name: newBeltName,
        color: newBeltColor,
        secondaryColor: newBeltSecondaryColor !== "none" ? newBeltSecondaryColor : null,
        beltDisplayType: newBeltDisplayType,
        stripe: newBeltStripe !== "none" ? newBeltStripe : null,
        stripeCount: newBeltStripeCount,
        endStripeColor: newBeltEndStripeColor !== "none" ? newBeltEndStripeColor : null,
        sortOrder: belts.length,
      });
      setBelts([...belts, {
        id: created.id,
        name: created.name,
        color: created.color,
        secondaryColor: created.secondaryColor || undefined,
        stripe: created.stripe || undefined,
        stripeCount: created.stripeCount || 0,
        endStripeColor: created.endStripeColor || undefined,
      }]);
      setNewBeltName("");
      setNewBeltColor("white");
      setNewBeltSecondaryColor("none");
      setNewBeltDisplayType("solid");
      setNewBeltStripe("none");
      setNewBeltStripeCount(0);
      setNewBeltEndStripeColor("none");
      setIsAddBeltOpen(false);
      await refreshBeltRanks();
      toast({
        title: "Belt Added",
        description: `${newBeltName} has been added to the belt system.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add belt rank.",
        variant: "destructive",
      });
    } finally {
      setLoadingBelts(false);
    }
  };

  const deleteBelt = async (id: string) => {
    setLoadingBelts(true);
    try {
      await beltRanksApi.delete(id);
      setBelts(belts.filter(b => b.id !== id));
      await refreshBeltRanks();
      toast({
        title: "Belt Removed",
        description: "The belt rank has been removed from the system.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete belt rank.",
        variant: "destructive",
      });
    } finally {
      setLoadingBelts(false);
    }
  };

  const openEditBelt = (belt: Belt) => {
    setEditingBelt(belt);
    setNewBeltName(belt.name);
    setNewBeltColor(belt.color);
    setNewBeltSecondaryColor(belt.secondaryColor || "none");
    setNewBeltDisplayType((belt as any).beltDisplayType || "solid");
    setNewBeltStripe(belt.stripe || "none");
    setNewBeltStripeCount(belt.stripeCount || 0);
    setNewBeltEndStripeColor((belt as any).endStripeColor || "none");
    setIsEditBeltOpen(true);
  };

  const updateBelt = async () => {
    if (!editingBelt || !newBeltName.trim()) return;
    setLoadingBelts(true);
    try {
      const updated = await beltRanksApi.update(editingBelt.id, {
        name: newBeltName,
        color: newBeltColor,
        secondaryColor: newBeltSecondaryColor !== "none" ? newBeltSecondaryColor : null,
        beltDisplayType: newBeltDisplayType,
        stripe: newBeltStripe !== "none" ? newBeltStripe : null,
        stripeCount: newBeltStripeCount,
        endStripeColor: newBeltEndStripeColor !== "none" ? newBeltEndStripeColor : null,
      });
      setBelts(belts.map(b => 
        b.id === editingBelt.id 
          ? { 
              id: updated.id,
              name: updated.name, 
              color: updated.color, 
              secondaryColor: updated.secondaryColor || undefined,
              stripe: updated.stripe || undefined,
              stripeCount: updated.stripeCount || 0,
              endStripeColor: updated.endStripeColor || undefined,
            } 
          : b
      ));
      setIsEditBeltOpen(false);
      setEditingBelt(null);
      setNewBeltName("");
      setNewBeltColor("white");
      setNewBeltSecondaryColor("none");
      setNewBeltDisplayType("solid");
      setNewBeltStripe("none");
      setNewBeltStripeCount(0);
      await refreshBeltRanks();
      toast({
        title: "Belt Updated",
        description: `${newBeltName} has been updated.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update belt rank.",
        variant: "destructive",
      });
    } finally {
      setLoadingBelts(false);
    }
  };

  const addLocation = async () => {
    if (!locationFormName) return;
    try {
      await storeAddLocation({
        name: locationFormName,
        address: locationFormAddress,
        country: locationFormCountry,
        logo: locationFormLogo || undefined,
        schedule: locationFormSchedule,
      });
      resetLocationForm();
      setIsAddLocationOpen(false);
      toast({
        title: "Location Added",
        description: `${locationFormName} has been added to your locations.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add location.",
        variant: "destructive",
      });
    }
  };

  const editLocation = (location: Location) => {
    setEditingLocation(location);
    setLocationFormName(location.name);
    setLocationFormAddress(location.address || "");
    setLocationFormCountry(location.country || "");
    setLocationFormLogo(location.logo || "");
    setLocationFormSchedule(location.schedule || []);
    setIsEditLocationOpen(true);
  };

  const updateLocation = async () => {
    if (!editingLocation || !locationFormName) return;
    
    try {
      await storeUpdateLocation({
        ...editingLocation,
        name: locationFormName,
        address: locationFormAddress,
        country: locationFormCountry,
        logo: locationFormLogo || undefined,
        schedule: locationFormSchedule,
      });
      setIsEditLocationOpen(false);
      resetLocationForm();
      toast({
        title: "Location Updated",
        description: `${locationFormName} details have been updated.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update location.",
        variant: "destructive",
      });
    }
  };

  const handleDeleteClick = (id: string, name: string) => {
    setDeleteConfirm({ id, name });
  };

  const confirmDeleteLocation = async () => {
    if (!deleteConfirm) return;
    try {
      await storeDeleteLocation(deleteConfirm.id);
      toast({
        title: "Location Removed",
        description: `${deleteConfirm.name} has been removed from the system.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete location.",
        variant: "destructive",
      });
    } finally {
      setDeleteConfirm(null);
    }
  };

  const resetLocationForm = () => {
    setLocationFormName("");
    setLocationFormAddress("");
    setLocationFormCountry("");
    setLocationFormLogo("");
    setLocationFormSchedule([]);
    setEditingLocation(null);
    setScheduleDay("Monday");
    setScheduleTime("");
    setScheduleActivity("");
  };

  const addScheduleItem = () => {
    if (!scheduleTime || !scheduleActivity) return;
    const newItem: LocationSchedule = {
      day: scheduleDay,
      time: scheduleTime,
      activity: scheduleActivity
    };
    setLocationFormSchedule([...locationFormSchedule, newItem]);
    setScheduleTime("");
    setScheduleActivity("");
  };

  const removeScheduleItem = (index: number) => {
    const newSchedule = [...locationFormSchedule];
    newSchedule.splice(index, 1);
    setLocationFormSchedule(newSchedule);
  };

  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  return (
    <Layout>
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
          <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">Settings</h1>
        </div>
        <p className="text-muted-foreground">Configure your application preferences</p>
      </div>

      <Tabs defaultValue="general" className="w-full max-w-4xl">
        <TabsList className="mb-6 w-full h-auto flex-nowrap overflow-x-auto justify-start">
          <TabsTrigger value="general" className="flex-shrink-0 text-xs sm:text-sm">General</TabsTrigger>
          <TabsTrigger value="programmes" data-testid="tab-programmes" className="flex-shrink-0 text-xs sm:text-sm">Programmes</TabsTrigger>
          <TabsTrigger value="integrations" data-testid="tab-integrations" className="flex-shrink-0 text-xs sm:text-sm">Integrations</TabsTrigger>
          <TabsTrigger value="locations" className="flex-shrink-0 text-xs sm:text-sm">Locations</TabsTrigger>
          <TabsTrigger value="links" className="flex-shrink-0 text-xs sm:text-sm">Links</TabsTrigger>
          <TabsTrigger value="styles" className="flex-shrink-0 text-xs sm:text-sm" data-testid="tab-styles">Styles & Belts</TabsTrigger>
          <TabsTrigger value="awards" className="flex-shrink-0 text-xs sm:text-sm">Awards</TabsTrigger>
          <TabsTrigger value="task-stripes" className="flex-shrink-0 text-xs sm:text-sm" data-testid="tab-task-stripes">Task Stripes</TabsTrigger>
          <TabsTrigger value="prospects" className="flex-shrink-0 text-xs sm:text-sm" data-testid="tab-prospects">Prospects</TabsTrigger>
          <TabsTrigger value="notifications" className="flex-shrink-0 text-xs sm:text-sm">Alerts</TabsTrigger>
          <TabsTrigger value="security" className="flex-shrink-0 text-xs sm:text-sm">Security</TabsTrigger>
          <TabsTrigger value="student-app" className="flex-shrink-0 text-xs sm:text-sm" data-testid="tab-student-app">Student App</TabsTrigger>
          <TabsTrigger value="instructor-app" className="flex-shrink-0 text-xs sm:text-sm" data-testid="tab-instructor-app">Instructor App</TabsTrigger>
          <TabsTrigger value="branding" className="flex-shrink-0 text-xs sm:text-sm" data-testid="tab-branding">Branding</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>School Profile</CardTitle>
              <CardDescription>Update your main dojo information.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="school-name">School Name</Label>
                <Input 
                  id="school-name" 
                  data-testid="input-school-name"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="Enter your school name"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">Contact Email</Label>
                <Input 
                  id="email" 
                  data-testid="input-contact-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="contact@example.com"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input 
                  id="phone" 
                  data-testid="input-phone-number"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+1 (555) 123-4567"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="address">Address</Label>
                <Input 
                  id="address" 
                  data-testid="input-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="123 Main St, City, State, ZIP"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="currency">Default Currency</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger id="currency" data-testid="select-currency">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD ($)</SelectItem>
                    <SelectItem value="EUR">EUR (€)</SelectItem>
                    <SelectItem value="GBP">GBP (£)</SelectItem>
                    <SelectItem value="JPY">JPY (¥)</SelectItem>
                    <SelectItem value="AUD">AUD ($)</SelectItem>
                    <SelectItem value="CAD">CAD ($)</SelectItem>
                    <SelectItem value="NOK">NOK (kr)</SelectItem>
                    <SelectItem value="DKK">DKK (kr)</SelectItem>
                    <SelectItem value="SEK">SEK (kr)</SelectItem>
                    <SelectItem value="CZK">CZK (Kč)</SelectItem>
                    <SelectItem value="PLN">PLN (zł)</SelectItem>
                    <SelectItem value="HUF">HUF (Ft)</SelectItem>
                    <SelectItem value="RON">RON (lei)</SelectItem>
                    <SelectItem value="CHF">CHF (Fr)</SelectItem>
                    <SelectItem value="NZD">NZD ($)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
            <CardFooter className="border-t bg-muted/50 px-6 py-4">
              <Button 
                onClick={saveSchoolProfile} 
                disabled={savingProfile}
                data-testid="button-save-profile"
              >
                {savingProfile ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </CardFooter>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Class Settings</CardTitle>
              <CardDescription>Set the default maximum number of students allowed per class.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="default-capacity">Default Class Capacity</Label>
                <p className="text-xs text-muted-foreground">New classes will use this as their maximum student limit. You can override it per class.</p>
                <div className="flex items-center gap-3">
                  <Input
                    id="default-capacity"
                    data-testid="input-default-class-capacity"
                    type="number"
                    min={1}
                    max={500}
                    className="w-32"
                    value={defaultClassCapacity}
                    onChange={(e) => setDefaultClassCapacity(Number(e.target.value) || 1)}
                  />
                  <Button
                    data-testid="button-save-default-capacity"
                    onClick={() => saveDefaultCapacity(defaultClassCapacity)}
                    disabled={savingCapacity}
                    size="sm"
                  >
                    {savingCapacity ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t('settings.language')}</CardTitle>
              <CardDescription>{t('settings.languageDescription')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2">
                <Label htmlFor="language">{t('settings.language')}</Label>
                <Select 
                  value={language} 
                  onValueChange={(value) => saveLanguage(value)}
                  disabled={savingLanguage}
                >
                  <SelectTrigger id="language" data-testid="select-language">
                    <SelectValue placeholder="Select language" />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <SelectItem key={lang.code} value={lang.code}>
                        {lang.nativeName} ({lang.name})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="programmes">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                Programmes & Courses
              </CardTitle>
              <CardDescription>
                Organise programmes into sections (e.g. "Accelerator" with payment options). Create sections first, then assign programmes.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingProgrammes ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <ProgrammesDndContent
                  programmesList={programmesList}
                  setProgrammesList={setProgrammesList}
                  sectionsList={sectionsList}
                  setSectionsList={setSectionsList}
                  collapsedSections={collapsedSections}
                  toggleSectionCollapse={toggleSectionCollapse}
                  editingSectionId={editingSectionId}
                  setEditingSectionId={setEditingSectionId}
                  editingSectionName={editingSectionName}
                  setEditingSectionName={setEditingSectionName}
                  renameSection={renameSection}
                  deleteSection={deleteSection}
                  isAddSectionOpen={isAddSectionOpen}
                  setIsAddSectionOpen={setIsAddSectionOpen}
                  newSectionName={newSectionName}
                  setNewSectionName={setNewSectionName}
                  createSection={createSection}
                  formatBillingType={formatBillingType}
                  formatAmount={formatAmount}
                  openEditProgramme={openEditProgramme}
                  deleteProgramme={deleteProgramme}
                />
              )}
            </CardContent>
            <CardFooter className="border-t bg-muted/50 px-6 py-4">
              <Dialog open={isAddProgrammeOpen} onOpenChange={(open) => {
                if (!open) resetProgrammeForm();
                setIsAddProgrammeOpen(open);
              }}>
                <DialogTrigger asChild>
                  <Button data-testid="button-add-programme">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Programme
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-[95vw] sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>{editingProgramme ? "Edit Programme" : "Add New Programme"}</DialogTitle>
                    <DialogDescription>
                      Create a programme with fees that can be automatically billed through GoCardless.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="programme-name">Programme Name</Label>
                      <Input
                        id="programme-name"
                        value={programmeName}
                        onChange={(e) => setProgrammeName(e.target.value)}
                        placeholder="e.g., Kids Karate Monthly"
                        data-testid="input-programme-name"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="programme-description">Description (optional)</Label>
                      <Input
                        id="programme-description"
                        value={programmeDescription}
                        onChange={(e) => setProgrammeDescription(e.target.value)}
                        placeholder="e.g., Includes 2 classes per week"
                        data-testid="input-programme-description"
                      />
                    </div>
                    {sectionsList.length > 0 && (
                      <div className="grid gap-2">
                        <Label htmlFor="programme-section">Section</Label>
                        <Select value={programmeSectionId || "none"} onValueChange={(val) => setProgrammeSectionId(val === "none" ? "" : val)}>
                          <SelectTrigger id="programme-section" data-testid="select-programme-section">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No section</SelectItem>
                            {sectionsList.map((s) => (
                              <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label htmlFor="programme-amount">Amount</Label>
                        <Input
                          id="programme-amount"
                          type="number"
                          step="0.01"
                          value={programmeAmount}
                          onChange={(e) => setProgrammeAmount(e.target.value)}
                          placeholder="50.00"
                          data-testid="input-programme-amount"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="programme-currency">Currency</Label>
                        <Select value={programmeCurrency} onValueChange={setProgrammeCurrency}>
                          <SelectTrigger id="programme-currency" data-testid="select-programme-currency">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="GBP">GBP (£)</SelectItem>
                            <SelectItem value="USD">USD ($)</SelectItem>
                            <SelectItem value="EUR">EUR (€)</SelectItem>
                            <SelectItem value="NOK">NOK (kr)</SelectItem>
                            <SelectItem value="DKK">DKK (kr)</SelectItem>
                            <SelectItem value="SEK">SEK (kr)</SelectItem>
                            <SelectItem value="CZK">CZK (Kč)</SelectItem>
                            <SelectItem value="PLN">PLN (zł)</SelectItem>
                            <SelectItem value="HUF">HUF (Ft)</SelectItem>
                            <SelectItem value="RON">RON (lei)</SelectItem>
                            <SelectItem value="CHF">CHF (Fr)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="programme-billing">Billing Frequency</Label>
                      <Select value={programmeBillingType} onValueChange={(val) => {
                        setProgrammeBillingType(val);
                        if (val === "one_time") setProgrammeBillingDuration("");
                      }}>
                        <SelectTrigger id="programme-billing" data-testid="select-programme-billing">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="monthly">Monthly</SelectItem>
                          <SelectItem value="weekly">Weekly</SelectItem>
                          <SelectItem value="annual">Annual</SelectItem>
                          <SelectItem value="one_time">One-time</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {programmeBillingType !== "one_time" && (() => {
                      const presetValues = ["", "3", "6", "9", "12"];
                      const isCustom = programmeBillingDuration && !presetValues.includes(programmeBillingDuration);
                      const selectVal = isCustom ? "custom" : (programmeBillingDuration || "ongoing");
                      return (
                        <div className="grid gap-2">
                          <Label htmlFor="programme-duration">Number of Payments</Label>
                          <Select value={selectVal} onValueChange={(val) => {
                            if (val === "ongoing") setProgrammeBillingDuration("");
                            else if (val === "custom") setProgrammeBillingDuration("custom");
                            else setProgrammeBillingDuration(val);
                          }}>
                            <SelectTrigger id="programme-duration" data-testid="select-programme-duration">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="ongoing">Ongoing (no end date)</SelectItem>
                              <SelectItem value="3">3 payments</SelectItem>
                              <SelectItem value="6">6 payments</SelectItem>
                              <SelectItem value="9">9 payments</SelectItem>
                              <SelectItem value="12">12 payments</SelectItem>
                              <SelectItem value="custom">Custom number</SelectItem>
                            </SelectContent>
                          </Select>
                          {(isCustom || programmeBillingDuration === "custom") && (
                            <Input
                              type="number"
                              min="1"
                              value={programmeBillingDuration === "custom" ? "" : programmeBillingDuration}
                              onChange={(e) => setProgrammeBillingDuration(e.target.value || "custom")}
                              placeholder="Enter number of payments"
                              data-testid="input-programme-custom-duration"
                            />
                          )}
                          <p className="text-xs text-muted-foreground">
                            {programmeBillingDuration && programmeBillingDuration !== "custom"
                              ? `Student pays ${programmeBillingDuration} ${programmeBillingType} payments then stops`
                              : "Ongoing means payments continue until cancelled"}
                          </p>
                        </div>
                      );
                    })()}
                    <div className="rounded-lg border p-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label htmlFor="programme-free-trial" className="text-sm font-medium">Free Trial</Label>
                          <p className="text-xs text-muted-foreground">Allow new students to try this programme for free</p>
                        </div>
                        <Switch
                          id="programme-free-trial"
                          checked={programmeFreeTrialEnabled}
                          onCheckedChange={setProgrammeFreeTrialEnabled}
                          data-testid="switch-programme-free-trial"
                        />
                      </div>
                      {programmeFreeTrialEnabled && (
                        <div className="grid gap-2">
                          <Label htmlFor="programme-trial-days">Trial Length (days)</Label>
                          <Input
                            id="programme-trial-days"
                            type="number"
                            min="1"
                            value={programmeFreeTrialDays}
                            onChange={(e) => setProgrammeFreeTrialDays(e.target.value)}
                            placeholder="e.g. 7, 14, 30"
                            data-testid="input-programme-trial-days"
                          />
                          <p className="text-xs text-muted-foreground">How many days the free trial lasts before billing starts</p>
                        </div>
                      )}
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={resetProgrammeForm}>Cancel</Button>
                    <Button onClick={saveProgramme} disabled={savingProgramme} data-testid="button-save-programme">
                      {savingProgramme ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        editingProgramme ? "Update" : "Create"
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardFooter>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ExternalLink className="w-5 h-5" />
                Payment Links
              </CardTitle>
              <CardDescription>
                Create payment links that can be assigned to students for recurring billing.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingPaymentLinks ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : paymentLinksList.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No payment links created yet. Add your first payment link to get started.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead className="hidden sm:table-cell">URL</TableHead>
                      <TableHead className="hidden md:table-cell">Programme</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paymentLinksList.map((link) => {
                      const linkedProgramme = programmesList.find(p => p.id === link.programmeId);
                      return (
                        <TableRow key={link.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{link.name}</p>
                              {link.description && (
                                <p className="text-xs text-muted-foreground">{link.description}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <a 
                              href={link.url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="text-sm text-blue-600 hover:underline truncate max-w-[200px] block"
                            >
                              {link.url.length > 40 ? link.url.substring(0, 40) + "..." : link.url}
                            </a>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            {linkedProgramme ? (
                              <Badge variant="outline">{linkedProgramme.name}</Badge>
                            ) : (
                              <span className="text-muted-foreground text-xs">Any programme</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={link.isActive === 1 ? "default" : "secondary"}>
                              {link.isActive === 1 ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditPaymentLink(link)}
                              data-testid={`button-edit-payment-link-${link.id}`}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => deletePaymentLink(link.id)}
                              data-testid={`button-delete-payment-link-${link.id}`}
                            >
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                </div>
              )}
            </CardContent>
            <CardFooter className="border-t bg-muted/50 px-6 py-4">
              <Dialog open={isAddPaymentLinkOpen} onOpenChange={(open) => {
                if (!open) resetPaymentLinkForm();
                setIsAddPaymentLinkOpen(open);
              }}>
                <DialogTrigger asChild>
                  <Button data-testid="button-add-payment-link">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Payment Link
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-[95vw] sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>{editingPaymentLink ? "Edit Payment Link" : "Add New Payment Link"}</DialogTitle>
                    <DialogDescription>
                      Create a payment link that can be assigned to students for billing.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="payment-link-name">Link Name</Label>
                      <Input
                        id="payment-link-name"
                        value={paymentLinkName}
                        onChange={(e) => setPaymentLinkName(e.target.value)}
                        placeholder="e.g., Kids Karate Monthly Payment"
                        data-testid="input-payment-link-name"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="payment-link-url">Payment URL</Label>
                      <Input
                        id="payment-link-url"
                        value={paymentLinkUrl}
                        onChange={(e) => setPaymentLinkUrl(e.target.value)}
                        placeholder="https://pay.gocardless.com/..."
                        data-testid="input-payment-link-url"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="payment-link-description">Description (optional)</Label>
                      <Input
                        id="payment-link-description"
                        value={paymentLinkDescription}
                        onChange={(e) => setPaymentLinkDescription(e.target.value)}
                        placeholder="Optional notes about this link"
                        data-testid="input-payment-link-description"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="payment-link-programme">Link to Programme (optional)</Label>
                      <Select value={paymentLinkProgrammeId} onValueChange={setPaymentLinkProgrammeId}>
                        <SelectTrigger id="payment-link-programme" data-testid="select-payment-link-programme">
                          <SelectValue placeholder="Any programme" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Any programme</SelectItem>
                          {programmesList.map((p) => (
                            <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={resetPaymentLinkForm}>Cancel</Button>
                    <Button onClick={savePaymentLink} disabled={savingPaymentLink} data-testid="button-save-payment-link">
                      {savingPaymentLink ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        editingPaymentLink ? "Update" : "Create"
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="integrations">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5" />
                  Payment & CRM Integrations
                </CardTitle>
                <CardDescription>
                  Connect your payment processors and CRM systems to enable billing, direct debits, and student management automation.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-muted-foreground">Connected Integrations</h4>
                  {loadingIntegrations ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading...
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {integrations.filter(i => i.isConfigured && i.isEnabled).length > 0 ? (
                        integrations.filter(i => i.isConfigured && i.isEnabled).map((integration) => (
                          <Badge key={integration.id} variant="default" className="flex items-center gap-1.5 px-3 py-1.5">
                            <CheckCircle2 className="w-3 h-3" />
                            <span className="capitalize">{integration.provider}</span>
                          </Badge>
                        ))
                      ) : (
                        <p className="text-sm text-muted-foreground">No integrations connected yet. Configure one below to get started.</p>
                      )}
                    </div>
                  )}
                  {!loadingIntegrations && integrations.filter(i => i.isConfigured && !i.isEnabled).length > 0 && (
                    <div className="pt-2 border-t">
                      <h4 className="text-sm font-medium text-muted-foreground mb-2">Configured but Disabled</h4>
                      <div className="flex flex-wrap gap-2">
                        {integrations.filter(i => i.isConfigured && !i.isEnabled).map((integration) => (
                          <Badge key={integration.id} variant="secondary" className="flex items-center gap-1.5 px-3 py-1.5">
                            <AlertCircle className="w-3 h-3" />
                            <span className="capitalize">{integration.provider}</span>
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {loadingIntegrations ? (
              <Card>
                <CardContent className="py-12 flex items-center justify-center">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Loading integrations...</span>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <>
            {/* Stripe Integration */}
            <Card data-testid="card-integration-stripe">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#635BFF] rounded-lg flex items-center justify-center">
                      <CreditCard className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">Stripe</CardTitle>
                      <CardDescription>Accept card payments and recurring subscriptions</CardDescription>
                    </div>
                  </div>
                  {getIntegrationByProvider('stripe')?.isConfigured && (
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={getIntegrationByProvider('stripe')?.isEnabled || false}
                        onCheckedChange={() => toggleIntegration('stripe')}
                        data-testid="switch-stripe-enabled"
                      />
                      <Badge variant={getIntegrationByProvider('stripe')?.isEnabled ? "default" : "secondary"}>
                        {getIntegrationByProvider('stripe')?.isEnabled ? "Active" : "Disabled"}
                      </Badge>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {getIntegrationByProvider('stripe')?.isConfigured ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm text-green-600">
                      <CheckCircle2 className="w-4 h-4" />
                      Connected {getIntegrationByProvider('stripe')?.apiKey && getIntegrationByProvider('stripe')!.apiKey!.length > 4 ? `- API Key ending in ${getIntegrationByProvider('stripe')!.apiKey!.slice(-4)}` : ''}
                    </div>
                    {getIntegrationByProvider('stripe')?.lastTestedAt && (
                      <p className="text-xs text-muted-foreground">
                        Last tested: {new Date(getIntegrationByProvider('stripe')!.lastTestedAt!).toLocaleString()}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid gap-2">
                      <Label htmlFor="stripe-api">Publishable Key</Label>
                      <div className="relative">
                        <Input
                          id="stripe-api"
                          type={showSecrets['stripe-api'] ? "text" : "password"}
                          placeholder="pk_live_..."
                          value={stripeApiKey}
                          onChange={(e) => setStripeApiKey(e.target.value)}
                          data-testid="input-stripe-api-key"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1 h-7 w-7"
                          onClick={() => setShowSecrets(prev => ({ ...prev, 'stripe-api': !prev['stripe-api'] }))}
                        >
                          {showSecrets['stripe-api'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="stripe-secret">Secret Key</Label>
                      <div className="relative">
                        <Input
                          id="stripe-secret"
                          type={showSecrets['stripe-secret'] ? "text" : "password"}
                          placeholder="sk_live_..."
                          value={stripeSecretKey}
                          onChange={(e) => setStripeSecretKey(e.target.value)}
                          data-testid="input-stripe-secret-key"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1 h-7 w-7"
                          onClick={() => setShowSecrets(prev => ({ ...prev, 'stripe-secret': !prev['stripe-secret'] }))}
                        >
                          {showSecrets['stripe-secret'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <ExternalLink className="w-3 h-3" />
                      <a href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noopener noreferrer" className="underline">
                        Get your API keys from Stripe Dashboard
                      </a>
                    </p>
                  </div>
                )}
              </CardContent>
              <CardFooter className="border-t bg-muted/50 px-6 py-4 flex gap-2">
                {getIntegrationByProvider('stripe')?.isConfigured ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => testIntegration('stripe')}
                      disabled={testingProvider === 'stripe'}
                      data-testid="button-test-stripe"
                    >
                      {testingProvider === 'stripe' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Test Connection
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => disconnectIntegration('stripe')}
                      data-testid="button-disconnect-stripe"
                    >
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={() => saveIntegration('stripe', stripeApiKey, stripeSecretKey)}
                    disabled={!stripeApiKey || !stripeSecretKey || savingProvider === 'stripe'}
                    data-testid="button-save-stripe"
                  >
                    {savingProvider === 'stripe' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Connect Stripe
                  </Button>
                )}
              </CardFooter>
            </Card>

            {/* GoCardless Integration */}
            <Card data-testid="card-integration-gocardless">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#1F3D99] rounded-lg flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">GoCardless</CardTitle>
                      <CardDescription>Direct Debit payments for recurring memberships</CardDescription>
                    </div>
                  </div>
                  {getIntegrationByProvider('gocardless')?.isConfigured && (
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={getIntegrationByProvider('gocardless')?.isEnabled || false}
                        onCheckedChange={() => toggleIntegration('gocardless')}
                        data-testid="switch-gocardless-enabled"
                      />
                      <Badge variant={getIntegrationByProvider('gocardless')?.isEnabled ? "default" : "secondary"}>
                        {getIntegrationByProvider('gocardless')?.isEnabled ? "Active" : "Disabled"}
                      </Badge>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {getIntegrationByProvider('gocardless')?.isConfigured ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm text-green-600">
                      <CheckCircle2 className="w-4 h-4" />
                      Connected {getIntegrationByProvider('gocardless')?.apiKey && getIntegrationByProvider('gocardless')!.apiKey!.length > 4 ? `- Access Token ending in ${getIntegrationByProvider('gocardless')!.apiKey!.slice(-4)}` : ''}
                    </div>
                    {getIntegrationByProvider('gocardless')?.lastTestedAt && (
                      <p className="text-xs text-muted-foreground">
                        Last tested: {new Date(getIntegrationByProvider('gocardless')!.lastTestedAt!).toLocaleString()}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid gap-2">
                      <Label htmlFor="gocardless-api">Access Token</Label>
                      <div className="relative">
                        <Input
                          id="gocardless-api"
                          type={showSecrets['gocardless-api'] ? "text" : "password"}
                          placeholder="live_..."
                          value={gocardlessApiKey}
                          onChange={(e) => setGocardlessApiKey(e.target.value)}
                          data-testid="input-gocardless-access-token"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1 h-7 w-7"
                          onClick={() => setShowSecrets(prev => ({ ...prev, 'gocardless-api': !prev['gocardless-api'] }))}
                        >
                          {showSecrets['gocardless-api'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="gocardless-secret">Webhook Secret (Optional)</Label>
                      <div className="relative">
                        <Input
                          id="gocardless-secret"
                          type={showSecrets['gocardless-secret'] ? "text" : "password"}
                          placeholder="webhook_..."
                          value={gocardlessSecretKey}
                          onChange={(e) => setGocardlessSecretKey(e.target.value)}
                          data-testid="input-gocardless-webhook-secret"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1 h-7 w-7"
                          onClick={() => setShowSecrets(prev => ({ ...prev, 'gocardless-secret': !prev['gocardless-secret'] }))}
                        >
                          {showSecrets['gocardless-secret'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <ExternalLink className="w-3 h-3" />
                      <a href="https://manage.gocardless.com/developers" target="_blank" rel="noopener noreferrer" className="underline">
                        Get your Access Token from GoCardless Developer Settings
                      </a>
                    </p>
                  </div>
                )}
              </CardContent>
              <CardFooter className="border-t bg-muted/50 px-6 py-4 flex gap-2">
                {getIntegrationByProvider('gocardless')?.isConfigured ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => testIntegration('gocardless')}
                      disabled={testingProvider === 'gocardless'}
                      data-testid="button-test-gocardless"
                    >
                      {testingProvider === 'gocardless' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Test Connection
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => disconnectIntegration('gocardless')}
                      data-testid="button-disconnect-gocardless"
                    >
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={() => saveIntegration('gocardless', gocardlessApiKey, gocardlessSecretKey)}
                    disabled={!gocardlessApiKey || savingProvider === 'gocardless'}
                    data-testid="button-save-gocardless"
                  >
                    {savingProvider === 'gocardless' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Connect GoCardless
                  </Button>
                )}
              </CardFooter>
            </Card>

            {/* SumUp Integration */}
            <Card data-testid="card-integration-sumup">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#0E4194] rounded-lg flex items-center justify-center">
                      <CreditCard className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">SumUp</CardTitle>
                      <CardDescription>Card reader and online payment processing</CardDescription>
                    </div>
                  </div>
                  {getIntegrationByProvider('sumup')?.isConfigured && (
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={getIntegrationByProvider('sumup')?.isEnabled || false}
                        onCheckedChange={() => toggleIntegration('sumup')}
                        data-testid="switch-sumup-enabled"
                      />
                      <Badge variant={getIntegrationByProvider('sumup')?.isEnabled ? "default" : "secondary"}>
                        {getIntegrationByProvider('sumup')?.isEnabled ? "Active" : "Disabled"}
                      </Badge>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {getIntegrationByProvider('sumup')?.isConfigured ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm text-green-600">
                      <CheckCircle2 className="w-4 h-4" />
                      Connected {getIntegrationByProvider('sumup')?.apiKey && getIntegrationByProvider('sumup')!.apiKey!.length > 4 ? `- API Key ending in ${getIntegrationByProvider('sumup')!.apiKey!.slice(-4)}` : ''}
                    </div>
                    {getIntegrationByProvider('sumup')?.lastTestedAt && (
                      <p className="text-xs text-muted-foreground">
                        Last tested: {new Date(getIntegrationByProvider('sumup')!.lastTestedAt!).toLocaleString()}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid gap-2">
                      <Label htmlFor="sumup-api">API Key</Label>
                      <div className="relative">
                        <Input
                          id="sumup-api"
                          type={showSecrets['sumup-api'] ? "text" : "password"}
                          placeholder="sup_sk_..."
                          value={sumupApiKey}
                          onChange={(e) => setSumupApiKey(e.target.value)}
                          data-testid="input-sumup-api-key"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1 h-7 w-7"
                          onClick={() => setShowSecrets(prev => ({ ...prev, 'sumup-api': !prev['sumup-api'] }))}
                        >
                          {showSecrets['sumup-api'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <ExternalLink className="w-3 h-3" />
                      <a href="https://developer.sumup.com" target="_blank" rel="noopener noreferrer" className="underline">
                        Get your API Key from SumUp Developer Portal
                      </a>
                    </p>
                  </div>
                )}
              </CardContent>
              <CardFooter className="border-t bg-muted/50 px-6 py-4 flex gap-2">
                {getIntegrationByProvider('sumup')?.isConfigured ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => testIntegration('sumup')}
                      disabled={testingProvider === 'sumup'}
                      data-testid="button-test-sumup"
                    >
                      {testingProvider === 'sumup' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Test Connection
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => disconnectIntegration('sumup')}
                      data-testid="button-disconnect-sumup"
                    >
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={() => saveIntegration('sumup', sumupApiKey)}
                    disabled={!sumupApiKey || savingProvider === 'sumup'}
                    data-testid="button-save-sumup"
                  >
                    {savingProvider === 'sumup' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Connect SumUp
                  </Button>
                )}
              </CardFooter>
            </Card>

            {/* GoHighLevel Integration */}
            <Card data-testid="card-integration-gohighlevel">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#00D084] rounded-lg flex items-center justify-center">
                      <Users className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">GoHighLevel</CardTitle>
                      <CardDescription>CRM, marketing automation, and student communications</CardDescription>
                    </div>
                  </div>
                  {getIntegrationByProvider('gohighlevel')?.isConfigured && (
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={getIntegrationByProvider('gohighlevel')?.isEnabled || false}
                        onCheckedChange={() => toggleIntegration('gohighlevel')}
                        data-testid="switch-gohighlevel-enabled"
                      />
                      <Badge variant={getIntegrationByProvider('gohighlevel')?.isEnabled ? "default" : "secondary"}>
                        {getIntegrationByProvider('gohighlevel')?.isEnabled ? "Active" : "Disabled"}
                      </Badge>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {getIntegrationByProvider('gohighlevel')?.isConfigured ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm text-green-600">
                      <CheckCircle2 className="w-4 h-4" />
                      Connected {getIntegrationByProvider('gohighlevel')?.apiKey && getIntegrationByProvider('gohighlevel')!.apiKey!.length > 4 ? `- API Key ending in ${getIntegrationByProvider('gohighlevel')!.apiKey!.slice(-4)}` : ''}
                    </div>
                    {getIntegrationByProvider('gohighlevel')?.lastTestedAt && (
                      <p className="text-xs text-muted-foreground">
                        Last tested: {new Date(getIntegrationByProvider('gohighlevel')!.lastTestedAt!).toLocaleString()}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid gap-2">
                      <Label htmlFor="ghl-api">API Key</Label>
                      <div className="relative">
                        <Input
                          id="ghl-api"
                          type={showSecrets['ghl-api'] ? "text" : "password"}
                          placeholder="eyJ..."
                          value={gohighlevelApiKey}
                          onChange={(e) => setGohighlevelApiKey(e.target.value)}
                          data-testid="input-gohighlevel-api-key"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1 h-7 w-7"
                          onClick={() => setShowSecrets(prev => ({ ...prev, 'ghl-api': !prev['ghl-api'] }))}
                        >
                          {showSecrets['ghl-api'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="ghl-location">Location ID (Optional)</Label>
                      <Input
                        id="ghl-location"
                        placeholder="Your GHL Location ID"
                        value={gohighlevelLocationId}
                        onChange={(e) => setGohighlevelLocationId(e.target.value)}
                        data-testid="input-gohighlevel-location-id"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <ExternalLink className="w-3 h-3" />
                      <a href="https://marketplace.gohighlevel.com/" target="_blank" rel="noopener noreferrer" className="underline">
                        Get your API Key from GoHighLevel Settings
                      </a>
                    </p>
                  </div>
                )}
              </CardContent>
              <CardFooter className="border-t bg-muted/50 px-6 py-4 flex flex-wrap gap-2">
                {getIntegrationByProvider('gohighlevel')?.isConfigured ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => testIntegration('gohighlevel')}
                      disabled={testingProvider === 'gohighlevel'}
                      data-testid="button-test-gohighlevel"
                    >
                      {testingProvider === 'gohighlevel' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Test Connection
                    </Button>
                    <Button
                      onClick={() => { setGhlSyncOpen(true); fetchGhlTags(); }}
                      disabled={!getIntegrationByProvider('gohighlevel')?.isEnabled}
                      data-testid="button-ghl-sync"
                    >
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Sync Contacts
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => disconnectIntegration('gohighlevel')}
                      data-testid="button-disconnect-gohighlevel"
                    >
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={() => saveIntegration('gohighlevel', gohighlevelApiKey, undefined, gohighlevelLocationId ? JSON.stringify({ locationId: gohighlevelLocationId }) : undefined)}
                    disabled={!gohighlevelApiKey || savingProvider === 'gohighlevel'}
                    data-testid="button-save-gohighlevel"
                  >
                    {savingProvider === 'gohighlevel' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Connect GoHighLevel
                  </Button>
                )}
              </CardFooter>
            </Card>

            {/* Budo Pulse Automation Integration */}
            <Card data-testid="card-integration-budo-pulse">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-purple-600 rounded-lg flex items-center justify-center">
                      <Zap className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">Budo Pulse</CardTitle>
                      <CardDescription>Failed payment automation via GHL webhooks</CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={bpEnabled}
                      onCheckedChange={setBpEnabled}
                      data-testid="switch-budo-pulse-enabled"
                    />
                    <Badge variant={bpEnabled ? "default" : "secondary"}>
                      {bpEnabled ? "Active" : "Disabled"}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label>Payment Failed Webhook URL</Label>
                  <Input
                    placeholder="https://services.leadconnectorhq.com/hooks/..."
                    value={bpWebhookFailed}
                    onChange={(e) => setBpWebhookFailed(e.target.value)}
                    data-testid="input-bp-webhook-failed"
                  />
                  <p className="text-xs text-muted-foreground">Triggered instantly when a payment fails</p>
                </div>
                <div className="grid gap-2">
                  <Label>Escalation Webhook URL</Label>
                  <Input
                    placeholder="https://services.leadconnectorhq.com/hooks/..."
                    value={bpWebhookEscalation}
                    onChange={(e) => setBpWebhookEscalation(e.target.value)}
                    data-testid="input-bp-webhook-escalation"
                  />
                  <p className="text-xs text-muted-foreground">Triggered after 3 days if payment still unresolved</p>
                </div>
                <div className="grid gap-2">
                  <Label>Recovery Webhook URL (Optional)</Label>
                  <Input
                    placeholder="https://services.leadconnectorhq.com/hooks/..."
                    value={bpWebhookRecovered}
                    onChange={(e) => setBpWebhookRecovered(e.target.value)}
                    data-testid="input-bp-webhook-recovered"
                  />
                  <p className="text-xs text-muted-foreground">Triggered when a failed payment is recovered</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label>Quiet Hours Start</Label>
                    <Input
                      type="number"
                      placeholder="22"
                      min={0}
                      max={23}
                      value={bpQuietStart}
                      onChange={(e) => setBpQuietStart(e.target.value)}
                      data-testid="input-bp-quiet-start"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Quiet Hours End</Label>
                    <Input
                      type="number"
                      placeholder="8"
                      min={0}
                      max={23}
                      value={bpQuietEnd}
                      onChange={(e) => setBpQuietEnd(e.target.value)}
                      data-testid="input-bp-quiet-end"
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Webhook delivery is delayed during quiet hours (24h format)</p>
              </CardContent>
              <CardFooter className="border-t bg-muted/50 px-6 py-4 flex gap-2">
                <Button
                  onClick={saveBudoPulse}
                  disabled={budoPulseSaving}
                  data-testid="button-save-budo-pulse"
                >
                  {budoPulseSaving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Save Settings
                </Button>
                <Button
                  variant="outline"
                  onClick={testBudoPulse}
                  disabled={budoPulseTesting || !bpEnabled || !bpWebhookFailed}
                  data-testid="button-test-budo-pulse"
                >
                  {budoPulseTesting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Send Test
                </Button>
              </CardFooter>
            </Card>

            {/* GHL Appointment Sync Integration */}
            <GhlAppointmentSyncCard />

            {/* GHL Sync Dialog */}
            <Dialog open={ghlSyncOpen} onOpenChange={(open) => { setGhlSyncOpen(open); if (!open) { setGhlSelectedTags([]); setGhlSyncResult(null); setGhlSyncStage("NEW_LEAD"); setGhlTagsError(null); } }}>
              <DialogContent className="max-w-[95vw] sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Sync Contacts from GoHighLevel</DialogTitle>
                  <DialogDescription>
                    Select the tags you want to filter by. Only contacts with the selected tags will be imported as prospects.
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-4">
                  {ghlLoadingTags ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                      <span className="ml-2 text-sm text-muted-foreground">Loading tags from GoHighLevel...</span>
                    </div>
                  ) : ghlTagsError ? (
                    <div className="text-center py-8 space-y-3">
                      <AlertCircle className="w-8 h-8 text-destructive mx-auto" />
                      <p className="text-sm text-destructive font-medium">Connection Error</p>
                      <p className="text-xs text-muted-foreground max-w-sm mx-auto">{ghlTagsError}</p>
                      <Button variant="outline" size="sm" onClick={fetchGhlTags}>
                        <RefreshCw className="w-3 h-3 mr-1" /> Retry
                      </Button>
                    </div>
                  ) : ghlTags.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <p className="text-sm">No tags found in your GoHighLevel account.</p>
                      <Button variant="outline" size="sm" className="mt-2" onClick={fetchGhlTags}>
                        <RefreshCw className="w-3 h-3 mr-1" /> Retry
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <Label className="text-sm font-medium">Select Tags ({ghlSelectedTags.length} selected)</Label>
                        <div className="flex gap-2">
                          <Button variant="ghost" size="sm" onClick={() => setGhlSelectedTags(ghlTags.map(t => t.name))} data-testid="button-ghl-select-all">
                            Select All
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setGhlSelectedTags([])} data-testid="button-ghl-deselect-all">
                            Clear
                          </Button>
                        </div>
                      </div>
                      <div className="border rounded-lg max-h-[300px] overflow-y-auto">
                        {ghlTags.map((tag) => (
                          <div
                            key={tag.id}
                            className={`flex items-center gap-3 px-3 py-2 hover:bg-muted/50 cursor-pointer border-b last:border-b-0 ${ghlSelectedTags.includes(tag.name) ? 'bg-primary/5' : ''}`}
                            onClick={() => toggleGhlTag(tag.name)}
                            data-testid={`ghl-tag-${tag.id}`}
                          >
                            <div className={`w-4 h-4 rounded border flex items-center justify-center ${ghlSelectedTags.includes(tag.name) ? 'bg-primary border-primary' : 'border-muted-foreground/30'}`}>
                              {ghlSelectedTags.includes(tag.name) && (
                                <CheckCircle2 className="w-3 h-3 text-white" />
                              )}
                            </div>
                            <span className="text-sm">{tag.name}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {ghlTags.length > 0 && !ghlTagsError && (
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Add to Pipeline Stage</Label>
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
                  )}

                  {ghlSyncResult && (
                    <div className="rounded-lg border bg-muted/50 p-4 space-y-1">
                      <p className="text-sm font-medium">Sync Results</p>
                      <p className="text-sm text-muted-foreground">Total contacts fetched: {ghlSyncResult.totalFetched}</p>
                      <p className="text-sm text-muted-foreground">Matched selected tags: {ghlSyncResult.matchedTags}</p>
                      <p className="text-sm text-green-600">New prospects added: {ghlSyncResult.synced}</p>
                      {(ghlSyncResult.merged ?? 0) > 0 && (
                        <p className="text-sm text-blue-600">Merged with existing: {ghlSyncResult.merged}</p>
                      )}
                      <p className="text-sm text-muted-foreground">Unchanged: {ghlSyncResult.unchanged ?? ghlSyncResult.skipped ?? 0}</p>
                    </div>
                  )}
                </div>

                <DialogFooter>
                  <Button variant="outline" onClick={() => setGhlSyncOpen(false)}>Cancel</Button>
                  <Button
                    onClick={handleGhlSync}
                    disabled={ghlSyncing || ghlSelectedTags.length === 0 || ghlLoadingTags}
                    data-testid="button-ghl-start-sync"
                  >
                    {ghlSyncing && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    {ghlSyncing ? "Syncing..." : `Sync ${ghlSelectedTags.length} Tag${ghlSelectedTags.length !== 1 ? 's' : ''}`}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

              </>
            )}

            {/* Security Note */}
            <Card className="border-amber-200 bg-amber-50/50">
              <CardContent className="pt-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-medium text-amber-800">Security Notice</p>
                    <p className="text-amber-700">
                      Your API keys are stored securely. Never share these credentials with anyone. 
                      For maximum security, use restricted API keys with only the permissions needed.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarDays className="w-5 h-5" />
                  Calendar Sync
                </CardTitle>
                <CardDescription>
                  Subscribe to your class schedule and school events in Google Calendar, Apple Calendar, Outlook, or any calendar app. The feed includes recurring classes, holidays, seminars, competitions, and closures — and updates automatically as you change your timetable.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {calendarLoading ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading...
                  </div>
                ) : calendarFeedUrl ? (
                  <>
                    <div className="space-y-2">
                      <Label>Your Calendar Feed URL</Label>
                      <div className="flex items-center gap-2">
                        <Input readOnly value={calendarFeedUrl} className="font-mono text-xs" data-testid="input-calendar-feed-url" />
                        <Button variant="outline" size="icon" data-testid="button-copy-calendar-url" onClick={() => {
                          navigator.clipboard.writeText(calendarFeedUrl);
                          setCalendarCopied(true);
                          toast({ title: "Copied to clipboard" });
                          setTimeout(() => setCalendarCopied(false), 2000);
                        }}>
                          {calendarCopied ? <CheckCircle2 className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">Copy this URL and paste it into your calendar app as a subscription.</p>
                    </div>

                    <div className="space-y-2">
                      <Label>Quick Subscribe</Label>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" data-testid="button-subscribe-google" onClick={() => {
                          window.open(`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(calendarFeedUrl)}`, '_blank');
                        }}>
                          <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                          Google Calendar
                        </Button>
                        <Button variant="outline" size="sm" data-testid="button-subscribe-outlook" onClick={() => {
                          window.open(`https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(calendarFeedUrl)}&name=Class+Schedule`, '_blank');
                        }}>
                          <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                          Outlook
                        </Button>
                        <Button variant="outline" size="sm" data-testid="button-subscribe-apple" onClick={() => {
                          window.open(`webcal://${calendarFeedUrl.replace(/^https?:\/\//, '')}`, '_self');
                        }}>
                          <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                          Apple Calendar
                        </Button>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-2 border-t">
                      <Button variant="outline" size="sm" data-testid="button-regenerate-calendar" onClick={async () => {
                        setCalendarLoading(true);
                        try {
                          const res = await fetch("/api/account/calendar-token", { method: "POST" });
                          const data = await res.json();
                          if (res.ok) {
                            setCalendarFeedUrl(data.feedUrl);
                            toast({ title: "Calendar feed URL regenerated", description: "Your old URL will no longer work. Update your calendar subscription." });
                          }
                        } catch {} finally { setCalendarLoading(false); }
                      }}>
                        <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                        Regenerate URL
                      </Button>
                      <Button variant="outline" size="sm" className="text-destructive" data-testid="button-disable-calendar" onClick={async () => {
                        setCalendarLoading(true);
                        try {
                          const res = await fetch("/api/account/calendar-token", { method: "DELETE" });
                          if (res.ok) {
                            setCalendarFeedUrl(null);
                            toast({ title: "Calendar feed disabled" });
                          }
                        } catch {} finally { setCalendarLoading(false); }
                      }}>
                        Disable Feed
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-4 space-y-3">
                    <p className="text-sm text-muted-foreground">Generate a calendar feed URL to sync your class schedule with your favourite calendar app.</p>
                    <Button data-testid="button-enable-calendar" onClick={async () => {
                      setCalendarLoading(true);
                      try {
                        const res = await fetch("/api/account/calendar-token", { method: "POST" });
                        const data = await res.json();
                        if (res.ok) {
                          setCalendarFeedUrl(data.feedUrl);
                          toast({ title: "Calendar feed enabled", description: "You can now subscribe to your class schedule." });
                        }
                      } catch {} finally { setCalendarLoading(false); }
                    }}>
                      <Link2 className="w-4 h-4 mr-2" />
                      Enable Calendar Feed
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarDays className="w-5 h-5" />
                  Calendar Display
                </CardTitle>
                <CardDescription>
                  Control which event types are visible on the School Calendar and the Parent Portal calendar.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Show Classes</Label>
                    <p className="text-xs text-muted-foreground">Display recurring class sessions on the calendar</p>
                  </div>
                  <Switch
                    data-testid="switch-calendar-show-classes"
                    checked={calendarShowClasses}
                    disabled={savingCalendarSettings}
                    onCheckedChange={(checked) => {
                      setCalendarShowClasses(checked);
                      saveCalendarSettings(checked, calendarShowGradingSessions);
                    }}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Show Grading Sessions</Label>
                    <p className="text-xs text-muted-foreground">Display grading/testing sessions on the calendar</p>
                  </div>
                  <Switch
                    data-testid="switch-calendar-show-grading"
                    checked={calendarShowGradingSessions}
                    disabled={savingCalendarSettings}
                    onCheckedChange={(checked) => {
                      setCalendarShowGradingSessions(checked);
                      saveCalendarSettings(calendarShowClasses, checked);
                    }}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="locations">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>School Locations</CardTitle>
                <CardDescription>Manage your dojo branches and training locations.</CardDescription>
              </div>
              <Dialog open={isAddLocationOpen} onOpenChange={(open) => {
                setIsAddLocationOpen(open);
                if (!open) resetLocationForm();
              }}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Location
                  </Button>
                </DialogTrigger>
                <DialogContent className="w-[95vw] sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Add New Location</DialogTitle>
                    <DialogDescription>Enter the details for the new school branch.</DialogDescription>
                  </DialogHeader>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                    <div className="space-y-4">
                      <div className="grid gap-2">
                        <Label htmlFor="loc-name">Location Name</Label>
                        <Input 
                          id="loc-name" 
                          placeholder="e.g. Downtown Dojo" 
                          value={locationFormName}
                          onChange={(e) => setLocationFormName(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="loc-address">Address</Label>
                        <Input 
                          id="loc-address" 
                          placeholder="e.g. 123 Main St" 
                          value={locationFormAddress}
                          onChange={(e) => setLocationFormAddress(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="loc-country">Country</Label>
                        <Input 
                          id="loc-country" 
                          placeholder="e.g. USA" 
                          value={locationFormCountry}
                          onChange={(e) => setLocationFormCountry(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="loc-logo">Logo URL</Label>
                        <div className="flex gap-2">
                          <Input 
                            id="loc-logo" 
                            placeholder="https://..." 
                            value={locationFormLogo}
                            onChange={(e) => setLocationFormLogo(e.target.value)}
                          />
                          {locationFormLogo && (
                            <div className="h-10 w-10 rounded border overflow-hidden flex-shrink-0">
                              <img src={locationFormLogo} alt="Preview" className="h-full w-full object-cover" />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    <div className="space-y-4 border-t md:border-t-0 md:border-l pt-4 md:pt-0 md:pl-6">
                      <Label>Schedule & Classes</Label>
                      <div className="grid gap-2">
                        <div className="grid grid-cols-2 gap-2">
                          <Select value={scheduleDay} onValueChange={setScheduleDay}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {days.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          <Input 
                            type="time" 
                            step="60"
                            value={scheduleTime}
                            onChange={(e) => setScheduleTime(e.target.value)}
                          />
                        </div>
                        <div className="flex gap-2">
                          <Input 
                            placeholder="Activity (e.g. Kids Class)" 
                            value={scheduleActivity}
                            onChange={(e) => setScheduleActivity(e.target.value)}
                          />
                          <Button size="sm" onClick={addScheduleItem} type="button">Add</Button>
                        </div>
                      </div>
                      
                      <div className="h-[200px] overflow-y-auto border rounded-md p-2 space-y-2 bg-muted/20">
                        {locationFormSchedule.length > 0 ? (
                          locationFormSchedule.map((item, idx) => (
                            <div key={idx} className="flex items-center justify-between text-sm bg-background p-2 rounded shadow-sm border">
                              <div className="grid gap-0.5">
                                <span className="font-medium">{item.activity}</span>
                                <span className="text-xs text-muted-foreground">{item.day} @ {item.time}</span>
                              </div>
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeScheduleItem(idx)}>
                                <X className="w-3 h-3" />
                              </Button>
                            </div>
                          ))
                        ) : (
                          <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-xs text-center p-4">
                            <Clock className="w-8 h-8 mb-2 opacity-20" />
                            No schedule items added yet
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddLocationOpen(false)}>Cancel</Button>
                    <Button onClick={addLocation}>Add Location</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Dialog open={isEditLocationOpen} onOpenChange={(open) => {
                setIsEditLocationOpen(open);
                if (!open) resetLocationForm();
              }}>
                <DialogContent className="w-[95vw] sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Edit Location</DialogTitle>
                    <DialogDescription>Update details for {editingLocation?.name}.</DialogDescription>
                  </DialogHeader>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                    <div className="space-y-4">
                      <div className="grid gap-2">
                        <Label htmlFor="edit-loc-name">Location Name</Label>
                        <Input 
                          id="edit-loc-name" 
                          placeholder="e.g. Downtown Dojo" 
                          value={locationFormName}
                          onChange={(e) => setLocationFormName(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="edit-loc-address">Address</Label>
                        <Input 
                          id="edit-loc-address" 
                          placeholder="e.g. 123 Main St" 
                          value={locationFormAddress}
                          onChange={(e) => setLocationFormAddress(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="edit-loc-country">Country</Label>
                        <Input 
                          id="edit-loc-country" 
                          placeholder="e.g. USA" 
                          value={locationFormCountry}
                          onChange={(e) => setLocationFormCountry(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="edit-loc-logo">Logo URL</Label>
                        <div className="flex gap-2">
                          <Input 
                            id="edit-loc-logo" 
                            placeholder="https://..." 
                            value={locationFormLogo}
                            onChange={(e) => setLocationFormLogo(e.target.value)}
                          />
                          {locationFormLogo && (
                            <div className="h-10 w-10 rounded border overflow-hidden flex-shrink-0">
                              <img src={locationFormLogo} alt="Preview" className="h-full w-full object-cover" />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4 border-t md:border-t-0 md:border-l pt-4 md:pt-0 md:pl-6">
                      <Label>Schedule & Classes</Label>
                      <div className="grid gap-2">
                        <div className="grid grid-cols-2 gap-2">
                          <Select value={scheduleDay} onValueChange={setScheduleDay}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {days.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          <Input 
                            type="time" 
                            step="60"
                            value={scheduleTime}
                            onChange={(e) => setScheduleTime(e.target.value)}
                          />
                        </div>
                        <div className="flex gap-2">
                          <Input 
                            placeholder="Activity (e.g. Kids Class)" 
                            value={scheduleActivity}
                            onChange={(e) => setScheduleActivity(e.target.value)}
                          />
                          <Button size="sm" onClick={addScheduleItem} type="button">Add</Button>
                        </div>
                      </div>
                      
                      <div className="h-[200px] overflow-y-auto border rounded-md p-2 space-y-2 bg-muted/20">
                        {locationFormSchedule.length > 0 ? (
                          locationFormSchedule.map((item, idx) => (
                            <div key={idx} className="flex items-center justify-between text-sm bg-background p-2 rounded shadow-sm border">
                              <div className="grid gap-0.5">
                                <span className="font-medium">{item.activity}</span>
                                <span className="text-xs text-muted-foreground">{item.day} @ {item.time}</span>
                              </div>
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeScheduleItem(idx)}>
                                <X className="w-3 h-3" />
                              </Button>
                            </div>
                          ))
                        ) : (
                          <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-xs text-center p-4">
                            <Clock className="w-8 h-8 mb-2 opacity-20" />
                            No schedule items added yet
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsEditLocationOpen(false)}>Cancel</Button>
                    <Button onClick={updateLocation}>Update Location</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden sm:table-cell">Address</TableHead>
                    <TableHead className="hidden md:table-cell">Schedule</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {locations.map((loc) => (
                    <TableRow key={loc.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9 border">
                            <AvatarImage src={loc.logo} alt={loc.name} className="object-cover" />
                            <AvatarFallback>
                              <MapPin className="w-4 h-4 text-muted-foreground" />
                            </AvatarFallback>
                          </Avatar>
                          {loc.name}
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <div className="flex flex-col text-sm">
                          <span>{loc.address || "-"}</span>
                          <span className="text-xs text-muted-foreground">{loc.country}</span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                         {loc.schedule && loc.schedule.length > 0 ? (
                           <div className="flex flex-wrap gap-1">
                             {loc.schedule.slice(0, 2).map((s, i) => (
                               <Badge key={i} variant="secondary" className="text-[10px] px-1.5 h-5">
                                 {s.day.substring(0,3)} {s.time}
                               </Badge>
                             ))}
                             {loc.schedule.length > 2 && (
                               <Badge variant="outline" className="text-[10px] px-1.5 h-5">+{loc.schedule.length - 2}</Badge>
                             )}
                           </div>
                         ) : (
                           <span className="text-muted-foreground text-xs italic">No schedule</span>
                         )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="text-muted-foreground hover:text-primary"
                            onClick={() => editLocation(loc)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => handleDeleteClick(loc.id, loc.name)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="links">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>External Links</CardTitle>
                <CardDescription>Add custom links that appear in the sidebar navigation.</CardDescription>
              </div>
              <Dialog open={isAddLinkOpen} onOpenChange={(open) => {
                setIsAddLinkOpen(open);
                if (!open) {
                  setEditingLink(null);
                  setLinkName("");
                  setLinkUrl("");
                }
              }}>
                <DialogTrigger asChild>
                  <Button size="sm" data-testid="button-add-link">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Link
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-[95vw] sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>{editingLink ? "Edit Link" : "Add External Link"}</DialogTitle>
                    <DialogDescription>Add a link that will appear in your sidebar navigation.</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="link-name">Link Name</Label>
                      <Input
                        id="link-name"
                        placeholder="e.g. Member Portal"
                        value={linkName}
                        onChange={(e) => setLinkName(e.target.value)}
                        data-testid="input-link-name"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="link-url">URL</Label>
                      <Input
                        id="link-url"
                        placeholder="https://example.com"
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        data-testid="input-link-url"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddLinkOpen(false)}>Cancel</Button>
                    <Button onClick={saveExternalLink} disabled={savingLink} data-testid="button-save-link">
                      {savingLink && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      {editingLink ? "Update" : "Add"} Link
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {externalLinks.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <ExternalLink className="w-12 h-12 mx-auto mb-4 opacity-20" />
                  <p>No external links added yet</p>
                  <p className="text-sm">Add links to external sites that will appear in your sidebar</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead className="hidden sm:table-cell">URL</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {externalLinks.map((link) => (
                      <TableRow key={link.id} data-testid={`row-link-${link.id}`}>
                        <TableCell className="font-medium">{link.name}</TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline flex items-center gap-1">
                            <span className="truncate max-w-[200px] inline-block">{link.url}</span>
                            <ExternalLink className="w-3 h-3 flex-shrink-0" />
                          </a>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-muted-foreground hover:text-primary"
                              onClick={() => openEditLink(link)}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-muted-foreground hover:text-destructive"
                              onClick={() => deleteExternalLink(link.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="styles">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Styles & Belt Progression</CardTitle>
                <CardDescription>Create martial arts styles and define their belt progression. Click on a style to manage its belts.</CardDescription>
              </div>
              <Dialog open={isAddStyleOpen} onOpenChange={(open) => {
                setIsAddStyleOpen(open);
                if (!open) {
                  setEditingStyle(null);
                  setStyleName("");
                }
              }}>
                <DialogTrigger asChild>
                  <Button size="sm" data-testid="button-add-style">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Style
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-[95vw] sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>{editingStyle ? "Edit Style" : "Add Style"}</DialogTitle>
                    <DialogDescription>Create a martial arts style with its own belt progression.</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="style-name">Style Name</Label>
                      <Input
                        id="style-name"
                        data-testid="input-style-name"
                        placeholder="e.g., Karate, Kickboxing, Krav Maga"
                        value={styleName}
                        onChange={(e) => setStyleName(e.target.value)}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={handleSaveStyle} disabled={savingStyle} data-testid="button-save-style">
                      {savingStyle ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                      {editingStyle ? "Update" : "Add"} Style
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {loadingStyles ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : stylesList.length > 0 ? (
                <div className="space-y-3">
                  {stylesList.map((style) => (
                    <Collapsible
                      key={style.id}
                      open={expandedStyleId === style.id}
                      onOpenChange={() => handleStyleExpand(style.id)}
                    >
                      <div className="border rounded-lg">
                        <CollapsibleTrigger asChild>
                          <div className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50 transition-colors" data-testid={`row-style-${style.id}`}>
                            <div className="flex items-center gap-3">
                              {expandedStyleId === style.id ? (
                                <ChevronDown className="w-5 h-5 text-muted-foreground" />
                              ) : (
                                <ChevronRight className="w-5 h-5 text-muted-foreground" />
                              )}
                              <div>
                                <p className="font-medium">{style.name}</p>
                                <p className="text-sm text-muted-foreground">
                                  {styleBeltsMap[style.id]?.length || 0} belts configured
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                              {style.isDefault === 1 && <Badge variant="outline" className="text-green-600">Default</Badge>}
                              {style.isDefault !== 1 && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleSetDefaultStyle(style.id)}
                                  data-testid={`button-set-default-style-${style.id}`}
                                >
                                  Set Default
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setEditingStyle(style);
                                  setStyleName(style.name);
                                  setIsAddStyleOpen(true);
                                }}
                                data-testid={`button-edit-style-${style.id}`}
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteStyle(style.id)}
                                data-testid={`button-delete-style-${style.id}`}
                              >
                                <Trash2 className="w-4 h-4 text-destructive" />
                              </Button>
                            </div>
                          </div>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <div className="border-t p-4 bg-muted/20">
                            {loadingStyleBelts === style.id ? (
                              <div className="flex justify-center py-4">
                                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                              </div>
                            ) : (
                              <>
                                <div className="flex items-center justify-between mb-4">
                                  <p className="text-sm font-medium">Belt Progression</p>
                                  <Button
                                    size="sm"
                                    onClick={() => handleAddBeltToStyle(style.id)}
                                    data-testid={`button-add-belt-to-style-${style.id}`}
                                  >
                                    <Plus className="w-4 h-4 mr-1" />
                                    Add Belt
                                  </Button>
                                </div>
                                {(styleBeltsMap[style.id]?.length || 0) > 0 ? (
                                  <div className="flex flex-wrap gap-2">
                                    {styleBeltsMap[style.id]?.map((belt, index) => (
                                      <div
                                        key={belt.id}
                                        className="flex items-center gap-1 bg-background border rounded-md px-3 py-2 hover:border-primary transition-colors"
                                        data-testid={`belt-${belt.id}`}
                                      >
                                        <div className="flex flex-col mr-1">
                                          <button
                                            className="p-0.5 rounded hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed"
                                            disabled={index === 0}
                                            onClick={(e) => { e.stopPropagation(); handleMoveBelt(style.id, index, "up"); }}
                                            data-testid={`button-move-belt-up-${belt.id}`}
                                          >
                                            <ArrowUp className="w-3 h-3" />
                                          </button>
                                          <button
                                            className="p-0.5 rounded hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed"
                                            disabled={index === (styleBeltsMap[style.id]?.length || 1) - 1}
                                            onClick={(e) => { e.stopPropagation(); handleMoveBelt(style.id, index, "down"); }}
                                            data-testid={`button-move-belt-down-${belt.id}`}
                                          >
                                            <ArrowDown className="w-3 h-3" />
                                          </button>
                                        </div>
                                        <div
                                          className="flex flex-col cursor-pointer flex-1"
                                          onClick={async () => {
                                            const beltSystem = styleBeltSystemMap[style.id];
                                            if (beltSystem) {
                                              setSelectedBeltSystemForBelts(beltSystem);
                                              setEditingBeltRank(belt);
                                              setBeltRankName(belt.name);
                                              setBeltRankColor(belt.color);
                                              setBeltRankSecondaryColor(belt.secondaryColor || null);
                                              setBeltRankDisplayType(belt.beltDisplayType || "solid");
                                              setBeltRankStripe(belt.stripe || null);
                                              setBeltRankStripeCount(belt.stripeCount || 0);
                                              setBeltRankEndStripeColor(belt.endStripeColor || null);
                                              const existingReq = styleRequirementsCache.find(r => r.beltRankId === belt.id);
                                              if (existingReq) {
                                                setBeltRankRequirementsEnabled(true);
                                                setBeltRankReqAttendance(existingReq.requiredAttendanceCount);
                                                setBeltRankReqWorkshops(existingReq.requiredWorkshopCount);
                                                setBeltRankReqAttendanceWindow(existingReq.attendanceWindowDays);
                                                setBeltRankReqWorkshopWindow(existingReq.workshopWindowDays);
                                                setBeltRankReqThreshold(existingReq.nearlyReadyThreshold);
                                                setBeltRankExistingRequirement(existingReq);
                                              } else {
                                                setBeltRankRequirementsEnabled(false);
                                                setBeltRankReqAttendance(20);
                                                setBeltRankReqWorkshops(0);
                                                setBeltRankReqAttendanceWindow(90);
                                                setBeltRankReqWorkshopWindow(0);
                                                setBeltRankReqThreshold(80);
                                                setBeltRankExistingRequirement(null);
                                              }
                                              setIsAddBeltRankOpen(true);
                                            }
                                          }}
                                        >
                                          <div className="flex items-center gap-2">
                                            <span className="text-xs text-muted-foreground">{index + 1}.</span>
                                            <BeltBadge
                                              color={belt.color}
                                              secondaryColor={belt.secondaryColor || undefined}
                                              beltDisplayType={belt.beltDisplayType || undefined}
                                              stripe={belt.stripe || undefined}
                                              stripeCount={belt.stripeCount || 0}
                                              endStripeColor={belt.endStripeColor || undefined}
                                              className="w-8 h-4"
                                            />
                                            <span className="text-sm">{belt.name}</span>
                                          </div>
                                          {(() => {
                                            const req = styleRequirementsCache.find(r => r.beltRankId === belt.id);
                                            if (!req) return null;
                                            const parts = [];
                                            if (req.requiredAttendanceCount > 0) {
                                              parts.push(`${req.requiredAttendanceCount} classes${req.attendanceWindowDays > 0 ? ` in ${req.attendanceWindowDays}d` : ''}`);
                                            }
                                            if (req.requiredWorkshopCount > 0) {
                                              parts.push(`${req.requiredWorkshopCount} workshops${req.workshopWindowDays > 0 ? ` in ${req.workshopWindowDays}d` : ''}`);
                                            }
                                            return parts.length > 0 ? (
                                              <span className="text-[10px] text-muted-foreground mt-0.5 ml-6">{parts.join(' + ')}</span>
                                            ) : null;
                                          })()}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="text-center py-4 text-muted-foreground border-2 border-dashed rounded-lg">
                                    <p className="text-sm">No belts configured yet.</p>
                                    <p className="text-xs mt-1">Add belts to define the ranking progression for this style.</p>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        </CollapsibleContent>
                      </div>
                    </Collapsible>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                  <p>No styles configured yet.</p>
                  <p className="text-sm mt-1">Add your first martial arts style to get started.</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Dialog open={isAddBeltRankOpen} onOpenChange={(open) => {
            setIsAddBeltRankOpen(open);
            if (!open) {
              setEditingBeltRank(null);
              setBeltRankName("");
              setBeltRankColor("#FFFFFF");
              setBeltRankSecondaryColor(null);
              setBeltRankDisplayType("solid");
              setBeltRankStripe(null);
              setBeltRankStripeCount(0);
              setBeltRankEndStripeColor(null);
              setBeltRankRequirementsEnabled(false);
              setBeltRankReqAttendance(20);
              setBeltRankReqWorkshops(0);
              setBeltRankReqAttendanceWindow(90);
              setBeltRankReqWorkshopWindow(0);
              setBeltRankReqThreshold(80);
              setBeltRankExistingRequirement(null);
              if (expandedStyleId) {
                refreshBeltsForStyle(expandedStyleId);
              }
            }
          }}>
            <DialogContent className="max-w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingBeltRank ? "Edit Belt" : "Add Belt"}</DialogTitle>
                <DialogDescription>Define a belt rank for this style's progression.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="belt-rank-name">Belt Name</Label>
                  <Input
                    id="belt-rank-name"
                    data-testid="input-belt-rank-name"
                    placeholder="e.g., White Belt, Yellow Belt"
                    value={beltRankName}
                    onChange={(e) => setBeltRankName(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="belt-rank-color">Belt Colour</Label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="color"
                      id="belt-rank-color"
                      data-testid="input-belt-rank-color"
                      value={beltRankColor}
                      onChange={(e) => setBeltRankColor(e.target.value)}
                      className="w-12 h-10 rounded border cursor-pointer"
                    />
                    <Input
                      value={beltRankColor}
                      onChange={(e) => setBeltRankColor(e.target.value)}
                      className="flex-1"
                      placeholder="#FFFFFF"
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label>Belt Style</Label>
                  <Select value={beltRankDisplayType} onValueChange={(val) => {
                    setBeltRankDisplayType(val);
                    if (val === "solid") {
                      setBeltRankSecondaryColor(null);
                    }
                  }}>
                    <SelectTrigger data-testid="select-belt-display-type">
                      <SelectValue placeholder="Select belt style" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="solid">Solid (single colour)</SelectItem>
                      <SelectItem value="split">Split (top/bottom halves)</SelectItem>
                      <SelectItem value="block">Block (alternating colour blocks)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {(beltRankDisplayType === "split" || beltRankDisplayType === "block") && (
                <div className="grid gap-2">
                  <Label htmlFor="belt-rank-secondary-color">Second Colour</Label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="color"
                      id="belt-rank-secondary-color"
                      data-testid="input-belt-rank-secondary-color"
                      value={beltRankSecondaryColor || "#FFFFFF"}
                      onChange={(e) => setBeltRankSecondaryColor(e.target.value)}
                      className="w-12 h-10 rounded border cursor-pointer"
                    />
                    <Input
                      value={beltRankSecondaryColor || ""}
                      onChange={(e) => setBeltRankSecondaryColor(e.target.value || null)}
                      className="flex-1"
                      placeholder="e.g. white, #FFFFFF"
                    />
                  </div>
                </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="belt-rank-stripe">Centre Stripe Colour</Label>
                    <Select value={beltRankStripe || "none"} onValueChange={(val) => setBeltRankStripe(val === "none" ? null : val)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select stripe colour" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        <SelectItem value="white">White</SelectItem>
                        <SelectItem value="yellow">Yellow</SelectItem>
                        <SelectItem value="orange">Orange</SelectItem>
                        <SelectItem value="green">Green</SelectItem>
                        <SelectItem value="blue">Blue</SelectItem>
                        <SelectItem value="purple">Purple</SelectItem>
                        <SelectItem value="brown">Brown</SelectItem>
                        <SelectItem value="red">Red</SelectItem>
                        <SelectItem value="black">Black</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="belt-rank-stripe-count">End Stripes</Label>
                    <Select value={beltRankStripeCount.toString()} onValueChange={(val) => setBeltRankStripeCount(parseInt(val))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select stripes" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">No Stripes</SelectItem>
                        <SelectItem value="1">1 Stripe</SelectItem>
                        <SelectItem value="2">2 Stripes</SelectItem>
                        <SelectItem value="3">3 Stripes</SelectItem>
                        <SelectItem value="4">4 Stripes</SelectItem>
                        <SelectItem value="5">5 Stripes</SelectItem>
                        <SelectItem value="6">6 Stripes</SelectItem>
                        <SelectItem value="7">7 Stripes</SelectItem>
                        <SelectItem value="8">8 Stripes</SelectItem>
                        <SelectItem value="9">9 Stripes</SelectItem>
                        <SelectItem value="10">10 Stripes</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {beltRankStripeCount > 0 && (
                <div className="grid gap-2">
                  <Label htmlFor="belt-rank-end-stripe-color">End Stripe Colour</Label>
                  <Select value={beltRankEndStripeColor || "none"} onValueChange={(val) => setBeltRankEndStripeColor(val === "none" ? null : val)}>
                    <SelectTrigger data-testid="select-end-stripe-color">
                      <SelectValue placeholder="Same as centre stripe" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Same as Centre Stripe</SelectItem>
                      <SelectItem value="white">White</SelectItem>
                      <SelectItem value="yellow">Yellow</SelectItem>
                      <SelectItem value="orange">Orange</SelectItem>
                      <SelectItem value="green">Green</SelectItem>
                      <SelectItem value="blue">Blue</SelectItem>
                      <SelectItem value="purple">Purple</SelectItem>
                      <SelectItem value="brown">Brown</SelectItem>
                      <SelectItem value="red">Red</SelectItem>
                      <SelectItem value="black">Black</SelectItem>
                      <SelectItem value="gold">Gold</SelectItem>
                      <SelectItem value="silver">Silver</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Choose a different colour for the end stripes, or leave as "Same as Centre Stripe".</p>
                </div>
                )}
                <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
                  <span className="text-sm text-muted-foreground">Preview:</span>
                  <BeltBadge
                    color={beltRankColor}
                    secondaryColor={beltRankSecondaryColor || undefined}
                    beltDisplayType={beltRankDisplayType}
                    stripe={beltRankStripe || undefined}
                    stripeCount={beltRankStripeCount}
                    endStripeColor={beltRankEndStripeColor || undefined}
                    className="px-6 py-2"
                  />
                  <span className="text-sm font-medium">{beltRankName || "Belt Name"}</span>
                </div>

                <Separator />

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">Grading Requirements</Label>
                      <p className="text-xs text-muted-foreground">Set what students need to achieve before grading for this belt (optional)</p>
                    </div>
                    <Switch
                      checked={beltRankRequirementsEnabled}
                      onCheckedChange={setBeltRankRequirementsEnabled}
                      data-testid="switch-belt-requirements"
                    />
                  </div>

                  {beltRankRequirementsEnabled && (
                    <div className="space-y-3 p-3 border rounded-lg bg-muted/20">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Classes Required</Label>
                          <Input
                            type="number"
                            min={0}
                            value={beltRankReqAttendance}
                            onChange={(e) => setBeltRankReqAttendance(parseInt(e.target.value) || 0)}
                            data-testid="input-belt-req-attendance"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Within (days)</Label>
                          <Input
                            type="number"
                            min={0}
                            value={beltRankReqAttendanceWindow}
                            onChange={(e) => setBeltRankReqAttendanceWindow(parseInt(e.target.value) || 0)}
                            placeholder="0 = all time"
                            data-testid="input-belt-req-attendance-window"
                          />
                          <p className="text-[10px] text-muted-foreground">0 = no time limit</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Workshops Required</Label>
                          <Input
                            type="number"
                            min={0}
                            value={beltRankReqWorkshops}
                            onChange={(e) => setBeltRankReqWorkshops(parseInt(e.target.value) || 0)}
                            data-testid="input-belt-req-workshops"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Within (days)</Label>
                          <Input
                            type="number"
                            min={0}
                            value={beltRankReqWorkshopWindow}
                            onChange={(e) => setBeltRankReqWorkshopWindow(parseInt(e.target.value) || 0)}
                            placeholder="0 = all time"
                            data-testid="input-belt-req-workshop-window"
                          />
                          <p className="text-[10px] text-muted-foreground">0 = no time limit</p>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Nearly Ready Threshold (%)</Label>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          value={beltRankReqThreshold}
                          onChange={(e) => setBeltRankReqThreshold(parseInt(e.target.value) || 0)}
                          data-testid="input-belt-req-threshold"
                        />
                        <p className="text-[10px] text-muted-foreground">Students at this % of the requirement will show as "nearly ready"</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <DialogFooter>
                {editingBeltRank && (
                  <Button
                    variant="destructive"
                    onClick={async () => {
                      if (selectedBeltSystemForBelts) {
                        await beltSystemsApi.deleteBeltRank(selectedBeltSystemForBelts.id, editingBeltRank.id);
                        toast({ title: "Belt Deleted", description: "The belt has been removed." });
                        setIsAddBeltRankOpen(false);
                        if (expandedStyleId) {
                          setStyleBeltsMap(prev => ({ ...prev, [expandedStyleId]: [] }));
                          await refreshBeltsForStyle(expandedStyleId);
                        }
                      }
                    }}
                    data-testid="button-delete-belt-rank"
                  >
                    Delete
                  </Button>
                )}
                <Button onClick={handleSaveBeltRank} disabled={savingBeltRank} data-testid="button-save-belt-rank">
                  {savingBeltRank ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  {editingBeltRank ? "Update" : "Add"} Belt
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>

        <TabsContent value="awards">
          <div className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Award className="w-5 h-5" />
                    Award Types
                  </CardTitle>
                  <CardDescription>Define the types of awards students can earn.</CardDescription>
                </div>
                <Dialog open={isAddAwardOpen} onOpenChange={(open) => {
                  setIsAddAwardOpen(open);
                  if (!open) {
                    setEditingAward(null);
                    setAwardName("");
                    setAwardPoints(1);
                  }
                }}>
                  <DialogTrigger asChild>
                    <Button size="sm" data-testid="button-add-award">
                      <Plus className="w-4 h-4 mr-2" />
                      Add Award Type
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-[95vw] sm:max-w-lg">
                    <DialogHeader>
                      <DialogTitle>{editingAward ? "Edit Award Type" : "Add Award Type"}</DialogTitle>
                      <DialogDescription>Define an award that can be given to students.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label htmlFor="award-name">Award Name</Label>
                        <Input
                          id="award-name"
                          data-testid="input-award-name"
                          placeholder="e.g. Class Participation"
                          value={awardName}
                          onChange={(e) => setAwardName(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="award-points">Point Value</Label>
                        <Input
                          id="award-points"
                          data-testid="input-award-points"
                          type="number"
                          min={1}
                          value={awardPoints}
                          onChange={(e) => setAwardPoints(parseInt(e.target.value) || 1)}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsAddAwardOpen(false)}>Cancel</Button>
                      <Button onClick={saveAwardType} disabled={savingAward} data-testid="button-save-award">
                        {savingAward ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                        {editingAward ? "Update" : "Add"} Award
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                {loadingAwards ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : awardTypes.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Star className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No award types configured yet.</p>
                    <p className="text-sm">Add your first award type to start recognizing students.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Award Name</TableHead>
                        <TableHead>Points</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {awardTypes.map((award) => (
                        <TableRow key={award.id} data-testid={`row-award-${award.id}`}>
                          <TableCell className="font-medium">{award.name}</TableCell>
                          <TableCell>
                            <Badge variant="secondary">{award.pointValue} pts</Badge>
                          </TableCell>
                          <TableCell>
                            <Switch
                              checked={award.isActive === 1}
                              onCheckedChange={() => toggleAwardActive(award)}
                              data-testid={`switch-award-active-${award.id}`}
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditAward(award)}
                              data-testid={`button-edit-award-${award.id}`}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => deleteAwardType(award.id)}
                              data-testid={`button-delete-award-${award.id}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Award Settings</CardTitle>
                <CardDescription>Configure how points are accumulated and reset.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="accumulation-period">Points Accumulation Period</Label>
                  <Select
                    value={awardSettings.accumulationPeriod}
                    onValueChange={(value) => setAwardSettings(prev => ({ ...prev, accumulationPeriod: value }))}
                  >
                    <SelectTrigger data-testid="select-accumulation-period">
                      <SelectValue placeholder="Select period" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="quarterly">Quarterly</SelectItem>
                      <SelectItem value="yearly">Yearly</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">
                    Points will be tracked and can be viewed per {awardSettings.accumulationPeriod} period.
                  </p>
                </div>
              </CardContent>
              <CardFooter className="border-t bg-muted/50 px-6 py-4">
                <Button onClick={saveAwardSettings} disabled={savingAwardSettings} data-testid="button-save-award-settings">
                  {savingAwardSettings ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Save Settings
                </Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Star className="w-5 h-5" />
                  Star Levels
                </CardTitle>
                <CardDescription>Configure 10 achievement levels with point thresholds and colors. Students earn colored stars based on their accumulated points.</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingStarLevels ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin" />
                  </div>
                ) : (
                  <div className="space-y-3">
                    {starLevels.map((level, index) => (
                      <div key={level.id} className="flex items-center gap-4 p-3 border rounded-lg" data-testid={`star-level-${level.level}`}>
                        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-muted font-bold text-sm">
                          {level.level}
                        </div>
                        <Star className="w-6 h-6" style={{ color: level.color, fill: level.color }} />
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <Label className="text-xs text-muted-foreground">Min Points</Label>
                            <Input
                              type="number"
                              value={level.minPoints}
                              onChange={(e) => updateStarLevel(index, 'minPoints', parseInt(e.target.value) || 0)}
                              className="h-8"
                              data-testid={`input-star-min-points-${level.level}`}
                            />
                          </div>
                          <div>
                            <Label className="text-xs text-muted-foreground">Color</Label>
                            <div className="flex gap-2">
                              <Input
                                type="color"
                                value={level.color}
                                onChange={(e) => updateStarLevel(index, 'color', e.target.value)}
                                className="h-8 w-12 p-1 cursor-pointer"
                                data-testid={`input-star-color-${level.level}`}
                              />
                              <Input
                                type="text"
                                value={level.color}
                                onChange={(e) => updateStarLevel(index, 'color', e.target.value)}
                                className="h-8 flex-1"
                                placeholder="#FFD700"
                              />
                            </div>
                          </div>
                          <div>
                            <Label className="text-xs text-muted-foreground">Label</Label>
                            <Input
                              type="text"
                              value={level.label || ""}
                              onChange={(e) => updateStarLevel(index, 'label', e.target.value)}
                              className="h-8"
                              placeholder="e.g., Gold Star"
                              data-testid={`input-star-label-${level.level}`}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
              <CardFooter className="border-t bg-muted/50 px-6 py-4">
                <Button onClick={saveStarLevels} disabled={savingStarLevels} data-testid="button-save-star-levels">
                  {savingStarLevels ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Save Star Levels
                </Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Award className="w-5 h-5" />
                    Physical Rewards
                  </CardTitle>
                  <CardDescription>Define physical rewards (certificates, medals, badges) that students receive when they reach star levels.</CardDescription>
                </div>
                <Dialog open={isAddStarRewardOpen} onOpenChange={(open) => {
                  setIsAddStarRewardOpen(open);
                  if (!open) {
                    setEditingStarReward(null);
                    setStarRewardName("");
                    setStarRewardDescription("");
                    setStarRewardLevelId("");
                  }
                }}>
                  <DialogTrigger asChild>
                    <Button size="sm" data-testid="button-add-star-reward">
                      <Plus className="w-4 h-4 mr-2" />
                      Add Reward
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-[95vw] sm:max-w-lg">
                    <DialogHeader>
                      <DialogTitle>{editingStarReward ? "Edit Reward" : "Add Physical Reward"}</DialogTitle>
                      <DialogDescription>Define a reward that students receive when they reach a star level.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label htmlFor="reward-level">Star Level</Label>
                        <Select value={starRewardLevelId} onValueChange={setStarRewardLevelId}>
                          <SelectTrigger data-testid="select-star-reward-level">
                            <SelectValue placeholder="Select a star level" />
                          </SelectTrigger>
                          <SelectContent>
                            {starLevels.map((level) => (
                              <SelectItem key={level.id} value={level.id}>
                                <div className="flex items-center gap-2">
                                  <Star className="w-4 h-4" style={{ color: level.color, fill: level.color }} />
                                  <span>Level {level.level}{level.label ? ` - ${level.label}` : ""}</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="reward-name">Reward Name</Label>
                        <Input
                          id="reward-name"
                          data-testid="input-star-reward-name"
                          placeholder="e.g., Bronze Medal, Achievement Certificate"
                          value={starRewardName}
                          onChange={(e) => setStarRewardName(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="reward-description">Description (optional)</Label>
                        <Input
                          id="reward-description"
                          data-testid="input-star-reward-description"
                          placeholder="Optional description"
                          value={starRewardDescription}
                          onChange={(e) => setStarRewardDescription(e.target.value)}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsAddStarRewardOpen(false)}>Cancel</Button>
                      <Button onClick={saveStarReward} disabled={savingStarReward} data-testid="button-save-star-reward">
                        {savingStarReward ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                        {editingStarReward ? "Update" : "Add"} Reward
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                {loadingStarRewards ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin" />
                  </div>
                ) : starRewards.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Award className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No physical rewards configured yet.</p>
                    <p className="text-sm">Add rewards that students can earn at each star level.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Star Level</TableHead>
                        <TableHead>Reward</TableHead>
                        <TableHead className="hidden sm:table-cell">Description</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {starRewards.map((reward) => {
                        const level = starLevels.find(l => l.id === reward.starLevelId);
                        return (
                          <TableRow key={reward.id} data-testid={`row-star-reward-${reward.id}`}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Star className="w-4 h-4" style={{ color: level?.color, fill: level?.color }} />
                                <span>Level {level?.level || "?"}{level?.label ? ` - ${level.label}` : ""}</span>
                              </div>
                            </TableCell>
                            <TableCell className="font-medium">{reward.name}</TableCell>
                            <TableCell className="text-muted-foreground hidden sm:table-cell">{reward.description || "-"}</TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEditStarReward(reward)}
                                data-testid={`button-edit-star-reward-${reward.id}`}
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive"
                                onClick={() => deleteStarReward(reward.id)}
                                data-testid={`button-delete-star-reward-${reward.id}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="task-stripes">
          <div className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Award className="w-5 h-5" />
                    Task Stripes
                  </CardTitle>
                  <CardDescription>Define stripes that students can earn for completing physical tasks or life skills tasks.</CardDescription>
                </div>
                <Dialog open={isAddTaskStripeOpen} onOpenChange={(open) => {
                  setIsAddTaskStripeOpen(open);
                  if (!open) {
                    setEditingTaskStripe(null);
                    setTaskStripeName("");
                    setTaskStripeColour("#3B82F6");
                    setTaskStripeCategory('physical');
                    setTaskStripeDescription("");
                  }
                }}>
                  <DialogTrigger asChild>
                    <Button size="sm" data-testid="button-add-task-stripe">
                      <Plus className="w-4 h-4 mr-2" />
                      Add Task Stripe
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-[95vw] sm:max-w-lg">
                    <DialogHeader>
                      <DialogTitle>{editingTaskStripe ? "Edit Task Stripe" : "Add Task Stripe"}</DialogTitle>
                      <DialogDescription>Define a stripe type that can be awarded to students for completing tasks.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label htmlFor="stripe-name">Stripe Name</Label>
                        <Input
                          id="stripe-name"
                          data-testid="input-task-stripe-name"
                          placeholder="e.g. Push-ups Challenge"
                          value={taskStripeName}
                          onChange={(e) => setTaskStripeName(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="stripe-category">Category</Label>
                        <Select value={taskStripeCategory} onValueChange={(val) => setTaskStripeCategory(val as 'physical' | 'life_skills')}>
                          <SelectTrigger data-testid="select-task-stripe-category">
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="physical">Physical Task</SelectItem>
                            <SelectItem value="life_skills">Life Skills Task</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="stripe-colour">Colour</Label>
                        <div className="flex gap-2">
                          <Input
                            id="stripe-colour"
                            type="color"
                            value={taskStripeColour}
                            onChange={(e) => setTaskStripeColour(e.target.value)}
                            className="w-16 h-10 p-1 cursor-pointer"
                            data-testid="input-task-stripe-colour"
                          />
                          <Input
                            type="text"
                            value={taskStripeColour}
                            onChange={(e) => setTaskStripeColour(e.target.value)}
                            className="flex-1"
                            placeholder="#3B82F6"
                          />
                        </div>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="stripe-description">Description (Optional)</Label>
                        <Input
                          id="stripe-description"
                          data-testid="input-task-stripe-description"
                          placeholder="e.g. Awarded for completing 100 push-ups"
                          value={taskStripeDescription}
                          onChange={(e) => setTaskStripeDescription(e.target.value)}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsAddTaskStripeOpen(false)}>Cancel</Button>
                      <Button onClick={saveTaskStripe} disabled={savingTaskStripe} data-testid="button-save-task-stripe">
                        {savingTaskStripe ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                        {editingTaskStripe ? "Update" : "Add"} Stripe
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                {loadingTaskStripes ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : taskStripeTypes.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Award className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No task stripes configured yet.</p>
                    <p className="text-sm">Add your first task stripe to start awarding students.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-medium mb-2 flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                        Physical Task Stripes
                      </h3>
                      {taskStripeTypes.filter(s => s.category === 'physical').length === 0 ? (
                        <p className="text-sm text-muted-foreground ml-5">No physical task stripes yet.</p>
                      ) : (
                        <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Stripe</TableHead>
                              <TableHead>Name</TableHead>
                              <TableHead className="hidden sm:table-cell">Description</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {taskStripeTypes.filter(s => s.category === 'physical').map((stripe) => (
                              <TableRow key={stripe.id} data-testid={`row-task-stripe-${stripe.id}`}>
                                <TableCell>
                                  <div className="w-8 h-3 rounded" style={{ backgroundColor: stripe.colour }}></div>
                                </TableCell>
                                <TableCell className="font-medium">{stripe.name}</TableCell>
                                <TableCell className="text-muted-foreground hidden sm:table-cell">{stripe.description || "-"}</TableCell>
                                <TableCell className="text-right">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => openEditTaskStripe(stripe)}
                                    data-testid={`button-edit-task-stripe-${stripe.id}`}
                                  >
                                    <Edit className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-destructive"
                                    onClick={() => deleteTaskStripe(stripe.id)}
                                    data-testid={`button-delete-task-stripe-${stripe.id}`}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        </div>
                      )}
                    </div>

                    <Separator />

                    <div>
                      <h3 className="font-medium mb-2 flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-green-500"></div>
                        Life Skills Task Stripes
                      </h3>
                      {taskStripeTypes.filter(s => s.category === 'life_skills').length === 0 ? (
                        <p className="text-sm text-muted-foreground ml-5">No life skills task stripes yet.</p>
                      ) : (
                        <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Stripe</TableHead>
                              <TableHead>Name</TableHead>
                              <TableHead className="hidden sm:table-cell">Description</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {taskStripeTypes.filter(s => s.category === 'life_skills').map((stripe) => (
                              <TableRow key={stripe.id} data-testid={`row-task-stripe-${stripe.id}`}>
                                <TableCell>
                                  <div className="w-8 h-3 rounded" style={{ backgroundColor: stripe.colour }}></div>
                                </TableCell>
                                <TableCell className="font-medium">{stripe.name}</TableCell>
                                <TableCell className="text-muted-foreground hidden sm:table-cell">{stripe.description || "-"}</TableCell>
                                <TableCell className="text-right">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => openEditTaskStripe(stripe)}
                                    data-testid={`button-edit-task-stripe-${stripe.id}`}
                                  >
                                    <Edit className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-destructive"
                                    onClick={() => deleteTaskStripe(stripe.id)}
                                    data-testid={`button-delete-task-stripe-${stripe.id}`}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="prospects">
          <ProspectsSettingsTab />
        </TabsContent>

        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Notifications</CardTitle>
              <CardDescription>Manage how you receive alerts.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loadingNotifications ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between space-x-2">
                    <Label htmlFor="new-student" className="flex flex-col space-y-1">
                      <span>New Student Registration</span>
                      <span className="font-normal text-xs text-muted-foreground">Receive an email when a new student signs up.</span>
                    </Label>
                    <Switch 
                      id="new-student" 
                      checked={newStudentNotification}
                      onCheckedChange={setNewStudentNotification}
                      data-testid="switch-new-student-notification"
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between space-x-2">
                    <Label htmlFor="attendance" className="flex flex-col space-y-1">
                      <span>Attendance Alerts</span>
                      <span className="font-normal text-xs text-muted-foreground">Notify when student has low attendance after missing 2 classes</span>
                    </Label>
                    <Switch 
                      id="attendance" 
                      checked={attendanceAlerts}
                      onCheckedChange={setAttendanceAlerts}
                      data-testid="switch-attendance-alerts"
                    />
                  </div>
                </>
              )}
            </CardContent>
            <CardFooter className="border-t bg-muted/50 px-6 py-4">
              <Button 
                onClick={saveNotificationSettings} 
                disabled={savingNotifications || loadingNotifications}
                data-testid="button-save-notifications"
              >
                {savingNotifications && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save Preferences
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Change Password</CardTitle>
                <CardDescription>Update your login password.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="current-password">Current Password</Label>
                  <Input id="current-password" type="password" data-testid="input-current-password" value={securityCurrentPassword} onChange={e => setSecurityCurrentPassword(e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="new-password">New Password</Label>
                  <Input id="new-password" type="password" data-testid="input-new-password" value={securityNewPassword} onChange={e => setSecurityNewPassword(e.target.value)} placeholder="At least 6 characters" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="confirm-password">Confirm New Password</Label>
                  <Input id="confirm-password" type="password" data-testid="input-confirm-password" value={securityConfirmPassword} onChange={e => setSecurityConfirmPassword(e.target.value)} />
                </div>
              </CardContent>
              <CardFooter className="border-t bg-muted/50 px-6 py-4">
                <Button data-testid="button-update-password" disabled={securitySaving} onClick={async () => {
                  if (!securityCurrentPassword || !securityNewPassword) { toast({ title: "Please fill in all password fields", variant: "destructive" }); return; }
                  if (securityNewPassword.length < 6) { toast({ title: "New password must be at least 6 characters", variant: "destructive" }); return; }
                  if (securityNewPassword !== securityConfirmPassword) { toast({ title: "New passwords do not match", variant: "destructive" }); return; }
                  setSecuritySaving(true);
                  try {
                    const res = await fetch("/api/account/change-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword: securityCurrentPassword, newPassword: securityNewPassword }) });
                    const data = await res.json();
                    if (!res.ok) { toast({ title: data.message || "Failed to update password", variant: "destructive" }); return; }
                    toast({ title: "Password updated successfully" });
                    setSecurityCurrentPassword(""); setSecurityNewPassword(""); setSecurityConfirmPassword("");
                  } catch { toast({ title: "Failed to update password", variant: "destructive" }); } finally { setSecuritySaving(false); }
                }}>
                  {securitySaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Update Password
                </Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Change Login Email</CardTitle>
                <CardDescription>Update the email address you use to sign in. You will need to enter your password to confirm this change.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="new-email">New Email Address</Label>
                  <Input id="new-email" type="email" data-testid="input-new-email" value={securityNewEmail} onChange={e => setSecurityNewEmail(e.target.value)} placeholder="your@email.com" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="email-password">Password</Label>
                  <Input id="email-password" type="password" data-testid="input-email-change-password" value={securityEmailPassword} onChange={e => setSecurityEmailPassword(e.target.value)} placeholder="Enter your current password" />
                </div>
              </CardContent>
              <CardFooter className="border-t bg-muted/50 px-6 py-4">
                <Button data-testid="button-update-email" disabled={securitySaving} onClick={async () => {
                  if (!securityNewEmail || !securityEmailPassword) { toast({ title: "Please fill in all fields", variant: "destructive" }); return; }
                  setSecuritySaving(true);
                  try {
                    const res = await fetch("/api/account/change-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ newEmail: securityNewEmail, password: securityEmailPassword }) });
                    const data = await res.json();
                    if (!res.ok) { toast({ title: data.message || "Failed to update email", variant: "destructive" }); return; }
                    toast({ title: "Login email updated successfully" });
                    setSecurityNewEmail(""); setSecurityEmailPassword("");
                  } catch { toast({ title: "Failed to update email", variant: "destructive" }); } finally { setSecuritySaving(false); }
                }}>
                  {securitySaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Update Email
                </Button>
              </CardFooter>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="student-app">
          <StudentAppSettings />
        </TabsContent>

        <TabsContent value="instructor-app">
          <InstructorAppSettings />
        </TabsContent>

        <TabsContent value="branding">
          <BrandingSettings />
        </TabsContent>
      </Tabs>

      {/* Delete Location Confirmation Dialog */}
      <Dialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <DialogContent className="max-w-[95vw] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Delete Location</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deleteConfirm?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmDeleteLocation}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
