import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, parseISO, isWithinInterval, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, addMonths, subMonths } from "date-fns";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { usePermissions } from "@/hooks/use-permissions";
import { apiRequest } from "@/lib/queryClient";
import {
  ArrowLeft,
  Calendar,
  Plus,
  Check,
  X,
  Clock,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Palmtree,
  Stethoscope,
  User,
  HelpCircle,
  CalendarDays
} from "lucide-react";

interface LeaveRequest {
  id: string;
  staffMemberId: string;
  staffName: string;
  type: string;
  startDate: string;
  endDate: string;
  reason: string | null;
  status: string;
  approvedBy: string | null;
  approvedAt: string | null;
  notes: string | null;
  createdAt: string;
}

interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
}

const leaveTypeConfig: Record<string, { icon: typeof Palmtree; label: string; color: string }> = {
  holiday: { icon: Palmtree, label: "Holiday", color: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300" },
  sick: { icon: Stethoscope, label: "Sick Leave", color: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300" },
  personal: { icon: User, label: "Personal", color: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300" },
  other: { icon: HelpCircle, label: "Other", color: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300" },
};

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Pending", variant: "secondary" },
  approved: { label: "Approved", variant: "default" },
  rejected: { label: "Rejected", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "outline" },
};

export default function StaffLeave() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newRequest, setNewRequest] = useState({
    staffMemberId: "",
    type: "holiday",
    startDate: format(new Date(), "yyyy-MM-dd"),
    endDate: format(new Date(), "yyyy-MM-dd"),
    reason: "",
  });

  const { data: leaveRequests = [], isLoading } = useQuery<LeaveRequest[]>({
    queryKey: ["/api/leave-requests"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/leave-requests");
      return res.json();
    },
  });

  const { data: staff = [] } = useQuery<StaffMember[]>({
    queryKey: ["/api/staff"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/staff");
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof newRequest) => {
      const res = await apiRequest("POST", "/api/leave-requests", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-requests"] });
      setIsCreateOpen(false);
      setNewRequest({
        staffMemberId: "",
        type: "holiday",
        startDate: format(new Date(), "yyyy-MM-dd"),
        endDate: format(new Date(), "yyyy-MM-dd"),
        reason: "",
      });
      toast({ title: "Leave request created", description: "The request has been submitted for approval." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create leave request.", variant: "destructive" });
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/leave-requests/${id}/approve`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-requests"] });
      toast({ title: "Request approved", description: "The leave request has been approved." });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes?: string }) => {
      const res = await apiRequest("POST", `/api/leave-requests/${id}/reject`, { notes });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-requests"] });
      toast({ title: "Request rejected", description: "The leave request has been rejected." });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/leave-requests/${id}/cancel`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-requests"] });
      queryClient.invalidateQueries({ queryKey: ["leave-requests-active-today"] });
      queryClient.invalidateQueries({ queryKey: ["leave-requests-upcoming"] });
      toast({ title: "Leave cancelled", description: "The leave has been cancelled." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to cancel leave.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/leave-requests/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-requests"] });
      toast({ title: "Request deleted", description: "The leave request has been removed." });
    },
  });

  const pendingRequests = leaveRequests.filter(r => r.status === "pending");
  const approvedRequests = leaveRequests.filter(r => r.status === "approved");
  const rejectedRequests = leaveRequests.filter(r => r.status === "rejected");

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

  const getLeaveForDay = (date: Date) => {
    return approvedRequests.filter(r => {
      const start = parseISO(r.startDate);
      const end = parseISO(r.endDate);
      if (start > end) return false;
      return isWithinInterval(date, { start, end }) || isSameDay(date, start) || isSameDay(date, end);
    });
  };

  const handleCreate = () => {
    if (!newRequest.staffMemberId) {
      toast({ title: "Error", description: "Please select a staff member.", variant: "destructive" });
      return;
    }
    if (newRequest.startDate > newRequest.endDate) {
      toast({ title: "Error", description: "End date must be on or after start date.", variant: "destructive" });
      return;
    }
    createMutation.mutate(newRequest);
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back">
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight" data-testid="heading-staff-leave">
                Staff Leave
              </h1>
            </div>
            <p className="text-muted-foreground">
              Manage holidays, sick leave, and time off requests
            </p>
          </div>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-new-leave-request">
                <Plus className="h-4 w-4 mr-2" />
                New Request
              </Button>
            </DialogTrigger>
            <DialogContent className="w-[95vw] sm:max-w-md">
              <DialogHeader>
                <DialogTitle>New Leave Request</DialogTitle>
                <DialogDescription>Submit a new leave request for approval.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Staff Member</Label>
                  <Select value={newRequest.staffMemberId} onValueChange={v => setNewRequest({ ...newRequest, staffMemberId: v })}>
                    <SelectTrigger data-testid="select-staff-member">
                      <SelectValue placeholder="Select staff member" />
                    </SelectTrigger>
                    <SelectContent>
                      {staff.map(s => (
                        <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Leave Type</Label>
                  <Select value={newRequest.type} onValueChange={v => setNewRequest({ ...newRequest, type: v })}>
                    <SelectTrigger data-testid="select-leave-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="holiday">Holiday</SelectItem>
                      <SelectItem value="sick">Sick Leave</SelectItem>
                      <SelectItem value="personal">Personal</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Start Date</Label>
                    <Input
                      type="date"
                      value={newRequest.startDate}
                      onChange={e => setNewRequest({ ...newRequest, startDate: e.target.value })}
                      data-testid="input-start-date"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>End Date</Label>
                    <Input
                      type="date"
                      value={newRequest.endDate}
                      onChange={e => setNewRequest({ ...newRequest, endDate: e.target.value })}
                      data-testid="input-end-date"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Reason (optional)</Label>
                  <Textarea
                    value={newRequest.reason}
                    onChange={e => setNewRequest({ ...newRequest, reason: e.target.value })}
                    placeholder="Add any notes about this request..."
                    data-testid="input-reason"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
                <Button onClick={handleCreate} disabled={createMutation.isPending} data-testid="button-submit-request">
                  {createMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Submit Request
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Tabs defaultValue="calendar" className="space-y-4">
          <TabsList className="w-full sm:w-auto flex">
            <TabsTrigger value="calendar" data-testid="tab-calendar" className="flex-1 sm:flex-initial">
              <CalendarDays className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Calendar</span>
            </TabsTrigger>
            <TabsTrigger value="active" data-testid="tab-active" className="flex-1 sm:flex-initial">
              <Check className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Active</span>
              {approvedRequests.length > 0 && (
                <Badge variant="default" className="ml-1 sm:ml-2">{approvedRequests.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="pending" data-testid="tab-pending" className="flex-1 sm:flex-initial">
              <Clock className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Pending</span>
              {pendingRequests.length > 0 && (
                <Badge variant="secondary" className="ml-1 sm:ml-2">{pendingRequests.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="all" data-testid="tab-all" className="flex-1 sm:flex-initial">
              <span className="hidden sm:inline">All Requests</span>
              <span className="sm:hidden">All</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="calendar" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5" />
                    {format(currentMonth, "MMMM yyyy")}
                  </CardTitle>
                  <div className="flex gap-2">
                    <Button variant="outline" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-7 gap-0.5 sm:gap-1 mb-2">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(day => (
                    <div key={day} className="text-center text-xs sm:text-sm font-medium text-muted-foreground py-1 sm:py-2">{day.charAt(0)}<span className="hidden sm:inline">{day.slice(1)}</span></div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
                  {Array.from({ length: (monthStart.getDay() + 6) % 7 }).map((_, i) => (
                    <div key={`empty-${i}`} className="h-14 sm:h-24" />
                  ))}
                  {daysInMonth.map(day => {
                    const dayLeave = getLeaveForDay(day);
                    const isToday = isSameDay(day, new Date());
                    return (
                      <div
                        key={day.toISOString()}
                        className={`h-14 sm:h-24 border rounded-lg p-0.5 sm:p-1 ${isToday ? "border-primary bg-primary/5" : "border-border"}`}
                      >
                        <div className={`text-xs sm:text-sm font-medium ${isToday ? "text-primary" : ""}`}>{format(day, "d")}</div>
                        <div className="space-y-0.5 overflow-y-auto max-h-8 sm:max-h-16">
                          {dayLeave.slice(0, 2).map(leave => {
                            const config = leaveTypeConfig[leave.type] || leaveTypeConfig.other;
                            return (
                              <div key={leave.id} className={`text-[10px] sm:text-xs px-0.5 sm:px-1 py-0.5 rounded truncate ${config.color}`}>
                                {leave.staffName.split(" ")[0]}
                              </div>
                            );
                          })}
                          {dayLeave.length > 2 && (
                            <div className="text-[10px] sm:text-xs text-muted-foreground">+{dayLeave.length - 2}</div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="active" className="space-y-4">
            {isLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
            ) : approvedRequests.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                  <CalendarDays className="h-12 w-12 mb-4" />
                  <h2 className="text-xl font-semibold mb-2">No Active Leave</h2>
                  <p>There are no approved leave requests at the moment.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {approvedRequests.map(request => {
                  const config = leaveTypeConfig[request.type] || leaveTypeConfig.other;
                  const Icon = config.icon;
                  const todayStr = format(new Date(), "yyyy-MM-dd");
                  const isCurrentlyActive = request.startDate <= todayStr && request.endDate >= todayStr;
                  const isFuture = request.startDate > todayStr;
                  return (
                    <Card key={request.id} className={isCurrentlyActive ? "border-orange-300 bg-orange-50/30" : ""} data-testid={`active-leave-${request.id}`}>
                      <CardContent className="pt-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-start gap-4">
                            <div className={`p-3 rounded-lg ${config.color}`}>
                              <Icon className="h-6 w-6" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold">{request.staffName}</h3>
                                {isCurrentlyActive && <Badge variant="outline" className="border-orange-300 text-orange-600">Currently Off</Badge>}
                                {isFuture && <Badge variant="outline" className="border-blue-300 text-blue-600">Upcoming</Badge>}
                              </div>
                              <p className="text-sm text-muted-foreground">
                                {format(parseISO(request.startDate), "d MMM yyyy")} — {format(parseISO(request.endDate), "d MMM yyyy")}
                              </p>
                              <Badge className={config.color}>{config.label}</Badge>
                              {request.reason && (
                                <p className="text-sm mt-2 text-muted-foreground">{request.reason}</p>
                              )}
                            </div>
                          </div>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => cancelMutation.mutate(request.id)}
                            disabled={cancelMutation.isPending}
                            data-testid={`button-cancel-active-${request.id}`}
                          >
                            <X className="h-4 w-4 mr-1" />
                            Cancel Leave
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="pending" className="space-y-4">
            {isLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
            ) : pendingRequests.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                  <Check className="h-12 w-12 mb-4 text-green-500" />
                  <h2 className="text-xl font-semibold mb-2">All Clear</h2>
                  <p>No pending leave requests to review.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {pendingRequests.map(request => {
                  const config = leaveTypeConfig[request.type] || leaveTypeConfig.other;
                  const Icon = config.icon;
                  return (
                    <Card key={request.id} data-testid={`leave-request-${request.id}`}>
                      <CardContent className="pt-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-start gap-4">
                            <div className={`p-3 rounded-lg ${config.color}`}>
                              <Icon className="h-6 w-6" />
                            </div>
                            <div>
                              <h3 className="font-semibold">{request.staffName}</h3>
                              <p className="text-sm text-muted-foreground">
                                {format(parseISO(request.startDate), "d MMM yyyy")} - {format(parseISO(request.endDate), "d MMM yyyy")}
                              </p>
                              <Badge className={config.color}>{config.label}</Badge>
                              {request.reason && (
                                <p className="text-sm mt-2 text-muted-foreground">{request.reason}</p>
                              )}
                            </div>
                          </div>
                          {can("leave.approve") && (
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => rejectMutation.mutate({ id: request.id })}
                                disabled={rejectMutation.isPending}
                                data-testid={`button-reject-${request.id}`}
                              >
                                <X className="h-4 w-4 mr-1" />
                                Reject
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => approveMutation.mutate(request.id)}
                                disabled={approveMutation.isPending}
                                data-testid={`button-approve-${request.id}`}
                              >
                                <Check className="h-4 w-4 mr-1" />
                                Approve
                              </Button>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="all" className="space-y-4">
            {isLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
            ) : leaveRequests.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                  <CalendarDays className="h-12 w-12 mb-4" />
                  <h2 className="text-xl font-semibold mb-2">No Leave Requests</h2>
                  <p>No leave requests have been submitted yet.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {leaveRequests.map(request => {
                  const config = leaveTypeConfig[request.type] || leaveTypeConfig.other;
                  const Icon = config.icon;
                  const status = statusConfig[request.status] || statusConfig.pending;
                  return (
                    <Card key={request.id} data-testid={`leave-request-${request.id}`}>
                      <CardContent className="pt-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-start gap-4">
                            <div className={`p-3 rounded-lg ${config.color}`}>
                              <Icon className="h-6 w-6" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold">{request.staffName}</h3>
                                <Badge variant={status.variant}>{status.label}</Badge>
                              </div>
                              <p className="text-sm text-muted-foreground">
                                {format(parseISO(request.startDate), "d MMM yyyy")} - {format(parseISO(request.endDate), "d MMM yyyy")}
                              </p>
                              <Badge className={config.color}>{config.label}</Badge>
                              {request.reason && (
                                <p className="text-sm mt-2 text-muted-foreground">{request.reason}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-2 shrink-0">
                            {request.status === "approved" && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-destructive hover:text-destructive border-destructive/30 hover:bg-destructive/10"
                                onClick={() => cancelMutation.mutate(request.id)}
                                disabled={cancelMutation.isPending}
                                data-testid={`button-cancel-${request.id}`}
                              >
                                <X className="h-4 w-4 mr-1" />
                                Cancel Leave
                              </Button>
                            )}
                            {request.status === "pending" && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => deleteMutation.mutate(request.id)}
                                data-testid={`button-delete-${request.id}`}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
