import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, ShieldCheck, ShieldAlert, AlertTriangle, ThumbsUp, ThumbsDown, Flag } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type Dashboard = {
  safetyStatus: "healthy" | "needs_review" | "caution" | "paused";
  stats: {
    helpfulPct: number; notHelpfulPct: number; editedBeforeApprovalPct: number; rejectedPct: number;
    falsePositives: number; falseNegatives: number; unsafeFlags: number; mostCommonIssue: string | null;
    alertVolumeLast7: number; alertVolumeTrend: string; ownerTrustTrend: string; webhookFailRate: number;
    autopilotBlocked7d: number; totalReviews: number;
  };
  warnings: { level: string; message: string }[];
  insights: string[];
  recommendedFixes: string[];
  reviewTypes: string[]; ratings: string[]; issueCategories: string[];
};

const STATUS_COLORS: Record<string, string> = {
  healthy: "bg-green-100 text-green-800 border-green-300",
  needs_review: "bg-amber-100 text-amber-800 border-amber-300",
  caution: "bg-orange-100 text-orange-800 border-orange-300",
  paused: "bg-red-100 text-red-800 border-red-300",
};

export default function StudentPulseAIQuality() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const dashQ = useQuery<Dashboard>({ queryKey: ["/api/ai-pulse/quality/dashboard"] });
  const reviewsQ = useQuery<{ reviews: any[] }>({ queryKey: ["/api/ai-pulse/quality/reviews"] });

  const submitReviewM = useMutation({
    mutationFn: async (body: any) => apiRequest("POST", "/api/ai-pulse/quality/reviews", body),
    onSuccess: () => {
      toast({ title: "Quality review submitted" });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/quality/dashboard"] });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/quality/reviews"] });
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const fnM = useMutation({
    mutationFn: async (body: any) => apiRequest("POST", "/api/ai-pulse/quality/false-negative", body),
    onSuccess: () => {
      toast({ title: "False negative reported" });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/quality/dashboard"] });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/quality/reviews"] });
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const d = dashQ.data;

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2"><ShieldCheck className="h-6 w-6 text-blue-600" /> AI Quality Control</h1>
            <p className="text-sm text-muted-foreground">Monitor AI recommendation quality, message safety, false positives and over-automation. Suggestions only — never auto-applied.</p>
          </div>
          <div className="flex gap-2">
            <QuickReviewButton label="Mark Helpful" icon={<ThumbsUp className="h-3 w-3" />} onClick={() => submitReviewM.mutate({ reviewType: "owner_feedback", rating: "good" })} testid="button-quick-helpful" />
            <QuickReviewButton label="Mark Not Helpful" icon={<ThumbsDown className="h-3 w-3" />} onClick={() => submitReviewM.mutate({ reviewType: "owner_feedback", rating: "poor" })} testid="button-quick-nothelpful" />
            <FlagDialog onSubmit={(body) => submitReviewM.mutate(body)} options={d} />
            <FalseNegativeDialog onSubmit={(body) => fnM.mutate(body)} />
          </div>
        </div>

        {/* Safety status */}
        {d && (
          <Card>
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-7 w-7 text-blue-600" />
                <div>
                  <div className="text-xs text-muted-foreground">AI Safety Status</div>
                  <Badge className={`text-base px-3 py-1 ${STATUS_COLORS[d.safetyStatus]}`} data-testid="badge-safety-status">{d.safetyStatus.replace("_", " ")}</Badge>
                </div>
              </div>
              <div className="text-sm text-muted-foreground">Trust trend: <strong className="text-foreground">{d.stats.ownerTrustTrend}</strong> · Alert trend: <strong className="text-foreground">{d.stats.alertVolumeTrend}</strong></div>
            </CardContent>
          </Card>
        )}

        {/* Stats */}
        {d && (
          <div className="grid md:grid-cols-4 gap-3">
            <Stat label="Helpful %" value={`${d.stats.helpfulPct}%`} testid="stat-helpful" />
            <Stat label="Not helpful %" value={`${d.stats.notHelpfulPct}%`} testid="stat-not-helpful" />
            <Stat label="Edited before approval %" value={`${d.stats.editedBeforeApprovalPct}%`} testid="stat-edited" />
            <Stat label="Rejected action rate" value={`${d.stats.rejectedPct}%`} testid="stat-rejected" />
            <Stat label="False positives" value={d.stats.falsePositives} testid="stat-fp" />
            <Stat label="False negatives" value={d.stats.falseNegatives} testid="stat-fn" />
            <Stat label="Unsafe flags" value={d.stats.unsafeFlags} testid="stat-unsafe" />
            <Stat label="Most common issue" value={d.stats.mostCommonIssue || "—"} testid="stat-issue" />
            <Stat label="Alerts (7 days)" value={d.stats.alertVolumeLast7} testid="stat-alerts" />
            <Stat label="Webhook failure rate" value={`${d.stats.webhookFailRate}%`} testid="stat-webhook-fail" />
            <Stat label="Autopilot blocked (7d)" value={d.stats.autopilotBlocked7d} testid="stat-autopilot-blocked" />
            <Stat label="Total reviews (30d)" value={d.stats.totalReviews} testid="stat-total-reviews" />
          </div>
        )}

        {/* Warnings */}
        {d && d.warnings.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-600" /> Safety Warnings</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {d.warnings.map((w, i) => (
                <div key={i} className={`text-sm rounded border p-2 ${w.level === "danger" ? "bg-red-50 border-red-200 text-red-800" : w.level === "caution" ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-blue-50 border-blue-200 text-blue-800"}`} data-testid={`warning-${i}`}>{w.message}</div>
              ))}
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="insights">
          <TabsList>
            <TabsTrigger value="insights" data-testid="tab-insights">Insights</TabsTrigger>
            <TabsTrigger value="fixes" data-testid="tab-fixes">Recommended Fixes</TabsTrigger>
            <TabsTrigger value="reviews" data-testid="tab-reviews">Recent Reviews</TabsTrigger>
            <TabsTrigger value="message-rate" data-testid="tab-message-rate">Rate a Message</TabsTrigger>
          </TabsList>
          <TabsContent value="insights" className="mt-4">
            <Card><CardContent className="p-4 space-y-2">
              {d?.insights.map((s, i) => <div key={i} className="text-sm border rounded p-2 bg-blue-50" data-testid={`insight-${i}`}>{s}</div>)}
            </CardContent></Card>
          </TabsContent>
          <TabsContent value="fixes" className="mt-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Recommended Fixes (suggestions only — not applied automatically)</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {d?.recommendedFixes.map((f, i) => <div key={i} className="text-sm border rounded p-2" data-testid={`fix-${i}`}>• {f}</div>)}
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="reviews" className="mt-4">
            <Card><CardContent className="p-4">
              {(reviewsQ.data?.reviews || []).length === 0 ? <p className="text-sm text-muted-foreground">No reviews yet. Use the buttons above to record feedback.</p> : (
                <div className="space-y-1 text-sm">
                  {(reviewsQ.data?.reviews || []).map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between border-b py-1.5" data-testid={`review-${r.id}`}>
                      <div>
                        <span className="font-mono text-xs mr-2">{new Date(r.createdAt).toLocaleString()}</span>
                        <Badge variant="outline" className="mr-2">{r.reviewType}</Badge>
                        {r.rating && <Badge variant="secondary" className="mr-2">{r.rating}</Badge>}
                        {r.issueCategory && <span className="text-xs text-muted-foreground mr-2">{r.issueCategory}</span>}
                        {r.ownerFeedback && <span className="text-xs">{r.ownerFeedback.slice(0, 120)}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent></Card>
          </TabsContent>
          <TabsContent value="message-rate" className="mt-4">
            <MessageRateForm onSubmit={(body) => submitReviewM.mutate(body)} />
          </TabsContent>
        </Tabs>

        <p className="text-xs text-muted-foreground">All reviews are owner/admin only. Instructors do not see quality control, automation safety, false-positive/negative analytics or webhook issues.</p>
      </div>
    </Layout>
  );
}

function Stat({ label, value, testid }: any) {
  return <Card><CardContent className="p-3" data-testid={testid}><div className="text-xs text-muted-foreground">{label}</div><div className="text-lg font-semibold">{value}</div></CardContent></Card>;
}

function QuickReviewButton({ label, icon, onClick, testid }: any) {
  return <Button size="sm" variant="outline" onClick={onClick} data-testid={testid}>{icon}<span className="ml-1">{label}</span></Button>;
}

function FlagDialog({ onSubmit, options }: { onSubmit: (body: any) => void; options: Dashboard | undefined }) {
  const [open, setOpen] = useState(false);
  const [issueCategory, setIssueCategory] = useState("");
  const [feedback, setFeedback] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline" data-testid="button-flag"><Flag className="h-3 w-3 mr-1" /> Flag for Review</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Flag for Review</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Issue category</Label>
            <Select value={issueCategory} onValueChange={setIssueCategory}>
              <SelectTrigger data-testid="select-issue-category"><SelectValue placeholder="Pick a category..." /></SelectTrigger>
              <SelectContent>{(options?.issueCategories || []).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Feedback</Label>
            <Textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} data-testid="input-flag-feedback" />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => { onSubmit({ reviewType: issueCategory === "unsafe_automation" ? "automation_safety" : "owner_feedback", rating: "needs_review", issueCategory, ownerFeedback: feedback }); setOpen(false); setFeedback(""); setIssueCategory(""); }} disabled={!issueCategory} data-testid="button-submit-flag">Submit</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FalseNegativeDialog({ onSubmit }: { onSubmit: (body: any) => void }) {
  const [open, setOpen] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [whatWasMissed, setWhatWasMissed] = useState("");
  const [whatShould, setWhatShould] = useState("");
  const [urgency, setUrgency] = useState("medium");
  const [notes, setNotes] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline" data-testid="button-fn"><AlertTriangle className="h-3 w-3 mr-1" /> Report Missed Risk</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Report a False Negative (AI missed something)</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Student ID</Label><Input value={studentId} onChange={(e) => setStudentId(e.target.value)} data-testid="input-fn-student" /></div>
          <div><Label>What was missed</Label><Textarea value={whatWasMissed} onChange={(e) => setWhatWasMissed(e.target.value)} data-testid="input-fn-missed" /></div>
          <div><Label>What should have happened</Label><Textarea value={whatShould} onChange={(e) => setWhatShould(e.target.value)} data-testid="input-fn-should" /></div>
          <div>
            <Label>Urgency</Label>
            <Select value={urgency} onValueChange={setUrgency}>
              <SelectTrigger data-testid="select-fn-urgency"><SelectValue /></SelectTrigger>
              <SelectContent>{["low","medium","high","urgent"].map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>Owner notes</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} data-testid="input-fn-notes" /></div>
        </div>
        <DialogFooter>
          <Button onClick={() => { onSubmit({ studentId, whatWasMissed, whatShouldHaveHappened: whatShould, urgency, ownerNotes: notes }); setOpen(false); setStudentId(""); setWhatWasMissed(""); setWhatShould(""); setNotes(""); }} disabled={!studentId || !whatWasMissed} data-testid="button-submit-fn">Submit</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MessageRateForm({ onSubmit }: { onSubmit: (body: any) => void }) {
  const [tone, setTone] = useState(""); const [feedback, setFeedback] = useState(""); const [label, setLabel] = useState("");
  const labels = ["Too pushy","Too robotic","Too generic","Too long","Too short","Wrong audience","Good as written"];
  return (
    <Card><CardContent className="p-4 space-y-3">
      <p className="text-sm text-muted-foreground">Rate an AI-generated message. Use this to train the school message tone over time.</p>
      <div>
        <Label>Quick label</Label>
        <div className="flex flex-wrap gap-2 mt-1">
          {labels.map((l) => <button key={l} type="button" onClick={() => setLabel(l)} className={`px-2 py-1 rounded border text-xs ${label === l ? "bg-blue-50 border-blue-300 text-blue-800" : "bg-gray-50 border-gray-200"}`} data-testid={`chip-label-${l}`}>{l}</button>)}
        </div>
      </div>
      <div>
        <Label>Overall rating</Label>
        <Select value={tone} onValueChange={setTone}>
          <SelectTrigger data-testid="select-msg-rating"><SelectValue placeholder="Pick rating..." /></SelectTrigger>
          <SelectContent>{["excellent","good","needs_review","poor"].map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div><Label>Comments</Label><Textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} data-testid="input-msg-feedback" /></div>
      <Button onClick={() => { onSubmit({ reviewType: "message_quality", rating: tone, issueCategory: label === "Wrong audience" ? "wrong_tone" : label === "Good as written" ? null : "weak_message", ownerFeedback: `${label ? `[${label}] ` : ""}${feedback}` }); setTone(""); setFeedback(""); setLabel(""); }} disabled={!tone} data-testid="button-submit-msg-rating">Submit Rating</Button>
    </CardContent></Card>
  );
}
