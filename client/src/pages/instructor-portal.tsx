import { useState, useEffect } from "react";
import { Switch, Route, useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Loader2, 
  LogOut, 
  FileText,
  Calendar,
  MessageSquare,
  User,
  AlertTriangle,
  AlertCircle,
  Info,
  Bell,
  School,
  Download,
  Eye,
  Clock,
  Check,
  Key,
  Smartphone,
  X,
  ClipboardList,
  ChevronRight,
  Send
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { format } from "date-fns";

interface InstructorUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  bio: string | null;
  specialties: string[] | null;
  schoolId: string;
}

interface ClassPlan {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  fileName: string | null;
  filePath: string | null;
  content: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

interface InstructorMessage {
  id: string;
  title: string;
  content: string;
  priority: string | null;
  publishedAt: string | null;
  expiresAt: string | null;
  readBy: string[] | null;
}

interface VaultPortalDocument {
  id: string;
  title: string;
  description: string | null;
  categoryName: string | null;
  isPinned: number;
  isRequired: number;
  currentVersion: {
    id: string;
    versionLabel: string;
    fileName: string;
    fileSize: number | null;
    uploadedAt: string | null;
  } | null;
}

interface VaultAcknowledgement {
  id: string;
  documentId: string;
  versionId: string;
  staffEmail: string;
  acknowledgedAt: string;
}

interface SchoolInfo {
  name: string;
  logoUrl?: string | null;
}

function parseTableOptions(options: string | null): { columns: string[]; rowHeaders: string[] } {
  if (!options) return { columns: [], rowHeaders: [] };
  const parts = options.split('|');
  const columns = parts[0].split(',').map(o => o.trim()).filter(Boolean);
  const rowHeaders = parts[1] ? parts[1].split(',').map(o => o.trim()).filter(Boolean) : [];
  return { columns, rowHeaders };
}

const PRIORITY_CONFIG = {
  low: { label: 'Low', icon: Info, color: 'text-muted-foreground' },
  normal: { label: 'Normal', icon: Bell, color: 'text-foreground' },
  high: { label: 'High', icon: AlertCircle, color: 'text-amber-500' },
  urgent: { label: 'Urgent', icon: AlertTriangle, color: 'text-destructive' },
};

function InstructorLogin({ onLogin }: { onLogin: (data: any) => void }) {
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
      const response = await fetch('/api/instructor-portal/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, schoolId }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Login failed');
      }

      const data = await response.json();
      localStorage.setItem('instructorToken', data.token);
      localStorage.setItem('instructorSchoolId', data.schoolId);
      onLogin(data);
    } catch (error: any) {
      toast({
        title: "Login Failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 bg-indigo-600 rounded-full flex items-center justify-center">
              <User className="w-8 h-8 text-white" />
            </div>
          </div>
          <CardTitle className="text-2xl">Instructor Portal</CardTitle>
          <CardDescription>Sign in to access your class plans and messages</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="schoolId">School ID</Label>
              <Input
                id="schoolId"
                placeholder="Enter your school ID"
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                data-testid="input-school-id"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                data-testid="input-email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                data-testid="input-password"
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading} data-testid="button-login">
              {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Sign In
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function InstructorDashboard({ instructor, token, onLogout, onInstall, canInstall }: { 
  instructor: InstructorUser; 
  token: string;
  onLogout: () => void;
  onInstall: () => void;
  canInstall: boolean;
}) {
  const { toast } = useToast();
  const [schoolInfo, setSchoolInfo] = useState<SchoolInfo | null>(null);
  const [classPlans, setClassPlans] = useState<ClassPlan[]>([]);
  const [messages, setMessages] = useState<InstructorMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<ClassPlan | null>(null);
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [vaultDocuments, setVaultDocuments] = useState<VaultPortalDocument[]>([]);
  const [vaultAcks, setVaultAcks] = useState<VaultAcknowledgement[]>([]);
  const [acknowledgingDoc, setAcknowledgingDoc] = useState<string | null>(null);

  const authHeaders = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [schoolRes, plansRes, messagesRes, vaultRes, acksRes] = await Promise.all([
        fetch('/api/instructor-portal/school', { headers: authHeaders }),
        fetch('/api/instructor-portal/class-plans', { headers: authHeaders }),
        fetch('/api/instructor-portal/messages', { headers: authHeaders }),
        fetch('/api/instructor-portal/vault/documents', { headers: authHeaders }),
        fetch('/api/instructor-portal/vault/acknowledgements', { headers: authHeaders }),
      ]);

      if (schoolRes.ok) {
        setSchoolInfo(await schoolRes.json());
      }
      if (plansRes.ok) {
        setClassPlans(await plansRes.json());
      }
      if (messagesRes.ok) {
        setMessages(await messagesRes.json());
      }
      if (vaultRes.ok) {
        setVaultDocuments(await vaultRes.json());
      }
      if (acksRes.ok) {
        setVaultAcks(await acksRes.json());
      }
    } catch (error) {
      console.error("Error loading data:", error);
      toast({
        title: "Error",
        description: "Failed to load data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleMarkMessageRead = async (messageId: string) => {
    try {
      await fetch(`/api/instructor-portal/messages/${messageId}/read`, {
        method: 'POST',
        headers: authHeaders,
      });
      setMessages(prev => prev.map(msg => {
        if (msg.id === messageId) {
          const readBy = msg.readBy || [];
          if (!readBy.includes(instructor.id)) {
            return { ...msg, readBy: [...readBy, instructor.id] };
          }
        }
        return msg;
      }));
    } catch (error) {
      console.error("Error marking message read:", error);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast({
        title: "Error",
        description: "Passwords do not match",
        variant: "destructive",
      });
      return;
    }

    if (passwordForm.newPassword.length < 6) {
      toast({
        title: "Error",
        description: "Password must be at least 6 characters",
        variant: "destructive",
      });
      return;
    }

    setPasswordLoading(true);
    try {
      const response = await fetch('/api/instructor-portal/password', {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to update password');
      }

      toast({
        title: "Success",
        description: "Password updated successfully",
      });
      setShowPasswordDialog(false);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleAcknowledgeDocument = async (doc: VaultPortalDocument) => {
    setAcknowledgingDoc(doc.id);
    try {
      const response = await fetch('/api/instructor-portal/vault/acknowledge', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ documentId: doc.id, versionId: doc.currentVersion?.id || null }),
      });
      if (!response.ok) throw new Error('Failed to acknowledge');
      const ack = await response.json();
      setVaultAcks(prev => [...prev, ack]);
      toast({ title: "Document Accepted", description: `You have accepted "${doc.title}"` });
    } catch {
      toast({ title: "Error", description: "Failed to acknowledge document", variant: "destructive" });
    } finally {
      setAcknowledgingDoc(null);
    }
  };

  const handleDownloadVaultDoc = async (versionId: string) => {
    try {
      const response = await fetch(`/api/instructor-portal/vault/download/${versionId}`, {
        headers: { 'Authorization': `Bearer ${token}` },
        redirect: 'follow',
      });
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = '';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      toast({ title: "Error", description: "Failed to download document", variant: "destructive" });
    }
  };

  const isDocAcknowledged = (docId: string) => vaultAcks.some(a => a.documentId === docId);

  const unreadMessages = messages.filter(msg => !msg.readBy?.includes(instructor.id));
  const unacknowledgedDocs = vaultDocuments.filter(d => !isDocAcknowledged(d.id));

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-3 sm:py-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {schoolInfo?.logoUrl ? (
              <img src={schoolInfo.logoUrl} alt="School logo" className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg object-cover flex-shrink-0" />
            ) : (
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-indigo-600 rounded-lg flex items-center justify-center flex-shrink-0">
                <School className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="font-semibold text-base sm:text-lg truncate">{schoolInfo?.name || 'Instructor Portal'}</h1>
              <p className="text-xs sm:text-sm text-muted-foreground truncate">
                Welcome, {instructor.firstName || instructor.email}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
            {canInstall && (
              <Button 
                variant="default" 
                size="sm" 
                onClick={onInstall}
                className="bg-indigo-600 hover:bg-indigo-700"
                data-testid="button-install-app"
              >
                <Smartphone className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Install App</span>
              </Button>
            )}
            <Dialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" data-testid="button-change-password">
                  <Key className="w-4 h-4 sm:mr-2" />
                  <span className="hidden sm:inline">Change Password</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="w-[95vw] sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Change Password</DialogTitle>
                  <DialogDescription>Enter your current password and choose a new one</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Current Password</Label>
                    <Input
                      type="password"
                      value={passwordForm.currentPassword}
                      onChange={(e) => setPasswordForm(p => ({ ...p, currentPassword: e.target.value }))}
                      data-testid="input-current-password"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>New Password</Label>
                    <Input
                      type="password"
                      value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm(p => ({ ...p, newPassword: e.target.value }))}
                      data-testid="input-new-password"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Confirm New Password</Label>
                    <Input
                      type="password"
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm(p => ({ ...p, confirmPassword: e.target.value }))}
                      data-testid="input-confirm-password"
                    />
                  </div>
                  <DialogFooter>
                    <Button type="submit" disabled={passwordLoading} data-testid="button-save-password">
                      {passwordLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Update Password
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
            <Button variant="ghost" size="sm" onClick={onLogout} data-testid="button-logout">
              <LogOut className="w-4 h-4 sm:mr-2" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-6">
        <Tabs defaultValue="plans" className="space-y-6">
          <TabsList className="w-full sm:w-auto flex">
            <TabsTrigger value="plans" className="gap-1 sm:gap-2 flex-1 sm:flex-initial" data-testid="tab-plans">
              <FileText className="w-4 h-4" />
              <span className="hidden sm:inline">Class Plans</span> ({classPlans.length})
            </TabsTrigger>
            <TabsTrigger value="documents" className="gap-1 sm:gap-2 flex-1 sm:flex-initial" data-testid="tab-documents">
              <FileText className="w-4 h-4" />
              <span className="hidden sm:inline">Documents</span>
              {unacknowledgedDocs.length > 0 && (
                <Badge variant="destructive" className="ml-1">{unacknowledgedDocs.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="messages" className="gap-1 sm:gap-2 flex-1 sm:flex-initial" data-testid="tab-messages">
              <MessageSquare className="w-4 h-4" />
              <span className="hidden sm:inline">Messages</span>
              {unreadMessages.length > 0 && (
                <Badge variant="destructive" className="ml-1">{unreadMessages.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="class-log" className="gap-1 sm:gap-2 flex-1 sm:flex-initial" data-testid="tab-class-log">
              <ClipboardList className="w-4 h-4" />
              <span className="hidden sm:inline">Class Log</span>
            </TabsTrigger>
            <TabsTrigger value="timesheets" className="gap-1 sm:gap-2 flex-1 sm:flex-initial" data-testid="tab-timesheets">
              <Calendar className="w-4 h-4" />
              <span className="hidden sm:inline">Timesheets</span>
            </TabsTrigger>
            <TabsTrigger value="forms" className="gap-1 sm:gap-2 flex-1 sm:flex-initial" data-testid="tab-forms">
              <FileText className="w-4 h-4" />
              <span className="hidden sm:inline">Forms</span>
            </TabsTrigger>
            <TabsTrigger value="profile" className="gap-1 sm:gap-2 flex-1 sm:flex-initial" data-testid="tab-profile">
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">Profile</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="plans" className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {classPlans.length === 0 ? (
                <Card className="col-span-full">
                  <CardContent className="py-12 text-center text-muted-foreground">
                    <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No class plans available</p>
                  </CardContent>
                </Card>
              ) : (
                classPlans.map(plan => (
                  <Card key={plan.id} className="hover:shadow-md transition-shadow">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-lg">{plan.title}</CardTitle>
                          {plan.category && (
                            <Badge variant="secondary" className="mt-1">{plan.category}</Badge>
                          )}
                        </div>
                        <FileText className="w-5 h-5 text-indigo-600" />
                      </div>
                    </CardHeader>
                    <CardContent>
                      {plan.description && (
                        <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                          {plan.description}
                        </p>
                      )}
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {plan.updatedAt ? format(new Date(plan.updatedAt), 'dd MMM yyyy') : 'N/A'}
                        </span>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => setSelectedPlan(plan)}
                          data-testid={`button-view-plan-${plan.id}`}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          View
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="documents" className="space-y-4">
            {vaultDocuments.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No documents shared with you</p>
                </CardContent>
              </Card>
            ) : (
              vaultDocuments.map(doc => {
                const acknowledged = isDocAcknowledged(doc.id);
                return (
                  <Card key={doc.id} className={doc.isRequired === 1 && !acknowledged ? 'border-amber-200 bg-amber-50/30' : ''}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <FileText className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium" data-testid={`text-vault-doc-title-${doc.id}`}>{doc.title}</span>
                              {doc.isRequired === 1 && <Badge variant="destructive" className="text-xs">Required</Badge>}
                              {doc.categoryName && <Badge variant="outline" className="text-xs">{doc.categoryName}</Badge>}
                              {acknowledged && <Badge variant="secondary" className="text-xs"><Check className="w-3 h-3 mr-1" />Accepted</Badge>}
                            </div>
                            {doc.description && <p className="text-sm text-muted-foreground mt-1">{doc.description}</p>}
                            {doc.currentVersion && (
                              <p className="text-xs text-muted-foreground mt-1">
                                v{doc.currentVersion.versionLabel} | {doc.currentVersion.fileName}
                                {doc.currentVersion.uploadedAt && ` | ${format(new Date(doc.currentVersion.uploadedAt), 'dd MMM yyyy')}`}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {doc.currentVersion && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDownloadVaultDoc(doc.currentVersion!.id)}
                              data-testid={`button-download-vault-doc-${doc.id}`}
                            >
                              <Download className="w-4 h-4 mr-1" />
                              Download
                            </Button>
                          )}
                          {!acknowledged && (
                            <Button
                              size="sm"
                              onClick={() => handleAcknowledgeDocument(doc)}
                              disabled={acknowledgingDoc === doc.id}
                              data-testid={`button-acknowledge-vault-doc-${doc.id}`}
                            >
                              {acknowledgingDoc === doc.id ? (
                                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                              ) : (
                                <Check className="w-4 h-4 mr-1" />
                              )}
                              Accept
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </TabsContent>

          <TabsContent value="messages" className="space-y-4">
            {messages.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No messages</p>
                </CardContent>
              </Card>
            ) : (
              messages.map(msg => {
                const isRead = msg.readBy?.includes(instructor.id);
                const priority = PRIORITY_CONFIG[(msg.priority as keyof typeof PRIORITY_CONFIG) || 'normal'];
                const PriorityIcon = priority.icon;

                return (
                  <Card 
                    key={msg.id} 
                    className={`${!isRead ? 'border-indigo-200 bg-indigo-50/50' : ''}`}
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <PriorityIcon className={`w-4 h-4 ${priority.color}`} />
                            <CardTitle className="text-lg">{msg.title}</CardTitle>
                            {!isRead && <Badge>New</Badge>}
                          </div>
                          {msg.publishedAt && (
                            <CardDescription className="mt-1">
                              {format(new Date(msg.publishedAt), 'dd MMM yyyy, HH:mm')}
                            </CardDescription>
                          )}
                        </div>
                        {!isRead && (
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => handleMarkMessageRead(msg.id)}
                            data-testid={`button-mark-read-${msg.id}`}
                          >
                            <Check className="w-4 h-4 mr-1" />
                            Mark Read
                          </Button>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="prose prose-sm max-w-none whitespace-pre-wrap">
                        {msg.content}
                      </div>
                      {msg.expiresAt && (
                        <p className="text-xs text-muted-foreground mt-4">
                          Expires: {format(new Date(msg.expiresAt), 'dd MMM yyyy')}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })
            )}
          </TabsContent>

          <TabsContent value="class-log">
            <ClassLogTab token={token} instructor={instructor} />
          </TabsContent>

          <TabsContent value="timesheets">
            <InstructorTimesheetsTab token={token} />
          </TabsContent>

          <TabsContent value="forms">
            <InstructorFormsTab token={token} />
          </TabsContent>

          <TabsContent value="profile">
            <Card>
              <CardHeader>
                <CardTitle>Profile Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-4">
                  <Avatar className="w-20 h-20">
                    <AvatarFallback className="text-2xl bg-indigo-100 text-indigo-600">
                      {(instructor.firstName?.[0] || instructor.email[0]).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="text-xl font-semibold">
                      {instructor.firstName} {instructor.lastName}
                    </h3>
                    <p className="text-muted-foreground">{instructor.email}</p>
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2 pt-4 border-t">
                  <div>
                    <Label className="text-muted-foreground">Phone</Label>
                    <p className="font-medium">{instructor.phone || 'Not provided'}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Specialties</Label>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {instructor.specialties?.length ? (
                        instructor.specialties.map((s, i) => (
                          <Badge key={i} variant="secondary">{s}</Badge>
                        ))
                      ) : (
                        <p className="text-muted-foreground">None listed</p>
                      )}
                    </div>
                  </div>
                </div>
                {instructor.bio && (
                  <div className="pt-4 border-t">
                    <Label className="text-muted-foreground">Bio</Label>
                    <p className="mt-1">{instructor.bio}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <Dialog open={!!selectedPlan} onOpenChange={(open) => !open && setSelectedPlan(null)}>
        <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          {selectedPlan && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedPlan.title}</DialogTitle>
                {selectedPlan.category && (
                  <Badge variant="secondary">{selectedPlan.category}</Badge>
                )}
              </DialogHeader>
              <div className="space-y-4">
                {selectedPlan.description && (
                  <div>
                    <Label className="text-muted-foreground">Description</Label>
                    <p className="mt-1">{selectedPlan.description}</p>
                  </div>
                )}
                {selectedPlan.content && (
                  <div>
                    <Label className="text-muted-foreground">Content</Label>
                    <div className="mt-1 p-4 bg-muted rounded-lg whitespace-pre-wrap">
                      {selectedPlan.content}
                    </div>
                  </div>
                )}
                {selectedPlan.fileName && selectedPlan.filePath && (
                  <div className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <FileText className="w-8 h-8 text-red-500" />
                      <div>
                        <p className="font-medium">{selectedPlan.fileName}</p>
                        <p className="text-sm text-muted-foreground">PDF Document</p>
                      </div>
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={async () => {
                        try {
                          const response = await fetch(`/api/instructor-portal/class-plans/${selectedPlan.id}/download`, {
                            headers: { 'Authorization': `Bearer ${token}` },
                          });
                          if (!response.ok) {
                            throw new Error('Download failed');
                          }
                          const blob = await response.blob();
                          const url = window.URL.createObjectURL(blob);
                          const link = document.createElement('a');
                          link.href = url;
                          link.setAttribute('download', selectedPlan.fileName || 'class-plan.pdf');
                          document.body.appendChild(link);
                          link.click();
                          document.body.removeChild(link);
                          window.URL.revokeObjectURL(url);
                        } catch (error) {
                          toast({
                            title: "Error",
                            description: "Failed to download file",
                            variant: "destructive",
                          });
                        }
                      }}
                      data-testid="button-download-pdf"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download PDF
                    </Button>
                  </div>
                )}
                <div className="text-xs text-muted-foreground pt-4 border-t">
                  Last updated: {selectedPlan.updatedAt ? format(new Date(selectedPlan.updatedAt), 'dd MMMM yyyy, HH:mm') : 'Unknown'}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function InstructorPortal() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [instructor, setInstructor] = useState<InstructorUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [showInstallDialog, setShowInstallDialog] = useState(false);

  useEffect(() => {
    const savedToken = localStorage.getItem('instructorToken');
    if (savedToken) {
      validateToken(savedToken);
    } else {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = "Instructor Portal - Budo Attendance";
    
    const existingManifest = document.querySelector('link[rel="manifest"]');
    const originalHref = existingManifest?.getAttribute('href') || '/manifest.json';
    
    if (existingManifest) {
      existingManifest.setAttribute('href', '/manifest-instructor-portal.json');
    } else {
      const manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      manifestLink.href = '/manifest-instructor-portal.json';
      document.head.appendChild(manifestLink);
    }
    
    let themeColor = document.querySelector('meta[name="theme-color"]');
    const originalThemeColor = themeColor?.getAttribute('content') || '#dc2626';
    if (themeColor) {
      themeColor.setAttribute('content', '#1e40af');
    }
    
    let appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
    const originalAppleIcon = appleIcon?.getAttribute('href');
    if (appleIcon) {
      appleIcon.setAttribute('href', '/instructor-portal-icon.png');
    } else {
      const newAppleIcon = document.createElement('link');
      newAppleIcon.rel = 'apple-touch-icon';
      newAppleIcon.href = '/instructor-portal-icon.png';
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
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      const dismissed = localStorage.getItem('instructor-pwa-install-dismissed');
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
          description: "The Instructor Portal has been added to your device",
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
    localStorage.setItem('instructor-pwa-install-dismissed', 'true');
  };

  const validateToken = async (savedToken: string) => {
    try {
      const response = await fetch('/api/instructor-portal/profile', {
        headers: { 'Authorization': `Bearer ${savedToken}` },
      });

      if (response.ok) {
        const data = await response.json();
        setInstructor(data);
        setToken(savedToken);
      } else {
        localStorage.removeItem('instructorToken');
        localStorage.removeItem('instructorSchoolId');
      }
    } catch (error) {
      console.error("Token validation error:", error);
      localStorage.removeItem('instructorToken');
      localStorage.removeItem('instructorSchoolId');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (data: any) => {
    setInstructor({ ...data.instructor, schoolId: data.schoolId });
    setToken(data.token);
  };

  const handleLogout = () => {
    localStorage.removeItem('instructorToken');
    localStorage.removeItem('instructorSchoolId');
    setInstructor(null);
    setToken(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!instructor || !token) {
    return (
      <>
        <InstructorLogin onLogin={handleLogin} />
        
        {showInstallBanner && (
          <div className="fixed bottom-0 left-0 right-0 bg-indigo-600 text-white p-4 flex items-center justify-between z-50">
            <div className="flex items-center gap-3">
              <Smartphone className="w-6 h-6" />
              <div>
                <p className="font-medium">Install Instructor Portal</p>
                <p className="text-sm opacity-90">Add to your home screen for quick access</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button 
                variant="secondary" 
                size="sm" 
                onClick={handleInstallClick}
                data-testid="button-install-pwa"
              >
                Install
              </Button>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={dismissInstallBanner}
                className="text-white hover:bg-indigo-700"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
        
        <Dialog open={showInstallDialog} onOpenChange={setShowInstallDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Install Instructor Portal</DialogTitle>
              <DialogDescription>
                Add the Instructor Portal to your home screen for quick access to class plans and messages.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <h4 className="font-medium">On iOS (Safari):</h4>
                <ol className="text-sm text-muted-foreground list-decimal list-inside space-y-1">
                  <li>Tap the Share button at the bottom of the screen</li>
                  <li>Scroll down and tap "Add to Home Screen"</li>
                  <li>Tap "Add" in the top right corner</li>
                </ol>
              </div>
              <div className="space-y-2">
                <h4 className="font-medium">On Android (Chrome):</h4>
                <ol className="text-sm text-muted-foreground list-decimal list-inside space-y-1">
                  <li>Tap the menu button (three dots)</li>
                  <li>Tap "Add to Home screen"</li>
                  <li>Tap "Add" to confirm</li>
                </ol>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={() => setShowInstallDialog(false)}>Got it</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <>
      <InstructorDashboard 
        instructor={instructor} 
        token={token} 
        onLogout={handleLogout}
        onInstall={handleInstallClick}
        canInstall={!!deferredPrompt}
      />
      
      {showInstallBanner && (
        <div className="fixed bottom-0 left-0 right-0 bg-indigo-600 text-white p-4 flex items-center justify-between z-50">
          <div className="flex items-center gap-3">
            <Smartphone className="w-6 h-6" />
            <div>
              <p className="font-medium">Install Instructor Portal</p>
              <p className="text-sm opacity-90">Add to your home screen for quick access</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="secondary" 
              size="sm" 
              onClick={handleInstallClick}
              data-testid="button-install-pwa-logged-in"
            >
              Install
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={dismissInstallBanner}
              className="text-white hover:bg-indigo-700"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
      
      <Dialog open={showInstallDialog} onOpenChange={setShowInstallDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Install Instructor Portal</DialogTitle>
            <DialogDescription>
              Add the Instructor Portal to your home screen for quick access to class plans and messages.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <h4 className="font-medium">On iOS (Safari):</h4>
              <ol className="text-sm text-muted-foreground list-decimal list-inside space-y-1">
                <li>Tap the Share button at the bottom of the screen</li>
                <li>Scroll down and tap "Add to Home Screen"</li>
                <li>Tap "Add" in the top right corner</li>
              </ol>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium">On Android (Chrome):</h4>
              <ol className="text-sm text-muted-foreground list-decimal list-inside space-y-1">
                <li>Tap the menu button (three dots)</li>
                <li>Tap "Add to Home screen"</li>
                <li>Tap "Add" to confirm</li>
              </ol>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setShowInstallDialog(false)}>Got it</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface ClassLogField {
  id: string;
  templateId: string;
  label: string;
  fieldType: string;
  options: string | null;
  required: number;
  sortOrder: number;
}

interface ClassLogTemplateData {
  template: { id: string; name: string } | null;
  fields: ClassLogField[];
}

interface InstructorClass {
  id: string;
  name: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
}

interface ClassLogEntryData {
  id: string;
  classId: string;
  sessionDate: string;
  templateId: string | null;
  fieldValues: string | null;
  notes: string | null;
  submittedAt: string | null;
}

function ClassLogTab({ token, instructor }: { token: string; instructor: InstructorUser }) {
  const { toast } = useToast();
  const [templateData, setTemplateData] = useState<ClassLogTemplateData>({ template: null, fields: [] });
  const [classes, setClasses] = useState<InstructorClass[]>([]);
  const [entries, setEntries] = useState<ClassLogEntryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedClass, setSelectedClass] = useState<InstructorClass | null>(null);
  const [sessionDate, setSessionDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [view, setView] = useState<'list' | 'form' | 'history'>('list');

  const authHeaders = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [templateRes, classesRes, entriesRes] = await Promise.all([
        fetch('/api/instructor-portal/class-log-template', { headers: authHeaders }),
        fetch('/api/instructor-portal/classes', { headers: authHeaders }),
        fetch('/api/instructor-portal/class-log-entries', { headers: authHeaders }),
      ]);
      if (templateRes.ok) setTemplateData(await templateRes.json());
      if (classesRes.ok) setClasses(await classesRes.json());
      if (entriesRes.ok) setEntries(await entriesRes.json());
    } catch (error) {
      console.error("Failed to load class log data:", error);
    } finally {
      setLoading(false);
    }
  };

  const startLog = (cls: InstructorClass) => {
    setSelectedClass(cls);
    setSessionDate(format(new Date(), 'yyyy-MM-dd'));
    setFieldValues({});
    setNotes("");
    setView('form');
  };

  const submitLog = async () => {
    if (!selectedClass) return;
    if (templateData.template) {
      const missingRequired = templateData.fields.filter(f => f.required === 1 && !fieldValues[f.id]?.trim());
      if (missingRequired.length > 0) {
        toast({ title: "Required fields missing", description: `Please fill in: ${missingRequired.map(f => f.label).join(', ')}`, variant: "destructive" });
        return;
      }
    }
    setSubmitting(true);
    try {
      const response = await fetch('/api/instructor-portal/class-log-entries', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          classId: selectedClass.id,
          sessionDate,
          templateId: templateData.template?.id || null,
          fieldValues: JSON.stringify(fieldValues),
          notes: notes || null,
        }),
      });
      if (response.ok) {
        const entry = await response.json();
        setEntries(prev => [entry, ...prev]);
        toast({ title: "Class log submitted" });
        setView('list');
        setSelectedClass(null);
      } else {
        toast({ title: "Error", description: "Failed to submit class log", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to submit class log", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const getClassName = (classId: string) => {
    const cls = classes.find(c => c.id === classId);
    return cls ? cls.name : 'Unknown Class';
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-12 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  if (view === 'form' && selectedClass) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">Log Class — {selectedClass.name}</CardTitle>
              <CardDescription>Record what was covered in this session.</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => { setView('list'); setSelectedClass(null); }} data-testid="button-back-to-list">
              Back
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Session Date *</Label>
            <Input type="date" value={sessionDate} onChange={e => setSessionDate(e.target.value)} className="max-w-xs mt-1" data-testid="input-session-date" />
          </div>

          {templateData.template && templateData.fields.length > 0 ? (
            <div className="space-y-4 pt-2">
              <h4 className="font-medium text-sm text-muted-foreground">{templateData.template.name}</h4>
              {templateData.fields.map(field => (
                <div key={field.id}>
                  <Label className="text-sm">
                    {field.label} {field.required === 1 && <span className="text-destructive">*</span>}
                  </Label>
                  {field.fieldType === "text" && (
                    <Input
                      value={fieldValues[field.id] || ""}
                      onChange={e => setFieldValues(prev => ({ ...prev, [field.id]: e.target.value }))}
                      placeholder={`Enter ${field.label.toLowerCase()}...`}
                      className="mt-1"
                      data-testid={`input-field-${field.id}`}
                    />
                  )}
                  {field.fieldType === "textarea" && (
                    <Textarea
                      value={fieldValues[field.id] || ""}
                      onChange={e => setFieldValues(prev => ({ ...prev, [field.id]: e.target.value }))}
                      placeholder={`Enter ${field.label.toLowerCase()}...`}
                      className="mt-1"
                      rows={3}
                      data-testid={`textarea-field-${field.id}`}
                    />
                  )}
                  {field.fieldType === "select" && (
                    <Select value={fieldValues[field.id] || ""} onValueChange={v => setFieldValues(prev => ({ ...prev, [field.id]: v }))}>
                      <SelectTrigger className="mt-1" data-testid={`select-field-${field.id}`}>
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        {field.options?.split(",").map((opt, i) => (
                          <SelectItem key={i} value={opt.trim()}>{opt.trim()}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {field.fieldType === "checkbox" && (
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="checkbox"
                        checked={fieldValues[field.id] === "true"}
                        onChange={e => setFieldValues(prev => ({ ...prev, [field.id]: e.target.checked ? "true" : "false" }))}
                        className="h-4 w-4"
                        data-testid={`checkbox-field-${field.id}`}
                      />
                      <span className="text-sm text-muted-foreground">Yes</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 border-2 border-dashed rounded-lg text-center text-muted-foreground text-sm">
              No class log template has been set up by your school. You can still add notes below.
            </div>
          )}

          <div>
            <Label>Additional Notes</Label>
            <Textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Any additional notes about the session..."
              className="mt-1"
              rows={3}
              data-testid="textarea-notes"
            />
          </div>

          <div className="flex gap-2 pt-2">
            <Button onClick={submitLog} disabled={submitting} data-testid="button-submit-log">
              {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              <Send className="w-4 h-4 mr-2" />
              Submit Log
            </Button>
            <Button variant="outline" onClick={() => { setView('list'); setSelectedClass(null); }}>
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (view === 'history') {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Log History</CardTitle>
              <CardDescription>Your previously submitted class logs.</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => setView('list')} data-testid="button-back-from-history">
              Back
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No class logs submitted yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {entries.map(entry => {
                let parsedValues: Record<string, string> = {};
                try { parsedValues = entry.fieldValues ? JSON.parse(entry.fieldValues) : {}; } catch {}
                return (
                  <Card key={entry.id} className="bg-muted/30" data-testid={`card-entry-${entry.id}`}>
                    <CardContent className="pt-4 pb-3">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <span className="font-medium text-sm">{getClassName(entry.classId)}</span>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {entry.sessionDate && format(new Date(entry.sessionDate + 'T00:00:00'), 'dd MMM yyyy')}
                            {entry.submittedAt && ` — Submitted ${format(new Date(entry.submittedAt), 'dd MMM yyyy HH:mm')}`}
                          </div>
                        </div>
                        <Badge variant="secondary" className="text-[10px]">
                          <Check className="w-3 h-3 mr-1" /> Logged
                        </Badge>
                      </div>
                      {Object.keys(parsedValues).length > 0 && templateData.fields.length > 0 && (
                        <div className="space-y-1 mt-2">
                          {templateData.fields.map(field => {
                            const val = parsedValues[field.id];
                            if (!val) return null;
                            return (
                              <div key={field.id} className="text-sm">
                                <span className="text-muted-foreground">{field.label}:</span>{' '}
                                <span>{field.fieldType === 'checkbox' ? (val === 'true' ? 'Yes' : 'No') : val}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {entry.notes && (
                        <div className="text-sm mt-2">
                          <span className="text-muted-foreground">Notes:</span> {entry.notes}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Class Log</CardTitle>
            <CardDescription>Log what you covered after each class session.</CardDescription>
          </div>
          {entries.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setView('history')} data-testid="button-view-history">
              <Clock className="w-4 h-4 mr-1" /> History ({entries.length})
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {classes.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No classes available to log.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {classes.map(cls => {
              const todayStr = format(new Date(), 'yyyy-MM-dd');
              const todayLog = entries.find(e => e.classId === cls.id && e.sessionDate === todayStr);
              return (
                <div key={cls.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/30 transition-colors" data-testid={`row-class-${cls.id}`}>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm">{cls.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {cls.dayOfWeek} {cls.startTime}–{cls.endTime}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {todayLog && (
                      <Badge variant="secondary" className="text-[10px]">
                        <Check className="w-3 h-3 mr-1" /> Logged today
                      </Badge>
                    )}
                    <Button size="sm" onClick={() => startLog(cls)} data-testid={`button-log-class-${cls.id}`}>
                      <ClipboardList className="w-4 h-4 mr-1" />
                      Log
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface InstructorTimesheetData {
  id: string;
  title: string;
  weekStarting: string;
  status: string;
  publishedAt: string | null;
}

interface InstructorTimesheetEntry {
  id: string;
  timesheetId: string;
  instructorId: string;
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes: number | null;
  hourlyRatePence: number | null;
  status: string;
  role: string | null;
  location: string | null;
  notes: string | null;
}

const INSTRUCTOR_ROLES = [
  "Lead Instructor",
  "Assistant Instructor",
  "Trainee Instructor",
  "Cover Instructor",
  "Front Desk",
  "Admin",
];

function InstructorTimesheetsTab({ token }: { token: string }) {
  const { toast } = useToast();
  const [sheets, setSheets] = useState<InstructorTimesheetData[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<InstructorTimesheetData | null>(null);
  const [entries, setEntries] = useState<InstructorTimesheetEntry[]>([]);
  const [locationsList, setLocationsList] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [entryForm, setEntryForm] = useState({
    date: "",
    startTime: "09:00",
    endTime: "17:00",
    breakMinutes: 0,
    hourlyRate: "",
    role: "",
    location: "",
    notes: "",
  });

  const authHeaders = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch('/api/instructor-portal/timesheets', { headers: { 'Authorization': `Bearer ${token}` } }).then(r => r.ok ? r.json() : []),
      fetch('/api/instructor-portal/locations', { headers: { 'Authorization': `Bearer ${token}` } }).then(r => r.ok ? r.json() : []),
    ]).then(([sheetsData, locsData]) => {
      setSheets(sheetsData);
      setLocationsList(locsData);
    }).catch(() => {
      setSheets([]);
      setLocationsList([]);
    }).finally(() => setLoading(false));
  }, [token]);

  const loadEntries = async (sheet: InstructorTimesheetData) => {
    setSelectedSheet(sheet);
    setLoadingEntries(true);
    try {
      const res = await fetch(`/api/instructor-portal/timesheets/${sheet.id}/entries`, { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setEntries(await res.json());
    } catch {}
    setLoadingEntries(false);
  };

  const refreshEntries = async () => {
    if (!selectedSheet) return;
    try {
      const res = await fetch(`/api/instructor-portal/timesheets/${selectedSheet.id}/entries`, { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setEntries(await res.json());
    } catch {}
  };

  const addEntry = async () => {
    if (!selectedSheet || !entryForm.date || !entryForm.startTime || !entryForm.endTime) return;
    setSubmitting(true);
    try {
      const hourlyRatePence = entryForm.hourlyRate ? Math.round(parseFloat(entryForm.hourlyRate) * 100) : null;
      const res = await fetch(`/api/instructor-portal/timesheets/${selectedSheet.id}/entries`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ ...entryForm, hourlyRatePence, hourlyRate: undefined }),
      });
      if (res.ok) {
        toast({ title: "Hours logged", description: "Your hours have been added to this timesheet" });
        setShowAddDialog(false);
        resetForm();
        await refreshEntries();
      } else {
        const err = await res.json();
        toast({ title: "Error", description: err.message || "Failed to add hours", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Failed to add hours", variant: "destructive" });
    }
    setSubmitting(false);
  };

  const deleteEntry = async (id: string) => {
    try {
      const res = await fetch(`/api/instructor-portal/timesheet-entries/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        toast({ title: "Entry removed" });
        await refreshEntries();
      } else {
        const err = await res.json();
        toast({ title: "Error", description: err.message || "Failed to delete", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Failed to delete entry", variant: "destructive" });
    }
  };

  const resetForm = () => {
    setEntryForm({ date: "", startTime: "09:00", endTime: "17:00", breakMinutes: 0, hourlyRate: "", role: "", location: "", notes: "" });
  };

  const submitEntry = async (id: string) => {
    try {
      const res = await fetch(`/api/instructor-portal/timesheet-entries/${id}/submit`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        toast({ title: "Hours submitted", description: "Your hours have been sent for approval" });
        await refreshEntries();
      } else {
        const err = await res.json();
        toast({ title: "Error", description: err.message || "Failed to submit", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Failed to submit hours", variant: "destructive" });
    }
  };

  const calcHours = (start: string, end: string, breakMins: number) => {
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    const totalMins = (eh * 60 + em) - (sh * 60 + sm) - breakMins;
    return Math.max(0, totalMins / 60).toFixed(1);
  };

  if (selectedSheet) {
    const totalHours = entries.reduce((sum, e) => sum + parseFloat(calcHours(e.startTime, e.endTime, e.breakMinutes || 0)), 0);

    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => { setSelectedSheet(null); setEntries([]); }} data-testid="button-back-timesheets">
                <ChevronRight className="w-5 h-5 rotate-180" />
              </Button>
              <div>
                <CardTitle>{selectedSheet.title}</CardTitle>
                <CardDescription>Week starting: {selectedSheet.weekStarting}</CardDescription>
              </div>
            </div>
            <Button size="sm" onClick={() => { resetForm(); setShowAddDialog(true); }} data-testid="button-add-hours">
              <Clock className="w-4 h-4 mr-2" />
              Log Hours
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loadingEntries ? (
            <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
          ) : entries.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Calendar className="w-10 h-10 mx-auto mb-3 opacity-50" />
              <p>No hours logged yet. Tap "Log Hours" to add your worked hours.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <span className="text-sm font-medium">Total Hours</span>
                <span className="text-lg font-bold">{totalHours.toFixed(1)}h</span>
              </div>
              <div className="space-y-3">
                {entries.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)).map(entry => {
                  const hrs = parseFloat(calcHours(entry.startTime, entry.endTime, entry.breakMinutes || 0));
                  const earnings = entry.hourlyRatePence ? (hrs * entry.hourlyRatePence / 100).toFixed(2) : null;
                  const statusColour = entry.status === 'approved' ? 'default' : entry.status === 'denied' ? 'destructive' : entry.status === 'submitted' ? 'secondary' : 'outline';
                  const statusLabel = entry.status === 'approved' ? 'Approved' : entry.status === 'denied' ? 'Denied' : entry.status === 'submitted' ? 'Submitted' : 'Pending';
                  return (
                    <div key={entry.id} className="p-3 border rounded-lg" data-testid={`timesheet-entry-${entry.id}`}>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{entry.date}</span>
                          <Badge variant={statusColour as any}>{statusLabel}</Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{hrs.toFixed(1)}h</Badge>
                          {earnings && <Badge variant="outline" className="text-green-600">£{earnings}</Badge>}
                          {entry.status === 'pending' && (
                            <>
                              <Button variant="default" size="sm" className="h-7 text-xs" onClick={() => submitEntry(entry.id)} data-testid={`button-submit-entry-${entry.id}`}>
                                <Check className="w-3 h-3 mr-1" /> Submit
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteEntry(entry.id)} data-testid={`button-delete-entry-${entry.id}`}>
                                <X className="w-3 h-3 text-red-500" />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="text-sm text-muted-foreground space-y-1">
                        <div className="flex items-center gap-2">
                          <Clock className="w-3 h-3" />
                          {entry.startTime} - {entry.endTime}
                          {(entry.breakMinutes || 0) > 0 && <span>({entry.breakMinutes}m break)</span>}
                        </div>
                        {entry.hourlyRatePence && <div>Rate: £{(entry.hourlyRatePence / 100).toFixed(2)}/hr</div>}
                        {entry.role && <div>Role: {entry.role}</div>}
                        {entry.location && <div>Location: {entry.location}</div>}
                        {entry.notes && <div className="italic mt-1">{entry.notes}</div>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>

        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent className="w-[95vw] sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Log Your Hours</DialogTitle>
              <DialogDescription>Add the hours you worked for this timesheet period</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Date</Label>
                <Input type="date" value={entryForm.date} onChange={e => setEntryForm(f => ({ ...f, date: e.target.value }))} data-testid="input-hours-date" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Start Time</Label>
                  <Input type="time" value={entryForm.startTime} onChange={e => setEntryForm(f => ({ ...f, startTime: e.target.value }))} data-testid="input-hours-start" />
                </div>
                <div>
                  <Label>End Time</Label>
                  <Input type="time" value={entryForm.endTime} onChange={e => setEntryForm(f => ({ ...f, endTime: e.target.value }))} data-testid="input-hours-end" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Break (minutes)</Label>
                  <Input type="number" min={0} value={entryForm.breakMinutes} onChange={e => setEntryForm(f => ({ ...f, breakMinutes: parseInt(e.target.value) || 0 }))} data-testid="input-hours-break" />
                </div>
                <div>
                  <Label>Hourly Rate (£)</Label>
                  <Input type="number" min={0} step="0.01" value={entryForm.hourlyRate} onChange={e => setEntryForm(f => ({ ...f, hourlyRate: e.target.value }))} placeholder="e.g. 15.00" data-testid="input-hours-rate" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Role (optional)</Label>
                  <Select value={entryForm.role} onValueChange={v => setEntryForm(f => ({ ...f, role: v === "__none__" ? "" : v }))}>
                    <SelectTrigger data-testid="select-hours-role"><SelectValue placeholder="Select role" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {INSTRUCTOR_ROLES.map(r => (
                        <SelectItem key={r} value={r}>{r}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Location (optional)</Label>
                  <Select value={entryForm.location} onValueChange={v => setEntryForm(f => ({ ...f, location: v === "__none__" ? "" : v }))}>
                    <SelectTrigger data-testid="select-hours-location"><SelectValue placeholder="Select location" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {locationsList.map(l => (
                        <SelectItem key={l.id} value={l.name}>{l.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Notes (optional)</Label>
                <Textarea value={entryForm.notes} onChange={e => setEntryForm(f => ({ ...f, notes: e.target.value }))} placeholder="Any additional notes about this shift" data-testid="input-hours-notes" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
              <Button onClick={addEntry} disabled={submitting || !entryForm.date || !entryForm.startTime || !entryForm.endTime} data-testid="button-submit-hours">
                {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Log Hours
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Timesheets</CardTitle>
        <CardDescription>View your timesheets and log your worked hours</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
        ) : sheets.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No timesheets have been published yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sheets.map(sheet => (
              <div key={sheet.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 cursor-pointer" onClick={() => loadEntries(sheet)} data-testid={`instructor-timesheet-${sheet.id}`}>
                <div>
                  <div className="font-medium">{sheet.title}</div>
                  <div className="text-sm text-muted-foreground">Week starting: {sheet.weekStarting}</div>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground" />
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface InstructorForm {
  id: string;
  title: string;
  description: string | null;
  fieldCount: number;
  mySubmissionCount: number;
}

interface InstructorFormField {
  id: string;
  label: string;
  fieldType: string;
  options: string | null;
  required: number;
  sortOrder: number;
  imageUrl: string | null;
  description: string | null;
}

function InstructorFormsTab({ token }: { token: string }) {
  const [forms, setForms] = useState<InstructorForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedForm, setSelectedForm] = useState<(InstructorForm & { fields: InstructorFormField[] }) | null>(null);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { toast } = useToast();

  const authHeaders = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const loadForms = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/instructor-portal/forms', { headers: authHeaders });
      if (res.ok) setForms(await res.json());
    } catch {}
    setLoading(false);
  };

  const openForm = async (formId: string) => {
    try {
      const res = await fetch(`/api/instructor-portal/forms/${formId}`, { headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        setSelectedForm(data);
        setAnswers({});
        setSubmitted(false);
      }
    } catch {
      toast({ title: "Error", description: "Could not load form.", variant: "destructive" });
    }
  };

  const handleSubmit = async () => {
    if (!selectedForm) return;
    const inputFields = selectedForm.fields.filter(f => f.fieldType !== 'section' && f.fieldType !== 'image');
    const missingRequired = inputFields.filter(f => {
      if (f.required !== 1) return false;
      const val = answers[f.id];
      if (val === 0) return false;
      if (f.fieldType === 'table') {
        if (!Array.isArray(val) || val.length === 0) return true;
        return !val.some((row: Record<string, string>) => Object.values(row).some(v => v && v.trim()));
      }
      return !val;
    });
    if (missingRequired.length > 0) {
      toast({ title: "Required fields missing", description: `Please fill in: ${missingRequired.map(f => f.label).join(", ")}`, variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/instructor-portal/forms/${selectedForm.id}/submit`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ answers }),
      });
      if (res.ok) {
        setSubmitted(true);
        toast({ title: "Form submitted", description: "Your response has been sent to the school owner." });
        loadForms();
      } else {
        toast({ title: "Error", description: "Failed to submit form.", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Failed to submit form.", variant: "destructive" });
    }
    setSubmitting(false);
  };

  useEffect(() => { loadForms(); }, []);

  if (selectedForm) {
    if (submitted) {
      return (
        <Card>
          <CardContent className="py-12 text-center">
            <Check className="w-12 h-12 mx-auto mb-4 text-green-500" />
            <h3 className="text-lg font-semibold mb-2">Form Submitted</h3>
            <p className="text-muted-foreground mb-4">Your response to "{selectedForm.title}" has been sent.</p>
            <div className="flex gap-2 justify-center">
              <Button variant="outline" onClick={() => { setSelectedForm(null); setSubmitted(false); }} data-testid="button-back-to-forms-list">
                Back to Forms
              </Button>
              <Button onClick={() => { setAnswers({}); setSubmitted(false); }} data-testid="button-submit-another">
                Submit Another Response
              </Button>
            </div>
          </CardContent>
        </Card>
      );
    }

    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelectedForm(null)} data-testid="button-back-from-form">
              <X className="w-4 h-4 mr-1" />
              Back
            </Button>
          </div>
          <CardTitle>{selectedForm.title}</CardTitle>
          {selectedForm.description && (
            <CardDescription>{selectedForm.description}</CardDescription>
          )}
        </CardHeader>
        <CardContent className="space-y-6">
          {selectedForm.fields.map((field) => {
            if (field.fieldType === 'section') {
              return (
                <div key={field.id} className="pt-2">
                  <h4 className="font-semibold text-blue-700 dark:text-blue-300">{field.label}</h4>
                  {field.description && <p className="text-sm text-muted-foreground">{field.description}</p>}
                  <hr className="mt-2 border-border" />
                </div>
              );
            }
            if (field.fieldType === 'image') {
              return (
                <div key={field.id} className="space-y-1">
                  {field.label && <p className="text-sm font-medium text-muted-foreground">{field.label}</p>}
                  {field.imageUrl && (
                    <div className="rounded-lg border overflow-hidden">
                      <img src={field.imageUrl} alt={field.label} className="w-full h-auto max-h-64 object-contain bg-muted" />
                    </div>
                  )}
                  {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
                </div>
              );
            }
            return (
              <FormFieldInput
                key={field.id}
                field={field}
                value={answers[field.id]}
                onChange={(val) => setAnswers(prev => ({ ...prev, [field.id]: val }))}
              />
            );
          })}
          <Button
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full"
            data-testid="button-submit-form"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />}
            Submit Form
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Forms</CardTitle>
        <CardDescription>Forms from your school owner for you to fill out</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : forms.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No forms available at the moment.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {forms.map((form) => (
              <div
                key={form.id}
                className="flex items-center justify-between p-4 rounded-lg border hover:bg-accent/50 cursor-pointer transition-colors"
                onClick={() => openForm(form.id)}
                data-testid={`card-instructor-form-${form.id}`}
              >
                <div>
                  <p className="font-medium">{form.title}</p>
                  {form.description && (
                    <p className="text-sm text-muted-foreground line-clamp-1">{form.description}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    {form.fieldCount} field{form.fieldCount !== 1 ? 's' : ''}
                    {form.mySubmissionCount > 0 && ` · ${form.mySubmissionCount} submission${form.mySubmissionCount !== 1 ? 's' : ''}`}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground flex-shrink-0" />
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function FormFieldInput({ field, value, onChange }: { field: InstructorFormField; value: any; onChange: (val: any) => void }) {
  const optionsList = field.options ? field.options.split(',').map(o => o.trim()).filter(Boolean) : [];

  if (field.fieldType === 'table') {
    const parsedOptions = parseTableOptions(field.options);
    const columns = parsedOptions.columns;
    const rowHeaders = parsedOptions.rowHeaders;
    const hasRowHeaders = rowHeaders.length > 0;
    const rowCount = hasRowHeaders ? rowHeaders.length : Math.min(parseInt(field.description || "3") || 3, 20);
    const tableData: Record<string, string>[] = Array.isArray(value)
      ? value
      : Array.from({ length: rowCount }, () => ({}));
    while (tableData.length < rowCount) tableData.push({});

    const handleCellChange = (rowIdx: number, col: string, cellVal: string) => {
      const updated = tableData.map((row, i) =>
        i === rowIdx ? { ...row, [col]: cellVal } : row
      );
      onChange(updated);
    };

    return (
      <div className="space-y-2" data-testid={`form-field-${field.id}`}>
        <Label className="text-sm font-medium">
          {field.label}
          {field.required === 1 && <span className="text-destructive ml-1">*</span>}
        </Label>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/60">
                {hasRowHeaders && <th className="px-2 py-2 text-left font-medium border-b whitespace-nowrap text-xs" />}
                {columns.map((col, ci) => (
                  <th key={ci} className="px-2 py-2 text-left font-medium border-b whitespace-nowrap text-xs">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableData.slice(0, rowCount).map((row, ri) => (
                <tr key={ri} className="border-b last:border-b-0">
                  {hasRowHeaders && (
                    <td className="px-2 py-1 font-medium text-sm bg-muted/30 whitespace-nowrap">{rowHeaders[ri]}</td>
                  )}
                  {columns.map((col, ci) => (
                    <td key={ci} className="px-1 py-1">
                      <Input
                        value={row[col] || ''}
                        onChange={(e) => handleCellChange(ri, col, e.target.value)}
                        className="h-8 text-sm border-0 bg-transparent focus:bg-background focus:border"
                        data-testid={`input-table-${field.id}-${ri}-${ci}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2" data-testid={`form-field-${field.id}`}>
      <Label className="text-sm font-medium">
        {field.label}
        {field.required === 1 && <span className="text-destructive ml-1">*</span>}
      </Label>
      {field.fieldType === 'text' && (
        <Input
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          data-testid={`input-form-field-${field.id}`}
        />
      )}
      {field.fieldType === 'textarea' && (
        <Textarea
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          rows={4}
          data-testid={`input-form-field-${field.id}`}
        />
      )}
      {field.fieldType === 'number' && (
        <Input
          type="number"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          data-testid={`input-form-field-${field.id}`}
        />
      )}
      {field.fieldType === 'date' && (
        <Input
          type="date"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          data-testid={`input-form-field-${field.id}`}
        />
      )}
      {field.fieldType === 'checkbox' && (
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={!!value}
            onChange={(e) => onChange(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300"
            data-testid={`input-form-field-${field.id}`}
          />
          <span className="text-sm text-muted-foreground">Yes</span>
        </div>
      )}
      {field.fieldType === 'select' && (
        <Select value={value || ''} onValueChange={onChange}>
          <SelectTrigger data-testid={`input-form-field-${field.id}`}>
            <SelectValue placeholder="Select an option" />
          </SelectTrigger>
          <SelectContent>
            {optionsList.map(opt => (
              <SelectItem key={opt} value={opt}>{opt}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {field.fieldType === 'radio' && (
        <div className="space-y-2">
          {optionsList.map(opt => (
            <label key={opt} className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name={field.id}
                value={opt}
                checked={value === opt}
                onChange={() => onChange(opt)}
                className="h-4 w-4"
                data-testid={`input-form-field-${field.id}-${opt}`}
              />
              <span className="text-sm">{opt}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
