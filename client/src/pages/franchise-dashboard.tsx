import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Building2,
  Clock,
  Users,
  PoundSterling,
  Send,
  Loader2,
  Ban,
  PlayCircle,
  XCircle,
  Network,
  UserMinus,
} from "lucide-react";

interface FranchiseGroup {
  id: string;
  name: string;
  hqMonthlyFee: number;
  franchiseeMonthlyFee: number;
  ownerShare: number;
}

interface FranchiseMember {
  id: string;
  schoolName: string | null;
  inviteEmail: string;
  status: "active" | "pending" | "suspended" | "removed";
  studentCount: number;
  joinedAt: string | null;
  inviteCode: string | null;
}

interface FranchiseStats {
  totalSchools: number;
  pendingInvites: number;
  totalStudents: number;
  estimatedMonthlyRevenue: number;
}

interface FranchiseDashboardData {
  group: FranchiseGroup;
  members: FranchiseMember[];
  stats: FranchiseStats;
}

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; className: string }> = {
  active: { label: "Active", variant: "default", className: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 border-green-200" },
  pending: { label: "Pending", variant: "secondary", className: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200" },
  suspended: { label: "Suspended", variant: "destructive", className: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 border-red-200" },
  removed: { label: "Removed", variant: "outline", className: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300 border-gray-200" },
};

function formatPence(pence: number): string {
  return `£${(pence / 100).toFixed(2)}`;
}

export default function FranchiseDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteSchoolName, setInviteSchoolName] = useState("");

  const { data: franchiseStatus, isLoading: statusLoading } = useQuery<{ enabled: boolean }>({
    queryKey: ["franchise-status"],
    queryFn: () => fetch("/api/franchise/status").then(r => r.json()),
  });

  const { data, isLoading, isError } = useQuery<FranchiseDashboardData>({
    queryKey: ["franchise-dashboard"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/franchise/dashboard");
      if (!res.ok) throw new Error("Failed to load franchise dashboard");
      return res.json();
    },
    enabled: franchiseStatus?.enabled === true,
  });

  if (statusLoading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  if (!franchiseStatus?.enabled) {
    return (
      <Layout>
        <div className="min-h-screen flex flex-col items-center justify-center text-center px-4">
          <Network className="w-16 h-16 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold mb-2">Franchise Not Enabled</h2>
          <p className="text-muted-foreground">This feature is not enabled for your account. Please contact your platform administrator.</p>
        </div>
      </Layout>
    );
  }

  const inviteMutation = useMutation({
    mutationFn: async (payload: { email: string; schoolName?: string }) => {
      const res = await apiRequest("POST", "/api/franchise/invite", payload);
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Failed to send invite" }));
        throw new Error(err.message || "Failed to send invite");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["franchise-dashboard"] });
      setInviteEmail("");
      setInviteSchoolName("");
      toast({ title: "Invite Sent", description: "The franchise invite has been sent successfully." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await apiRequest("PATCH", `/api/franchise/members/${id}/status`, { status });
      if (!res.ok) throw new Error("Failed to update status");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["franchise-dashboard"] });
      toast({ title: "Status Updated", description: "Member status has been updated." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update member status.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/franchise/members/${id}`);
      if (!res.ok) throw new Error("Failed to remove member");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["franchise-dashboard"] });
      toast({ title: "Member Removed", description: "The member has been removed from the network." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove member.", variant: "destructive" });
    },
  });

  const releaseMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/franchise/members/${id}/release`);
      if (!res.ok) throw new Error("Failed to release member");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["franchise-dashboard"] });
      toast({ title: "School Released", description: "The school has been released to independent. They keep their access and data, and will pay directly." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to release member.", variant: "destructive" });
    },
  });

  const handleSendInvite = () => {
    if (!inviteEmail.trim()) {
      toast({ title: "Email Required", description: "Please enter an email address.", variant: "destructive" });
      return;
    }
    inviteMutation.mutate({
      email: inviteEmail.trim(),
      schoolName: inviteSchoolName.trim() || undefined,
    });
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  if (isError || !data) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <Card>
            <CardContent className="pt-6">
              <p className="text-center text-muted-foreground" data-testid="text-franchise-error">
                Unable to load franchise dashboard. Please ensure franchise mode is enabled for your school.
              </p>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  const { group, members, stats } = data;
  const activeMembers = members.filter((m) => m.status === "active");

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center gap-3 flex-wrap">
          <Network className="h-8 w-8 text-blue-500" />
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold" data-testid="heading-franchise-dashboard">
              Franchise Dashboard
            </h1>
            <p className="text-muted-foreground">
              Manage your franchise network — {group.name}
            </p>
          </div>
        </div>

        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Schools in Network</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="stat-total-schools">{stats.totalSchools}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Invites</CardTitle>
              <Clock className={`h-4 w-4 ${stats.pendingInvites > 0 ? "text-amber-500" : "text-muted-foreground"}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${stats.pendingInvites > 0 ? "text-amber-600" : ""}`} data-testid="stat-pending-invites">
                {stats.pendingInvites}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="stat-total-students">{stats.totalStudents}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Monthly Revenue Share</CardTitle>
              <PoundSterling className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600" data-testid="stat-monthly-revenue">
                {formatPence(stats.estimatedMonthlyRevenue)}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="border-dashed">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{group.name} — Pricing Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-6 text-sm">
              <div data-testid="text-hq-fee">
                <span className="text-muted-foreground">HQ Fee:</span>{" "}
                <span className="font-semibold">{formatPence(group.hqMonthlyFee)}/mo</span>
              </div>
              <div data-testid="text-per-school-fee">
                <span className="text-muted-foreground">Per School:</span>{" "}
                <span className="font-semibold">{formatPence(group.franchiseeMonthlyFee)}/mo</span>
              </div>
              <div data-testid="text-owner-share">
                <span className="text-muted-foreground">Your Share:</span>{" "}
                <span className="font-semibold text-green-600">{formatPence(group.ownerShare)}/school/mo</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invite a School</CardTitle>
            <CardDescription>Send an invite to add a new school to your franchise network.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <Label htmlFor="invite-email" className="sr-only">Email</Label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="Email address *"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  data-testid="input-invite-email"
                />
              </div>
              <div className="flex-1">
                <Label htmlFor="invite-school-name" className="sr-only">School Name</Label>
                <Input
                  id="invite-school-name"
                  type="text"
                  placeholder="School name (optional)"
                  value={inviteSchoolName}
                  onChange={(e) => setInviteSchoolName(e.target.value)}
                  data-testid="input-invite-school-name"
                />
              </div>
              <Button
                onClick={handleSendInvite}
                disabled={inviteMutation.isPending}
                data-testid="button-send-invite"
              >
                {inviteMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Send className="h-4 w-4 mr-2" />
                )}
                Send Invite
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Network Schools</CardTitle>
            <CardDescription>All schools and pending invites in your franchise network.</CardDescription>
          </CardHeader>
          <CardContent>
            {members.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8" data-testid="text-no-members">
                No schools in your network yet. Send an invite above to get started.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>School Name</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden sm:table-cell">Students</TableHead>
                      <TableHead className="hidden md:table-cell">Joined</TableHead>
                      <TableHead className="hidden md:table-cell">Invite Code</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {members.map((member) => {
                      const config = statusConfig[member.status] || statusConfig.removed;
                      return (
                        <TableRow key={member.id} data-testid={`row-member-${member.id}`}>
                          <TableCell className="font-medium">
                            {member.status === "pending" && !member.schoolName
                              ? member.inviteEmail
                              : member.schoolName || member.inviteEmail}
                          </TableCell>
                          <TableCell>
                            <Badge className={config.className} data-testid={`badge-status-${member.id}`}>
                              {config.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell" data-testid={`text-student-count-${member.id}`}>
                            {member.studentCount}
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            {member.joinedAt
                              ? new Date(member.joinedAt).toLocaleDateString("en-GB")
                              : "—"}
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            {member.status === "pending" && member.inviteCode ? (
                              <code className="text-xs bg-muted px-2 py-1 rounded" data-testid={`text-invite-code-${member.id}`}>
                                {member.inviteCode}
                              </code>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              {member.status === "active" && (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => statusMutation.mutate({ id: member.id, status: "suspended" })}
                                    disabled={statusMutation.isPending}
                                    data-testid={`button-suspend-${member.id}`}
                                  >
                                    <Ban className="h-4 w-4 mr-1" />
                                    Suspend
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-amber-600 hover:text-amber-700"
                                    onClick={() => {
                                      if (confirm("Release this school to independent? They will keep all their data and access, but will need to pay us directly. This cannot be undone.")) {
                                        releaseMutation.mutate(member.id);
                                      }
                                    }}
                                    disabled={releaseMutation.isPending}
                                    data-testid={`button-release-${member.id}`}
                                  >
                                    <UserMinus className="h-4 w-4 mr-1" />
                                    Release
                                  </Button>
                                </>
                              )}
                              {member.status === "suspended" && (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => statusMutation.mutate({ id: member.id, status: "active" })}
                                    disabled={statusMutation.isPending}
                                    data-testid={`button-reactivate-${member.id}`}
                                  >
                                    <PlayCircle className="h-4 w-4 mr-1" />
                                    Reactivate
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-amber-600 hover:text-amber-700"
                                    onClick={() => {
                                      if (confirm("Release this school to independent? They will keep all their data and access, but will need to pay us directly. This cannot be undone.")) {
                                        releaseMutation.mutate(member.id);
                                      }
                                    }}
                                    disabled={releaseMutation.isPending}
                                    data-testid={`button-release-${member.id}`}
                                  >
                                    <UserMinus className="h-4 w-4 mr-1" />
                                    Release
                                  </Button>
                                </>
                              )}
                              {member.status === "pending" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive"
                                  onClick={() => deleteMutation.mutate(member.id)}
                                  disabled={deleteMutation.isPending}
                                  data-testid={`button-cancel-${member.id}`}
                                >
                                  <XCircle className="h-4 w-4 mr-1" />
                                  Cancel
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Revenue Breakdown</CardTitle>
            <CardDescription>Estimated monthly revenue share per active school.</CardDescription>
          </CardHeader>
          <CardContent>
            {activeMembers.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4" data-testid="text-no-revenue">
                No active schools yet.
              </p>
            ) : (
              <div className="space-y-3">
                {activeMembers.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between py-2 border-b last:border-0"
                    data-testid={`row-revenue-${member.id}`}
                  >
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium text-sm">{member.schoolName || member.inviteEmail}</span>
                    </div>
                    <span className="text-sm font-semibold text-green-600">
                      {formatPence(group.ownerShare)}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-3 border-t-2">
                  <span className="font-bold text-sm">Total Estimated Revenue</span>
                  <span className="font-bold text-green-600" data-testid="text-total-revenue">
                    {formatPence(stats.estimatedMonthlyRevenue)}
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}