import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ArrowLeft, Loader2, Eye, Ban, ListChecks } from "lucide-react";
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
  status: "draft" | "queued" | "test_sent" | "failed" | "cancelled";
  errorMessage: string | null;
  confidenceScore: number | null;
  createdAt: string;
  updatedAt: string;
  payloadJson: string;
}

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-blue-500 text-white",
  queued: "bg-purple-500 text-white",
  test_sent: "bg-emerald-500 text-white",
  failed: "bg-red-600 text-white",
  cancelled: "bg-gray-500 text-white",
};

export default function StudentPulseAIAutomationQueue() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const queryParams = statusFilter !== "all" ? `?status=${statusFilter}` : "";
  const { data: events = [], isLoading } = useQuery<AutomationEvent[]>({
    queryKey: ["/api/ai-pulse/automation-events", queryParams],
    queryFn: async () => (await apiRequest("GET", `/api/ai-pulse/automation-events${queryParams}`)).json(),
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => (await apiRequest("POST", `/api/ai-pulse/automation-events/${id}/cancel`)).json(),
    onSuccess: () => {
      toast({ title: "Cancelled", description: "Automation event cancelled." });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/automation-events"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-pulse/activity-log"] });
    },
    onError: (e: any) => toast({ title: "Cancel failed", description: e?.message, variant: "destructive" }),
  });

  return (
    <Layout>
      <div className="space-y-6 max-w-6xl">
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
            Draft and test automation events. Nothing is sent to external systems in this phase — these are saved previews ready for a future "Send Live" step.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Events</CardTitle>
            <CardDescription>Filter by status. Click a row to view its full payload.</CardDescription>
            <div className="flex gap-2 mt-2">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-48" data-testid="filter-status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="queued">Queued</SelectItem>
                  <SelectItem value="test_sent">Test sent</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
            ) : events.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-no-events">
                No automation events yet. Approve an insight in Suggest mode or send a test event from Settings.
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
                  {events.map((e) => (
                    <TableRow key={e.id} data-testid={`row-event-${e.id}`}>
                      <TableCell>{e.studentName || <span className="text-muted-foreground italic">—</span>}</TableCell>
                      <TableCell>{e.eventType.replace(/_/g, " ")}</TableCell>
                      <TableCell>
                        <Badge variant={e.providerName === "not_configured" ? "outline" : "secondary"}>
                          {e.providerName}
                        </Badge>
                      </TableCell>
                      <TableCell><Badge className={STATUS_BADGE[e.status]} data-testid={`status-${e.id}`}>{e.status}</Badge></TableCell>
                      <TableCell>{e.confidenceScore ?? "—"}</TableCell>
                      <TableCell className="text-xs">{e.createdAt ? format(new Date(e.createdAt), "PP p") : "—"}</TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button size="sm" variant="outline" onClick={() => setSelectedId(e.id)} data-testid={`button-view-${e.id}`}>
                          <Eye className="h-3 w-3 mr-1" /> View payload
                        </Button>
                        {e.status !== "cancelled" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => cancelMutation.mutate(e.id)}
                            disabled={cancelMutation.isPending}
                            data-testid={`button-cancel-${e.id}`}
                          >
                            <Ban className="h-3 w-3 mr-1" /> Cancel
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {selectedId && <PayloadDialog id={selectedId} onClose={() => setSelectedId(null)} />}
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
