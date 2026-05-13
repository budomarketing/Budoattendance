import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sparkles, AlertTriangle, Heart, Award, RotateCw, GraduationCap } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const OUTCOMES = [
  { key: "helpful", label: "Helpful" },
  { key: "not_helpful", label: "Not helpful" },
  { key: "student_improved", label: "Student improved" },
  { key: "student_disengaged_further", label: "Student disengaged further" },
  { key: "confidence_improved", label: "Confidence improved" },
  { key: "attendance_improved", label: "Attendance improved" },
  { key: "grading_confidence_improved", label: "Grading confidence improved" },
];

function priorityBadge(p: string) {
  const map: Record<string, string> = {
    urgent: "bg-red-600 text-white",
    high: "bg-orange-500 text-white",
    medium: "bg-amber-400 text-black",
    low: "bg-slate-300 text-black",
  };
  return <Badge className={map[p] || "bg-slate-300 text-black"} data-testid={`badge-priority-${p}`}>{p}</Badge>;
}

export default function StudentPulseAICoaching() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState("dashboard");

  const dashQ = useQuery<any>({ queryKey: ["/api/ai-pulse/coaching/dashboard"] });

  const generate = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/ai-pulse/coaching/generate-from-insights", {});
      return res.json();
    },
    onSuccess: (data: any) => {
      toast({ title: "Coaching guidance generated", description: `${data?.created || 0} new guidance items.` });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/coaching/dashboard"] });
    },
    onError: (e: any) => toast({ title: "Generation failed", description: e?.message || "Unknown error", variant: "destructive" }),
  });

  const recordOutcome = useMutation({
    mutationFn: async (vars: { id: string; outcome: string }) => {
      const res = await apiRequest("POST", `/api/ai-pulse/coaching/${vars.id}/outcome`, { outcome: vars.outcome });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Outcome recorded" });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/coaching/dashboard"] });
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message || "Unknown error", variant: "destructive" }),
  });

  const dash = dashQ.data || { total: 0, byPriority: {}, cards: {}, items: [] };
  const items: any[] = Array.isArray(dash.items) ? dash.items : [];

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="heading-coaching">
            <Sparkles className="h-6 w-6" /> Instructor Coaching
          </h1>
          <p className="text-sm text-muted-foreground">Practical coaching guidance to help instructors support, motivate and retain students.</p>
        </div>
        <Button onClick={() => generate.mutate()} disabled={generate.isPending} data-testid="button-generate-coaching">
          <RotateCw className="h-4 w-4 mr-2" /> Generate from latest insights
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <StatCard icon={<AlertTriangle className="h-5 w-5" />} label="Need attention" value={dash.cards?.studentsNeedingAttention || 0} testId="stat-need-attention" />
        <StatCard icon={<Heart className="h-5 w-5" />} label="Confidence support" value={dash.cards?.confidenceSupport || 0} testId="stat-confidence" />
        <StatCard icon={<Award className="h-5 w-5" />} label="Leadership" value={dash.cards?.leadershipOpportunities || 0} testId="stat-leadership" />
        <StatCard icon={<RotateCw className="h-5 w-5" />} label="Re-engagement" value={dash.cards?.reEngagementPriorities || 0} testId="stat-reengagement" />
        <StatCard icon={<GraduationCap className="h-5 w-5" />} label="Grading watch" value={dash.cards?.gradingConfidenceWatch || 0} testId="stat-grading" />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="dashboard" data-testid="tab-dashboard">Coaching Items</TabsTrigger>
          <TabsTrigger value="before-class" data-testid="tab-before-class">Before Class, Watch For…</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard" className="space-y-4">
          {dashQ.isLoading && <p>Loading coaching guidance…</p>}
          {!dashQ.isLoading && items.length === 0 && (
            <Card><CardContent className="p-6 text-sm text-muted-foreground">No active coaching guidance. Click "Generate from latest insights" to build coaching items from current Student Pulse AI insights.</CardContent></Card>
          )}
          {items.map((g: any) => (
            <GuidanceCard key={g.id} g={g} onOutcome={(outcome) => recordOutcome.mutate({ id: g.id, outcome })} />
          ))}
        </TabsContent>

        <TabsContent value="before-class" className="space-y-3">
          {items.slice(0, 12).map((g: any) => (
            <Card key={g.id} data-testid={`card-before-class-${g.id}`}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  {priorityBadge(g.coachingPriority)}
                  <span className="text-sm font-semibold">{(g.interventionType || "").replace(/_/g, " ")}</span>
                </div>
                <p className="text-sm">{g.recommendedApproach}</p>
                {g.recommendedNextStep && <p className="text-xs text-muted-foreground mt-1">Next step: {g.recommendedNextStep}</p>}
              </CardContent>
            </Card>
          ))}
          {items.length === 0 && <p className="text-sm text-muted-foreground">No upcoming coaching alerts.</p>}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatCard({ icon, label, value, testId }: { icon: any; label: string; value: number; testId: string }) {
  return (
    <Card data-testid={testId}>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground text-xs">{icon}{label}</div>
        <div className="text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}

function toList(v: any): string[] {
  if (Array.isArray(v)) return v.filter((x) => typeof x === "string");
  if (typeof v === "string" && v.trim()) {
    try { const p = JSON.parse(v); return Array.isArray(p) ? p.filter((x) => typeof x === "string") : []; } catch { return []; }
  }
  return [];
}

function GuidanceCard({ g, onOutcome }: { g: any; onOutcome: (o: string) => void }) {
  const suggested = toList(g.suggestedLanguage);
  const avoid = toList(g.avoidLanguage);
  return (
    <Card data-testid={`card-guidance-${g.id}`}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            {priorityBadge(g.coachingPriority)}
            <span>{(g.interventionType || "").replace(/_/g, " ")}</span>
            {g.ageGroup && <Badge variant="outline" className="text-xs">{g.ageGroup}</Badge>}
          </CardTitle>
          <span className="text-xs text-muted-foreground">Confidence {g.confidenceScore}%</span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div>
          <div className="font-semibold">Recommended approach</div>
          <p>{g.recommendedApproach}</p>
        </div>
        {g.inClassStrategy && (<div><div className="font-semibold">In class</div><p>{g.inClassStrategy}</p></div>)}
        {suggested.length > 0 && (
          <div>
            <div className="font-semibold text-green-700">Suggested language</div>
            <ul className="list-disc pl-5">{suggested.map((l, i) => <li key={i}>"{l}"</li>)}</ul>
          </div>
        )}
        {avoid.length > 0 && (
          <div>
            <div className="font-semibold text-red-700">Avoid</div>
            <ul className="list-disc pl-5">{avoid.map((l, i) => <li key={i}>{l}</li>)}</ul>
          </div>
        )}
        {g.instructorFocus && (<div><div className="font-semibold">Instructor focus</div><p>{g.instructorFocus}</p></div>)}
        {g.parentGuidance && (<div><div className="font-semibold">Parent guidance</div><p>{g.parentGuidance}</p></div>)}
        {g.emotionalContext && (<div className="text-xs text-muted-foreground">Internal coaching note: {g.emotionalContext}</div>)}
        {g.recommendedNextStep && (<div><div className="font-semibold">Next step</div><p>{g.recommendedNextStep}</p></div>)}

        <div className="pt-2 border-t">
          <div className="text-xs text-muted-foreground mb-2">Mark outcome:</div>
          <div className="flex flex-wrap gap-2">
            {OUTCOMES.map((o) => (
              <Button key={o.key} variant="outline" size="sm" onClick={() => onOutcome(o.key)} data-testid={`button-outcome-${g.id}-${o.key}`}>
                {o.label}
              </Button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
