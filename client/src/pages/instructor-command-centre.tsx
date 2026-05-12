import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Loader2, CheckCircle2, AlertCircle, Award, Sparkles, Heart, BookOpen, Flag, MessageSquarePlus } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type Card = {
  studentId: string;
  studentName: string;
  ageGroup: string | null;
  beltName: string | null;
  rank: string | null;
  lastAttendance: string | null;
  badge: "Keep Encouraging" | "Needs Check-In" | "Grading Watch" | "Celebrate" | "Recently Returned";
  priority: "low" | "medium" | "high" | "urgent";
  insightId: string | null;
  insightType: string | null;
  recommendedAction: string;
  explanation: string | null;
};

type CommandCentre = {
  mode: "off" | "watch" | "suggest";
  date: string;
  todayClassFocus: {
    attendingToday: Card[];
    attendanceConcerns: Card[];
    needingEncouragement: Card[];
    closeToGrading: Card[];
    celebrationMoments: Card[];
  };
  needingAttention: {
    missedClassWarnings: Card[];
    lowMomentum: Card[];
    recentlyReturned: Card[];
    openTasks: Array<{ id: string; title: string; description: string | null; priority: string; status: string; studentId: string; studentName: string; dueDate: string | null }>;
  };
  gradingWatch: Card[];
  positiveMoments: Card[];
  preClassBriefing: string[];
  classes: Array<{ id: string; name: string; instructor: string; day: string; time: string }>;
};

const BADGE_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  "Needs Check-In": "destructive",
  "Grading Watch": "default",
  "Celebrate": "secondary",
  "Recently Returned": "outline",
  "Keep Encouraging": "outline",
};

function NoteDialog({ studentId, defaultType, label, icon: Icon, onSaved }: { studentId: string; defaultType: string; label: string; icon: any; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [type, setType] = useState(defaultType);
  const { toast } = useToast();

  const create = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/ai-pulse/instructor/notes", { studentId, noteType: type, noteBody: body });
      return await res.json();
    },
    onSuccess: () => {
      toast({ title: "Note saved" });
      setOpen(false);
      setBody("");
      onSaved();
    },
    onError: (e: any) => toast({ title: "Could not save note", description: e?.message, variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" data-testid={`button-${defaultType}-${studentId}`}>
          <Icon className="h-3.5 w-3.5 mr-1" />{label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{label}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Select value={type} onValueChange={setType}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="encouragement">Encouragement</SelectItem>
              <SelectItem value="attendance_follow_up">Attendance follow-up</SelectItem>
              <SelectItem value="skill_review">Skill review</SelectItem>
              <SelectItem value="confidence_progress">Confidence / progress</SelectItem>
              <SelectItem value="behaviour_note">Behaviour note</SelectItem>
              <SelectItem value="check_in">Checked in</SelectItem>
              <SelectItem value="post_class">Post-class follow-up</SelectItem>
              <SelectItem value="owner_review_needed">Owner review needed</SelectItem>
            </SelectContent>
          </Select>
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Optional note body…" data-testid="input-note-body" />
        </div>
        <DialogFooter>
          <Button onClick={() => create.mutate()} disabled={create.isPending} data-testid="button-save-note">
            {create.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StudentCardView({ card, mode, onChange }: { card: Card; mode: string; onChange: () => void }) {
  return (
    <div className="border rounded-lg p-3 space-y-2" data-testid={`card-student-${card.studentId}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold truncate" data-testid={`text-name-${card.studentId}`}>{card.studentName}</p>
          <p className="text-xs text-muted-foreground">
            {[card.ageGroup, card.beltName, card.rank].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Badge variant={BADGE_VARIANTS[card.badge] || "outline"} data-testid={`badge-${card.studentId}`}>{card.badge}</Badge>
      </div>
      <p className="text-sm" data-testid={`text-action-${card.studentId}`}>{card.recommendedAction}</p>
      {card.explanation && <p className="text-xs text-muted-foreground italic">{card.explanation}</p>}
      <p className="text-xs text-muted-foreground">Last attended: {card.lastAttendance || "—"}</p>
      <div className="flex flex-wrap gap-1 pt-1">
        <NoteDialog studentId={card.studentId} defaultType="check_in" label="Check in" icon={CheckCircle2} onSaved={onChange} />
        <NoteDialog studentId={card.studentId} defaultType="encouragement" label="Coaching note" icon={MessageSquarePlus} onSaved={onChange} />
        <NoteDialog studentId={card.studentId} defaultType="skill_review" label="Skill reviewed" icon={BookOpen} onSaved={onChange} />
        <NoteDialog studentId={card.studentId} defaultType="confidence_progress" label="Progress note" icon={Sparkles} onSaved={onChange} />
        <NoteDialog studentId={card.studentId} defaultType="owner_review_needed" label="Flag owner" icon={Flag} onSaved={onChange} />
      </div>
    </div>
  );
}

function Section({ title, icon: Icon, cards, mode, onChange, empty }: { title: string; icon: any; cards: Card[]; mode: string; onChange: () => void; empty: string }) {
  return (
    <Card data-testid={`section-${title.toLowerCase().replace(/[^a-z]/g, "-")}`}>
      <CardHeader className="pb-2"><CardTitle className="text-base flex items-center"><Icon className="h-4 w-4 mr-2" />{title}</CardTitle></CardHeader>
      <CardContent>
        {cards.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {cards.map((c) => <StudentCardView key={`${c.studentId}-${c.insightId || "x"}`} card={c} mode={mode} onChange={onChange} />)}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function InstructorCommandCentre() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [classId, setClassId] = useState<string>("");
  const [badge, setBadge] = useState<string>("");
  const [priority, setPriority] = useState<string>("");

  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (classId) params.set("classId", classId);
  if (badge) params.set("badge", badge);
  if (priority) params.set("priority", priority);

  const queryKey = ["/api/ai-pulse/instructor/command-centre", date, classId, badge, priority];
  const { data, isLoading } = useQuery<CommandCentre>({
    queryKey,
    queryFn: async () => {
      const res = await fetch(`/api/ai-pulse/instructor/command-centre?${params.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load");
      return res.json();
    },
  });

  const completeTask = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/ai-pulse/instructor/tasks/${id}/complete`, {});
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Task completed" });
      qc.invalidateQueries({ queryKey });
    },
    onError: (e: any) => toast({ title: "Could not complete task", description: e?.message, variant: "destructive" }),
  });

  const refresh = () => qc.invalidateQueries({ queryKey });

  if (isLoading || !data) {
    return <Layout><div className="p-6"><Loader2 className="h-6 w-6 animate-spin" /></div></Layout>;
  }

  return (
    <Layout>
      <div className="space-y-6 p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold" data-testid="heading-command-centre">Instructor Command Centre</h1>
            <p className="text-sm text-muted-foreground mt-1">A simple view of who needs attention before, during, and after class.</p>
          </div>
          <div className="flex gap-2 flex-wrap items-end">
            <div>
              <label className="text-xs text-muted-foreground">Date</label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-date" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Class</label>
              <Select value={classId || "all"} onValueChange={(v) => setClassId(v === "all" ? "" : v)}>
                <SelectTrigger className="w-[180px]" data-testid="select-class"><SelectValue placeholder="All classes" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All classes</SelectItem>
                  {data.classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name} — {c.time}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Status</label>
              <Select value={badge || "all"} onValueChange={(v) => setBadge(v === "all" ? "" : v)}>
                <SelectTrigger className="w-[160px]" data-testid="select-badge"><SelectValue placeholder="All statuses" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="Needs Check-In">Needs Check-In</SelectItem>
                  <SelectItem value="Grading Watch">Grading Watch</SelectItem>
                  <SelectItem value="Celebrate">Celebrate</SelectItem>
                  <SelectItem value="Recently Returned">Recently Returned</SelectItem>
                  <SelectItem value="Keep Encouraging">Keep Encouraging</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Priority</label>
              <Select value={priority || "all"} onValueChange={(v) => setPriority(v === "all" ? "" : v)}>
                <SelectTrigger className="w-[140px]" data-testid="select-priority"><SelectValue placeholder="Any" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any priority</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {data.mode === "off" && (
          <Card><CardContent className="py-4 text-sm text-muted-foreground">AI is off — showing your open tasks and notes only.</CardContent></Card>
        )}

        {/* Pre-class briefing */}
        <Card data-testid="section-briefing">
          <CardHeader className="pb-2"><CardTitle className="text-base">Before Class, Watch For…</CardTitle></CardHeader>
          <CardContent>
            {data.preClassBriefing.length === 0 ? (
              <p className="text-sm text-muted-foreground">No specific watch-outs today. Have a great class.</p>
            ) : (
              <ul className="space-y-2 text-sm" data-testid="list-briefing">
                {data.preClassBriefing.map((s, i) => <li key={i} className="border-l-4 border-primary pl-3 py-1">{s}</li>)}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Today's class focus */}
        <h2 className="text-lg font-semibold mt-2">Today's Class Focus</h2>
        <Section title="Attendance Concerns" icon={AlertCircle} cards={data.todayClassFocus.attendanceConcerns} mode={data.mode} onChange={refresh} empty="No concerns flagged today." />
        <Section title="Needing Encouragement" icon={Heart} cards={data.todayClassFocus.needingEncouragement} mode={data.mode} onChange={refresh} empty="No one needs extra encouragement today." />
        <Section title="Close to Grading" icon={Award} cards={data.todayClassFocus.closeToGrading} mode={data.mode} onChange={refresh} empty="No grading-ready students right now." />
        <Section title="Celebration Moments" icon={Sparkles} cards={data.todayClassFocus.celebrationMoments} mode={data.mode} onChange={refresh} empty="No celebration moments queued." />

        {/* Needing attention */}
        <h2 className="text-lg font-semibold mt-2">Students Needing Attention</h2>
        <Section title="Missed Class Warnings" icon={AlertCircle} cards={data.needingAttention.missedClassWarnings} mode={data.mode} onChange={refresh} empty="No active missed-class warnings." />
        <Section title="Low Momentum" icon={AlertCircle} cards={data.needingAttention.lowMomentum} mode={data.mode} onChange={refresh} empty="Momentum is healthy." />
        <Section title="Recently Returned" icon={Heart} cards={data.needingAttention.recentlyReturned} mode={data.mode} onChange={refresh} empty="No one has recently returned after a gap." />

        {/* Open tasks */}
        <Card data-testid="section-tasks">
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center"><CheckCircle2 className="h-4 w-4 mr-2" />Open Instructor Tasks</CardTitle></CardHeader>
          <CardContent>
            {data.needingAttention.openTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">No open tasks. Nice work.</p>
            ) : (
              <div className="space-y-2">
                {data.needingAttention.openTasks.map((t) => (
                  <div key={t.id} className="border rounded p-3 flex items-start justify-between gap-3" data-testid={`task-${t.id}`}>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{t.title}</p>
                      <p className="text-xs text-muted-foreground">For {t.studentName}{t.dueDate ? ` · due ${t.dueDate}` : ""}</p>
                      {t.description && <p className="text-sm mt-1">{t.description}</p>}
                    </div>
                    <Button size="sm" variant="outline" onClick={() => completeTask.mutate(t.id)} disabled={completeTask.isPending} data-testid={`button-complete-${t.id}`}>
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" />Mark complete
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Grading watch */}
        <h2 className="text-lg font-semibold mt-2">Grading Watch</h2>
        <Section title="Close to Grading" icon={Award} cards={data.gradingWatch} mode={data.mode} onChange={refresh} empty="No one ready for grading review." />

        {/* Positive moments */}
        <h2 className="text-lg font-semibold mt-2">Positive Moments</h2>
        <Section title="Worth Praising in Class" icon={Sparkles} cards={data.positiveMoments} mode={data.mode} onChange={refresh} empty="No celebration moments today." />
      </div>
    </Layout>
  );
}
