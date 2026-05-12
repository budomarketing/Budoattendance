import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowLeft, Loader2, Plus, Pencil, Trash2, Workflow, FlaskConical } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface WorkflowMapping {
  id: string;
  schoolId: string;
  providerName: string;
  eventType: string;
  workflowName: string;
  workflowKey: string | null;
  webhookUrlOverride: string | null;
  webhookUrlOverrideMasked?: string | null;
  hasWebhookUrlOverride?: boolean;
  isEnabled: number;
  requiresManualApproval: number;
  minimumConfidenceScore: number;
  createdAt: string;
}

const PROVIDERS = [
  { value: "budo_pulse", label: "Budo Pulse" },
  { value: "ghl", label: "GoHighLevel" },
  { value: "make", label: "Make" },
  { value: "zapier", label: "Zapier" },
  { value: "webhook", label: "Generic Webhook" },
];

const EVENT_TYPES = [
  { value: "missed_class_warning", label: "Missed class warning" },
  { value: "attendance_risk", label: "Attendance risk" },
  { value: "grading_ready", label: "Grading ready" },
  { value: "upgrade_opportunity", label: "Upgrade opportunity" },
  { value: "celebration_moment", label: "Celebration moment" },
  { value: "payment_risk", label: "Payment risk" },
  { value: "parent_engagement_needed", label: "Parent engagement needed" },
];

const emptyDraft: Partial<WorkflowMapping> = {
  providerName: "ghl",
  eventType: "missed_class_warning",
  workflowName: "",
  workflowKey: "",
  webhookUrlOverride: "",
  isEnabled: 1,
  requiresManualApproval: 1,
  minimumConfidenceScore: 70,
};

export default function StudentPulseAIWorkflowMappings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Partial<WorkflowMapping> | null>(null);

  const { data: mappings = [], isLoading } = useQuery<WorkflowMapping[]>({
    queryKey: ["/api/ai-pulse/workflow-mappings"],
    queryFn: async () => (await apiRequest("GET", "/api/ai-pulse/workflow-mappings")).json(),
  });

  const saveMutation = useMutation({
    mutationFn: async (m: Partial<WorkflowMapping>) => {
      const url = m.id ? `/api/ai-pulse/workflow-mappings/${m.id}` : "/api/ai-pulse/workflow-mappings";
      const method = m.id ? "PATCH" : "POST";
      return (await apiRequest(method, url, m)).json();
    },
    onSuccess: () => {
      toast({ title: "Mapping saved" });
      setEditing(null);
      invalidate();
    },
    onError: (e: any) => toast({ title: "Save failed", description: e?.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => (await apiRequest("DELETE", `/api/ai-pulse/workflow-mappings/${id}`)).json(),
    onSuccess: () => {
      toast({ title: "Mapping deleted" });
      invalidate();
    },
    onError: (e: any) => toast({ title: "Delete failed", description: e?.message, variant: "destructive" }),
  });

  const testMutation = useMutation({
    mutationFn: async (id: string) => (await apiRequest("POST", `/api/ai-pulse/workflow-mappings/${id}/test`)).json(),
    onSuccess: () => {
      toast({ title: "Test event created", description: "A sample event was added to the automation queue (test_sent)." });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/automation-events"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/dashboard"] });
    },
    onError: (e: any) => toast({ title: "Test failed", description: e?.message, variant: "destructive" }),
  });

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/workflow-mappings"] });
    queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/dashboard"] });
  }

  function setField<K extends keyof WorkflowMapping>(k: K, v: any) {
    if (!editing) return;
    setEditing({ ...editing, [k]: v });
  }

  return (
    <Layout>
      <div className="space-y-6 max-w-7xl">
        <div className="flex items-center justify-between">
          <div>
            <Link href="/student-pulse-ai">
              <Button variant="ghost" size="sm" className="mb-2" data-testid="link-back-to-dashboard">
                <ArrowLeft className="h-4 w-4 mr-1" /> Back to Student Pulse AI
              </Button>
            </Link>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <Workflow className="h-7 w-7 text-purple-500" />
              Workflow Mappings
            </h1>
            <p className="text-muted-foreground mt-1">
              Map each Student Pulse AI event type to a specific external workflow inside Budo Pulse, GoHighLevel, Make, Zapier, or your own webhook system.
            </p>
          </div>
          <Button onClick={() => setEditing({ ...emptyDraft })} data-testid="button-new-mapping">
            <Plus className="h-4 w-4 mr-2" /> New Mapping
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Mappings ({mappings.length})</CardTitle>
            <CardDescription>Each mapping connects an AI event type to a named external workflow. Disabled mappings are ignored.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
            ) : mappings.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-no-mappings">
                No mappings yet. Click "New Mapping" to connect an event type to a workflow.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Event type</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead>Workflow name</TableHead>
                    <TableHead>Min. confidence</TableHead>
                    <TableHead>Manual approval</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mappings.map((m) => (
                    <TableRow key={m.id} data-testid={`row-mapping-${m.id}`}>
                      <TableCell>{m.eventType.replace(/_/g, " ")}</TableCell>
                      <TableCell><Badge variant="secondary">{m.providerName}</Badge></TableCell>
                      <TableCell className="font-medium">{m.workflowName}</TableCell>
                      <TableCell>{m.minimumConfidenceScore}</TableCell>
                      <TableCell>{m.requiresManualApproval === 1 ? "Required" : "Auto-ready"}</TableCell>
                      <TableCell>
                        <Badge className={m.isEnabled === 1 ? "bg-emerald-600 text-white" : "bg-gray-500 text-white"} data-testid={`badge-enabled-${m.id}`}>
                          {m.isEnabled === 1 ? "Enabled" : "Disabled"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="outline" onClick={async () => {
                            // Fetch full mapping (including unmasked webhook URL) for editing
                            try {
                              const full = await (await apiRequest("GET", `/api/ai-pulse/workflow-mappings/${m.id}`)).json();
                              setEditing(full);
                            } catch {
                              setEditing({ ...m });
                            }
                          }} data-testid={`button-edit-${m.id}`}>
                            <Pencil className="h-3 w-3 mr-1" /> Edit
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => testMutation.mutate(m.id)} disabled={testMutation.isPending} data-testid={`button-test-${m.id}`}>
                            <FlaskConical className="h-3 w-3 mr-1" /> Test
                          </Button>
                          <Button size="sm" variant="ghost" className="text-red-600" onClick={() => { if (confirm(`Delete mapping for ${m.eventType}?`)) deleteMutation.mutate(m.id); }} data-testid={`button-delete-${m.id}`}>
                            <Trash2 className="h-3 w-3" />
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

        <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="dialog-edit-mapping">
            <DialogHeader>
              <DialogTitle>{editing?.id ? "Edit Mapping" : "New Workflow Mapping"}</DialogTitle>
              <DialogDescription>Connect an AI event type to one of your external workflows.</DialogDescription>
            </DialogHeader>
            {editing && (
              <div className="space-y-4 py-2">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Event type</Label>
                    <Select value={editing.eventType} onValueChange={(v) => setField("eventType", v)}>
                      <SelectTrigger data-testid="select-event-type"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {EVENT_TYPES.map((e) => <SelectItem key={e.value} value={e.value}>{e.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Provider</Label>
                    <Select value={editing.providerName} onValueChange={(v) => setField("providerName", v)}>
                      <SelectTrigger data-testid="select-provider"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {PROVIDERS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label>Workflow name</Label>
                  <Input value={editing.workflowName || ""} onChange={(e) => setField("workflowName", e.target.value)} placeholder="e.g. Send Re-Engagement SMS" data-testid="input-workflow-name" />
                </div>
                <div>
                  <Label>Workflow key</Label>
                  <Input value={editing.workflowKey || ""} onChange={(e) => setField("workflowKey", e.target.value)} placeholder="e.g. ghl_workflow_abc123" data-testid="input-workflow-key" />
                  <p className="text-xs text-muted-foreground mt-1">Use this to identify the external workflow inside Budo Pulse, GHL, Make, Zapier, or your webhook system.</p>
                </div>
                <div>
                  <Label>Webhook URL Override</Label>
                  <Input value={editing.webhookUrlOverride || ""} onChange={(e) => setField("webhookUrlOverride", e.target.value)} placeholder="https://..." data-testid="input-webhook-override" />
                  <p className="text-xs text-muted-foreground mt-1">Optional. Use this only if this event type should go to a different webhook from your main connection.</p>
                </div>
                <div>
                  <Label>Minimum confidence score (0-100)</Label>
                  <Input type="number" min={0} max={100} value={editing.minimumConfidenceScore ?? 70} onChange={(e) => setField("minimumConfidenceScore", parseInt(e.target.value || "0", 10))} data-testid="input-min-confidence" />
                  <p className="text-xs text-muted-foreground mt-1">Events below this confidence cannot be sent live for this workflow.</p>
                </div>
                <div className="flex items-start justify-between gap-4 border rounded-lg p-3">
                  <div>
                    <Label>Requires manual approval</Label>
                    <p className="text-xs text-muted-foreground">When ON, the owner must mark each event ready before sending. When OFF, events are auto-queued (still require global safety + Send Live).</p>
                  </div>
                  <Switch checked={editing.requiresManualApproval === 1} onCheckedChange={(v) => setField("requiresManualApproval", v ? 1 : 0)} data-testid="switch-manual-approval" />
                </div>
                <div className="flex items-start justify-between gap-4 border rounded-lg p-3">
                  <div>
                    <Label>Enabled</Label>
                    <p className="text-xs text-muted-foreground">Disabled mappings will not be applied to new events.</p>
                  </div>
                  <Switch checked={editing.isEnabled === 1} onCheckedChange={(v) => setField("isEnabled", v ? 1 : 0)} data-testid="switch-enabled" />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditing(null)} data-testid="button-cancel">Cancel</Button>
              <Button onClick={() => editing && saveMutation.mutate(editing)} disabled={saveMutation.isPending || !editing?.workflowName} data-testid="button-save-mapping">
                {saveMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                Save Mapping
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
