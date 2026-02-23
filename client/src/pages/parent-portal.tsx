import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Switch, Route, useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { BeltBadge } from "@/components/belt-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { 
  Loader2, 
  LogOut, 
  GraduationCap, 
  Calendar, 
  Award, 
  Megaphone, 
  User, 
  CheckCircle, 
  XCircle,
  AlertTriangle,
  AlertCircle,
  Info,
  Bell,
  School,
  ExternalLink as ExternalLinkIcon,
  Link as LinkIcon,
  Download,
  Smartphone,
  BookOpen,
  FileText,
  Video,
  Clock,
  Eye,
  Upload,
  Image,
  Trash2,
  Plus,
  Trophy,
  Star,
  Medal,
  Target,
  Zap,
  Crown,
  Flame,
  Camera,
  CalendarCheck,
  QrCode,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface ParentUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  schoolId: string;
}

interface StudentData {
  student: {
    id: string;
    firstName: string;
    lastName: string;
    rank: string | null;
    beltColor: string | null;
    beltStripe: string | null;
    stripeCount: number | null;
    photoUrl: string | null;
    status: string | null;
  };
  attendance: Array<{
    id: string;
    date: string;
    status: string;
    className: string | null;
  }>;
  awards: Array<{
    id: string;
    awardTypeName: string;
    pointsAwarded: number;
    awardedAt: string;
    note: string | null;
  }>;
  beltRanks: Array<{
    id: string;
    name: string;
    color: string;
  }>;
}

interface Announcement {
  id: string;
  title: string;
  content: string;
  priority: string | null;
  linkUrl: string | null;
  linkText: string | null;
  publishedAt: string | null;
}

interface SchoolProfile {
  schoolName: string | null;
  contactEmail: string | null;
  phoneNumber: string | null;
  logoUrl: string | null;
}

interface ExternalLink {
  id: string;
  name: string;
  url: string;
  description: string | null;
}

interface TrainingItem {
  id: string;
  title: string;
  description: string | null;
  contentType: string;
  contentUrl: string | null;
  contentText: string | null;
}

interface TrainingAssignment {
  id: string;
  studentId: string;
  trainingItemId: string | null;
  customTitle: string | null;
  customMessage: string | null;
  dueDate: string | null;
  status: string;
  assignedAt: string | null;
  trainingItem: TrainingItem | null;
}

interface StudentUpload {
  id: string;
  studentId: string;
  title: string;
  description: string | null;
  category: 'document' | 'video' | 'picture';
  fileName: string;
  filePath: string;
  fileSize: number | null;
  mimeType: string | null;
  uploadedBy: string;
  uploadedByType: 'student' | 'parent' | 'staff';
  createdAt: string | null;
}

interface LeadershipDocument {
  id: string;
  title: string;
  description: string | null;
  fileType: string;
  fileName: string;
  filePath: string;
  fileSize: number | null;
  mimeType: string | null;
  levelId: string | null;
}

interface StudentBadgeWithDetails {
  id: string;
  badgeId: string;
  badgeName: string;
  earnedAt: string;
  iconName: string;
  iconColor: string;
  badgeType: string;
  description: string;
  pointsValue: number;
}

interface AvailableBadge {
  id: string;
  name: string;
  description: string | null;
  iconName: string | null;
  iconColor: string | null;
  badgeType: string;
  criteria: string | null;
  pointsValue: number | null;
  earned: boolean;
  earnedAt?: string;
}

interface LeaderboardEntry {
  studentId: string;
  studentName: string;
  photoUrl: string | null;
  totalPoints: number;
  badgeCount: number;
  rank: number;
  isCurrentStudent: boolean;
}

const PRIORITY_CONFIG = {
  low: { label: 'Low', icon: Info, color: 'text-muted-foreground' },
  normal: { label: 'Normal', icon: Bell, color: 'text-foreground' },
  high: { label: 'High', icon: AlertCircle, color: 'text-amber-500' },
  urgent: { label: 'Urgent', icon: AlertTriangle, color: 'text-destructive' },
};

function ParentLogin({ onLogin }: { onLogin: (data: any) => void }) {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email || !password || !schoolId) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/parent-portal/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, schoolId }),
      });

      if (response.ok) {
        const data = await response.json();
        localStorage.setItem('parentToken', data.token);
        localStorage.setItem('parentUser', JSON.stringify({
          id: data.parent.id,
          email: data.parent.email,
          firstName: data.parent.firstName,
          lastName: data.parent.lastName,
          schoolId: data.schoolId,
        }));
        onLogin(data);
      } else {
        const error = await response.json();
        throw new Error(error.message || 'Login failed');
      }
    } catch (error: any) {
      toast({
        title: "Login Failed",
        description: error.message || "Invalid credentials",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <GraduationCap className="w-8 h-8 text-primary" />
            </div>
          </div>
          <CardTitle className="text-2xl font-oswald">Student Portal</CardTitle>
          <CardDescription>
            Sign in to view progress and training
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="schoolId">School ID</Label>
              <Input
                id="schoolId"
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                placeholder="Enter your school's ID"
                data-testid="input-school-id"
              />
              <p className="text-xs text-muted-foreground">
                Your school should have provided this ID when setting up your account
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                data-testid="input-parent-email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                data-testid="input-parent-password"
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading} data-testid="button-login">
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Sign In
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function ParentDashboard({ 
  user, 
  onLogout 
}: { 
  user: ParentUser;
  onLogout: () => void;
}) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [children, setChildren] = useState<StudentData[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [school, setSchool] = useState<SchoolProfile | null>(null);
  const [externalLinks, setExternalLinks] = useState<ExternalLink[]>([]);
  const [trainingAssignments, setTrainingAssignments] = useState<TrainingAssignment[]>([]);
  const [trainingLoading, setTrainingLoading] = useState(false);
  const [leadershipDocuments, setLeadershipDocuments] = useState<LeadershipDocument[]>([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [studentUploads, setStudentUploads] = useState<StudentUpload[]>([]);
  const [uploadsLoading, setUploadsLoading] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadCategory, setUploadCategory] = useState<'document' | 'video' | 'picture'>('document');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedChild, setSelectedChild] = useState<string | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [studentBadges, setStudentBadges] = useState<StudentBadgeWithDetails[]>([]);
  const [availableBadges, setAvailableBadges] = useState<AvailableBadge[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [badgesLoading, setBadgesLoading] = useState(false);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [showInstallDialog, setShowInstallDialog] = useState(false);
  const [scannerActive, setScannerActive] = useState(false);
  const [scanResult, setScanResult] = useState<{ success: boolean; message: string } | null>(null);
  const [scanSubmitting, setScanSubmitting] = useState(false);
  const scannerRef = useRef<any>(null);
  const scannerContainerRef = useRef<HTMLDivElement>(null);

  const token = localStorage.getItem('parentToken');

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      const dismissed = localStorage.getItem('pwa-install-dismissed');
      if (!dismissed) {
        setShowInstallBanner(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      
      if (outcome === 'accepted') {
        toast({
          title: "App Installed",
          description: "The Student Portal has been added to your device",
        });
      }
      
      setDeferredPrompt(null);
      setShowInstallBanner(false);
    } else {
      setShowInstallDialog(true);
    }
  };

  const dismissInstallBanner = () => {
    setShowInstallBanner(false);
    localStorage.setItem('pwa-install-dismissed', 'true');
  };

  const stopScanner = useCallback(() => {
    if (scannerRef.current) {
      scannerRef.current.stop().catch(() => {});
      scannerRef.current = null;
    }
    setScannerActive(false);
  }, []);

  const parseQrUrl = (text: string): { token: string; type: 'permanent' | 'session' } | null => {
    let pathname = text;
    try {
      const parsed = new URL(text, window.location.origin);
      pathname = parsed.pathname;
    } catch {}
    const permanentMatch = pathname.match(/\/permanent-check-in\/(.+)/);
    if (permanentMatch) return { token: permanentMatch[1], type: 'permanent' };
    const sessionMatch = pathname.match(/\/check-in\/(.+)/);
    if (sessionMatch) return { token: sessionMatch[1], type: 'session' };
    return null;
  };

  const handleQrScan = useCallback(async (decodedText: string) => {
    if (scanSubmitting || !selectedChild) return;

    const parsed = parseQrUrl(decodedText);
    if (!parsed) {
      setScanResult({ success: false, message: "This doesn't look like a valid attendance QR code." });
      return;
    }

    stopScanner();
    setScanSubmitting(true);
    setScanResult(null);

    try {
      const res = await fetch(`/api/parent-portal/qr-checkin/${selectedChild}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ token: parsed.token, type: parsed.type }),
      });
      const data = await res.json();

      if (res.ok) {
        setScanResult({ success: true, message: data.message });
      } else {
        setScanResult({ success: false, message: data.message });
      }
    } catch {
      setScanResult({ success: false, message: "Check-in failed. Please try again." });
    } finally {
      setScanSubmitting(false);
    }
  }, [selectedChild, token, scanSubmitting, stopScanner]);

  const startScanner = useCallback(async () => {
    setScanResult(null);
    setScannerActive(true);

    setTimeout(async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        const scanner = new Html5Qrcode("portal-qr-reader");
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText: string) => {
            handleQrScan(decodedText);
          },
          () => {}
        );
      } catch (err: any) {
        console.error("Scanner error:", err);
        setScannerActive(false);
        toast({
          title: "Camera Error",
          description: "Could not access your camera. Please check permissions.",
          variant: "destructive",
        });
      }
    }, 100);
  }, [handleQrScan, toast]);

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const headers = { 'Authorization': `Bearer ${token}` };
      
      const [childrenRes, announcementsRes, schoolRes, linksRes] = await Promise.all([
        fetch('/api/parent-portal/children', { headers }),
        fetch('/api/parent-portal/announcements', { headers }),
        fetch('/api/parent-portal/school', { headers }),
        fetch('/api/parent-portal/links', { headers }),
      ]);

      if (childrenRes.ok) {
        const data = await childrenRes.json();
        setChildren(data);
        if (data.length > 0) {
          setSelectedChild(data[0].student.id);
        }
      }

      if (announcementsRes.ok) {
        const data = await announcementsRes.json();
        setAnnouncements(data);
      }

      if (schoolRes.ok) {
        const data = await schoolRes.json();
        setSchool(data);
      }

      if (linksRes.ok) {
        const data = await linksRes.json();
        setExternalLinks(data);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const currentChild = children.find(c => c.student.id === selectedChild);

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString();
  };

  const getPriorityConfig = (priority: string | null) => {
    return PRIORITY_CONFIG[priority as keyof typeof PRIORITY_CONFIG] || PRIORITY_CONFIG.normal;
  };

  const getAttendanceStats = (attendance: StudentData['attendance']) => {
    const total = attendance.length;
    const present = attendance.filter(a => a.status === 'present').length;
    const absent = attendance.filter(a => a.status === 'absent').length;
    const rate = total > 0 ? Math.round((present / total) * 100) : 0;
    return { total, present, absent, rate };
  };

  const getTotalPoints = (awards: StudentData['awards']) => {
    return awards.reduce((sum, a) => sum + a.pointsAwarded, 0);
  };

  const fetchTrainingAssignments = async (studentId: string) => {
    setTrainingLoading(true);
    try {
      const response = await fetch(`/api/parent-portal/training/${studentId}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setTrainingAssignments(data);
      }
    } catch (error) {
      console.error("Failed to fetch training:", error);
    } finally {
      setTrainingLoading(false);
    }
  };

  const fetchLeadershipDocuments = async (studentId: string) => {
    setDocumentsLoading(true);
    try {
      const response = await fetch(`/api/parent-portal/documents/${studentId}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setLeadershipDocuments(data);
      }
    } catch (error) {
      console.error("Failed to fetch documents:", error);
    } finally {
      setDocumentsLoading(false);
    }
  };

  const fetchStudentUploads = async (studentId: string) => {
    setUploadsLoading(true);
    try {
      console.log("Fetching uploads for student:", studentId, "with token:", token ? "present" : "missing");
      const response = await fetch(`/api/parent-portal/uploads/${studentId}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      console.log("Fetch uploads response:", response.status);
      if (response.ok) {
        const data = await response.json();
        console.log("Fetched uploads:", data);
        setStudentUploads(data);
      } else {
        console.error("Fetch uploads failed:", await response.text());
      }
    } catch (error) {
      console.error("Failed to fetch uploads:", error);
    } finally {
      setUploadsLoading(false);
    }
  };

  const fetchBadges = async (studentId: string) => {
    setBadgesLoading(true);
    try {
      const [badgesRes, availableRes] = await Promise.all([
        fetch(`/api/parent-portal/badges/${studentId}`, {
          headers: { 'Authorization': `Bearer ${token}` },
        }),
        fetch(`/api/parent-portal/available-badges/${studentId}`, {
          headers: { 'Authorization': `Bearer ${token}` },
        }),
      ]);
      
      if (badgesRes.ok) {
        const data = await badgesRes.json();
        setStudentBadges(data);
      }
      if (availableRes.ok) {
        const data = await availableRes.json();
        setAvailableBadges(data);
      }
    } catch (error) {
      console.error("Failed to fetch badges:", error);
    } finally {
      setBadgesLoading(false);
    }
  };

  const fetchLeaderboard = async (studentId: string) => {
    setLeaderboardLoading(true);
    try {
      const response = await fetch(`/api/parent-portal/leaderboard/${studentId}?limit=20`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setLeaderboard(data);
      }
    } catch (error) {
      console.error("Failed to fetch leaderboard:", error);
    } finally {
      setLeaderboardLoading(false);
    }
  };

  const handleFileUpload = async () => {
    if (!uploadFile || !uploadTitle || !selectedChild) return;
    
    setIsUploading(true);
    try {
      console.log("Starting file upload...", { uploadFile: uploadFile.name, uploadTitle, selectedChild });
      
      // Get signed upload URL
      const signedUrlResponse = await fetch(`/api/parent-portal/uploads/${selectedChild}/signed-url`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fileName: uploadFile.name,
          contentType: uploadFile.type,
        }),
      });
      
      console.log("Signed URL response:", signedUrlResponse.status);
      
      if (!signedUrlResponse.ok) {
        const errorText = await signedUrlResponse.text();
        console.error("Signed URL error:", errorText);
        throw new Error('Failed to get upload URL');
      }
      
      const { signedUrl, filePath } = await signedUrlResponse.json();
      console.log("Got signed URL, uploading file to:", filePath);
      
      // Upload file to object storage
      const uploadResponse = await fetch(signedUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': uploadFile.type,
        },
        body: uploadFile,
      });
      
      console.log("Upload response:", uploadResponse.status);
      
      if (!uploadResponse.ok) {
        const errorText = await uploadResponse.text();
        console.error("Upload error:", errorText);
        throw new Error('Failed to upload file');
      }
      
      // Create upload metadata record
      console.log("Creating metadata record...");
      const metadataResponse = await fetch(`/api/parent-portal/uploads/${selectedChild}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: uploadTitle,
          description: uploadDescription || null,
          category: uploadCategory,
          fileName: uploadFile.name,
          filePath,
          fileSize: uploadFile.size,
          mimeType: uploadFile.type,
        }),
      });
      
      console.log("Metadata response:", metadataResponse.status);
      
      if (!metadataResponse.ok) {
        const errorText = await metadataResponse.text();
        console.error("Metadata error:", errorText);
        throw new Error('Failed to save upload record');
      }
      
      const createdUpload = await metadataResponse.json();
      console.log("Upload created:", createdUpload);
      
      toast({
        title: "Upload Successful",
        description: "Your file has been uploaded successfully.",
      });
      
      // Reset form and refresh list
      setUploadDialogOpen(false);
      setUploadFile(null);
      setUploadTitle('');
      setUploadDescription('');
      setUploadCategory('document');
      fetchStudentUploads(selectedChild);
    } catch (error) {
      console.error("Upload failed:", error);
      toast({
        title: "Upload Failed",
        description: "There was an error uploading your file. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteUpload = async (uploadId: string) => {
    if (!selectedChild) return;
    
    try {
      const response = await fetch(`/api/parent-portal/uploads/${selectedChild}/${uploadId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      
      if (response.ok) {
        toast({
          title: "Upload Deleted",
          description: "The file has been removed.",
        });
        fetchStudentUploads(selectedChild);
      }
    } catch (error) {
      console.error("Delete failed:", error);
      toast({
        title: "Delete Failed",
        description: "There was an error deleting the file.",
        variant: "destructive",
      });
    }
  };

  const handleDownloadUpload = async (uploadId: string, fileName: string) => {
    if (!selectedChild) return;
    
    try {
      const response = await fetch(`/api/parent-portal/uploads/${selectedChild}/${uploadId}/download`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      
      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: 'Download failed' }));
        toast({
          title: "Download Failed",
          description: error.message,
          variant: "destructive",
        });
        return;
      }
      
      // Handle direct file stream - create blob and download
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error("Download failed:", error);
      toast({
        title: "Download Failed",
        description: "There was an error downloading the file.",
        variant: "destructive",
      });
    }
  };

  const getUploadCategoryIcon = (category: string) => {
    switch (category) {
      case 'video': return <Video className="w-4 h-4 text-purple-500" />;
      case 'picture': return <Image className="w-4 h-4 text-blue-500" />;
      default: return <FileText className="w-4 h-4 text-gray-500" />;
    }
  };

  const getBadgeIcon = (iconName: string, color: string, size: string = "w-6 h-6") => {
    const iconStyle = { color };
    switch (iconName) {
      case 'trophy': return <Trophy className={size} style={iconStyle} />;
      case 'star': return <Star className={size} style={iconStyle} />;
      case 'medal': return <Medal className={size} style={iconStyle} />;
      case 'target': return <Target className={size} style={iconStyle} />;
      case 'zap': return <Zap className={size} style={iconStyle} />;
      case 'crown': return <Crown className={size} style={iconStyle} />;
      case 'flame': return <Flame className={size} style={iconStyle} />;
      case 'graduation-cap': return <GraduationCap className={size} style={iconStyle} />;
      case 'calendar': return <Calendar className={size} style={iconStyle} />;
      case 'check-circle': return <CheckCircle className={size} style={iconStyle} />;
      default: return <Award className={size} style={iconStyle} />;
    }
  };

  const getRankMedal = (rank: number) => {
    switch (rank) {
      case 1: return <Crown className="w-5 h-5 text-yellow-500" />;
      case 2: return <Medal className="w-5 h-5 text-gray-400" />;
      case 3: return <Medal className="w-5 h-5 text-amber-600" />;
      default: return <span className="w-5 h-5 flex items-center justify-center text-sm font-bold text-muted-foreground">{rank}</span>;
    }
  };

  useEffect(() => {
    if (selectedChild) {
      fetchTrainingAssignments(selectedChild);
      fetchLeadershipDocuments(selectedChild);
      fetchStudentUploads(selectedChild);
      fetchBadges(selectedChild);
      fetchLeaderboard(selectedChild);
    }
  }, [selectedChild]);

  const markTrainingViewed = async (assignmentId: string) => {
    try {
      await fetch(`/api/parent-portal/training/${assignmentId}/viewed`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (selectedChild) {
        fetchTrainingAssignments(selectedChild);
      }
    } catch (error) {
      console.error("Failed to mark training viewed:", error);
    }
  };

  const markTrainingCompleted = async (assignmentId: string) => {
    try {
      const response = await fetch(`/api/parent-portal/training/${assignmentId}/completed`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (response.ok) {
        toast({
          title: "Training Completed",
          description: "Well done! Training marked as complete.",
        });
        if (selectedChild) {
          fetchTrainingAssignments(selectedChild);
        }
      }
    } catch (error) {
      console.error("Failed to mark training completed:", error);
    }
  };

  const getContentIcon = (contentType: string) => {
    switch (contentType) {
      case 'video':
        return <Video className="w-5 h-5" />;
      case 'file':
        return <FileText className="w-5 h-5" />;
      default:
        return <BookOpen className="w-5 h-5" />;
    }
  };

  const getDocumentIcon = (fileType: string) => {
    switch (fileType) {
      case 'video':
        return <Video className="w-5 h-5 text-blue-500" />;
      case 'pdf':
        return <FileText className="w-5 h-5 text-red-500" />;
      default:
        return <FileText className="w-5 h-5 text-gray-500" />;
    }
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleDocumentDownload = async (docId: string, fileName: string) => {
    try {
      const response = await fetch(`/api/parent-portal/documents/${selectedChild}/${docId}/download`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      
      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: 'Download failed' }));
        toast({
          title: "Download Failed",
          description: error.message,
          variant: "destructive",
        });
        return;
      }
      
      // Handle direct file stream - create blob and download
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      toast({
        title: "Download Failed",
        description: "Could not download the document",
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge variant="default" className="bg-green-500"><CheckCircle className="w-3 h-3 mr-1" />Completed</Badge>;
      case 'viewed':
        return <Badge variant="secondary"><Eye className="w-3 h-3 mr-1" />Viewed</Badge>;
      default:
        return <Badge variant="outline"><Clock className="w-3 h-3 mr-1" />New</Badge>;
    }
  };

  const pendingTrainingCount = trainingAssignments.filter(t => t.status !== 'completed').length;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {school?.logoUrl ? (
              <img src={school.logoUrl} alt="School" className="w-10 h-10 rounded-full object-cover" />
            ) : (
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <School className="w-5 h-5 text-primary" />
              </div>
            )}
            <div>
              <h1 className="font-oswald font-bold text-lg">{school?.schoolName || 'Student Portal'}</h1>
              <p className="text-sm text-muted-foreground">
                Welcome, {user.firstName || user.email}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm"
              onClick={handleInstallClick}
              data-testid="button-install-app-header"
            >
              <Download className="w-4 h-4 mr-2" />
              Install App
            </Button>
            <Button variant="ghost" onClick={onLogout} data-testid="button-logout">
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      {/* Install App Instructions Dialog */}
      <Dialog open={showInstallDialog} onOpenChange={setShowInstallDialog}>
        <DialogContent className="max-w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="w-5 h-5" />
              Install Student Portal
            </DialogTitle>
            <DialogDescription>
              Add this app to your home screen for quick access
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-3">
              <h4 className="font-medium flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs">🍎</span>
                iPhone / iPad (Safari)
              </h4>
              <ol className="list-decimal list-inside text-sm text-muted-foreground space-y-1 ml-8">
                <li>Tap the <strong>Share</strong> button (square with arrow)</li>
                <li>Scroll down and tap <strong>"Add to Home Screen"</strong></li>
                <li>Tap <strong>"Add"</strong> to confirm</li>
              </ol>
            </div>
            <div className="space-y-3">
              <h4 className="font-medium flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs">🤖</span>
                Android (Chrome)
              </h4>
              <ol className="list-decimal list-inside text-sm text-muted-foreground space-y-1 ml-8">
                <li>Tap the <strong>menu</strong> button (three dots)</li>
                <li>Tap <strong>"Add to Home screen"</strong></li>
                <li>Tap <strong>"Add"</strong> to confirm</li>
              </ol>
            </div>
            <div className="space-y-3">
              <h4 className="font-medium flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs">💻</span>
                Desktop (Chrome/Edge)
              </h4>
              <ol className="list-decimal list-inside text-sm text-muted-foreground space-y-1 ml-8">
                <li>Click the <strong>install icon</strong> in the address bar</li>
                <li>Or click menu → <strong>"Install app"</strong></li>
              </ol>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setShowInstallDialog(false)}>
              Got it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {showInstallBanner && (
        <div className="bg-primary text-primary-foreground">
          <div className="container mx-auto px-4 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Smartphone className="w-5 h-5 flex-shrink-0" />
              <p className="text-sm">
                Install the Student Portal app for quick access from your home screen
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Button
                size="sm"
                variant="secondary"
                onClick={handleInstallClick}
                data-testid="button-install-app"
              >
                <Download className="w-4 h-4 mr-1" />
                Install
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={dismissInstallBanner}
                className="text-primary-foreground hover:text-primary-foreground/80"
                data-testid="button-dismiss-install"
              >
                Later
              </Button>
            </div>
          </div>
        </div>
      )}

      <main className="container mx-auto px-4 py-6">
        {children.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <User className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h2 className="text-xl font-semibold mb-2">No Students Linked</h2>
              <p className="text-muted-foreground">
                Your account is not linked to any students yet. Please contact your school.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Child Selector */}
            {children.length > 1 && (
              <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
                {children.map((child) => (
                  <Button
                    key={child.student.id}
                    variant={selectedChild === child.student.id ? 'default' : 'outline'}
                    onClick={() => setSelectedChild(child.student.id)}
                    className="flex items-center gap-2"
                    data-testid={`button-child-${child.student.id}`}
                  >
                    <Avatar className="w-6 h-6">
                      <AvatarImage src={child.student.photoUrl || undefined} />
                      <AvatarFallback className="text-xs">
                        {child.student.firstName[0]}{child.student.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    {child.student.firstName}
                  </Button>
                ))}
              </div>
            )}

            {currentChild && (
              <Tabs defaultValue="overview" className="space-y-6">
                <TabsList className="flex flex-wrap h-auto gap-1 overflow-x-auto justify-start">
                  <TabsTrigger value="checkin" data-testid="tab-checkin" onClick={() => { stopScanner(); setScanResult(null); }}>
                    <QrCode className="w-4 h-4 mr-2" />
                    Check In
                  </TabsTrigger>
                  <TabsTrigger value="overview" data-testid="tab-overview">
                    <User className="w-4 h-4 mr-2" />
                    Overview
                  </TabsTrigger>
                  <TabsTrigger value="attendance" data-testid="tab-attendance">
                    <Calendar className="w-4 h-4 mr-2" />
                    Attendance
                  </TabsTrigger>
                  <TabsTrigger value="awards" data-testid="tab-awards">
                    <Award className="w-4 h-4 mr-2" />
                    Awards
                  </TabsTrigger>
                  <TabsTrigger value="announcements" data-testid="tab-announcements">
                    <Megaphone className="w-4 h-4 mr-2" />
                    Announcements
                    {announcements.length > 0 && (
                      <Badge variant="secondary" className="ml-2">{announcements.length}</Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="training" data-testid="tab-training">
                    <BookOpen className="w-4 h-4 mr-2" />
                    Training
                    {pendingTrainingCount > 0 && (
                      <Badge variant="destructive" className="ml-2">{pendingTrainingCount}</Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="uploads" data-testid="tab-uploads">
                    <Upload className="w-4 h-4 mr-2" />
                    My Uploads
                  </TabsTrigger>
                  <TabsTrigger value="badges" data-testid="tab-badges">
                    <Medal className="w-4 h-4 mr-2" />
                    Badges
                    {studentBadges.length > 0 && (
                      <Badge variant="secondary" className="ml-2">{studentBadges.length}</Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="leaderboard" data-testid="tab-leaderboard">
                    <Trophy className="w-4 h-4 mr-2" />
                    Leaderboard
                  </TabsTrigger>
                  <TabsTrigger value="bookings" data-testid="tab-bookings">
                    <CalendarCheck className="w-4 h-4 mr-2" />
                    Bookings
                  </TabsTrigger>
                  <TabsTrigger value="calendar" data-testid="tab-calendar">
                    <Calendar className="w-4 h-4 mr-2" />
                    Calendar
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="checkin">
                  <Card>
                    <CardHeader className="text-center">
                      <CardTitle className="flex items-center justify-center gap-2">
                        <Camera className="w-5 h-5" />
                        QR Code Check-In
                      </CardTitle>
                      <CardDescription>
                        Scan the QR code displayed by your instructor to check in to class
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      {scanResult ? (
                        <div className="text-center py-6">
                          {scanResult.success ? (
                            <>
                              <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                              <h3 className="text-xl font-semibold mb-2">Check-In Successful!</h3>
                              <p className="text-muted-foreground mb-6">{scanResult.message}</p>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-16 h-16 text-destructive mx-auto mb-4" />
                              <h3 className="text-xl font-semibold mb-2">Check-In Failed</h3>
                              <p className="text-muted-foreground mb-6">{scanResult.message}</p>
                            </>
                          )}
                          <Button onClick={() => { setScanResult(null); }} variant="outline" data-testid="button-scan-again">
                            Scan Another QR Code
                          </Button>
                        </div>
                      ) : scanSubmitting ? (
                        <div className="text-center py-12">
                          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-muted-foreground" />
                          <p className="text-muted-foreground">Checking in...</p>
                        </div>
                      ) : scannerActive ? (
                        <div className="space-y-4">
                          <div id="portal-qr-reader" ref={scannerContainerRef} className="mx-auto max-w-sm rounded-lg overflow-hidden" />
                          <div className="text-center">
                            <p className="text-sm text-muted-foreground mb-3">Point your camera at the QR code</p>
                            <Button variant="outline" size="sm" onClick={stopScanner} data-testid="button-stop-scanner">
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-6">
                          <div className="mx-auto mb-6 w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
                            <Camera className="w-10 h-10 text-primary" />
                          </div>
                          <p className="text-muted-foreground mb-6">
                            Tap the button below to open your camera and scan the attendance QR code.
                          </p>
                          <Button onClick={startScanner} size="lg" data-testid="button-open-scanner">
                            <Camera className="w-5 h-5 mr-2" />
                            Open Camera
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Overview Tab */}
                <TabsContent value="overview">
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {/* Student Profile Card */}
                    <Card className="md:col-span-2 lg:col-span-1">
                      <CardHeader>
                        <CardTitle>Student Profile</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center gap-4">
                          <Avatar className="w-16 h-16">
                            <AvatarImage src={currentChild.student.photoUrl || undefined} />
                            <AvatarFallback className="text-xl">
                              {currentChild.student.firstName[0]}{currentChild.student.lastName[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <h3 className="text-xl font-semibold">
                              {currentChild.student.firstName} {currentChild.student.lastName}
                            </h3>
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <span>Belt:</span>
                              <BeltBadge color={currentChild.student.beltColor || '#808080'} stripe={(currentChild.student as any).beltStripe} stripeCount={currentChild.student.stripeCount || 0} className="px-3 py-0.5">
                                {currentChild.student.rank || 'Not assigned'}
                              </BeltBadge>
                            </div>
                            <Badge variant={currentChild.student.status === 'active' ? 'default' : 'secondary'}>
                              {currentChild.student.status || 'active'}
                            </Badge>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Attendance Summary Card */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Calendar className="w-5 h-5" />
                          Attendance
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {(() => {
                          const stats = getAttendanceStats(currentChild.attendance);
                          return (
                            <div className="space-y-4">
                              <div className="text-4xl font-bold text-primary">{stats.rate}%</div>
                              <p className="text-muted-foreground">Attendance Rate</p>
                              <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                  <span className="text-green-500 font-medium">{stats.present}</span>
                                  <span className="text-muted-foreground"> Present</span>
                                </div>
                                <div>
                                  <span className="text-red-500 font-medium">{stats.absent}</span>
                                  <span className="text-muted-foreground"> Absent</span>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </CardContent>
                    </Card>

                    {/* Awards Summary Card */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Award className="w-5 h-5" />
                          Awards
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-4xl font-bold text-amber-500">
                          {getTotalPoints(currentChild.awards)}
                        </div>
                        <p className="text-muted-foreground">Total Points Earned</p>
                        <p className="text-sm text-muted-foreground mt-2">
                          {currentChild.awards.length} awards received
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Recent Announcements */}
                  {announcements.length > 0 && (
                    <Card className="mt-6">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Megaphone className="w-5 h-5" />
                          Recent Announcements
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          {announcements.slice(0, 3).map((announcement) => {
                            const priorityConfig = getPriorityConfig(announcement.priority);
                            const PriorityIcon = priorityConfig.icon;
                            return (
                              <div key={announcement.id} className="border-b last:border-0 pb-4 last:pb-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <PriorityIcon className={`w-4 h-4 ${priorityConfig.color}`} />
                                  <h4 className="font-medium">{announcement.title}</h4>
                                </div>
                                <p className="text-sm text-muted-foreground line-clamp-2">
                                  {announcement.content}
                                </p>
                                {announcement.linkUrl && (
                                  <a
                                    href={announcement.linkUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 mt-1 text-sm text-primary hover:underline"
                                  >
                                    <ExternalLinkIcon className="w-3 h-3" />
                                    {announcement.linkText || 'Learn More'}
                                  </a>
                                )}
                                <p className="text-xs text-muted-foreground mt-1">
                                  {formatDate(announcement.publishedAt)}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* External Links */}
                  {externalLinks.length > 0 && (
                    <Card className="mt-6">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <LinkIcon className="w-5 h-5" />
                          Useful Links
                        </CardTitle>
                        <CardDescription>Quick links provided by your school</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {externalLinks.map((link) => (
                            <a
                              key={link.id}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent/50 transition-colors"
                              data-testid={`link-external-${link.id}`}
                            >
                              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                                <ExternalLinkIcon className="w-5 h-5 text-primary" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="font-medium text-sm truncate">{link.name}</div>
                                {link.description && (
                                  <div className="text-xs text-muted-foreground truncate">{link.description}</div>
                                )}
                              </div>
                              <ExternalLinkIcon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                            </a>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </TabsContent>

                {/* Attendance Tab */}
                <TabsContent value="attendance">
                  <Card>
                    <CardHeader>
                      <CardTitle>Attendance History</CardTitle>
                      <CardDescription>Recent attendance records for {currentChild.student.firstName}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {currentChild.attendance.length === 0 ? (
                        <p className="text-center py-8 text-muted-foreground">No attendance records yet</p>
                      ) : (
                        <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Date</TableHead>
                              <TableHead>Class</TableHead>
                              <TableHead>Status</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {currentChild.attendance.map((record) => (
                              <TableRow key={record.id}>
                                <TableCell>{formatDate(record.date)}</TableCell>
                                <TableCell>{record.className || '-'}</TableCell>
                                <TableCell>
                                  {record.status === 'present' ? (
                                    <Badge variant="default" className="bg-green-500">
                                      <CheckCircle className="w-3 h-3 mr-1" />
                                      Present
                                    </Badge>
                                  ) : (
                                    <Badge variant="destructive">
                                      <XCircle className="w-3 h-3 mr-1" />
                                      Absent
                                    </Badge>
                                  )}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Awards Tab */}
                <TabsContent value="awards">
                  <Card>
                    <CardHeader>
                      <CardTitle>Awards & Points</CardTitle>
                      <CardDescription>Points and awards earned by {currentChild.student.firstName}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {currentChild.awards.length === 0 ? (
                        <p className="text-center py-8 text-muted-foreground">No awards yet</p>
                      ) : (
                        <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Date</TableHead>
                              <TableHead>Award</TableHead>
                              <TableHead>Points</TableHead>
                              <TableHead className="hidden sm:table-cell">Note</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {currentChild.awards.map((award) => (
                              <TableRow key={award.id}>
                                <TableCell>{formatDate(award.awardedAt)}</TableCell>
                                <TableCell className="font-medium">{award.awardTypeName}</TableCell>
                                <TableCell>
                                  <Badge variant="secondary">+{award.pointsAwarded}</Badge>
                                </TableCell>
                                <TableCell className="text-muted-foreground hidden sm:table-cell">
                                  {award.note || '-'}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Announcements Tab */}
                <TabsContent value="announcements">
                  <Card>
                    <CardHeader>
                      <CardTitle>School Announcements</CardTitle>
                      <CardDescription>Important updates from the school</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {announcements.length === 0 ? (
                        <p className="text-center py-8 text-muted-foreground">No announcements</p>
                      ) : (
                        <div className="space-y-6">
                          {announcements.map((announcement) => {
                            const priorityConfig = getPriorityConfig(announcement.priority);
                            const PriorityIcon = priorityConfig.icon;
                            return (
                              <div key={announcement.id} className="border rounded-lg p-4">
                                <div className="flex items-center gap-2 mb-2">
                                  <PriorityIcon className={`w-5 h-5 ${priorityConfig.color}`} />
                                  <h3 className="text-lg font-semibold">{announcement.title}</h3>
                                  {announcement.priority === 'urgent' && (
                                    <Badge variant="destructive">Urgent</Badge>
                                  )}
                                  {announcement.priority === 'high' && (
                                    <Badge variant="outline" className="border-amber-500 text-amber-500">
                                      High Priority
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-muted-foreground whitespace-pre-wrap">
                                  {announcement.content}
                                </p>
                                {announcement.linkUrl && (
                                  <a
                                    href={announcement.linkUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-2 mt-3 text-primary hover:underline font-medium"
                                    data-testid={`announcement-link-${announcement.id}`}
                                  >
                                    <ExternalLinkIcon className="w-4 h-4" />
                                    {announcement.linkText || 'Learn More'}
                                  </a>
                                )}
                                <p className="text-xs text-muted-foreground mt-3">
                                  Published: {formatDate(announcement.publishedAt)}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Training Tab */}
                <TabsContent value="training">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <BookOpen className="w-5 h-5" />
                        Training Assignments
                      </CardTitle>
                      <CardDescription>Training materials assigned to {currentChild.student.firstName}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {trainingLoading ? (
                        <div className="flex items-center justify-center py-8">
                          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                        </div>
                      ) : trainingAssignments.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-50" />
                          <p>No training assignments yet</p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {trainingAssignments.map((assignment) => {
                            const title = assignment.customTitle || assignment.trainingItem?.title || 'Training';
                            const description = assignment.customMessage || assignment.trainingItem?.description;
                            const contentType = assignment.trainingItem?.contentType || 'link';
                            const contentUrl = assignment.trainingItem?.contentUrl;
                            
                            return (
                              <div 
                                key={assignment.id} 
                                className={`border rounded-lg p-4 ${assignment.status === 'completed' ? 'bg-muted/30' : ''}`}
                                data-testid={`training-assignment-${assignment.id}`}
                              >
                                <div className="flex items-start justify-between gap-4">
                                  <div className="flex items-start gap-3 flex-1">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                                      assignment.status === 'completed' ? 'bg-green-500/10 text-green-500' : 'bg-primary/10 text-primary'
                                    }`}>
                                      {getContentIcon(contentType)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <h4 className="font-medium">{title}</h4>
                                        {getStatusBadge(assignment.status)}
                                      </div>
                                      {description && (
                                        <p className="text-sm text-muted-foreground mt-1">{description}</p>
                                      )}
                                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                                        {assignment.assignedAt && (
                                          <span>Assigned: {formatDate(assignment.assignedAt)}</span>
                                        )}
                                        {assignment.dueDate && (
                                          <span className="text-amber-600">Due: {formatDate(assignment.dueDate)}</span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 flex-shrink-0">
                                    <Button 
                                      size="sm" 
                                      variant="outline"
                                      onClick={() => {
                                        markTrainingViewed(assignment.id);
                                        if (contentUrl) {
                                          window.open(contentUrl, '_blank');
                                        }
                                      }}
                                      disabled={!contentUrl}
                                      data-testid={`button-view-training-${assignment.id}`}
                                    >
                                      <Download className="w-4 h-4 mr-1" />
                                      Download
                                    </Button>
                                    {assignment.status !== 'completed' && (
                                      <Button 
                                        size="sm"
                                        onClick={() => markTrainingCompleted(assignment.id)}
                                        data-testid={`button-complete-training-${assignment.id}`}
                                      >
                                        <CheckCircle className="w-4 h-4 mr-1" />
                                        Complete
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Leadership Documents Section */}
                  {leadershipDocuments.length > 0 && (
                    <Card className="mt-4">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <FileText className="w-5 h-5" />
                          Training Documents
                        </CardTitle>
                        <CardDescription>
                          Documents and resources for leadership members
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {documentsLoading ? (
                          <div className="flex items-center justify-center py-8">
                            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {leadershipDocuments.map((doc) => (
                              <div
                                key={doc.id}
                                className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50"
                                data-testid={`document-${doc.id}`}
                              >
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                                    {getDocumentIcon(doc.fileType)}
                                  </div>
                                  <div>
                                    <h4 className="font-medium">{doc.title}</h4>
                                    {doc.description && (
                                      <p className="text-sm text-muted-foreground">{doc.description}</p>
                                    )}
                                    <p className="text-xs text-muted-foreground">
                                      {doc.fileName} {doc.fileSize && `• ${formatFileSize(doc.fileSize)}`}
                                    </p>
                                  </div>
                                </div>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleDocumentDownload(doc.id, doc.fileName)}
                                  data-testid={`button-download-doc-${doc.id}`}
                                >
                                  <Download className="w-4 h-4 mr-1" />
                                  Download
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </TabsContent>

                {/* Uploads Tab */}
                <TabsContent value="uploads">
                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="flex items-center gap-2">
                            <Upload className="w-5 h-5" />
                            My Uploads
                          </CardTitle>
                          <CardDescription>
                            Upload documents, videos, and pictures to share with your school
                          </CardDescription>
                        </div>
                        <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
                          <DialogTrigger asChild>
                            <Button data-testid="button-new-upload">
                              <Plus className="w-4 h-4 mr-2" />
                              Upload File
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-[95vw] sm:max-w-lg">
                            <DialogHeader>
                              <DialogTitle>Upload File</DialogTitle>
                              <DialogDescription>
                                Upload a document, video, or picture to share with your school.
                              </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4 py-4">
                              <div className="space-y-2">
                                <Label htmlFor="upload-title">Title *</Label>
                                <Input
                                  id="upload-title"
                                  value={uploadTitle}
                                  onChange={(e) => setUploadTitle(e.target.value)}
                                  placeholder="Enter a title for your upload"
                                  data-testid="input-upload-title"
                                />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="upload-category">Category *</Label>
                                <Select value={uploadCategory} onValueChange={(v: 'document' | 'video' | 'picture') => setUploadCategory(v)}>
                                  <SelectTrigger data-testid="select-upload-category">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="document">Document</SelectItem>
                                    <SelectItem value="video">Video</SelectItem>
                                    <SelectItem value="picture">Picture</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="upload-description">Description (optional)</Label>
                                <Textarea
                                  id="upload-description"
                                  value={uploadDescription}
                                  onChange={(e) => setUploadDescription(e.target.value)}
                                  placeholder="Add a description..."
                                  rows={3}
                                  data-testid="input-upload-description"
                                />
                              </div>
                              <div className="space-y-2">
                                <Label>File *</Label>
                                <input
                                  ref={fileInputRef}
                                  type="file"
                                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                                  className="hidden"
                                  data-testid="input-upload-file"
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="w-full"
                                  onClick={() => fileInputRef.current?.click()}
                                  data-testid="button-select-file"
                                >
                                  <Upload className="w-4 h-4 mr-2" />
                                  {uploadFile ? 'Change File' : 'Select File'}
                                </Button>
                                {uploadFile && (
                                  <p className="text-sm text-muted-foreground">
                                    Selected: {uploadFile.name} ({formatFileSize(uploadFile.size)})
                                  </p>
                                )}
                              </div>
                            </div>
                            <DialogFooter>
                              <Button
                                variant="outline"
                                onClick={() => setUploadDialogOpen(false)}
                                disabled={isUploading}
                              >
                                Cancel
                              </Button>
                              <Button
                                onClick={handleFileUpload}
                                disabled={!uploadFile || !uploadTitle || isUploading}
                                data-testid="button-submit-upload"
                              >
                                {isUploading ? (
                                  <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Uploading...
                                  </>
                                ) : (
                                  <>
                                    <Upload className="w-4 h-4 mr-2" />
                                    Upload
                                  </>
                                )}
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {uploadsLoading ? (
                        <div className="text-center py-8">
                          <Loader2 className="w-8 h-8 mx-auto mb-4 animate-spin text-muted-foreground" />
                          <p className="text-muted-foreground">Loading uploads...</p>
                        </div>
                      ) : studentUploads.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Upload className="w-12 h-12 mx-auto mb-4 opacity-50" />
                          <p>No uploads yet</p>
                          <p className="text-sm mt-2">Click "Upload File" to add your first upload</p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {studentUploads.map((upload) => (
                            <div
                              key={upload.id}
                              className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50"
                              data-testid={`upload-${upload.id}`}
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                                  {getUploadCategoryIcon(upload.category)}
                                </div>
                                <div>
                                  <h4 className="font-medium">{upload.title}</h4>
                                  {upload.description && (
                                    <p className="text-sm text-muted-foreground">{upload.description}</p>
                                  )}
                                  <p className="text-xs text-muted-foreground">
                                    {upload.fileName} {upload.fileSize && `• ${formatFileSize(upload.fileSize)}`}
                                    {upload.createdAt && ` • ${formatDate(upload.createdAt)}`}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleDownloadUpload(upload.id, upload.fileName)}
                                  data-testid={`button-download-upload-${upload.id}`}
                                >
                                  <Download className="w-4 h-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleDeleteUpload(upload.id)}
                                  className="text-destructive hover:text-destructive"
                                  data-testid={`button-delete-upload-${upload.id}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Badges Tab */}
                <TabsContent value="badges">
                  <div className="space-y-6">
                    {/* Earned Badges */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Medal className="w-5 h-5 text-yellow-500" />
                          My Earned Badges
                        </CardTitle>
                        <CardDescription>
                          Badges you've earned through your achievements
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {badgesLoading ? (
                          <div className="flex items-center justify-center py-8">
                            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                          </div>
                        ) : studentBadges.length === 0 ? (
                          <div className="text-center py-8 text-muted-foreground">
                            <Medal className="w-12 h-12 mx-auto mb-4 opacity-50" />
                            <p>No badges earned yet</p>
                            <p className="text-sm mt-2">Keep training to earn your first badge!</p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                            {studentBadges.map((badge) => (
                              <div
                                key={badge.id}
                                className="flex flex-col items-center p-4 rounded-lg border bg-gradient-to-b from-background to-muted/30 hover:shadow-md transition-shadow"
                                data-testid={`badge-earned-${badge.id}`}
                              >
                                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-yellow-400/20 to-amber-600/20 flex items-center justify-center mb-3">
                                  {getBadgeIcon(badge.iconName, badge.iconColor, "w-8 h-8")}
                                </div>
                                <h4 className="font-medium text-center text-sm">{badge.badgeName}</h4>
                                {badge.description && (
                                  <p className="text-xs text-muted-foreground text-center mt-1">{badge.description}</p>
                                )}
                                <div className="flex items-center gap-1 mt-2">
                                  <Star className="w-3 h-3 text-yellow-500" />
                                  <span className="text-xs font-medium">{badge.pointsValue} pts</span>
                                </div>
                                <p className="text-xs text-muted-foreground mt-1">
                                  Earned: {formatDate(badge.earnedAt)}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* Available Badges to Earn */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Target className="w-5 h-5" />
                          Badges to Earn
                        </CardTitle>
                        <CardDescription>
                          Keep training to unlock these achievements
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {badgesLoading ? (
                          <div className="flex items-center justify-center py-8">
                            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                            {availableBadges.filter(b => !b.earned).map((badge) => (
                              <div
                                key={badge.id}
                                className="flex flex-col items-center p-4 rounded-lg border border-dashed opacity-60 hover:opacity-100 transition-opacity"
                                data-testid={`badge-available-${badge.id}`}
                              >
                                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-3">
                                  {getBadgeIcon(badge.iconName || 'award', badge.iconColor || '#9CA3AF', "w-8 h-8")}
                                </div>
                                <h4 className="font-medium text-center text-sm">{badge.name}</h4>
                                {badge.criteria && (
                                  <p className="text-xs text-muted-foreground text-center mt-1">{badge.criteria}</p>
                                )}
                                {badge.pointsValue && badge.pointsValue > 0 && (
                                  <div className="flex items-center gap-1 mt-2">
                                    <Star className="w-3 h-3 text-muted-foreground" />
                                    <span className="text-xs text-muted-foreground">{badge.pointsValue} pts</span>
                                  </div>
                                )}
                              </div>
                            ))}
                            {availableBadges.filter(b => !b.earned).length === 0 && (
                              <div className="col-span-full text-center py-8 text-muted-foreground">
                                <Trophy className="w-12 h-12 mx-auto mb-4 opacity-50" />
                                <p>You've earned all available badges!</p>
                                <p className="text-sm mt-2">Amazing work, champion!</p>
                              </div>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                {/* Leaderboard Tab */}
                <TabsContent value="leaderboard">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Trophy className="w-5 h-5 text-yellow-500" />
                        School Leaderboard
                      </CardTitle>
                      <CardDescription>
                        See how you rank against other students
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      {leaderboardLoading ? (
                        <div className="flex items-center justify-center py-8">
                          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                        </div>
                      ) : leaderboard.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Trophy className="w-12 h-12 mx-auto mb-4 opacity-50" />
                          <p>No leaderboard data yet</p>
                          <p className="text-sm mt-2">Start earning points to see the rankings!</p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {leaderboard.map((entry) => (
                            <div
                              key={entry.studentId}
                              className={`flex items-center gap-4 p-4 rounded-lg border ${
                                entry.isCurrentStudent 
                                  ? 'bg-primary/5 border-primary/30 ring-2 ring-primary/20' 
                                  : 'hover:bg-muted/50'
                              }`}
                              data-testid={`leaderboard-entry-${entry.studentId}`}
                            >
                              <div className="w-10 flex items-center justify-center">
                                {getRankMedal(entry.rank)}
                              </div>
                              <Avatar className="w-10 h-10">
                                <AvatarImage src={entry.photoUrl || undefined} />
                                <AvatarFallback className="text-sm">
                                  {entry.studentName.split(' ').map(n => n[0]).join('')}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1 min-w-0">
                                <h4 className={`font-medium truncate ${entry.isCurrentStudent ? 'text-primary' : ''}`}>
                                  {entry.studentName}
                                  {entry.isCurrentStudent && <span className="ml-2 text-xs">(You)</span>}
                                </h4>
                                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                                  <span className="flex items-center gap-1">
                                    <Star className="w-3 h-3 text-yellow-500" />
                                    {entry.totalPoints} pts
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <Medal className="w-3 h-3" />
                                    {entry.badgeCount} badges
                                  </span>
                                </div>
                              </div>
                              {entry.rank <= 3 && (
                                <div className={`px-3 py-1 rounded-full text-xs font-medium ${
                                  entry.rank === 1 ? 'bg-yellow-100 text-yellow-800' :
                                  entry.rank === 2 ? 'bg-gray-100 text-gray-800' :
                                  'bg-amber-100 text-amber-800'
                                }`}>
                                  {entry.rank === 1 ? '1st' : entry.rank === 2 ? '2nd' : '3rd'}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
                <TabsContent value="bookings">
                  <BookingsTab studentId={selectedChild!} token={token} />
                </TabsContent>
                <TabsContent value="calendar">
                  <ParentCalendarTab token={token} />
                </TabsContent>
              </Tabs>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function BookingsTab({ studentId, token }: { studentId: string; token: string }) {
  const [view, setView] = useState<"browse" | "mybookings">("browse");
  const [bookableClasses, setBookableClasses] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [myBookings, setMyBookings] = useState<any>({ bookings: [], waitlist: [] });
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const { toast } = useToast();
  const headers = { 'Authorization': `Bearer ${token}` };

  useEffect(() => {
    loadBookableClasses();
    loadMyBookings();
  }, [studentId]);

  const loadBookableClasses = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/parent-portal/bookable-classes/${studentId}`, { headers });
      if (res.ok) setBookableClasses(await res.json());
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const loadSessions = async (classId: string) => {
    setSelectedClassId(classId);
    setLoading(true);
    try {
      const res = await fetch(`/api/parent-portal/class-sessions/${studentId}/${classId}`, { headers });
      if (res.ok) setSessions(await res.json());
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const loadMyBookings = async () => {
    try {
      const res = await fetch(`/api/parent-portal/my-bookings/${studentId}`, { headers });
      if (res.ok) setMyBookings(await res.json());
    } catch (e) { console.error(e); }
  };

  const handleBook = async (sessionInstanceId: string) => {
    setActionLoading(sessionInstanceId);
    try {
      const res = await fetch(`/api/parent-portal/bookings/${studentId}`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ sessionInstanceId }),
      });
      const data = await res.json();
      if (res.ok) {
        toast({ title: "Booked!", description: "Session booked successfully." });
        if (selectedClassId) loadSessions(selectedClassId);
        loadMyBookings();
      } else {
        toast({ title: "Cannot Book", description: data.message, variant: "destructive" });
      }
    } catch (e) {
      toast({ title: "Error", description: "Failed to book session", variant: "destructive" });
    }
    setActionLoading(null);
  };

  const handleCancel = async (bookingId: string) => {
    setActionLoading(bookingId);
    try {
      const res = await fetch(`/api/parent-portal/bookings/${studentId}/${bookingId}`, {
        method: "DELETE",
        headers,
      });
      const data = await res.json();
      if (res.ok) {
        toast({ title: "Cancelled", description: "Booking cancelled successfully." });
        if (selectedClassId) loadSessions(selectedClassId);
        loadMyBookings();
      } else {
        toast({ title: "Cannot Cancel", description: data.message, variant: "destructive" });
      }
    } catch (e) {
      toast({ title: "Error", description: "Failed to cancel", variant: "destructive" });
    }
    setActionLoading(null);
  };

  const handleJoinWaitlist = async (sessionInstanceId: string) => {
    setActionLoading(`wl-${sessionInstanceId}`);
    try {
      const res = await fetch(`/api/parent-portal/waitlist/${studentId}`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ sessionInstanceId }),
      });
      const data = await res.json();
      if (res.ok) {
        toast({ title: "Waitlisted", description: `Added to waitlist at position ${data.position}.` });
        if (selectedClassId) loadSessions(selectedClassId);
        loadMyBookings();
      } else {
        toast({ title: "Cannot Join", description: data.message, variant: "destructive" });
      }
    } catch (e) {
      toast({ title: "Error", description: "Failed to join waitlist", variant: "destructive" });
    }
    setActionLoading(null);
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarCheck className="w-5 h-5" />
          Class Bookings
        </CardTitle>
        <CardDescription>Book into upcoming sessions and manage your bookings</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex gap-2 mb-6">
          <Button variant={view === "browse" ? "default" : "outline"} size="sm" onClick={() => setView("browse")} data-testid="btn-browse-sessions">
            Browse Sessions
          </Button>
          <Button variant={view === "mybookings" ? "default" : "outline"} size="sm" onClick={() => setView("mybookings")} data-testid="btn-my-bookings">
            My Bookings
            {myBookings.bookings.filter((b: any) => b.status === 'booked').length > 0 && (
              <Badge variant="secondary" className="ml-2">{myBookings.bookings.filter((b: any) => b.status === 'booked').length}</Badge>
            )}
          </Button>
        </div>

        {view === "browse" && (
          <div className="space-y-4">
            {loading && !selectedClassId ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : bookableClasses.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <CalendarCheck className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No bookable classes available</p>
                <p className="text-sm mt-2">Classes with online booking enabled will appear here</p>
              </div>
            ) : !selectedClassId ? (
              <div className="grid gap-3">
                {bookableClasses.map((cls: any) => (
                  <button
                    key={cls.id}
                    onClick={() => loadSessions(cls.id)}
                    className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 transition-colors text-left w-full"
                    data-testid={`bookable-class-${cls.id}`}
                  >
                    <div>
                      <h4 className="font-medium">{cls.name}</h4>
                      <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1">
                        <span>{cls.day} {cls.time}</span>
                        {cls.instructor && <span>{cls.instructor}</span>}
                        {cls.location && <span>{cls.location}</span>}
                      </div>
                    </div>
                    <Badge variant="outline">{cls.duration || 60} min</Badge>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <Button variant="ghost" size="sm" onClick={() => { setSelectedClassId(null); setSessions([]); }} data-testid="btn-back-classes">
                  ← Back to Classes
                </Button>
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : sessions.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Clock className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No upcoming sessions available for booking</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {sessions.map((session: any) => (
                      <div key={session.id} className="flex items-center justify-between p-4 rounded-lg border" data-testid={`session-${session.id}`}>
                        <div>
                          <h4 className="font-medium">{session.className}</h4>
                          <div className="text-sm text-muted-foreground">
                            {formatDate(session.sessionDate)} &middot; {session.startTime} - {session.endTime}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant={session.isFull ? "destructive" : "secondary"}>
                              {session.spacesLeft} / {session.capacity} spaces
                            </Badge>
                            {session.instructor && <span className="text-xs text-muted-foreground">{session.instructor}</span>}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {session.studentBooked ? (
                            <Badge variant="default" className="bg-green-600">
                              <CheckCircle className="w-3 h-3 mr-1" /> Booked
                            </Badge>
                          ) : session.studentWaitlisted ? (
                            <Badge variant="outline">
                              <Clock className="w-3 h-3 mr-1" /> Waitlisted #{session.waitlistPosition}
                            </Badge>
                          ) : session.isFull ? (
                            session.allowWaitlist ? (
                              <Button size="sm" variant="outline" disabled={actionLoading === `wl-${session.id}`} onClick={() => handleJoinWaitlist(session.id)} data-testid={`btn-waitlist-${session.id}`}>
                                {actionLoading === `wl-${session.id}` ? <Loader2 className="w-4 h-4 animate-spin" /> : "Join Waitlist"}
                              </Button>
                            ) : (
                              <Badge variant="destructive">Full</Badge>
                            )
                          ) : (
                            <Button size="sm" disabled={actionLoading === session.id} onClick={() => handleBook(session.id)} data-testid={`btn-book-${session.id}`}>
                              {actionLoading === session.id ? <Loader2 className="w-4 h-4 animate-spin" /> : "Book"}
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {view === "mybookings" && (
          <div className="space-y-6">
            <div>
              <h3 className="font-semibold text-sm uppercase text-muted-foreground mb-3">Upcoming Bookings</h3>
              {myBookings.bookings.filter((b: any) => b.status === 'booked').length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">No upcoming bookings</p>
              ) : (
                <div className="space-y-3">
                  {myBookings.bookings.filter((b: any) => b.status === 'booked').map((booking: any) => (
                    <div key={booking.id} className="flex items-center justify-between p-4 rounded-lg border" data-testid={`my-booking-${booking.id}`}>
                      <div>
                        <h4 className="font-medium">{booking.className || 'Class'}</h4>
                        <div className="text-sm text-muted-foreground">
                          {booking.session ? formatDate(booking.session.sessionDate) : ''} &middot; {booking.session?.startTime} - {booking.session?.endTime}
                        </div>
                        {booking.instructor && <span className="text-xs text-muted-foreground">{booking.instructor}</span>}
                      </div>
                      <Button size="sm" variant="destructive" disabled={actionLoading === booking.id} onClick={() => handleCancel(booking.id)} data-testid={`btn-cancel-${booking.id}`}>
                        {actionLoading === booking.id ? <Loader2 className="w-4 h-4 animate-spin" /> : "Cancel"}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {myBookings.waitlist.length > 0 && (
              <div>
                <h3 className="font-semibold text-sm uppercase text-muted-foreground mb-3">Waitlisted</h3>
                <div className="space-y-3">
                  {myBookings.waitlist.map((entry: any) => (
                    <div key={entry.id} className="flex items-center justify-between p-4 rounded-lg border" data-testid={`my-waitlist-${entry.id}`}>
                      <div>
                        <h4 className="font-medium">{entry.className || 'Class'}</h4>
                        <div className="text-sm text-muted-foreground">
                          {entry.session ? formatDate(entry.session.sessionDate) : ''} &middot; {entry.session?.startTime} - {entry.session?.endTime}
                        </div>
                      </div>
                      <Badge variant="outline">
                        <Clock className="w-3 h-3 mr-1" /> Position #{entry.position}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {myBookings.bookings.filter((b: any) => b.status === 'cancelled').length > 0 && (
              <div>
                <h3 className="font-semibold text-sm uppercase text-muted-foreground mb-3">Past / Cancelled</h3>
                <div className="space-y-2">
                  {myBookings.bookings.filter((b: any) => b.status === 'cancelled').map((booking: any) => (
                    <div key={booking.id} className="flex items-center justify-between p-3 rounded-lg border opacity-60" data-testid={`cancelled-booking-${booking.id}`}>
                      <div>
                        <h4 className="font-medium text-sm">{booking.className || 'Class'}</h4>
                        <div className="text-xs text-muted-foreground">
                          {booking.session ? formatDate(booking.session.sessionDate) : ''}
                        </div>
                      </div>
                      <Badge variant="outline" className="text-xs">Cancelled</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function ParentPortal() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState<ParentUser | null>(null);

  // Set browser tab title and PWA manifest for Student Portal
  useEffect(() => {
    document.title = "Student Portal - Budo Attendance";
    
    // Update manifest link for Student Portal PWA
    const existingManifest = document.querySelector('link[rel="manifest"]');
    const originalHref = existingManifest?.getAttribute('href') || '/manifest.json';
    
    if (existingManifest) {
      existingManifest.setAttribute('href', '/manifest-student-portal.json');
    } else {
      const manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      manifestLink.href = '/manifest-student-portal.json';
      document.head.appendChild(manifestLink);
    }
    
    // Update theme color for Student Portal
    let themeColor = document.querySelector('meta[name="theme-color"]');
    const originalThemeColor = themeColor?.getAttribute('content') || '#dc2626';
    if (themeColor) {
      themeColor.setAttribute('content', '#b5651d');
    }
    
    // Update apple-touch-icon
    let appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
    const originalAppleIcon = appleIcon?.getAttribute('href');
    if (appleIcon) {
      appleIcon.setAttribute('href', '/student-portal-icon.png');
    } else {
      const newAppleIcon = document.createElement('link');
      newAppleIcon.rel = 'apple-touch-icon';
      newAppleIcon.href = '/student-portal-icon.png';
      document.head.appendChild(newAppleIcon);
    }
    
    return () => {
      document.title = "Budo Attendance";
      const manifest = document.querySelector('link[rel="manifest"]');
      if (manifest) {
        manifest.setAttribute('href', originalHref);
      }
      if (themeColor) {
        themeColor.setAttribute('content', originalThemeColor);
      }
      if (appleIcon && originalAppleIcon) {
        appleIcon.setAttribute('href', originalAppleIcon);
      }
    };
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('parentToken');
    const storedUser = localStorage.getItem('parentUser');
    if (token && storedUser) {
      try {
        setUser(JSON.parse(storedUser));
        setIsLoggedIn(true);
      } catch (e) {
        localStorage.removeItem('parentToken');
        localStorage.removeItem('parentUser');
      }
    }
  }, []);

  const handleLogin = (data: any) => {
    setUser({
      id: data.parent.id,
      email: data.parent.email,
      firstName: data.parent.firstName,
      lastName: data.parent.lastName,
      schoolId: data.schoolId,
    });
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('parentToken');
    localStorage.removeItem('parentUser');
    setUser(null);
    setIsLoggedIn(false);
  };

  if (!isLoggedIn || !user) {
    return <ParentLogin onLogin={handleLogin} />;
  }

  return <ParentDashboard user={user} onLogout={handleLogout} />;
}

const CAL_DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const CAL_SHORT_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const CAL_MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function calGetMonday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function calFormatDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function calGetGrid(year: number, month: number): Date[][] {
  const first = new Date(year, month, 1);
  let startDow = first.getDay();
  startDow = startDow === 0 ? 6 : startDow - 1;
  const grid: Date[][] = [];
  let week: Date[] = [];
  for (let i = 0; i < startDow; i++) week.push(new Date(year, month, -(startDow - 1 - i)));
  const d = new Date(year, month, 1);
  while (d.getMonth() === month) {
    if (week.length === 7) { grid.push(week); week = []; }
    week.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  let next = 1;
  while (week.length < 7) week.push(new Date(year, month + 1, next++));
  grid.push(week);
  return grid;
}

type CalEvent = {
  id: string; title: string; type: "class" | "grading";
  time?: string; duration?: number; instructor?: string;
  location?: string; level?: string; classType?: string; status?: string;
};

function ParentCalendarTab({ token }: { token: string }) {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [viewMode, setViewMode] = useState<"month"|"week">("month");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [weekStart, setWeekStart] = useState(calGetMonday(today));
  const [calData, setCalData] = useState<{ classes: any[]; gradingSessions: any[] }>({ classes: [], gradingSessions: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/parent-portal/calendar", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(data => setCalData(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, CalEvent[]> = {};
    const add = (k: string, e: CalEvent) => { if (!map[k]) map[k] = []; map[k].push(e); };

    const startRange = viewMode === "month" ? new Date(year, month - 1, 1) : new Date(weekStart);
    const endRange = viewMode === "month" ? new Date(year, month + 2, 0) : (() => { const d = new Date(weekStart); d.setDate(d.getDate() + 7); return d; })();

    for (const cls of calData.classes) {
      if (cls.recurrence !== "weekly" && cls.recurrence !== "one_off") continue;
      const dayIndex = CAL_DAY_NAMES.indexOf(cls.day);
      if (dayIndex === -1) continue;
      const cursor = new Date(startRange);
      const targetDow = dayIndex === 6 ? 0 : dayIndex + 1;
      let diff = targetDow - cursor.getDay();
      if (diff < 0) diff += 7;
      cursor.setDate(cursor.getDate() + diff);
      if (cls.recurrence === "one_off") {
        const dk = calFormatDateKey(cursor);
        add(dk, { id: `c-${cls.id}-${dk}`, title: cls.name, type: "class", time: cls.time, duration: cls.duration, instructor: cls.instructor, location: cls.location, level: cls.level, classType: cls.classType });
      } else {
        while (cursor <= endRange) {
          const dk = calFormatDateKey(cursor);
          add(dk, { id: `c-${cls.id}-${dk}`, title: cls.name, type: "class", time: cls.time, duration: cls.duration, instructor: cls.instructor, location: cls.location, level: cls.level, classType: cls.classType });
          cursor.setDate(cursor.getDate() + 7);
        }
      }
    }

    for (const gs of calData.gradingSessions) {
      if (gs.date) add(gs.date, { id: `g-${gs.id}`, title: gs.name, type: "grading", status: gs.status });
    }

    for (const k of Object.keys(map)) {
      map[k].sort((a, b) => (a.time || "").localeCompare(b.time || ""));
    }
    return map;
  }, [calData, year, month, viewMode, weekStart]);

  const grid = calGetGrid(year, month);
  const todayKey = calFormatDateKey(today);

  const weekDays = useMemo(() => {
    const days: Date[] = [];
    for (let i = 0; i < 7; i++) { const d = new Date(weekStart); d.setDate(d.getDate() + i); days.push(d); }
    return days;
  }, [weekStart]);

  const navigateMonth = (delta: number) => {
    let nm = month + delta, ny = year;
    if (nm < 0) { nm = 11; ny--; }
    if (nm > 11) { nm = 0; ny++; }
    setMonth(nm); setYear(ny); setSelectedDate(null);
  };

  const navigateWeek = (delta: number) => {
    const ns = new Date(weekStart);
    ns.setDate(ns.getDate() + delta * 7);
    setWeekStart(ns); setSelectedDate(null);
  };

  const selectedEvents = selectedDate ? (eventsByDate[selectedDate] || []) : [];
  const selectedDateObj = selectedDate ? new Date(selectedDate + "T00:00:00") : null;

  if (loading) return <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div>;

  return (
    <div className="space-y-4" data-testid="parent-calendar-tab">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => {
            const now = new Date();
            setYear(now.getFullYear()); setMonth(now.getMonth());
            setWeekStart(calGetMonday(now)); setSelectedDate(calFormatDateKey(now));
          }} data-testid="button-portal-today">Today</Button>
          <Select value={viewMode} onValueChange={(v) => {
            const mode = v as "month"|"week";
            if (mode === "week") {
              const target = selectedDate ? new Date(selectedDate + "T00:00:00") : new Date(year, month, 1);
              setWeekStart(calGetMonday(target));
            }
            setViewMode(mode);
          }}>
            <SelectTrigger className="w-[100px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="month">Month</SelectItem>
              <SelectItem value="week">Week</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="icon" onClick={() => viewMode === "month" ? navigateMonth(-1) : navigateWeek(-1)} data-testid="button-portal-prev">
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <CardTitle className="text-base">
              {viewMode === "month" ? `${CAL_MONTHS[month]} ${year}` : (() => {
                const end = new Date(weekStart); end.setDate(end.getDate() + 6);
                return `${weekStart.getDate()} ${CAL_MONTHS[weekStart.getMonth()].slice(0,3)} — ${end.getDate()} ${CAL_MONTHS[end.getMonth()].slice(0,3)} ${end.getFullYear()}`;
              })()}
            </CardTitle>
            <Button variant="ghost" size="icon" onClick={() => viewMode === "month" ? navigateMonth(1) : navigateWeek(1)} data-testid="button-portal-next">
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-2">
          {viewMode === "month" ? (
            <div className="grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden overflow-x-auto">
              {CAL_SHORT_DAYS.map(d => (
                <div key={d} className="bg-muted px-1 py-1.5 text-center text-xs font-medium text-muted-foreground">{d}</div>
              ))}
              {grid.flat().map(date => {
                const dk = calFormatDateKey(date);
                const isToday = dk === todayKey;
                const isSelected = dk === selectedDate;
                const isCurrent = date.getMonth() === month;
                const events = eventsByDate[dk] || [];
                const cc = events.filter(e => e.type === "class").length;
                const gc = events.filter(e => e.type === "grading").length;
                return (
                  <div key={dk} data-testid={`portal-cal-day-${dk}`}
                    className={`bg-background p-1 min-h-[50px] sm:min-h-[60px] cursor-pointer transition-colors hover:bg-accent/50 ${!isCurrent ? "opacity-40" : ""} ${isSelected ? "ring-2 ring-primary ring-inset" : ""}`}
                    onClick={() => setSelectedDate(isSelected ? null : dk)}>
                    <div className={`text-xs font-medium w-5 h-5 flex items-center justify-center rounded-full ${isToday ? "bg-primary text-primary-foreground" : ""}`}>
                      {date.getDate()}
                    </div>
                    <div className="flex gap-0.5 mt-0.5 flex-wrap">
                      {cc > 0 && <span className="w-2 h-2 rounded-full bg-blue-500" title={`${cc} classes`} />}
                      {gc > 0 && <span className="w-2 h-2 rounded-full bg-amber-500" title={`${gc} grading`} />}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden overflow-x-auto">
              {weekDays.map((date, i) => {
                const dk = calFormatDateKey(date);
                const isToday = dk === todayKey;
                const isSelected = dk === selectedDate;
                const events = eventsByDate[dk] || [];
                return (
                  <div key={dk} data-testid={`portal-cal-week-${dk}`}
                    className={`bg-background p-1 sm:p-1.5 min-h-[100px] sm:min-h-[150px] cursor-pointer transition-colors hover:bg-accent/50 ${isSelected ? "ring-2 ring-primary ring-inset" : ""}`}
                    onClick={() => setSelectedDate(isSelected ? null : dk)}>
                    <div className="text-center mb-1">
                      <div className="text-xs text-muted-foreground">{CAL_SHORT_DAYS[i]}</div>
                      <div className={`text-sm font-semibold mx-auto w-6 h-6 flex items-center justify-center rounded-full ${isToday ? "bg-primary text-primary-foreground" : ""}`}>{date.getDate()}</div>
                    </div>
                    <div className="space-y-0.5">
                      {events.map(e => (
                        <div key={e.id} className={`text-xs px-1 py-0.5 rounded truncate ${e.type === "class" ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300" : "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"}`}>
                          {e.time && <span className="font-medium">{e.time} </span>}{e.title}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-blue-100 border border-blue-200 dark:bg-blue-900/30 dark:border-blue-800" />
          Classes
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-amber-100 border border-amber-200 dark:bg-amber-900/30 dark:border-amber-800" />
          Grading Sessions
        </span>
      </div>

      {selectedDate && (
        <Card data-testid="portal-selected-day-detail">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              {selectedDateObj && `${CAL_DAY_NAMES[(selectedDateObj.getDay()+6)%7]}, ${selectedDateObj.getDate()} ${CAL_MONTHS[selectedDateObj.getMonth()]} ${selectedDateObj.getFullYear()}`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {selectedEvents.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No events on this day</p>
            ) : (
              <div className="space-y-2">
                {selectedEvents.map(event => {
                  const isClass = event.type === "class";
                  return (
                    <div key={event.id} className={`p-3 rounded-lg border-l-4 border ${isClass ? "border-l-blue-500 bg-blue-50 dark:bg-blue-900/20" : "border-l-amber-500 bg-amber-50 dark:bg-amber-900/20"}`}>
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className={`text-xs ${isClass ? "border-blue-300 text-blue-700 dark:border-blue-700 dark:text-blue-300" : "border-amber-300 text-amber-700 dark:border-amber-700 dark:text-amber-300"}`}>
                          {isClass ? (event.classType === "workshop" ? "Workshop" : event.classType === "seminar" ? "Seminar" : "Class") : "Grading"}
                        </Badge>
                      </div>
                      <h4 className="font-medium text-sm">{event.title}</h4>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-xs text-muted-foreground">
                        {event.time && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{event.time}{event.duration ? ` (${event.duration} min)` : ""}</span>}
                        {event.instructor && <span className="flex items-center gap-1"><User className="w-3 h-3" />{event.instructor}</span>}
                        {event.location && <span>{event.location}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
