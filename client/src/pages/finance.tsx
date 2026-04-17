import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  locationsApi,
  financeCategoriesApi,
  financeTransactionsApi,
  financeRecurringApi,
  financeDashboardApi,
  financeTaxApi,
  type Location,
  type FinanceCategory,
  type FinanceTransaction,
  type FinanceRecurringRule,
  type FinanceDashboard,
  type TaxSummary,
} from "@/lib/api";
import { Plus, Edit, Trash2, TrendingUp, TrendingDown, PoundSterling, RefreshCw, Loader2, FileSpreadsheet, Calculator, CheckCircle2, AlertCircle, XCircle, CreditCard, Zap, Users, Target, Info, Lock, ArrowLeft, ExternalLink } from "lucide-react";

import { usePlanFeatures } from "@/hooks/use-plan-features";
import { Tooltip as UITooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { apiRequest } from "@/lib/queryClient";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer } from "recharts";

function formatGBP(cents: number): string {
  return `£${(cents / 100).toFixed(2)}`;
}

const CHART_COLOURS = [
  "#2563eb", "#16a34a", "#dc2626", "#f59e0b", "#8b5cf6",
  "#06b6d4", "#ec4899", "#84cc16", "#f97316", "#6366f1",
  "#14b8a6", "#e11d48", "#a855f7", "#0ea5e9", "#eab308",
];

function getMonthRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return {
    startDate: start.toISOString().split("T")[0],
    endDate: end.toISOString().split("T")[0],
  };
}

export default function Finance() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { hasFeature: hasPlanFeature } = usePlanFeatures();
  const isElite = hasPlanFeature("elite_bi");
  const [activeTab, setActiveTab] = useState("dashboard");

  const trackedLocked = useState<Set<string>>(() => new Set())[0];
  const trackLockedView = (featureName: string) => {
    if (isElite || trackedLocked.has(featureName)) return;
    trackedLocked.add(featureName);
    apiRequest("POST", "/api/finance/track-locked-feature", { featureName }).catch(() => {});
  };

  const defaultRange = getMonthRange();
  const [dashStartDate, setDashStartDate] = useState(defaultRange.startDate);
  const [dashEndDate, setDashEndDate] = useState(defaultRange.endDate);
  const [dashLocationId, setDashLocationId] = useState("all");

  const [txTypeFilter, setTxTypeFilter] = useState("all");
  const [txCategoryFilter, setTxCategoryFilter] = useState("all");
  const [txStartDate, setTxStartDate] = useState("");
  const [txEndDate, setTxEndDate] = useState("");

  const [showTxDialog, setShowTxDialog] = useState(false);
  const [editingTx, setEditingTx] = useState<FinanceTransaction | null>(null);
  const [txForm, setTxForm] = useState({ type: "income", categoryId: "", date: "", amount: "", description: "", vendor: "", notes: "", locationId: "", receiptRef: "" });

  const TAX_YEAR_PRESETS: Record<string, { label: string; getRange: (year: number) => { start: string; end: string } }> = {
    "jan-dec": { label: "January - December (US, Canada, China, France, Germany, etc.)", getRange: (y) => ({ start: `${y}-01-01`, end: `${y}-12-31` }) },
    "apr-mar-uk": { label: "6 April - 5 April (UK)", getRange: (y) => ({ start: `${y - 1}-04-06`, end: `${y}-04-05` }) },
    "apr-mar": { label: "1 April - 31 March (India, Japan, NZ)", getRange: (y) => ({ start: `${y - 1}-04-01`, end: `${y}-03-31` }) },
    "jul-jun": { label: "1 July - 30 June (Australia, Egypt, Pakistan)", getRange: (y) => ({ start: `${y - 1}-07-01`, end: `${y}-06-30` }) },
    "mar-feb": { label: "1 March - 28/29 February (South Africa)", getRange: (y) => {
      const isLeap = (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
      return { start: `${y - 1}-03-01`, end: `${y}-02-${isLeap ? "29" : "28"}` };
    }},
    "custom": { label: "Custom Date Range", getRange: () => ({ start: "", end: "" }) },
  };
  const currentYear = new Date().getFullYear();
  const [taxPreset, setTaxPreset] = useState("jan-dec");
  const [taxEndYear, setTaxEndYear] = useState(currentYear);
  const [customTaxStart, setCustomTaxStart] = useState("");
  const [customTaxEnd, setCustomTaxEnd] = useState("");

  const taxDates = useMemo(() => {
    if (taxPreset === "custom") return { start: customTaxStart, end: customTaxEnd };
    return TAX_YEAR_PRESETS[taxPreset].getRange(taxEndYear);
  }, [taxPreset, taxEndYear, customTaxStart, customTaxEnd]);

  const [showRecurringDialog, setShowRecurringDialog] = useState(false);
  const [editingRecurring, setEditingRecurring] = useState<FinanceRecurringRule | null>(null);
  const [recurringForm, setRecurringForm] = useState({ type: "income", categoryId: "", amountCents: "", description: "", vendor: "", frequency: "monthly", dayOfMonth: "", dayOfWeek: "", startDate: "", endDate: "", locationId: "", isActive: 1, nextRunDate: "" });

  const [showCategoryDialog, setShowCategoryDialog] = useState(false);
  const [editingCategory, setEditingCategory] = useState<FinanceCategory | null>(null);
  const [categoryForm, setCategoryForm] = useState({ type: "income", name: "" });
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: "transaction" | "recurring" | "category"; id: string; label: string } | null>(null);
  const [syncingProvider, setSyncingProvider] = useState<string | null>(null);
  const [subsStatusFilter, setSubsStatusFilter] = useState("all");
  const [showRevenueAtRisk, setShowRevenueAtRisk] = useState(false);
  const [mappingTxn, setMappingTxn] = useState<UnmappedTransaction | null>(null);
  const [mappingStudentSearch, setMappingStudentSearch] = useState("");
  const [mappingStudentId, setMappingStudentId] = useState<string>("");
  const [showSuggestions, setShowSuggestions] = useState<string | null>(null);

  type ProviderConnection = {
    id: string; userId: string; provider: string; isConnected: number;
    lastSyncedAt: string | null; syncStatus: string; lastError: string | null;
    syncIntervalHours: number;
  };
  type SubscriptionRecord = {
    id: string; userId: string; studentId: string | null; provider: string;
    providerSubscriptionId: string; providerCustomerId: string | null;
    status: string; amountCents: number; currency: string; interval: string;
    nextBillingDate: string | null; startDate: string; cancelledAt: string | null;
    needsMapping: number;
  };
  type MRRData = {
    mrrCents: number; activeSubscriptions: number; projectedNextMonthCents: number;
    failedPaymentsCount: number; failedPaymentsCents: number;
  };

  const { data: providerConnections = [] } = useQuery<ProviderConnection[]>({
    queryKey: ["/api/finance/provider-connections"],
    queryFn: async () => { const r = await apiRequest("GET", "/api/finance/provider-connections"); return r.json(); },
  });

  const { data: mrrData } = useQuery<MRRData>({
    queryKey: ["/api/finance/mrr"],
    queryFn: async () => { const r = await apiRequest("GET", "/api/finance/mrr"); return r.json(); },
  });

  const { data: allSubscriptions = [] } = useQuery<SubscriptionRecord[]>({
    queryKey: ["/api/finance/subscriptions"],
    queryFn: async () => { const r = await apiRequest("GET", "/api/finance/subscriptions"); return r.json(); },
  });

  type EliteBIMetrics = {
    payingMembers: number; mrrCents: number; revenuePerPayingMemberCents: number;
    totalIncome30dCents: number; totalExpenses30dCents: number; netProfit30dCents: number;
    profitMarginPercent: number; failedRevenue30dCents: number; failedRevenueImpactPercent: number;
    revenueGrowthPercent: number; breakEvenMembers: number; averageSubscriptionValueCents: number;
  };

  const { data: eliteBIData } = useQuery<EliteBIMetrics>({
    queryKey: ["/api/finance/elite-bi"],
    queryFn: async () => { const r = await apiRequest("GET", "/api/finance/elite-bi"); return r.json(); },
    enabled: isElite,
    retry: false,
  });

  type UnmappedTransaction = FinanceTransaction & {
    providerCustomerId?: string | null;
    providerSubscriptionId?: string | null;
    mappingStatus?: string;
    mappingReason?: string;
    studentId?: string | null;
  };
  type StudentSuggestion = { id: string; firstName: string; lastName: string; email: string; score: number; reason: string };
  type SimpleStudent = { id: string; firstName: string; lastName: string; email: string };

  const { data: unmappedCount = 0 } = useQuery<number>({
    queryKey: ["/api/finance/unmapped-count"],
    queryFn: async () => { const r = await apiRequest("GET", "/api/finance/unmapped-count"); const d = await r.json(); return d.count || 0; },
  });

  const { data: unmappedTransactions = [], isLoading: unmappedLoading } = useQuery<UnmappedTransaction[]>({
    queryKey: ["/api/finance/unmapped"],
    queryFn: async () => { const r = await apiRequest("GET", "/api/finance/unmapped"); return r.json(); },
    enabled: activeTab === "mapping",
  });

  const { data: allStudents = [] } = useQuery<SimpleStudent[]>({
    queryKey: ["/api/students"],
    queryFn: async () => { const r = await apiRequest("GET", "/api/students"); return r.json(); },
    enabled: activeTab === "mapping" || activeTab === "transactions",
  });

  const studentNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    allStudents.forEach(s => { map[s.id] = `${s.firstName} ${s.lastName}`; });
    return map;
  }, [allStudents]);

  const { data: suggestions = [], isLoading: suggestionsLoading } = useQuery<StudentSuggestion[]>({
    queryKey: ["/api/finance/transactions", showSuggestions, "suggestions"],
    queryFn: async () => {
      if (!showSuggestions) return [];
      const r = await apiRequest("GET", `/api/finance/transactions/${showSuggestions}/suggestions`);
      return r.json();
    },
    enabled: !!showSuggestions,
  });

  const mapTransactionMutation = useMutation({
    mutationFn: async ({ txnId, studentId }: { txnId: string; studentId: string }) => {
      await apiRequest("POST", `/api/finance/transactions/${txnId}/map`, { studentId });
    },
    onSuccess: () => {
      toast({ title: "Mapped", description: "Transaction mapped to student. Future payments from this customer will auto-map." });
      queryClient.invalidateQueries({ queryKey: ["/api/finance/unmapped"] });
      queryClient.invalidateQueries({ queryKey: ["/api/finance/unmapped-count"] });
      queryClient.invalidateQueries({ queryKey: ["/api/finance/transactions"] });
      setMappingTxn(null);
      setMappingStudentId("");
      setMappingStudentSearch("");
    },
    onError: (e: any) => { toast({ title: "Error", description: e.message || "Failed to map", variant: "destructive" }); },
  });

  type RevenueAtRiskStudent = {
    studentId: string; firstName: string; lastName: string; email: string;
    lastAttendance: string; daysSinceAttendance: number; estimatedMonthlyCents: number;
  };
  type RevenueAtRiskData = { totalAtRiskCents: number; atRiskCount: number; students: RevenueAtRiskStudent[] };

  const { data: revenueAtRisk } = useQuery<RevenueAtRiskData>({
    queryKey: ["/api/finance/revenue-at-risk"],
    queryFn: async () => { const r = await apiRequest("GET", "/api/finance/revenue-at-risk"); return r.json(); },
    enabled: isElite,
  });

  const { data: uncategorisedCount = 0 } = useQuery<number>({
    queryKey: ["/api/finance/uncategorised-count"],
    queryFn: async () => { const r = await apiRequest("GET", "/api/finance/uncategorised-count"); const d = await r.json(); return d.count || 0; },
  });

  const { data: categoryLabels = {} } = useQuery<Record<string, string>>({
    queryKey: ["/api/finance/category-labels"],
    queryFn: async () => { const r = await apiRequest("GET", "/api/finance/category-labels"); return r.json(); },
  });

  const setCategoryMutation = useMutation({
    mutationFn: async ({ txnId, category }: { txnId: string; category: string }) => {
      await apiRequest("PATCH", `/api/finance/transactions/${txnId}/category`, { category });
    },
    onSuccess: () => {
      toast({ title: "Category Updated", description: "Transaction category has been updated." });
      queryClient.invalidateQueries({ queryKey: ["/api/finance/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/finance/uncategorised-count"] });
      queryClient.invalidateQueries({ queryKey: ["/api/finance/revenue-at-risk"] });
    },
    onError: (e: any) => { toast({ title: "Error", description: e.message || "Failed to set category", variant: "destructive" }); },
  });

  const backfillMutation = useMutation({
    mutationFn: async () => {
      const r = await apiRequest("POST", "/api/finance/backfill-categories");
      return r.json();
    },
    onSuccess: (data: any) => {
      toast({ title: "Backfill Complete", description: `${data.categorized || 0} transactions categorised.` });
      queryClient.invalidateQueries({ queryKey: ["/api/finance/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/finance/uncategorised-count"] });
    },
    onError: (e: any) => { toast({ title: "Error", description: e.message || "Failed to backfill", variant: "destructive" }); },
  });

  const gocardlessBackfillMutation = useMutation({
    mutationFn: async () => {
      const r = await apiRequest("POST", "/api/finance/gocardless/backfill-students");
      return r.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "GoCardless mapping updated",
        description: data.message || `Mapped ${data.mapped || 0} payment(s) to students.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/finance/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/finance/unmapped"] });
      queryClient.invalidateQueries({ queryKey: ["/api/finance/unmapped-count"] });
    },
    onError: (e: any) => { toast({ title: "Error", description: e.message || "Failed to backfill GoCardless mapping", variant: "destructive" }); },
  });

  const filteredMappingStudents = useMemo(() => {
    if (!mappingStudentSearch) return allStudents.slice(0, 20);
    const search = mappingStudentSearch.toLowerCase();
    return allStudents.filter(s =>
      `${s.firstName} ${s.lastName}`.toLowerCase().includes(search) ||
      s.email.toLowerCase().includes(search)
    ).slice(0, 20);
  }, [allStudents, mappingStudentSearch]);

  const { data: locations = [] } = useQuery<Location[]>({ queryKey: ["/api/locations"], queryFn: locationsApi.getAll });
  const { data: categories = [] } = useQuery<FinanceCategory[]>({ queryKey: ["/api/finance/categories"], queryFn: financeCategoriesApi.getAll });

  const dashFilters = useMemo(() => ({
    startDate: dashStartDate,
    endDate: dashEndDate,
    ...(dashLocationId !== "all" ? { locationId: dashLocationId } : {}),
  }), [dashStartDate, dashEndDate, dashLocationId]);

  const { data: dashboard } = useQuery<FinanceDashboard>({
    queryKey: ["/api/finance/dashboard", dashFilters],
    queryFn: () => financeDashboardApi.getSummary(dashFilters),
  });

  const txFilters = useMemo(() => ({
    ...(txTypeFilter !== "all" ? { type: txTypeFilter } : {}),
    ...(txCategoryFilter !== "all" ? { categoryId: txCategoryFilter } : {}),
    ...(txStartDate ? { startDate: txStartDate } : {}),
    ...(txEndDate ? { endDate: txEndDate } : {}),
  }), [txTypeFilter, txCategoryFilter, txStartDate, txEndDate]);

  const { data: transactions = [] } = useQuery<FinanceTransaction[]>({
    queryKey: ["/api/finance/transactions", txFilters],
    queryFn: () => financeTransactionsApi.getAll(txFilters),
  });

  const { data: recurringRules = [] } = useQuery<FinanceRecurringRule[]>({
    queryKey: ["/api/finance/recurring"],
    queryFn: financeRecurringApi.getAll,
  });

  const { data: taxSummary } = useQuery<TaxSummary>({
    queryKey: ["/api/finance/tax-summary", taxDates.start, taxDates.end],
    queryFn: () => financeTaxApi.getSummary(taxDates.start, taxDates.end),
    enabled: !!taxDates.start && !!taxDates.end,
  });

  const activeCategories = useMemo(() => categories.filter(c => c.isArchived === 0), [categories]);
  const getCategoryName = (id: string) => categories.find(c => c.id === id)?.name || "Unknown";

  const pieChartData = useMemo(() => {
    if (!dashboard?.categoryBreakdown) return [];
    return Object.entries(dashboard.categoryBreakdown).map(([name, data]) => ({
      name,
      value: data.total / 100,
      type: data.type,
    }));
  }, [dashboard]);

  const dailyChartData = useMemo(() => {
    if (!transactions || transactions.length === 0) return [];
    const grouped: Record<string, { date: string; income: number; expenses: number }> = {};
    for (const tx of transactions) {
      if (!grouped[tx.date]) {
        grouped[tx.date] = { date: tx.date, income: 0, expenses: 0 };
      }
      if (tx.type === "income") {
        grouped[tx.date].income += tx.amountCents / 100;
      } else {
        grouped[tx.date].expenses += tx.amountCents / 100;
      }
    }
    return Object.values(grouped).sort((a, b) => a.date.localeCompare(b.date)).map(d => ({
      ...d,
      date: new Date(d.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
    }));
  }, [transactions]);
  const getLocationName = (id: string | null | undefined) => {
    if (!id) return "—";
    return locations.find(l => l.id === id)?.name || "—";
  };

  // Transaction mutations
  const createTxMutation = useMutation({
    mutationFn: (data: Parameters<typeof financeTransactionsApi.create>[0]) => financeTransactionsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/finance/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/finance/dashboard"] });
      setShowTxDialog(false);
      setEditingTx(null);
      toast({ title: "Success", description: "Transaction created" });
    },
    onError: () => toast({ title: "Error", description: "Failed to create transaction", variant: "destructive" }),
  });

  const updateTxMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Parameters<typeof financeTransactionsApi.update>[1] }) => financeTransactionsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/finance/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/finance/dashboard"] });
      setShowTxDialog(false);
      setEditingTx(null);
      toast({ title: "Success", description: "Transaction updated" });
    },
    onError: () => toast({ title: "Error", description: "Failed to update transaction", variant: "destructive" }),
  });

  const deleteTxMutation = useMutation({
    mutationFn: (id: string) => financeTransactionsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/finance/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/finance/dashboard"] });
      toast({ title: "Success", description: "Transaction deleted" });
    },
    onError: () => toast({ title: "Error", description: "Failed to delete transaction", variant: "destructive" }),
  });

  // Recurring mutations
  const createRecurringMutation = useMutation({
    mutationFn: (data: Parameters<typeof financeRecurringApi.create>[0]) => financeRecurringApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/finance/recurring"] });
      setShowRecurringDialog(false);
      setEditingRecurring(null);
      toast({ title: "Success", description: "Recurring rule created" });
    },
    onError: () => toast({ title: "Error", description: "Failed to create recurring rule", variant: "destructive" }),
  });

  const updateRecurringMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Parameters<typeof financeRecurringApi.update>[1] }) => financeRecurringApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/finance/recurring"] });
      setShowRecurringDialog(false);
      setEditingRecurring(null);
      toast({ title: "Success", description: "Recurring rule updated" });
    },
    onError: () => toast({ title: "Error", description: "Failed to update recurring rule", variant: "destructive" }),
  });

  const deleteRecurringMutation = useMutation({
    mutationFn: (id: string) => financeRecurringApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/finance/recurring"] });
      toast({ title: "Success", description: "Recurring rule deleted" });
    },
    onError: () => toast({ title: "Error", description: "Failed to delete recurring rule", variant: "destructive" }),
  });

  // Category mutations
  const createCategoryMutation = useMutation({
    mutationFn: (data: { type: string; name: string }) => financeCategoriesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/finance/categories"] });
      setShowCategoryDialog(false);
      setEditingCategory(null);
      toast({ title: "Success", description: "Category created" });
    },
    onError: () => toast({ title: "Error", description: "Failed to create category", variant: "destructive" }),
  });

  const updateCategoryMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<{ name: string; type: string }> }) => financeCategoriesApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/finance/categories"] });
      setShowCategoryDialog(false);
      setEditingCategory(null);
      toast({ title: "Success", description: "Category updated" });
    },
    onError: () => toast({ title: "Error", description: "Failed to update category", variant: "destructive" }),
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id: string) => financeCategoriesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/finance/categories"] });
      toast({ title: "Success", description: "Category archived" });
    },
    onError: () => toast({ title: "Error", description: "Failed to archive category", variant: "destructive" }),
  });

  // Transaction dialog handlers
  const openAddTx = () => {
    setEditingTx(null);
    setTxForm({ type: "income", categoryId: "", date: new Date().toISOString().split("T")[0], amount: "", description: "", vendor: "", notes: "", locationId: "", receiptRef: "" });
    setShowTxDialog(true);
  };

  const openEditTx = (tx: FinanceTransaction) => {
    setEditingTx(tx);
    setTxForm({
      type: tx.type,
      categoryId: tx.categoryId,
      date: tx.date,
      amount: (tx.amountCents / 100).toFixed(2),
      description: tx.description,
      vendor: tx.vendor || "",
      notes: tx.notes || "",
      locationId: tx.locationId || "",
      receiptRef: tx.receiptRef || "",
    });
    setShowTxDialog(true);
  };

  const handleSaveTx = () => {
    if (!txForm.categoryId || !txForm.date || !txForm.amount || !txForm.description) return;
    const amountCents = Math.round(parseFloat(txForm.amount) * 100);
    if (isNaN(amountCents) || amountCents <= 0) return;

    const payload = {
      type: txForm.type,
      categoryId: txForm.categoryId,
      date: txForm.date,
      amountCents,
      description: txForm.description,
      vendor: txForm.vendor || null,
      notes: txForm.notes || null,
      receiptRef: txForm.receiptRef || null,
      locationId: txForm.locationId || null,
      isRecurringInstance: 0,
      recurringRuleId: null,
    };

    if (editingTx) {
      updateTxMutation.mutate({ id: editingTx.id, data: payload });
    } else {
      createTxMutation.mutate(payload);
    }
  };

  // Recurring dialog handlers
  const openAddRecurring = () => {
    setEditingRecurring(null);
    setRecurringForm({ type: "income", categoryId: "", amountCents: "", description: "", vendor: "", frequency: "monthly", dayOfMonth: "", dayOfWeek: "", startDate: new Date().toISOString().split("T")[0], endDate: "", locationId: "", isActive: 1, nextRunDate: "" });
    setShowRecurringDialog(true);
  };

  const openEditRecurring = (rule: FinanceRecurringRule) => {
    setEditingRecurring(rule);
    setRecurringForm({
      type: rule.type,
      categoryId: rule.categoryId,
      amountCents: (rule.amountCents / 100).toFixed(2),
      description: rule.description,
      vendor: rule.vendor || "",
      frequency: rule.frequency,
      dayOfMonth: rule.dayOfMonth?.toString() || "",
      dayOfWeek: rule.dayOfWeek?.toString() || "",
      startDate: rule.startDate,
      endDate: rule.endDate || "",
      locationId: rule.locationId || "",
      isActive: rule.isActive,
      nextRunDate: rule.nextRunDate,
    });
    setShowRecurringDialog(true);
  };

  const handleSaveRecurring = () => {
    if (!recurringForm.categoryId || !recurringForm.amountCents || !recurringForm.description || !recurringForm.startDate) return;
    const amountCents = Math.round(parseFloat(recurringForm.amountCents) * 100);
    if (isNaN(amountCents) || amountCents <= 0) return;

    const payload = {
      type: recurringForm.type,
      categoryId: recurringForm.categoryId,
      amountCents,
      description: recurringForm.description,
      vendor: recurringForm.vendor || null,
      notes: null,
      frequency: recurringForm.frequency,
      dayOfMonth: recurringForm.dayOfMonth ? parseInt(recurringForm.dayOfMonth) : null,
      dayOfWeek: recurringForm.dayOfWeek ? parseInt(recurringForm.dayOfWeek) : null,
      startDate: recurringForm.startDate,
      endDate: recurringForm.endDate || null,
      locationId: recurringForm.locationId || null,
      isActive: recurringForm.isActive,
      nextRunDate: recurringForm.nextRunDate || recurringForm.startDate,
    };

    if (editingRecurring) {
      updateRecurringMutation.mutate({ id: editingRecurring.id, data: payload });
    } else {
      createRecurringMutation.mutate(payload);
    }
  };

  // Category dialog handlers
  const openAddCategory = () => {
    setEditingCategory(null);
    setCategoryForm({ type: "income", name: "" });
    setShowCategoryDialog(true);
  };

  const openEditCategory = (cat: FinanceCategory) => {
    setEditingCategory(cat);
    setCategoryForm({ type: cat.type, name: cat.name });
    setShowCategoryDialog(true);
  };

  const handleSaveCategory = () => {
    if (!categoryForm.name) return;
    if (editingCategory) {
      updateCategoryMutation.mutate({ id: editingCategory.id, data: categoryForm });
    } else {
      createCategoryMutation.mutate(categoryForm);
    }
  };

  const filteredCategoriesForTxForm = activeCategories.filter(c => c.type === txForm.type);
  const filteredCategoriesForRecurringForm = activeCategories.filter(c => c.type === recurringForm.type);

  const incomeCategories = activeCategories.filter(c => c.type === "income");
  const expenseCategories = activeCategories.filter(c => c.type === "expense");

  return (
    <Layout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
            <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight" data-testid="text-finance-title">Finance</h1>
          </div>
          <p className="text-muted-foreground">Manage income, expenses, and financial reporting</p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            queryClient.invalidateQueries({ queryKey: ["/api/finance/dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["/api/finance/transactions"] });
            queryClient.invalidateQueries({ queryKey: ["/api/finance/recurring"] });
            queryClient.invalidateQueries({ queryKey: ["/api/finance/categories"] });
            queryClient.invalidateQueries({ queryKey: ["/api/finance/mrr"] });
            queryClient.invalidateQueries({ queryKey: ["/api/finance/subscriptions"] });
            queryClient.invalidateQueries({ queryKey: ["/api/finance/provider-connections"] });
            toast({ title: "Refreshed", description: "Finance data has been refreshed." });
          }}
          data-testid="button-refresh-finance"
        >
          <RefreshCw className="w-4 h-4" /><span className="hidden sm:inline ml-2">Refresh</span>
        </Button>
      </div>

      {providerConnections.length > 0 && (
        <div className="flex flex-wrap gap-3 mb-4">
          {providerConnections.map((conn) => {
            const statusIcon = conn.syncStatus === "OK"
              ? <CheckCircle2 className="w-4 h-4 text-green-500" />
              : conn.syncStatus === "WARN"
              ? <AlertCircle className="w-4 h-4 text-amber-500" />
              : <XCircle className="w-4 h-4 text-red-500" />;
            const lastSync = conn.lastSyncedAt
              ? (() => {
                  const diff = Date.now() - new Date(conn.lastSyncedAt).getTime();
                  const mins = Math.floor(diff / 60000);
                  if (mins < 60) return `${mins}m ago`;
                  const hrs = Math.floor(mins / 60);
                  if (hrs < 24) return `${hrs}h ago`;
                  return `${Math.floor(hrs / 24)}d ago`;
                })()
              : "Never";

            return (
              <div key={conn.id} className="flex items-center gap-2 px-3 py-2 bg-muted/50 rounded-lg border" data-testid={`provider-status-${conn.provider}`}>
                {statusIcon}
                <span className="text-sm font-medium capitalize">{conn.provider}</span>
                <span className="text-xs text-muted-foreground">{lastSync}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2"
                  disabled={syncingProvider === conn.provider}
                  onClick={async () => {
                    setSyncingProvider(conn.provider);
                    try {
                      const r = await apiRequest("POST", `/api/finance/provider-connections/${conn.provider}/sync`);
                      const result = await r.json();
                      queryClient.invalidateQueries({ queryKey: ["/api/finance/provider-connections"] });
                      queryClient.invalidateQueries({ queryKey: ["/api/finance/dashboard"] });
                      queryClient.invalidateQueries({ queryKey: ["/api/finance/transactions"] });
                      queryClient.invalidateQueries({ queryKey: ["/api/finance/mrr"] });
                      queryClient.invalidateQueries({ queryKey: ["/api/finance/subscriptions"] });
                      toast({ title: `${conn.provider} Sync Complete`, description: result.message });
                    } catch (error: any) {
                      toast({ title: "Sync Failed", description: error.message || `Could not sync ${conn.provider}`, variant: "destructive" });
                    } finally {
                      setSyncingProvider(null);
                    }
                  }}
                  data-testid={`button-sync-${conn.provider}`}
                >
                  {syncingProvider === conn.provider ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                </Button>
                {conn.lastError && (
                  <span className="text-xs text-red-500 max-w-[150px] truncate" title={conn.lastError}>{conn.lastError}</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-4 flex-wrap">
          <TabsTrigger value="dashboard" data-testid="tab-dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="transactions" data-testid="tab-transactions">Transactions</TabsTrigger>
          <TabsTrigger value="subscriptions" data-testid="tab-subscriptions">Subscriptions</TabsTrigger>
          <TabsTrigger value="tax-year" data-testid="tab-tax-year">Tax Year</TabsTrigger>
          <TabsTrigger value="recurring" data-testid="tab-recurring">Recurring</TabsTrigger>
          <TabsTrigger value="categories" data-testid="tab-categories">Categories</TabsTrigger>
          <TabsTrigger value="mapping" data-testid="tab-mapping" className="relative">
            Mapping
            {unmappedCount > 0 && (
              <Badge variant="destructive" className="ml-1.5 h-5 min-w-[20px] px-1 text-[10px]" data-testid="badge-unmapped-count">{unmappedCount}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Dashboard Tab */}
        <TabsContent value="dashboard">
          <div className="flex flex-col md:flex-row gap-3 mb-6">
            <div className="flex flex-wrap items-center gap-2">
              <Label>From</Label>
              <Input type="date" value={dashStartDate} onChange={e => setDashStartDate(e.target.value)} className="w-full sm:w-[160px]" data-testid="input-dash-start-date" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Label>To</Label>
              <Input type="date" value={dashEndDate} onChange={e => setDashEndDate(e.target.value)} className="w-full sm:w-[160px]" data-testid="input-dash-end-date" />
            </div>
            <Select value={dashLocationId} onValueChange={setDashLocationId}>
              <SelectTrigger className="w-full sm:w-[200px]" data-testid="select-dash-location">
                <SelectValue placeholder="All Locations" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Locations</SelectItem>
                {locations.map(l => (
                  <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Income</p>
                    <p className="text-2xl font-bold text-green-600" data-testid="text-total-income">{formatGBP(dashboard?.totalIncome ?? 0)}</p>
                  </div>
                  <TrendingUp className="w-8 h-8 text-green-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Expenses</p>
                    <p className="text-2xl font-bold text-red-600" data-testid="text-total-expenses">{formatGBP(dashboard?.totalExpenses ?? 0)}</p>
                  </div>
                  <TrendingDown className="w-8 h-8 text-red-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Net Profit</p>
                    <p className={`text-2xl font-bold ${(dashboard?.netProfit ?? 0) >= 0 ? "text-green-600" : "text-red-600"}`} data-testid="text-net-profit">{formatGBP(dashboard?.netProfit ?? 0)}</p>
                  </div>
                  <PoundSterling className="w-8 h-8 text-muted-foreground opacity-50" />
                </div>
              </CardContent>
            </Card>
          </div>

          {unmappedCount > 0 && (
            <div
              className="flex items-center gap-3 p-3 mb-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-950/50 transition-colors"
              data-testid="banner-unmapped-payments"
            >
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
              <div
                className="flex-1 cursor-pointer"
                onClick={() => setActiveTab("mapping")}
              >
                <span className="text-sm font-medium text-amber-800 dark:text-amber-200">
                  {unmappedCount} payment{unmappedCount !== 1 ? "s" : ""} need student mapping
                </span>
                <span className="text-xs text-amber-600 dark:text-amber-400 ml-2">Click to open Mapping Inbox</span>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={gocardlessBackfillMutation.isPending}
                onClick={(e) => { e.stopPropagation(); gocardlessBackfillMutation.mutate(); }}
                data-testid="button-gocardless-backfill"
              >
                {gocardlessBackfillMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                ) : null}
                Auto-link GoCardless
              </Button>
            </div>
          )}

          {uncategorisedCount > 0 && (
            <div
              className="flex items-center gap-3 p-3 mb-4 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg cursor-pointer hover:bg-blue-100 dark:hover:bg-blue-950/50 transition-colors"
              onClick={() => backfillMutation.mutate()}
              data-testid="banner-uncategorised"
            >
              <Target className="w-5 h-5 text-blue-600 flex-shrink-0" />
              <div className="flex-1">
                <span className="text-sm font-medium text-blue-800 dark:text-blue-200">
                  {uncategorisedCount} transaction{uncategorisedCount !== 1 ? "s" : ""} uncategorised
                </span>
                <span className="text-xs text-blue-600 dark:text-blue-400 ml-2">
                  {backfillMutation.isPending ? "Categorising..." : "Click to auto-categorise"}
                </span>
              </div>
              {backfillMutation.isPending && <Loader2 className="w-4 h-4 animate-spin text-blue-600" />}
            </div>
          )}

          {isElite && revenueAtRisk && revenueAtRisk.atRiskCount > 0 && (
            <div
              className="flex items-center gap-3 p-3 mb-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg cursor-pointer hover:bg-red-100 dark:hover:bg-red-950/50 transition-colors"
              onClick={() => setShowRevenueAtRisk(true)}
              data-testid="banner-revenue-at-risk"
            >
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
              <div className="flex-1">
                <span className="text-sm font-medium text-red-800 dark:text-red-200">
                  Revenue at Risk: {formatGBP(revenueAtRisk.totalAtRiskCents)}/mo
                </span>
                <span className="text-xs text-red-600 dark:text-red-400 ml-2">
                  {revenueAtRisk.atRiskCount} student{revenueAtRisk.atRiskCount !== 1 ? "s" : ""} absent 14+ days — Click to view
                </span>
              </div>
            </div>
          )}

          {!isElite && (
            <div
              className="flex items-center gap-3 p-3 mb-4 bg-gray-100 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 rounded-lg cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors"
              onClick={() => trackLockedView("revenue_at_risk")}
              data-testid="banner-revenue-at-risk-locked"
            >
              <Lock className="w-5 h-5 text-gray-400 flex-shrink-0" />
              <div className="flex-1">
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                  Revenue at Risk
                </span>
                <span className="text-xs text-gray-400 dark:text-gray-500 ml-2">Elite Business Intelligence Feature</span>
              </div>
              <Badge className="bg-purple-600 text-white border-0 text-xs">Upgrade to Elite</Badge>
            </div>
          )}

          {mrrData && providerConnections.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              {isElite ? (
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Monthly Recurring Revenue</p>
                        <p className="text-2xl font-bold text-blue-600" data-testid="text-mrr">{formatGBP(mrrData.mrrCents)}</p>
                        <p className="text-xs text-muted-foreground">{mrrData.activeSubscriptions} active subscription{mrrData.activeSubscriptions !== 1 ? "s" : ""}</p>
                      </div>
                      <CreditCard className="w-8 h-8 text-blue-500 opacity-50" />
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card className="relative overflow-hidden" onMouseEnter={() => trackLockedView("mrr")} data-testid="card-mrr-locked">
                  <CardContent className="p-6 blur-sm select-none pointer-events-none">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Monthly Recurring Revenue</p>
                        <p className="text-2xl font-bold text-blue-600">£—</p>
                        <p className="text-xs text-muted-foreground">— active subscriptions</p>
                      </div>
                      <CreditCard className="w-8 h-8 text-blue-500 opacity-50" />
                    </div>
                  </CardContent>
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/60 backdrop-blur-[1px]">
                    <Lock className="w-5 h-5 text-purple-500 mb-1" />
                    <p className="text-xs font-medium text-purple-700 dark:text-purple-400">Elite Feature</p>
                  </div>
                </Card>
              )}
              {isElite ? (
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Projected Next Month</p>
                        <p className="text-2xl font-bold text-purple-600" data-testid="text-projected">{formatGBP(mrrData.projectedNextMonthCents)}</p>
                        <p className="text-xs text-muted-foreground">Based on active subscriptions</p>
                      </div>
                      <Zap className="w-8 h-8 text-purple-500 opacity-50" />
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card className="relative overflow-hidden" onMouseEnter={() => trackLockedView("projected_revenue")} data-testid="card-projected-locked">
                  <CardContent className="p-6 blur-sm select-none pointer-events-none">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Projected Next Month</p>
                        <p className="text-2xl font-bold text-purple-600">£—</p>
                        <p className="text-xs text-muted-foreground">Based on active subscriptions</p>
                      </div>
                      <Zap className="w-8 h-8 text-purple-500 opacity-50" />
                    </div>
                  </CardContent>
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/60 backdrop-blur-[1px]">
                    <Lock className="w-5 h-5 text-purple-500 mb-1" />
                    <p className="text-xs font-medium text-purple-700 dark:text-purple-400">Elite Feature</p>
                  </div>
                </Card>
              )}
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Failed Payments (This Month)</p>
                      <p className={`text-2xl font-bold ${mrrData.failedPaymentsCount > 0 ? "text-red-600" : "text-green-600"}`} data-testid="text-failed-payments">
                        {mrrData.failedPaymentsCount > 0 ? `${mrrData.failedPaymentsCount} (${formatGBP(mrrData.failedPaymentsCents)})` : "None"}
                      </p>
                      <p className="text-xs text-muted-foreground">{mrrData.failedPaymentsCount > 0 ? "Outstanding this month" : "All payments collected"}</p>
                    </div>
                    <AlertCircle className={`w-8 h-8 ${mrrData.failedPaymentsCount > 0 ? "text-red-500" : "text-green-500"} opacity-50`} />
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Income vs Expenses</CardTitle>
              </CardHeader>
              <CardContent>
                {dailyChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={dailyChartData} data-testid="chart-income-expenses">
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `£${v}`} />
                      <RechartsTooltip formatter={(value: number) => `£${value.toFixed(2)}`} />
                      <Legend />
                      <Bar dataKey="income" name="Income" fill="#16a34a" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expenses" name="Expenses" fill="#dc2626" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-center text-muted-foreground py-8">No transaction data for the selected period.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Category Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                {pieChartData.length > 0 ? (
                  <div className="flex flex-col items-center">
                    <ResponsiveContainer width="100%" height={280}>
                      <PieChart data-testid="chart-category-pie">
                        <Pie
                          data={pieChartData}
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          innerRadius={50}
                          paddingAngle={2}
                          dataKey="value"
                          nameKey="name"
                          label={({ name }) => name}
                          labelLine={true}
                        >
                          {pieChartData.map((_, i) => (
                            <Cell key={`cell-${i}`} fill={CHART_COLOURS[i % CHART_COLOURS.length]} />
                          ))}
                        </Pie>
                        <RechartsTooltip formatter={(value: number) => `£${value.toFixed(2)}`} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex flex-wrap gap-3 mt-2 justify-center">
                      {pieChartData.map((entry, i) => (
                        <div key={entry.name} className="flex items-center gap-1.5 text-xs" data-testid={`legend-category-${entry.name}`}>
                          <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: CHART_COLOURS[i % CHART_COLOURS.length] }} />
                          <span>{entry.name}</span>
                          <Badge variant={entry.type === "income" ? "default" : "destructive"} className="text-[10px] px-1 py-0">{entry.type === "income" ? "In" : "Ex"}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground py-8">No data for the selected period.</p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Category Totals</CardTitle>
            </CardHeader>
            <CardContent>
              {dashboard?.categoryBreakdown && Object.keys(dashboard.categoryBreakdown).length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.entries(dashboard.categoryBreakdown).map(([name, data]) => (
                      <TableRow key={name} data-testid={`row-category-breakdown-${name}`}>
                        <TableCell className="font-medium">{name}</TableCell>
                        <TableCell>
                          <Badge variant={data.type === "income" ? "default" : "destructive"}>{data.type === "income" ? "Income" : "Expense"}</Badge>
                        </TableCell>
                        <TableCell className="text-right">{formatGBP(data.total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-center text-muted-foreground py-8">No data for the selected period.</p>
              )}
            </CardContent>
          </Card>

          {isElite ? (
            eliteBIData && (
              <Card className="mt-6 border-purple-200 bg-gradient-to-br from-purple-50/50 to-white dark:from-purple-950/20 dark:to-background">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2" data-testid="text-elite-bi-title">
                    <Target className="h-5 w-5 text-purple-600" />
                    Elite Business Intelligence
                    <Badge className="bg-purple-600 text-white border-0 text-xs ml-2">Elite</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <TooltipProvider>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                      <div className="space-y-1" data-testid="elite-metric-paying-members">
                        <div className="flex items-center gap-1">
                          <p className="text-xs text-muted-foreground">Paying Members</p>
                          <UITooltip>
                            <TooltipTrigger><Info className="h-3 w-3 text-muted-foreground" /></TooltipTrigger>
                            <TooltipContent><p className="max-w-[200px] text-xs">Count of active monthly subscriptions from your payment providers</p></TooltipContent>
                          </UITooltip>
                        </div>
                        <p className="text-2xl font-bold text-purple-700">{eliteBIData.payingMembers}</p>
                      </div>

                      <div className="space-y-1" data-testid="elite-metric-rev-per-member">
                        <div className="flex items-center gap-1">
                          <p className="text-xs text-muted-foreground">Revenue Per Member</p>
                          <UITooltip>
                            <TooltipTrigger><Info className="h-3 w-3 text-muted-foreground" /></TooltipTrigger>
                            <TooltipContent><p className="max-w-[200px] text-xs">Monthly recurring revenue divided by number of paying members</p></TooltipContent>
                          </UITooltip>
                        </div>
                        <p className="text-2xl font-bold">{formatGBP(eliteBIData.revenuePerPayingMemberCents)}</p>
                      </div>

                      <div className="space-y-1" data-testid="elite-metric-profit-margin">
                        <div className="flex items-center gap-1">
                          <p className="text-xs text-muted-foreground">Profit Margin</p>
                          <UITooltip>
                            <TooltipTrigger><Info className="h-3 w-3 text-muted-foreground" /></TooltipTrigger>
                            <TooltipContent><p className="max-w-[200px] text-xs">Net profit as a percentage of total income over the last 30 days</p></TooltipContent>
                          </UITooltip>
                        </div>
                        <p className={`text-2xl font-bold ${eliteBIData.profitMarginPercent >= 0 ? "text-green-600" : "text-red-600"}`}>
                          {eliteBIData.profitMarginPercent}%
                        </p>
                      </div>

                      <div className="space-y-1" data-testid="elite-metric-failed-impact">
                        <div className="flex items-center gap-1">
                          <p className="text-xs text-muted-foreground">Failed Revenue Impact</p>
                          <UITooltip>
                            <TooltipTrigger><Info className="h-3 w-3 text-muted-foreground" /></TooltipTrigger>
                            <TooltipContent><p className="max-w-[200px] text-xs">Failed/unpaid invoices as a percentage of your MRR over the last 30 days</p></TooltipContent>
                          </UITooltip>
                        </div>
                        <p className={`text-2xl font-bold ${eliteBIData.failedRevenueImpactPercent > 5 ? "text-red-600" : eliteBIData.failedRevenueImpactPercent > 0 ? "text-amber-600" : "text-green-600"}`}>
                          {eliteBIData.failedRevenueImpactPercent}%
                        </p>
                      </div>

                      <div className="space-y-1" data-testid="elite-metric-revenue-growth">
                        <div className="flex items-center gap-1">
                          <p className="text-xs text-muted-foreground">30-Day Growth</p>
                          <UITooltip>
                            <TooltipTrigger><Info className="h-3 w-3 text-muted-foreground" /></TooltipTrigger>
                            <TooltipContent><p className="max-w-[200px] text-xs">Compares last 30 days income vs the previous 30 days</p></TooltipContent>
                          </UITooltip>
                        </div>
                        <p className={`text-2xl font-bold ${eliteBIData.revenueGrowthPercent > 0 ? "text-green-600" : eliteBIData.revenueGrowthPercent < 0 ? "text-red-600" : ""}`}>
                          {eliteBIData.revenueGrowthPercent > 0 ? "+" : ""}{eliteBIData.revenueGrowthPercent}%
                        </p>
                      </div>

                      <div className="space-y-1" data-testid="elite-metric-breakeven">
                        <div className="flex items-center gap-1">
                          <p className="text-xs text-muted-foreground">Break-Even Members</p>
                          <UITooltip>
                            <TooltipTrigger><Info className="h-3 w-3 text-muted-foreground" /></TooltipTrigger>
                            <TooltipContent><p className="max-w-[200px] text-xs">Number of members needed at average subscription value to cover your monthly expenses</p></TooltipContent>
                          </UITooltip>
                        </div>
                        <p className="text-2xl font-bold">{eliteBIData.breakEvenMembers}</p>
                        {eliteBIData.payingMembers > 0 && eliteBIData.breakEvenMembers > 0 && (
                          <p className={`text-xs ${eliteBIData.payingMembers >= eliteBIData.breakEvenMembers ? "text-green-600" : "text-amber-600"}`}>
                            {eliteBIData.payingMembers >= eliteBIData.breakEvenMembers
                              ? `${eliteBIData.payingMembers - eliteBIData.breakEvenMembers} above break-even`
                              : `${eliteBIData.breakEvenMembers - eliteBIData.payingMembers} below break-even`}
                          </p>
                        )}
                      </div>
                    </div>
                  </TooltipProvider>
                </CardContent>
              </Card>
            )
          ) : (
            <Card className="mt-6 relative overflow-hidden border-purple-200 bg-gradient-to-br from-purple-50/50 to-white dark:from-purple-950/20 dark:to-background"
              onMouseEnter={() => trackLockedView("elite_bi")}
              data-testid="card-elite-bi-locked"
            >
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5 text-purple-600" />
                  Elite Business Intelligence
                  <Badge className="bg-purple-600 text-white border-0 text-xs ml-2">Elite</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 blur-sm select-none pointer-events-none">
                  {["Paying Members", "Revenue Per Member", "Profit Margin", "Failed Revenue Impact", "30-Day Growth", "Break-Even Members"].map(label => (
                    <div className="space-y-1" key={label}>
                      <p className="text-xs text-muted-foreground">{label}</p>
                      <p className="text-2xl font-bold text-gray-400">--</p>
                    </div>
                  ))}
                </div>
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/50 backdrop-blur-[2px]">
                  <Lock className="w-8 h-8 text-purple-500 mb-2" />
                  <p className="text-sm font-semibold text-purple-700 dark:text-purple-400 mb-1">Upgrade to Elite to unlock Business Intelligence</p>
                  <p className="text-xs text-muted-foreground mb-3">Profit margins, growth trends, break-even analysis and more</p>
                  <Badge className="bg-purple-600 hover:bg-purple-700 text-white border-0 cursor-pointer px-4 py-1">Upgrade to Elite</Badge>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Subscriptions Tab */}
        <TabsContent value="subscriptions">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                Subscriptions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <Select value={subsStatusFilter} onValueChange={setSubsStatusFilter}>
                  <SelectTrigger className="w-[160px]" data-testid="select-subs-status">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                    <SelectItem value="past_due">Past Due</SelectItem>
                    <SelectItem value="paused">Paused</SelectItem>
                  </SelectContent>
                </Select>
                {allSubscriptions.some(s => s.needsMapping === 1) && (
                  <Badge variant="destructive" data-testid="badge-needs-mapping">
                    {allSubscriptions.filter(s => s.needsMapping === 1).length} need mapping
                  </Badge>
                )}
              </div>

              {allSubscriptions.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <CreditCard className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No subscriptions found. Subscriptions will appear here after syncing with Stripe or GoCardless.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Provider</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Interval</TableHead>
                      <TableHead>Next Billing</TableHead>
                      <TableHead>Student</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allSubscriptions
                      .filter(s => subsStatusFilter === "all" || s.status === subsStatusFilter)
                      .map((sub) => {
                        const statusColors: Record<string, string> = {
                          active: "bg-green-100 text-green-700",
                          cancelled: "bg-gray-100 text-gray-700",
                          past_due: "bg-red-100 text-red-700",
                          paused: "bg-amber-100 text-amber-700",
                        };
                        return (
                          <TableRow key={sub.id} data-testid={`sub-row-${sub.id}`}>
                            <TableCell>
                              <Badge variant="outline" className="capitalize">{sub.provider}</Badge>
                            </TableCell>
                            <TableCell>
                              <Badge className={`${statusColors[sub.status] || "bg-gray-100 text-gray-700"} border-0`}>
                                {sub.status.replace("_", " ")}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-medium">{formatGBP(sub.amountCents)}</TableCell>
                            <TableCell className="capitalize">{sub.interval}</TableCell>
                            <TableCell>{sub.nextBillingDate || "—"}</TableCell>
                            <TableCell>
                              {sub.needsMapping === 1 ? (
                                <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">Needs Mapping</Badge>
                              ) : sub.studentId ? (
                                <span className="text-sm text-muted-foreground">Mapped</span>
                              ) : (
                                <span className="text-sm text-muted-foreground">—</span>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tax Year Summary Tab */}
        <TabsContent value="tax-year">
          <div className="flex flex-col md:flex-row gap-3 mb-6">
            <div className="flex-1">
              <Label className="mb-1 block text-sm">Tax Year Type</Label>
              <Select value={taxPreset} onValueChange={setTaxPreset}>
                <SelectTrigger data-testid="select-tax-preset">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(TAX_YEAR_PRESETS).map(([key, { label }]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {taxPreset !== "custom" ? (
              <div>
                <Label className="mb-1 block text-sm">Year</Label>
                <Select value={taxEndYear.toString()} onValueChange={v => setTaxEndYear(parseInt(v))}>
                  <SelectTrigger className="w-[120px]" data-testid="select-tax-year">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 6 }, (_, i) => currentYear + 1 - i).map(y => (
                      <SelectItem key={y} value={y.toString()}>
                        {taxPreset === "jan-dec" ? y.toString() : `${y - 1}/${y}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <>
                <div>
                  <Label className="mb-1 block text-sm">From</Label>
                  <Input type="date" value={customTaxStart} onChange={e => setCustomTaxStart(e.target.value)} className="w-[160px]" data-testid="input-tax-custom-start" />
                </div>
                <div>
                  <Label className="mb-1 block text-sm">To</Label>
                  <Input type="date" value={customTaxEnd} onChange={e => setCustomTaxEnd(e.target.value)} className="w-[160px]" data-testid="input-tax-custom-end" />
                </div>
              </>
            )}
            <div className="flex items-end">
              <Button
                variant="outline"
                onClick={() => financeTaxApi.exportCsv({ startDate: taxDates.start, endDate: taxDates.end })}
                disabled={!taxDates.start || !taxDates.end}
                data-testid="button-export-tax-csv"
              >
                <FileSpreadsheet className="w-4 h-4 mr-2" /> Export CSV
              </Button>
            </div>
          </div>

          {taxDates.start && taxDates.end && (
            <p className="text-sm text-muted-foreground mb-4" data-testid="text-tax-period">
              Showing: {new Date(taxDates.start).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} — {new Date(taxDates.end).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Income</p>
                    <p className="text-2xl font-bold text-green-600" data-testid="text-tax-income">{formatGBP(taxSummary?.totalIncome ?? 0)}</p>
                  </div>
                  <TrendingUp className="w-8 h-8 text-green-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Expenses</p>
                    <p className="text-2xl font-bold text-red-600" data-testid="text-tax-expenses">{formatGBP(taxSummary?.totalExpenses ?? 0)}</p>
                  </div>
                  <TrendingDown className="w-8 h-8 text-red-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Net Profit</p>
                    <p className={`text-2xl font-bold ${(taxSummary?.netProfit ?? 0) >= 0 ? "text-green-600" : "text-red-600"}`} data-testid="text-tax-net">{formatGBP(taxSummary?.netProfit ?? 0)}</p>
                  </div>
                  <Calculator className="w-8 h-8 text-muted-foreground opacity-50" />
                </div>
              </CardContent>
            </Card>
          </div>

          {taxSummary?.monthlyBreakdown && taxSummary.monthlyBreakdown.length > 0 && (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Monthly Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={taxSummary.monthlyBreakdown} data-testid="chart-tax-monthly">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `£${v / 100}`} />
                    <RechartsTooltip formatter={(value: number) => formatGBP(value)} />
                    <Legend />
                    <Bar dataKey="income" name="Income" fill="#16a34a" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expenses" name="Expenses" fill="#dc2626" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-green-500" /> Income by Category
                </CardTitle>
              </CardHeader>
              <CardContent>
                {taxSummary?.incomeByCategory && Object.keys(taxSummary.incomeByCategory).length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Category</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {Object.entries(taxSummary.incomeByCategory).sort((a, b) => b[1] - a[1]).map(([name, total]) => (
                        <TableRow key={name} data-testid={`row-tax-income-${name}`}>
                          <TableCell className="font-medium">{name}</TableCell>
                          <TableCell className="text-right text-green-600">{formatGBP(total)}</TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="font-bold border-t-2">
                        <TableCell>Total</TableCell>
                        <TableCell className="text-right text-green-600">{formatGBP(taxSummary.totalIncome)}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                ) : (
                  <p className="text-center text-muted-foreground py-4">No income recorded for this period.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingDown className="w-5 h-5 text-red-500" /> Expenses by Category
                </CardTitle>
              </CardHeader>
              <CardContent>
                {taxSummary?.expensesByCategory && Object.keys(taxSummary.expensesByCategory).length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Category</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {Object.entries(taxSummary.expensesByCategory).sort((a, b) => b[1] - a[1]).map(([name, total]) => (
                        <TableRow key={name} data-testid={`row-tax-expense-${name}`}>
                          <TableCell className="font-medium">{name}</TableCell>
                          <TableCell className="text-right text-red-600">{formatGBP(total)}</TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="font-bold border-t-2">
                        <TableCell>Total</TableCell>
                        <TableCell className="text-right text-red-600">{formatGBP(taxSummary.totalExpenses)}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                ) : (
                  <p className="text-center text-muted-foreground py-4">No expenses recorded for this period.</p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Monthly Summary Table</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                {taxSummary?.monthlyBreakdown && taxSummary.monthlyBreakdown.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Month</TableHead>
                        <TableHead className="text-right">Income</TableHead>
                        <TableHead className="text-right">Expenses</TableHead>
                        <TableHead className="text-right">Net</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {taxSummary.monthlyBreakdown.map(m => (
                        <TableRow key={m.month} data-testid={`row-tax-month-${m.month}`}>
                          <TableCell className="font-medium">{m.label}</TableCell>
                          <TableCell className="text-right text-green-600">{formatGBP(m.income)}</TableCell>
                          <TableCell className="text-right text-red-600">{formatGBP(m.expenses)}</TableCell>
                          <TableCell className={`text-right font-medium ${m.net >= 0 ? "text-green-600" : "text-red-600"}`}>{formatGBP(m.net)}</TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="font-bold border-t-2">
                        <TableCell>Total</TableCell>
                        <TableCell className="text-right text-green-600">{formatGBP(taxSummary.totalIncome)}</TableCell>
                        <TableCell className="text-right text-red-600">{formatGBP(taxSummary.totalExpenses)}</TableCell>
                        <TableCell className={`text-right ${taxSummary.netProfit >= 0 ? "text-green-600" : "text-red-600"}`}>{formatGBP(taxSummary.netProfit)}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                ) : (
                  <p className="text-center text-muted-foreground py-8">No data for the selected period.</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Transactions Tab */}
        <TabsContent value="transactions">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap gap-3">
              <Select value={txTypeFilter} onValueChange={setTxTypeFilter}>
                <SelectTrigger className="w-full sm:w-[150px]" data-testid="select-tx-type-filter">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="income">Income</SelectItem>
                  <SelectItem value="expense">Expense</SelectItem>
                </SelectContent>
              </Select>
              <Select value={txCategoryFilter} onValueChange={setTxCategoryFilter}>
                <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-tx-category-filter">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {activeCategories.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input type="date" value={txStartDate} onChange={e => setTxStartDate(e.target.value)} className="w-full sm:w-[150px]" placeholder="Start date" data-testid="input-tx-start-date" />
              <Input type="date" value={txEndDate} onChange={e => setTxEndDate(e.target.value)} className="w-full sm:w-[150px]" placeholder="End date" data-testid="input-tx-end-date" />
            </div>
            <Button
              variant="outline"
              onClick={() => financeTaxApi.exportCsv({
                ...(txStartDate ? { startDate: txStartDate } : {}),
                ...(txEndDate ? { endDate: txEndDate } : {}),
              })}
              data-testid="button-export-csv"
            >
              <FileSpreadsheet className="w-4 h-4 mr-2" /> Export CSV
            </Button>
            <Button onClick={openAddTx} data-testid="button-add-transaction">
              <Plus className="w-4 h-4 mr-2" /> Add Transaction
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Auto Category</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead className="hidden sm:table-cell">Vendor</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="hidden sm:table-cell">Location</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={10} className="text-center py-8 text-muted-foreground">No transactions found</TableCell>
                      </TableRow>
                    ) : (
                      transactions.map(tx => (
                        <TableRow key={tx.id} data-testid={`row-transaction-${tx.id}`}>
                          <TableCell>{new Date(tx.date).toLocaleDateString("en-GB")}</TableCell>
                          <TableCell>
                            <Badge variant={tx.type === "income" ? "default" : "destructive"}>{tx.type === "income" ? "Income" : "Expense"}</Badge>
                          </TableCell>
                          <TableCell>{getCategoryName(tx.categoryId)}</TableCell>
                          <TableCell>
                            <Select
                              value={(tx as any).autoCategory || ""}
                              onValueChange={(val) => setCategoryMutation.mutate({ txnId: tx.id, category: val })}
                            >
                              <SelectTrigger className="w-[150px] h-8 text-xs" data-testid={`select-auto-category-${tx.id}`}>
                                <SelectValue placeholder="Uncategorised" />
                              </SelectTrigger>
                              <SelectContent>
                                {Object.entries(categoryLabels).map(([key, label]) => (
                                  <SelectItem key={key} value={key}>{label as string}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {(tx as any).categorySource === "manual" && (
                              <Badge variant="outline" className="ml-1 text-[10px]">Manual</Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <span>{tx.description}</span>
                            {tx.status === "failed" && (tx as any).provider && (
                              <Badge variant="outline" className="ml-2 text-[10px] border-amber-300 text-amber-600" data-testid={`badge-automation-${tx.id}`}>
                                <Zap className="w-2.5 h-2.5 mr-0.5" />Pulse
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell data-testid={`text-student-${tx.id}`}>
                            {tx.studentId && studentNameMap[tx.studentId]
                              ? <span className="text-sm">{studentNameMap[tx.studentId]}</span>
                              : <span className="text-xs text-muted-foreground">—</span>}
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">{tx.vendor || "—"}</TableCell>
                          <TableCell className="text-right font-medium">{formatGBP(tx.amountCents)}</TableCell>
                          <TableCell className="hidden sm:table-cell">{getLocationName(tx.locationId)}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button variant="ghost" size="icon" onClick={() => openEditTx(tx)} data-testid={`button-edit-transaction-${tx.id}`}>
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => setDeleteConfirm({ type: "transaction", id: tx.id, label: tx.description })} data-testid={`button-delete-transaction-${tx.id}`}>
                                <Trash2 className="w-4 h-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Recurring Tab */}
        <TabsContent value="recurring">
          <div className="flex justify-end mb-4">
            <Button onClick={openAddRecurring} data-testid="button-add-recurring">
              <Plus className="w-4 h-4 mr-2" /> Add Recurring Rule
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Frequency</TableHead>
                      <TableHead className="hidden sm:table-cell">Next Run</TableHead>
                      <TableHead className="hidden sm:table-cell">Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recurringRules.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No recurring rules found</TableCell>
                      </TableRow>
                    ) : (
                      recurringRules.map(rule => (
                        <TableRow key={rule.id} data-testid={`row-recurring-${rule.id}`}>
                          <TableCell className="font-medium">{rule.description}</TableCell>
                          <TableCell>
                            <Badge variant={rule.type === "income" ? "default" : "destructive"}>{rule.type === "income" ? "Income" : "Expense"}</Badge>
                          </TableCell>
                          <TableCell>{getCategoryName(rule.categoryId)}</TableCell>
                          <TableCell className="text-right">{formatGBP(rule.amountCents)}</TableCell>
                          <TableCell className="capitalize">{rule.frequency}</TableCell>
                          <TableCell className="hidden sm:table-cell">{new Date(rule.nextRunDate).toLocaleDateString("en-GB")}</TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <Badge variant={rule.isActive === 1 ? "default" : "secondary"}>{rule.isActive === 1 ? "Active" : "Inactive"}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button variant="ghost" size="icon" onClick={() => openEditRecurring(rule)} data-testid={`button-edit-recurring-${rule.id}`}>
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => setDeleteConfirm({ type: "recurring", id: rule.id, label: rule.description })} data-testid={`button-delete-recurring-${rule.id}`}>
                                <Trash2 className="w-4 h-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Categories Tab */}
        <TabsContent value="categories">
          <div className="flex justify-end mb-4">
            <Button onClick={openAddCategory} data-testid="button-add-category">
              <Plus className="w-4 h-4 mr-2" /> Add Category
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-green-500" /> Income Categories
                </CardTitle>
              </CardHeader>
              <CardContent>
                {incomeCategories.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">No income categories</p>
                ) : (
                  <div className="space-y-2">
                    {incomeCategories.map(cat => (
                      <div key={cat.id} className="flex items-center justify-between p-3 border rounded-lg" data-testid={`row-category-${cat.id}`}>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{cat.name}</span>
                          {cat.isDefault === 1 && <Badge variant="secondary" className="text-xs">Default</Badge>}
                        </div>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEditCategory(cat)} data-testid={`button-edit-category-${cat.id}`}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteConfirm({ type: "category", id: cat.id, label: cat.name })} data-testid={`button-delete-category-${cat.id}`}>
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingDown className="w-5 h-5 text-red-500" /> Expense Categories
                </CardTitle>
              </CardHeader>
              <CardContent>
                {expenseCategories.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">No expense categories</p>
                ) : (
                  <div className="space-y-2">
                    {expenseCategories.map(cat => (
                      <div key={cat.id} className="flex items-center justify-between p-3 border rounded-lg" data-testid={`row-category-${cat.id}`}>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{cat.name}</span>
                          {cat.isDefault === 1 && <Badge variant="secondary" className="text-xs">Default</Badge>}
                        </div>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEditCategory(cat)} data-testid={`button-edit-category-${cat.id}`}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteConfirm({ type: "category", id: cat.id, label: cat.name })} data-testid={`button-delete-category-${cat.id}`}>
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Mapping Tab */}
        <TabsContent value="mapping">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Mapping Inbox
                {unmappedCount > 0 && (
                  <Badge variant="destructive" className="ml-2">{unmappedCount} unmapped</Badge>
                )}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Transactions from payment providers that haven't been linked to a student yet.
                Map them below so future payments from the same customer auto-map.
              </p>
            </CardHeader>
            <CardContent>
              {unmappedLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
              ) : unmappedTransactions.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground" data-testid="text-no-unmapped">
                  <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-green-500 opacity-50" />
                  <p className="font-medium">All caught up!</p>
                  <p className="text-sm">No unmapped payment transactions.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {unmappedTransactions.map(txn => {
                    const gcPaymentId = txn.provider === "gocardless" && txn.notes?.startsWith("gc:")
                      ? txn.notes.slice(3)
                      : null;
                    const stripePaymentId = txn.provider === "stripe" && txn.notes?.startsWith("stripe:")
                      ? txn.notes.slice(7)
                      : null;
                    const paymentLink = gcPaymentId
                      ? `https://manage.gocardless.com/payments/${gcPaymentId}`
                      : stripePaymentId
                      ? `https://dashboard.stripe.com/payments/${stripePaymentId}`
                      : null;
                    const paymentLinkLabel = gcPaymentId
                      ? "View in GoCardless"
                      : stripePaymentId
                      ? "View in Stripe"
                      : null;
                    const customerLink = txn.provider === "gocardless" && txn.providerCustomerId
                      ? `https://manage.gocardless.com/customers/${txn.providerCustomerId}`
                      : txn.provider === "stripe" && txn.providerCustomerId
                      ? `https://dashboard.stripe.com/customers/${txn.providerCustomerId}`
                      : null;
                    return (
                    <div key={txn.id} className="border rounded-lg p-4 flex flex-col sm:flex-row sm:items-center gap-3" data-testid={`row-unmapped-${txn.id}`}>
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium">{txn.description}</span>
                          <Badge variant="outline" className="text-xs capitalize">{txn.provider}</Badge>
                          {txn.status === "failed" && <Badge variant="destructive" className="text-xs">Failed</Badge>}
                          {txn.vendor && txn.vendor !== "GoCardless" && txn.vendor !== "Stripe" && (
                            <Badge variant="secondary" className="text-xs" data-testid={`badge-payer-${txn.id}`}>
                              Payer: {txn.vendor}
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                          <span>{txn.date}</span>
                          <span className="font-semibold text-foreground">{formatGBP(txn.amountCents)}</span>
                          {customerLink ? (
                            <a
                              href={customerLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:underline inline-flex items-center gap-1"
                              data-testid={`link-customer-${txn.id}`}
                            >
                              Customer: {txn.providerCustomerId} <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : txn.providerCustomerId ? (
                            <span>Customer: {txn.providerCustomerId}</span>
                          ) : null}
                          {txn.providerSubscriptionId && <span>Sub: {txn.providerSubscriptionId}</span>}
                          {paymentLink && (
                            <a
                              href={paymentLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:underline inline-flex items-center gap-1"
                              data-testid={`link-payment-${txn.id}`}
                            >
                              {paymentLinkLabel} <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setShowSuggestions(showSuggestions === txn.id ? null : txn.id)}
                          data-testid={`button-suggest-${txn.id}`}
                        >
                          <Zap className="h-3 w-3 mr-1" />
                          Suggest
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => { setMappingTxn(txn); setMappingStudentId(""); setMappingStudentSearch(""); }}
                          data-testid={`button-map-${txn.id}`}
                        >
                          Map to Student
                        </Button>
                      </div>
                      {showSuggestions === txn.id && (
                        <div className="w-full mt-2 border-t pt-2">
                          {suggestionsLoading ? (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                              <Loader2 className="w-4 h-4 animate-spin" /> Finding matches...
                            </div>
                          ) : suggestions.length === 0 ? (
                            <p className="text-sm text-muted-foreground py-2">No automatic matches found. Use "Map to Student" to search manually.</p>
                          ) : (
                            <div className="space-y-2">
                              <p className="text-xs font-medium text-muted-foreground">Suggested matches:</p>
                              {suggestions.map(s => (
                                <div key={s.id} className="flex items-center justify-between bg-muted/50 rounded p-2" data-testid={`suggestion-${s.id}`}>
                                  <div>
                                    <span className="font-medium text-sm">{s.firstName} {s.lastName}</span>
                                    <span className="text-xs text-muted-foreground ml-2">{s.email}</span>
                                    <Badge variant="secondary" className="ml-2 text-xs">{s.reason}</Badge>
                                  </div>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => mapTransactionMutation.mutate({ txnId: txn.id, studentId: s.id })}
                                    disabled={mapTransactionMutation.isPending}
                                    data-testid={`button-map-suggestion-${s.id}`}
                                  >
                                    Map
                                  </Button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Mapping Dialog */}
      <Dialog open={!!mappingTxn} onOpenChange={(open) => { if (!open) { setMappingTxn(null); setMappingStudentId(""); setMappingStudentSearch(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Map Transaction to Student</DialogTitle>
            <DialogDescription>
              {mappingTxn && (
                <>Link "{mappingTxn.description}" ({formatGBP(mappingTxn.amountCents)}) to a student. Future payments from this customer will auto-map.</>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Search Students</Label>
              <Input
                placeholder="Type student name or email..."
                value={mappingStudentSearch}
                onChange={e => setMappingStudentSearch(e.target.value)}
                data-testid="input-mapping-search"
                className="mt-1"
              />
            </div>
            <div className="max-h-[250px] overflow-y-auto border rounded-md">
              {filteredMappingStudents.length === 0 ? (
                <p className="text-sm text-muted-foreground p-3">No students found</p>
              ) : (
                filteredMappingStudents.map(s => (
                  <div
                    key={s.id}
                    className={`flex items-center justify-between p-2.5 cursor-pointer hover:bg-muted/50 border-b last:border-b-0 ${mappingStudentId === s.id ? "bg-primary/10 border-primary/20" : ""}`}
                    onClick={() => setMappingStudentId(s.id)}
                    data-testid={`student-option-${s.id}`}
                  >
                    <div>
                      <span className="text-sm font-medium">{s.firstName} {s.lastName}</span>
                      <span className="text-xs text-muted-foreground ml-2">{s.email}</span>
                    </div>
                    {mappingStudentId === s.id && <CheckCircle2 className="w-4 h-4 text-primary" />}
                  </div>
                ))
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMappingTxn(null)} data-testid="button-cancel-mapping">Cancel</Button>
            <Button
              onClick={() => { if (mappingTxn && mappingStudentId) mapTransactionMutation.mutate({ txnId: mappingTxn.id, studentId: mappingStudentId }); }}
              disabled={!mappingStudentId || mapTransactionMutation.isPending}
              data-testid="button-confirm-mapping"
            >
              {mapTransactionMutation.isPending ? <><Loader2 className="w-4 h-4 animate-spin mr-1" /> Mapping...</> : "Confirm Mapping"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transaction Dialog */}
      <Dialog open={showTxDialog} onOpenChange={setShowTxDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingTx ? "Edit Transaction" : "Add Transaction"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Type</Label>
              <Select value={txForm.type} onValueChange={v => setTxForm({ ...txForm, type: v, categoryId: "" })}>
                <SelectTrigger data-testid="select-tx-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="income">Income</SelectItem>
                  <SelectItem value="expense">Expense</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Category</Label>
              <Select value={txForm.categoryId} onValueChange={v => setTxForm({ ...txForm, categoryId: v })}>
                <SelectTrigger data-testid="select-tx-category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {filteredCategoriesForTxForm.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Date</Label>
              <Input type="date" value={txForm.date} onChange={e => setTxForm({ ...txForm, date: e.target.value })} data-testid="input-tx-date" />
            </div>
            <div>
              <Label>Amount (£)</Label>
              <Input type="number" step="0.01" min="0" value={txForm.amount} onChange={e => setTxForm({ ...txForm, amount: e.target.value })} placeholder="0.00" data-testid="input-tx-amount" />
            </div>
            <div>
              <Label>Description</Label>
              <Input value={txForm.description} onChange={e => setTxForm({ ...txForm, description: e.target.value })} data-testid="input-tx-description" />
            </div>
            <div>
              <Label>Vendor (optional)</Label>
              <Input value={txForm.vendor} onChange={e => setTxForm({ ...txForm, vendor: e.target.value })} data-testid="input-tx-vendor" />
            </div>
            <div>
              <Label>Receipt/Reference (optional)</Label>
              <Input value={txForm.receiptRef} onChange={e => setTxForm({ ...txForm, receiptRef: e.target.value })} placeholder="e.g. INV-001, receipt number" data-testid="input-tx-receipt-ref" />
            </div>
            <div>
              <Label>Notes (optional)</Label>
              <Textarea value={txForm.notes} onChange={e => setTxForm({ ...txForm, notes: e.target.value })} data-testid="input-tx-notes" />
            </div>
            <div>
              <Label>Location (optional)</Label>
              <Select value={txForm.locationId || "none"} onValueChange={v => setTxForm({ ...txForm, locationId: v === "none" ? "" : v })}>
                <SelectTrigger data-testid="select-tx-location">
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {locations.map(l => (
                    <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTxDialog(false)} data-testid="button-cancel-transaction">Cancel</Button>
            <Button onClick={handleSaveTx} disabled={createTxMutation.isPending || updateTxMutation.isPending} data-testid="button-save-transaction">
              {editingTx ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Recurring Rule Dialog */}
      <Dialog open={showRecurringDialog} onOpenChange={setShowRecurringDialog}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingRecurring ? "Edit Recurring Rule" : "Add Recurring Rule"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Type</Label>
              <Select value={recurringForm.type} onValueChange={v => setRecurringForm({ ...recurringForm, type: v, categoryId: "" })}>
                <SelectTrigger data-testid="select-recurring-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="income">Income</SelectItem>
                  <SelectItem value="expense">Expense</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Category</Label>
              <Select value={recurringForm.categoryId} onValueChange={v => setRecurringForm({ ...recurringForm, categoryId: v })}>
                <SelectTrigger data-testid="select-recurring-category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {filteredCategoriesForRecurringForm.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Amount (£)</Label>
              <Input type="number" step="0.01" min="0" value={recurringForm.amountCents} onChange={e => setRecurringForm({ ...recurringForm, amountCents: e.target.value })} placeholder="0.00" data-testid="input-recurring-amount" />
            </div>
            <div>
              <Label>Description</Label>
              <Input value={recurringForm.description} onChange={e => setRecurringForm({ ...recurringForm, description: e.target.value })} data-testid="input-recurring-description" />
            </div>
            <div>
              <Label>Vendor (optional)</Label>
              <Input value={recurringForm.vendor} onChange={e => setRecurringForm({ ...recurringForm, vendor: e.target.value })} data-testid="input-recurring-vendor" />
            </div>
            <div>
              <Label>Frequency</Label>
              <Select value={recurringForm.frequency} onValueChange={v => setRecurringForm({ ...recurringForm, frequency: v })}>
                <SelectTrigger data-testid="select-recurring-frequency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {recurringForm.frequency === "monthly" && (
              <div>
                <Label>Day of Month</Label>
                <Input type="number" min="1" max="31" value={recurringForm.dayOfMonth} onChange={e => setRecurringForm({ ...recurringForm, dayOfMonth: e.target.value })} data-testid="input-recurring-day-of-month" />
              </div>
            )}
            {recurringForm.frequency === "weekly" && (
              <div>
                <Label>Day of Week (0=Sun, 6=Sat)</Label>
                <Select value={recurringForm.dayOfWeek} onValueChange={v => setRecurringForm({ ...recurringForm, dayOfWeek: v })}>
                  <SelectTrigger data-testid="select-recurring-day-of-week">
                    <SelectValue placeholder="Select day" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Sunday</SelectItem>
                    <SelectItem value="1">Monday</SelectItem>
                    <SelectItem value="2">Tuesday</SelectItem>
                    <SelectItem value="3">Wednesday</SelectItem>
                    <SelectItem value="4">Thursday</SelectItem>
                    <SelectItem value="5">Friday</SelectItem>
                    <SelectItem value="6">Saturday</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label>Start Date</Label>
              <Input type="date" value={recurringForm.startDate} onChange={e => setRecurringForm({ ...recurringForm, startDate: e.target.value })} data-testid="input-recurring-start-date" />
            </div>
            <div>
              <Label>End Date (optional)</Label>
              <Input type="date" value={recurringForm.endDate} onChange={e => setRecurringForm({ ...recurringForm, endDate: e.target.value })} data-testid="input-recurring-end-date" />
            </div>
            <div>
              <Label>Location (optional)</Label>
              <Select value={recurringForm.locationId || "none"} onValueChange={v => setRecurringForm({ ...recurringForm, locationId: v === "none" ? "" : v })}>
                <SelectTrigger data-testid="select-recurring-location">
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {locations.map(l => (
                    <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRecurringDialog(false)} data-testid="button-cancel-recurring">Cancel</Button>
            <Button onClick={handleSaveRecurring} disabled={createRecurringMutation.isPending || updateRecurringMutation.isPending} data-testid="button-save-recurring">
              {editingRecurring ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Category Dialog */}
      <Dialog open={showCategoryDialog} onOpenChange={setShowCategoryDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editingCategory ? "Edit Category" : "Add Category"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Type</Label>
              <Select value={categoryForm.type} onValueChange={v => setCategoryForm({ ...categoryForm, type: v })}>
                <SelectTrigger data-testid="select-category-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="income">Income</SelectItem>
                  <SelectItem value="expense">Expense</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Name</Label>
              <Input value={categoryForm.name} onChange={e => setCategoryForm({ ...categoryForm, name: e.target.value })} placeholder="Category name" data-testid="input-category-name" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCategoryDialog(false)} data-testid="button-cancel-category">Cancel</Button>
            <Button onClick={handleSaveCategory} disabled={createCategoryMutation.isPending || updateCategoryMutation.isPending} data-testid="button-save-category">
              {editingCategory ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove "{deleteConfirm?.label}". This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
              onClick={() => {
                if (!deleteConfirm) return;
                if (deleteConfirm.type === "transaction") deleteTxMutation.mutate(deleteConfirm.id);
                else if (deleteConfirm.type === "recurring") deleteRecurringMutation.mutate(deleteConfirm.id);
                else if (deleteConfirm.type === "category") deleteCategoryMutation.mutate(deleteConfirm.id);
                setDeleteConfirm(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={showRevenueAtRisk} onOpenChange={setShowRevenueAtRisk}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              Revenue at Risk
            </DialogTitle>
            <DialogDescription>
              Students absent for 14+ days who may be at risk of cancelling. Total estimated revenue at risk: {formatGBP(revenueAtRisk?.totalAtRiskCents ?? 0)}/mo
            </DialogDescription>
          </DialogHeader>
          {revenueAtRisk && revenueAtRisk.students.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Last Attended</TableHead>
                  <TableHead className="text-right">Days Absent</TableHead>
                  <TableHead className="text-right">Est. Monthly</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {revenueAtRisk.students.map(s => (
                  <TableRow key={s.studentId} data-testid={`row-at-risk-${s.studentId}`}>
                    <TableCell className="font-medium">{s.firstName} {s.lastName}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">{s.email || "—"}</TableCell>
                    <TableCell>
                      {s.lastAttendance === "N/A" ? (
                        <Badge variant="destructive">Never attended</Badge>
                      ) : (
                        new Date(s.lastAttendance).toLocaleDateString("en-GB")
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={s.daysSinceAttendance > 30 ? "destructive" : "secondary"}>
                        {s.daysSinceAttendance === 999 ? "N/A" : `${s.daysSinceAttendance}d`}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {s.estimatedMonthlyCents > 0 ? formatGBP(s.estimatedMonthlyCents) : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-center py-4 text-muted-foreground">No students currently at risk.</p>
          )}
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
