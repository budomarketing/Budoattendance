import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Inbox, CheckCircle2, Eye, ExternalLink, Calendar, Clock, ArrowLeft } from "lucide-react";
import { myTrainingApi, type TrainingAssignmentWithItem } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function TrainingInbox() {
  const { toast } = useToast();
  const [assignments, setAssignments] = useState<TrainingAssignmentWithItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    fetchAssignments();
  }, []);

  const fetchAssignments = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await myTrainingApi.getAll();
      setAssignments(data);
    } catch (err: any) {
      setError(err.message || "Failed to load training");
    } finally {
      setLoading(false);
    }
  };

  const handleMarkViewed = async (assignmentId: string) => {
    setActionLoading(assignmentId);
    try {
      const updated = await myTrainingApi.markViewed(assignmentId);
      setAssignments(prev => prev.map(a => a.id === assignmentId ? { ...a, ...updated } : a));
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to mark as viewed",
        variant: "destructive",
      });
    } finally {
      setActionLoading(null);
    }
  };

  const handleMarkCompleted = async (assignmentId: string) => {
    setActionLoading(assignmentId);
    try {
      const updated = await myTrainingApi.markCompleted(assignmentId);
      setAssignments(prev => prev.map(a => a.id === assignmentId ? { ...a, ...updated } : a));
      toast({
        title: "Training completed",
        description: "Well done!",
      });
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to mark as completed",
        variant: "destructive",
      });
    } finally {
      setActionLoading(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-500">Completed</Badge>;
      case 'viewed':
        return <Badge className="bg-blue-500">Viewed</Badge>;
      case 'assigned':
        return <Badge variant="secondary">New</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getTitle = (assignment: TrainingAssignmentWithItem) => {
    if (assignment.customTitle) return assignment.customTitle;
    if (assignment.trainingItem) return assignment.trainingItem.title;
    return "Training Assignment";
  };

  const getContentUrl = (assignment: TrainingAssignmentWithItem) => {
    return assignment.trainingItem?.contentUrl || null;
  };

  const isDueSoon = (dueDate: string | null) => {
    if (!dueDate) return false;
    const due = new Date(dueDate);
    const now = new Date();
    const daysUntilDue = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return daysUntilDue <= 3 && daysUntilDue >= 0;
  };

  const isOverdue = (dueDate: string | null) => {
    if (!dueDate) return false;
    return new Date(dueDate) < new Date();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-red-500 mb-4">{error}</p>
            <Button onClick={fetchAssignments} variant="outline">Try Again</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const pendingAssignments = assignments.filter(a => a.status !== 'completed');
  const completedAssignments = assignments.filter(a => a.status === 'completed');

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
          <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-page-title">
            <Inbox className="w-6 h-6" />
            Training Inbox
          </h1>
        </div>
        <p className="text-muted-foreground mt-1">Your assigned training materials</p>
      </div>

      {assignments.length === 0 ? (
        <Card data-testid="card-empty-state">
          <CardContent className="py-12 text-center">
            <Inbox className="w-12 h-12 mx-auto mb-4 opacity-20" />
            <p className="text-muted-foreground">No training assigned yet.</p>
            <p className="text-sm text-muted-foreground mt-1">Check back later for new assignments.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {pendingAssignments.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold mb-3">To Do ({pendingAssignments.length})</h2>
              <div className="space-y-3">
                {pendingAssignments.map((assignment) => (
                  <Card
                    key={assignment.id}
                    className={`transition-colors ${assignment.status === 'assigned' ? 'border-primary/50 bg-primary/5' : ''}`}
                    data-testid={`card-assignment-${assignment.id}`}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-medium" data-testid={`text-title-${assignment.id}`}>
                              {getTitle(assignment)}
                            </h3>
                            {getStatusBadge(assignment.status)}
                          </div>
                          
                          {assignment.customMessage && (
                            <p className="text-sm text-muted-foreground mb-2" data-testid={`text-message-${assignment.id}`}>
                              {assignment.customMessage}
                            </p>
                          )}
                          
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            {assignment.assignedAt && (
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                Assigned: {new Date(assignment.assignedAt).toLocaleDateString()}
                              </span>
                            )}
                            {assignment.dueDate && (
                              <span className={`flex items-center gap-1 ${isOverdue(assignment.dueDate) ? 'text-red-500 font-medium' : isDueSoon(assignment.dueDate) ? 'text-amber-500 font-medium' : ''}`}>
                                <Clock className="w-3 h-3" />
                                Due: {new Date(assignment.dueDate).toLocaleDateString()}
                                {isOverdue(assignment.dueDate) && ' (Overdue)'}
                              </span>
                            )}
                          </div>
                        </div>
                        
                        <div className="flex flex-col gap-2">
                          {assignment.status === 'assigned' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleMarkViewed(assignment.id)}
                              disabled={actionLoading === assignment.id}
                              data-testid={`button-view-${assignment.id}`}
                            >
                              {actionLoading === assignment.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <>
                                  <Eye className="w-4 h-4 mr-1" />
                                  View
                                </>
                              )}
                            </Button>
                          )}
                          
                          {getContentUrl(assignment) && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const url = getContentUrl(assignment);
                                if (url) window.open(url, '_blank');
                                if (assignment.status === 'assigned') {
                                  handleMarkViewed(assignment.id);
                                }
                              }}
                              data-testid={`button-open-content-${assignment.id}`}
                            >
                              <ExternalLink className="w-4 h-4 mr-1" />
                              Open
                            </Button>
                          )}
                          
                          {assignment.status !== 'completed' && (
                            <Button
                              size="sm"
                              onClick={() => handleMarkCompleted(assignment.id)}
                              disabled={actionLoading === assignment.id}
                              data-testid={`button-complete-${assignment.id}`}
                            >
                              {actionLoading === assignment.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <>
                                  <CheckCircle2 className="w-4 h-4 mr-1" />
                                  Complete
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {completedAssignments.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold mb-3 text-muted-foreground">
                Completed ({completedAssignments.length})
              </h2>
              <div className="space-y-2">
                {completedAssignments.map((assignment) => (
                  <Card
                    key={assignment.id}
                    className="opacity-60"
                    data-testid={`card-assignment-${assignment.id}`}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-green-500" />
                          <span className="font-medium" data-testid={`text-title-${assignment.id}`}>
                            {getTitle(assignment)}
                          </span>
                          {getStatusBadge(assignment.status)}
                        </div>
                        {assignment.completedAt && (
                          <span className="text-xs text-muted-foreground">
                            Completed: {new Date(assignment.completedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
