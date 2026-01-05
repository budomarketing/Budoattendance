import { useQuery } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { 
  AlertTriangle, 
  BookOpen,
  ChevronDown,
  ChevronRight,
  Users,
  TrendingUp,
  UserCheck,
  Loader2,
  MessageSquare,
  ListCheck
} from "lucide-react";
import { useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface PlaybookStep {
  order: number;
  title: string;
  description: string;
  action: string;
}

interface SuggestedMessage {
  title: string;
  message: string;
}

interface OosPlaybook {
  id: string;
  title: string;
  category: string;
  description: string | null;
  steps: string;
  suggestedMessages: string;
  isSystemPlaybook: number;
  isActive: number;
  createdAt: string;
}

interface OosSettings {
  oosEnabled: number;
  oosLevel: 'lite' | 'full';
}

const categoryIcons: Record<string, React.ElementType> = {
  retention: Users,
  progression: TrendingUp,
  conversion: UserCheck,
  instructor: Users,
  general: BookOpen,
};

const categoryColors: Record<string, string> = {
  retention: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  progression: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  conversion: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  instructor: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  general: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300",
};

export default function OwnerPlaybooks() {
  const [expandedPlaybook, setExpandedPlaybook] = useState<string | null>(null);

  const { data: settings } = useQuery<OosSettings>({
    queryKey: ["/api/oos/settings"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/oos/settings");
      return res.json();
    },
  });

  const { data: playbooks = [], isLoading } = useQuery<OosPlaybook[]>({
    queryKey: ["/api/oos/playbooks"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/oos/playbooks");
      if (!res.ok) {
        if (res.status === 403) {
          throw new Error("OOS not enabled");
        }
        throw new Error("Failed to fetch playbooks");
      }
      return res.json();
    },
    enabled: settings?.oosEnabled === 1 && settings?.oosLevel === 'full',
    retry: false,
  });

  if (settings?.oosEnabled !== 1) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-muted-foreground">
          <AlertTriangle className="w-12 h-12 mb-4" />
          <h2 className="text-xl font-semibold mb-2">Playbooks Not Available</h2>
          <p>The Owner Operating System is not enabled for your account.</p>
        </div>
      </Layout>
    );
  }

  if (settings?.oosLevel === 'lite') {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-muted-foreground">
          <BookOpen className="w-12 h-12 mb-4" />
          <h2 className="text-xl font-semibold mb-2">Upgrade to Full OOS</h2>
          <p className="text-center max-w-md">
            Playbooks are available in the full version of the Owner Operating System.
            Contact support to upgrade your account.
          </p>
        </div>
      </Layout>
    );
  }

  const parseSteps = (stepsJson: string): PlaybookStep[] => {
    try {
      return JSON.parse(stepsJson);
    } catch {
      return [];
    }
  };

  const parseMessages = (messagesJson: string): SuggestedMessage[] => {
    try {
      return JSON.parse(messagesJson);
    } catch {
      return [];
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">
            Playbooks
          </h1>
          <p className="text-muted-foreground">
            Step-by-step guides for common school management situations
          </p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : playbooks.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <BookOpen className="w-12 h-12 mb-4" />
              <h2 className="text-xl font-semibold mb-2">No Playbooks Yet</h2>
              <p className="text-center max-w-md">
                Playbooks will appear here once they're created for your account.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {playbooks.map(playbook => {
              const CategoryIcon = categoryIcons[playbook.category] || BookOpen;
              const steps = parseSteps(playbook.steps);
              const messages = parseMessages(playbook.suggestedMessages);
              const isExpanded = expandedPlaybook === playbook.id;
              
              return (
                <Card key={playbook.id} data-testid={`playbook-${playbook.id}`}>
                  <Collapsible 
                    open={isExpanded} 
                    onOpenChange={() => setExpandedPlaybook(isExpanded ? null : playbook.id)}
                  >
                    <CollapsibleTrigger className="w-full">
                      <CardHeader className="hover:bg-muted/50 transition-colors">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-3">
                            <div className={`p-2 rounded-lg ${categoryColors[playbook.category] || categoryColors.general}`}>
                              <CategoryIcon className="h-5 w-5" />
                            </div>
                            <div className="text-left">
                              <CardTitle className="text-lg flex items-center gap-2">
                                {playbook.title}
                                {playbook.isSystemPlaybook === 1 && (
                                  <Badge variant="secondary" className="text-xs">
                                    Built-in
                                  </Badge>
                                )}
                              </CardTitle>
                              {playbook.description && (
                                <CardDescription className="mt-1">
                                  {playbook.description}
                                </CardDescription>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="capitalize">
                              {playbook.category}
                            </Badge>
                            {isExpanded ? (
                              <ChevronDown className="h-5 w-5 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="h-5 w-5 text-muted-foreground" />
                            )}
                          </div>
                        </div>
                      </CardHeader>
                    </CollapsibleTrigger>
                    
                    <CollapsibleContent>
                      <CardContent className="pt-0 space-y-6">
                        {steps.length > 0 && (
                          <div className="space-y-3">
                            <h4 className="font-medium flex items-center gap-2">
                              <ListCheck className="h-4 w-4" />
                              Steps
                            </h4>
                            <div className="space-y-3 pl-6">
                              {steps.map((step, index) => (
                                <div 
                                  key={index}
                                  className="relative pl-6 pb-3 border-l-2 border-muted last:pb-0"
                                >
                                  <div className="absolute -left-[9px] top-0 h-4 w-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
                                    {step.order}
                                  </div>
                                  <div className="space-y-1">
                                    <h5 className="font-medium">{step.title}</h5>
                                    <p className="text-sm text-muted-foreground">
                                      {step.description}
                                    </p>
                                    <p className="text-sm text-primary">
                                      Action: {step.action}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        
                        {messages.length > 0 && (
                          <div className="space-y-3">
                            <h4 className="font-medium flex items-center gap-2">
                              <MessageSquare className="h-4 w-4" />
                              Suggested Messages
                            </h4>
                            <div className="space-y-3">
                              {messages.map((msg, index) => (
                                <div 
                                  key={index}
                                  className="p-4 bg-muted/50 rounded-lg space-y-2"
                                >
                                  <div className="font-medium text-sm">{msg.title}</div>
                                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                                    {msg.message}
                                  </p>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      navigator.clipboard.writeText(msg.message);
                                    }}
                                  >
                                    Copy Message
                                  </Button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </CollapsibleContent>
                  </Collapsible>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}
