import Layout from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useStore } from "@/lib/store";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Plus, Loader2, Trash2, CheckCircle2, Search, PoundSterling, AlertCircle } from "lucide-react";
import type { CashPayment } from "@shared/schema";

type StatusFilter = "all" | "pending" | "paid";

export default function CashPayments() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { students } = useStore();

  const { data: payments = [], isLoading } = useQuery<CashPayment[]>({
    queryKey: ["/api/cash-payments"],
  });

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addStudentIds, setAddStudentIds] = useState<Set<string>>(new Set());
  const [addAmount, setAddAmount] = useState("");
  const [addDueDate, setAddDueDate] = useState(new Date().toISOString().split("T")[0]);
  const [addNotes, setAddNotes] = useState("");
  const [addStudentSearch, setAddStudentSearch] = useState("");

  const studentMap = useMemo(() => {
    const m = new Map<string, { name: string; photoUrl?: string | null }>();
    students.forEach(s => m.set(s.id, { name: `${s.firstName} ${s.lastName}`, photoUrl: s.photoUrl }));
    return m;
  }, [students]);

  const filteredPayments = useMemo(() => {
    return payments.filter(p => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (search) {
        const name = studentMap.get(p.studentId)?.name?.toLowerCase() || "";
        if (!name.includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [payments, statusFilter, search, studentMap]);

  const totals = useMemo(() => {
    const pendingCents = payments.filter(p => p.status === "pending").reduce((s, p) => s + p.amountCents, 0);
    const paidCents = payments.filter(p => p.status === "paid").reduce((s, p) => s + p.amountCents, 0);
    const overdue = payments.filter(p => p.status === "pending" && p.dueDate < new Date().toISOString().split("T")[0]).length;
    return { pendingCents, paidCents, pendingCount: payments.filter(p => p.status === "pending").length, overdue };
  }, [payments]);

  const fmtMoney = (cents: number) => `£${(cents / 100).toFixed(2)}`;

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredPayments.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredPayments.map(p => p.id)));
    }
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/cash-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          studentIds: Array.from(addStudentIds),
          amountCents: Math.round(parseFloat(addAmount) * 100),
          dueDate: addDueDate,
          notes: addNotes || undefined,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: `${data.created} payment${data.created !== 1 ? "s" : ""} added` });
      qc.invalidateQueries({ queryKey: ["/api/cash-payments"] });
      setIsAddOpen(false);
      setAddStudentIds(new Set());
      setAddAmount("");
      setAddNotes("");
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const bulkPaidMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/cash-payments/bulk-mark-paid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: `Marked ${data.updated} payment${data.updated !== 1 ? "s" : ""} paid` });
      qc.invalidateQueries({ queryKey: ["/api/cash-payments"] });
      setSelectedIds(new Set());
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/cash-payments/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: `Deleted ${data.deleted} payment${data.deleted !== 1 ? "s" : ""}` });
      qc.invalidateQueries({ queryKey: ["/api/cash-payments"] });
      setSelectedIds(new Set());
    },
    onError: (e: any) => toast({ title: "Failed", description: e?.message, variant: "destructive" }),
  });

  const markOnePaid = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/cash-payments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: "paid", paidDate: new Date().toISOString().split("T")[0] }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Payment marked as paid" });
      qc.invalidateQueries({ queryKey: ["/api/cash-payments"] });
    },
  });

  const markOneUnpaid = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/cash-payments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: "pending", paidDate: null }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Marked as unpaid" });
      qc.invalidateQueries({ queryKey: ["/api/cash-payments"] });
    },
  });

  const today = new Date().toISOString().split("T")[0];
  const filteredAddStudents = students.filter(s =>
    addStudentSearch === "" ||
    `${s.firstName} ${s.lastName}`.toLowerCase().includes(addStudentSearch.toLowerCase())
  );

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <PoundSterling className="w-7 h-7" />
              Cash Payments
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Track cash payments from students and bulk mark as received
            </p>
          </div>
          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-cash-payment">
                <Plus className="w-4 h-4 mr-2" />
                Add Payment(s)
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Add Cash Payment</DialogTitle>
                <DialogDescription>
                  Create one or many payment records. Select multiple students to bulk-create payments with the same amount and due date.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="amount">Amount (£) *</Label>
                    <Input
                      id="amount"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="e.g. 50.00"
                      value={addAmount}
                      onChange={e => setAddAmount(e.target.value)}
                      data-testid="input-cash-amount"
                    />
                  </div>
                  <div>
                    <Label htmlFor="due-date">Due Date *</Label>
                    <Input
                      id="due-date"
                      type="date"
                      value={addDueDate}
                      onChange={e => setAddDueDate(e.target.value)}
                      data-testid="input-cash-due-date"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="notes">Notes (optional)</Label>
                  <Textarea
                    id="notes"
                    placeholder="e.g. April monthly fee"
                    value={addNotes}
                    onChange={e => setAddNotes(e.target.value)}
                    rows={2}
                    data-testid="input-cash-notes"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Students ({addStudentIds.size} selected)</Label>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setAddStudentIds(new Set(filteredAddStudents.map(s => s.id)))}
                        data-testid="button-select-all-students"
                      >
                        Select all
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setAddStudentIds(new Set())}
                        data-testid="button-clear-students"
                      >
                        Clear
                      </Button>
                    </div>
                  </div>
                  <Input
                    placeholder="Search students..."
                    value={addStudentSearch}
                    onChange={e => setAddStudentSearch(e.target.value)}
                    className="mb-2"
                    data-testid="input-search-students"
                  />
                  <div className="border rounded-md max-h-64 overflow-y-auto p-2 space-y-1">
                    {filteredAddStudents.length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-4">No students</p>
                    )}
                    {filteredAddStudents.map(s => {
                      const checked = addStudentIds.has(s.id);
                      return (
                        <div key={s.id} className="flex items-center gap-2 p-1 hover:bg-muted/50 rounded">
                          <Checkbox
                            id={`add-${s.id}`}
                            checked={checked}
                            onCheckedChange={() => {
                              setAddStudentIds(prev => {
                                const n = new Set(prev);
                                if (n.has(s.id)) n.delete(s.id); else n.add(s.id);
                                return n;
                              });
                            }}
                            data-testid={`checkbox-add-student-${s.id}`}
                          />
                          <Label htmlFor={`add-${s.id}`} className="cursor-pointer flex-1 text-sm">
                            {s.firstName} {s.lastName}
                          </Label>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsAddOpen(false)} disabled={createMutation.isPending}>Cancel</Button>
                <Button
                  onClick={() => createMutation.mutate()}
                  disabled={createMutation.isPending || addStudentIds.size === 0 || !addAmount || parseFloat(addAmount) <= 0 || !addDueDate}
                  data-testid="button-create-cash-payments"
                >
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                  Create {addStudentIds.size > 0 ? `${addStudentIds.size} ` : ""}Payment{addStudentIds.size !== 1 ? "s" : ""}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs uppercase text-muted-foreground tracking-wide">Pending</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="text-total-pending">{fmtMoney(totals.pendingCents)}</div>
              <p className="text-xs text-muted-foreground mt-1">{totals.pendingCount} payment{totals.pendingCount !== 1 ? "s" : ""}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs uppercase text-muted-foreground tracking-wide">Collected</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600" data-testid="text-total-paid">{fmtMoney(totals.paidCents)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs uppercase text-muted-foreground tracking-wide">Overdue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600 flex items-center gap-2" data-testid="text-overdue">
                {totals.overdue > 0 && <AlertCircle className="w-5 h-5" />}
                {totals.overdue}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs uppercase text-muted-foreground tracking-wide">Total Records</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{payments.length}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <Tabs value={statusFilter} onValueChange={(v) => { setStatusFilter(v as StatusFilter); setSelectedIds(new Set()); }}>
                <TabsList>
                  <TabsTrigger value="pending" data-testid="tab-pending">Pending</TabsTrigger>
                  <TabsTrigger value="paid" data-testid="tab-paid">Paid</TabsTrigger>
                  <TabsTrigger value="all" data-testid="tab-all">All</TabsTrigger>
                </TabsList>
              </Tabs>
              <div className="relative max-w-xs w-full">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by student..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-8"
                  data-testid="input-search-payments"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {selectedIds.size > 0 && (
              <div className="flex flex-wrap items-center gap-3 p-3 mb-4 rounded-lg border bg-primary/5 border-primary/20">
                <CheckCircle2 className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium">{selectedIds.size} selected</span>
                <div className="flex-1" />
                <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>Clear</Button>
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => bulkPaidMutation.mutate()}
                  disabled={bulkPaidMutation.isPending}
                  data-testid="button-bulk-mark-paid"
                >
                  {bulkPaidMutation.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-1" />}
                  Mark {selectedIds.size} as Paid
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    if (confirm(`Delete ${selectedIds.size} payment record${selectedIds.size !== 1 ? "s" : ""}?`)) {
                      bulkDeleteMutation.mutate();
                    }
                  }}
                  disabled={bulkDeleteMutation.isPending}
                  data-testid="button-bulk-delete-payments"
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  Delete
                </Button>
              </div>
            )}

            {isLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">
                        <Checkbox
                          checked={filteredPayments.length > 0 && selectedIds.size === filteredPayments.length}
                          onCheckedChange={toggleSelectAll}
                          data-testid="checkbox-select-all-payments"
                        />
                      </TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden md:table-cell">Notes</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPayments.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                          No {statusFilter === "all" ? "" : statusFilter} payments
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredPayments.map(p => {
                        const student = studentMap.get(p.studentId);
                        const overdue = p.status === "pending" && p.dueDate < today;
                        return (
                          <TableRow key={p.id} data-testid={`row-payment-${p.id}`}>
                            <TableCell>
                              <Checkbox
                                checked={selectedIds.has(p.id)}
                                onCheckedChange={() => toggleSelect(p.id)}
                                data-testid={`checkbox-payment-${p.id}`}
                              />
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Avatar className="h-7 w-7">
                                  <AvatarImage src={student?.photoUrl || undefined} />
                                  <AvatarFallback className="text-xs">{student?.name?.[0] || "?"}</AvatarFallback>
                                </Avatar>
                                <span className="font-medium" data-testid={`text-student-${p.id}`}>{student?.name || "Unknown"}</span>
                              </div>
                            </TableCell>
                            <TableCell className="font-mono">{fmtMoney(p.amountCents)}</TableCell>
                            <TableCell className={overdue ? "text-red-600 font-semibold" : ""}>{p.dueDate}</TableCell>
                            <TableCell>
                              {p.status === "paid" ? (
                                <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Paid {p.paidDate ? `· ${p.paidDate}` : ""}</Badge>
                              ) : overdue ? (
                                <Badge variant="destructive">Overdue</Badge>
                              ) : (
                                <Badge variant="secondary">Pending</Badge>
                              )}
                            </TableCell>
                            <TableCell className="hidden md:table-cell text-sm text-muted-foreground max-w-xs truncate">{p.notes || "—"}</TableCell>
                            <TableCell className="text-right">
                              {p.status === "pending" ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => markOnePaid.mutate(p.id)}
                                  disabled={markOnePaid.isPending}
                                  data-testid={`button-mark-paid-${p.id}`}
                                >
                                  <CheckCircle2 className="w-4 h-4 mr-1" />
                                  Mark Paid
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => markOneUnpaid.mutate(p.id)}
                                  disabled={markOneUnpaid.isPending}
                                  data-testid={`button-mark-unpaid-${p.id}`}
                                >
                                  Undo
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
