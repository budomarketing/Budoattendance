
import Layout from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ClassSession, AttendanceRecord, Student } from "@/lib/mock-data";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Calendar, Clock, MapPin, Users, Plus, CheckCircle2, XCircle, MoreVertical, UserPlus, Trash2, Pencil, Trash, User, Star, QrCode, Loader2, RefreshCw, ChevronLeft, ChevronRight, CalendarDays, CalendarRange, Search, ClipboardList, ChevronDown, ChevronUp, BarChart3, TrendingUp, X } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { awardTypesApi, studentAwardsApi, attendanceApi, attendanceSessionsApi, trialBookingsApi, AwardType, AttendanceSessionData, TrialBookingWithProspect } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import QRCode from "react-qr-code";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useStore } from "@/lib/store";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Area, AreaChart } from "recharts";

function AttendanceWeeklyChart({ data }: { data: any[] }) {
  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} className="text-muted-foreground" />
          <YAxis tick={{ fontSize: 11 }} className="text-muted-foreground" />
          <Tooltip
            contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))' }}
            labelStyle={{ fontWeight: 600, marginBottom: 4 }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="present" name="Present" fill="#22c55e" radius={[4, 4, 0, 0]} />
          <Bar dataKey="absent" name="Absent" fill="#ef4444" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function AttendanceDailyChart({ data }: { data: any[] }) {
  return (
    <div className="h-[250px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
          <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" className="text-muted-foreground" />
          <YAxis tick={{ fontSize: 11 }} unit="%" domain={[0, 100]} className="text-muted-foreground" />
          <Tooltip
            contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))' }}
            formatter={(value: number) => [`${value}%`, 'Attendance Rate']}
          />
          <Area type="monotone" dataKey="rate" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.15} strokeWidth={2} dot={{ r: 2 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

const classSchema = z.object({
  name: z.string().min(2, "Class name is required"),
  instructor: z.string().min(2, "Instructor name is required"),
  day: z.string(),
  time: z.string().min(1, "Time is required"),
  duration: z.coerce.number().min(15, "Duration must be at least 15 mins"),
  capacity: z.coerce.number().min(1, "Capacity must be at least 1"),
  location: z.string().min(2, "Location is required"),
  level: z.string().min(1, "Level is required"),
  classType: z.string().default('training'),
  recurrence: z.string().default('weekly'),
});

const CLASS_TYPES = [
  { value: 'training', label: 'Training' },
  { value: '1to1', label: '1-to-1' },
  { value: 'belt_test', label: 'Belt Test' },
  { value: 'workshop', label: 'Workshop' },
  { value: 'seminar', label: 'Seminar' },
];

const RECURRENCE_OPTIONS = [
  { value: 'one_off', label: 'One Off Class' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
];

type ClassFormValues = z.infer<typeof classSchema>;

export default function Classes() {
  const { classes, students, locations, addClass, updateClass, deleteClass, enrollStudent, unenrollStudent, markAttendance, addStudent } = useStore();
  const [selectedClass, setSelectedClass] = useState<ClassSession | null>(null);
  const [isAttendanceOpen, setIsAttendanceOpen] = useState(false);
  const [isManageStudentsOpen, setIsManageStudentsOpen] = useState(false);
  const [isCreateClassOpen, setIsCreateClassOpen] = useState(false);
  const [isEditClassOpen, setIsEditClassOpen] = useState(false);
  const [attendanceState, setAttendanceState] = useState<Record<string, 'present' | 'absent' | 'unset'>>({});
  const [studentToAdd, setStudentToAdd] = useState("");
  const [rosterSearch, setRosterSearch] = useState("");
  const [adhocStudentId, setAdhocStudentId] = useState("");
  const [adhocSearch, setAdhocSearch] = useState("");
  const [adhocStudentIds, setAdhocStudentIds] = useState<string[]>([]);
  const [adhocIsCatchUp, setAdhocIsCatchUp] = useState(false);
  const [catchUpStudents, setCatchUpStudents] = useState<Set<string>>(new Set());
  const [selectedAttendanceDate, setSelectedAttendanceDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const latestRequestRef = useRef<{ classId: string; date: string } | null>(null);
  const [walkinDialogOpen, setWalkinDialogOpen] = useState(false);
  const [walkinForm, setWalkinForm] = useState({ firstName: "", lastName: "", email: "" });
  const [awardTypes, setAwardTypes] = useState<AwardType[]>([]);
  const [awardingStudentId, setAwardingStudentId] = useState<string | null>(null);
  const [qrDialogOpen, setQrDialogOpen] = useState(false);
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrClassName, setQrClassName] = useState<string>("");
  const [currentSession, setCurrentSession] = useState<AttendanceSessionData | null>(null);
  const [deletingSession, setDeletingSession] = useState(false);
  const [attendanceSearch, setAttendanceSearch] = useState("");
  const [classLogExpanded, setClassLogExpanded] = useState(false);
  const [classLogTemplate, setClassLogTemplate] = useState<{ template: any; fields: any[] } | null>(null);
  const [classLogFieldValues, setClassLogFieldValues] = useState<Record<string, string>>({});
  const [classLogNotes, setClassLogNotes] = useState("");
  const [classLogSubmitting, setClassLogSubmitting] = useState(false);
  const [classLogSubmitted, setClassLogSubmitted] = useState(false);
  const { toast } = useToast();

  const { data: trialProspects = [] } = useQuery<TrialBookingWithProspect[]>({
    queryKey: ["/api/trial-bookings/class", selectedClass?.id],
    queryFn: () => selectedClass ? trialBookingsApi.getByClass(selectedClass.id) : Promise.resolve([]),
    enabled: isAttendanceOpen && !!selectedClass,
  });

  useEffect(() => {
    if (isAttendanceOpen) {
      awardTypesApi.getAll().then(types => setAwardTypes(types.filter(t => t.isActive))).catch(() => {});
      fetch('/api/class-log-templates', { credentials: 'include' })
        .then(res => res.ok ? res.json() : [])
        .then(templates => {
          const active = templates.find((t: any) => t.isActive === 1);
          if (active) {
            fetch(`/api/class-log-templates/${active.id}/fields`, { credentials: 'include' })
              .then(res => res.ok ? res.json() : [])
              .then(fields => setClassLogTemplate({ template: active, fields }))
              .catch(() => setClassLogTemplate(null));
          } else {
            setClassLogTemplate(null);
          }
        })
        .catch(() => setClassLogTemplate(null));
      setClassLogFieldValues({});
      setClassLogNotes("");
      setClassLogSubmitted(false);
      setClassLogExpanded(false);
    }
  }, [isAttendanceOpen]);

  useEffect(() => {
    if (trialProspects.length > 0) {
      setAttendanceState(prev => {
        const updated = { ...prev };
        trialProspects.forEach(tb => {
          const trialId = `prospect-${tb.prospectId}`;
          if (!updated[trialId] && tb.startAt === selectedAttendanceDate) {
            updated[trialId] = 'present';
          }
        });
        return updated;
      });
    }
  }, [trialProspects, selectedAttendanceDate]);

  const handleAwardStudent = async (studentId: string, awardTypeId: string) => {
    try {
      await studentAwardsApi.create(studentId, { awardTypeId });
      const awardType = awardTypes.find(t => t.id === awardTypeId);
      toast({ title: "Award Given!", description: `${awardType?.name || 'Award'} points awarded.` });
      setAwardingStudentId(null);
    } catch (error) {
      toast({ title: "Failed to Award", description: "Could not award points.", variant: "destructive" });
    }
  };

  const getPermanentQrCode = async () => {
    if (!selectedClass) return;
    setQrLoading(true);
    try {
      const res = await fetch(`/api/classes/${selectedClass.id}/permanent-qr`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const data = await res.json();
      if (res.ok) {
        setQrToken(data.token);
        setQrClassName(data.className);
      } else {
        toast({ title: "Error", description: data.message || "Failed to get QR code", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Failed to generate QR code", variant: "destructive" });
    } finally {
      setQrLoading(false);
    }
  };

  const getQrUrl = () => {
    if (!qrToken) return "";
    return `${window.location.origin}/permanent-check-in/${qrToken}`;
  };

  const handlePrintQr = () => {
    const printContent = document.getElementById('qr-print-area');
    if (!printContent) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>QR Code - ${qrClassName}</title>
          <style>
            body { font-family: sans-serif; text-align: center; padding: 40px; }
            h1 { font-size: 24px; margin-bottom: 20px; }
            p { font-size: 14px; color: #666; margin-top: 20px; }
            .qr-container { display: inline-block; padding: 20px; border: 2px solid #ccc; border-radius: 10px; }
          </style>
        </head>
        <body>
          <h1>${qrClassName}</h1>
          <div class="qr-container">
            ${printContent.innerHTML}
          </div>
          <p>Scan this QR code with your phone to check in</p>
          <p style="font-size: 12px; color: #999;">Enter your enrolment number to complete check-in</p>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  const pendingAttendanceDateRef = useRef<string | null>(null);

  const toLocalDateString = (d: Date): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const openAttendanceForDate = (session: ClassSession, date: Date) => {
    const dateStr = toLocalDateString(date);
    pendingAttendanceDateRef.current = dateStr;
    setSelectedClass(session);
    setIsAttendanceOpen(true);
  };

  useEffect(() => {
    if (isAttendanceOpen && selectedClass) {
      const now = new Date();
      const dateToUse = pendingAttendanceDateRef.current || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      setSelectedAttendanceDate(dateToUse);
      pendingAttendanceDateRef.current = null;
    }
  }, [isAttendanceOpen, selectedClass]);

  // Refetch attendance when date or class changes
  useEffect(() => {
    if (isAttendanceOpen && selectedClass && selectedAttendanceDate) {
      initAttendance(selectedClass, selectedAttendanceDate);
    }
  }, [isAttendanceOpen, selectedClass, selectedAttendanceDate]);

  const form = useForm<ClassFormValues>({
    resolver: zodResolver(classSchema),
    defaultValues: {
      name: "",
      instructor: "",
      day: "Monday",
      time: "18:00",
      duration: 60,
      capacity: 20,
      location: "Main Dojo",
      level: "All Levels",
      classType: "training",
      recurrence: "weekly",
    },
  });

  const editForm = useForm<ClassFormValues>({
    resolver: zodResolver(classSchema),
    defaultValues: {
      name: "",
      instructor: "",
      day: "Monday",
      time: "18:00",
      duration: 60,
      capacity: 20,
      location: "Main Dojo",
      level: "All Levels",
      classType: "training",
      recurrence: "weekly",
    },
  });

  useEffect(() => {
    fetch("/api/school-profile", { credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.defaultClassCapacity) {
          form.setValue("capacity", data.defaultClassCapacity);
        }
      })
      .catch(() => {});
  }, []);

  const onCreateClass = async (data: ClassFormValues) => {
    const newClass: ClassSession = {
      id: Math.random().toString(36).substr(2, 9),
      ...data,
      enrolled: 0,
      studentIds: [],
    };
    
    try {
      await addClass(newClass);
      setIsCreateClassOpen(false);
      form.reset();
      toast({
        title: "Class Created",
        description: `${data.name} has been added to the schedule.`,
      });
    } catch (error) {
      toast({
        title: "Failed to Create Class",
        description: "Could not create the class. Please try again.",
        variant: "destructive",
      });
    }
  };

  const onUpdateClass = async (data: ClassFormValues) => {
    if (!selectedClass) return;

    try {
      await updateClass({ ...selectedClass, ...data });
      setIsEditClassOpen(false);
      toast({
        title: "Class Updated",
        description: `${data.name} details have been updated.`,
      });
    } catch (error) {
      toast({
        title: "Failed to Update Class",
        description: "Could not update class details. Please try again.",
        variant: "destructive",
      });
    }
  };

  const onDeleteClass = async (id: string) => {
    try {
      await deleteClass(id);
      toast({
        title: "Class Deleted",
        description: "The class session has been removed from the schedule.",
      });
    } catch (error) {
      toast({
        title: "Failed to Delete Class",
        description: "Could not delete the class. Please try again.",
        variant: "destructive",
      });
    }
  };

  const openEditDialog = (session: ClassSession) => {
    setSelectedClass(session);
    editForm.reset({
      name: session.name,
      instructor: session.instructor,
      day: session.day,
      time: session.time,
      duration: session.duration,
      capacity: session.capacity,
      location: session.location,
      level: session.level,
      classType: session.classType || 'training',
      recurrence: session.recurrence || 'weekly',
    });
    setIsEditClassOpen(true);
  };

  const handleAttendanceSubmit = async () => {
    if (!selectedClass) return;
    
    try {
      // Create or get session
      let session = currentSession;
      if (!session) {
        try {
          session = await attendanceSessionsApi.create({
            classId: selectedClass.id,
            className: selectedClass.name,
            date: selectedAttendanceDate,
            startTime: selectedClass.time,
            instructor: selectedClass.instructor,
          });
          setCurrentSession(session);
        } catch (err: any) {
          if (err?.code === 'SESSION_EXISTS') {
            session = err.existingSession;
            setCurrentSession(session);
          } else {
            throw err;
          }
        }
      }
      
      const records: AttendanceRecord[] = Object.entries(attendanceState)
        .filter(([studentId]) => !studentId.startsWith('prospect-'))
        .map(([studentId, status]) => ({
          id: Math.random().toString(36).substr(2, 9),
          studentId,
          classId: selectedClass.id,
          className: selectedClass.name,
          date: selectedAttendanceDate,
          status: (status === 'unset' ? 'absent' : status) as 'present' | 'absent',
          instructor: selectedClass.instructor,
          isCatchUp: catchUpStudents.has(studentId) ? 1 : 0,
          isTrial: 0,
          prospectId: null,
          sessionId: session?.id || null
        }));

      trialProspects.filter(tb => tb.startAt === selectedAttendanceDate).forEach(tb => {
        const trialId = `prospect-${tb.prospectId}`;
        const status = attendanceState[trialId];
        if (status && status !== 'unset') {
          records.push({
            id: Math.random().toString(36).substr(2, 9),
            studentId: trialId,
            classId: selectedClass.id,
            className: selectedClass.name,
            date: selectedAttendanceDate,
            status: status as 'present' | 'absent',
            instructor: selectedClass.instructor,
            isCatchUp: 0,
            isTrial: 1,
            prospectId: tb.prospectId,
            sessionId: session?.id || null
          });
        }
      });

      const wasOffline = !navigator.onLine;
      await markAttendance(records);
      setIsAttendanceOpen(false);
      toast({
        title: wasOffline ? "Attendance Saved Locally" : "Attendance Saved",
        description: wasOffline 
          ? `Attendance for ${selectedClass?.name} will sync when you're back online.`
          : `Attendance record for ${selectedClass?.name} has been updated.`,
      });
    } catch (error: any) {
      if (error?.message === "QUEUED_OFFLINE") {
        setIsAttendanceOpen(false);
        toast({
          title: "Attendance Saved Locally",
          description: `Connection issue — attendance for ${selectedClass?.name} has been saved and will sync automatically.`,
        });
      } else {
        toast({
          title: "Failed to Save Attendance",
          description: "Could not save attendance records. Please try again.",
          variant: "destructive",
        });
      }
    }
  };

  const submitClassLog = async () => {
    if (!selectedClass || classLogSubmitted) return;
    const hasTemplate = classLogTemplate?.template && classLogTemplate.fields.length > 0;
    const hasFieldValues = Object.values(classLogFieldValues).some(v => v?.trim());
    const hasNotes = classLogNotes.trim();
    if (!hasFieldValues && !hasNotes) return;

    if (hasTemplate) {
      const missing = classLogTemplate!.fields.filter(f => f.required === 1 && !classLogFieldValues[f.id]?.trim());
      if (missing.length > 0) {
        toast({ title: "Required class log fields missing", description: `Please fill in: ${missing.map(f => f.label).join(', ')}`, variant: "destructive" });
        return;
      }
    }

    setClassLogSubmitting(true);
    try {
      const res = await fetch('/api/class-log-entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          classId: selectedClass.id,
          sessionDate: selectedAttendanceDate,
          templateId: classLogTemplate?.template?.id || null,
          fieldValues: JSON.stringify(classLogFieldValues),
          notes: classLogNotes || null,
        }),
      });
      if (res.ok) {
        setClassLogSubmitted(true);
        toast({ title: "Class log saved" });
      }
    } catch {
      toast({ title: "Failed to save class log", variant: "destructive" });
    } finally {
      setClassLogSubmitting(false);
    }
  };

  const handleDeleteSession = async () => {
    if (!currentSession) return;
    
    setDeletingSession(true);
    try {
      await attendanceSessionsApi.delete(currentSession.id);
      setCurrentSession(null);
      setAttendanceState({});
      setAdhocStudentIds([]);
      toast({
        title: "Session Deleted",
        description: "The attendance session and all records have been removed.",
      });
      // Reinitialise to get a fresh state
      if (selectedClass) {
        initAttendance(selectedClass, selectedAttendanceDate);
      }
    } catch (error) {
      toast({
        title: "Failed to Delete Session",
        description: "Could not delete the session. Please try again.",
        variant: "destructive",
      });
    } finally {
      setDeletingSession(false);
    }
  };

  const initAttendance = async (session: ClassSession, date: string) => {
    const requestKey = { classId: session.id, date };
    latestRequestRef.current = requestKey;
    setLoadingAttendance(true);
    setCurrentSession(null);
    
    const initialState: Record<string, 'present' | 'absent' | 'unset'> = {};
    session.studentIds.forEach(id => initialState[id] = 'unset');
    
    try {
      // Check for existing session
      const existingSession = await attendanceSessionsApi.getByClassAndDate(session.id, date);
      
      // Only apply results if this is still the latest request
      if (latestRequestRef.current?.classId !== requestKey.classId || 
          latestRequestRef.current?.date !== requestKey.date) {
        return; // Stale request, ignore results
      }
      
      if (existingSession) {
        setCurrentSession(existingSession);
      }
      
      const existingRecords = await attendanceApi.getByClass(session.id, date);
      
      // Only apply results if this is still the latest request
      if (latestRequestRef.current?.classId !== requestKey.classId || 
          latestRequestRef.current?.date !== requestKey.date) {
        return; // Stale request, ignore results
      }
      
      const adhocIds: string[] = [];
      const catchUps = new Set<string>();
      const existingTrialStudentIds = new Set<string>();
      existingRecords.forEach(record => {
        if (record.status === 'present' || record.status === 'absent') {
          initialState[record.studentId] = record.status;
          if (record.isTrial || record.studentId.startsWith('prospect-')) {
            existingTrialStudentIds.add(record.studentId);
          } else if (!session.studentIds.includes(record.studentId)) {
            adhocIds.push(record.studentId);
          }
          if (record.isCatchUp) {
            catchUps.add(record.studentId);
          }
        }
      });

      setAdhocStudentIds(adhocIds);
      setCatchUpStudents(catchUps);
      setAttendanceState(initialState);
      setAdhocStudentId("");
    } catch (error) {
      console.error("Failed to fetch existing attendance:", error);
      // Only update state if still latest request
      if (latestRequestRef.current?.classId === requestKey.classId && 
          latestRequestRef.current?.date === requestKey.date) {
        setAttendanceState(initialState);
        setAdhocStudentId("");
      }
    } finally {
      // Only clear loading if this is still the latest request
      if (latestRequestRef.current?.classId === requestKey.classId && 
          latestRequestRef.current?.date === requestKey.date) {
        setLoadingAttendance(false);
      }
    }
  };

  const markAll = (status: 'present' | 'absent', session: ClassSession) => {
    const newState: Record<string, 'present' | 'absent' | 'unset'> = { ...attendanceState };
    session.studentIds.forEach(id => newState[id] = status);
    adhocStudentIds.forEach(id => newState[id] = status);
    trialProspects.filter(tb => tb.startAt === selectedAttendanceDate).forEach(tb => newState[`prospect-${tb.prospectId}`] = status);
    setAttendanceState(newState);
  };

  const toggleStatus = (studentId: string) => {
    setAttendanceState(prev => {
      const current = prev[studentId];
      let next: 'present' | 'absent' | 'unset' = 'present';
      if (current === 'present') next = 'absent';
      else if (current === 'absent') next = 'unset';
      return { ...prev, [studentId]: next };
    });
  };

  const setStatus = (studentId: string, status: 'present' | 'absent') => {
     setAttendanceState(prev => ({ ...prev, [studentId]: status }));
  };

  const handleAdhocAdd = () => {
    if (!adhocStudentId) return;
    if (selectedClass?.studentIds.includes(adhocStudentId) || adhocStudentIds.includes(adhocStudentId)) {
        toast({ title: "Already Listed", description: "Student is already in the list", variant: "destructive" });
        return;
    }
    
    setAdhocStudentIds(prev => [...prev, adhocStudentId]);
    setAttendanceState(prev => ({ ...prev, [adhocStudentId]: 'present' }));
    if (adhocIsCatchUp) {
      setCatchUpStudents(prev => new Set(prev).add(adhocStudentId));
    }
    setAdhocStudentId("");
    setAdhocIsCatchUp(false);
    toast({ title: "Student Added", description: adhocIsCatchUp ? "Added as catch-up class." : "Added to attendance list for this session." });
  };

  const handleWalkinSubmit = async () => {
    if (!walkinForm.firstName || !walkinForm.lastName) {
        toast({ title: "Missing Info", description: "Name is required", variant: "destructive" });
        return;
    }

    const studentData = {
        firstName: walkinForm.firstName,
        lastName: walkinForm.lastName,
        email: walkinForm.email || `walkin-${Date.now()}@example.com`,
        rank: "White Belt",
        beltColor: "white",
        status: "active",
        role: "Student",
        enrollmentNumber: `W-${new Date().getFullYear()}-${Math.floor(Math.random()*1000)}`,
        joinDate: new Date().toISOString().split('T')[0],
        country: "Walk-in",
        school: selectedClass?.location || "Unknown",
        attendanceRate: 0,
        lastAttendance: "Never"
    };
    
    try {
      const createdStudent = await addStudent(studentData);
      
      // Use server-generated ID for attendance tracking
      setAdhocStudentIds(prev => [...prev, createdStudent.id]);
      setAttendanceState(prev => ({ ...prev, [createdStudent.id]: 'present' }));
      
      setWalkinDialogOpen(false);
      setWalkinForm({ firstName: "", lastName: "", email: "" });
      toast({ title: "Walk-in Registered", description: `${walkinForm.firstName} added to attendance.` });
    } catch (error) {
      toast({
        title: "Registration Failed",
        description: "Failed to register walk-in student. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleAddStudent = async () => {
    if (!selectedClass || !studentToAdd) return;
    
    // Check if student is already in class
    if (selectedClass.studentIds.includes(studentToAdd)) {
      toast({
        title: "Student already enrolled",
        description: "This student is already in the class roster.",
        variant: "destructive"
      });
      return;
    }

    try {
      await enrollStudent(selectedClass.id, studentToAdd);
      
      // Update selected class locally just for the dialog until closed? 
      // Actually, useStore hook updates 'classes', so 'selectedClass' (which is state) might become stale if we don't update it.
      // However, since we're using 'selectedClass' mainly for ID, we should re-find the class from the store or just rely on the store's data in the render.
      // A better pattern:
      // Don't rely on 'selectedClass' for data, only for ID.
      // But for now, let's update selectedClass manually or re-fetch.
      
      // Quick fix: Update selectedClass to match the store update logic
      setSelectedClass(prev => {
        if (!prev) return null;
        return {
          ...prev,
          studentIds: [...prev.studentIds, studentToAdd],
          enrolled: prev.enrolled + 1
        };
      });
      
      setStudentToAdd("");
      setRosterSearch("");
      toast({
        title: "Student Added",
        description: "Student successfully added to class roster."
      });
    } catch (error) {
      toast({
        title: "Failed to Add Student",
        description: "Could not add student to class. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleRemoveStudent = async (studentId: string) => {
    if (!selectedClass) return;

    try {
      await unenrollStudent(selectedClass.id, studentId);
      
      setSelectedClass(prev => {
        if (!prev) return null;
        return {
          ...prev,
          studentIds: prev.studentIds.filter(id => id !== studentId),
          enrolled: prev.enrolled - 1
        };
      });

      toast({
        title: "Student Removed",
        description: "Student removed from class roster."
      });
    } catch (error) {
      toast({
        title: "Failed to Remove Student",
        description: "Could not remove student from class. Please try again.",
        variant: "destructive",
      });
    }
  };

  const allDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  type ViewMode = 'day' | 'week' | 'month' | 'insights';
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [viewDate, setViewDate] = useState<Date>(new Date());

  const [insightsDate, setInsightsDate] = useState<string>('');

  const { data: attendanceAnalytics, isLoading: analyticsLoading } = useQuery<any>({
    queryKey: ["/api/attendance/analytics", insightsDate],
    queryFn: async () => {
      const url = insightsDate
        ? `/api/attendance/analytics?date=${insightsDate}`
        : "/api/attendance/analytics?weeks=12";
      const r = await fetch(url, { credentials: "include" });
      if (!r.ok) return null;
      return r.json();
    },
    enabled: viewMode === 'insights',
  });

  const getDayName = (date: Date): string => {
    return date.toLocaleDateString('en-GB', { weekday: 'long' });
  };

  const getMonday = (d: Date): Date => {
    const date = new Date(d);
    const day = date.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    date.setDate(date.getDate() + diff);
    date.setHours(0, 0, 0, 0);
    return date;
  };

  const formatDate = (date: Date): string => {
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };

  const formatDateFull = (date: Date): string => {
    return date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  };

  const navigateDate = (direction: 'prev' | 'next') => {
    const d = new Date(viewDate);
    if (viewMode === 'day') {
      d.setDate(d.getDate() + (direction === 'next' ? 1 : -1));
    } else if (viewMode === 'week') {
      d.setDate(d.getDate() + (direction === 'next' ? 7 : -7));
    } else {
      d.setMonth(d.getMonth() + (direction === 'next' ? 1 : -1));
    }
    setViewDate(d);
  };

  const getViewLabel = (): string => {
    if (viewMode === 'day') {
      return formatDateFull(viewDate);
    } else if (viewMode === 'week') {
      const monday = getMonday(viewDate);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      return `${formatDate(monday)} – ${formatDate(sunday)} ${sunday.getFullYear()}`;
    } else {
      return viewDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    }
  };

  const getVisibleDays = (): { dayName: string; date: Date }[] => {
    if (viewMode === 'day') {
      return [{ dayName: getDayName(viewDate), date: new Date(viewDate) }];
    } else if (viewMode === 'week') {
      const monday = getMonday(viewDate);
      return allDays.map((dayName, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        return { dayName, date: d };
      });
    } else {
      const year = viewDate.getFullYear();
      const month = viewDate.getMonth();
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);
      const startMonday = getMonday(firstDay);
      const result: { dayName: string; date: Date }[] = [];
      const current = new Date(startMonday);
      while (current <= lastDay || current.getDay() !== 1) {
        result.push({ dayName: getDayName(current), date: new Date(current) });
        current.setDate(current.getDate() + 1);
        if (current > lastDay && current.getDay() === 1) break;
      }
      return result;
    }
  };

  const getClassesForDay = (dayName: string): ClassSession[] => {
    return classes.filter(c => c.day === dayName);
  };

  const goToToday = () => setViewDate(new Date());

  return (
    <Layout>
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back">
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">Class Schedule</h1>
          </div>
          <p className="text-muted-foreground">Manage weekly sessions and track attendance</p>
        </div>
        
        <Dialog open={isCreateClassOpen} onOpenChange={setIsCreateClassOpen}>
          <DialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90 text-white">
              <Plus className="w-4 h-4 mr-2" />
              Create Class
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create New Class</DialogTitle>
              <DialogDescription>
                Add a new class session to the weekly schedule.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onCreateClass)} className="space-y-4 py-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Class Name</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Advanced Kata" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="instructor"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Instructor</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Sensei Tanaka" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="day"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Day of Week</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select day" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {allDays.map(day => (
                              <SelectItem key={day} value={day}>{day}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="time"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Start Time</FormLabel>
                        <FormControl>
                          <Input type="time" step="60" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="duration"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Duration (min)</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="capacity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Capacity</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                   <FormField
                    control={form.control}
                    name="level"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Level</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select level" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="All Levels">All Levels</SelectItem>
                            <SelectItem value="Beginner">Beginner</SelectItem>
                            <SelectItem value="Intermediate">Intermediate</SelectItem>
                            <SelectItem value="Advanced">Advanced</SelectItem>
                            <SelectItem value="Kids (5-12)">Kids (5-12)</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="classType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Class Type</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-class-type">
                              <SelectValue placeholder="Select class type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {CLASS_TYPES.map((type) => (
                              <SelectItem key={type.value} value={type.value}>
                                {type.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="recurrence"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Recurrence</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-recurrence">
                              <SelectValue placeholder="Select recurrence" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {RECURRENCE_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select location" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {locations.map((loc) => (
                            <SelectItem key={loc.id} value={loc.name}>
                              {loc.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter className="mt-4">
                  <Button type="button" variant="outline" onClick={() => setIsCreateClassOpen(false)}>Cancel</Button>
                  <Button type="submit">Create Class</Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        <Dialog open={isEditClassOpen} onOpenChange={setIsEditClassOpen}>
          <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Class</DialogTitle>
              <DialogDescription>
                Update class details.
              </DialogDescription>
            </DialogHeader>
            <Form {...editForm}>
              <form onSubmit={editForm.handleSubmit(onUpdateClass)} className="space-y-4 py-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={editForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Class Name</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Advanced Kata" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={editForm.control}
                    name="instructor"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Instructor</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Sensei Tanaka" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={editForm.control}
                    name="day"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Day of Week</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select day" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {allDays.map(day => (
                              <SelectItem key={day} value={day}>{day}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={editForm.control}
                    name="time"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Start Time</FormLabel>
                        <FormControl>
                          <Input type="time" step="60" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <FormField
                    control={editForm.control}
                    name="duration"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Duration (min)</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={editForm.control}
                    name="capacity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Capacity</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                   <FormField
                    control={editForm.control}
                    name="level"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Level</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select level" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="All Levels">All Levels</SelectItem>
                            <SelectItem value="Beginner">Beginner</SelectItem>
                            <SelectItem value="Intermediate">Intermediate</SelectItem>
                            <SelectItem value="Advanced">Advanced</SelectItem>
                            <SelectItem value="Kids (5-12)">Kids (5-12)</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={editForm.control}
                    name="classType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Class Type</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="edit-select-class-type">
                              <SelectValue placeholder="Select class type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {CLASS_TYPES.map((type) => (
                              <SelectItem key={type.value} value={type.value}>
                                {type.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={editForm.control}
                    name="recurrence"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Recurrence</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="edit-select-recurrence">
                              <SelectValue placeholder="Select recurrence" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {RECURRENCE_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={editForm.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select location" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {locations.map((loc) => (
                            <SelectItem key={loc.id} value={loc.name}>
                              {loc.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter className="mt-4">
                  <Button type="button" variant="outline" onClick={() => setIsEditClassOpen(false)}>Cancel</Button>
                  <Button type="submit">Update Class</Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-6 p-3 bg-card border rounded-lg shadow-sm">
        <div className="flex items-center gap-1 bg-muted rounded-lg p-1 border" data-testid="view-mode-toggle">
          <Button
            variant={viewMode === 'day' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setViewMode('day')}
            className="px-4"
            data-testid="button-view-day"
          >
            <Calendar className="w-4 h-4 mr-1.5" />
            Day
          </Button>
          <Button
            variant={viewMode === 'week' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setViewMode('week')}
            className="px-4"
            data-testid="button-view-week"
          >
            <CalendarDays className="w-4 h-4 mr-1.5" />
            Week
          </Button>
          <Button
            variant={viewMode === 'month' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setViewMode('month')}
            className="px-4"
            data-testid="button-view-month"
          >
            <CalendarRange className="w-4 h-4 mr-1.5" />
            Month
          </Button>
          <Button
            variant={viewMode === 'insights' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setViewMode('insights')}
            className="px-4"
            data-testid="button-view-insights"
          >
            <BarChart3 className="w-4 h-4 mr-1.5" />
            Insights
          </Button>
        </div>

        {viewMode !== 'insights' && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => navigateDate('prev')} data-testid="button-nav-prev">
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="sm" className="text-sm font-semibold min-w-0 sm:min-w-[200px] justify-center" onClick={goToToday} data-testid="button-nav-today">
              {getViewLabel()}
            </Button>
            <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => navigateDate('next')} data-testid="button-nav-next">
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        )}
      </div>

      {viewMode === 'month' ? (
        <div className="space-y-6">
          {(() => {
            const visible = getVisibleDays();
            const weeks: { dayName: string; date: Date }[][] = [];
            for (let i = 0; i < visible.length; i += 7) {
              weeks.push(visible.slice(i, i + 7));
            }
            return weeks.map((week, wi) => {
              const weekStart = formatDate(week[0].date);
              const weekEnd = formatDate(week[6]?.date || week[week.length - 1].date);
              const weekClasses = week.flatMap(d => getClassesForDay(d.dayName));
              const isCurrentMonth = viewDate.getMonth();
              return (
                <div key={wi} className="space-y-2">
                  <h3 className="text-sm font-medium text-muted-foreground">{weekStart} – {weekEnd}</h3>
                  {weekClasses.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                      {week.map(({ dayName, date }) => {
                        const dayClasses = getClassesForDay(dayName);
                        const isOutsideMonth = date.getMonth() !== isCurrentMonth;
                        if (dayClasses.length === 0) return null;
                        return dayClasses.map(session => (
                          <Card key={`${session.id}-${date.toISOString()}`} className={`group hover:shadow-md transition-all duration-200 border-border/60 hover:border-primary/50 relative ${isOutsideMonth ? 'opacity-50' : ''}`}>
                            <CardHeader className="pb-2 pt-3 px-4">
                              <div className="flex items-center justify-between">
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0">{dayName.slice(0, 3)} {formatDate(date)}</Badge>
                                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{session.level}</Badge>
                              </div>
                              <CardTitle className="text-sm mt-1">{session.name}</CardTitle>
                            </CardHeader>
                            <CardContent className="pb-2 px-4">
                              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{session.time}</span>
                                <span className="flex items-center gap-1"><Users className="w-3 h-3" />{session.enrolled}/{session.capacity}</span>
                              </div>
                            </CardContent>
                            <CardFooter className="pt-1 pb-3 px-4 grid grid-cols-2 gap-1.5">
                              <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => { setSelectedClass(session); setIsManageStudentsOpen(true); }}>
                                Roster
                              </Button>
                              <Button size="sm" className="text-xs h-7" onClick={() => openAttendanceForDate(session, date)}>
                                Attendance
                              </Button>
                            </CardFooter>
                          </Card>
                        ));
                      })}
                    </div>
                  ) : (
                    <div className="py-4 text-center text-sm text-muted-foreground border border-dashed rounded-lg bg-muted/20">
                      No classes this week
                    </div>
                  )}
                </div>
              );
            });
          })()}
        </div>
      ) : viewMode === 'day' ? (
        <div className="space-y-4 animate-in fade-in duration-300">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {getClassesForDay(getDayName(viewDate)).length > 0 ? (
              getClassesForDay(getDayName(viewDate)).map((session) => (
                  <Card key={session.id} className="group hover:shadow-lg transition-all duration-300 border-border/60 hover:border-primary/50 relative">
                    <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEditDialog(session)}>
                            <Pencil className="mr-2 h-4 w-4" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => onDeleteClass(session.id)}>
                            <Trash className="mr-2 h-4 w-4" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <CardHeader className="pb-3 pr-10">
                      <div className="flex justify-between items-start">
                        <Badge variant="secondary" className="mb-2 bg-secondary/50 hover:bg-secondary/70">{session.level}</Badge>
                        {session.enrolled >= session.capacity && (
                          <Badge variant="destructive" className="bg-red-500/10 text-red-500 hover:bg-red-500/20 border-red-500/20 shadow-none">FULL</Badge>
                        )}
                      </div>
                      <CardTitle className="text-xl group-hover:text-primary transition-colors">{session.name}</CardTitle>
                      <CardDescription className="flex items-center gap-1">
                        <Users className="w-3 h-3" /> {session.instructor}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Clock className="w-4 h-4" />
                          <span>{session.time} ({session.duration}m)</span>
                        </div>
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <MapPin className="w-4 h-4" />
                          <span>{session.location}</span>
                        </div>
                      </div>
                      
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>Capacity</span>
                          <span>{session.enrolled} / {session.capacity} Students</span>
                        </div>
                        <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full ${
                              session.enrolled >= session.capacity ? 'bg-red-500' : 'bg-primary'
                            }`} 
                            style={{ width: `${(session.enrolled / session.capacity) * 100}%` }}
                          />
                        </div>
                      </div>
                    </CardContent>
                    <CardFooter className="pt-2 grid grid-cols-2 gap-2">
                      <Button variant="outline" className="w-full" onClick={() => { setSelectedClass(session); setIsManageStudentsOpen(true); }}>
                        <UserPlus className="w-4 h-4 mr-2" />
                        Roster
                      </Button>
                      <Button className="w-full" onClick={() => openAttendanceForDate(session, viewDate)}>
                        Attendance
                      </Button>
                    </CardFooter>
                  </Card>
                ))
              ) : (
                <div className="col-span-full py-12 text-center text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                  <Calendar className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p>No classes scheduled for {getDayName(viewDate)}</p>
                  <Button variant="link" className="text-primary mt-2" onClick={() => setIsCreateClassOpen(true)}>Add a class to get started</Button>
                </div>
              )}
            </div>
          </div>
      ) : (
        <Tabs defaultValue={getDayName(viewDate)} key={getMonday(viewDate).toISOString()} className="w-full">
          <TabsList className="w-full justify-start overflow-x-auto whitespace-nowrap h-auto p-1 bg-muted/50 rounded-lg mb-6">
            {getVisibleDays().map(({ dayName, date }) => (
              <TabsTrigger 
                key={dayName} 
                value={dayName}
                className="px-4 py-2.5 data-[state=active]:bg-card data-[state=active]:shadow-sm rounded-md transition-all flex flex-col items-center gap-0.5"
              >
                <span className="text-xs opacity-60">{formatDate(date)}</span>
                <span>{dayName}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          {allDays.map((day) => (
            <TabsContent key={day} value={day} className="space-y-4 animate-in fade-in duration-300">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {getClassesForDay(day).length > 0 ? (
                  getClassesForDay(day).map((session) => (
                    <Card key={session.id} className="group hover:shadow-lg transition-all duration-300 border-border/60 hover:border-primary/50 relative">
                      <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEditDialog(session)}>
                              <Pencil className="mr-2 h-4 w-4" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => onDeleteClass(session.id)}>
                              <Trash className="mr-2 h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      <CardHeader className="pb-3 pr-10">
                        <div className="flex justify-between items-start">
                          <Badge variant="secondary" className="mb-2 bg-secondary/50 hover:bg-secondary/70">{session.level}</Badge>
                          {session.enrolled >= session.capacity && (
                            <Badge variant="destructive" className="bg-red-500/10 text-red-500 hover:bg-red-500/20 border-red-500/20 shadow-none">FULL</Badge>
                          )}
                        </div>
                        <CardTitle className="text-xl group-hover:text-primary transition-colors">{session.name}</CardTitle>
                        <CardDescription className="flex items-center gap-1">
                          <Users className="w-3 h-3" /> {session.instructor}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Clock className="w-4 h-4" />
                            <span>{session.time} ({session.duration}m)</span>
                          </div>
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <MapPin className="w-4 h-4" />
                            <span>{session.location}</span>
                          </div>
                        </div>
                        
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>Capacity</span>
                            <span>{session.enrolled} / {session.capacity} Students</span>
                          </div>
                          <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${
                                session.enrolled >= session.capacity ? 'bg-red-500' : 'bg-primary'
                              }`} 
                              style={{ width: `${(session.enrolled / session.capacity) * 100}%` }}
                            />
                          </div>
                        </div>
                      </CardContent>
                      <CardFooter className="pt-2 grid grid-cols-2 gap-2">
                        <Button variant="outline" className="w-full" onClick={() => { setSelectedClass(session); setIsManageStudentsOpen(true); }}>
                          <UserPlus className="w-4 h-4 mr-2" />
                          Roster
                        </Button>
                        <Button className="w-full" onClick={() => {
                          const dayIndex = allDays.indexOf(day);
                          const monday = getMonday(viewDate);
                          const dateForDay = new Date(monday);
                          dateForDay.setDate(monday.getDate() + dayIndex);
                          openAttendanceForDate(session, dateForDay);
                        }}>
                          Attendance
                        </Button>
                      </CardFooter>
                    </Card>
                  ))
                ) : (
                  <div className="col-span-full py-12 text-center text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                    <Calendar className="w-10 h-10 mx-auto mb-3 opacity-20" />
                    <p>No classes scheduled for {day}</p>
                    <Button variant="link" className="text-primary mt-2" onClick={() => setIsCreateClassOpen(true)}>Add a class to get started</Button>
                  </div>
                )}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      ) }
      {viewMode === 'insights' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-muted-foreground">Date:</label>
              <input
                type="date"
                value={insightsDate}
                onChange={(e) => setInsightsDate(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                data-testid="input-insights-date"
              />
            </div>
            {insightsDate && (
              <Button variant="ghost" size="sm" onClick={() => setInsightsDate('')} data-testid="button-clear-date">
                <X className="w-3 h-3 mr-1" /> Clear date
              </Button>
            )}
            <span className="text-xs text-muted-foreground">
              {insightsDate
                ? `Showing attendance for ${new Date(insightsDate + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`
                : 'Showing overview of last 12 weeks'}
            </span>
          </div>

          {analyticsLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : !attendanceAnalytics ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <BarChart3 className="w-12 h-12 mx-auto mb-4 opacity-20" />
                <p>No attendance data available{insightsDate ? ' for this date' : ' yet'}.</p>
                <p className="text-sm mt-1">{insightsDate ? 'Try choosing a different date.' : 'Start logging attendance to see insights here.'}</p>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card data-testid="stat-total-present">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-medium text-muted-foreground">Present</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-600">{attendanceAnalytics.summary.totalPresent}</div>
                    <p className="text-xs text-muted-foreground">{insightsDate ? 'on this date' : `last ${attendanceAnalytics.summary.weeksAnalysed || 12} weeks`}</p>
                  </CardContent>
                </Card>
                <Card data-testid="stat-total-absent">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-medium text-muted-foreground">Absent</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-red-600">{attendanceAnalytics.summary.totalAbsent}</div>
                    <p className="text-xs text-muted-foreground">{insightsDate ? 'on this date' : `last ${attendanceAnalytics.summary.weeksAnalysed || 12} weeks`}</p>
                  </CardContent>
                </Card>
                <Card data-testid="stat-total-records">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-medium text-muted-foreground">Total Records</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{attendanceAnalytics.summary.totalRecords}</div>
                    <p className="text-xs text-muted-foreground">attendance logs</p>
                  </CardContent>
                </Card>
                <Card data-testid="stat-overall-rate">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-medium text-muted-foreground">Attendance Rate</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className={`text-2xl font-bold ${attendanceAnalytics.summary.overallRate >= 75 ? 'text-green-600' : attendanceAnalytics.summary.overallRate >= 50 ? 'text-amber-600' : 'text-red-600'}`}>
                      {attendanceAnalytics.summary.overallRate}%
                    </div>
                    <p className="text-xs text-muted-foreground">{insightsDate ? 'for this date' : 'overall'}</p>
                  </CardContent>
                </Card>
              </div>

              {attendanceAnalytics.perClass?.length > 0 && (
                <Card data-testid="table-per-class">
                  <CardHeader>
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <ClipboardList className="w-4 h-4" />
                      {insightsDate ? 'Attendance by Class' : 'Attendance by Class'}
                    </CardTitle>
                    <CardDescription>{insightsDate ? `Class breakdown for ${new Date(insightsDate + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : 'How each class is performing'}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {attendanceAnalytics.perClass.map((cls: any) => (
                        <div key={cls.classId} className="rounded-lg border overflow-hidden" data-testid={`row-class-stats-${cls.classId}`}>
                          <div className="flex items-center justify-between p-3">
                            <div className="flex-1">
                              <span className="font-medium text-sm">{cls.className}</span>
                              <div className="flex gap-3 text-xs text-muted-foreground mt-1">
                                <span className="text-green-600">{cls.present} present</span>
                                <span className="text-red-600">{cls.absent} absent</span>
                                <span>{cls.total} total</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                                <div className={`h-full rounded-full ${cls.rate >= 75 ? 'bg-green-500' : cls.rate >= 50 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${cls.rate}%` }} />
                              </div>
                              <span className={`text-sm font-semibold min-w-[3rem] text-right ${cls.rate >= 75 ? 'text-green-600' : cls.rate >= 50 ? 'text-amber-600' : 'text-red-600'}`}>
                                {cls.rate}%
                              </span>
                            </div>
                          </div>
                          {insightsDate && cls.students?.length > 0 && (
                            <div className="border-t bg-muted/30 px-3 py-2">
                              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
                                {cls.students.map((s: any, i: number) => (
                                  <div key={i} className="flex items-center gap-1.5 text-xs" data-testid={`student-attendance-${cls.classId}-${i}`}>
                                    <div className={`w-2 h-2 rounded-full ${s.status === 'present' ? 'bg-green-500' : 'bg-red-500'}`} />
                                    <span className={s.status === 'present' ? 'text-foreground' : 'text-muted-foreground'}>{s.name}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {!insightsDate && attendanceAnalytics.weeklyTrend?.length > 0 && (
                <Card data-testid="chart-weekly-trend">
                  <CardHeader>
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <TrendingUp className="w-4 h-4" />
                      Weekly Attendance Trend
                    </CardTitle>
                    <CardDescription>Attendance numbers and rate over the last {attendanceAnalytics.summary.weeksAnalysed} weeks</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <AttendanceWeeklyChart data={attendanceAnalytics.weeklyTrend} />
                  </CardContent>
                </Card>
              )}

              {!insightsDate && attendanceAnalytics.dailyTrend?.length > 0 && (
                <Card data-testid="chart-daily-trend">
                  <CardHeader>
                    <CardTitle className="text-sm font-medium flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      Daily Attendance (Last 30 Days)
                    </CardTitle>
                    <CardDescription>Day-by-day breakdown of attendance</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <AttendanceDailyChart data={attendanceAnalytics.dailyTrend} />
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      )}

      {/* Shared Manage Roster Dialog */}
      {selectedClass && (
        <Dialog open={isManageStudentsOpen} onOpenChange={(open) => {
          if (!open) {
            setIsManageStudentsOpen(false);
            setStudentToAdd("");
            setRosterSearch("");
          }
        }}>
          <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Manage Class Roster</DialogTitle>
              <DialogDescription>
                Add or remove students for {selectedClass.name}
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4 py-4">
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Type to search students..."
                      value={rosterSearch}
                      onChange={(e) => setRosterSearch(e.target.value)}
                      className="pl-9"
                      data-testid="input-roster-search"
                    />
                  </div>
                  <Button onClick={handleAddStudent} disabled={!studentToAdd}>Add</Button>
                </div>
                {rosterSearch.trim() && (() => {
                  const filtered = students
                    .filter(s => !selectedClass.studentIds.includes(s.id))
                    .filter(s => `${s.firstName} ${s.lastName}`.toLowerCase().includes(rosterSearch.toLowerCase()));
                  return filtered.length > 0 ? (
                    <div className="border rounded-md divide-y max-h-[150px] overflow-y-auto">
                      {filtered.map(student => (
                        <button
                          key={student.id}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-accent flex items-center justify-between ${studentToAdd === student.id ? 'bg-accent' : ''}`}
                          onClick={() => { setStudentToAdd(student.id); setRosterSearch(`${student.firstName} ${student.lastName}`); }}
                          data-testid={`roster-student-${student.id}`}
                        >
                          <span>{student.firstName} {student.lastName}</span>
                          <span className="text-xs text-muted-foreground">{student.rank}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground px-1">No matching students found.</p>
                  );
                })()}
              </div>

              <div className="border rounded-md divide-y max-h-[300px] overflow-y-auto">
                {selectedClass.studentIds.length > 0 ? (
                  selectedClass.studentIds.map(studentId => {
                    const student = students.find(s => s.id === studentId);
                    if (!student) return null;
                    return (
                      <div key={student.id} className="flex items-center justify-between p-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8 border">
                            <AvatarImage src={student.photoUrl || undefined} alt={`${student.firstName} ${student.lastName}`} />
                            <AvatarFallback className="text-xs">
                              {student.firstName[0]}{student.lastName[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div className="text-sm">
                            <p className="font-medium">{student.firstName} {student.lastName}</p>
                            <p className="text-xs text-muted-foreground">{student.rank}</p>
                          </div>
                        </div>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => handleRemoveStudent(student.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-8 text-center text-muted-foreground text-sm">
                    No students enrolled in this class yet.
                  </div>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Shared Attendance Dialog */}
      {selectedClass && (
        <Dialog open={isAttendanceOpen} onOpenChange={(open) => {
          if (!open) {
            setIsAttendanceOpen(false);
            setAdhocStudentIds([]);
            setAdhocSearch("");
            setAdhocStudentId("");
            setAttendanceState({});
            setAttendanceSearch("");
            setCatchUpStudents(new Set());
            setCurrentSession(null);
            setClassLogExpanded(false);
            setClassLogFieldValues({});
            setClassLogNotes("");
            setClassLogSubmitted(false);
          }
        }}>
          <DialogContent className="sm:max-w-[600px] max-h-[90vh] w-[95vw] overflow-y-auto">
            <DialogHeader className="pb-4 border-b">
              <DialogTitle className="flex items-center gap-2">
                Mark Attendance
                <span className="text-muted-foreground font-normal text-sm ml-2">
                  {selectedClass.name}
                </span>
              </DialogTitle>
              <DialogDescription className="flex flex-wrap items-center justify-between gap-2 mt-2">
                <span>{selectedClass.day}, {selectedClass.time}</span>
                <div className="flex gap-2">
                  <Dialog open={qrDialogOpen} onOpenChange={(open) => {
                    setQrDialogOpen(open);
                    if (!open) {
                      setQrToken(null);
                    }
                  }}>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline" className="text-xs h-7" data-testid="button-qr-attendance">
                        <QrCode className="w-3 h-3 mr-1" />
                        QR Check-in
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[400px]">
                      <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                          <QrCode className="w-5 h-5" />
                          QR Code Check-in
                        </DialogTitle>
                        <DialogDescription>
                          Students can scan this QR code to check in instantly.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="py-4">
                        {!qrToken ? (
                          <div className="text-center py-8">
                            <p className="text-muted-foreground mb-4">Get or create a permanent QR code for this class.</p>
                            <p className="text-xs text-muted-foreground mb-4">This QR code never expires and can be printed for posters.</p>
                            <Button onClick={getPermanentQrCode} disabled={qrLoading} data-testid="button-generate-qr">
                              {qrLoading ? (
                                <>
                                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                  Loading...
                                </>
                              ) : (
                                <>
                                  <QrCode className="w-4 h-4 mr-2" />
                                  Show QR Code
                                </>
                              )}
                            </Button>
                          </div>
                        ) : (
                          <div className="text-center space-y-4">
                            <div id="qr-print-area" className="bg-white p-4 rounded-lg inline-block">
                              <QRCode value={getQrUrl()} size={200} data-testid="qr-code-display" />
                            </div>
                            <p className="text-sm text-muted-foreground">This is a permanent QR code for <strong>{qrClassName}</strong></p>
                            <p className="text-xs text-muted-foreground">Students scan this code and enter their enrolment number to check in.</p>
                            <div className="flex gap-2 justify-center">
                              <Button variant="outline" size="sm" onClick={handlePrintQr}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 mr-1"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                                Print
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </DialogContent>
                  </Dialog>
                  <Button size="sm" variant="ghost" className="text-xs h-7" onClick={() => markAll('present', selectedClass)}>
                    Mark All Present
                  </Button>
                </div>
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-muted/50 rounded-md border">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-medium">Date:</span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <Button 
                  size="sm" 
                  variant="ghost" 
                  className="h-7 px-2"
                  onClick={() => {
                    const d = new Date(selectedAttendanceDate + 'T12:00:00');
                    d.setDate(d.getDate() - 7);
                    setSelectedAttendanceDate(toLocalDateString(d));
                  }}
                >
                  ← Week
                </Button>
                <Input
                  type="date"
                  value={selectedAttendanceDate}
                  onChange={(e) => setSelectedAttendanceDate(e.target.value)}
                  className="h-7 w-full sm:w-36 text-sm"
                  data-testid="input-attendance-date"
                />
                <Button 
                  size="sm" 
                  variant="ghost" 
                  className="h-7 px-2"
                  onClick={() => {
                    const d = new Date(selectedAttendanceDate + 'T12:00:00');
                    d.setDate(d.getDate() + 7);
                    setSelectedAttendanceDate(toLocalDateString(d));
                  }}
                >
                  Week →
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  className="h-7 px-2 text-xs"
                  onClick={() => setSelectedAttendanceDate(toLocalDateString(new Date()))}
                >
                  Today
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-2 mb-2 p-2 bg-muted/30 rounded-md">
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[150px]">
                    <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Search to add student..."
                      value={adhocSearch}
                      onChange={(e) => { setAdhocSearch(e.target.value); setAdhocStudentId(""); }}
                      className="h-8 text-sm pl-7"
                      data-testid="input-adhoc-search"
                    />
                  </div>
                  <Button size="sm" variant="secondary" className="h-8" onClick={() => { handleAdhocAdd(); setAdhocSearch(""); }} disabled={!adhocStudentId}>
                    <Plus className="w-3 h-3 mr-1" /> Add
                  </Button>
                  <div className="hidden sm:block w-px h-6 bg-border mx-1" />
                  <Dialog open={walkinDialogOpen} onOpenChange={setWalkinDialogOpen}>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline" className="h-8">
                        <UserPlus className="w-3 h-3 mr-1" /> Walk-in
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[400px] max-h-[90vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>Walk-in Registration</DialogTitle>
                        <DialogDescription>Quickly add a new student for this class.</DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-3 py-2">
                        <div className="grid gap-1">
                          <Label>First Name</Label>
                          <Input value={walkinForm.firstName} onChange={e => setWalkinForm({...walkinForm, firstName: e.target.value})} />
                        </div>
                        <div className="grid gap-1">
                          <Label>Last Name</Label>
                          <Input value={walkinForm.lastName} onChange={e => setWalkinForm({...walkinForm, lastName: e.target.value})} />
                        </div>
                        <div className="grid gap-1">
                          <Label>Email (Optional)</Label>
                          <Input value={walkinForm.email} onChange={e => setWalkinForm({...walkinForm, email: e.target.value})} />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button onClick={handleWalkinSubmit}>Register & Mark Present</Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
                {adhocSearch.trim() && !adhocStudentId && (() => {
                  const filtered = students
                    .filter(s => !selectedClass.studentIds.includes(s.id) && !adhocStudentIds.includes(s.id))
                    .filter(s => `${s.firstName} ${s.lastName}`.toLowerCase().includes(adhocSearch.toLowerCase()));
                  return filtered.length > 0 ? (
                    <div className="border rounded-md divide-y max-h-[120px] overflow-y-auto">
                      {filtered.map(student => (
                        <button
                          key={student.id}
                          className="w-full text-left px-3 py-1.5 text-sm hover:bg-accent flex items-center justify-between"
                          onClick={() => { setAdhocStudentId(student.id); setAdhocSearch(`${student.firstName} ${student.lastName}`); }}
                          data-testid={`adhoc-student-${student.id}`}
                        >
                          <span>{student.firstName} {student.lastName}</span>
                          <span className="text-xs text-muted-foreground">{student.rank}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground px-1">No matching students found.</p>
                  );
                })()}
              </div>
              {adhocStudentId && (
                <div className="flex items-center gap-2 pl-1">
                  <Checkbox 
                    id="catch-up-checkbox"
                    checked={adhocIsCatchUp}
                    onCheckedChange={(checked) => setAdhocIsCatchUp(checked === true)}
                    data-testid="checkbox-catch-up"
                  />
                  <label htmlFor="catch-up-checkbox" className="text-xs text-muted-foreground cursor-pointer">
                    Catch-up class (missed previous session)
                  </label>
                </div>
              )}
            </div>

            {(selectedClass.studentIds.length + adhocStudentIds.length + trialProspects.length) > 5 && (
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Filter students..."
                  value={attendanceSearch}
                  onChange={(e) => setAttendanceSearch(e.target.value)}
                  className="pl-9 h-9"
                  data-testid="input-attendance-search"
                />
              </div>
            )}

            <div className="py-4 space-y-1 relative">
              {loadingAttendance && (
                <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center z-10">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              )}
              {(selectedClass.studentIds.length > 0 || adhocStudentIds.length > 0 || trialProspects.length > 0) ? (
                <>
                {[...selectedClass.studentIds, ...adhocStudentIds]
                .filter((studentId) => {
                  if (!attendanceSearch.trim()) return true;
                  const student = students.find(s => s.id === studentId);
                  if (!student) return false;
                  return `${student.firstName} ${student.lastName}`.toLowerCase().includes(attendanceSearch.toLowerCase());
                })
                .slice()
                .sort((a, b) => {
                  const sa = students.find(s => s.id === a);
                  const sb = students.find(s => s.id === b);
                  if (!sa || !sb) return 0;
                  const lastCmp = (sa.lastName || "").localeCompare(sb.lastName || "", undefined, { sensitivity: "base" });
                  if (lastCmp !== 0) return lastCmp;
                  return (sa.firstName || "").localeCompare(sb.firstName || "", undefined, { sensitivity: "base" });
                })
                .map((studentId) => {
                  const student = students.find(s => s.id === studentId);
                  if (!student) return null;
                  const status = attendanceState[student.id] || 'unset';
                  const isAdhoc = adhocStudentIds.includes(studentId);
                  const isWalkIn = isAdhoc && student.country === "Walk-in";
                  const isGuest = isAdhoc && !isWalkIn;
                  return (
                    <div 
                      key={student.id} 
                      className={`flex items-center justify-between p-3 rounded-lg transition-colors border cursor-pointer ${
                        status === 'present' ? 'bg-green-500/5 border-green-200' :
                        status === 'absent' ? 'bg-red-500/5 border-red-200' :
                        'hover:bg-muted/50 border-transparent hover:border-border'
                      }`}
                      onClick={() => toggleStatus(student.id)}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 border border-border">
                          <AvatarImage src={student.photoUrl || undefined} alt={`${student.firstName} ${student.lastName}`} />
                          <AvatarFallback className="bg-muted w-full h-full flex items-center justify-center font-bold text-xs">
                            {student.firstName[0]}{student.lastName[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-sm">{student.firstName} {student.lastName}</p>
                            {isWalkIn && <Badge variant="secondary" className="text-[10px] h-4 px-1">Walk-in</Badge>}
                            {isGuest && <Badge variant="outline" className="text-[10px] h-4 px-1 border-blue-300 text-blue-600">Guest</Badge>}
                            {catchUpStudents.has(studentId) && <Badge variant="outline" className="text-[10px] h-4 px-1 border-orange-300 text-orange-600">Catch-up</Badge>}
                          </div>
                          <p className="text-xs text-muted-foreground capitalize">{student.rank}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button 
                          size="sm" 
                          variant={status === 'present' ? "default" : "outline"} 
                          className={`h-8 w-8 p-0 rounded-full ${status === 'present' ? 'bg-green-600 hover:bg-green-700' : 'hover:bg-green-500/10 hover:text-green-600 hover:border-green-500/50'}`}
                          onClick={() => setStatus(student.id, 'present')}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </Button>
                        <Button 
                          size="sm" 
                          variant={status === 'absent' ? "destructive" : "ghost"}
                          className={`h-8 w-8 p-0 rounded-full ${status === 'absent' ? '' : 'text-muted-foreground hover:bg-red-500/10 hover:text-red-600'}`}
                          onClick={() => setStatus(student.id, 'absent')}
                        >
                          <XCircle className="w-4 h-4" />
                        </Button>
                        {awardTypes.length > 0 && (
                          <DropdownMenu open={awardingStudentId === student.id} onOpenChange={(open) => setAwardingStudentId(open ? student.id : null)}>
                            <DropdownMenuTrigger asChild>
                              <Button 
                                size="sm" 
                                variant="ghost"
                                className="h-8 w-8 p-0 rounded-full text-yellow-600 hover:bg-yellow-500/10"
                                title="Award Points"
                                data-testid={`button-award-${student.id}`}
                              >
                                <Star className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>Award Points</DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              {awardTypes.map(awardType => (
                                <DropdownMenuItem 
                                  key={awardType.id}
                                  onClick={() => handleAwardStudent(student.id, awardType.id)}
                                >
                                  <Star className="w-4 h-4 mr-2 text-yellow-500" />
                                  {awardType.name} (+{awardType.pointValue})
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                    </div>
                  );
                })}
                {trialProspects
                  .filter(tb => {
                    if (!attendanceSearch.trim()) return true;
                    return `${tb.prospect.firstName} ${tb.prospect.lastName}`.toLowerCase().includes(attendanceSearch.toLowerCase());
                  })
                  .map(tb => {
                    const trialId = `prospect-${tb.prospectId}`;
                    const isForToday = tb.startAt === selectedAttendanceDate;
                    const status = attendanceState[trialId] || 'unset';
                    const trialDateFormatted = new Date(tb.startAt + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
                    return (
                      <div
                        key={trialId}
                        className={`flex items-center justify-between p-3 rounded-lg transition-colors border ${
                          isForToday ? 'cursor-pointer' : 'opacity-70'
                        } ${
                          isForToday && status === 'present' ? 'bg-green-500/5 border-green-200' :
                          isForToday && status === 'absent' ? 'bg-red-500/5 border-red-200' :
                          isForToday ? 'hover:bg-muted/50 border-transparent hover:border-border' :
                          'bg-purple-50/30 border-purple-100'
                        }`}
                        onClick={() => isForToday && toggleStatus(trialId)}
                      >
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9 border border-purple-300">
                            <AvatarFallback className="bg-purple-50 w-full h-full flex items-center justify-center font-bold text-xs text-purple-700">
                              {tb.prospect.firstName[0]}{tb.prospect.lastName[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-medium text-sm">{tb.prospect.firstName} {tb.prospect.lastName}</p>
                              <Badge variant="outline" className="text-[10px] h-4 px-1 border-purple-300 text-purple-600">Trial</Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {isForToday ? 'Trial today' : `Trial on ${trialDateFormatted}`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          {isForToday ? (
                            <>
                              <Button
                                size="sm"
                                variant={status === 'present' ? "default" : "outline"}
                                className={`h-8 w-8 p-0 rounded-full ${status === 'present' ? 'bg-green-600 hover:bg-green-700' : 'hover:bg-green-500/10 hover:text-green-600 hover:border-green-500/50'}`}
                                onClick={() => setStatus(trialId, 'present')}
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant={status === 'absent' ? "destructive" : "ghost"}
                                className={`h-8 w-8 p-0 rounded-full ${status === 'absent' ? '' : 'text-muted-foreground hover:bg-red-500/10 hover:text-red-600'}`}
                                onClick={() => setStatus(trialId, 'absent')}
                              >
                                <XCircle className="w-4 h-4" />
                              </Button>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs border-purple-200 text-purple-600"
                              onClick={() => setSelectedAttendanceDate(tb.startAt)}
                            >
                              Go to date
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No students enrolled in this class.</p>
                  <Button variant="link" onClick={() => {
                    setIsAttendanceOpen(false);
                    setIsManageStudentsOpen(true);
                  }}>Manage Roster</Button>
                </div>
              )}
            </div>

            {(classLogTemplate?.template || true) && (
              <div className="mt-4 border rounded-lg">
                <button
                  type="button"
                  className="w-full flex items-center justify-between p-3 hover:bg-muted/30 transition-colors rounded-lg"
                  onClick={() => setClassLogExpanded(!classLogExpanded)}
                  data-testid="button-toggle-class-log"
                >
                  <div className="flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-indigo-600" />
                    <span className="font-medium text-sm">Class Log</span>
                    {classLogSubmitted && (
                      <Badge variant="secondary" className="text-[10px] bg-green-50 text-green-700 border-green-200">
                        Submitted
                      </Badge>
                    )}
                  </div>
                  {classLogExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                </button>
                {classLogExpanded && (
                  <div className="px-3 pb-3 space-y-3 border-t">
                    {classLogSubmitted ? (
                      <div className="text-center py-4 text-sm text-green-600">
                        <CheckCircle2 className="w-8 h-8 mx-auto mb-2 opacity-70" />
                        Class log has been submitted for this session.
                      </div>
                    ) : (
                      <>
                        {classLogTemplate?.template && classLogTemplate.fields.length > 0 ? (
                          <div className="space-y-3 pt-2">
                            {classLogTemplate.fields.map((field: any) => (
                              <div key={field.id}>
                                <Label className="text-xs">
                                  {field.label} {field.required === 1 && <span className="text-destructive">*</span>}
                                </Label>
                                {field.fieldType === "text" && (
                                  <Input
                                    value={classLogFieldValues[field.id] || ""}
                                    onChange={e => setClassLogFieldValues(prev => ({ ...prev, [field.id]: e.target.value }))}
                                    placeholder={`Enter ${field.label.toLowerCase()}...`}
                                    className="mt-1 h-8 text-sm"
                                    data-testid={`input-classlog-${field.id}`}
                                  />
                                )}
                                {field.fieldType === "textarea" && (
                                  <Textarea
                                    value={classLogFieldValues[field.id] || ""}
                                    onChange={e => setClassLogFieldValues(prev => ({ ...prev, [field.id]: e.target.value }))}
                                    placeholder={`Enter ${field.label.toLowerCase()}...`}
                                    className="mt-1 text-sm"
                                    rows={2}
                                    data-testid={`textarea-classlog-${field.id}`}
                                  />
                                )}
                                {field.fieldType === "select" && (
                                  <Select value={classLogFieldValues[field.id] || ""} onValueChange={v => setClassLogFieldValues(prev => ({ ...prev, [field.id]: v }))}>
                                    <SelectTrigger className="mt-1 h-8 text-sm" data-testid={`select-classlog-${field.id}`}>
                                      <SelectValue placeholder="Select..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {field.options?.split(",").map((opt: string, i: number) => (
                                        <SelectItem key={i} value={opt.trim()}>{opt.trim()}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                )}
                                {field.fieldType === "checkbox" && (
                                  <div className="flex items-center gap-2 mt-1">
                                    <input
                                      type="checkbox"
                                      checked={classLogFieldValues[field.id] === "true"}
                                      onChange={e => setClassLogFieldValues(prev => ({ ...prev, [field.id]: e.target.checked ? "true" : "false" }))}
                                      className="h-4 w-4"
                                      data-testid={`checkbox-classlog-${field.id}`}
                                    />
                                    <span className="text-xs text-muted-foreground">Yes</span>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground pt-2">No class log template configured. You can still add notes below.</p>
                        )}
                        <div>
                          <Label className="text-xs">Notes</Label>
                          <Textarea
                            value={classLogNotes}
                            onChange={e => setClassLogNotes(e.target.value)}
                            placeholder="Additional notes about this session..."
                            className="mt-1 text-sm"
                            rows={2}
                            data-testid="textarea-classlog-notes"
                          />
                        </div>
                        <Button
                          size="sm"
                          onClick={submitClassLog}
                          disabled={classLogSubmitting || (!Object.values(classLogFieldValues).some(v => v?.trim()) && !classLogNotes.trim())}
                          data-testid="button-submit-class-log"
                        >
                          {classLogSubmitting && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}
                          <ClipboardList className="w-3 h-3 mr-1" />
                          Save Class Log
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            <DialogFooter className="mt-4 pt-4 border-t flex-col sm:flex-row gap-2">
              <div className="flex items-center gap-2 flex-1">
                {currentSession && (
                  <>
                    <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">
                      Session logged at {new Date(currentSession.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                    </Badge>
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      className="h-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={handleDeleteSession}
                      disabled={deletingSession}
                      data-testid="button-delete-session"
                    >
                      {deletingSession ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                      <span className="ml-1 text-xs">Delete Session</span>
                    </Button>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                {(() => {
                  const unsetCount = Object.values(attendanceState).filter(s => s === 'unset').length;
                  return unsetCount > 0 ? (
                    <span className="text-xs text-muted-foreground" data-testid="text-unset-warning">
                      {unsetCount} unmarked = absent
                    </span>
                  ) : null;
                })()}
                <Button variant="outline" onClick={() => setIsAttendanceOpen(false)}>Cancel</Button>
                <Button onClick={handleAttendanceSubmit} className="min-w-[120px]" data-testid="button-save-attendance">
                  {currentSession ? "Update Log" : "Save Log"}
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </Layout>
  );
}
