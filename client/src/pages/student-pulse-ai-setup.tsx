import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, ChevronRight, ChevronLeft, ShieldCheck, Sparkles, Eye, FileBarChart } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const TONES = [
  { value: "friendly_supportive", label: "Friendly supportive" },
  { value: "professional_direct", label: "Professional direct" },
  { value: "motivational", label: "Motivational" },
  { value: "parent_focused", label: "Parent focused" },
  { value: "student_focused", label: "Student focused" },
];
const SUGGESTIONS: { key: string; label: string; defaultOn: boolean }[] = [
  { key: "internalInstructorTasks", label: "Internal instructor tasks", defaultOn: true },
  { key: "celebrationMessages", label: "Celebration messages", defaultOn: true },
  { key: "gradingReadinessReminders", label: "Grading readiness reminders", defaultOn: true },
  { key: "missedClassCheckIns", label: "Missed class check-ins", defaultOn: true },
  { key: "attendanceRiskAlerts", label: "Attendance risk alerts", defaultOn: false },
  { key: "parentProgressUpdates", label: "Parent progress updates", defaultOn: false },
  { key: "upgradeOpportunityAlerts", label: "Upgrade opportunity alerts", defaultOn: false },
  { key: "paymentRiskAlerts", label: "Payment risk alerts", defaultOn: false },
];

export default function StudentPulseAISetup() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const statusQ = useQuery<{ setupCompleted: boolean; setupCompletedAt: string | null; recommendedDefaults: any }>({ queryKey: ["/api/ai-pulse/setup/status"] });
  const [step, setStep] = useState(1);
  const [choices, setChoices] = useState<any>({
    mode: "watch",
    safetyLevel: "conservative",
    messageTone: "friendly_supportive",
    thresholdPreset: "safe_start",
    allowedSuggestions: Object.fromEntries(SUGGESTIONS.map((s) => [s.key, s.defaultOn])),
  });
  const [preview, setPreview] = useState<any>(null);

  useEffect(() => { if (statusQ.data?.setupCompleted) setStep(0); }, [statusQ.data?.setupCompleted]);

  const dryRunM = useMutation({
    mutationFn: async () => apiRequest("POST", "/api/ai-pulse/setup/dry-run", choices),
    onSuccess: async (res: any) => { const data = await res.json(); setPreview(data); setStep(7); },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const finishM = useMutation({
    mutationFn: async () => apiRequest("POST", "/api/ai-pulse/setup/complete", choices),
    onSuccess: () => {
      toast({ title: "Setup complete", description: "Student Pulse AI is now configured. Live automations and autopilot remain off." });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/setup/status"] });
      setStep(9);
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const briefingM = useMutation({
    mutationFn: async () => apiRequest("POST", "/api/ai-pulse/setup/first-briefing"),
    onSuccess: () => toast({ title: "First briefing generated", description: "Open Student Pulse AI to view it. Nothing has been sent externally." }),
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const scoresM = useMutation({
    mutationFn: async () => apiRequest("POST", "/api/ai-pulse/setup/first-scores"),
    onSuccess: () => toast({ title: "Student scores calculated" }),
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const next = () => setStep((s) => s + 1);
  const back = () => setStep((s) => Math.max(1, s - 1));

  return (
    <Layout>
      <div className="p-6 max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Sparkles className="h-6 w-6 text-purple-600" /> Student Pulse AI Setup Wizard</h1>
          <p className="text-sm text-muted-foreground">A safe, guided way to switch on Student Pulse AI. We'll never send messages or take action without your approval.</p>
        </div>

        {/* Already complete banner */}
        {statusQ.data?.setupCompleted && step === 0 && (
          <Card>
            <CardContent className="p-6 text-center space-y-3">
              <CheckCircle2 className="h-10 w-10 text-green-600 mx-auto" />
              <div className="text-lg font-semibold">Setup is already complete</div>
              <p className="text-sm text-muted-foreground">Completed {statusQ.data.setupCompletedAt ? new Date(statusQ.data.setupCompletedAt).toLocaleString() : ""}.</p>
              <div className="flex gap-2 justify-center">
                <Button variant="outline" onClick={() => setStep(1)} data-testid="button-revisit-wizard">Revisit Setup Wizard</Button>
                <Button onClick={() => briefingM.mutate()} disabled={briefingM.isPending} data-testid="button-first-briefing"><FileBarChart className="h-4 w-4 mr-1" /> Generate Briefing</Button>
                <Button variant="outline" onClick={() => scoresM.mutate()} disabled={scoresM.isPending} data-testid="button-first-scores">Calculate Student Scores</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step >= 1 && step <= 8 && (
          <Card>
            <CardHeader><CardTitle className="text-base">Step {step} of 8</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {step === 1 && (
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold">Welcome</h2>
                  <p className="text-sm">Student Pulse AI watches student behaviour, helps spot retention risks, and suggests follow-ups. Later it can connect safely to your automations — but only when you say so.</p>
                  <p className="text-sm text-muted-foreground">Nothing is sent automatically. You stay in control.</p>
                </div>
              )}
              {step === 2 && (
                <RadioStep title="How active should the AI be to start?" options={[
                  { value: "watch", label: "Watch (recommended)", helper: "See what the AI notices before approving anything." },
                  { value: "suggest", label: "Suggest", helper: "AI recommends actions for you to approve one by one." },
                  { value: "off", label: "Off", helper: "Pause the AI entirely." },
                ]} value={choices.mode} onChange={(v) => setChoices({ ...choices, mode: v })} testidPrefix="mode" />
              )}
              {step === 3 && (
                <RadioStep title="How careful should the AI be?" options={[
                  { value: "conservative", label: "Conservative (recommended)", helper: "Fewer alerts while you test the system." },
                  { value: "balanced", label: "Balanced", helper: "A normal level of alerts." },
                  { value: "proactive", label: "Proactive", helper: "More alerts, earlier outreach." },
                ]} value={choices.safetyLevel} onChange={(v) => setChoices({ ...choices, safetyLevel: v })} testidPrefix="safety" />
              )}
              {step === 4 && (
                <RadioStep title="How should AI-written messages sound?" options={TONES.map((t) => ({ value: t.value, label: t.label }))}
                  value={choices.messageTone} onChange={(v) => setChoices({ ...choices, messageTone: v })} testidPrefix="tone" />
              )}
              {step === 5 && (
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold">What should the AI suggest?</h2>
                  <p className="text-sm text-muted-foreground">You can change these any time later in AI settings.</p>
                  {SUGGESTIONS.map((s) => (
                    <label key={s.key} className="flex items-start gap-2 border rounded p-2" data-testid={`row-suggestion-${s.key}`}>
                      <Checkbox checked={!!choices.allowedSuggestions[s.key]} onCheckedChange={(v) => setChoices({ ...choices, allowedSuggestions: { ...choices.allowedSuggestions, [s.key]: !!v } })} data-testid={`check-${s.key}`} />
                      <div><div className="text-sm font-medium">{s.label}</div>{!s.defaultOn && <div className="text-xs text-muted-foreground">Off by default — switch on only when you're ready.</div>}</div>
                    </label>
                  ))}
                </div>
              )}
              {step === 6 && (
                <RadioStep title="How sensitive should alerts be?" options={[
                  { value: "safe_start", label: "Safe Start (recommended)", helper: "Higher thresholds — fewer, more confident alerts." },
                  { value: "balanced", label: "Balanced", helper: "Standard thresholds." },
                  { value: "more_active", label: "More Active", helper: "Lower thresholds — more alerts (still never below 50% confidence)." },
                ]} value={choices.thresholdPreset} onChange={(v) => setChoices({ ...choices, thresholdPreset: v })} testidPrefix="preset" />
              )}
              {step === 7 && (
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold flex items-center gap-2"><Eye className="h-5 w-5" /> Preview</h2>
                  {!preview && <Button onClick={() => dryRunM.mutate()} disabled={dryRunM.isPending} data-testid="button-run-preview">Run preview</Button>}
                  {preview && (
                    <div className="space-y-2 text-sm">
                      <p className="text-muted-foreground">{preview.note}</p>
                      <div className="grid sm:grid-cols-2 gap-2">
                        <Stat label="Total students" value={preview.totals?.totalStudents} />
                        <Stat label="Active in last 30 days" value={preview.totals?.attendingLast30} />
                        <Stat label="Students at risk" value={preview.wouldFlag?.studentsAtRisk} testid="preview-at-risk" />
                        <Stat label="Missed class warnings" value={preview.wouldFlag?.missedClassWarnings} testid="preview-missed" />
                        <Stat label="Grading ready" value={preview.wouldFlag?.gradingReadyStudents} testid="preview-grading" />
                        <Stat label="Celebration moments" value={preview.wouldFlag?.celebrationMoments} testid="preview-celeb" />
                        <Stat label="Upgrade opportunities" value={preview.wouldFlag?.upgradeOpportunities} testid="preview-upgrade" />
                        <Stat label="Suggested instructor tasks" value={preview.wouldFlag?.suggestedTasks} testid="preview-tasks" />
                      </div>
                    </div>
                  )}
                </div>
              )}
              {step === 8 && (
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-green-600" /> Confirm Setup</h2>
                  <ul className="text-sm space-y-1 border rounded p-3">
                    <li>Mode: <strong>{choices.mode}</strong></li>
                    <li>Safety level: <strong>{choices.safetyLevel}</strong></li>
                    <li>Message tone: <strong>{choices.messageTone}</strong></li>
                    <li>Threshold preset: <strong>{choices.thresholdPreset}</strong></li>
                    <li>Allowed suggestions: <strong>{Object.entries(choices.allowedSuggestions).filter(([, v]) => v).map(([k]) => k).join(", ") || "none"}</strong></li>
                    <li>Live webhook sending: <Badge variant="outline">OFF</Badge></li>
                    <li>Autopilot: <Badge variant="outline">OFF</Badge></li>
                  </ul>
                  <p className="text-xs text-muted-foreground">Live automations stay off. Autopilot stays off. You can switch them on later from AI settings — never automatically.</p>
                </div>
              )}
              <div className="flex justify-between pt-4 border-t">
                <Button variant="outline" onClick={back} disabled={step === 1} data-testid="button-back"><ChevronLeft className="h-4 w-4 mr-1" /> Back</Button>
                {step < 7 && <Button onClick={next} data-testid="button-next">Next <ChevronRight className="h-4 w-4 ml-1" /></Button>}
                {step === 7 && preview && <Button onClick={next} data-testid="button-next">Next <ChevronRight className="h-4 w-4 ml-1" /></Button>}
                {step === 8 && <Button onClick={() => finishM.mutate()} disabled={finishM.isPending} data-testid="button-finish">Finish Setup</Button>}
              </div>
            </CardContent>
          </Card>
        )}

        {step === 9 && (
          <Card>
            <CardContent className="p-6 text-center space-y-3">
              <CheckCircle2 className="h-10 w-10 text-green-600 mx-auto" />
              <div className="text-lg font-semibold">All set</div>
              <p className="text-sm text-muted-foreground">Would you like to generate your first AI briefing or calculate your first student scores now? Nothing is sent externally.</p>
              <div className="flex gap-2 justify-center">
                <Button onClick={() => briefingM.mutate()} disabled={briefingM.isPending} data-testid="button-first-briefing-after"><FileBarChart className="h-4 w-4 mr-1" /> Generate First Briefing</Button>
                <Button variant="outline" onClick={() => scoresM.mutate()} disabled={scoresM.isPending} data-testid="button-first-scores-after">Calculate First Student Scores</Button>
              </div>
            </CardContent>
          </Card>
        )}

        <p className="text-xs text-muted-foreground text-center">Throughout: nothing is sent automatically · live automations off · autopilot off · you stay in control.</p>
      </div>
    </Layout>
  );
}

function RadioStep({ title, options, value, onChange, testidPrefix }: { title: string; options: { value: string; label: string; helper?: string }[]; value: string; onChange: (v: string) => void; testidPrefix: string }) {
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="space-y-2">
        {options.map((o) => (
          <button key={o.value} type="button" onClick={() => onChange(o.value)} className={`w-full text-left border rounded p-3 ${value === o.value ? "bg-purple-50 border-purple-300" : ""}`} data-testid={`option-${testidPrefix}-${o.value}`}>
            <div className="font-medium">{o.label}</div>
            {o.helper && <div className="text-xs text-muted-foreground mt-0.5">{o.helper}</div>}
          </button>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value, testid }: any) {
  return <div className="border rounded p-2" data-testid={testid}><div className="text-xs text-muted-foreground">{label}</div><div className="text-lg font-semibold">{value ?? 0}</div></div>;
}
