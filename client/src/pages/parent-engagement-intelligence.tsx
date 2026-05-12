import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, RefreshCw, Heart, Award, Sparkles, AlertCircle, TrendingUp, MessageCircle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type Profile = {
  id: string;
  parentId: string;
  primaryStudentId: string | null;
  engagementScore: number;
  communicationScore: number;
  attendanceSupportScore: number;
  positivityScore: number;
  responsivenessScore: number;
  engagementLevel: "low" | "medium" | "high";
  summary: string | null;
  lastInteractionDate: string | null;
  parentName: string;
  parentEmail: string | null;
  studentName: string | null;
};

type Dashboard = {
  mode: "off" | "watch" | "suggest";
  totals: { profiles: number; high: number; medium: number; low: number };
  insightCounts: Record<string, number>;
  highlyEngaged: Profile[];
  needFollowUp: Profile[];
  referralOpportunities: Profile[];
  progressUpdateRecommended: Profile[];
  disengaged: Profile[];
};

const RECOMMENDED: Record<string, string> = {
  high: "Send a thank-you message and consider a referral or testimonial invitation.",
  medium: "Send a positive progress update — they're moderately engaged and could be lifted with a personal touch.",
  low: "Reach out warmly — possible disengagement risk. A friendly check-in or chat after class will help.",
};

function ProfileCard({ p, action }: { p: Profile; action?: string }) {
  const variant = p.engagementLevel === "high" ? "secondary" : p.engagementLevel === "low" ? "destructive" : "default";
  return (
    <div className="border rounded-lg p-3 space-y-2" data-testid={`card-parent-${p.parentId}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold truncate" data-testid={`text-parent-name-${p.parentId}`}>{p.parentName}</p>
          {p.studentName && <p className="text-xs text-muted-foreground">Child: {p.studentName}</p>}
          {p.parentEmail && <p className="text-xs text-muted-foreground truncate">{p.parentEmail}</p>}
        </div>
        <Badge variant={variant}>{p.engagementLevel} · {p.engagementScore}</Badge>
      </div>
      <div className="grid grid-cols-4 gap-2 text-xs">
        <div><span className="text-muted-foreground">Comms</span><p className="font-medium">{p.communicationScore}</p></div>
        <div><span className="text-muted-foreground">Attend</span><p className="font-medium">{p.attendanceSupportScore}</p></div>
        <div><span className="text-muted-foreground">Reply</span><p className="font-medium">{p.responsivenessScore}</p></div>
        <div><span className="text-muted-foreground">Positivity</span><p className="font-medium">{p.positivityScore}</p></div>
      </div>
      {p.summary && <p className="text-sm">{p.summary}</p>}
      <p className="text-xs text-muted-foreground italic">{action || RECOMMENDED[p.engagementLevel]}</p>
      {p.lastInteractionDate && <p className="text-xs text-muted-foreground">Last interaction: {new Date(p.lastInteractionDate).toLocaleDateString()}</p>}
    </div>
  );
}

function Section({ title, icon: Icon, profiles, action, empty }: { title: string; icon: any; profiles: Profile[]; action?: string; empty: string }) {
  return (
    <Card data-testid={`section-${title.toLowerCase().replace(/[^a-z]/g, "-")}`}>
      <CardHeader className="pb-2"><CardTitle className="text-base flex items-center"><Icon className="h-4 w-4 mr-2" />{title}<span className="ml-2 text-xs text-muted-foreground">({profiles.length})</span></CardTitle></CardHeader>
      <CardContent>
        {profiles.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {profiles.map((p) => <ProfileCard key={p.id} p={p} action={action} />)}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function ParentEngagementIntelligence() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const dashboard = useQuery<Dashboard>({ queryKey: ["/api/ai-pulse/parent-engagement/dashboard"] });

  const recalc = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/ai-pulse/parent-engagement/recalculate", {});
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Engagement recalculated", description: `${(data.created || 0) + (data.updated || 0)} parent profiles updated, ${data.insightsCreated || 0} new insights.` });
      qc.invalidateQueries({ queryKey: ["/api/ai-pulse/parent-engagement/dashboard"] });
    },
    onError: (e: any) => toast({ title: "Could not recalculate", description: e?.message, variant: "destructive" }),
  });

  if (dashboard.isLoading || !dashboard.data) {
    return <Layout><div className="p-6"><Loader2 className="h-6 w-6 animate-spin" /></div></Layout>;
  }

  const d = dashboard.data;

  return (
    <Layout>
      <div className="space-y-6 p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold" data-testid="heading-parent-engagement">Parent Engagement Intelligence</h1>
            <p className="text-sm text-muted-foreground mt-1">Internal-only insights to help you grow retention, referrals and family buy-in.</p>
          </div>
          <Button onClick={() => recalc.mutate()} disabled={recalc.isPending || d.mode === "off"} data-testid="button-recalculate">
            {recalc.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            Recalculate
          </Button>
        </div>

        {d.mode === "off" && (
          <Card><CardContent className="py-4 text-sm text-muted-foreground">Student Pulse AI is off. Switch to Watch or Suggest mode to start tracking parent engagement.</CardContent></Card>
        )}

        {/* Stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="border rounded-lg p-4" data-testid="stat-total"><p className="text-xs text-muted-foreground">Total Parent Profiles</p><p className="text-2xl font-bold">{d.totals.profiles}</p></div>
          <div className="border rounded-lg p-4" data-testid="stat-high"><p className="text-xs text-muted-foreground">Highly Engaged</p><p className="text-2xl font-bold text-green-600">{d.totals.high}</p></div>
          <div className="border rounded-lg p-4" data-testid="stat-medium"><p className="text-xs text-muted-foreground">Medium</p><p className="text-2xl font-bold text-amber-600">{d.totals.medium}</p></div>
          <div className="border rounded-lg p-4" data-testid="stat-low"><p className="text-xs text-muted-foreground">Need Attention</p><p className="text-2xl font-bold text-red-600">{d.totals.low}</p></div>
        </div>

        {/* Opportunity counters */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="border rounded-lg p-4 flex items-center gap-3" data-testid="opp-progress">
            <TrendingUp className="h-6 w-6 text-blue-500" />
            <div><p className="text-xs text-muted-foreground">Progress Updates Recommended</p><p className="text-lg font-bold">{d.insightCounts["needs_progress_update"] || 0}</p></div>
          </div>
          <div className="border rounded-lg p-4 flex items-center gap-3" data-testid="opp-referral">
            <Award className="h-6 w-6 text-purple-500" />
            <div><p className="text-xs text-muted-foreground">Referral Opportunities</p><p className="text-lg font-bold">{d.insightCounts["likely_referral_opportunity"] || 0}</p></div>
          </div>
          <div className="border rounded-lg p-4 flex items-center gap-3" data-testid="opp-event">
            <Sparkles className="h-6 w-6 text-emerald-500" />
            <div><p className="text-xs text-muted-foreground">Event Engagement</p><p className="text-lg font-bold">{d.insightCounts["event_engagement_opportunity"] || 0}</p></div>
          </div>
          <div className="border rounded-lg p-4 flex items-center gap-3" data-testid="opp-disengaged">
            <AlertCircle className="h-6 w-6 text-red-500" />
            <div><p className="text-xs text-muted-foreground">Disengaged Parents</p><p className="text-lg font-bold">{d.insightCounts["parent_disengaged"] || 0}</p></div>
          </div>
        </div>

        <Section title="Highly Engaged Parents" icon={Heart} profiles={d.highlyEngaged} action="Send a thank-you message — these families are your strongest advocates." empty="No highly engaged parents yet — recalculate to populate." />
        <Section title="Likely Referral Opportunities" icon={Award} profiles={d.referralOpportunities} action="Invite a referral conversation, testimonial, or review." empty="No referral opportunities surfaced. (Owner-only section.)" />
        <Section title="Progress Updates Recommended" icon={TrendingUp} profiles={d.progressUpdateRecommended} action="Send a short, specific positive progress update." empty="No progress updates recommended right now." />
        <Section title="Parents Needing Follow-Up" icon={MessageCircle} profiles={d.needFollowUp} action="Reach out warmly — try a phone call or in-person chat." empty="No parents flagged for follow-up." />
        <Section title="Disengaged Parents Needing Attention" icon={AlertCircle} profiles={d.disengaged} action="Friendly check-in: rebuild trust before discussing anything else." empty="No disengaged parents flagged." />
      </div>
    </Layout>
  );
}
