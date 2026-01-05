import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  AlertTriangle, 
  TrendingUp, 
  Users,
  BarChart3,
  RefreshCw,
  Loader2,
  CircleDot,
  Calendar
} from "lucide-react";
import { format } from "date-fns";

interface OosWeeklyScorecard {
  id: string;
  weekStartDate: string;
  retentionHealth: 'green' | 'amber' | 'red';
  progressionFlow: 'green' | 'amber' | 'red';
  capacityEfficiency: number;
  instructorStability: 'green' | 'amber' | 'red';
  riskExposure: 'low' | 'medium' | 'high';
  nextWeekPrediction: string;
  rawMetrics: string;
  createdAt: string;
}

interface OosSettings {
  oosEnabled: number;
}

const healthColors = {
  green: "bg-green-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
};

const healthLabels = {
  green: "Healthy",
  amber: "Needs Attention",
  red: "Critical",
};

const riskColors = {
  low: "bg-green-500",
  medium: "bg-amber-500",
  high: "bg-red-500",
};

export default function OwnerScorecard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: settings } = useQuery<OosSettings>({
    queryKey: ["/api/oos/settings"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/oos/settings");
      return res.json();
    },
  });

  const { data: scorecard, isLoading, error } = useQuery<OosWeeklyScorecard>({
    queryKey: ["/api/oos/scorecard"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/oos/scorecard");
      if (!res.ok) {
        if (res.status === 403) {
          throw new Error("OOS not enabled");
        }
        throw new Error("Failed to fetch scorecard");
      }
      return res.json();
    },
    enabled: settings?.oosEnabled === 1,
    retry: false,
  });

  const generateScorecardMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/oos/scorecard/generate");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/oos/scorecard"] });
      toast({
        title: "Scorecard Generated",
        description: "Your weekly scorecard has been updated.",
      });
    },
    onError: () => {
      toast({
        title: "Generation Failed",
        description: "Could not generate scorecard. Please try again.",
        variant: "destructive",
      });
    },
  });

  if (settings?.oosEnabled !== 1) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-muted-foreground">
          <AlertTriangle className="w-12 h-12 mb-4" />
          <h2 className="text-xl font-semibold mb-2">Scorecard Not Available</h2>
          <p>The Owner Operating System is not enabled for your account.</p>
        </div>
      </Layout>
    );
  }

  const metrics = scorecard?.rawMetrics ? JSON.parse(scorecard.rawMetrics) : {};

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">
              Weekly Scorecard
            </h1>
            <p className="text-muted-foreground">
              Your school's health at a glance
            </p>
          </div>
          <Button
            onClick={() => generateScorecardMutation.mutate()}
            disabled={generateScorecardMutation.isPending}
            data-testid="button-generate-scorecard"
          >
            {generateScorecardMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            Refresh Scorecard
          </Button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : !scorecard ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <BarChart3 className="w-12 h-12 mb-4" />
              <h2 className="text-xl font-semibold mb-2">No Scorecard Yet</h2>
              <p className="text-center max-w-md mb-4">
                Generate your first weekly scorecard to see how your school is doing.
              </p>
              <Button onClick={() => generateScorecardMutation.mutate()}>
                Generate Scorecard
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4" />
              <span>Week of {format(new Date(scorecard.weekStartDate), 'MMMM d, yyyy')}</span>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card data-testid="card-retention">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Retention Health
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-3">
                    <div className={`h-4 w-4 rounded-full ${healthColors[scorecard.retentionHealth]}`} />
                    <span className="text-lg font-semibold">
                      {healthLabels[scorecard.retentionHealth]}
                    </span>
                  </div>
                  {metrics.retentionRate !== undefined && (
                    <p className="text-sm text-muted-foreground mt-1">
                      {metrics.retentionRate}% engagement rate
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card data-testid="card-progression">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" />
                    Progression Flow
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-3">
                    <div className={`h-4 w-4 rounded-full ${healthColors[scorecard.progressionFlow]}`} />
                    <span className="text-lg font-semibold">
                      {healthLabels[scorecard.progressionFlow]}
                    </span>
                  </div>
                  {metrics.avgAttendanceRate !== undefined && (
                    <p className="text-sm text-muted-foreground mt-1">
                      {metrics.avgAttendanceRate}% avg attendance
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card data-testid="card-capacity">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <BarChart3 className="h-4 w-4" />
                    Capacity Efficiency
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {scorecard.capacityEfficiency}%
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {metrics.totalClasses || 0} classes
                  </p>
                </CardContent>
              </Card>

              <Card data-testid="card-risk">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <CircleDot className="h-4 w-4" />
                    Overall Risk
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-3">
                    <div className={`h-4 w-4 rounded-full ${riskColors[scorecard.riskExposure]}`} />
                    <span className="text-lg font-semibold capitalize">
                      {scorecard.riskExposure}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Looking Ahead</CardTitle>
                <CardDescription>What to expect next week</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  {scorecard.nextWeekPrediction}
                </p>
              </CardContent>
            </Card>

            {metrics.totalStudents !== undefined && (
              <Card>
                <CardHeader>
                  <CardTitle>Quick Stats</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="text-center p-4 bg-muted/50 rounded-lg">
                      <div className="text-2xl font-bold">{metrics.totalStudents}</div>
                      <div className="text-sm text-muted-foreground">Total Students</div>
                    </div>
                    <div className="text-center p-4 bg-muted/50 rounded-lg">
                      <div className="text-2xl font-bold">{metrics.activeStudents}</div>
                      <div className="text-sm text-muted-foreground">Active Students</div>
                    </div>
                    <div className="text-center p-4 bg-muted/50 rounded-lg">
                      <div className="text-2xl font-bold">{metrics.totalClasses || 0}</div>
                      <div className="text-sm text-muted-foreground">Total Classes</div>
                    </div>
                    <div className="text-center p-4 bg-muted/50 rounded-lg">
                      <div className="text-2xl font-bold">{metrics.retentionRate}%</div>
                      <div className="text-sm text-muted-foreground">Engagement</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}
