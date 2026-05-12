import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { ArrowLeft, Loader2, Eye, Ban, ListChecks, CheckCircle2, Send, RefreshCw, AlertTriangle, ScrollText } from "lucide-react";
import { format } from "date-fns";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface AutomationEvent {
  id: string;
  schoolId: string;
  studentId: string | null;
  studentName: string | null;
  eventType: string;
  providerName: string;
  status: "draft" | "queued" | "ready_to_send" | "test_sent" | "sent" | "failed" | "live_failed" | "cancelled";
  errorMessage: string | null;
  confidenceScore: number | null;
  createdAt: string;
  updatedAt: string;
  payloadJson: string;
  workflowName?: string | null;
  workflowKey?: string | null;
  webhookUrlOverride?: string | null;
  mappingStatus?: "mapped" | "not_configured" | "disabled" | "below_confidence_threshold" | null;
}

interface AiSettingsLite {
  mode: "off" | "watch" | "suggest";
  allowLiveWebhookSending: number;
}

interface WebhookLog {
  id: string;
  providerName: string;
  webhookUrlMasked: string | null;
  responseStatus: number | null;
  responseBody: string | null;
  success: number;
  errorMessage: string | null;
  sentAt: string;
}

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-blue-500 text-white",
  queued: "bg-purple-500 text-white",
  ready_to_send: "bg-amber-500 text-white",
  test_sent: "bg-emerald-500 text-white",
  sent: "bg-emerald-700 text-white",
  failed: "bg-red-600 text-white",
  live_failed: "bg-red-700 text-white",
  cancelled: "bg-gray-500 text-white",
};

const PROVIDERS = ["budo_pulse", "ghl", "webhook", "zapier", "make", "not_configured"];
const EVENT_TYPES = [
  "missed_class_warning", "attendance_risk", "grading_ready", "upgrade_opportunity",
  "celebration_moment", "payment_risk", "parent_engagement_needed", "test_event",
];

export default function StudentPulseAIAutomationQueue() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [providerFilter, setProviderFilter] = useState<string>("all");
  const [eventTypeFilter, setEventTypeFilter] = useState<string>("all");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmSendId, setConfirmSendId] = useState<string | null>(null);
  const [confirmRetryId, setConfirmRetryId] = useState<string | null>(null);
  const [logsForId, setLogsForId] = useState<string | null>(null);

  const params = new URLSearchParams();
  if (statusFilter !== "all") params.set("status", statusFilter);
  if (providerFilter !== "all") params.set("providerName", providerFilter);
  if (eventTypeFilter !== "all") params.set("eventType", eventTypeFilter);
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  const qs = params.toString() ? `?${params.toString()}` : "";

  const { data: settings } = useQuery<AiSettingsLite>({
    queryKey: ["/api/ai-pulse/settings"],
    queryFn: async () => (await apiRequest("GET", "/api/ai-pulse/settings")).json(),
  });
  const { data: events = [], isLoading } = useQuery<AutomationEvent[]>({
    queryKey: ["/api/ai-pulse/automation-events", qs],
    queryFn: async () => (await apiRequest("GET", `/api/ai-pulse/automation-events${qs}`)).json(),
  });
  const { data: connections = [] } = useQuery<any[]>({
    queryKey: ["/api/ai-pulse/connections"],
    queryFn: async () => (await apiRequest("GET", "/api/ai-pulse/connections")).json(),
  });

  const liveSendingEnabled = settings?.allowLiveWebhookSending === 1 && settings?.mode === "suggest";
  const hasLiveConn = connections.some((c) => c.isEnabled && !c.testMode);

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => (await apiRequest("POST", `/api/ai-pulse/automation-events/${id}/cancel`)).json(),
    onSuccess: () => {
      toast({ title: "Cancelled", description: "Automation event cancelled." });
      invalidateAll();
    },
    onError: (e: any) => toast({ title: "Cancel failed", description: e?.message, variant: "destructive" }),
  });

  const markReadyMutation = useMutation({
    mutationFn: async (id: string) => (await apiRequest("POST", `/api/ai-pulse/automation-events/${id}/mark-ready`)).json(),
    onSuccess: () => {
      toast({ title: "Marked ready to send" });
      invalidateAll();
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const sendLiveMutation = useMutation({
    mutationFn: async (id: string) => (await apiRequest("POST", `/api/ai-pulse/automation-events/${id}/send-live`)).json(),
    onSuccess: (data) => {
      toast({
        title: data.success ? "Webhook sent" : "Webhook failed",
        description: data.success ? "Sent successfully to the connected provider." : (data.errorMessage || "See activity log."),
        variant: data.success ? "default" : "destructive",
      });
      setConfirmSendId(null);
      invalidateAll();
    },
    onError: (e: any) => {
      toast({ title: "Send failed", description: e?.message, variant: "destructive" });
      setConfirmSendId(null);
    },
  });

  const retryMutation = useMutation({
    mutationFn: async (id: string) => (await apiRequest("POST", `/api/ai-pulse/automation-events/${id}/retry`)).json(),
    onSuccess: (data) => {
      toast({
        title: data.success ? "Retry succeeded" : "Retry failed",
        description: data.success ? "Webhook retried successfully." : (data.errorMessage || "Still failing."),
        variant: data.success ? "default" : "destructive",
      });
      setConfirmRetryId(null);
      invalidateAll();
    },
    onError: (e: any) => {
      toast({ title: "Retry failed", description: e?.message, variant: "destructive" });
      setConfirmRetryId(null);
    },
  });

  function invalidateAll() {
    queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/automation-events"] });
    queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/activity-log"] });
    queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/webhook-logs"] });
  }

  const confirmSendEvent = events.find((e) => e.id === confirmSendId);
  const confirmRetryEvent = events.find((e) => e.id === confirmRetryId);

  return (
    <Layout>
      <div className="space-y-6 max-w-7xl">
        <div>
          <Link href="/student-pulse-ai">
            <Button variant="ghost" size="sm" className="mb-2" data-testid="link-back-to-dashboard">
              <ArrowLeft className="h-4 w-4 mr-1" /> Back to Student Pulse AI
            </Button>
          </Link>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ListChecks className="h-7 w-7 text-purple-500" />
            Automation Queue
          </h1>
          <p className="text-muted-foreground mt-1">
            Approve, prepare, and (when enabled) send AI automation events to your external workflow system.
          </p>
          {!liveSendingEnabled && (
            <div className="mt-3 border border-amber-200 bg-amber-50 text-amber-900 rounded-md p-3 text-sm flex items-start gap-2" data-testid="banner-live-disabled">
              <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>Live webhook sending is disabled. Enable it in <Link href="/student-pulse-ai/settings" className="underline">AI Settings</Link> after testing your workflows. Until then, "Send Live" will not appear.</span>
            </div>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Filters</CardTitle>
            <CardDescription>Combine filters to drill into the queue.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div>
                <Label className="text-xs">Status</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger data-testid="filter-status"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="ready_to_send">Ready to Send</SelectItem>
                    <SelectItem value="test_sent">Test sent</SelectItem>
                    <SelectItem value="sent">Sent</SelectItem>
                    <SelectItem value="failed">Failed (test)</SelectItem>
                    <SelectItem value="live_failed">Live failed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Provider</Label>
                <Select value={providerFilter} onValueChange={setProviderFilter}>
                  <SelectTrigger data-testid="filter-provider"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All providers</SelectItem>
                    {PROVIDERS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Event type</Label>
                <Select value={eventTypeFilter} onValueChange={setEventTypeFilter}>
                  <SelectTrigger data-testid="filter-event-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All event types</SelectItem>
                    {EVENT_TYPES.map((t) => <SelectItem key={t} value={t}>{t.replace(/_/g, " ")}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">From</Label>
                <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} data-testid="filter-from-date" />
              </div>
              <div>
                <Label className="text-xs">To</Label>
                <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} data-testid="filter-to-date" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Events ({events.length})</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
            ) : events.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-no-events">
                No events match your filters.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Event type</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Confidence</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.map((e) => {
                    const blockedByMapping = e.mappingStatus === "below_confidence_threshold" || e.mappingStatus === "disabled";
                    const canMarkReady = e.status === "draft" && settings?.mode === "suggest" && hasLiveConn && !blockedByMapping;
                    const canSendLive = (e.status === "ready_to_send" || e.status === "queued") && liveSendingEnabled && hasLiveConn && !blockedByMapping;
                    const canRetry = e.status === "live_failed" && liveSendingEnabled && hasLiveConn && !blockedByMapping;
                    const isSent = e.status === "sent";
                    return (
                      <TableRow key={e.id} data-testid={`row-event-${e.id}`}>
                        <TableCell>{e.studentName || <span className="text-muted-foreground italic">—</span>}</TableCell>
                        <TableCell>
                          <div>{e.eventType.replace(/_/g, " ")}</div>
                          {e.workflowName && (
                            <div className="text-xs text-muted-foreground" data-testid={`text-workflow-${e.id}`}>
                              → {e.workflowName}{e.workflowKey ? ` (${e.workflowKey})` : ""}
                            </div>
                          )}
                          {e.mappingStatus === "below_confidence_threshold" && (
                            <div className="text-xs text-amber-700 mt-0.5">Below confidence threshold</div>
                          )}
                          {e.mappingStatus === "disabled" && (
                            <div className="text-xs text-gray-600 mt-0.5">Mapping disabled</div>
                          )}
                          {e.mappingStatus === "not_configured" && (
                            <div className="text-xs text-orange-700 mt-0.5">No workflow mapping configured</div>
                          )}
                          {e.status === "queued" && e.mappingStatus === "mapped" && (
                            <div className="text-xs text-purple-700 mt-0.5">Auto-ready pending global safety settings</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={e.providerName === "not_configured" ? "outline" : "secondary"}>{e.providerName}</Badge>
                        </TableCell>
                        <TableCell><Badge className={STATUS_BADGE[e.status]} data-testid={`status-${e.id}`}>{e.status.replace(/_/g, " ")}</Badge></TableCell>
                        <TableCell>{e.confidenceScore ?? "—"}</TableCell>
                        <TableCell className="text-xs">{e.createdAt ? format(new Date(e.createdAt), "PP p") : "—"}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex flex-wrap gap-1 justify-end">
                            <Button size="sm" variant="outline" onClick={() => setSelectedId(e.id)} data-testid={`button-view-${e.id}`}>
                              <Eye className="h-3 w-3 mr-1" /> Payload
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setLogsForId(e.id)} data-testid={`button-logs-${e.id}`}>
                              <ScrollText className="h-3 w-3 mr-1" /> Logs
                            </Button>
                            {canMarkReady && (
                              <Button size="sm" variant="outline" onClick={() => markReadyMutation.mutate(e.id)} disabled={markReadyMutation.isPending} data-testid={`button-mark-ready-${e.id}`}>
                                <CheckCircle2 className="h-3 w-3 mr-1" /> Mark Ready to Send
                              </Button>
                            )}
                            {canSendLive && (
                              <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => setConfirmSendId(e.id)} data-testid={`button-send-live-${e.id}`}>
                                <Send className="h-3 w-3 mr-1" /> Send Live Webhook
                              </Button>
                            )}
                            {canRetry && (
                              <Button size="sm" variant="outline" onClick={() => setConfirmRetryId(e.id)} data-testid={`button-retry-${e.id}`}>
                                <RefreshCw className="h-3 w-3 mr-1" /> Retry Webhook
                              </Button>
                            )}
                            {isSent && (
                              <span className="text-xs text-emerald-700 italic px-2 self-center" data-testid={`text-already-sent-${e.id}`}>
                                Already sent
                              </span>
                            )}
                            {e.status !== "cancelled" && e.status !== "sent" && (
                              <Button size="sm" variant="ghost" onClick={() => cancelMutation.mutate(e.id)} disabled={cancelMutation.isPending} data-testid={`button-cancel-${e.id}`}>
                                <Ban className="h-3 w-3 mr-1" /> Cancel
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {selectedId && <PayloadDialog id={selectedId} onClose={() => setSelectedId(null)} />}
        {logsForId && <WebhookLogsDialog eventId={logsForId} onClose={() => setLogsForId(null)} />}

        {/* Confirm Send Live */}
        <Dialog open={!!confirmSendId} onOpenChange={(o) => !o && setConfirmSendId(null)}>
          <DialogContent data-testid="dialog-confirm-send">
            <DialogHeader>
              <DialogTitle>Send Live Automation?</DialogTitle>
              <DialogDescription>
                This will send this approved Student Pulse AI event to your connected automation system. It may trigger messages, tasks, tags, or workflows depending on your external setup.
              </DialogDescription>
            </DialogHeader>
            {confirmSendEvent && (
              <div className="text-sm border rounded p-3 bg-muted/30">
                <div><strong>Student:</strong> {confirmSendEvent.studentName || "—"}</div>
                <div><strong>Event:</strong> {confirmSendEvent.eventType.replace(/_/g, " ")}</div>
                <div><strong>Provider:</strong> {confirmSendEvent.providerName}</div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmSendId(null)} data-testid="button-cancel-send">Cancel</Button>
              <Button
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={() => confirmSendId && sendLiveMutation.mutate(confirmSendId)}
                disabled={sendLiveMutation.isPending}
                data-testid="button-confirm-send"
              >
                {sendLiveMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
                Yes, Send Live Webhook
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Confirm Retry */}
        <Dialog open={!!confirmRetryId} onOpenChange={(o) => !o && setConfirmRetryId(null)}>
          <DialogContent data-testid="dialog-confirm-retry">
            <DialogHeader>
              <DialogTitle>Retry Failed Webhook?</DialogTitle>
              <DialogDescription>
                This will attempt to send the webhook again to your connected automation system.
              </DialogDescription>
            </DialogHeader>
            {confirmRetryEvent && confirmRetryEvent.errorMessage && (
              <p className="text-sm text-red-600 border border-red-200 rounded p-2 bg-red-50">
                Last error: {confirmRetryEvent.errorMessage}
              </p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmRetryId(null)} data-testid="button-cancel-retry">Cancel</Button>
              <Button onClick={() => confirmRetryId && retryMutation.mutate(confirmRetryId)} disabled={retryMutation.isPending} data-testid="button-confirm-retry">
                {retryMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
                Yes, Retry
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}

function PayloadDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/ai-pulse/automation-events", id],
    queryFn: async () => (await apiRequest("GET", `/api/ai-pulse/automation-events/${id}`)).json(),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="dialog-payload">
        {isLoading || !data ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Event Payload</DialogTitle>
              <DialogDescription>
                {data.eventType.replace(/_/g, " ")} → {data.providerName} · status: {data.status}
                {data.errorMessage && <span className="block text-red-600 mt-1">Error: {data.errorMessage}</span>}
              </DialogDescription>
            </DialogHeader>
            <pre className="bg-muted rounded-md p-4 text-xs overflow-x-auto" data-testid="text-payload-json">
              {JSON.stringify(data.payload, null, 2)}
            </pre>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function WebhookLogsDialog({ eventId, onClose }: { eventId: string; onClose: () => void }) {
  const { data: logs = [], isLoading } = useQuery<WebhookLog[]>({
    queryKey: ["/api/ai-pulse/webhook-logs", eventId],
    queryFn: async () => (await apiRequest("GET", `/api/ai-pulse/webhook-logs?eventId=${eventId}`)).json(),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="dialog-webhook-logs">
        <DialogHeader>
          <DialogTitle>Webhook Delivery Logs</DialogTitle>
          <DialogDescription>Each live send attempt is recorded here. URLs are masked.</DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : logs.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6" data-testid="text-no-logs">
            No live webhook attempts for this event yet.
          </p>
        ) : (
          <div className="space-y-3">
            {logs.map((l) => (
              <div key={l.id} className="border rounded-md p-3 space-y-1" data-testid={`webhook-log-${l.id}`}>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge className={l.success ? "bg-emerald-600 text-white" : "bg-red-600 text-white"}>
                    {l.success ? "success" : "failed"}
                  </Badge>
                  {l.responseStatus && <Badge variant="outline">HTTP {l.responseStatus}</Badge>}
                  <Badge variant="secondary">{l.providerName}</Badge>
                  <span className="text-xs text-muted-foreground ml-auto">{l.sentAt ? format(new Date(l.sentAt), "PP p") : ""}</span>
                </div>
                <p className="text-xs text-muted-foreground break-all">URL: {l.webhookUrlMasked || "—"}</p>
                {l.errorMessage && <p className="text-xs text-red-600">Error: {l.errorMessage}</p>}
                {l.responseBody && (
                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted-foreground">Response body</summary>
                    <pre className="bg-muted rounded p-2 mt-1 overflow-x-auto">{l.responseBody}</pre>
                  </details>
                )}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
