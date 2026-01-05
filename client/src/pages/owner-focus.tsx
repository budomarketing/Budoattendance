import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  AlertTriangle, 
  Bell, 
  TrendingUp, 
  Trophy,
  CheckCircle2,
  Clock,
  RefreshCw,
  Loader2,
  ChevronRight,
  Users,
  BookOpen
} from "lucide-react";

interface OosInsight {
  id: string;
  category: 'critical' | 'important' | 'growth' | 'wins';
  type: string;
  severity: number;
  confidence: number;
  title: string;
  summary: string;
  recommendedAction: string;
  recommendedPlaybookId: string | null;
  relatedStudentIds: string[];
  status: string;
  snoozedUntil: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

interface OosSettings {
  oosEnabled: number;
  oosLevel: 'lite' | 'full';
}

const categoryConfig = {
  critical: {
    icon: AlertTriangle,
    title: "Critical",
    description: "Needs immediate attention",
    color: "text-red-500",
    bg: "bg-red-50 dark:bg-red-950/20",
    border: "border-red-200 dark:border-red-900",
  },
  important: {
    icon: Bell,
    title: "Important",
    description: "Address this week",
    color: "text-amber-500",
    bg: "bg-amber-50 dark:bg-amber-950/20",
    border: "border-amber-200 dark:border-amber-900",
  },
  growth: {
    icon: TrendingUp,
    title: "Growth Opportunities",
    description: "Ideas to grow your school",
    color: "text-blue-500",
    bg: "bg-blue-50 dark:bg-blue-950/20",
    border: "border-blue-200 dark:border-blue-900",
  },
  wins: {
    icon: Trophy,
    title: "Wins",
    description: "Celebrate your successes",
    color: "text-green-500",
    bg: "bg-green-50 dark:bg-green-950/20",
    border: "border-green-200 dark:border-green-900",
  },
};

export default function OwnerFocus() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: settings } = useQuery<OosSettings>({
    queryKey: ["/api/oos/settings"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/oos/settings");
      return res.json();
    },
  });

  const { data: insights = [], isLoading, error } = useQuery<OosInsight[]>({
    queryKey: ["/api/oos/insights"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/oos/insights");
      if (!res.ok) {
        if (res.status === 403) {
          throw new Error("OOS not enabled");
        }
        throw new Error("Failed to fetch insights");
      }
      return res.json();
    },
    enabled: settings?.oosEnabled === 1,
    retry: false,
  });

  const generateInsightsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/oos/insights/generate");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/oos/insights"] });
      toast({
        title: "Insights Generated",
        description: "Your focus areas have been updated based on the latest data.",
      });
    },
    onError: () => {
      toast({
        title: "Generation Failed",
        description: "Could not generate insights. Please try again.",
        variant: "destructive",
      });
    },
  });

  const snoozeMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("PATCH", `/api/oos/insights/${id}/snooze`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/oos/insights"] });
      toast({
        title: "Snoozed",
        description: "This insight will reappear in 7 days if not resolved.",
      });
    },
  });

  const resolveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("PATCH", `/api/oos/insights/${id}/resolve`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/oos/insights"] });
      toast({
        title: "Resolved",
        description: "Great job taking action on this insight!",
      });
    },
  });

  if (settings?.oosEnabled !== 1) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-muted-foreground">
          <AlertTriangle className="w-12 h-12 mb-4" />
          <h2 className="text-xl font-semibold mb-2">Owner Focus Not Available</h2>
          <p>The Owner Operating System is not enabled for your account.</p>
        </div>
      </Layout>
    );
  }

  const openInsights = insights.filter(i => i.status === 'open');
  const groupedInsights = {
    critical: openInsights.filter(i => i.category === 'critical'),
    important: openInsights.filter(i => i.category === 'important'),
    growth: openInsights.filter(i => i.category === 'growth'),
    wins: openInsights.filter(i => i.category === 'wins'),
  };

  const isLiteMode = settings?.oosLevel === 'lite';
  const displayCategories = isLiteMode 
    ? ['critical', 'important', 'wins'] as const
    : ['critical', 'important', 'growth', 'wins'] as const;

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">
              Owner Focus
            </h1>
            <p className="text-muted-foreground">
              Your priorities for today based on your school's data
            </p>
          </div>
          <Button
            onClick={() => generateInsightsMutation.mutate()}
            disabled={generateInsightsMutation.isPending}
            data-testid="button-generate-insights"
          >
            {generateInsightsMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            Refresh Insights
          </Button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : openInsights.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <CheckCircle2 className="w-12 h-12 mb-4 text-green-500" />
              <h2 className="text-xl font-semibold mb-2">All Clear!</h2>
              <p className="text-center max-w-md">
                No action items right now. Your school is running smoothly.
                Click "Refresh Insights" to check for new items.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6">
            {displayCategories.map(category => {
              const config = categoryConfig[category];
              const categoryInsights = groupedInsights[category];
              
              if (categoryInsights.length === 0 && category !== 'wins') return null;
              
              return (
                <Card key={category} className={`${config.border} border-2`}>
                  <CardHeader className={config.bg}>
                    <CardTitle className="flex items-center gap-2">
                      <config.icon className={`h-5 w-5 ${config.color}`} />
                      <span className={config.color}>{config.title}</span>
                      {categoryInsights.length > 0 && (
                        <Badge variant="secondary" className="ml-2">
                          {categoryInsights.length}
                        </Badge>
                      )}
                    </CardTitle>
                    <CardDescription>{config.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-4">
                    {categoryInsights.length === 0 ? (
                      <p className="text-muted-foreground text-sm py-4 text-center">
                        {category === 'wins' 
                          ? "Keep up the great work - wins will appear here!" 
                          : "No items in this category"}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {categoryInsights.map(insight => (
                          <div 
                            key={insight.id}
                            data-testid={`insight-${insight.id}`}
                            className="p-4 border rounded-lg space-y-3"
                          >
                            <div className="flex justify-between items-start gap-4">
                              <div className="space-y-1 flex-1">
                                <h3 className="font-medium">{insight.title}</h3>
                                <p className="text-sm text-muted-foreground">
                                  {insight.summary}
                                </p>
                              </div>
                              <Badge variant="outline" className="text-xs shrink-0">
                                {insight.confidence}% confidence
                              </Badge>
                            </div>
                            
                            {insight.recommendedAction && (
                              <div className="flex items-start gap-2 p-3 bg-muted/50 rounded-md">
                                <ChevronRight className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                                <p className="text-sm">{insight.recommendedAction}</p>
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-2">
                              {insight.relatedStudentIds?.length > 0 && (
                                <Badge variant="secondary" className="text-xs">
                                  <Users className="h-3 w-3 mr-1" />
                                  {insight.relatedStudentIds.length} student{insight.relatedStudentIds.length > 1 ? 's' : ''}
                                </Badge>
                              )}
                              
                              {insight.recommendedPlaybookId && !isLiteMode && (
                                <Badge variant="secondary" className="text-xs">
                                  <BookOpen className="h-3 w-3 mr-1" />
                                  Playbook available
                                </Badge>
                              )}
                              
                              <div className="flex-1" />
                              
                              {category !== 'wins' && (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => snoozeMutation.mutate(insight.id)}
                                    disabled={snoozeMutation.isPending}
                                    data-testid={`button-snooze-${insight.id}`}
                                  >
                                    <Clock className="h-4 w-4 mr-1" />
                                    Snooze
                                  </Button>
                                  <Button
                                    variant="default"
                                    size="sm"
                                    onClick={() => resolveMutation.mutate(insight.id)}
                                    disabled={resolveMutation.isPending}
                                    data-testid={`button-resolve-${insight.id}`}
                                  >
                                    <CheckCircle2 className="h-4 w-4 mr-1" />
                                    Done
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}
