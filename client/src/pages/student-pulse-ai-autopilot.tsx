import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, RefreshCw, Pause, Play, ShieldAlert, ShieldCheck, AlertTriangle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type Settings = {
  enabled: boolean;
  mode: "disabled" | "limited";
  minimumConfidence: number;
  allowedEventTypes: string[];
  availableEventTypes: string[];
  permanentlyDisallowedEventTypes: string[];
  requireOutcomeTracking: boolean;
  dailySendLimit: number;
  pauseOnFailures: boolean;
  failureThreshold: number;
  requireManualReviewForHighPriority: boolean;
  paused: boolean;
  pausedReason: string | null;
  pausedAt: string | null;
};

type Queue = {
  enabled: boolean;
  mode: string;
  paused: boolean;
  pausedReason: string | null;
  sentToday: number;
  dailyLimit: number;
  successRate: number;
  failures: number;
  readinessLevel: string;
  eligible: any[];
  blocked: any[];
  manualReview: any[];
  recentSends: any[];
  recommendations: string[];
};

export default function StudentPulseAIAutopilot() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const settingsQ = useQuery<Settings>({ queryKey: ["/api/ai-pulse/autopilot/settings"] });
  const queueQ = useQuery<Queue>({ queryKey: ["/api/ai-pulse/autopilot/queue"] });

  const [draft, setDraft] = useState<Settings | null>(null);
  useEffect(() => { if (settingsQ.data) setDraft(settingsQ.data); }, [settingsQ.data]);

  const saveM = useMutation({
    mutationFn: async (body: Partial<Settings>) => apiRequest("PATCH", "/api/ai-pulse/autopilot/settings", body),
    onSuccess: () => { toast({ title: "Settings saved" }); qc.invalidateQueries({ queryKey: ["/api/ai-pulse/autopilot/settings"] }); qc.invalidateQueries({ queryKey: ["/api/ai-pulse/autopilot/queue"] }); },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });
  const evalM = useMutation({
    mutationFn: async () => apiRequest("POST", "/api/ai-pulse/autopilot/evaluate", {}),
    onSuccess: (r: any) => { toast({ title: `Evaluated`, description: `${r?.approved||0} approved · ${r?.blocked||0} blocked · ${r?.manual_review_required||0} manual` }); qc.invalidateQueries({ queryKey: ["/api/ai-pulse/autopilot/queue"] }); },
  });
  const resumeM = useMutation({
    mutationFn: async () => apiRequest("POST", "/api/ai-pulse/autopilot/resume", {}),
    onSuccess: () => { toast({ title: "Autopilot resumed" }); qc.invalidateQueries({ queryKey: ["/api/ai-pulse/autopilot/queue"] }); qc.invalidateQueries({ queryKey: ["/api/ai-pulse/autopilot/settings"] }); },
  });
  const overrideM = useMutation({
    mutationFn: async (eventId: string) => apiRequest("POST", `/api/ai-pulse/autopilot/manual-override/${eventId}`, { action: "approve" }),
    onSuccess: () => { toast({ title: "Manual override recorded" }); qc.invalidateQueries({ queryKey: ["/api/ai-pulse/autopilot/queue"] }); },
  });

  const s = draft;
  const q = queueQ.data;

  function toggleAllowed(t: string) {
    if (!s) return;
    const next = s.allowedEventTypes.includes(t) ? s.allowedEventTypes.filter((x) => x !== t) : [...s.allowedEventTypes, t];
    setDraft({ ...s, allowedEventTypes: next });
  }

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2"><ShieldCheck className="h-6 w-6 text-blue-600" /> Limited Autopilot</h1>
            <p className="text-sm text-muted-foreground">Controlled automation for low-risk actions only. Payment, dropout, upgrade, and disengagement workflows are never permitted on autopilot.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => evalM.mutate()} disabled={evalM.isPending} data-testid="button-evaluate">
              {evalM.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
              Evaluate Queue
            </Button>
          </div>
        </div>

        {/* Status card */}
        {q && (
          <Card>
            <CardHeader><CardTitle className="text-base">Limited Autopilot Status</CardTitle></CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-5 gap-3">
                <Stat label="Status" value={q.enabled ? (q.paused ? "Paused" : "Active") : "Disabled"} testid="stat-status" />
                <Stat label="Today's sends" value={`${q.sentToday} / ${q.dailyLimit}`} testid="stat-sends-today" />
                <Stat label="Blocked events" value={q.blocked.length} testid="stat-blocked" />
                <Stat label="Manual review" value={q.manualReview.length} testid="stat-manual" />
                <Stat label="Success rate" value={`${q.successRate}%`} testid="stat-success-rate" />
              </div>
              {q.paused && (
                <div className="mt-3 rounded border border-red-200 bg-red-50 p-3 text-sm flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-red-800"><ShieldAlert className="h-4 w-4" /> Autopilot paused for safety reasons. {q.pausedReason}</div>
                  <Button size="sm" onClick={() => resumeM.mutate()} disabled={resumeM.isPending} data-testid="button-resume">
                    <Play className="h-3 w-3 mr-1" /> Resume
                  </Button>
                </div>
              )}
              {q.recommendations.length > 0 && (
                <ul className="mt-3 text-sm space-y-1">
                  {q.recommendations.map((r, i) => <li key={i} className="text-muted-foreground" data-testid={`rec-${i}`}>• {r}</li>)}
                </ul>
              )}
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="settings">
          <TabsList>
            <TabsTrigger value="settings" data-testid="tab-settings">Settings</TabsTrigger>
            <TabsTrigger value="queue" data-testid="tab-queue">Autopilot Queue</TabsTrigger>
            <TabsTrigger value="logs" data-testid="tab-logs">Recent Decisions</TabsTrigger>
          </TabsList>

          <TabsContent value="settings" className="space-y-4 mt-4">
            {!s ? <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin" /></div> : (
              <Card>
                <CardContent className="p-5 space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Enable limited autopilot</Label>
                      <p className="text-xs text-muted-foreground">Only runs when school AI mode is Suggest and readiness is "ready for limited autopilot".</p>
                    </div>
                    <Switch checked={s.enabled} onCheckedChange={(v) => setDraft({ ...s, enabled: v, mode: v ? "limited" : "disabled" })} data-testid="switch-enabled" />
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label>Minimum confidence (%)</Label>
                      <Input type="number" min={50} max={100} value={s.minimumConfidence} onChange={(e) => setDraft({ ...s, minimumConfidence: Number(e.target.value) || 0 })} data-testid="input-min-confidence" />
                    </div>
                    <div>
                      <Label>Daily send limit</Label>
                      <Input type="number" min={1} max={50} value={s.dailySendLimit} onChange={(e) => setDraft({ ...s, dailySendLimit: Number(e.target.value) || 1 })} data-testid="input-daily-limit" />
                    </div>
                    <div>
                      <Label>Failure threshold (24h)</Label>
                      <Input type="number" min={1} max={50} value={s.failureThreshold} onChange={(e) => setDraft({ ...s, failureThreshold: Number(e.target.value) || 1 })} data-testid="input-failure-threshold" />
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <Label>Pause autopilot on repeated webhook failures</Label>
                    <Switch checked={s.pauseOnFailures} onCheckedChange={(v) => setDraft({ ...s, pauseOnFailures: v })} data-testid="switch-pause-on-failures" />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label>Require outcome tracking before auto-send</Label>
                    <Switch checked={s.requireOutcomeTracking} onCheckedChange={(v) => setDraft({ ...s, requireOutcomeTracking: v })} data-testid="switch-outcome-tracking" />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label>Always require manual review for high-priority events</Label>
                    <Switch checked={s.requireManualReviewForHighPriority} onCheckedChange={(v) => setDraft({ ...s, requireManualReviewForHighPriority: v })} data-testid="switch-high-priority-review" />
                  </div>

                  <div>
                    <Label>Allowed event types</Label>
                    <p className="text-xs text-muted-foreground mb-2">Only low-risk types are selectable. Payment, dropout, upgrade and disengagement events can never be enabled here.</p>
                    <div className="flex flex-wrap gap-2">
                      {s.availableEventTypes.map((t) => (
                        <button key={t} type="button" onClick={() => toggleAllowed(t)} className={`px-2 py-1 rounded border text-xs ${s.allowedEventTypes.includes(t) ? "bg-green-50 border-green-300 text-green-800" : "bg-gray-50 border-gray-200 text-gray-600"}`} data-testid={`chip-allow-${t}`}>{t}</button>
                      ))}
                    </div>
                    <div className="mt-3">
                      <div className="text-xs font-semibold text-red-700 mb-1">Permanently disallowed (never on autopilot)</div>
                      <div className="flex flex-wrap gap-2">{s.permanentlyDisallowedEventTypes.map((t) => <Badge key={t} variant="outline" className="border-red-300 bg-red-50 text-red-800">{t}</Badge>)}</div>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button onClick={() => saveM.mutate(s)} disabled={saveM.isPending} data-testid="button-save-settings">
                      {saveM.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      Save Settings
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="queue" className="mt-4 space-y-4">
            {!q ? <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin" /></div> : (
              <>
                <QueueSection title="Eligible for autopilot" items={q.eligible} variant="green" emptyMsg="No eligible events." onOverride={(id) => overrideM.mutate(id)} />
                <QueueSection title="Manual review required" items={q.manualReview} variant="amber" emptyMsg="No manual-review events." onOverride={(id) => overrideM.mutate(id)} />
                <QueueSection title="Blocked" items={q.blocked} variant="red" emptyMsg="No blocked events." onOverride={(id) => overrideM.mutate(id)} />
                <QueueSection title="Recent autopilot sends" items={q.recentSends} variant="blue" emptyMsg="No recent sends." />
              </>
            )}
          </TabsContent>

          <TabsContent value="logs" className="mt-4">
            <Card><CardContent className="p-4"><LogsList /></CardContent></Card>
          </TabsContent>
        </Tabs>

        <p className="text-xs text-muted-foreground">Safety: Autopilot is never enabled automatically. Payment, dropout, upgrade and parent-disengagement events are permanently disallowed in this phase. Every decision is logged, explainable and reversible.</p>
      </div>
    </Layout>
  );
}

function Stat({ label, value, testid }: { label: string; value: any; testid: string }) {
  return <div className="rounded border p-3" data-testid={testid}><div className="text-xs text-muted-foreground">{label}</div><div className="text-lg font-semibold">{value}</div></div>;
}

function QueueSection({ title, items, variant, emptyMsg, onOverride }: { title: string; items: any[]; variant: string; emptyMsg: string; onOverride?: (id: string) => void }) {
  const colors: Record<string, string> = { green: "border-green-200", amber: "border-amber-200", red: "border-red-200", blue: "border-blue-200" };
  return (
    <Card className={colors[variant]}>
      <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2">{variant === "amber" && <AlertTriangle className="h-4 w-4 text-amber-600" />}{title} <Badge variant="secondary">{items.length}</Badge></CardTitle></CardHeader>
      <CardContent>
        {items.length === 0 ? <p className="text-sm text-muted-foreground">{emptyMsg}</p> : (
          <div className="space-y-2">
            {items.slice(0, 20).map((it) => (
              <div key={it.id} className="text-sm border rounded p-2 flex flex-wrap items-center justify-between gap-2" data-testid={`queue-item-${it.id}`}>
                <div>
                  <div className="font-medium">{it.eventType} <span className="text-xs text-muted-foreground">· conf {it.confidenceScore}%</span></div>
                  <div className="text-xs text-muted-foreground">{it.reason}</div>
                </div>
                {onOverride && it.automationEventId && variant !== "blue" && (
                  <Button size="sm" variant="outline" onClick={() => onOverride(it.automationEventId)} data-testid={`button-override-${it.id}`}>Manual override</Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function LogsList() {
  const { data, isLoading } = useQuery<{ logs: any[] }>({ queryKey: ["/api/ai-pulse/autopilot/logs"] });
  if (isLoading) return <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin" /></div>;
  const logs = data?.logs || [];
  if (logs.length === 0) return <p className="text-sm text-muted-foreground">No autopilot decisions yet.</p>;
  return (
    <div className="space-y-1 text-sm">
      {logs.map((l) => (
        <div key={l.id} className="flex items-center justify-between border-b py-1.5" data-testid={`log-${l.id}`}>
          <div>
            <span className="font-mono text-xs mr-2">{new Date(l.createdAt).toLocaleString()}</span>
            <Badge variant="outline" className="mr-2">{l.autopilotDecision}</Badge>
            <span className="font-medium">{l.eventType}</span>
            <span className="text-xs text-muted-foreground ml-2">{l.reason}</span>
          </div>
          <span className="text-xs text-muted-foreground">{l.decidedBy}</span>
        </div>
      ))}
    </div>
  );
}
