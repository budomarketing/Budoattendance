import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Loader2, Sparkles, Pencil, RotateCcw, Check, X, History, Info } from "lucide-react";
import { format } from "date-fns";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ActionSuggestion {
  id: string;
  studentId: string;
  studentName: string | null;
  insightId: string;
  insightType: string | null;
  actionType: string;
  messageTone: string | null;
  messageChannel: string | null;
  aiGeneratedMessage: string | null;
  editedMessage: string | null;
  finalMessage: string | null;
  messageStatus: "draft" | "edited" | "approved" | "rejected";
  messageExplanation: string | null;
  messageGenerator: string | null;
  approvalStatus: string;
  createdAt: string;
  updatedAt: string;
}

interface MessageVersion {
  id: string;
  versionNumber: number;
  messageBody: string;
  messageChannel: string | null;
  messageTone: string | null;
  messageExplanation: string | null;
  generatedBy: string;
  generator: string | null;
  createdAt: string;
}

const TONES = [
  { value: "friendly_supportive", label: "Friendly & supportive" },
  { value: "professional_direct", label: "Professional & direct" },
  { value: "motivational", label: "Motivational" },
  { value: "parent_focused", label: "Parent-focused" },
  { value: "student_focused", label: "Student-focused" },
];
const CHANNELS = [
  { value: "sms", label: "SMS" },
  { value: "email", label: "Email" },
  { value: "internal_note", label: "Internal note" },
  { value: "instructor_task", label: "Instructor task" },
];
const STATUSES = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "edited", label: "Edited" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];
const INSIGHT_TYPES = [
  { value: "all", label: "All insights" },
  { value: "missed_class_warning", label: "Missed class" },
  { value: "attendance_risk", label: "Attendance risk" },
  { value: "celebration_moment", label: "Celebration" },
  { value: "grading_ready", label: "Grading ready" },
  { value: "upgrade_opportunity", label: "Upgrade opportunity" },
  { value: "payment_risk", label: "Payment risk" },
  { value: "parent_engagement_needed", label: "Parent engagement" },
];

const STATUS_COLOR: Record<string, string> = {
  draft: "bg-blue-500 text-white",
  edited: "bg-amber-500 text-white",
  approved: "bg-emerald-600 text-white",
  rejected: "bg-gray-500 text-white",
};

export default function StudentPulseAISuggestedMessages() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [filterStatus, setFilterStatus] = useState("draft");
  const [filterChannel, setFilterChannel] = useState("all");
  const [filterTone, setFilterTone] = useState("all");
  const [filterInsight, setFilterInsight] = useState("all");
  const [editing, setEditing] = useState<ActionSuggestion | null>(null);
  const [draftBody, setDraftBody] = useState("");
  const [draftChannel, setDraftChannel] = useState("sms");
  const [draftTone, setDraftTone] = useState("friendly_supportive");
  const [showVersions, setShowVersions] = useState(false);

  const queryParams = new URLSearchParams();
  if (filterStatus !== "all") queryParams.set("messageStatus", filterStatus);
  if (filterChannel !== "all") queryParams.set("messageChannel", filterChannel);
  if (filterTone !== "all") queryParams.set("messageTone", filterTone);
  if (filterInsight !== "all") queryParams.set("insightType", filterInsight);
  const qs = queryParams.toString();

  const { data: suggestions = [], isLoading } = useQuery<ActionSuggestion[]>({
    queryKey: ["/api/ai-pulse/suggestions", qs],
    queryFn: async () => (await apiRequest("GET", `/api/ai-pulse/suggestions${qs ? `?${qs}` : ""}`)).json(),
  });

  const { data: versions = [] } = useQuery<MessageVersion[]>({
    queryKey: ["/api/ai-pulse/suggestions", editing?.id, "message-versions"],
    queryFn: async () =>
      editing
        ? (await apiRequest("GET", `/api/ai-pulse/suggestions/${editing.id}/message-versions`)).json()
        : [],
    enabled: !!editing && showVersions,
  });

  function openEditor(s: ActionSuggestion) {
    setEditing(s);
    setDraftBody(s.finalMessage || s.aiGeneratedMessage || "");
    setDraftChannel(s.messageChannel || "sms");
    setDraftTone(s.messageTone || "friendly_supportive");
    setShowVersions(false);
  }

  function invalidate() {
    qc.invalidateQueries({ queryKey: ["/api/ai-pulse/suggestions"] });
    qc.invalidateQueries({ queryKey: ["/api/ai-pulse/dashboard"] });
  }

  const generateMutation = useMutation({
    mutationFn: async (vars: { id: string; channel: string; tone: string; regenerate: boolean }) =>
      (await apiRequest(
        "POST",
        `/api/ai-pulse/suggestions/${vars.id}/${vars.regenerate ? "regenerate-message" : "generate-message"}`,
        { channel: vars.channel, tone: vars.tone },
      )).json(),
    onSuccess: (updated: ActionSuggestion) => {
      toast({ title: "Message generated", description: "A new draft is ready for review." });
      setEditing(updated);
      setDraftBody(updated.finalMessage || updated.aiGeneratedMessage || "");
      setDraftChannel(updated.messageChannel || "sms");
      setDraftTone(updated.messageTone || "friendly_supportive");
      invalidate();
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/suggestions", updated.id, "message-versions"] });
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const editMutation = useMutation({
    mutationFn: async (vars: { id: string; editedMessage: string }) =>
      (await apiRequest("POST", `/api/ai-pulse/suggestions/${vars.id}/edit-message`, { editedMessage: vars.editedMessage })).json(),
    onSuccess: (u: ActionSuggestion) => {
      toast({ title: "Draft saved" });
      setEditing(u);
      invalidate();
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/suggestions", u.id, "message-versions"] });
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const approveMutation = useMutation({
    mutationFn: async (id: string) => (await apiRequest("POST", `/api/ai-pulse/suggestions/${id}/approve-message`)).json(),
    onSuccess: () => {
      toast({ title: "Message approved", description: "Marked as approved. Send manually via your normal channel." });
      setEditing(null);
      invalidate();
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const rejectMutation = useMutation({
    mutationFn: async (id: string) => (await apiRequest("POST", `/api/ai-pulse/suggestions/${id}/reject-message`)).json(),
    onSuccess: () => {
      toast({ title: "Message rejected" });
      setEditing(null);
      invalidate();
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  return (
    <Layout>
      <div className="space-y-6 max-w-7xl">
        <div className="flex items-center justify-between">
          <div>
            <Link href="/student-pulse-ai">
              <Button variant="ghost" size="sm" className="mb-2" data-testid="link-back">
                <ArrowLeft className="h-4 w-4 mr-1" /> Back to Student Pulse AI
              </Button>
            </Link>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <Sparkles className="h-7 w-7 text-purple-500" />
              Suggested Messages
            </h1>
            <p className="text-muted-foreground mt-1">
              AI-assisted message drafts for your insights. Nothing is ever auto-sent — you generate, edit, and approve every message.
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Filters</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <Label>Status</Label>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger data-testid="filter-status"><SelectValue /></SelectTrigger>
                <SelectContent>{STATUSES.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Channel</Label>
              <Select value={filterChannel} onValueChange={setFilterChannel}>
                <SelectTrigger data-testid="filter-channel"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  {CHANNELS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Tone</Label>
              <Select value={filterTone} onValueChange={setFilterTone}>
                <SelectTrigger data-testid="filter-tone"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  {TONES.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Insight type</Label>
              <Select value={filterInsight} onValueChange={setFilterInsight}>
                <SelectTrigger data-testid="filter-insight"><SelectValue /></SelectTrigger>
                <SelectContent>{INSIGHT_TYPES.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Suggestions ({suggestions.length})</CardTitle>
            <CardDescription>Click any row to generate, edit, or approve a message.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
            ) : suggestions.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-empty">No suggestions match these filters.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Insight</TableHead>
                    <TableHead>Channel</TableHead>
                    <TableHead>Tone</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Updated</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {suggestions.map((s) => (
                    <TableRow key={s.id} data-testid={`row-suggestion-${s.id}`}>
                      <TableCell>{s.studentName || <span className="text-muted-foreground italic">—</span>}</TableCell>
                      <TableCell>{(s.insightType || "").replace(/_/g, " ")}</TableCell>
                      <TableCell>{s.messageChannel ? <Badge variant="secondary">{s.messageChannel}</Badge> : <span className="text-muted-foreground italic text-xs">none</span>}</TableCell>
                      <TableCell>{s.messageTone ? s.messageTone.replace(/_/g, " ") : "—"}</TableCell>
                      <TableCell><Badge className={STATUS_COLOR[s.messageStatus] || ""}>{s.messageStatus}</Badge></TableCell>
                      <TableCell className="text-xs">{s.updatedAt ? format(new Date(s.updatedAt), "PP p") : "—"}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => openEditor(s)} data-testid={`button-open-${s.id}`}>
                          <Pencil className="h-3 w-3 mr-1" /> Open
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Message for {editing?.studentName || "student"}</DialogTitle>
              <DialogDescription>
                Insight: {(editing?.insightType || "").replace(/_/g, " ")} · Status: {editing?.messageStatus}
              </DialogDescription>
            </DialogHeader>

            {editing && (
              <Tabs defaultValue="message">
                <TabsList>
                  <TabsTrigger value="message" data-testid="tab-message">Message</TabsTrigger>
                  <TabsTrigger value="explanation" data-testid="tab-explanation">Why this message</TabsTrigger>
                  <TabsTrigger value="versions" onClick={() => setShowVersions(true)} data-testid="tab-versions">
                    <History className="h-3 w-3 mr-1" /> History
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="message" className="space-y-4 mt-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Channel</Label>
                      <Select value={draftChannel} onValueChange={setDraftChannel}>
                        <SelectTrigger data-testid="select-channel"><SelectValue /></SelectTrigger>
                        <SelectContent>{CHANNELS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Tone</Label>
                      <Select value={draftTone} onValueChange={setDraftTone}>
                        <SelectTrigger data-testid="select-tone"><SelectValue /></SelectTrigger>
                        <SelectContent>{TONES.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <Label>Message body</Label>
                    <Textarea
                      value={draftBody}
                      onChange={(e) => setDraftBody(e.target.value)}
                      rows={10}
                      placeholder="Click 'Generate Message' to create a draft."
                      data-testid="textarea-message"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Generator: {editing.messageGenerator || "—"} · Messages are never auto-sent. After approving, send via your usual channel.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      onClick={() => generateMutation.mutate({ id: editing.id, channel: draftChannel, tone: draftTone, regenerate: !!editing.aiGeneratedMessage })}
                      disabled={generateMutation.isPending}
                      data-testid="button-generate"
                    >
                      {generateMutation.isPending ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Sparkles className="h-3 w-3 mr-1" />}
                      {editing.aiGeneratedMessage ? "Regenerate Message" : "Generate Message"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => editMutation.mutate({ id: editing.id, editedMessage: draftBody })}
                      disabled={editMutation.isPending || !draftBody.trim()}
                      data-testid="button-save-draft"
                    >
                      {editMutation.isPending ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Pencil className="h-3 w-3 mr-1" />}
                      Save Draft
                    </Button>
                    <Button
                      onClick={() => approveMutation.mutate(editing.id)}
                      disabled={approveMutation.isPending || !draftBody.trim()}
                      data-testid="button-approve"
                    >
                      <Check className="h-3 w-3 mr-1" /> Approve Message
                    </Button>
                    <Button
                      variant="ghost"
                      className="text-red-600"
                      onClick={() => rejectMutation.mutate(editing.id)}
                      disabled={rejectMutation.isPending}
                      data-testid="button-reject"
                    >
                      <X className="h-3 w-3 mr-1" /> Reject
                    </Button>
                  </div>
                </TabsContent>

                <TabsContent value="explanation" className="mt-4">
                  <div className="border rounded-lg p-4 bg-muted/30">
                    <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1 mb-2">
                      <Info className="h-3 w-3" /> Owner-only — never sent to parent or student
                    </p>
                    <p className="text-sm whitespace-pre-wrap" data-testid="text-explanation">
                      {editing.messageExplanation || "Generate a message to see why it was suggested."}
                    </p>
                  </div>
                </TabsContent>

                <TabsContent value="versions" className="mt-4">
                  {versions.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No prior versions yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {versions.map((v) => (
                        <div key={v.id} className="border rounded-lg p-3" data-testid={`version-${v.versionNumber}`}>
                          <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline">v{v.versionNumber}</Badge>
                              <span>{v.messageChannel || "—"} · {v.messageTone || "—"}</span>
                              <span>by {v.generatedBy}{v.generator ? ` (${v.generator})` : ""}</span>
                            </div>
                            <span>{v.createdAt ? format(new Date(v.createdAt), "PP p") : ""}</span>
                          </div>
                          <p className="text-sm whitespace-pre-wrap">{v.messageBody}</p>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="mt-2"
                            onClick={() => setDraftBody(v.messageBody)}
                            data-testid={`button-restore-${v.versionNumber}`}
                          >
                            <RotateCcw className="h-3 w-3 mr-1" /> Use this version
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setEditing(null)} data-testid="button-close">Close</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
