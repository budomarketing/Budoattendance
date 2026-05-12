
import Layout from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MOCK_BELTS } from "@/lib/mock-data";
import { useRoute, Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { StudentPulseSummary } from "@/components/student-pulse-summary";
import { StudentPulseTimeline } from "@/components/student-pulse-timeline";
import { ArrowLeft, Calendar, CheckCircle2, Clock, XCircle, AlertCircle, Mail, MapPin, PlusCircle, Edit, Camera, Pencil, Star, CreditCard, Trash2, Loader2, ExternalLink, Shield, Award, GraduationCap, Download, FileText, File, ClipboardCheck, UserMinus, HeartPulse, Smartphone, Send } from "lucide-react";
import { studentAwardsApi, programmesApi, studentProgrammesApi, paymentLinksApi, starLevelsApi, beltHistoryApi, workshopRecordsApi, beltRequirementsApi, beltRanksApi, eligibilityApi, stylesApi, beltSystemsApi, leadershipApi, staffApi, trainingItemsApi, trainingAssignmentsApi, leadershipLevelsApi, studentStylesApi, studentInstructorsApi, locationsApi, leadershipDocumentsApi, type Programme, type StudentProgramme, type PaymentLink, type StarLevel, type BeltHistory, type WorkshopRecord, type BeltRequirement, type Style, type BeltSystem, type LeadershipMember, type StaffMember, type TrainingItem, type TrainingAssignment, type LeadershipLevel, type StudentStyle, type StudentInstructor, type Location, type LeadershipDocument } from "@/lib/api";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useState, useEffect, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { BeltBadge, findBeltRankDisplay } from "@/components/belt-badge";
import { useStore } from "@/lib/store";
import { useUpload } from "@/hooks/use-upload";
import { useSchoolFeatures } from "@/hooks/use-school-features";

const studentSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  enrollmentNumber: z.string().optional().nullable().or(z.literal("")),
  email: z.string().email("Invalid email address").or(z.literal("")),
  secondaryEmail: z.string().email("Invalid email address").optional().nullable().or(z.literal("")),
  phone: z.string().optional().nullable(),
  role: z.string().optional().default("Student"),
  rank: z.string().optional().default("White Belt"),
  beltStripe: z.string().nullable().optional(),
  stripeCount: z.number().min(0).max(10).default(0),
  dateOfBirth: z.string().optional().nullable(),
  joinDate: z.string().optional().nullable(),
  country: z.string().optional().nullable().or(z.literal("")),
  nationality: z.string().optional().nullable(),
  school: z.string().optional().nullable().or(z.literal("")),
  status: z.enum(["active", "inactive", "suspended"]),
  address: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  postalCode: z.string().optional().nullable(),
  emergencyContactName: z.string().optional().nullable(),
  emergencyContactPhone: z.string().optional().nullable(),
  emergencyContactRelation: z.string().optional().nullable(),
  medicalConditions: z.string().optional().nullable(),
  allergies: z.string().optional().nullable(),
  medications: z.string().optional().nullable(),
  medicalNotes: z.string().optional().nullable(),
  physicianName: z.string().optional().nullable(),
  physicianPhone: z.string().optional().nullable(),
});

type StudentFormValues = z.infer<typeof studentSchema>;

export default function StudentDetails() {
  const [match, params] = useRoute("/students/:id");
  const [, setLocation] = useLocation();
  const { user: currentUser } = useAuth();
  const studentId = params?.id;
  const { students, attendance, classes, updateStudent, enrollStudent, refreshClasses, beltRanks, locations } = useStore();
  
  // Use saved belt ranks if available, otherwise fall back to defaults
  const availableBelts = beltRanks.length > 0 ? beltRanks : MOCK_BELTS;
  
  const { toast } = useToast();
  const { isLeadershipEnabled } = useSchoolFeatures();
  const [isEnrollOpen, setIsEnrollOpen] = useState(false);
  const [isBulkEnrollOpen, setIsBulkEnrollOpen] = useState(false);
  const [bulkEnrollLocations, setBulkEnrollLocations] = useState<string[]>([]);
  const [bulkEnrolling, setBulkEnrolling] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [sendingAppInvite, setSendingAppInvite] = useState(false);
  const [sendingAppLink, setSendingAppLink] = useState(false);
  const [isMessageOpen, setIsMessageOpen] = useState(false);
  const [messageTitle, setMessageTitle] = useState("");
  const [messageContent, setMessageContent] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const [isConvertToProspectOpen, setIsConvertToProspectOpen] = useState(false);
  const [convertingToProspect, setConvertingToProspect] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState("");
  
  const student = students.find(s => s.id === studentId);
  const attendanceHistory = attendance.filter(a => a.studentId === studentId);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useState<HTMLInputElement | null>(null);
  const [totalPoints, setTotalPoints] = useState(0);
  const [starLevels, setStarLevels] = useState<StarLevel[]>([]);
  
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [studentProgrammes, setStudentProgrammes] = useState<StudentProgramme[]>([]);
  const [loadingProgrammes, setLoadingProgrammes] = useState(false);
  const [isEnrollProgrammeOpen, setIsEnrollProgrammeOpen] = useState(false);
  const [selectedProgrammeId, setSelectedProgrammeId] = useState("");
  const [enrollingProgramme, setEnrollingProgramme] = useState(false);

  const [paymentTaskOpen, setPaymentTaskOpen] = useState(false);
  const [paymentHealth, setPaymentHealth] = useState<any>(null);

  const [beltHistory, setBeltHistory] = useState<BeltHistory[]>([]);
  const [workshopRecords, setWorkshopRecords] = useState<WorkshopRecord[]>([]);
  const [beltRequirements, setBeltRequirements] = useState<BeltRequirement[]>([]);
  const [loadingEligibility, setLoadingEligibility] = useState(false);
  const [styleRequirements, setStyleRequirements] = useState<Record<string, BeltRequirement[]>>({});
  const [styleBeltRanks, setStyleBeltRanks] = useState<Record<string, any[]>>({});
  
  const allBeltRanksForDisplay = useMemo(() => {
    const combined = [...availableBelts];
    for (const ranks of Object.values(styleBeltRanks)) {
      for (const rank of ranks) {
        if (!combined.some(b => b.id === rank.id)) {
          combined.push(rank);
        }
      }
    }
    return combined;
  }, [availableBelts, styleBeltRanks]);
  
  const [leadershipData, setLeadershipData] = useState<LeadershipMember | null>(null);
  const [loadingLeadership, setLoadingLeadership] = useState(false);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [leadershipLevels, setLeadershipLevels] = useState<LeadershipLevel[]>([]);
  const [leadershipEnabled, setLeadershipEnabled] = useState(false);
  const [leadershipTitle, setLeadershipTitle] = useState("");
  const [leadershipMentorId, setLeadershipMentorId] = useState("");
  const [leadershipStartDate, setLeadershipStartDate] = useState("");
  const [leadershipNotes, setLeadershipNotes] = useState("");
  const [savingLeadership, setSavingLeadership] = useState(false);
  const [isDisableLeadershipOpen, setIsDisableLeadershipOpen] = useState(false);
  
  const [trainingItems, setTrainingItems] = useState<TrainingItem[]>([]);
  const [leadershipDocs, setLeadershipDocs] = useState<LeadershipDocument[]>([]);
  const [trainingAssignments, setTrainingAssignments] = useState<TrainingAssignment[]>([]);
  const [loadingTraining, setLoadingTraining] = useState(false);
  const [isAssignTrainingOpen, setIsAssignTrainingOpen] = useState(false);
  const [selectedTrainingItemId, setSelectedTrainingItemId] = useState("");
  const [assignmentCustomMessage, setAssignmentCustomMessage] = useState("");
  const [assignmentDueDate, setAssignmentDueDate] = useState("");
  const [assigningTraining, setAssigningTraining] = useState(false);
  
  const [stylesList, setStylesList] = useState<Style[]>([]);
  const [beltSystemsList, setBeltSystemsList] = useState<BeltSystem[]>([]);
  const [selectedStyleId, setSelectedStyleId] = useState<string>("");
  const [selectedBeltSystemId, setSelectedBeltSystemId] = useState<string>("");
  
  const [studentStylesList, setStudentStylesList] = useState<StudentStyle[]>([]);
  const [loadingStudentStyles, setLoadingStudentStyles] = useState(false);
  const [isAddStyleOpen, setIsAddStyleOpen] = useState(false);
  const [newStyleId, setNewStyleId] = useState("");
  const [newBeltSystemIdForStyle, setNewBeltSystemIdForStyle] = useState("");
  const [newBeltIdForStyle, setNewBeltIdForStyle] = useState("");
  const [savingStudentStyle, setSavingStudentStyle] = useState(false);
  const [beltRanksForNewStyle, setBeltRanksForNewStyle] = useState<any[]>([]);
  const [beltSystemsForNewStyle, setBeltSystemsForNewStyle] = useState<BeltSystem[]>([]);
  const [usedNewStyleFallback, setUsedNewStyleFallback] = useState(false);
  const [isEditStyleOpen, setIsEditStyleOpen] = useState(false);
  const [editingStyleRecord, setEditingStyleRecord] = useState<StudentStyle | null>(null);
  const [editBeltSystemId, setEditBeltSystemId] = useState("");
  const [editBeltId, setEditBeltId] = useState("");
  const [beltRanksForEditStyle, setBeltRanksForEditStyle] = useState<any[]>([]);
  const [beltSystemsForEditStyle, setBeltSystemsForEditStyle] = useState<BeltSystem[]>([]);
  const [usedBeltSystemFallback, setUsedBeltSystemFallback] = useState(false);
  const [eligibilityOverride, setEligibilityOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [isAddWorkshopOpen, setIsAddWorkshopOpen] = useState(false);
  const [isAddBeltHistoryOpen, setIsAddBeltHistoryOpen] = useState(false);
  const [newWorkshopName, setNewWorkshopName] = useState("");
  const [newWorkshopDate, setNewWorkshopDate] = useState("");
  const [newBeltHistoryBeltId, setNewBeltHistoryBeltId] = useState("");
  const [newBeltHistoryDate, setNewBeltHistoryDate] = useState("");
  const [newBeltHistoryNotes, setNewBeltHistoryNotes] = useState("");
  const [savingOverride, setSavingOverride] = useState(false);
  const [savingWorkshop, setSavingWorkshop] = useState(false);
  const [savingBeltHistory, setSavingBeltHistory] = useState(false);
  
  const [studentInstructorsList, setStudentInstructorsList] = useState<StudentInstructor[]>([]);
  const [loadingStudentInstructors, setLoadingStudentInstructors] = useState(false);
  const [isAddInstructorOpen, setIsAddInstructorOpen] = useState(false);
  const [newInstructorStaffId, setNewInstructorStaffId] = useState("");
  const [newInstructorStyleId, setNewInstructorStyleId] = useState("");
  const [newInstructorNotes, setNewInstructorNotes] = useState("");
  const [savingStudentInstructor, setSavingStudentInstructor] = useState(false);
  const [isEditInstructorOpen, setIsEditInstructorOpen] = useState(false);
  const [editingInstructorRecord, setEditingInstructorRecord] = useState<StudentInstructor | null>(null);
  const [editInstructorNotes, setEditInstructorNotes] = useState("");

  // Student Uploads state
  interface StudentUpload {
    id: string;
    studentId: string;
    title: string;
    description: string | null;
    category: string;
    fileName: string;
    filePath: string;
    fileSize: number | null;
    mimeType: string | null;
    uploadedBy: string | null;
    uploadedByType: string | null;
    createdAt: string;
  }
  const [studentUploads, setStudentUploads] = useState<StudentUpload[]>([]);
  const [loadingUploads, setLoadingUploads] = useState(false);
  const [downloadingUploadId, setDownloadingUploadId] = useState<string | null>(null);

  // Grading History state
  interface GradingHistoryEntry {
    sessionId: string;
    sessionName: string;
    date: string;
    templateName: string;
    status: string;
    targetBeltId: string | null;
    overallResult: string | null;
    earnedPoints: number;
    totalPoints: number;
    percentage: number;
  }
  const [gradingHistory, setGradingHistory] = useState<GradingHistoryEntry[]>([]);
  const [loadingGradings, setLoadingGradings] = useState(false);

  const fetchGradingHistory = async () => {
    if (!studentId) return;
    setLoadingGradings(true);
    try {
      const response = await fetch(`/api/students/${studentId}/gradings`, { credentials: 'include' });
      if (response.ok) {
        const data = await response.json();
        setGradingHistory(data);
      }
    } catch (error) {
      console.error("Error fetching grading history:", error);
    } finally {
      setLoadingGradings(false);
    }
  };

  // Task Stripes state
  interface TaskStripeType {
    id: string;
    name: string;
    colour: string;
    category: 'physical' | 'life_skills';
    description: string | null;
  }
  interface StudentTaskStripe {
    id: string;
    studentId: string;
    stripeTypeId: string;
    awardedBy: string | null;
    awardedAt: string;
    notes: string | null;
    stripeType?: TaskStripeType;
  }
  const [taskStripeTypes, setTaskStripeTypes] = useState<TaskStripeType[]>([]);
  const [studentTaskStripes, setStudentTaskStripes] = useState<StudentTaskStripe[]>([]);
  const [loadingTaskStripes, setLoadingTaskStripes] = useState(false);
  const [isAwardStripeOpen, setIsAwardStripeOpen] = useState(false);
  const [selectedStripeTypeId, setSelectedStripeTypeId] = useState("");
  const [stripeNotes, setStripeNotes] = useState("");
  const [awardingStripe, setAwardingStripe] = useState(false);
  
  // Over-training warning state
  interface OverTrainingStatus {
    weeklyAttendanceCount: number;
    maxClassesPerWeek: number | null;
    isOverTraining: boolean;
    warningEnabled: boolean;
  }
  const [overTrainingStatus, setOverTrainingStatus] = useState<OverTrainingStatus | null>(null);
  
  const fetchOverTrainingStatus = async () => {
    if (!studentId) return;
    try {
      const response = await fetch(`/api/students/${studentId}/over-training`);
      if (response.ok) {
        const data = await response.json();
        setOverTrainingStatus(data);
      }
    } catch (error) {
      console.error("Failed to fetch over-training status:", error);
    }
  };

  useEffect(() => {
    if (studentId) {
      studentAwardsApi.getPoints(studentId).then(data => {
        setTotalPoints(data.totalPoints);
      }).catch(() => setTotalPoints(0));
      
      starLevelsApi.getAll().then(setStarLevels).catch(() => {});
      
      fetchProgrammeData();
      fetchPaymentLinks();
      fetchEligibilityData();
      fetchStyles();
      fetchStudentStyles();
      fetchStudentInstructors();
      fetchStaffList();
      fetchTaskStripes();
      fetchStudentUploads();
      fetchOverTrainingStatus();
      fetchGradingHistory();

      fetch("/api/oos/tasks?status=pending", { credentials: "include" }).then(r => r.ok ? r.json() : []).then((tasks: any[]) => {
        setPaymentTaskOpen(tasks.some(t => t.type === "FAILED_PAYMENT_FOLLOWUP" && t.relatedStudentIds?.includes(studentId)));
      }).catch(() => {});

      fetch(`/api/students/${studentId}/payment-health`, { credentials: "include" }).then(r => r.ok ? r.json() : null).then(data => {
        setPaymentHealth(data);
      }).catch(() => {});
    }
  }, [studentId]);

  const fetchStudentUploads = async () => {
    if (!studentId) return;
    setLoadingUploads(true);
    try {
      const response = await fetch(`/api/students/${studentId}/uploads`);
      if (response.ok) {
        const data = await response.json();
        setStudentUploads(data);
      }
    } catch (error) {
      console.error("Failed to fetch student uploads:", error);
    } finally {
      setLoadingUploads(false);
    }
  };

  const handleDownloadUpload = async (upload: StudentUpload) => {
    setDownloadingUploadId(upload.id);
    try {
      const response = await fetch(`/api/students/${studentId}/uploads/${upload.id}/download`);
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = upload.fileName;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        toast({ title: "Error", description: "Failed to download file", variant: "destructive" });
      }
    } catch (error) {
      console.error("Failed to download upload:", error);
      toast({ title: "Error", description: "Failed to download file", variant: "destructive" });
    } finally {
      setDownloadingUploadId(null);
    }
  };

  const fetchStudentStyles = async () => {
    if (!studentId) return;
    setLoadingStudentStyles(true);
    try {
      const styles = await studentStylesApi.getByStudent(studentId);
      setStudentStylesList(styles);
      await fetchStyleEligibilityData(styles);
    } catch (error) {
      console.error("Failed to fetch student styles:", error);
    } finally {
      setLoadingStudentStyles(false);
    }
  };

  const fetchStyleEligibilityData = async (styles: StudentStyle[]) => {
    const uniqueBeltSystemIds = Array.from(new Set(styles.filter(s => s.beltSystemId).map(s => s.beltSystemId!)));
    const requirementsMap: Record<string, BeltRequirement[]> = {};
    const beltRanksMap: Record<string, any[]> = {};
    
    const [allRequirements, allBeltRanks, ...systemResults] = await Promise.all([
      beltRequirementsApi.getAll(),
      beltRanksApi.getAll(),
      ...uniqueBeltSystemIds.map(async (beltSystemId) => {
        try {
          const ranks = await beltSystemsApi.getBeltRanks(beltSystemId);
          return { beltSystemId, ranks: ranks.sort((a: any, b: any) => (a.sortOrder || 0) - (b.sortOrder || 0)) };
        } catch (error) {
          console.error(`Failed to fetch belt ranks for system ${beltSystemId}:`, error);
          return { beltSystemId, ranks: [] };
        }
      }),
    ]);
    
    const rankNameMap: Record<string, string> = {};
    for (const rank of allBeltRanks) {
      rankNameMap[rank.id] = (rank.name || '').trim().toLowerCase();
    }
    
    for (const result of systemResults as { beltSystemId: string; ranks: any[] }[]) {
      beltRanksMap[result.beltSystemId] = result.ranks;
      const systemRankIds = new Set(result.ranks.map((r: any) => r.id));
      const combinedRequirements: BeltRequirement[] = [];
      
      for (const rank of result.ranks) {
        const directReq = allRequirements.find((r: BeltRequirement) => r.beltRankId === rank.id);
        if (directReq) {
          combinedRequirements.push(directReq);
        } else {
          const normName = (rank.name || '').trim().toLowerCase().replace(/\s*belt\s*/gi, '').trim();
          if (normName) {
            const legacyReq = allRequirements.find((r: BeltRequirement) => {
              if (systemRankIds.has(r.beltRankId)) return false;
              const legacyName = (rankNameMap[r.beltRankId] || '').replace(/\s*belt\s*/gi, '').trim();
              return legacyName === normName;
            });
            if (legacyReq) {
              combinedRequirements.push({ ...legacyReq, beltRankId: rank.id });
            }
          }
        }
      }
      
      requirementsMap[result.beltSystemId] = combinedRequirements;
    }
    
    setStyleRequirements(requirementsMap);
    setStyleBeltRanks(beltRanksMap);
  };

  const fetchStudentInstructors = async () => {
    if (!studentId) return;
    setLoadingStudentInstructors(true);
    try {
      const instructors = await studentInstructorsApi.getByStudent(studentId);
      setStudentInstructorsList(instructors);
    } catch (error) {
      console.error("Failed to fetch student instructors:", error);
    } finally {
      setLoadingStudentInstructors(false);
    }
  };

  useEffect(() => {
    if (studentId && isLeadershipEnabled) {
      fetchLeadershipData();
      fetchStaffList();
      fetchLeadershipLevels();
    }
  }, [studentId, isLeadershipEnabled]);

  const fetchLeadershipData = async () => {
    if (!studentId) return;
    setLoadingLeadership(true);
    try {
      const data = await leadershipApi.getStudentLeadership(studentId);
      setLeadershipData(data);
      if (data && data.status === 'active') {
        setLeadershipEnabled(true);
        setLeadershipTitle(data.title || "");
        setLeadershipMentorId(data.mentorStaffId || "");
        setLeadershipStartDate(data.startDate || "");
        setLeadershipNotes(data.notes || "");
      } else {
        setLeadershipEnabled(false);
      }
    } catch (error) {
      console.error("Failed to fetch leadership data:", error);
    } finally {
      setLoadingLeadership(false);
    }
  };

  const fetchStaffList = async () => {
    try {
      const staff = await staffApi.getAll();
      setStaffList(staff.filter(s => s.status === "active"));
    } catch (error) {
      console.error("Failed to fetch staff list:", error);
    }
  };

  const fetchLeadershipLevels = async () => {
    try {
      const levels = await leadershipLevelsApi.getAll();
      setLeadershipLevels(levels.filter(l => l.isActive === 1));
    } catch (error) {
      console.error("Failed to fetch leadership levels:", error);
    }
  };

  const fetchTaskStripes = async () => {
    if (!studentId) return;
    setLoadingTaskStripes(true);
    try {
      const [types, stripes] = await Promise.all([
        fetch('/api/task-stripe-types').then(r => r.ok ? r.json() : []),
        fetch(`/api/students/${studentId}/task-stripes`).then(r => r.ok ? r.json() : []),
      ]);
      setTaskStripeTypes(types);
      setStudentTaskStripes(stripes);
    } catch (error) {
      console.error("Failed to fetch task stripes:", error);
    } finally {
      setLoadingTaskStripes(false);
    }
  };

  const awardTaskStripe = async () => {
    if (!studentId || !selectedStripeTypeId) return;
    setAwardingStripe(true);
    try {
      const response = await fetch(`/api/students/${studentId}/task-stripes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stripeTypeId: selectedStripeTypeId,
          notes: stripeNotes || null,
        }),
      });
      if (response.ok) {
        const newStripe = await response.json();
        const stripeType = taskStripeTypes.find(t => t.id === selectedStripeTypeId);
        setStudentTaskStripes(prev => [...prev, { ...newStripe, stripeType }]);
        setIsAwardStripeOpen(false);
        setSelectedStripeTypeId("");
        setStripeNotes("");
        toast({ title: "Success", description: "Task stripe awarded" });
      } else {
        const error = await response.json();
        toast({ title: "Error", description: error.message || "Failed to award stripe", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to award stripe", variant: "destructive" });
    } finally {
      setAwardingStripe(false);
    }
  };

  const removeTaskStripe = async (stripeId: string) => {
    if (!studentId) return;
    try {
      const response = await fetch(`/api/students/${studentId}/task-stripes/${stripeId}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        setStudentTaskStripes(prev => prev.filter(s => s.id !== stripeId));
        toast({ title: "Removed", description: "Task stripe removed" });
      } else {
        const error = await response.json().catch(() => ({ message: "Failed to remove stripe" }));
        toast({ title: "Error", description: error.message || "Failed to remove stripe", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to remove stripe", variant: "destructive" });
    }
  };

  const handleEnableLeadership = async () => {
    if (!studentId) return;
    setSavingLeadership(true);
    try {
      const result = await leadershipApi.enableLeadership(studentId, {
        leadershipLevelId: leadershipTitle || undefined,
        mentorStaffId: leadershipMentorId && leadershipMentorId !== "none" ? leadershipMentorId : undefined,
        startDate: leadershipStartDate || undefined,
        notes: leadershipNotes || undefined,
      });
      setLeadershipData(result);
      setLeadershipEnabled(true);
      toast({
        title: "Leadership enabled",
        description: `${student?.firstName} is now a leadership member.`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to enable leadership",
        variant: "destructive",
      });
    } finally {
      setSavingLeadership(false);
    }
  };

  const handleDisableLeadership = async () => {
    if (!studentId) return;
    setSavingLeadership(true);
    try {
      await leadershipApi.disableLeadership(studentId);
      setLeadershipData(null);
      setLeadershipEnabled(false);
      setLeadershipTitle("");
      setLeadershipMentorId("");
      setLeadershipStartDate("");
      setLeadershipNotes("");
      setIsDisableLeadershipOpen(false);
      toast({
        title: "Leadership disabled",
        description: `${student?.firstName} has been removed from the leadership programme.`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to disable leadership",
        variant: "destructive",
      });
    } finally {
      setSavingLeadership(false);
    }
  };

  const handleLeadershipToggle = (checked: boolean) => {
    if (checked) {
      setLeadershipEnabled(true);
      if (!leadershipStartDate) {
        setLeadershipStartDate(new Date().toISOString().split('T')[0]);
      }
    } else {
      setIsDisableLeadershipOpen(true);
    }
  };

  const fetchTrainingData = async () => {
    if (!studentId) return;
    setLoadingTraining(true);
    try {
      const [items, assignments, docs] = await Promise.all([
        trainingItemsApi.getAll().catch(() => [] as TrainingItem[]),
        trainingAssignmentsApi.getForStudent(studentId),
        leadershipDocumentsApi.getAll().catch(() => [] as LeadershipDocument[]),
      ]);
      setTrainingItems(items);
      setTrainingAssignments(assignments);
      setLeadershipDocs(docs);
    } catch (error) {
      console.error("Failed to fetch training data:", error);
    } finally {
      setLoadingTraining(false);
    }
  };

  useEffect(() => {
    if (leadershipEnabled && studentId) {
      fetchTrainingData();
    }
  }, [leadershipEnabled, studentId]);

  const handleAssignTraining = async () => {
    if (!studentId || !selectedTrainingItemId) return;
    setAssigningTraining(true);
    try {
      const isDoc = selectedTrainingItemId.startsWith("doc-");
      const assignData: any = {
        customMessage: assignmentCustomMessage || undefined,
        dueDate: assignmentDueDate || undefined,
      };
      if (isDoc) {
        const docId = selectedTrainingItemId.replace("doc-", "");
        const doc = leadershipDocs.find(d => d.id === docId);
        assignData.customTitle = doc?.title || "Training Document";
      } else {
        assignData.trainingItemId = selectedTrainingItemId;
      }
      const newAssignment = await trainingAssignmentsApi.assign(studentId, assignData);
      setTrainingAssignments(prev => [newAssignment, ...prev]);
      setIsAssignTrainingOpen(false);
      setSelectedTrainingItemId("");
      setAssignmentCustomMessage("");
      setAssignmentDueDate("");
      toast({
        title: "Training assigned",
        description: "Training has been assigned to the student.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to assign training",
        variant: "destructive",
      });
    } finally {
      setAssigningTraining(false);
    }
  };

  const getTrainingStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-500">Completed</Badge>;
      case 'viewed':
        return <Badge className="bg-blue-500">Viewed</Badge>;
      case 'assigned':
        return <Badge variant="secondary">Assigned</Badge>;
      case 'archived':
        return <Badge variant="outline">Archived</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getTrainingTitle = (assignment: TrainingAssignment) => {
    if (assignment.customTitle) return assignment.customTitle;
    const item = trainingItems.find(i => i.id === assignment.trainingItemId);
    return item?.title || "Unknown training";
  };

  useEffect(() => {
    if (selectedStyleId) {
      beltSystemsApi.getAll(selectedStyleId).then(setBeltSystemsList).catch(() => setBeltSystemsList([]));
    } else {
      setBeltSystemsList([]);
    }
  }, [selectedStyleId]);

  useEffect(() => {
    if (student && stylesList.length > 0) {
      const studentStyleId = (student as any)?.styleId;
      if (studentStyleId) {
        setSelectedStyleId(studentStyleId);
      } else if (!selectedStyleId) {
        const defaultStyle = stylesList.find(s => s.isDefault === 1) || stylesList[0];
        setSelectedStyleId(defaultStyle.id);
      }
      const studentBeltSystemId = (student as any)?.beltSystemId;
      if (studentBeltSystemId) {
        setSelectedBeltSystemId(studentBeltSystemId);
      }
    }
  }, [student, stylesList]);

  const fetchStyles = async () => {
    try {
      const styles = await stylesApi.getAll();
      setStylesList(styles);
    } catch (error) {
      console.error("Failed to fetch styles:", error);
    }
  };

  const fetchEligibilityData = async () => {
    if (!studentId) return;
    setLoadingEligibility(true);
    try {
      const [history, workshops, requirements] = await Promise.all([
        beltHistoryApi.getForStudent(studentId),
        workshopRecordsApi.getForStudent(studentId),
        beltRequirementsApi.getAll(),
      ]);
      setBeltHistory(history);
      setWorkshopRecords(workshops);
      setBeltRequirements(requirements);
      if (student) {
        setEligibilityOverride(student.eligibilityOverride === 1);
        setOverrideReason(student.overrideReason || "");
      }
    } catch (error) {
      console.error("Failed to fetch eligibility data:", error);
    } finally {
      setLoadingEligibility(false);
    }
  };

  const handleSaveOverride = async () => {
    if (!studentId) return;
    setSavingOverride(true);
    try {
      await eligibilityApi.updateOverride(studentId, {
        eligibilityOverride: eligibilityOverride,
        overrideReason: eligibilityOverride ? overrideReason : undefined,
      });
      toast({ title: "Saved", description: "Eligibility override updated" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to update override", variant: "destructive" });
    } finally {
      setSavingOverride(false);
    }
  };

  const handleAddWorkshop = async () => {
    if (!studentId || !newWorkshopName || !newWorkshopDate) return;
    setSavingWorkshop(true);
    try {
      const record = await workshopRecordsApi.create({
        studentId,
        workshopName: newWorkshopName,
        date: newWorkshopDate,
      });
      setWorkshopRecords(prev => [...prev, record]);
      setIsAddWorkshopOpen(false);
      setNewWorkshopName("");
      setNewWorkshopDate("");
      toast({ title: "Added", description: "Workshop record added" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to add workshop", variant: "destructive" });
    } finally {
      setSavingWorkshop(false);
    }
  };

  const handleDeleteWorkshop = async (id: string) => {
    try {
      await workshopRecordsApi.delete(id);
      setWorkshopRecords(prev => prev.filter(w => w.id !== id));
      toast({ title: "Deleted", description: "Workshop record removed" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete workshop", variant: "destructive" });
    }
  };

  const handleAddBeltHistory = async () => {
    if (!studentId || !newBeltHistoryBeltId || !newBeltHistoryDate) return;
    setSavingBeltHistory(true);
    try {
      const belt = availableBelts.find(b => b.id === newBeltHistoryBeltId);
      if (!belt) return;
      const record = await beltHistoryApi.create(studentId, {
        beltRankId: newBeltHistoryBeltId,
        beltName: belt.name,
        datePassed: newBeltHistoryDate,
        notes: newBeltHistoryNotes || undefined,
      });
      setBeltHistory(prev => [...prev, record]);
      setIsAddBeltHistoryOpen(false);
      setNewBeltHistoryBeltId("");
      setNewBeltHistoryDate("");
      setNewBeltHistoryNotes("");
      toast({ title: "Added", description: "Belt history record added" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to add belt history", variant: "destructive" });
    } finally {
      setSavingBeltHistory(false);
    }
  };

  const handleDeleteBeltHistory = async (id: string) => {
    try {
      await beltHistoryApi.delete(id);
      setBeltHistory(prev => prev.filter(h => h.id !== id));
      toast({ title: "Deleted", description: "Belt history record removed" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete belt history", variant: "destructive" });
    }
  };

  const handleAddStudentStyle = async () => {
    if (!studentId || !newStyleId) return;
    setSavingStudentStyle(true);
    try {
      const style = stylesList.find(s => s.id === newStyleId);
      const belt = beltRanksForNewStyle.find(b => b.id === newBeltIdForStyle);
      const isPrimary = studentStylesList.length === 0 ? 1 : 0;
      const newStudentStyle = await studentStylesApi.create(studentId, {
        styleId: newStyleId,
        beltSystemId: newBeltSystemIdForStyle || null,
        beltRankId: newBeltIdForStyle || null,
        beltColor: belt?.color || null,
        beltName: belt?.name || null,
        stripeCount: belt?.stripeCount || 0,
        isPrimary,
        startedAt: new Date().toISOString().split('T')[0],
      });
      setStudentStylesList(prev => [...prev, newStudentStyle]);
      if (isPrimary && student && belt) {
        await updateStudent({
          ...student,
          rank: belt.name || student.rank,
          beltColor: belt.color || student.beltColor,
          stripeCount: belt.stripeCount || 0,
        } as any);
      }
      setIsAddStyleOpen(false);
      setNewStyleId("");
      setNewBeltSystemIdForStyle("");
      setNewBeltIdForStyle("");
      setBeltRanksForNewStyle([]);
      toast({ title: "Added", description: `${style?.name || 'Style'} added to student` });
    } catch (error) {
      toast({ title: "Error", description: "Failed to add style", variant: "destructive" });
    } finally {
      setSavingStudentStyle(false);
    }
  };

  const handleDeleteStudentStyle = async (styleRecordId: string) => {
    if (!studentId) return;
    try {
      await studentStylesApi.delete(studentId, styleRecordId);
      setStudentStylesList(prev => prev.filter(s => s.id !== styleRecordId));
      toast({ title: "Removed", description: "Style removed from student" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to remove style", variant: "destructive" });
    }
  };

  const handleSetPrimaryStyle = async (styleRecordId: string, styleId: string) => {
    if (!studentId) return;
    try {
      await studentStylesApi.setPrimary(studentId, styleRecordId, styleId);
      const newPrimaryStyle = studentStylesList.find(s => s.id === styleRecordId);
      setStudentStylesList(prev => prev.map(s => ({
        ...s,
        isPrimary: s.id === styleRecordId ? 1 : 0,
      })));
      if (newPrimaryStyle && student) {
        await updateStudent({
          ...student,
          rank: newPrimaryStyle.beltName || student.rank,
          beltColor: newPrimaryStyle.beltColor || student.beltColor,
          stripeCount: newPrimaryStyle.stripeCount || 0,
        } as any);
      }
      toast({ title: "Updated", description: "Primary style set" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to set primary style", variant: "destructive" });
    }
  };

  const loadBeltRanksForStyle = async (beltSystemId: string) => {
    if (!beltSystemId) {
      setBeltRanksForNewStyle([]);
      return;
    }
    try {
      const res = await fetch(`/api/belt-systems/${beltSystemId}/belt-ranks`, { credentials: 'include' });
      if (res.ok) {
        const belts = await res.json();
        setBeltRanksForNewStyle(belts);
      }
    } catch (error) {
      console.error("Failed to load belt ranks:", error);
    }
  };

  const loadBeltRanksForEditStyle = async (beltSystemId: string) => {
    if (!beltSystemId) {
      setBeltRanksForEditStyle([]);
      return;
    }
    try {
      const res = await fetch(`/api/belt-systems/${beltSystemId}/belt-ranks`, { credentials: 'include' });
      if (res.ok) {
        const belts = await res.json();
        setBeltRanksForEditStyle(belts);
      }
    } catch (error) {
      console.error("Failed to load belt ranks:", error);
    }
  };

  const handleOpenEditStyle = async (styleRecord: StudentStyle) => {
    setEditingStyleRecord(styleRecord);
    setBeltSystemsForEditStyle([]);
    setBeltRanksForEditStyle([]);
    setUsedBeltSystemFallback(false);
    
    let activeSystems: any[] = [];
    let usedFallback = false;
    
    if (styleRecord.styleId) {
      try {
        // First try to get belt systems for this specific style
        const systems = await beltSystemsApi.getAll(styleRecord.styleId);
        activeSystems = systems.filter(s => s.isActive === 1);
        
        // If no belt systems found for this style, fetch all belt systems as fallback
        if (activeSystems.length === 0) {
          const allSystems = await beltSystemsApi.getAll();
          activeSystems = allSystems.filter(s => s.isActive === 1);
          usedFallback = true;
        }
      } catch (error) {
        console.error("Failed to fetch belt systems for edit:", error);
      }
    } else {
      // No styleId, fetch all belt systems
      try {
        const allSystems = await beltSystemsApi.getAll();
        activeSystems = allSystems.filter(s => s.isActive === 1);
        usedFallback = true;
      } catch (error) {
        console.error("Failed to fetch belt systems for edit:", error);
      }
    }
    
    setBeltSystemsForEditStyle(activeSystems);
    setUsedBeltSystemFallback(usedFallback);
    
    // Check if the student's current belt system is in the available list
    const currentSystemInList = styleRecord.beltSystemId && activeSystems.some(s => s.id === styleRecord.beltSystemId);
    
    if (currentSystemInList) {
      // Use the student's current belt system and load its ranks
      setEditBeltSystemId(styleRecord.beltSystemId || "");
      setEditBeltId(styleRecord.beltRankId || "");
      if (styleRecord.beltSystemId) {
        await loadBeltRanksForEditStyle(styleRecord.beltSystemId);
      }
    } else if (activeSystems.length > 0) {
      // Auto-select the first available belt system and load its ranks
      const firstSystem = activeSystems[0];
      setEditBeltSystemId(firstSystem.id);
      setEditBeltId("");
      await loadBeltRanksForEditStyle(firstSystem.id);
    } else {
      // No belt systems available at all
      setEditBeltSystemId("");
      setEditBeltId("");
    }
    
    setIsEditStyleOpen(true);
  };

  const handleUpdateStudentStyle = async () => {
    if (!studentId || !editingStyleRecord) return;
    setSavingStudentStyle(true);
    try {
      const selectedBelt = beltRanksForEditStyle.find((b: any) => b.id === editBeltId);
      const updatedStyle = await studentStylesApi.update(studentId, editingStyleRecord.id, {
        beltSystemId: editBeltSystemId || null,
        beltRankId: editBeltId || null,
        beltColor: selectedBelt?.color || null,
        beltName: selectedBelt?.name || null,
        stripeCount: selectedBelt?.stripeCount || 0,
      });
      setStudentStylesList(prev => prev.map(s => s.id === editingStyleRecord.id ? updatedStyle : s));
      if (editingStyleRecord.isPrimary === 1 && student && selectedBelt) {
        await updateStudent({
          ...student,
          rank: selectedBelt.name || student.rank,
          beltColor: selectedBelt.color || student.beltColor,
          stripeCount: selectedBelt.stripeCount || 0,
        } as any);
      }
      setIsEditStyleOpen(false);
      setEditingStyleRecord(null);
      setEditBeltSystemId("");
      setEditBeltId("");
      setBeltRanksForEditStyle([]);
      toast({ title: "Updated", description: "Belt rank updated" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to update belt", variant: "destructive" });
    } finally {
      setSavingStudentStyle(false);
    }
  };

  const handleAddStudentInstructor = async () => {
    if (!studentId || !newInstructorStaffId) return;
    setSavingStudentInstructor(true);
    try {
      const staff = staffList.find(s => s.id === newInstructorStaffId);
      const newInstructor = await studentInstructorsApi.create(studentId, {
        staffId: newInstructorStaffId,
        styleId: newInstructorStyleId || null,
        notes: newInstructorNotes || null,
        isPrimary: studentInstructorsList.length === 0 ? 1 : 0,
        assignedAt: new Date().toISOString().split('T')[0],
      });
      setStudentInstructorsList(prev => [...prev, newInstructor]);
      setIsAddInstructorOpen(false);
      setNewInstructorStaffId("");
      setNewInstructorStyleId("");
      setNewInstructorNotes("");
      toast({ title: "Added", description: `${staff?.firstName || 'Instructor'} assigned to student` });
    } catch (error) {
      toast({ title: "Error", description: "Failed to add instructor", variant: "destructive" });
    } finally {
      setSavingStudentInstructor(false);
    }
  };

  const handleDeleteStudentInstructor = async (instructorRecordId: string) => {
    if (!studentId) return;
    try {
      await studentInstructorsApi.delete(studentId, instructorRecordId);
      setStudentInstructorsList(prev => prev.filter(i => i.id !== instructorRecordId));
      toast({ title: "Removed", description: "Instructor removed from student" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to remove instructor", variant: "destructive" });
    }
  };

  const handleSetPrimaryInstructor = async (instructorRecordId: string) => {
    if (!studentId) return;
    try {
      await studentInstructorsApi.setPrimary(studentId, instructorRecordId);
      setStudentInstructorsList(prev => prev.map(i => ({
        ...i,
        isPrimary: i.id === instructorRecordId ? 1 : 0,
      })));
      toast({ title: "Updated", description: "Primary instructor set" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to set primary instructor", variant: "destructive" });
    }
  };

  const handleOpenEditInstructor = (instructorRecord: StudentInstructor) => {
    setEditingInstructorRecord(instructorRecord);
    setEditInstructorNotes(instructorRecord.notes || "");
    setIsEditInstructorOpen(true);
  };

  const handleUpdateStudentInstructor = async () => {
    if (!studentId || !editingInstructorRecord) return;
    setSavingStudentInstructor(true);
    try {
      const updatedInstructor = await studentInstructorsApi.update(studentId, editingInstructorRecord.id, {
        notes: editInstructorNotes || null,
      });
      setStudentInstructorsList(prev => prev.map(i => i.id === editingInstructorRecord.id ? updatedInstructor : i));
      setIsEditInstructorOpen(false);
      setEditingInstructorRecord(null);
      setEditInstructorNotes("");
      toast({ title: "Updated", description: "Instructor notes updated" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to update instructor", variant: "destructive" });
    } finally {
      setSavingStudentInstructor(false);
    }
  };

  const getNextBelt = () => {
    if (!student) return null;
    const currentBelt = availableBelts.find(b => b.name === student.rank);
    if (!currentBelt) return null;
    // Check if sortOrder exists (database belt ranks have it, mock belts don't)
    if ('sortOrder' in currentBelt && typeof currentBelt.sortOrder === 'number') {
      const nextBelt = availableBelts.find(b => 'sortOrder' in b && b.sortOrder === currentBelt.sortOrder + 1);
      return nextBelt || null;
    }
    // For mock belts, find next by index
    const currentIndex = availableBelts.findIndex(b => b.name === student.rank);
    return currentIndex >= 0 && currentIndex < availableBelts.length - 1 
      ? availableBelts[currentIndex + 1] 
      : null;
  };

  const getEligibilityProgress = () => {
    const nextBelt = getNextBelt();
    if (!nextBelt) return { attendanceCount: 0, requiredAttendance: 0, workshopCount: 0, requiredWorkshops: 0 };
    const requirement = beltRequirements.find(r => r.beltRankId === nextBelt.id);
    const requiredAttendance = requirement?.requiredAttendanceCount || 0;
    const requiredWorkshops = requirement?.requiredWorkshopCount || 0;
    const attendanceWindowDays = requirement?.attendanceWindowDays || 0;
    const workshopWindowDays = requirement?.workshopWindowDays || 0;
    
    const now = new Date();
    let attendanceCount = 0;
    if (attendanceWindowDays === 0) {
      attendanceCount = attendance.filter(a => a.studentId === studentId && a.status === 'present').length;
    } else {
      const cutoff = new Date(now.getTime() - attendanceWindowDays * 24 * 60 * 60 * 1000);
      attendanceCount = attendance.filter(a => a.studentId === studentId && a.status === 'present' && new Date(a.date) >= cutoff).length;
    }
    
    let workshopCount = 0;
    if (workshopWindowDays === 0) {
      workshopCount = workshopRecords.length;
    } else {
      const cutoff = new Date(now.getTime() - workshopWindowDays * 24 * 60 * 60 * 1000);
      workshopCount = workshopRecords.filter(w => new Date(w.date) >= cutoff).length;
    }
    
    return { attendanceCount, requiredAttendance, workshopCount, requiredWorkshops };
  };

  const getStyleEligibilityProgress = (studentStyle: StudentStyle) => {
    if (!studentStyle.beltSystemId) return null;
    
    const beltRanksForSystem = styleBeltRanks[studentStyle.beltSystemId] || [];
    const requirementsForSystem = styleRequirements[studentStyle.beltSystemId] || [];
    
    if (beltRanksForSystem.length === 0) return null;
    
    const currentBelt = beltRanksForSystem.find((b: any) => b.id === studentStyle.beltRankId);
    if (!currentBelt) return null;
    
    const nextBelt = beltRanksForSystem.find((b: any) => b.sortOrder === (currentBelt.sortOrder || 0) + 1);
    if (!nextBelt) return { currentBelt, nextBelt: null, attendanceCount: 0, requiredAttendance: 0, workshopCount: 0, requiredWorkshops: 0 };
    
    const requirement = requirementsForSystem.find(r => r.beltRankId === nextBelt.id);
    
    if (!requirement) {
      const presentCount = attendance.filter(a => a.studentId === studentId && a.status === 'present').length;
      return { currentBelt, nextBelt, attendanceCount: presentCount, requiredAttendance: null, workshopCount: workshopRecords.length, requiredWorkshops: null, noRequirementsConfigured: true };
    }
    
    const requiredAttendance = requirement.requiredAttendanceCount || 0;
    const requiredWorkshops = requirement.requiredWorkshopCount || 0;
    const attendanceWindowDays = requirement.attendanceWindowDays || 0;
    const workshopWindowDays = requirement.workshopWindowDays || 0;
    
    const now = new Date();
    let attendanceCount = 0;
    if (attendanceWindowDays === 0) {
      attendanceCount = attendance.filter(a => a.studentId === studentId && a.status === 'present').length;
    } else {
      const cutoff = new Date(now.getTime() - attendanceWindowDays * 24 * 60 * 60 * 1000);
      attendanceCount = attendance.filter(a => a.studentId === studentId && a.status === 'present' && new Date(a.date) >= cutoff).length;
    }
    
    let workshopCount = 0;
    if (workshopWindowDays === 0) {
      workshopCount = workshopRecords.length;
    } else {
      const cutoff = new Date(now.getTime() - workshopWindowDays * 24 * 60 * 60 * 1000);
      workshopCount = workshopRecords.filter(w => new Date(w.date) >= cutoff).length;
    }
    
    return { currentBelt, nextBelt, attendanceCount, requiredAttendance, workshopCount, requiredWorkshops, noRequirementsConfigured: false };
  };

  const eligibilityProgress = getEligibilityProgress();
  const nextBelt = getNextBelt();

  // Get the highest star level achieved based on current points
  const getCurrentStarLevel = (): StarLevel | null => {
    if (starLevels.length === 0) return null;
    const achieved = starLevels
      .filter(level => totalPoints >= level.minPoints)
      .sort((a, b) => b.minPoints - a.minPoints);
    return achieved[0] || null;
  };

  const currentStarLevel = getCurrentStarLevel();

  const fetchProgrammeData = async () => {
    if (!studentId) return;
    setLoadingProgrammes(true);
    try {
      const [allProgrammes, enrolled] = await Promise.all([
        programmesApi.getAll(),
        studentProgrammesApi.getForStudent(studentId),
      ]);
      setProgrammes(allProgrammes);
      setStudentProgrammes(enrolled);
    } catch (error) {
      console.error("Failed to fetch programme data:", error);
    } finally {
      setLoadingProgrammes(false);
    }
  };

  const handleEnrollProgramme = async () => {
    if (!studentId || !selectedProgrammeId) return;
    setEnrollingProgramme(true);
    try {
      const enrolled = await studentProgrammesApi.enroll(studentId, selectedProgrammeId);
      setStudentProgrammes(prev => [...prev, enrolled]);
      setIsEnrollProgrammeOpen(false);
      setSelectedProgrammeId("");
      toast({ title: "Enrolled", description: "Student enrolled in programme" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to enroll in programme", variant: "destructive" });
    } finally {
      setEnrollingProgramme(false);
    }
  };

  const handleRemoveProgramme = async (id: string) => {
    try {
      await studentProgrammesApi.delete(id);
      setStudentProgrammes(prev => prev.filter(p => p.id !== id));
      toast({ title: "Removed", description: "Student removed from programme" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to remove from programme", variant: "destructive" });
    }
  };

  const [editingPaymentLink, setEditingPaymentLink] = useState<string | null>(null);
  const [selectedPaymentLinkId, setSelectedPaymentLinkId] = useState<string>("none");
  const [paymentLinks, setPaymentLinks] = useState<PaymentLink[]>([]);
  const [loadingPaymentLinks, setLoadingPaymentLinks] = useState(true);

  const fetchPaymentLinks = async () => {
    setLoadingPaymentLinks(true);
    try {
      const links = await paymentLinksApi.getAll();
      setPaymentLinks(links.filter(l => l.isActive === 1));
    } catch (error) {
      console.error("Failed to fetch payment links:", error);
      toast({ title: "Warning", description: "Could not load payment links", variant: "destructive" });
    } finally {
      setLoadingPaymentLinks(false);
    }
  };

  const [savingPaymentLinkId, setSavingPaymentLinkId] = useState<string | null>(null);

  const handleSavePaymentLink = async (spId: string) => {
    setSavingPaymentLinkId(spId);
    try {
      const linkIdToSave = selectedPaymentLinkId === "none" ? null : selectedPaymentLinkId;
      await studentProgrammesApi.updatePaymentLink(spId, linkIdToSave);
      const assignedLink = linkIdToSave ? paymentLinks.find(l => l.id === linkIdToSave) : null;
      setStudentProgrammes(prev => prev.map(sp => 
        sp.id === spId ? { 
          ...sp, 
          paymentLinkId: linkIdToSave,
          paymentLink: assignedLink?.url || null 
        } : sp
      ));
      setEditingPaymentLink(null);
      setSelectedPaymentLinkId("none");
      toast({ title: "Saved", description: "Payment link updated" });
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to save payment link", variant: "destructive" });
    } finally {
      setSavingPaymentLinkId(null);
    }
  };

  const startEditingPaymentLink = (sp: StudentProgramme) => {
    setEditingPaymentLink(sp.id);
    setSelectedPaymentLinkId(sp.paymentLinkId || "none");
  };

  const getPaymentLinkById = (linkId: string | null) => {
    if (!linkId) return null;
    return paymentLinks.find(l => l.id === linkId);
  };

  const getAvailablePaymentLinksForProgramme = (programmeId: string) => {
    return paymentLinks.filter(l => !l.programmeId || l.programmeId === programmeId);
  };

  const formatBillingType = (type: string) => {
    const types: Record<string, string> = { monthly: "Monthly", weekly: "Weekly", annual: "Annual", one_time: "One-time" };
    return types[type] || type;
  };

  const formatAmount = (amount: number, currency: string) => {
    const symbols: Record<string, string> = { GBP: "£", USD: "$", EUR: "€", JPY: "¥", AUD: "A$", CAD: "C$", NZD: "NZ$", NOK: "kr ", DKK: "kr ", SEK: "kr ", CZK: "Kč ", PLN: "zł ", HUF: "Ft ", RON: "lei ", CHF: "Fr " };
    return `${symbols[currency] || currency}${(amount / 100).toFixed(2)}`;
  };

  const availableProgrammes = programmes.filter(p => 
    p.isActive === 1 && !studentProgrammes.some(sp => sp.programmeId === p.id)
  );

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !studentId || !student) return;
    
    setUploadingPhoto(true);
    try {
      // Request presigned URL
      const response = await fetch("/api/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          size: file.size,
          contentType: file.type,
        }),
      });
      
      if (!response.ok) throw new Error("Failed to get upload URL");
      const { uploadURL, objectPath } = await response.json();
      
      // Upload file directly to presigned URL
      const uploadRes = await fetch(uploadURL, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      });
      
      if (!uploadRes.ok) throw new Error("Failed to upload photo");
      
      // Update student with photo URL using PATCH API directly
      const updateRes = await fetch(`/api/students/${studentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoUrl: objectPath }),
      });
      
      if (!updateRes.ok) throw new Error("Failed to update student");
      
      // Refresh students list
      window.location.reload();
      
      toast({ title: "Photo uploaded", description: "Student photo has been updated." });
    } catch (error) {
      toast({ title: "Error", description: "Failed to upload photo", variant: "destructive" });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const form = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      enrollmentNumber: "",
      email: "",
      rank: "",
      beltStripe: null,
      stripeCount: 0,
      country: "",
      school: "",
      status: "active",
    },
  });

  // Reset form when student data loads or changes
  useEffect(() => {
    if (student) {
      form.reset({
        firstName: student.firstName,
        lastName: student.lastName,
        enrollmentNumber: student.enrollmentNumber || "",
        email: student.email,
        secondaryEmail: student.secondaryEmail || "",
        phone: student.phone || "",
        role: student.role || "Student",
        rank: student.rank,
        beltStripe: student.beltStripe || null,
        stripeCount: student.stripeCount || 0,
        dateOfBirth: student.dateOfBirth || "",
        joinDate: student.joinDate || "",
        country: student.country,
        nationality: student.nationality || "",
        school: student.school,
        status: student.status as "active" | "inactive" | "suspended",
        address: student.address || "",
        city: student.city || "",
        postalCode: student.postalCode || "",
        emergencyContactName: student.emergencyContactName || "",
        emergencyContactPhone: student.emergencyContactPhone || "",
        emergencyContactRelation: student.emergencyContactRelation || "",
        medicalConditions: student.medicalConditions || "",
        allergies: student.allergies || "",
        medications: student.medications || "",
        medicalNotes: student.medicalNotes || "",
        physicianName: student.physicianName || "",
        physicianPhone: student.physicianPhone || "",
      });
    }
  }, [student, form]);

  if (!student) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-[50vh]">
          <h2 className="text-2xl font-bold mb-4">Student not found</h2>
          <Link href="/students">
            <Button>Back to Students</Button>
          </Link>
        </div>
      </Layout>
    );
  }

  const handleEnroll = async () => {
    const classToEnroll = classes.find(c => c.id === selectedClassId);
    if (classToEnroll && studentId) {
      try {
        await enrollStudent(classToEnroll.id, studentId);
        toast({
          title: "Enrollment Successful",
          description: `${student.firstName} has been enrolled in ${classToEnroll.name}.`,
        });
        setIsEnrollOpen(false);
      } catch (error) {
        toast({
          title: "Enrollment Failed",
          description: "Failed to enroll student in class. Please try again.",
          variant: "destructive",
        });
      }
    }
  };

  const handleBulkEnrollAllClasses = async () => {
    if (!studentId) return;
    setBulkEnrolling(true);
    try {
      const res = await fetch(`/api/students/${studentId}/enroll-all-classes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ locationNames: bulkEnrollLocations }),
      });
      const data = await res.json();
      if (res.ok) {
        toast({
          title: "Bulk Enrollment Complete",
          description: `Enrolled in ${data.enrolled} class${data.enrolled !== 1 ? 'es' : ''}. ${data.alreadyEnrolled > 0 ? `${data.alreadyEnrolled} already enrolled. ` : ''}${data.failed?.length > 0 ? `${data.failed.length} failed (likely full).` : ''}`,
        });
        setIsBulkEnrollOpen(false);
        setBulkEnrollLocations([]);
        await refreshClasses?.();
      } else {
        toast({ title: "Bulk Enrollment Failed", description: data.message, variant: "destructive" });
      }
    } catch (e: any) {
      toast({ title: "Bulk Enrollment Failed", description: e?.message || "Unknown error", variant: "destructive" });
    } finally {
      setBulkEnrolling(false);
    }
  };

  const handleSendAppInvite = async () => {
    if (!student?.email) {
      toast({ title: "No email address", description: "This student doesn't have an email address on file.", variant: "destructive" });
      return;
    }
    setSendingAppInvite(true);
    try {
      const res = await fetch("/api/app-invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: student.email,
          firstName: student.firstName,
          lastName: student.lastName,
          role: "student",
          studentId: studentId,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Failed to send invite" }));
        toast({ title: err.message || "Failed to send invite", variant: "destructive" });
      } else {
        const data = await res.json();
        if (data.emailSent) {
          toast({ title: "App invite sent!", description: `An invite email was sent to ${student.email}.` });
        } else {
          const inviteUrl = data.inviteUrl || "";
          if (inviteUrl) {
            navigator.clipboard.writeText(inviteUrl).catch(() => {});
          }
          toast({
            title: "Invite created — link copied!",
            description: "Email couldn't be sent (no SMTP configured). The invite link has been copied to your clipboard — share it with the student directly.",
          });
        }
      }
    } catch {
      toast({ title: "Failed to send invite", variant: "destructive" });
    }
    setSendingAppInvite(false);
  };

  const handleSendAppLink = async () => {
    if (!student?.email) {
      toast({ title: "No email address", description: "This student doesn't have an email address on file.", variant: "destructive" });
      return;
    }
    setSendingAppLink(true);
    try {
      const res = await fetch(`/api/students/${studentId}/send-app-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Failed to send app link" }));
        toast({ title: err.message || "Failed to send app link", variant: "destructive" });
      } else {
        const data = await res.json();
        if (data.emailSent) {
          toast({ title: "App link sent!", description: `The app link was sent to ${student.email}. They can open it on any device.` });
        } else {
          const appUrl = data.appUrl || "";
          if (appUrl) {
            navigator.clipboard.writeText(appUrl).catch(() => {});
          }
          toast({
            title: "Link copied!",
            description: "Email couldn't be sent. The app link has been copied to your clipboard — share it with the student directly.",
          });
        }
      }
    } catch {
      toast({ title: "Failed to send app link", variant: "destructive" });
    }
    setSendingAppLink(false);
  };

  const handleSendMessage = async () => {
    if (!messageTitle || !messageContent) return;
    setSendingMessage(true);
    try {
      const res = await fetch("/api/student-messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, title: messageTitle, content: messageContent }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Failed to send message" }));
        toast({ title: err.message || "Failed to send message", variant: "destructive" });
      } else {
        toast({ title: "Message sent!", description: `Your message will appear in ${student?.firstName}'s student portal.` });
        setIsMessageOpen(false);
        setMessageTitle("");
        setMessageContent("");
      }
    } catch {
      toast({ title: "Failed to send message", variant: "destructive" });
    }
    setSendingMessage(false);
  };

  const handleConvertToProspect = async () => {
    if (!student || !studentId) return;
    setConvertingToProspect(true);
    try {
      const res = await fetch(`/api/students/${studentId}/convert-to-prospect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          firstName: student.firstName,
          lastName: student.lastName,
          email: student.email || "",
          phone: student.phone || "",
          ageGroup: "ADULTS",
          leadSource: "CONVERTED_FROM_STUDENT",
          notes: `Converted from student. Previous rank: ${student.rank || "N/A"}.`,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        if (res.status === 404) {
          toast({
            title: "Student Not Found",
            description: "This student may have already been converted or removed.",
            variant: "destructive",
          });
          setIsConvertToProspectOpen(false);
          setLocation("/students");
          return;
        }
        throw new Error(errData.message || "Failed to convert");
      }
      toast({
        title: "Converted to Prospect",
        description: `${student.firstName} ${student.lastName} has been moved to the prospects pipeline.`,
      });
      setIsConvertToProspectOpen(false);
      setLocation("/prospects");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to convert student to prospect. Please try again.",
        variant: "destructive",
      });
    } finally {
      setConvertingToProspect(false);
    }
  };

  const onUpdateProfile = async (data: StudentFormValues) => {
    // Find belt color based on rank name from available belts
    const selectedBelt = availableBelts.find(b => b.name === data.rank);
    
    try {
      await updateStudent({
        ...student,
        ...data,
        beltColor: selectedBelt ? selectedBelt.color : student.beltColor,
        beltStripe: data.beltStripe || null,
        stripeCount: data.stripeCount,
        styleId: selectedStyleId || null,
        beltSystemId: selectedBeltSystemId || null,
      } as any);

      toast({
        title: "Profile Updated",
        description: `${data.firstName}'s profile has been successfully updated.`,
      });
      setIsEditProfileOpen(false);
    } catch (error) {
      toast({
        title: "Update Failed",
        description: "Failed to update student profile. Please try again.",
        variant: "destructive",
      });
    }
  };

  const getStatusIcon = (status: string) => {
    switch(status) {
      case 'present': return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      case 'absent': return <XCircle className="w-4 h-4 text-red-500" />;
      case 'late': return <Clock className="w-4 h-4 text-yellow-500" />;
      case 'excused': return <AlertCircle className="w-4 h-4 text-blue-500" />;
      default: return null;
    }
  };

  const getStatusBadge = (status: string) => {
    switch(status) {
      case 'present': return <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-200 hover:bg-green-500/20">Present</Badge>;
      case 'absent': return <Badge variant="destructive" className="bg-red-500/10 text-red-700 border-red-200 hover:bg-red-500/20 shadow-none">Absent</Badge>;
      case 'late': return <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-700 border-yellow-200 hover:bg-yellow-500/20">Late</Badge>;
      case 'excused': return <Badge variant="outline" className="bg-blue-500/10 text-blue-700 border-blue-200 hover:bg-blue-500/20">Excused</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <Layout>
      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex items-center gap-4">
          <Link href="/students">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-display font-bold uppercase tracking-tight">{student.firstName} {student.lastName}</h1>
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <MapPin className="w-3 h-3" /> {student.school}, {student.country}{student.nationality ? ` — ${student.nationality}` : ""}
            </p>
          </div>
        </div>

        {/* Over-training Warning */}
        {overTrainingStatus?.isOverTraining && (
          <div className="flex items-center gap-3 p-4 bg-orange-50 dark:bg-orange-950 border border-orange-200 dark:border-orange-800 rounded-lg" data-testid="alert-over-training">
            <AlertCircle className="w-5 h-5 text-orange-600 dark:text-orange-400 flex-shrink-0" />
            <div>
              <p className="font-medium text-orange-800 dark:text-orange-200">Over-Training Warning</p>
              <p className="text-sm text-orange-700 dark:text-orange-300">
                This student has attended {overTrainingStatus.weeklyAttendanceCount} classes this week, 
                exceeding their limit of {overTrainingStatus.maxClassesPerWeek} classes per week.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Profile Card */}
          <Card className="md:col-span-1 h-fit">
            <CardHeader className="flex flex-col items-center text-center pb-2">
              <div className="relative">
                <Avatar className="w-24 h-24 mb-4 border-2 border-border">
                  {student.photoUrl && <AvatarImage src={student.photoUrl} alt={`${student.firstName} ${student.lastName}`} />}
                  <AvatarFallback className="text-2xl">{student.firstName[0]}{student.lastName[0]}</AvatarFallback>
                </Avatar>
                <label className="absolute bottom-2 right-0 bg-primary text-primary-foreground rounded-full p-1.5 cursor-pointer hover:bg-primary/90 transition-colors">
                  <Camera className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoUpload}
                    disabled={uploadingPhoto}
                    data-testid="input-photo-upload"
                  />
                </label>
              </div>
              {/* Display primary style belt or all styles if cross-training */}
              <div className="flex flex-col items-center gap-2 mb-2">
                {loadingStudentStyles ? (
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                ) : studentStylesList.length === 0 ? (
                  <div className="flex items-center gap-2">
                    <BeltBadge color={student.beltColor || '#808080'} stripe={student.beltStripe} stripeCount={student.stripeCount || 0} {...findBeltRankDisplay(allBeltRanksForDisplay, student.beltColor, student.rank)} className="px-8 py-3 text-sm" />
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-6 w-6 rounded-full" 
                      onClick={() => setIsAddStyleOpen(true)}
                      title="Add style"
                      data-testid="button-add-first-style"
                    >
                      <PlusCircle className="h-3 w-3" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap justify-center gap-2">
                    {studentStylesList
                      .sort((a, b) => (b.isPrimary || 0) - (a.isPrimary || 0))
                      .map((ss) => {
                        const style = stylesList.find(s => s.id === ss.styleId);
                        return (
                          <div 
                            key={ss.id} 
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border ${ss.isPrimary === 1 ? 'bg-primary/10 border-primary/30' : 'bg-muted/50 border-border'}`}
                            title={`${style?.name || 'Unknown'}: ${ss.beltName || 'No belt'}`}
                            data-testid={`style-chip-${ss.id}`}
                          >
                            <BeltBadge color={ss.beltColor || '#808080'} {...findBeltRankDisplay(allBeltRanksForDisplay, ss.beltColor || undefined, ss.beltName || undefined, ss.beltRankId || undefined)} className="w-8 h-5 text-[0px]" />
                            <span className="text-xs font-medium">{style?.name || 'Unknown'}</span>
                            {ss.stripeCount && ss.stripeCount > 0 && (
                              <span className="text-[10px] text-muted-foreground">+{ss.stripeCount}</span>
                            )}
                          </div>
                        );
                      })}
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-7 w-7 rounded-full" 
                      onClick={() => setIsAddStyleOpen(true)}
                      title="Add style"
                      data-testid="button-add-style-header"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
              <CardTitle className="text-lg flex items-center gap-2">
                {student.firstName} {student.lastName}
                {student.role && student.role !== 'Student' && (
                  <Badge variant="secondary" className="text-xs font-normal">{student.role}</Badge>
                )}
              </CardTitle>
              <CardDescription className="flex flex-col gap-1">
                <span>{student.email}</span>
                {student.secondaryEmail && <span className="text-xs">{student.secondaryEmail}</span>}
                <span className="text-xs font-mono bg-muted px-2 py-0.5 rounded-md mx-auto">{student.enrollmentNumber || "N/A"}</span>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-1 sm:gap-2 text-sm py-4 border-t border-b">
                <div className="text-center p-2">
                  <p className="text-2xl font-bold text-primary">{student.attendanceRate}%</p>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Attendance</p>
                </div>
                <div className="text-center p-2 border-l">
                  <p className="text-2xl font-bold">{attendanceHistory.length}</p>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Classes</p>
                </div>
                <div className="text-center p-2 border-l" data-testid="stat-total-points">
                  <p className="text-2xl font-bold flex items-center justify-center gap-1">
                    <Star 
                      className="w-5 h-5" 
                      style={{ 
                        color: currentStarLevel?.color || '#9ca3af', 
                        fill: currentStarLevel ? currentStarLevel.color : 'none' 
                      }} 
                    />
                    {totalPoints}
                  </p>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">
                    {currentStarLevel?.label || 'Points'}
                  </p>
                </div>
              </div>

              {/* Styles & Belts Section */}
              <div className="border-t pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-medium">Styles & Belts</h4>
                  <Dialog open={isAddStyleOpen} onOpenChange={setIsAddStyleOpen}>
                    <DialogTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-7 text-xs" data-testid="button-add-style">
                        <PlusCircle className="w-3 h-3 mr-1" />
                        Add
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-[95vw] sm:max-w-lg">
                      <DialogHeader>
                        <DialogTitle>Add Martial Arts Style</DialogTitle>
                        <DialogDescription>
                          Add a new style to track this student's cross-training progress.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                          <Label>Style</Label>
                          <Select 
                            value={newStyleId} 
                            onValueChange={async (v) => {
                              setNewStyleId(v);
                              setNewBeltSystemIdForStyle("");
                              setNewBeltIdForStyle("");
                              setBeltRanksForNewStyle([]);
                              setBeltSystemsForNewStyle([]);
                              setUsedNewStyleFallback(false);
                              if (v) {
                                try {
                                  // First try to get belt systems for this specific style
                                  let systems = await beltSystemsApi.getAll(v);
                                  let activeSystems = systems.filter(s => s.isActive === 1);
                                  let usedFallback = false;
                                  
                                  // If no belt systems found for this style, fetch all belt systems as fallback
                                  if (activeSystems.length === 0) {
                                    const allSystems = await beltSystemsApi.getAll();
                                    activeSystems = allSystems.filter(s => s.isActive === 1);
                                    usedFallback = true;
                                  }
                                  
                                  setBeltSystemsForNewStyle(activeSystems);
                                  setUsedNewStyleFallback(usedFallback);
                                } catch (error) {
                                  console.error("Failed to fetch belt systems:", error);
                                }
                              }
                            }}
                          >
                            <SelectTrigger data-testid="select-new-style">
                              <SelectValue placeholder="Select a style..." />
                            </SelectTrigger>
                            <SelectContent>
                              {stylesList.filter(s => s.isActive === 1 && !studentStylesList.some(ss => ss.styleId === s.id)).map((s) => (
                                <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        {newStyleId && beltSystemsForNewStyle.length === 0 && (
                          <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded-md">
                            No belt systems found for this style. You can add the style now and set the belt later, or go to Settings &gt; Styles &amp; Belts to create belt systems first.
                          </p>
                        )}
                        {newStyleId && beltSystemsForNewStyle.length > 0 && usedNewStyleFallback && (
                          <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-md p-2">
                            <p className="text-xs text-amber-700 dark:text-amber-400">
                              No belt systems found for this style. Showing all available belt systems.
                              Consider creating a belt system for this style in Settings.
                            </p>
                          </div>
                        )}
                        {newStyleId && beltSystemsForNewStyle.length > 0 && (
                          <div className="grid gap-2">
                            <Label>Belt System</Label>
                            <Select 
                              value={newBeltSystemIdForStyle} 
                              onValueChange={(v) => {
                                setNewBeltSystemIdForStyle(v);
                                setNewBeltIdForStyle("");
                                loadBeltRanksForStyle(v);
                              }}
                            >
                              <SelectTrigger data-testid="select-new-belt-system">
                                <SelectValue placeholder="Select belt system..." />
                              </SelectTrigger>
                              <SelectContent>
                                {beltSystemsForNewStyle.map((bs) => (
                                  <SelectItem key={bs.id} value={bs.id}>{bs.name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                        {newBeltSystemIdForStyle && beltRanksForNewStyle.length === 0 && (
                          <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded-md">
                            No belt ranks found in this system. Go to Settings &gt; Styles &amp; Belts to add belt ranks.
                          </p>
                        )}
                        {newBeltSystemIdForStyle && beltRanksForNewStyle.length > 0 && (
                          <div className="grid gap-2">
                            <Label>Current Belt</Label>
                            <Select value={newBeltIdForStyle} onValueChange={setNewBeltIdForStyle}>
                              <SelectTrigger data-testid="select-new-belt">
                                <SelectValue placeholder="Select current belt..." />
                              </SelectTrigger>
                              <SelectContent className="max-h-60 overflow-y-auto">
                                {beltRanksForNewStyle.map((belt: any) => (
                                  <SelectItem key={belt.id} value={belt.id}>
                                    <div className="flex items-center gap-2">
                                      <BeltBadge color={belt.color} secondaryColor={belt.secondaryColor} beltDisplayType={belt.beltDisplayType} className="w-8 h-4 text-[0px]" />
                                      {belt.name}
                                    </div>
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setIsAddStyleOpen(false)}>Cancel</Button>
                        <Button onClick={handleAddStudentStyle} disabled={!newStyleId || savingStudentStyle} data-testid="button-save-style">
                          {savingStudentStyle ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add Style"}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
                
                {loadingStudentStyles ? (
                  <div className="flex justify-center py-4">
                    <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                  </div>
                ) : studentStylesList.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-2">No styles assigned</p>
                ) : (
                  <div className="space-y-2">
                    {studentStylesList.map((ss) => {
                      const style = stylesList.find(s => s.id === ss.styleId);
                      return (
                        <div 
                          key={ss.id} 
                          className={`flex items-center justify-between p-2 rounded-lg border ${ss.isPrimary === 1 ? 'bg-primary/5 border-primary/20' : 'bg-muted/50'}`}
                          data-testid={`student-style-${ss.id}`}
                        >
                          <div className="flex items-center gap-2">
                            {ss.beltColor && (
                              <BeltBadge color={ss.beltColor} {...findBeltRankDisplay(allBeltRanksForDisplay, ss.beltColor, ss.beltName || undefined, ss.beltRankId || undefined)} className="w-10 h-5 text-[0px]" />
                            )}
                            <div>
                              <p className="text-sm font-medium flex items-center gap-1">
                                {style?.name || 'Unknown'}
                                {ss.isPrimary === 1 && (
                                  <Badge variant="outline" className="text-[10px] px-1 py-0 h-4">Primary</Badge>
                                )}
                              </p>
                              <p className="text-xs text-muted-foreground">{ss.beltName || 'No belt'}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-6 w-6"
                              onClick={() => handleOpenEditStyle(ss)}
                              title="Edit belt"
                              data-testid={`button-edit-style-${ss.id}`}
                            >
                              <Pencil className="w-3 h-3" />
                            </Button>
                            {ss.isPrimary !== 1 && (
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-6 w-6"
                                onClick={() => handleSetPrimaryStyle(ss.id, ss.styleId)}
                                title="Set as primary"
                              >
                                <Star className="w-3 h-3" />
                              </Button>
                            )}
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-6 w-6 text-destructive hover:text-destructive"
                              onClick={() => handleDeleteStudentStyle(ss.id)}
                              title="Remove style"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                
                {/* Edit Style Dialog */}
                <Dialog open={isEditStyleOpen} onOpenChange={setIsEditStyleOpen}>
                  <DialogContent className="max-w-[95vw] sm:max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Edit Belt Rank</DialogTitle>
                      <DialogDescription>
                        Update the belt rank for {stylesList.find(s => s.id === editingStyleRecord?.styleId)?.name || 'this style'}.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      {editingStyleRecord && (
                        <>
                          {beltSystemsForEditStyle.length === 0 ? (
                            <div className="text-center py-4">
                              <p className="text-sm text-muted-foreground mb-2">
                                No belt systems found for this style.
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Go to Settings &gt; Styles &amp; Belts to create belt systems and belt ranks.
                              </p>
                            </div>
                          ) : (
                            <>
                              {usedBeltSystemFallback && (
                                <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-md p-2">
                                  <p className="text-xs text-amber-700 dark:text-amber-400">
                                    No belt systems found for this style. Showing all available belt systems. 
                                    Consider updating the style in Settings if this is unintended.
                                  </p>
                                </div>
                              )}
                              <div className="grid gap-2">
                                <Label>Belt System</Label>
                                <Select 
                                  value={editBeltSystemId} 
                                  onValueChange={(v) => {
                                    setEditBeltSystemId(v);
                                    setEditBeltId("");
                                    loadBeltRanksForEditStyle(v);
                                  }}
                                >
                                  <SelectTrigger data-testid="select-edit-belt-system">
                                    <SelectValue placeholder="Select belt system..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {beltSystemsForEditStyle.map((bs) => (
                                      <SelectItem key={bs.id} value={bs.id}>{bs.name}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                              {editBeltSystemId && beltRanksForEditStyle.length === 0 && (
                                <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded-md">
                                  No belt ranks found in this system. Go to Settings &gt; Styles &amp; Belts to add belt ranks.
                                </p>
                              )}
                              {editBeltSystemId && beltRanksForEditStyle.length > 0 && (
                                <div className="grid gap-2">
                                  <Label>Current Belt</Label>
                                  <Select value={editBeltId} onValueChange={setEditBeltId}>
                                    <SelectTrigger data-testid="select-edit-belt">
                                      <SelectValue placeholder="Select current belt..." />
                                    </SelectTrigger>
                                    <SelectContent className="max-h-60 overflow-y-auto">
                                      {beltRanksForEditStyle.map((belt: any) => (
                                        <SelectItem key={belt.id} value={belt.id}>
                                          <div className="flex items-center gap-2">
                                            <BeltBadge color={belt.color} secondaryColor={belt.secondaryColor} beltDisplayType={belt.beltDisplayType} className="w-8 h-4 text-[0px]" />
                                            {belt.name}
                                          </div>
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>
                              )}
                            </>
                          )}
                        </>
                      )}
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsEditStyleOpen(false)}>Cancel</Button>
                      <Button onClick={handleUpdateStudentStyle} disabled={!editBeltId || savingStudentStyle} data-testid="button-update-style">
                        {savingStudentStyle ? <Loader2 className="w-4 h-4 animate-spin" /> : "Update Belt"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>

              {/* Instructors Section */}
              <div className="border-t pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-medium">Instructors</h4>
                  <Dialog open={isAddInstructorOpen} onOpenChange={setIsAddInstructorOpen}>
                    <DialogTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-7 text-xs" data-testid="button-add-instructor">
                        <PlusCircle className="w-3 h-3 mr-1" />
                        Add
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-[95vw] sm:max-w-lg">
                      <DialogHeader>
                        <DialogTitle>Assign Instructor</DialogTitle>
                        <DialogDescription>
                          Assign an instructor to this student for cross-training support.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                          <Label>Instructor</Label>
                          <Select 
                            value={newInstructorStaffId} 
                            onValueChange={setNewInstructorStaffId}
                          >
                            <SelectTrigger data-testid="select-new-instructor">
                              <SelectValue placeholder="Select an instructor..." />
                            </SelectTrigger>
                            <SelectContent className="max-h-60 overflow-y-auto">
                              {staffList.filter(s => !studentInstructorsList.some(si => si.staffId === s.id)).length === 0 ? (
                                <div className="px-2 py-4 text-center text-sm text-muted-foreground">No instructors available</div>
                              ) : (
                                staffList.filter(s => !studentInstructorsList.some(si => si.staffId === s.id)).map((s) => (
                                  <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>
                                ))
                              )}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid gap-2">
                          <Label>Style (Optional)</Label>
                          <Select 
                            value={newInstructorStyleId} 
                            onValueChange={setNewInstructorStyleId}
                          >
                            <SelectTrigger data-testid="select-instructor-style">
                              <SelectValue placeholder="Any style..." />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Any style</SelectItem>
                              {stylesList.filter(s => s.isActive === 1).map((s) => (
                                <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid gap-2">
                          <Label>Notes (Optional)</Label>
                          <Textarea
                            value={newInstructorNotes}
                            onChange={(e) => setNewInstructorNotes(e.target.value)}
                            placeholder="Any notes about this assignment..."
                            data-testid="input-instructor-notes"
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setIsAddInstructorOpen(false)}>Cancel</Button>
                        <Button onClick={handleAddStudentInstructor} disabled={!newInstructorStaffId || savingStudentInstructor} data-testid="button-save-instructor">
                          {savingStudentInstructor ? <Loader2 className="w-4 h-4 animate-spin" /> : "Assign Instructor"}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
                
                {loadingStudentInstructors ? (
                  <div className="flex justify-center py-4">
                    <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                  </div>
                ) : studentInstructorsList.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-2">No instructors assigned</p>
                ) : (
                  <div className="space-y-2">
                    {studentInstructorsList.map((si) => {
                      const staff = staffList.find(s => s.id === si.staffId);
                      const style = si.styleId ? stylesList.find(s => s.id === si.styleId) : null;
                      return (
                        <div 
                          key={si.id} 
                          className={`flex items-center justify-between p-2 rounded-lg border ${si.isPrimary === 1 ? 'bg-primary/5 border-primary/20' : 'bg-muted/50'}`}
                          data-testid={`student-instructor-${si.id}`}
                        >
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6 w-6">
                              <AvatarFallback className="text-[10px]">
                                {staff ? `${staff.firstName?.[0] || ''}${staff.lastName?.[0] || ''}` : '?'}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="text-sm font-medium flex items-center gap-1">
                                {staff ? `${staff.firstName} ${staff.lastName}` : 'Unknown'}
                                {si.isPrimary === 1 && (
                                  <Badge variant="outline" className="text-[10px] px-1 py-0 h-4">Primary</Badge>
                                )}
                              </p>
                              <p className="text-xs text-muted-foreground">{style?.name || 'All styles'}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-6 w-6"
                              onClick={() => handleOpenEditInstructor(si)}
                              title="Edit notes"
                              data-testid={`button-edit-instructor-${si.id}`}
                            >
                              <Pencil className="w-3 h-3" />
                            </Button>
                            {si.isPrimary !== 1 && (
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-6 w-6"
                                onClick={() => handleSetPrimaryInstructor(si.id)}
                                title="Set as primary"
                              >
                                <Star className="w-3 h-3" />
                              </Button>
                            )}
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-6 w-6 text-destructive hover:text-destructive"
                              onClick={() => handleDeleteStudentInstructor(si.id)}
                              title="Remove instructor"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                
                {/* Edit Instructor Dialog */}
                <Dialog open={isEditInstructorOpen} onOpenChange={setIsEditInstructorOpen}>
                  <DialogContent className="max-w-[95vw] sm:max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Edit Instructor Assignment</DialogTitle>
                      <DialogDescription>
                        Update notes for {staffList.find(s => s.id === editingInstructorRecord?.staffId)?.firstName || 'this instructor'}.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label>Notes</Label>
                        <Textarea
                          value={editInstructorNotes}
                          onChange={(e) => setEditInstructorNotes(e.target.value)}
                          placeholder="Any notes about this assignment..."
                          data-testid="input-edit-instructor-notes"
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsEditInstructorOpen(false)}>Cancel</Button>
                      <Button onClick={handleUpdateStudentInstructor} disabled={savingStudentInstructor} data-testid="button-update-instructor">
                        {savingStudentInstructor ? <Loader2 className="w-4 h-4 animate-spin" /> : "Update"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
              
              <div className="space-y-2">
                <Dialog open={isEnrollOpen} onOpenChange={setIsEnrollOpen}>
                  <DialogTrigger asChild>
                    <Button className="w-full bg-primary hover:bg-primary/90 text-white" data-testid="button-add-to-class">
                      <PlusCircle className="w-4 h-4 mr-2" />
                      Add to Class
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-[95vw] sm:max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Enroll Student</DialogTitle>
                      <DialogDescription>
                        Add {student.firstName} to a recurring class or upcoming session.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label>Select Class</Label>
                        <Select onValueChange={setSelectedClassId}>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a class..." />
                          </SelectTrigger>
                          <SelectContent>
                            {classes.map((c) => (
                              <SelectItem key={c.id} value={c.id}>
                                {c.name} - {c.day} {c.time}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsEnrollOpen(false)}>Cancel</Button>
                      <Button onClick={handleEnroll} disabled={!selectedClassId}>Confirm Enrollment</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <Dialog open={isBulkEnrollOpen} onOpenChange={setIsBulkEnrollOpen}>
                  <DialogTrigger asChild>
                    <Button className="w-full" variant="outline" data-testid="button-add-to-all-classes">
                      <PlusCircle className="w-4 h-4 mr-2" />
                      Add to All Classes
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-[95vw] sm:max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Enroll in All Classes</DialogTitle>
                      <DialogDescription>
                        Enroll {student.firstName} in every class. Optionally limit to specific locations — leave all unchecked to enroll across every location.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-3 py-4">
                      <Label>Locations</Label>
                      <div className="border rounded-md p-3 max-h-64 overflow-y-auto space-y-2">
                        {locations.length === 0 && (
                          <p className="text-sm text-muted-foreground">No locations configured. Will enroll in every class.</p>
                        )}
                        {locations.map((loc) => {
                          const checked = bulkEnrollLocations.includes(loc.name);
                          const classCount = classes.filter(c => c.location === loc.name).length;
                          return (
                            <div key={loc.id} className="flex items-center gap-2">
                              <Checkbox
                                id={`loc-${loc.id}`}
                                checked={checked}
                                onCheckedChange={() => {
                                  setBulkEnrollLocations(prev =>
                                    prev.includes(loc.name) ? prev.filter(n => n !== loc.name) : [...prev, loc.name]
                                  );
                                }}
                                data-testid={`checkbox-bulk-location-${loc.id}`}
                              />
                              <Label htmlFor={`loc-${loc.id}`} className="text-sm cursor-pointer flex-1">
                                {loc.name} <span className="text-xs text-muted-foreground">({classCount} class{classCount !== 1 ? 'es' : ''})</span>
                              </Label>
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {bulkEnrollLocations.length === 0
                          ? `Will enroll in all ${classes.length} class${classes.length !== 1 ? 'es' : ''}.`
                          : `Will enroll in ${classes.filter(c => bulkEnrollLocations.includes(c.location)).length} class${classes.filter(c => bulkEnrollLocations.includes(c.location)).length !== 1 ? 'es' : ''} at the selected location${bulkEnrollLocations.length !== 1 ? 's' : ''}.`}
                      </p>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsBulkEnrollOpen(false)} disabled={bulkEnrolling}>Cancel</Button>
                      <Button onClick={handleBulkEnrollAllClasses} disabled={bulkEnrolling} data-testid="button-confirm-bulk-enroll">
                        {bulkEnrolling ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <PlusCircle className="w-4 h-4 mr-2" />}
                        Enroll
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <Dialog open={isMessageOpen} onOpenChange={(open) => { setIsMessageOpen(open); if (!open) { setMessageTitle(""); setMessageContent(""); } }}>
                  <DialogTrigger asChild>
                    <Button className="w-full" variant="outline" data-testid="button-send-message">
                      <Send className="w-4 h-4 mr-2" />
                      Send Message
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-[95vw] sm:max-w-[500px]">
                    <DialogHeader>
                      <DialogTitle>Send Message to {student.firstName}</DialogTitle>
                      <DialogDescription>This message will appear in {student.firstName}'s student portal.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                      <div className="space-y-2">
                        <Label>Subject</Label>
                        <Input value={messageTitle} onChange={e => setMessageTitle(e.target.value)} placeholder="e.g. Belt grading reminder" data-testid="input-message-title" />
                      </div>
                      <div className="space-y-2">
                        <Label>Message</Label>
                        <Textarea value={messageContent} onChange={e => setMessageContent(e.target.value)} placeholder="Type your message here..." rows={4} data-testid="input-message-content" />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsMessageOpen(false)}>Cancel</Button>
                      <Button onClick={handleSendMessage} disabled={sendingMessage || !messageTitle || !messageContent} data-testid="button-confirm-send-message">
                        {sendingMessage ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                        Send
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <Button className="w-full" variant="outline" onClick={handleSendAppInvite} disabled={sendingAppInvite || !student.email} data-testid="button-send-app-invite">
                  {sendingAppInvite ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Smartphone className="w-4 h-4 mr-2" />}
                  Send App Invite
                </Button>

                <Button className="w-full" variant="outline" onClick={handleSendAppLink} disabled={sendingAppLink || !student.email} data-testid="button-send-app-link">
                  {sendingAppLink ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ExternalLink className="w-4 h-4 mr-2" />}
                  Send App Link
                </Button>
                
                <Dialog open={isEditProfileOpen} onOpenChange={setIsEditProfileOpen}>
                  <DialogTrigger asChild>
                    <Button className="w-full" variant="outline">
                      <Edit className="w-4 h-4 mr-2" />
                      Edit Profile
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-[95vw] sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>Edit Student Profile</DialogTitle>
                      <DialogDescription>
                        Update student information and settings.
                      </DialogDescription>
                    </DialogHeader>
                    <Form {...form}>
                      <form onSubmit={form.handleSubmit(onUpdateProfile)} className="space-y-4 py-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="firstName"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>First Name</FormLabel>
                                <FormControl>
                                  <Input {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="lastName"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Last Name</FormLabel>
                                <FormControl>
                                  <Input {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="enrollmentNumber"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Enrollment No.</FormLabel>
                                <FormControl>
                                  <Input {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="email"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Email</FormLabel>
                                <FormControl>
                                  <Input {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="secondaryEmail"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Secondary Email (optional)</FormLabel>
                                <FormControl>
                                  <Input placeholder="parent@example.com" {...field} value={field.value || ""} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="phone"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Phone Number</FormLabel>
                                <FormControl>
                                  <Input {...field} value={field.value || ""} placeholder="+1 234 567 8900" />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="dateOfBirth"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Date of Birth</FormLabel>
                                <FormControl>
                                  <Input {...field} type="date" value={field.value || ""} data-testid="input-date-of-birth" />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="joinDate"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Start Date</FormLabel>
                                <FormControl>
                                  <Input {...field} type="date" value={field.value || ""} data-testid="input-join-date" />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>


                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="role"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Role</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                  <FormControl>
                                    <SelectTrigger>
                                      <SelectValue placeholder="Select role" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    <SelectItem value="Student">Student</SelectItem>
                                    <SelectItem value="Assistant">Assistant</SelectItem>
                                    <SelectItem value="Instructor">Instructor</SelectItem>
                                    <SelectItem value="Master">Master</SelectItem>
                                    <SelectItem value="Program Director">Program Director</SelectItem>
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="status"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Status</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                  <FormControl>
                                    <SelectTrigger>
                                      <SelectValue placeholder="Select status" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    <SelectItem value="active">Active</SelectItem>
                                    <SelectItem value="inactive">Inactive</SelectItem>
                                    <SelectItem value="suspended">Suspended</SelectItem>
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                           <FormField
                            control={form.control}
                            name="country"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Country</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ""}>
                                  <FormControl>
                                    <SelectTrigger data-testid="select-country">
                                      <SelectValue placeholder="Select country..." />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {["England", "Scotland", "Wales", "Northern Ireland", "Ireland", "United Kingdom", "United States", "Canada", "Australia", "New Zealand", "South Africa", "France", "Germany", "Spain", "Italy", "Netherlands", "Belgium", "Portugal", "Brazil", "Japan", "South Korea", "China", "India", "Philippines", "Thailand", "Poland", "Sweden", "Norway", "Denmark", "Finland", "Austria", "Switzerland", "Mexico", "Argentina", "Colombia", "Nigeria", "Kenya", "Ghana", "Egypt", "Other"].map((c) => (
                                      <SelectItem key={c} value={c}>{c}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="nationality"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Nationality (optional)</FormLabel>
                                <FormControl>
                                  <Input placeholder="e.g. British" {...field} value={field.value || ""} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="school"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>School Branch</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ""}>
                                  <FormControl>
                                    <SelectTrigger data-testid="select-school-branch">
                                      <SelectValue placeholder="Select a branch" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {locations.map((location) => (
                                      <SelectItem key={location.id} value={location.name}>
                                        {location.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <Separator className="my-4" />
                        <h4 className="font-medium text-sm mb-3">Address Details</h4>
                        
                        <FormField
                          control={form.control}
                          name="address"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Street Address</FormLabel>
                              <FormControl>
                                <Input {...field} value={field.value || ""} placeholder="123 Main Street" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="city"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>City</FormLabel>
                                <FormControl>
                                  <Input {...field} value={field.value || ""} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="postalCode"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Postal Code</FormLabel>
                                <FormControl>
                                  <Input {...field} value={field.value || ""} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <Separator className="my-4" />
                        <h4 className="font-medium text-sm mb-3">Emergency Contact</h4>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="emergencyContactName"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Contact Name</FormLabel>
                                <FormControl>
                                  <Input {...field} value={field.value || ""} placeholder="Jane Doe" />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="emergencyContactRelation"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Relationship</FormLabel>
                                <FormControl>
                                  <Input {...field} value={field.value || ""} placeholder="Parent, Spouse, etc." />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <FormField
                          control={form.control}
                          name="emergencyContactPhone"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Emergency Phone</FormLabel>
                              <FormControl>
                                <Input {...field} value={field.value || ""} placeholder="+1 234 567 8900" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <Separator className="my-4" />
                        <h4 className="font-medium text-sm mb-3">Medical Information</h4>

                        <FormField
                          control={form.control}
                          name="medicalConditions"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Medical Conditions</FormLabel>
                              <FormControl>
                                <Input {...field} value={field.value || ""} placeholder="e.g., Asthma, Diabetes, Heart condition" data-testid="input-medical-conditions" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="allergies"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Allergies</FormLabel>
                              <FormControl>
                                <Input {...field} value={field.value || ""} placeholder="e.g., Peanuts, Penicillin, Latex" data-testid="input-allergies" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="medications"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Current Medications</FormLabel>
                              <FormControl>
                                <Input {...field} value={field.value || ""} placeholder="e.g., Inhaler, Insulin" data-testid="input-medications" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="medicalNotes"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Additional Notes</FormLabel>
                              <FormControl>
                                <Input {...field} value={field.value || ""} placeholder="Any other medical information" data-testid="input-medical-notes" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="physicianName"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Physician Name</FormLabel>
                                <FormControl>
                                  <Input {...field} value={field.value || ""} placeholder="Dr. Smith" data-testid="input-physician-name" />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="physicianPhone"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Physician Phone</FormLabel>
                                <FormControl>
                                  <Input {...field} value={field.value || ""} placeholder="+1 234 567 8900" data-testid="input-physician-phone" />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <DialogFooter className="mt-6">
                          <Button type="button" variant="outline" onClick={() => setIsEditProfileOpen(false)}>Cancel</Button>
                          <Button type="submit">Update Profile</Button>
                        </DialogFooter>
                      </form>
                    </Form>
                  </DialogContent>
                </Dialog>

                <Dialog open={isConvertToProspectOpen} onOpenChange={setIsConvertToProspectOpen}>
                  <DialogTrigger asChild>
                    <Button className="w-full" variant="outline" data-testid="button-convert-to-prospect">
                      <UserMinus className="w-4 h-4 mr-2" />
                      Convert to Prospect
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Convert to Prospect</DialogTitle>
                      <DialogDescription>
                        This will remove {student.firstName} {student.lastName} as a student and add them to the prospects pipeline. This action cannot be undone.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="py-4 space-y-2 text-sm">
                      <p><strong>Name:</strong> {student.firstName} {student.lastName}</p>
                      {student.email && <p><strong>Email:</strong> {student.email}</p>}
                      {student.phone && <p><strong>Phone:</strong> {student.phone}</p>}
                      {student.rank && <p><strong>Current Rank:</strong> {student.rank}</p>}
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsConvertToProspectOpen(false)}>Cancel</Button>
                      <Button variant="destructive" onClick={handleConvertToProspect} disabled={convertingToProspect} data-testid="button-confirm-convert-to-prospect">
                        {convertingToProspect && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                        Convert to Prospect
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>

              <div className="pt-2 text-xs text-muted-foreground space-y-1">
                {student.dateOfBirth && (
                  <>
                    <div className="flex justify-between">
                      <span>Date of Birth:</span>
                      <span>{student.dateOfBirth}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Age:</span>
                      <span>{(() => {
                        const today = new Date();
                        const birthDate = new Date(student.dateOfBirth!);
                        let age = today.getFullYear() - birthDate.getFullYear();
                        const monthDiff = today.getMonth() - birthDate.getMonth();
                        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
                          age--;
                        }
                        return `${age} years`;
                      })()}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between">
                  <span>Joined:</span>
                  <span>{student.joinDate}</span>
                </div>
                <div className="flex justify-between">
                  <span>Last Class:</span>
                  <span>{student.lastAttendance}</span>
                </div>
                <div className="flex justify-between">
                  <span>Status:</span>
                  <span className="capitalize text-foreground font-medium">{student.status}</span>
                </div>
                {paymentTaskOpen && (
                  <div className="flex items-center gap-2 p-2 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded text-xs text-red-700 dark:text-red-400" data-testid="badge-payment-action">
                    <AlertCircle className="w-3 h-3" />
                    Payments: Action needed
                  </div>
                )}
                <div className="flex items-center justify-between pt-2">
                  <span>Photo Permission:</span>
                  <div className="flex items-center gap-2">
                    <span className="text-foreground font-medium text-xs">
                      {(student as any).photoPermission === 0 ? "No" : "Yes"}
                    </span>
                    <Switch
                      checked={(student as any).photoPermission !== 0}
                      onCheckedChange={async (checked) => {
                        try {
                          const res = await fetch(`/api/students/${student.id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ photoPermission: checked ? 1 : 0 }),
                          });
                          if (res.ok) {
                            updateStudent({ ...student, photoPermission: checked ? 1 : 0 } as any);
                            toast({
                              title: "Updated",
                              description: `Photo permission ${checked ? "granted" : "revoked"}.`,
                            });
                          }
                        } catch (error) {
                          toast({
                            title: "Error",
                            description: "Failed to update photo permission.",
                            variant: "destructive",
                          });
                        }
                      }}
                      data-testid="switch-photo-permission"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span>Max Classes/Week:</span>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min="0"
                      placeholder="Unlimited"
                      value={(student as any).maxClassesPerWeek ?? ""}
                      onChange={async (e) => {
                        const value = e.target.value === "" ? null : parseInt(e.target.value);
                        try {
                          const res = await fetch(`/api/students/${student.id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ maxClassesPerWeek: value }),
                          });
                          if (res.ok) {
                            updateStudent({ ...student, maxClassesPerWeek: value } as any);
                          }
                        } catch (error) {
                          toast({
                            title: "Error",
                            description: "Failed to update class limit.",
                            variant: "destructive",
                          });
                        }
                      }}
                      className="w-20 h-7 text-xs"
                      data-testid="input-max-classes-per-week"
                    />
                  </div>
                </div>
              </div>

              {(student.phone || student.address) && (
                <>
                  <Separator className="my-4" />
                  <div className="text-xs space-y-2">
                    <h4 className="font-medium text-sm text-foreground">Contact Details</h4>
                    {student.phone && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Phone:</span>
                        <a href={`tel:${student.phone}`} className="text-foreground hover:underline">{student.phone}</a>
                      </div>
                    )}
                    {student.address && (
                      <div className="text-muted-foreground">
                        <span className="block mb-1">Address:</span>
                        <span className="text-foreground block pl-2">
                          {student.address}
                          {student.city && <>, {student.city}</>}
                          {student.postalCode && <> {student.postalCode}</>}
                        </span>
                      </div>
                    )}
                  </div>
                </>
              )}

              {student.emergencyContactName && (
                <>
                  <Separator className="my-4" />
                  <div className="text-xs space-y-2">
                    <h4 className="font-medium text-sm text-foreground">Emergency Contact</h4>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Name:</span>
                      <span className="text-foreground">{student.emergencyContactName}</span>
                    </div>
                    {student.emergencyContactRelation && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Relationship:</span>
                        <span className="text-foreground">{student.emergencyContactRelation}</span>
                      </div>
                    )}
                    {student.emergencyContactPhone && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Phone:</span>
                        <a href={`tel:${student.emergencyContactPhone}`} className="text-foreground hover:underline">{student.emergencyContactPhone}</a>
                      </div>
                    )}
                  </div>
                </>
              )}

              {(student.medicalConditions || student.allergies || student.medications || student.medicalNotes || student.physicianName) && (
                <>
                  <Separator className="my-4" />
                  <div className="text-xs space-y-2" data-testid="section-medical-info">
                    <h4 className="font-medium text-sm text-foreground flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-destructive" />
                      Medical Information
                    </h4>
                    {student.medicalConditions && (
                      <div className="text-muted-foreground">
                        <span className="block mb-1">Conditions:</span>
                        <span className="text-foreground block pl-2" data-testid="text-medical-conditions">{student.medicalConditions}</span>
                      </div>
                    )}
                    {student.allergies && (
                      <div className="text-muted-foreground">
                        <span className="block mb-1">Allergies:</span>
                        <span className="text-foreground block pl-2" data-testid="text-allergies">{student.allergies}</span>
                      </div>
                    )}
                    {student.medications && (
                      <div className="text-muted-foreground">
                        <span className="block mb-1">Medications:</span>
                        <span className="text-foreground block pl-2" data-testid="text-medications">{student.medications}</span>
                      </div>
                    )}
                    {student.medicalNotes && (
                      <div className="text-muted-foreground">
                        <span className="block mb-1">Notes:</span>
                        <span className="text-foreground block pl-2" data-testid="text-medical-notes">{student.medicalNotes}</span>
                      </div>
                    )}
                    {student.physicianName && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Physician:</span>
                        <span className="text-foreground" data-testid="text-physician-name">{student.physicianName}</span>
                      </div>
                    )}
                    {student.physicianPhone && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Physician Phone:</span>
                        <a href={`tel:${student.physicianPhone}`} className="text-foreground hover:underline" data-testid="text-physician-phone">{student.physicianPhone}</a>
                      </div>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {paymentHealth && paymentHealth.status !== "ok" && (
            <Card data-testid="card-payment-health" className={
              paymentHealth.status === "failed" ? "border-red-300 dark:border-red-700" :
              paymentHealth.status === "at_risk" ? "border-amber-300 dark:border-amber-700" :
              paymentHealth.status === "needs_mapping" ? "border-blue-300 dark:border-blue-700" : ""
            }>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2" data-testid="title-payment-health">
                  <HeartPulse className="w-4 h-4" />
                  Payment Health
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Status</span>
                  <div>
                    {paymentHealth.status === "failed" && (
                      <Badge variant="destructive" data-testid="badge-health-failed">
                        <AlertCircle className="w-3 h-3 mr-1" />Failed ({paymentHealth.daysPastDue} days past due)
                      </Badge>
                    )}
                    {paymentHealth.status === "at_risk" && (
                      <Badge className="bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/40 dark:text-amber-400 dark:border-amber-700" data-testid="badge-health-at-risk">
                        <AlertCircle className="w-3 h-3 mr-1" />At Risk (Attendance)
                      </Badge>
                    )}
                    {paymentHealth.status === "needs_mapping" && (
                      <Badge className="bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/40 dark:text-blue-400 dark:border-blue-700" data-testid="badge-health-needs-mapping">
                        <AlertCircle className="w-3 h-3 mr-1" />Needs Mapping
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Next Action</span>
                  {paymentHealth.linkedTaskId ? (
                    <div className="flex items-center gap-2">
                      <span className="text-foreground" data-testid="text-task-assignee">
                        Task assigned{paymentHealth.linkedTaskAssigneeName ? ` to ${paymentHealth.linkedTaskAssigneeName}` : ""}{paymentHealth.linkedTaskDueAt ? ` – due ${new Date(paymentHealth.linkedTaskDueAt).toLocaleDateString("en-GB")}` : ""}
                      </span>
                      <Button variant="outline" size="sm" className="h-6 text-[10px] px-2" asChild data-testid="button-open-task">
                        <Link href="/owner-dashboard">Open Task</Link>
                      </Button>
                    </div>
                  ) : (
                    <span className="text-muted-foreground" data-testid="text-no-action">None</span>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Last Attended</span>
                  <div className="flex items-center gap-2">
                    <span className="text-foreground" data-testid="text-last-attended">
                      {paymentHealth.lastAttendedAt
                        ? `${new Date(paymentHealth.lastAttendedAt).toLocaleDateString("en-GB")} (${paymentHealth.daysAbsent} days ago)`
                        : "Never"}
                    </span>
                    {paymentHealth.daysAbsent !== null && paymentHealth.daysAbsent >= 14 && (
                      <Badge variant="outline" className="text-[10px] border-amber-300 text-amber-600 dark:border-amber-600 dark:text-amber-400" data-testid="badge-14day-absence">14-day absence</Badge>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {paymentHealth && paymentHealth.status === "ok" && (
            <Card data-testid="card-payment-health-ok">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2" data-testid="title-payment-health">
                  <HeartPulse className="w-4 h-4" />
                  Payment Health
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs">
                <div className="flex items-center gap-2">
                  <Badge className="bg-green-100 text-green-700 border-green-200 dark:bg-green-900/40 dark:text-green-400 dark:border-green-700" data-testid="badge-health-ok">
                    <CheckCircle2 className="w-3 h-3 mr-1" />OK
                  </Badge>
                  {paymentHealth.lastAttendedAt && (
                    <span className="text-muted-foreground">
                      Last attended: {new Date(paymentHealth.lastAttendedAt).toLocaleDateString("en-GB")}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Leadership Card - only shown when feature is enabled */}
          {isLeadershipEnabled && (
          <>
          <Card data-testid="card-leadership">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="w-5 h-5" />
                Leadership
              </CardTitle>
              <CardDescription>
                Student leadership programme membership
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingLeadership ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-sm font-medium">Leadership Member</Label>
                      <p className="text-xs text-muted-foreground">
                        Enable to add this student to the leadership programme
                      </p>
                    </div>
                    <Switch
                      checked={leadershipEnabled}
                      onCheckedChange={handleLeadershipToggle}
                      data-testid="switch-leadership-toggle"
                    />
                  </div>

                  {!leadershipEnabled ? (
                    <div className="text-sm text-muted-foreground py-4 text-center border-2 border-dashed rounded-lg bg-muted/20">
                      <Award className="w-8 h-8 mx-auto mb-2 opacity-20" />
                      <p>Not currently in the leadership programme.</p>
                    </div>
                  ) : (
                    <div className="space-y-4 pt-2">
                      <Separator />
                      
                      <div className="space-y-2">
                        <Label htmlFor="leadership-level">Leadership Level</Label>
                        <Select value={leadershipTitle || undefined} onValueChange={setLeadershipTitle}>
                          <SelectTrigger id="leadership-level" data-testid="select-leadership-level">
                            <SelectValue placeholder="Select a level..." />
                          </SelectTrigger>
                          <SelectContent>
                            {leadershipLevels.length === 0 ? (
                              <SelectItem value="__no_levels__" disabled>No levels configured</SelectItem>
                            ) : (
                              leadershipLevels.map((level) => (
                                <SelectItem key={level.id} value={level.id}>
                                  {level.name}
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                        {leadershipLevels.length === 0 && (
                          <p className="text-xs text-muted-foreground">
                            No levels set up yet.{" "}
                            <Link href="/leadership-settings" className="text-primary underline hover:no-underline" data-testid="link-leadership-settings">
                              Set up leadership levels
                            </Link>
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="leadership-mentor">Mentor (optional)</Label>
                        <Select value={leadershipMentorId} onValueChange={setLeadershipMentorId}>
                          <SelectTrigger id="leadership-mentor" data-testid="select-leadership-mentor">
                            <SelectValue placeholder="Select a mentor..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No mentor</SelectItem>
                            {staffList.map((staff) => (
                              <SelectItem key={staff.id} value={staff.id}>
                                {staff.firstName} {staff.lastName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="leadership-start-date">Start Date</Label>
                        <Input
                          id="leadership-start-date"
                          type="date"
                          value={leadershipStartDate}
                          onChange={(e) => setLeadershipStartDate(e.target.value)}
                          data-testid="input-leadership-start-date"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="leadership-notes">Notes (optional)</Label>
                        <Textarea
                          id="leadership-notes"
                          placeholder="Additional notes about this student's leadership role..."
                          value={leadershipNotes}
                          onChange={(e) => setLeadershipNotes(e.target.value)}
                          data-testid="input-leadership-notes"
                        />
                      </div>

                      <Button
                        onClick={handleEnableLeadership}
                        disabled={savingLeadership}
                        className="w-full"
                        data-testid="button-save-leadership"
                      >
                        {savingLeadership && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                        Save Leadership
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Leadership Training Card - visible only when leadership is ON */}
          {leadershipEnabled && (
            <Card data-testid="card-leadership-training">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <GraduationCap className="w-5 h-5" />
                      Leadership Training
                    </CardTitle>
                    <CardDescription>
                      Assigned training for this leadership member
                    </CardDescription>
                  </div>
                  <Dialog open={isAssignTrainingOpen} onOpenChange={setIsAssignTrainingOpen}>
                    <DialogTrigger asChild>
                      <Button size="sm" data-testid="button-assign-training">
                        <PlusCircle className="w-4 h-4 mr-2" />
                        Assign Training
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-[95vw] sm:max-w-lg">
                      <DialogHeader>
                        <DialogTitle>Assign Training</DialogTitle>
                        <DialogDescription>
                          Select training from the library to assign to {student?.firstName}.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="training-item">Training Item</Label>
                          <Select value={selectedTrainingItemId} onValueChange={setSelectedTrainingItemId}>
                            <SelectTrigger id="training-item" data-testid="select-training-item">
                              <SelectValue placeholder="Select training..." />
                            </SelectTrigger>
                            <SelectContent>
                              {leadershipDocs.length > 0 && (
                                <>
                                  {leadershipDocs.map((doc) => (
                                    <SelectItem key={`doc-${doc.id}`} value={`doc-${doc.id}`}>
                                      {doc.title}
                                    </SelectItem>
                                  ))}
                                </>
                              )}
                              {trainingItems.length > 0 && (
                                <>
                                  {trainingItems.map((item) => (
                                    <SelectItem key={item.id} value={item.id}>
                                      {item.title}
                                    </SelectItem>
                                  ))}
                                </>
                              )}
                              {trainingItems.length === 0 && leadershipDocs.length === 0 && (
                                <SelectItem value="__no_items__" disabled>No training available</SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                          {trainingItems.length === 0 && leadershipDocs.length === 0 && (
                            <p className="text-xs text-muted-foreground">
                              No training items yet.{" "}
                              <Link href="/leadership-settings" className="text-primary underline hover:no-underline" data-testid="link-training-settings">
                                Create training items
                              </Link>
                            </p>
                          )}
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="custom-message">Custom Message (optional)</Label>
                          <Textarea
                            id="custom-message"
                            placeholder="Add a personal message for the student..."
                            value={assignmentCustomMessage}
                            onChange={(e) => setAssignmentCustomMessage(e.target.value)}
                            data-testid="input-training-message"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="due-date">Due Date (optional)</Label>
                          <Input
                            id="due-date"
                            type="date"
                            value={assignmentDueDate}
                            onChange={(e) => setAssignmentDueDate(e.target.value)}
                            data-testid="input-training-due-date"
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setIsAssignTrainingOpen(false)}>
                          Cancel
                        </Button>
                        <Button
                          onClick={handleAssignTraining}
                          disabled={!selectedTrainingItemId || assigningTraining}
                          data-testid="button-confirm-assign-training"
                        >
                          {assigningTraining && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                          Assign
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {loadingTraining ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : trainingAssignments.length === 0 ? (
                  <div className="text-sm text-muted-foreground py-6 text-center border-2 border-dashed rounded-lg bg-muted/20">
                    <GraduationCap className="w-8 h-8 mx-auto mb-2 opacity-20" />
                    <p>No training assigned yet.</p>
                    <p className="text-xs mt-1">Click "Assign Training" to get started.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {trainingAssignments.slice(0, 5).map((assignment) => (
                      <div
                        key={assignment.id}
                        className="flex items-center justify-between p-3 border rounded-lg"
                        data-testid={`training-assignment-${assignment.id}`}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{getTrainingTitle(assignment)}</p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                            {assignment.assignedAt && (
                              <span>Assigned: {new Date(assignment.assignedAt).toLocaleDateString()}</span>
                            )}
                            {assignment.dueDate && (
                              <span className="text-amber-600">Due: {new Date(assignment.dueDate).toLocaleDateString()}</span>
                            )}
                            {assignment.completedAt && (
                              <span className="text-green-600">Completed: {new Date(assignment.completedAt).toLocaleDateString()}</span>
                            )}
                          </div>
                        </div>
                        <div className="ml-2">
                          {getTrainingStatusBadge(assignment.status)}
                        </div>
                      </div>
                    ))}
                    {trainingAssignments.length > 5 && (
                      <p className="text-xs text-muted-foreground text-center pt-2">
                        +{trainingAssignments.length - 5} more assignments
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Disable Leadership Confirmation Dialog */}
          <Dialog open={isDisableLeadershipOpen} onOpenChange={setIsDisableLeadershipOpen}>
            <DialogContent className="max-w-[95vw] sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Remove from Leadership Programme</DialogTitle>
                <DialogDescription>
                  Are you sure you want to remove {student?.firstName} from the leadership programme? 
                  This will archive their leadership record but not delete it.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsDisableLeadershipOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  variant="destructive" 
                  onClick={handleDisableLeadership}
                  disabled={savingLeadership}
                  data-testid="button-confirm-disable-leadership"
                >
                  {savingLeadership && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Remove from Programme
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          </>
          )}

          {/* Attendance Log */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Attendance Log
              </CardTitle>
              <CardDescription>
                Recent class attendance history
              </CardDescription>
            </CardHeader>
            <CardContent>
              {attendanceHistory.length > 0 ? (
                <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead className="hidden sm:table-cell">Instructor</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attendanceHistory.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell className="font-medium">{record.date}</TableCell>
                        <TableCell>{record.className}</TableCell>
                        <TableCell className="text-muted-foreground text-sm hidden sm:table-cell">{record.instructor}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getStatusIcon(record.status)}
                            {getStatusBadge(record.status)}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                  <Calendar className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p>No attendance records found</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Grading History */}
          <Card className="md:col-span-2" data-testid="card-grading-history">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5" />
                Grading History
              </CardTitle>
              <CardDescription>
                Testing and grading session results
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingGradings ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : gradingHistory.length > 0 ? (
                <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Session</TableHead>
                      <TableHead className="hidden md:table-cell">Template</TableHead>
                      <TableHead>Score</TableHead>
                      <TableHead>Result</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {gradingHistory.map((entry) => {
                      const belt = availableBelts.find(b => b.id === entry.targetBeltId);
                      return (
                        <TableRow key={entry.sessionId} data-testid={`row-grading-${entry.sessionId}`}>
                          <TableCell className="font-medium">
                            {entry.date ? new Date(entry.date + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                          </TableCell>
                          <TableCell>
                            <Link href="/grading-sessions" className="text-primary hover:underline">
                              {entry.sessionName}
                            </Link>
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm hidden md:table-cell">
                            {entry.templateName}
                            {belt && (
                              <span className="ml-2">
                                <BeltBadge color={belt.color || belt.name} secondaryColor={belt.secondaryColor} beltDisplayType={belt.beltDisplayType} />
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <span className="font-medium">{entry.earnedPoints}/{entry.totalPoints}</span>
                            <span className="text-muted-foreground text-xs ml-1">({entry.percentage}%)</span>
                          </TableCell>
                          <TableCell>
                            {entry.overallResult === "pass" ? (
                              <Badge variant="default" className="bg-green-600">Pass</Badge>
                            ) : entry.overallResult === "fail" ? (
                              <Badge variant="destructive">Fail</Badge>
                            ) : (
                              <Badge variant="secondary">Pending</Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                  <ClipboardCheck className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p>No grading records found</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Belt Eligibility */}
          <Card className="md:col-span-2" data-testid="card-belt-eligibility">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5" />
                Belt Eligibility
              </CardTitle>
              <CardDescription>
                Progress toward next belt promotion for each style
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingStudentStyles ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : studentStylesList.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                  <Award className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p>No styles assigned to this student</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {studentStylesList.map((studentStyle) => {
                    const styleName = stylesList.find(s => s.id === studentStyle.styleId)?.name || "Unknown Style";
                    const beltSystemName = beltSystemsList.find(bs => bs.id === studentStyle.beltSystemId)?.name || "Unknown System";
                    const styleProgress = getStyleEligibilityProgress(studentStyle);
                    
                    return (
                      <div key={studentStyle.id} className="space-y-4 p-4 border rounded-lg">
                        <div className="flex items-center justify-between">
                          <h4 className="font-medium text-lg">{styleName}</h4>
                          <Badge variant="outline">{beltSystemName}</Badge>
                        </div>
                        
                        {styleProgress ? (
                          <>
                            <div className="flex flex-col md:flex-row md:items-center gap-4 p-4 bg-muted/30 rounded-lg">
                              <div className="flex-1">
                                <p className="text-sm text-muted-foreground mb-1">Current Belt</p>
                                <div className="flex items-center gap-2">
                                  <BeltBadge color={styleProgress.currentBelt?.color || studentStyle.beltColor || '#808080'} secondaryColor={styleProgress.currentBelt?.secondaryColor} beltDisplayType={styleProgress.currentBelt?.beltDisplayType} className="w-16 h-6" />
                                  <span className="font-medium">{styleProgress.currentBelt?.name || studentStyle.beltName || 'Not set'}</span>
                                </div>
                              </div>
                              {styleProgress.nextBelt ? (
                                <>
                                  <div className="text-2xl text-muted-foreground">→</div>
                                  <div className="flex-1">
                                    <p className="text-sm text-muted-foreground mb-1">Next Belt</p>
                                    <div className="flex items-center gap-2">
                                      <BeltBadge color={styleProgress.nextBelt.color} secondaryColor={styleProgress.nextBelt.secondaryColor} beltDisplayType={styleProgress.nextBelt.beltDisplayType} className="w-16 h-6" />
                                      <span className="font-medium">{styleProgress.nextBelt.name}</span>
                                    </div>
                                  </div>
                                </>
                              ) : (
                                <div className="flex-1 text-center">
                                  <Badge variant="secondary" className="bg-green-100 text-green-800">Highest Rank Achieved</Badge>
                                </div>
                              )}
                            </div>
                            
                            {styleProgress.nextBelt && styleProgress.noRequirementsConfigured && (
                              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                <p className="text-sm text-amber-700">No belt requirements configured for {styleProgress.nextBelt.name}. Set up requirements in Belt Management to track eligibility progress.</p>
                                <p className="text-xs text-amber-600 mt-1">Total attendance (present): {styleProgress.attendanceCount}</p>
                              </div>
                            )}
                            {styleProgress.nextBelt && !styleProgress.noRequirementsConfigured && (
                              <div className="grid md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                  <div className="flex justify-between items-center">
                                    <span className="text-sm font-medium">Attendance Progress</span>
                                    <span className="text-sm text-muted-foreground">
                                      {styleProgress.attendanceCount}/{styleProgress.requiredAttendance}
                                    </span>
                                  </div>
                                  <div className="w-full bg-secondary h-2.5 rounded-full">
                                    <div 
                                      className={`h-2.5 rounded-full transition-all ${
                                        styleProgress.requiredAttendance > 0 && styleProgress.attendanceCount >= styleProgress.requiredAttendance
                                          ? 'bg-green-500' 
                                          : styleProgress.requiredAttendance > 0 && (styleProgress.attendanceCount / styleProgress.requiredAttendance) >= 0.8
                                            ? 'bg-amber-500'
                                            : 'bg-red-500'
                                      }`}
                                      style={{ width: `${Math.min(100, styleProgress.requiredAttendance > 0 ? (styleProgress.attendanceCount / styleProgress.requiredAttendance) * 100 : 0)}%` }}
                                    />
                                  </div>
                                </div>
                                <div className="space-y-2">
                                  <div className="flex justify-between items-center">
                                    <span className="text-sm font-medium">Workshop Progress</span>
                                    <span className="text-sm text-muted-foreground">
                                      {styleProgress.workshopCount}/{styleProgress.requiredWorkshops}
                                    </span>
                                  </div>
                                  <div className="w-full bg-secondary h-2.5 rounded-full">
                                    <div 
                                      className={`h-2.5 rounded-full transition-all ${
                                        styleProgress.requiredWorkshops > 0 && styleProgress.workshopCount >= styleProgress.requiredWorkshops
                                          ? 'bg-green-500' 
                                          : styleProgress.requiredWorkshops > 0 && (styleProgress.workshopCount / styleProgress.requiredWorkshops) >= 0.8
                                            ? 'bg-amber-500'
                                            : 'bg-red-500'
                                      }`}
                                      style={{ width: `${Math.min(100, styleProgress.requiredWorkshops > 0 ? (styleProgress.workshopCount / styleProgress.requiredWorkshops) * 100 : 0)}%` }}
                                    />
                                  </div>
                                </div>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="text-center py-4 text-muted-foreground text-sm">
                            <p>No belt system configured for this style</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  
                  <Separator />

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label className="flex items-center gap-2">
                          <Shield className="w-4 h-4 text-purple-500" />
                          Instructor Override
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Override eligibility requirements for this student
                        </p>
                      </div>
                      <Switch
                        checked={eligibilityOverride}
                        onCheckedChange={setEligibilityOverride}
                        data-testid="switch-eligibility-override"
                      />
                    </div>
                    {eligibilityOverride && (
                      <div className="space-y-2">
                        <Label>Override Reason</Label>
                        <Textarea
                          placeholder="Enter reason for override..."
                          value={overrideReason}
                          onChange={(e) => setOverrideReason(e.target.value)}
                          data-testid="input-override-reason"
                        />
                      </div>
                    )}
                    <Button 
                      onClick={handleSaveOverride} 
                      disabled={savingOverride}
                      variant="outline"
                      data-testid="button-save-override"
                    >
                      {savingOverride && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Save Override Settings
                    </Button>
                  </div>
                </div>
              )}

              <Separator className="my-6" />

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium">Workshop Records</h4>
                      <Dialog open={isAddWorkshopOpen} onOpenChange={setIsAddWorkshopOpen}>
                        <DialogTrigger asChild>
                          <Button size="sm" variant="outline" data-testid="button-add-workshop">
                            <PlusCircle className="w-4 h-4 mr-2" />
                            Add Workshop
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-[95vw] sm:max-w-lg">
                          <DialogHeader>
                            <DialogTitle>Add Workshop Record</DialogTitle>
                            <DialogDescription>Record a workshop attendance for this student</DialogDescription>
                          </DialogHeader>
                          <div className="grid gap-4 py-4">
                            <div className="grid gap-2">
                              <Label>Workshop Name</Label>
                              <Input
                                placeholder="Enter workshop name"
                                value={newWorkshopName}
                                onChange={(e) => setNewWorkshopName(e.target.value)}
                                data-testid="input-workshop-name"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label>Date</Label>
                              <Input
                                type="date"
                                value={newWorkshopDate}
                                onChange={(e) => setNewWorkshopDate(e.target.value)}
                                data-testid="input-workshop-date"
                              />
                            </div>
                          </div>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setIsAddWorkshopOpen(false)}>Cancel</Button>
                            <Button 
                              onClick={handleAddWorkshop}
                              disabled={!newWorkshopName || !newWorkshopDate || savingWorkshop}
                              data-testid="button-confirm-add-workshop"
                            >
                              {savingWorkshop && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                              Add Workshop
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                    {workshopRecords.length > 0 ? (
                      <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Workshop</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {workshopRecords.map((record) => (
                            <TableRow key={record.id}>
                              <TableCell className="font-medium">{record.workshopName}</TableCell>
                              <TableCell>{record.date}</TableCell>
                              <TableCell className="text-right">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleDeleteWorkshop(record.id)}
                                  data-testid={`button-delete-workshop-${record.id}`}
                                >
                                  <Trash2 className="w-4 h-4 text-destructive" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      </div>
                    ) : (
                      <div className="text-center py-4 text-muted-foreground text-sm">
                        No workshop records yet
                      </div>
                    )}
                  </div>

                  <Separator className="my-6" />

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium">Belt History</h4>
                      <Dialog open={isAddBeltHistoryOpen} onOpenChange={setIsAddBeltHistoryOpen}>
                        <DialogTrigger asChild>
                          <Button size="sm" variant="outline" data-testid="button-add-belt-history">
                            <PlusCircle className="w-4 h-4 mr-2" />
                            Add Belt Record
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-[95vw] sm:max-w-lg">
                          <DialogHeader>
                            <DialogTitle>Add Belt History Record</DialogTitle>
                            <DialogDescription>Record a belt passed for this student</DialogDescription>
                          </DialogHeader>
                          <div className="grid gap-4 py-4">
                            <div className="grid gap-2">
                              <Label>Belt</Label>
                              <Select value={newBeltHistoryBeltId} onValueChange={setNewBeltHistoryBeltId}>
                                <SelectTrigger data-testid="select-belt-history-belt">
                                  <SelectValue placeholder="Select belt" />
                                </SelectTrigger>
                                <SelectContent className="max-h-60 overflow-y-auto">
                                  {availableBelts.map(belt => (
                                    <SelectItem key={belt.id} value={belt.id}>
                                      <div className="flex items-center gap-2">
                                        <BeltBadge color={belt.color} secondaryColor={belt.secondaryColor} beltDisplayType={belt.beltDisplayType} className="w-10 h-4" />
                                        {belt.name}
                                      </div>
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="grid gap-2">
                              <Label>Date Passed</Label>
                              <Input
                                type="date"
                                value={newBeltHistoryDate}
                                onChange={(e) => setNewBeltHistoryDate(e.target.value)}
                                data-testid="input-belt-history-date"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label>Notes (Optional)</Label>
                              <Textarea
                                placeholder="Any notes about this belt test..."
                                value={newBeltHistoryNotes}
                                onChange={(e) => setNewBeltHistoryNotes(e.target.value)}
                                data-testid="input-belt-history-notes"
                              />
                            </div>
                          </div>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setIsAddBeltHistoryOpen(false)}>Cancel</Button>
                            <Button 
                              onClick={handleAddBeltHistory}
                              disabled={!newBeltHistoryBeltId || !newBeltHistoryDate || savingBeltHistory}
                              data-testid="button-confirm-add-belt-history"
                            >
                              {savingBeltHistory && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                              Add Record
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                    {beltHistory.length > 0 ? (
                      <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Belt</TableHead>
                            <TableHead>Date Passed</TableHead>
                            <TableHead className="hidden sm:table-cell">Notes</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {beltHistory.map((record) => {
                            const belt = availableBelts.find(b => b.id === record.beltRankId);
                            return (
                              <TableRow key={record.id}>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    {belt && <BeltBadge color={belt.color} secondaryColor={belt.secondaryColor} beltDisplayType={belt.beltDisplayType} className="w-10 h-4" />}
                                    <span className="font-medium">{record.beltName}</span>
                                  </div>
                                </TableCell>
                                <TableCell>{record.datePassed}</TableCell>
                                <TableCell className="text-muted-foreground text-sm max-w-32 truncate hidden sm:table-cell">
                                  {record.notes || "-"}
                                </TableCell>
                                <TableCell className="text-right">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleDeleteBeltHistory(record.id)}
                                    data-testid={`button-delete-belt-history-${record.id}`}
                                  >
                                    <Trash2 className="w-4 h-4 text-destructive" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                      </div>
                    ) : (
                      <div className="text-center py-4 text-muted-foreground text-sm">
                        No belt history records yet
                      </div>
                    )}
                  </div>
            </CardContent>
          </Card>

          {/* Programmes & Payments */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                Programmes & Payments
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingProgrammes ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : studentProgrammes.length > 0 ? (
                <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Programme</TableHead>
                      <TableHead className="hidden sm:table-cell">Billing</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden md:table-cell">Payment</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {studentProgrammes.map((sp) => {
                      const programme = sp.programme || programmes.find(p => p.id === sp.programmeId);
                      return (
                        <TableRow key={sp.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{programme?.name || "Unknown"}</p>
                              {programme && (
                                <p className="text-xs text-muted-foreground">{formatAmount(programme.amount, programme.currency)}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            {programme && <Badge variant="outline">{formatBillingType(programme.billingType)}</Badge>}
                          </TableCell>
                          <TableCell>
                            <Badge variant={sp.status === "active" ? "default" : "secondary"}>
                              {sp.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            {editingPaymentLink === sp.id ? (
                              <div className="flex gap-2 items-center">
                                <Select 
                                  value={selectedPaymentLinkId} 
                                  onValueChange={setSelectedPaymentLinkId}
                                  disabled={loadingPaymentLinks}
                                >
                                  <SelectTrigger className="w-48 h-8 text-xs" data-testid={`select-payment-link-${sp.id}`}>
                                    {loadingPaymentLinks ? (
                                      <span className="text-muted-foreground">Loading...</span>
                                    ) : (
                                      <SelectValue placeholder="Select payment link" />
                                    )}
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="none">No link</SelectItem>
                                    {getAvailablePaymentLinksForProgramme(sp.programmeId).map((link) => (
                                      <SelectItem key={link.id} value={link.id}>
                                        {link.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <Button 
                                  size="sm" 
                                  variant="default" 
                                  onClick={() => handleSavePaymentLink(sp.id)} 
                                  disabled={loadingPaymentLinks || savingPaymentLinkId === sp.id}
                                  data-testid={`button-save-payment-link-${sp.id}`}
                                >
                                  {savingPaymentLinkId === sp.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : "Save"}
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => setEditingPaymentLink(null)} disabled={savingPaymentLinkId === sp.id}>
                                  Cancel
                                </Button>
                              </div>
                            ) : (() => {
                              const link = getPaymentLinkById(sp.paymentLinkId);
                              return link ? (
                                <div className="flex items-center gap-2">
                                  <span className="text-xs truncate max-w-24">{link.name}</span>
                                  <Button 
                                    size="sm" 
                                    variant="default"
                                    onClick={() => window.open(link.url, '_blank')}
                                    data-testid={`button-open-payment-link-${sp.id}`}
                                  >
                                    <ExternalLink className="w-3 h-3 mr-1" />
                                    Open Link
                                  </Button>
                                  <Button size="sm" variant="ghost" onClick={() => startEditingPaymentLink(sp)} data-testid={`button-edit-payment-link-${sp.id}`}>
                                    <Pencil className="w-3 h-3" />
                                  </Button>
                                </div>
                              ) : paymentLinks.length > 0 ? (
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  onClick={() => startEditingPaymentLink(sp)}
                                  data-testid={`button-add-payment-link-${sp.id}`}
                                >
                                  <CreditCard className="w-3 h-3 mr-1" />
                                  Assign Link
                                </Button>
                              ) : (
                                <span className="text-xs text-muted-foreground">No links configured</span>
                              );
                            })()}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleRemoveProgramme(sp.id)}
                              data-testid={`button-remove-programme-${sp.id}`}
                            >
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                  <CreditCard className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p>Not enrolled in any programmes</p>
                </div>
              )}
              
              <div className="mt-4 pt-4 border-t">
                <Dialog open={isEnrollProgrammeOpen} onOpenChange={setIsEnrollProgrammeOpen}>
                  <DialogTrigger asChild>
                    <Button disabled={availableProgrammes.length === 0} data-testid="button-enroll-programme">
                      <PlusCircle className="w-4 h-4 mr-2" />
                      Enroll in Programme
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-[95vw] sm:max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Enroll in Programme</DialogTitle>
                      <DialogDescription>
                        Add {student?.firstName} to a payment programme for recurring billing.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label>Select Programme</Label>
                        <Select value={selectedProgrammeId} onValueChange={setSelectedProgrammeId}>
                          <SelectTrigger data-testid="select-programme">
                            <SelectValue placeholder="Choose a programme" />
                          </SelectTrigger>
                          <SelectContent>
                            {availableProgrammes.map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.name} - {formatAmount(p.amount, p.currency)} ({formatBillingType(p.billingType)})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsEnrollProgrammeOpen(false)}>Cancel</Button>
                      <Button 
                        onClick={handleEnrollProgramme} 
                        disabled={!selectedProgrammeId || enrollingProgramme}
                        data-testid="button-confirm-enroll"
                      >
                        {enrollingProgramme ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Enrolling...
                          </>
                        ) : (
                          "Enroll"
                        )}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
                {availableProgrammes.length === 0 && programmes.length > 0 && (
                  <p className="text-xs text-muted-foreground mt-2">Already enrolled in all available programmes</p>
                )}
                {programmes.length === 0 && (
                  <p className="text-xs text-muted-foreground mt-2">
                    No programmes configured. <Link href="/settings" className="text-primary hover:underline">Create one in Settings</Link>
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Task Stripes */}
          <Card className="md:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Award className="w-5 h-5" />
                  Task Stripes
                </CardTitle>
                <CardDescription>Track physical and life skills achievements</CardDescription>
              </div>
              <Dialog open={isAwardStripeOpen} onOpenChange={(open) => {
                setIsAwardStripeOpen(open);
                if (!open) {
                  setSelectedStripeTypeId("");
                  setStripeNotes("");
                }
              }}>
                <DialogTrigger asChild>
                  <Button size="sm" disabled={taskStripeTypes.length === 0} data-testid="button-award-task-stripe">
                    <PlusCircle className="w-4 h-4 mr-2" />
                    Award Stripe
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-[95vw] sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>Award Task Stripe</DialogTitle>
                    <DialogDescription>
                      Award {student?.firstName} a task stripe for completing a skill or task.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label>Select Stripe</Label>
                      <Select value={selectedStripeTypeId} onValueChange={setSelectedStripeTypeId}>
                        <SelectTrigger data-testid="select-task-stripe-type">
                          <SelectValue placeholder="Choose a stripe to award" />
                        </SelectTrigger>
                        <SelectContent>
                          {taskStripeTypes.filter(t => t.category === 'physical').length > 0 && (
                            <>
                              <div className="px-2 py-1 text-xs text-muted-foreground font-medium">Physical Tasks</div>
                              {taskStripeTypes.filter(t => t.category === 'physical').map((t) => (
                                <SelectItem key={t.id} value={t.id}>
                                  <div className="flex items-center gap-2">
                                    <div className="w-4 h-2 rounded" style={{ backgroundColor: t.colour }}></div>
                                    {t.name}
                                  </div>
                                </SelectItem>
                              ))}
                            </>
                          )}
                          {taskStripeTypes.filter(t => t.category === 'life_skills').length > 0 && (
                            <>
                              <div className="px-2 py-1 text-xs text-muted-foreground font-medium mt-1">Life Skills Tasks</div>
                              {taskStripeTypes.filter(t => t.category === 'life_skills').map((t) => (
                                <SelectItem key={t.id} value={t.id}>
                                  <div className="flex items-center gap-2">
                                    <div className="w-4 h-2 rounded" style={{ backgroundColor: t.colour }}></div>
                                    {t.name}
                                  </div>
                                </SelectItem>
                              ))}
                            </>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label>Notes (Optional)</Label>
                      <Input
                        value={stripeNotes}
                        onChange={(e) => setStripeNotes(e.target.value)}
                        placeholder="e.g. Completed 50 push-ups"
                        data-testid="input-task-stripe-notes"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAwardStripeOpen(false)}>Cancel</Button>
                    <Button 
                      onClick={awardTaskStripe} 
                      disabled={!selectedStripeTypeId || awardingStripe}
                      data-testid="button-confirm-award-stripe"
                    >
                      {awardingStripe ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Awarding...
                        </>
                      ) : (
                        "Award Stripe"
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {loadingTaskStripes ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : studentTaskStripes.length > 0 ? (
                <div className="space-y-4">
                  {/* Physical Task Stripes */}
                  {studentTaskStripes.filter(s => {
                    const type = s.stripeType || taskStripeTypes.find(t => t.id === s.stripeTypeId);
                    return type?.category === 'physical';
                  }).length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                        Physical Task Stripes
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {studentTaskStripes.filter(s => {
                          const type = s.stripeType || taskStripeTypes.find(t => t.id === s.stripeTypeId);
                          return type?.category === 'physical';
                        }).map((stripe) => {
                          const type = stripe.stripeType || taskStripeTypes.find(t => t.id === stripe.stripeTypeId);
                          return (
                            <div 
                              key={stripe.id} 
                              className="flex items-center gap-2 bg-muted px-3 py-1.5 rounded-full group"
                              data-testid={`task-stripe-${stripe.id}`}
                            >
                              <div className="w-4 h-2 rounded" style={{ backgroundColor: type?.colour || '#888' }}></div>
                              <span className="text-sm">{type?.name || 'Unknown'}</span>
                              {stripe.notes && (
                                <span className="text-xs text-muted-foreground">({stripe.notes})</span>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity"
                                onClick={() => removeTaskStripe(stripe.id)}
                                data-testid={`button-remove-stripe-${stripe.id}`}
                              >
                                <Trash2 className="w-3 h-3 text-destructive" />
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Life Skills Task Stripes */}
                  {studentTaskStripes.filter(s => {
                    const type = s.stripeType || taskStripeTypes.find(t => t.id === s.stripeTypeId);
                    return type?.category === 'life_skills';
                  }).length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-green-500"></div>
                        Life Skills Task Stripes
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {studentTaskStripes.filter(s => {
                          const type = s.stripeType || taskStripeTypes.find(t => t.id === s.stripeTypeId);
                          return type?.category === 'life_skills';
                        }).map((stripe) => {
                          const type = stripe.stripeType || taskStripeTypes.find(t => t.id === stripe.stripeTypeId);
                          return (
                            <div 
                              key={stripe.id} 
                              className="flex items-center gap-2 bg-muted px-3 py-1.5 rounded-full group"
                              data-testid={`task-stripe-${stripe.id}`}
                            >
                              <div className="w-4 h-2 rounded" style={{ backgroundColor: type?.colour || '#888' }}></div>
                              <span className="text-sm">{type?.name || 'Unknown'}</span>
                              {stripe.notes && (
                                <span className="text-xs text-muted-foreground">({stripe.notes})</span>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity"
                                onClick={() => removeTaskStripe(stripe.id)}
                                data-testid={`button-remove-stripe-${stripe.id}`}
                              >
                                <Trash2 className="w-3 h-3 text-destructive" />
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                  <Award className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p>No task stripes awarded yet</p>
                  {taskStripeTypes.length === 0 && (
                    <p className="text-xs mt-1">
                      <Link href="/settings" className="text-primary hover:underline">Configure task stripes in Settings</Link>
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Student Uploads */}
          <Card className="md:col-span-2">
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Student Uploads
                </CardTitle>
                <CardDescription>Files uploaded by parent/guardian from the portal</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {loadingUploads ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : studentUploads.length > 0 ? (
                <div className="space-y-2">
                  {studentUploads.map((upload) => (
                    <div 
                      key={upload.id} 
                      className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                      data-testid={`upload-item-${upload.id}`}
                    >
                      <div className="flex items-center gap-3">
                        <File className="w-5 h-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium text-sm">{upload.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {upload.fileName} • {new Date(upload.createdAt).toLocaleDateString()}
                            {upload.description && ` • ${upload.description}`}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDownloadUpload(upload)}
                        disabled={downloadingUploadId === upload.id}
                        data-testid={`button-download-upload-${upload.id}`}
                      >
                        {downloadingUploadId === upload.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <Download className="w-4 h-4 mr-1" />
                            Download
                          </>
                        )}
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                  <FileText className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p>No uploads from the student portal yet</p>
                </div>
              )}
            </CardContent>
          </Card>

          {studentId && (
            <>
              <StudentPulseSummary studentId={studentId} />
              <StudentPulseTimeline studentId={studentId} viewerRole={(currentUser as any)?.role} />
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
