import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Sparkles, GraduationCap } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type Prefs = any;

export default function StudentPulseAITraining() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const prefsQ = useQuery<{ preferences: Prefs | null; options: any }>({ queryKey: ["/api/ai-pulse/training/preferences"] });
  const obsQ = useQuery<{ observations: string[] }>({ queryKey: ["/api/ai-pulse/training/observations"] });
  const examplesQ = useQuery<{ examples: any[] }>({ queryKey: ["/api/ai-pulse/training/examples"] });

  const [form, setForm] = useState<any>({});
  const [avoidText, setAvoidText] = useState("");
  const [preferText, setPreferText] = useState("");

  useEffect(() => {
    if (prefsQ.data?.preferences) {
      const p = prefsQ.data.preferences;
      setForm({
        preferredMessageTone: p.preferredMessageTone || "friendly_supportive",
        preferredFollowUpStyle: p.preferredFollowUpStyle || "balanced",
        preferredParentLanguageStyle: p.preferredParentLanguageStyle || "warm_family_focused",
        preferredStudentLanguageStyle: p.preferredStudentLanguageStyle || "encouraging",
        preferredCallToActionStyle: p.preferredCallToActionStyle || "reassurance_first",
        sensitivityLevel: p.sensitivityLevel || "balanced",
        ownerNotes: p.ownerNotes || "",
      });
      try { setAvoidText(((JSON.parse(p.avoidPhrasesJson || "[]")) as string[]).join("\n")); } catch { setAvoidText(""); }
      try { setPreferText(((JSON.parse(p.preferredPhrasesJson || "[]")) as string[]).join("\n")); } catch { setPreferText(""); }
    } else if (prefsQ.data && !prefsQ.data.preferences) {
      setForm({ preferredMessageTone: "friendly_supportive", preferredFollowUpStyle: "balanced", preferredParentLanguageStyle: "warm_family_focused", preferredStudentLanguageStyle: "encouraging", preferredCallToActionStyle: "reassurance_first", sensitivityLevel: "balanced", ownerNotes: "" });
    }
  }, [prefsQ.data]);

  const saveM = useMutation({
    mutationFn: async () => apiRequest("PATCH", "/api/ai-pulse/training/preferences", {
      ...form,
      avoidPhrases: avoidText.split("\n").map((s) => s.trim()).filter(Boolean),
      preferredPhrases: preferText.split("\n").map((s) => s.trim()).filter(Boolean),
    }),
    onSuccess: () => {
      toast({ title: "Preferences saved" });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/training/preferences"] });
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const regenM = useMutation({
    mutationFn: async () => apiRequest("POST", "/api/ai-pulse/training/style-summary/regenerate"),
    onSuccess: () => { toast({ title: "Style summary refreshed" }); qc.invalidateQueries({ queryKey: ["/api/ai-pulse/training/preferences"] }); },
  });

  const opts = prefsQ.data?.options || { followUpStyles: [], parentLanguageStyles: [], studentLanguageStyles: [], callToActionStyles: [], sensitivityLevels: [] };
  const summary = prefsQ.data?.preferences?.schoolStyleSummary;

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2"><GraduationCap className="h-6 w-6 text-purple-600" /> Student Pulse AI Training</h1>
            <p className="text-sm text-muted-foreground">Train Student Pulse AI to match your school's voice. Preferences shape future suggestions — they never auto-change automations or thresholds.</p>
          </div>
        </div>

        {summary && (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Sparkles className="h-4 w-4 text-purple-600" /> Your School AI Style</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm" data-testid="text-style-summary">{summary}</p>
              <Button size="sm" variant="outline" onClick={() => regenM.mutate()} data-testid="button-regen-summary">Regenerate summary</Button>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="prefs">
          <TabsList>
            <TabsTrigger value="prefs" data-testid="tab-prefs">Preferences</TabsTrigger>
            <TabsTrigger value="phrases" data-testid="tab-phrases">Phrases</TabsTrigger>
            <TabsTrigger value="observations" data-testid="tab-observations">Observations</TabsTrigger>
            <TabsTrigger value="examples" data-testid="tab-examples">Training Examples</TabsTrigger>
          </TabsList>

          <TabsContent value="prefs" className="mt-4 space-y-4">
            <Card><CardHeader><CardTitle className="text-base">Communication Preferences</CardTitle></CardHeader>
              <CardContent className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label>Preferred message tone</Label>
                  <Input value={form.preferredMessageTone || ""} onChange={(e) => setForm({ ...form, preferredMessageTone: e.target.value })} data-testid="input-tone" />
                </div>
                <SelectField label="Follow-up style" value={form.preferredFollowUpStyle} options={opts.followUpStyles} onChange={(v) => setForm({ ...form, preferredFollowUpStyle: v })} testid="select-followup" />
                <SelectField label="Parent message style" value={form.preferredParentLanguageStyle} options={opts.parentLanguageStyles} onChange={(v) => setForm({ ...form, preferredParentLanguageStyle: v })} testid="select-parent" />
                <SelectField label="Student message style" value={form.preferredStudentLanguageStyle} options={opts.studentLanguageStyles} onChange={(v) => setForm({ ...form, preferredStudentLanguageStyle: v })} testid="select-student" />
                <SelectField label="Call-to-action style" value={form.preferredCallToActionStyle} options={opts.callToActionStyles} onChange={(v) => setForm({ ...form, preferredCallToActionStyle: v })} testid="select-cta" />
                <SelectField label="Sensitivity level" value={form.sensitivityLevel} options={opts.sensitivityLevels} onChange={(v) => setForm({ ...form, sensitivityLevel: v })} testid="select-sensitivity" />
                <div className="md:col-span-2">
                  <Label>School-specific notes</Label>
                  <Textarea value={form.ownerNotes || ""} onChange={(e) => setForm({ ...form, ownerNotes: e.target.value })} placeholder="Anything Student Pulse AI should know about your school's voice..." data-testid="input-owner-notes" />
                </div>
              </CardContent>
            </Card>
            <div className="flex justify-end"><Button onClick={() => saveM.mutate()} disabled={saveM.isPending} data-testid="button-save-prefs">Save preferences</Button></div>
            <p className="text-xs text-muted-foreground">Safety: aggressive pressure tactics, shame-based language and guaranteed-outcome phrasing are stripped automatically — even if added by accident.</p>
          </TabsContent>

          <TabsContent value="phrases" className="mt-4 space-y-4">
            <Card><CardHeader><CardTitle className="text-base">Words / phrases to avoid</CardTitle></CardHeader>
              <CardContent>
                <Textarea rows={6} value={avoidText} onChange={(e) => setAvoidText(e.target.value)} placeholder="One phrase per line — e.g. 'sign up today'" data-testid="input-avoid-phrases" />
              </CardContent></Card>
            <Card><CardHeader><CardTitle className="text-base">Words / phrases to use</CardTitle></CardHeader>
              <CardContent>
                <Textarea rows={6} value={preferText} onChange={(e) => setPreferText(e.target.value)} placeholder="One phrase per line — e.g. 'we're here to help'" data-testid="input-prefer-phrases" />
              </CardContent></Card>
            <div className="flex justify-end"><Button onClick={() => saveM.mutate()} disabled={saveM.isPending} data-testid="button-save-phrases">Save phrases</Button></div>
          </TabsContent>

          <TabsContent value="observations" className="mt-4">
            <Card><CardContent className="p-4 space-y-2">
              {(obsQ.data?.observations || []).map((o, i) => <div key={i} className="text-sm border rounded p-2 bg-purple-50" data-testid={`observation-${i}`}>• {o}</div>)}
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="examples" className="mt-4">
            <Card><CardContent className="p-4">
              {(examplesQ.data?.examples || []).length === 0 ? <p className="text-sm text-muted-foreground">No training examples yet. When you edit an AI-generated message, tick "Train AI from this edit" to teach Student Pulse AI your voice.</p> : (
                <div className="space-y-3">
                  {(examplesQ.data?.examples || []).map((e: any) => (
                    <div key={e.id} className="border rounded p-3 text-sm" data-testid={`example-${e.id}`}>
                      <div className="flex flex-wrap gap-2 items-center mb-2">
                        <span className="text-xs text-muted-foreground">{new Date(e.createdAt).toLocaleString()}</span>
                        {e.insightType && <Badge variant="outline">{e.insightType}</Badge>}
                        {e.channel && <Badge variant="secondary">{e.channel}</Badge>}
                      </div>
                      <div className="grid md:grid-cols-2 gap-2">
                        <div><div className="text-xs text-muted-foreground mb-1">Original</div><div className="bg-gray-50 p-2 rounded whitespace-pre-wrap">{e.originalMessage}</div></div>
                        <div><div className="text-xs text-muted-foreground mb-1">Edited</div><div className="bg-green-50 p-2 rounded whitespace-pre-wrap">{e.editedMessage}</div></div>
                      </div>
                      {e.trainingSummary && <div className="mt-2 text-xs italic text-muted-foreground">Learning: {e.trainingSummary}</div>}
                    </div>
                  ))}
                </div>
              )}
            </CardContent></Card>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}

function SelectField({ label, value, options, onChange, testid }: any) {
  return (
    <div>
      <Label>{label}</Label>
      <Select value={value || ""} onValueChange={onChange}>
        <SelectTrigger data-testid={testid}><SelectValue placeholder="Choose..." /></SelectTrigger>
        <SelectContent>{(options || []).map((o: string) => <SelectItem key={o} value={o}>{o.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
}
