import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sparkles, Plus, Eye, Loader2, Filter } from "lucide-react";
import { format } from "date-fns";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface TimelineItem {
  id: string;
  source: "activity_log" | "manual" | "auto_event";
  eventType: string;
  eventTitle: string;
  eventDescription: string | null;
  priority: "low" | "medium" | "high" | "urgent";
  visibility: "owner" | "instructor" | "admin";
  relatedInsightId: string | null;
  relatedActionSuggestionId: string | null;
  relatedAutomationEventId: string | null;
  relatedTaskId: string | null;
  createdBy: string | null;
  eventDate: string;
}

const PRIORITY_BADGE: Record<string, string> = {
  urgent: "bg-red-600 text-white",
  high: "bg-red-500 text-white",
  medium: "bg-amber-500 text-white",
  low: "bg-blue-500 text-white",
};

const VIS_BADGE: Record<string, string> = {
  owner: "bg-purple-100 text-purple-700 border-purple-200",
  admin: "bg-blue-100 text-blue-700 border-blue-200",
  instructor: "bg-emerald-100 text-emerald-700 border-emerald-200",
};

export function StudentPulseTimeline({ studentId, viewerRole }: { studentId: string; viewerRole?: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, setLocation] = useLocation();

  const [eventTypeFilter, setEventTypeFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [visibilityFilter, setVisibilityFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [noteOpen, setNoteOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [noteVisibility, setNoteVisibility] = useState<"admin" | "instructor" | "owner">("admin");
  const [notePriority, setNotePriority] = useState<"low" | "medium" | "high" | "urgent">("medium");

  const role = String(viewerRole || "").toLowerCase();
  const isOwnerLike = role === "owner" || role === "superadmin" || role === "admin" || role === "manager";

  const queryParams = new URLSearchParams();
  if (eventTypeFilter !== "all") queryParams.set("eventType", eventTypeFilter);
  if (priorityFilter !== "all") queryParams.set("priority", priorityFilter);
  if (visibilityFilter !== "all") queryParams.set("visibility", visibilityFilter);
  if (fromDate) queryParams.set("fromDate", fromDate);
  if (toDate) queryParams.set("toDate", toDate);
  const qs = queryParams.toString();

  const { data, isLoading } = useQuery<{ items: TimelineItem[]; mode: string; role: string }>({
    queryKey: ["/api/ai-pulse/students", studentId, "timeline", qs],
    queryFn: async () => (await apiRequest("GET", `/api/ai-pulse/students/${studentId}/timeline${qs ? `?${qs}` : ""}`)).json(),
  });

  const items = data?.items || [];
  const mode = data?.mode || "off";

  const eventTypeOptions = useMemo(() => {
    const set = new Set(items.map((i) => i.eventType));
    return Array.from(set).sort();
  }, [items]);

  const addNoteMutation = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/ai-pulse/students/${studentId}/timeline/notes`, {
      title: noteTitle, body: noteBody, visibility: noteVisibility, priority: notePriority,
    })).json(),
    onSuccess: () => {
      toast({ title: "Note added", description: "Timeline note saved." });
      setNoteOpen(false);
      setNoteTitle(""); setNoteBody(""); setNoteVisibility("admin"); setNotePriority("medium");
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/students", studentId, "timeline"] });
    },
    onError: (e: any) => toast({ title: "Could not save note", description: e?.message, variant: "destructive" }),
  });

  return (
    <Card data-testid="card-pulse-timeline">
      <CardHeader>
        <div className="flex items-start justify-between flex-wrap gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-500" />
              Student Pulse Timeline
            </CardTitle>
            <CardDescription className="text-xs">
              Mode: <Badge variant="secondary" className="ml-1">{mode}</Badge>
              <span className="ml-2 text-muted-foreground">{items.length} item{items.length === 1 ? "" : "s"}</span>
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => setNoteOpen(true)} data-testid="button-add-note">
            <Plus className="w-3 h-3 mr-1" /> Add note
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2 mb-4 items-end">
          <div className="min-w-[140px]">
            <Label className="text-[10px] text-muted-foreground">Event type</Label>
            <Select value={eventTypeFilter} onValueChange={setEventTypeFilter}>
              <SelectTrigger className="h-8 text-xs" data-testid="filter-event-type"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                {eventTypeOptions.map((t) => <SelectItem key={t} value={t}>{t.replace(/_/g, " ")}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-[120px]">
            <Label className="text-[10px] text-muted-foreground">Priority</Label>
            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="h-8 text-xs" data-testid="filter-priority"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {isOwnerLike && (
            <div className="min-w-[120px]">
              <Label className="text-[10px] text-muted-foreground">Visibility</Label>
              <Select value={visibilityFilter} onValueChange={setVisibilityFilter}>
                <SelectTrigger className="h-8 text-xs" data-testid="filter-visibility"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="owner">Owner only</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="instructor">Instructor</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <Label className="text-[10px] text-muted-foreground">From</Label>
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-8 text-xs w-36" data-testid="filter-from-date" />
          </div>
          <div>
            <Label className="text-[10px] text-muted-foreground">To</Label>
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-8 text-xs w-36" data-testid="filter-to-date" />
          </div>
          {(eventTypeFilter !== "all" || priorityFilter !== "all" || visibilityFilter !== "all" || fromDate || toDate) && (
            <Button size="sm" variant="ghost" className="h-8" onClick={() => {
              setEventTypeFilter("all"); setPriorityFilter("all"); setVisibilityFilter("all"); setFromDate(""); setToDate("");
            }} data-testid="button-clear-filters">
              <Filter className="w-3 h-3 mr-1" /> Clear
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6" data-testid="text-no-events">
            No timeline events yet.
          </p>
        ) : (
          <div className="relative pl-5 space-y-3 border-l-2 border-muted">
            {items.map((item, idx) => (
              <div key={item.id} className="relative" data-testid={`timeline-item-${idx}`}>
                <span className="absolute -left-[26px] top-1.5 w-3 h-3 rounded-full bg-purple-500 border-2 border-background" />
                <div className="border rounded-lg p-3">
                  <div className="flex items-start justify-between flex-wrap gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-semibold text-sm" data-testid={`timeline-title-${idx}`}>{item.eventTitle}</h4>
                        <Badge className={`text-[10px] ${PRIORITY_BADGE[item.priority] || ""}`}>{item.priority}</Badge>
                        {isOwnerLike && (
                          <Badge variant="outline" className={`text-[10px] ${VIS_BADGE[item.visibility] || ""}`}>{item.visibility}</Badge>
                        )}
                        {item.source === "manual" && <Badge variant="outline" className="text-[10px]">manual note</Badge>}
                      </div>
                      {item.eventDescription && (
                        <p className="text-xs text-muted-foreground mt-1" data-testid={`timeline-desc-${idx}`}>{item.eventDescription}</p>
                      )}
                      <p className="text-[10px] text-muted-foreground mt-1">{format(new Date(item.eventDate), "PPp")}</p>
                    </div>
                    {item.relatedInsightId && (
                      <Button size="sm" variant="outline" onClick={() => setLocation(`/student-pulse-ai`)} data-testid={`button-view-insight-${idx}`}>
                        <Eye className="w-3 h-3 mr-1" /> View Insight
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={noteOpen} onOpenChange={setNoteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add timeline note</DialogTitle>
            <DialogDescription>Internal note attached to this student's pulse timeline.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Title</Label>
              <Input value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="Short title" data-testid="input-note-title" />
            </div>
            <div>
              <Label>Body (optional)</Label>
              <Textarea rows={3} value={noteBody} onChange={(e) => setNoteBody(e.target.value)} placeholder="Add detail…" data-testid="input-note-body" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Visibility</Label>
                <Select value={noteVisibility} onValueChange={(v) => setNoteVisibility(v as any)}>
                  <SelectTrigger data-testid="input-note-visibility"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="instructor">Instructor + admin + owner</SelectItem>
                    <SelectItem value="admin">Admin + owner</SelectItem>
                    {isOwnerLike && <SelectItem value="owner">Owner only</SelectItem>}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Priority</Label>
                <Select value={notePriority} onValueChange={(v) => setNotePriority(v as any)}>
                  <SelectTrigger data-testid="input-note-priority"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="urgent">Urgent</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNoteOpen(false)}>Cancel</Button>
            <Button onClick={() => addNoteMutation.mutate()} disabled={!noteTitle.trim() || addNoteMutation.isPending} data-testid="button-save-note">
              {addNoteMutation.isPending ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : null}
              Save note
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
