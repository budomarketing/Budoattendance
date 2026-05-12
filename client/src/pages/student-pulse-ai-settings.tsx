import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sparkles, Eye, Power, Loader2, Save, ArrowLeft, ScanLine, Shield, Plug, Plus, Send, Trash2, Copy, ListChecks } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface AiSettings {
  id: string;
  userId: string;
  mode: "off" | "watch" | "suggest";
  safetyLevel: "conservative" | "balanced" | "proactive";
  dryRunEnabled: number;
  allowInternalTaskSuggestions: number;
  allowInstructorNotificationSuggestions: number;
  allowSmsSuggestions: number;
  allowEmailSuggestions: number;
  allowPipelineTagSuggestions: number;
  allowUpgradeSuggestions: number;
  allowPaymentRiskSuggestions: number;
  allowGradingReadinessSuggestions: number;
  allowCelebrationSuggestions: number;
  attendanceRiskThreshold: number;
  missedClassThreshold: number;
  gradingReadinessThreshold: number;
  upgradeOpportunityThreshold: number;
  paymentRiskThreshold: number;
  celebrationThreshold: number;
  parentEngagementThreshold: number;
  allowLiveWebhookSending: number;
  messageTone: string;
}

const MESSAGE_TONES = [
  { value: "friendly_supportive", label: "Friendly & supportive" },
  { value: "professional_direct", label: "Professional & direct" },
  { value: "motivational", label: "Motivational" },
  { value: "parent_focused", label: "Parent-focused" },
  { value: "student_focused", label: "Student-focused" },
];

interface DryRunResult {
  scanned: number;
  hits: number;
  suppressed: { belowThreshold: number; insightTypeDisabled: number };
  byType: Record<string, number>;
  byActionType: Record<string, number>;
  dryRun: boolean;
}

const PERMISSION_TOGGLES: { key: keyof AiSettings; label: string; help: string }[] = [
  { key: "allowInternalTaskSuggestions", label: "Allow internal task suggestions", help: "AI can suggest internal follow-up tasks for your team. Tasks only appear in your dashboard — nothing is sent outside." },
  { key: "allowInstructorNotificationSuggestions", label: "Allow instructor notification suggestions", help: "AI can recommend notifying an instructor about a student. Internal only." },
  { key: "allowSmsSuggestions", label: "Allow SMS suggestions", help: "AI can recommend SMS messages, but nothing will be sent unless you approve it in a future automation phase." },
  { key: "allowEmailSuggestions", label: "Allow email suggestions", help: "AI can recommend email messages, but nothing will be sent unless you approve it in a future automation phase." },
  { key: "allowPipelineTagSuggestions", label: "Allow pipeline / tag suggestions", help: "AI can recommend moving a student in your CRM pipeline or applying a tag. No external system is updated yet." },
  { key: "allowUpgradeSuggestions", label: "Allow upgrade opportunity suggestions", help: "Show insights when a student is a strong candidate to upgrade their programme." },
  { key: "allowPaymentRiskSuggestions", label: "Allow payment risk suggestions", help: "Show insights when a student may have a payment problem. (Payment data integration coming soon.)" },
  { key: "allowGradingReadinessSuggestions", label: "Allow grading readiness suggestions", help: "Show insights when a student has met the requirements for their next belt." },
  { key: "allowCelebrationSuggestions", label: "Allow celebration message suggestions", help: "Show celebration moments when a student hits a positive milestone." },
];

const THRESHOLDS: { key: keyof AiSettings; label: string }[] = [
  { key: "attendanceRiskThreshold", label: "Attendance risk" },
  { key: "missedClassThreshold", label: "Missed class warning" },
  { key: "gradingReadinessThreshold", label: "Grading readiness" },
  { key: "upgradeOpportunityThreshold", label: "Upgrade opportunity" },
  { key: "paymentRiskThreshold", label: "Payment risk" },
  { key: "celebrationThreshold", label: "Celebration moment" },
  { key: "parentEngagementThreshold", label: "Parent engagement needed" },
];

const SAFETY_DESCRIPTIONS: Record<string, string> = {
  conservative: "Only creates high-confidence insights. Best for schools testing the system.",
  balanced: "Creates normal insight recommendations using your saved thresholds.",
  proactive: "Creates more opportunities and early-warning alerts. Best for schools that want more active coaching prompts.",
};

const MODE_DESCRIPTIONS: Record<string, string> = {
  off: "Student Pulse AI is disabled. No new insights or scores are generated.",
  watch: "Student Pulse AI watches student behaviour and shows insights only. No actions can be approved or triggered.",
  suggest: "Student Pulse AI creates suggested actions. The school owner can approve, edit, ignore, or complete them manually.",
};

export default function StudentPulseAISettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<AiSettings | null>(null);

  const { data: settings, isLoading } = useQuery<AiSettings>({
    queryKey: ["/api/ai-pulse/settings"],
    queryFn: async () => (await apiRequest("GET", "/api/ai-pulse/settings")).json(),
  });

  useEffect(() => {
    if (settings && !draft) setDraft(settings);
  }, [settings, draft]);

  const saveMutation = useMutation({
    mutationFn: async (payload: Partial<AiSettings>) => (await apiRequest("PATCH", "/api/ai-pulse/settings", payload)).json(),
    onSuccess: (data) => {
      toast({ title: "Settings Saved", description: "Your AI preferences have been updated." });
      setDraft(data);
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/activity-log"] });
    },
    onError: (e: any) => toast({ title: "Save failed", description: e?.message, variant: "destructive" }),
  });

  const dryRunMutation = useMutation<DryRunResult>({
    mutationFn: async () => (await apiRequest("POST", "/api/ai-pulse/dry-run")).json(),
    onError: (e: any) => toast({ title: "Dry run failed", description: e?.message, variant: "destructive" }),
  });

  if (isLoading || !draft) {
    return (
      <Layout>
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
      </Layout>
    );
  }

  const setField = <K extends keyof AiSettings>(key: K, value: AiSettings[K]) => {
    setDraft({ ...draft, [key]: value });
  };

  const handleSave = () => {
    if (!draft) return;
    const payload: any = {
      mode: draft.mode,
      safetyLevel: draft.safetyLevel,
      dryRunEnabled: draft.dryRunEnabled,
      allowLiveWebhookSending: draft.allowLiveWebhookSending,
      messageTone: draft.messageTone,
    };
    PERMISSION_TOGGLES.forEach((t) => { payload[t.key] = (draft as any)[t.key]; });
    THRESHOLDS.forEach((t) => { payload[t.key] = (draft as any)[t.key]; });
    saveMutation.mutate(payload);
  };

  const isDirty = settings && JSON.stringify(settings) !== JSON.stringify(draft);

  return (
    <Layout>
      <div className="space-y-6 max-w-5xl">
        <div className="flex items-center justify-between">
          <div>
            <Link href="/student-pulse-ai">
              <Button variant="ghost" size="sm" className="mb-2" data-testid="link-back-to-dashboard">
                <ArrowLeft className="h-4 w-4 mr-1" /> Back to Student Pulse AI
              </Button>
            </Link>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <Sparkles className="h-7 w-7 text-purple-500" />
              Student Pulse AI Settings
            </h1>
            <p className="text-muted-foreground mt-1">
              Decide how much control the AI has before any automation is allowed.
            </p>
          </div>
          <Button onClick={handleSave} disabled={!isDirty || saveMutation.isPending} data-testid="button-save-settings">
            {saveMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Save changes
          </Button>
        </div>

        {/* 1. Operating Mode */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><Power className="h-5 w-5" /> AI Operating Mode</CardTitle>
            <CardDescription>Choose how active Student Pulse AI is for your school.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {(["off", "watch", "suggest"] as const).map((m) => (
              <label
                key={m}
                className={`flex items-start gap-3 border rounded-lg p-3 cursor-pointer ${draft.mode === m ? "border-primary bg-primary/5" : "hover:bg-muted/30"}`}
                data-testid={`mode-option-${m}`}
              >
                <input
                  type="radio"
                  className="mt-1"
                  checked={draft.mode === m}
                  onChange={() => setField("mode", m)}
                  data-testid={`radio-mode-${m}`}
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    {m === "off" && <Power className="h-4 w-4" />}
                    {m === "watch" && <Eye className="h-4 w-4" />}
                    {m === "suggest" && <Sparkles className="h-4 w-4" />}
                    <span className="font-semibold uppercase">{m}</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{MODE_DESCRIPTIONS[m]}</p>
                </div>
              </label>
            ))}
          </CardContent>
        </Card>

        {/* 2. Action Permissions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Action Permissions</CardTitle>
            <CardDescription>
              Choose which kinds of suggestions Student Pulse AI is allowed to prepare. Nothing is sent outside your school yet — these are just preferences for what the AI may recommend.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PERMISSION_TOGGLES.map((t) => (
              <div key={String(t.key)} className="flex items-start gap-3 border rounded-lg p-3" data-testid={`toggle-row-${String(t.key)}`}>
                <Switch
                  checked={(draft as any)[t.key] === 1}
                  onCheckedChange={(v) => setField(t.key, (v ? 1 : 0) as any)}
                  data-testid={`switch-${String(t.key)}`}
                />
                <div className="flex-1 min-w-0">
                  <Label className="font-medium">{t.label}</Label>
                  <p className="text-xs text-muted-foreground mt-1">{t.help}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* 3. Confidence Thresholds */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Confidence Thresholds</CardTitle>
            <CardDescription>
              Higher numbers mean fewer alerts, but they will usually be more reliable. Anything below your threshold won't appear on the dashboard.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {THRESHOLDS.map((t) => (
              <div key={String(t.key)} className="space-y-1">
                <Label>{t.label}</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={(draft as any)[t.key]}
                  onChange={(e) => setField(t.key, Math.max(0, Math.min(100, parseInt(e.target.value || "0", 10))) as any)}
                  data-testid={`input-threshold-${String(t.key)}`}
                />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* 4. Safety Level */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><Shield className="h-5 w-5" /> Automation Safety Level</CardTitle>
            <CardDescription>Quickly tune how cautious or proactive the AI is.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {(["conservative", "balanced", "proactive"] as const).map((s) => (
              <label
                key={s}
                className={`flex items-start gap-3 border rounded-lg p-3 cursor-pointer ${draft.safetyLevel === s ? "border-primary bg-primary/5" : "hover:bg-muted/30"}`}
                data-testid={`safety-option-${s}`}
              >
                <input
                  type="radio"
                  className="mt-1"
                  checked={draft.safetyLevel === s}
                  onChange={() => setField("safetyLevel", s)}
                  data-testid={`radio-safety-${s}`}
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold capitalize">{s}</span>
                    {s === "conservative" && <Badge variant="outline">+10 to thresholds</Badge>}
                    {s === "balanced" && <Badge variant="outline">use saved thresholds</Badge>}
                    {s === "proactive" && <Badge variant="outline">−10 to thresholds (min 50)</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{SAFETY_DESCRIPTIONS[s]}</p>
                </div>
              </label>
            ))}
          </CardContent>
        </Card>

        {/* 5. Dry Run Preview */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><ScanLine className="h-5 w-5" /> What Student Pulse AI Would Have Done This Week</CardTitle>
            <CardDescription>
              Preview what the AI would have recommended without creating real actions. Helpful to build trust in the system before turning on Suggest mode.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Switch
                checked={draft.dryRunEnabled === 1}
                onCheckedChange={(v) => setField("dryRunEnabled", (v ? 1 : 0) as any)}
                data-testid="switch-dry-run"
              />
              <Label>Keep Dry Run mode visible on this page</Label>
            </div>
            <Button
              onClick={() => dryRunMutation.mutate()}
              disabled={dryRunMutation.isPending || draft.mode === "off"}
              variant="outline"
              data-testid="button-run-dry-run"
            >
              {dryRunMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ScanLine className="h-4 w-4 mr-2" />}
              Run Dry-Run Preview Now
            </Button>
            {draft.mode === "off" && (
              <p className="text-xs text-muted-foreground">Switch to Watch or Suggest mode to enable dry-run preview.</p>
            )}

            {dryRunMutation.data && (
              <div className="border rounded-lg p-4 bg-muted/30 space-y-3" data-testid="dry-run-results">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <DryRunStat label="Students scanned" value={dryRunMutation.data.scanned} testid="dry-stat-scanned" />
                  <DryRunStat label="Insights surfaced" value={dryRunMutation.data.hits} testid="dry-stat-hits" />
                  <DryRunStat label="Below threshold" value={dryRunMutation.data.suppressed.belowThreshold} testid="dry-stat-below" />
                  <DryRunStat label="Insight types disabled" value={dryRunMutation.data.suppressed.insightTypeDisabled} testid="dry-stat-disabled" />
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">By insight type</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.keys(dryRunMutation.data.byType).length === 0 ? <span className="text-xs text-muted-foreground">None</span> : (
                      Object.entries(dryRunMutation.data.byType).map(([k, v]) => (
                        <Badge key={k} variant="outline" data-testid={`dry-bytype-${k}`}>{k.replace(/_/g, " ")}: {v}</Badge>
                      ))
                    )}
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Internal tasks / suggestions that would be created</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.keys(dryRunMutation.data.byActionType).length === 0 ? <span className="text-xs text-muted-foreground">None — all action types are disabled or no insights cleared the threshold.</span> : (
                      Object.entries(dryRunMutation.data.byActionType).map(([k, v]) => (
                        <Badge key={k} className="bg-blue-500 text-white" data-testid={`dry-byaction-${k}`}>{k.replace(/_/g, " ")}: {v}</Badge>
                      ))
                    )}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground italic">No data was written. This is a preview only.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Phase 6 — Global live webhook safety switch */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><Shield className="h-5 w-5" /> Live Webhook Safety</CardTitle>
            <CardDescription>Master switch that controls whether approved AI events can ever be sent to your external automation system.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-start justify-between gap-4 border rounded-lg p-4">
              <div className="flex-1">
                <Label className="text-base font-semibold">Allow Live Webhook Sending</Label>
                <p className="text-sm text-muted-foreground mt-1">
                  This allows approved AI events to be sent to your connected automation system. Keep this off until you have tested your workflows.
                </p>
              </div>
              <Switch
                checked={draft.allowLiveWebhookSending === 1}
                onCheckedChange={(v) => setField("allowLiveWebhookSending", (v ? 1 : 0) as any)}
                data-testid="switch-allow-live-webhook"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><Sparkles className="h-5 w-5" /> AI Message Tone</CardTitle>
            <CardDescription>Choose how Student Pulse AI writes suggested messages for your school.</CardDescription>
          </CardHeader>
          <CardContent>
            <div>
              <Label>Default tone for generated messages</Label>
              <Select value={draft.messageTone || "friendly_supportive"} onValueChange={(v) => setField("messageTone", v as any)}>
                <SelectTrigger data-testid="select-message-tone"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MESSAGE_TONES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-2">
                You can override the tone for any individual message when reviewing it.
              </p>
            </div>
          </CardContent>
        </Card>

        <ExternalConnectionsSection />

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={!isDirty || saveMutation.isPending} data-testid="button-save-settings-bottom">
            {saveMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Save changes
          </Button>
        </div>
      </div>
    </Layout>
  );
}

interface Connection {
  id: string;
  providerName: string;
  connectionName: string;
  webhookUrl: string | null;
  apiKeyMasked: string | null;
  hasApiKey: boolean;
  isEnabled: boolean;
  testMode: boolean;
  lastTestedAt: string | null;
  lastTestStatus: string | null;
}

const PROVIDERS = [
  { value: "budo_pulse", label: "Budo Pulse" },
  { value: "ghl", label: "GoHighLevel (GHL)" },
  { value: "webhook", label: "Generic Webhook" },
  { value: "zapier", label: "Zapier" },
  { value: "make", label: "Make (Integromat)" },
];

function ExternalConnectionsSection() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [draft, setDraft] = useState<{ providerName: string; connectionName: string; webhookUrl: string; apiKey: string; testMode: boolean }>({
    providerName: "webhook", connectionName: "", webhookUrl: "", apiKey: "", testMode: true,
  });

  const { data: connections = [], isLoading } = useQuery<Connection[]>({
    queryKey: ["/api/ai-pulse/connections"],
    queryFn: async () => (await apiRequest("GET", "/api/ai-pulse/connections")).json(),
  });

  const createMutation = useMutation({
    mutationFn: async (payload: typeof draft) => (await apiRequest("POST", "/api/ai-pulse/connections", payload)).json(),
    onSuccess: () => {
      toast({ title: "Connection added" });
      setShowAdd(false);
      setDraft({ providerName: "webhook", connectionName: "", webhookUrl: "", apiKey: "", testMode: true });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/connections"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/activity-log"] });
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: any }) => (await apiRequest("PATCH", `/api/ai-pulse/connections/${id}`, payload)).json(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/connections"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/activity-log"] });
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => (await apiRequest("DELETE", `/api/ai-pulse/connections/${id}`)).json(),
    onSuccess: () => {
      toast({ title: "Connection deleted" });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/connections"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/activity-log"] });
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const testMutation = useMutation({
    mutationFn: async (id: string) => (await apiRequest("POST", `/api/ai-pulse/connections/${id}/test`)).json(),
    onSuccess: (data) => {
      toast({
        title: data.status === "test_sent" ? "Test event sent" : "Test failed",
        description: data.status === "test_sent" ? "A test event was created. View it in the Automation Queue." : data.event?.errorMessage || "See activity log.",
        variant: data.status === "failed" ? "destructive" : "default",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/connections"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/automation-events"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/activity-log"] });
    },
    onError: (e: any) => toast({ title: "Test failed", description: e?.message, variant: "destructive" }),
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <CardTitle className="text-lg flex items-center gap-2"><Plug className="h-5 w-5" /> External Automation Connections</CardTitle>
            <CardDescription>
              Connect Budo Pulse, GoHighLevel, or any webhook-based system. In this phase, no live messages are sent — Send Test Event prepares a sample payload only.
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Link href="/student-pulse-ai/automation-queue">
              <Button variant="outline" size="sm" data-testid="link-automation-queue-from-settings">
                <ListChecks className="h-4 w-4 mr-2" /> View Automation Queue
              </Button>
            </Link>
            <Button size="sm" onClick={() => setShowAdd((v) => !v)} data-testid="button-toggle-add-connection">
              <Plus className="h-4 w-4 mr-1" /> {showAdd ? "Cancel" : "Add connection"}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {showAdd && (
          <div className="border rounded-lg p-4 space-y-3 bg-muted/20" data-testid="add-connection-form">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label>Provider</Label>
                <Select value={draft.providerName} onValueChange={(v) => setDraft({ ...draft, providerName: v })}>
                  <SelectTrigger data-testid="select-provider"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PROVIDERS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Connection name</Label>
                <Input value={draft.connectionName} onChange={(e) => setDraft({ ...draft, connectionName: e.target.value })} placeholder="e.g. Main GHL workflow" data-testid="input-connection-name" />
              </div>
              <div className="md:col-span-2">
                <Label>Webhook URL (optional for managed providers)</Label>
                <Input value={draft.webhookUrl} onChange={(e) => setDraft({ ...draft, webhookUrl: e.target.value })} placeholder="https://hook.example.com/..." data-testid="input-webhook-url" />
              </div>
              <div>
                <Label>API key (optional)</Label>
                <Input type="password" value={draft.apiKey} onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })} placeholder="••••••••" data-testid="input-api-key" />
                <p className="text-xs text-muted-foreground mt-1">Encrypted before saving. Only the last 4 characters are shown afterwards.</p>
              </div>
              <div className="flex items-center gap-2 pt-6">
                <Switch checked={draft.testMode} onCheckedChange={(v) => setDraft({ ...draft, testMode: v })} data-testid="switch-test-mode" />
                <Label>Test mode (recommended)</Label>
              </div>
            </div>
            <div className="flex justify-end">
              <Button
                size="sm"
                onClick={() => createMutation.mutate(draft)}
                disabled={!draft.connectionName || createMutation.isPending}
                data-testid="button-create-connection"
              >
                {createMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
                Save connection
              </Button>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : connections.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6" data-testid="text-no-connections">
            No external connections yet. Add one to prepare automation events for review.
          </p>
        ) : (
          connections.map((c) => (
            <div key={c.id} className="border rounded-lg p-4 space-y-3" data-testid={`connection-${c.id}`}>
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold" data-testid={`connection-name-${c.id}`}>{c.connectionName}</span>
                    <Badge variant="secondary">{c.providerName}</Badge>
                    {c.isEnabled ? <Badge className="bg-emerald-600 text-white">Enabled</Badge> : <Badge variant="outline">Disabled</Badge>}
                    {c.testMode && <Badge variant="outline">Test mode</Badge>}
                  </div>
                  {c.webhookUrl && <p className="text-xs text-muted-foreground mt-1 break-all">{c.webhookUrl}</p>}
                  {c.hasApiKey && <p className="text-xs text-muted-foreground">API key: {c.apiKeyMasked}</p>}
                  {c.lastTestedAt && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Last tested: {c.lastTestedAt} · {c.lastTestStatus === "success" || c.lastTestStatus === "test_sent"
                        ? <span className="text-emerald-600">success</span>
                        : <span className="text-red-600">{c.lastTestStatus}</span>}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <div className="flex items-center gap-2 px-2">
                    <Switch
                      checked={c.isEnabled}
                      onCheckedChange={(v) => updateMutation.mutate({ id: c.id, payload: { isEnabled: v } })}
                      data-testid={`switch-enabled-${c.id}`}
                    />
                    <Label className="text-xs">Enabled</Label>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => testMutation.mutate(c.id)} disabled={testMutation.isPending} data-testid={`button-test-${c.id}`}>
                    <Send className="h-3 w-3 mr-1" /> Send Test Event
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { if (confirm(`Delete "${c.connectionName}"?`)) deleteMutation.mutate(c.id); }} data-testid={`button-delete-${c.id}`}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

function DryRunStat({ label, value, testid }: { label: string; value: number; testid: string }) {
  return (
    <div className="bg-background border rounded p-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold" data-testid={testid}>{value}</p>
    </div>
  );
}
