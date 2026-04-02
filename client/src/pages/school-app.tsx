import { useState, useEffect, createContext, useContext, useMemo, useCallback } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Loader2, LogOut, Home, Calendar, BarChart3, Clock, Megaphone, User, CheckCircle2, XCircle, Download, Menu, X } from "lucide-react";

interface SchoolBranding {
  schoolName: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  welcomeMessage: string | null;
  enabledModules: string[];
  slug: string;
}

interface AppUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
}

interface StudentInfo {
  id: string;
  firstName: string;
  lastName: string;
  rank: string | null;
  beltColor: string | null;
  attendanceRate: number | null;
  lastAttendance: string | null;
  photoUrl: string | null;
  status?: string;
}

const SchoolContext = createContext<{
  branding: SchoolBranding | null;
  token: string | null;
  user: AppUser | null;
  students: StudentInfo[];
  slug: string;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}>({
  branding: null, token: null, user: null, students: [], slug: "",
  login: async () => {}, logout: () => {},
});

function useSchool() {
  return useContext(SchoolContext);
}

async function schoolApi(path: string, token: string | null, opts?: RequestInit) {
  const headers: any = { "Content-Type": "application/json", ...(opts?.headers || {}) };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(path, { ...opts, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: "Request failed" }));
    throw new Error(err.message || "Request failed");
  }
  return res.json();
}

export default function SchoolApp({ slug }: { slug: string }) {
  const [branding, setBranding] = useState<SchoolBranding | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(`schoolApp_${slug}_token`));
  const [user, setUser] = useState<AppUser | null>(null);
  const [students, setStudents] = useState<StudentInfo[]>([]);
  const [location] = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    fetch(`/api/schools/${slug}/branding`)
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(data => { setBranding(data); setLoading(false); })
      .catch(() => { setNotFound(true); setLoading(false); });
  }, [slug]);

  useEffect(() => {
    if (!token) { setUser(null); setStudents([]); return; }
    schoolApi("/api/school-app/me", token)
      .then(data => { setUser(data.user); setStudents(data.students); })
      .catch(() => { setToken(null); localStorage.removeItem(`schoolApp_${slug}_token`); });
  }, [token, slug]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await schoolApi(`/api/schools/${slug}/login`, null, {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(data.token);
    localStorage.setItem(`schoolApp_${slug}_token`, data.token);
    setUser(data.user);
  }, [slug]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setStudents([]);
    localStorage.removeItem(`schoolApp_${slug}_token`);
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="w-full max-w-md mx-4">
          <CardContent className="pt-6 text-center">
            <XCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">School Not Found</h2>
            <p className="text-muted-foreground">This school link is not valid or the app is not enabled.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isInvitePath = location.includes("/invite/");

  return (
    <SchoolContext.Provider value={{ branding, token, user, students, slug, login, logout }}>
      <style>{`
        :root {
          --school-primary: ${branding?.primaryColor || "#dc2626"};
          --school-secondary: ${branding?.secondaryColor || "#1e40af"};
        }
      `}</style>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
        {isInvitePath ? <InviteFlow /> : !token || !user ? <LoginPage /> : <StudentApp />}
      </div>
    </SchoolContext.Provider>
  );
}

function SchoolHeader({ minimal }: { minimal?: boolean }) {
  const { branding } = useSchool();
  return (
    <div className="text-center py-6">
      {branding?.logoUrl ? (
        <img src={branding.logoUrl} alt={branding.schoolName} className="h-16 mx-auto mb-3 object-contain" data-testid="img-school-logo" />
      ) : (
        <div className="w-16 h-16 rounded-full mx-auto mb-3 flex items-center justify-center text-white text-2xl font-bold"
          style={{ backgroundColor: branding?.primaryColor || "#dc2626" }}>
          {branding?.schoolName?.charAt(0) || "S"}
        </div>
      )}
      <h1 className="text-xl font-bold" data-testid="text-school-name">{branding?.schoolName}</h1>
      {!minimal && branding?.welcomeMessage && (
        <p className="text-sm text-muted-foreground mt-1">{branding.welcomeMessage}</p>
      )}
    </div>
  );
}

function LoginPage() {
  const { login, branding } = useSchool();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await login(email, password);
      toast({ title: "Welcome back!" });
    } catch (err: any) {
      setError(err.message || "Login failed");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="pb-2">
          <SchoolHeader />
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-700 text-sm" data-testid="text-login-error">
                {error}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="your@email.com" required data-testid="input-login-email" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)}
                placeholder="Your password" required data-testid="input-login-password" />
            </div>
            <Button type="submit" className="w-full" disabled={loading}
              style={{ backgroundColor: branding?.primaryColor }} data-testid="button-login">
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Sign In
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function InviteFlow() {
  const { branding, slug } = useSchool();
  const [location, setLocation] = useLocation();
  const tokenMatch = location.match(/\/invite\/([a-f0-9]+)/);
  const inviteToken = tokenMatch?.[1] || "";
  const [inviteData, setInviteData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [accepting, setAccepting] = useState(false);
  const [done, setDone] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!inviteToken) { setError("Invalid invite link"); setLoading(false); return; }
    fetch(`/api/invite/${inviteToken}`)
      .then(r => { if (!r.ok) throw r; return r.json(); })
      .then(data => {
        setInviteData(data);
        setFirstName(data.firstName || "");
        setLastName(data.lastName || "");
        setLoading(false);
      })
      .catch(async (r) => {
        const err = await r.json?.().catch(() => ({}));
        setError(err?.message || "Invalid or expired invite");
        setLoading(false);
      });
  }, [inviteToken]);

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    if (password.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    setAccepting(true);
    try {
      const data = await schoolApi(`/api/invite/${inviteToken}/accept`, null, {
        method: "POST",
        body: JSON.stringify({ password, firstName, lastName }),
      });
      localStorage.setItem(`schoolApp_${slug}_token`, data.token);
      setDone(true);
      toast({ title: "Account created!" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
    setAccepting(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-sm">
          <CardContent className="pt-6 text-center space-y-4">
            <CheckCircle2 className="w-16 h-16 text-green-600 mx-auto" />
            <h2 className="text-xl font-bold">You're All Set!</h2>
            <p className="text-muted-foreground">Your account has been created. You can now sign in.</p>
            <Button className="w-full" style={{ backgroundColor: branding?.primaryColor }}
              onClick={() => setLocation(`/${slug}`)} data-testid="button-go-to-app">
              Open App
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-sm">
          <CardContent className="pt-6 text-center space-y-4">
            <XCircle className="w-16 h-16 text-red-500 mx-auto" />
            <h2 className="text-xl font-bold">Invite Error</h2>
            <p className="text-muted-foreground">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="pb-2">
          <SchoolHeader />
          <CardDescription className="text-center">
            Create your account to access {branding?.schoolName}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAccept} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>First Name</Label>
                <Input value={firstName} onChange={e => setFirstName(e.target.value)} data-testid="input-invite-firstname" />
              </div>
              <div className="space-y-2">
                <Label>Last Name</Label>
                <Input value={lastName} onChange={e => setLastName(e.target.value)} data-testid="input-invite-lastname" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={inviteData?.email || ""} disabled className="bg-muted" data-testid="input-invite-email" />
            </div>
            <div className="space-y-2">
              <Label>Create Password</Label>
              <Input type="password" value={password} onChange={e => setPassword(e.target.value)}
                placeholder="At least 6 characters" required data-testid="input-invite-password" />
            </div>
            <div className="space-y-2">
              <Label>Confirm Password</Label>
              <Input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Confirm your password" required data-testid="input-invite-confirm" />
            </div>
            <Button type="submit" className="w-full" disabled={accepting}
              style={{ backgroundColor: branding?.primaryColor }} data-testid="button-accept-invite">
              {accepting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Create Account
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function StudentApp() {
  const { branding, user, students, logout, slug, token } = useSchool();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (e: any) => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const modules = branding?.enabledModules || ["dashboard", "attendance", "progress", "timetable", "announcements"];
  const navItems = [
    { key: "dashboard", label: "Home", icon: Home },
    { key: "attendance", label: "Attendance", icon: Calendar },
    { key: "progress", label: "Progress", icon: BarChart3 },
    { key: "timetable", label: "Timetable", icon: Clock },
    { key: "announcements", label: "News", icon: Megaphone },
  ].filter(n => modules.includes(n.key));

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-50 border-b bg-white dark:bg-gray-900 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 flex items-center justify-between h-14">
          <div className="flex items-center gap-3">
            {branding?.logoUrl ? (
              <img src={branding.logoUrl} alt="" className="h-8 object-contain" />
            ) : (
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold"
                style={{ backgroundColor: branding?.primaryColor }}>
                {branding?.schoolName?.charAt(0)}
              </div>
            )}
            <span className="font-semibold text-sm hidden sm:inline">{branding?.schoolName}</span>
          </div>
          <div className="flex items-center gap-2">
            {installPrompt && (
              <Button variant="outline" size="sm" onClick={() => {
                installPrompt.prompt();
                installPrompt.userChoice.then(() => setInstallPrompt(null));
              }} data-testid="button-install-pwa">
                <Download className="w-4 h-4 mr-1" /> Install
              </Button>
            )}
            <Button variant="ghost" size="sm" className="sm:hidden" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
            <div className="hidden sm:flex items-center gap-2">
              <span className="text-xs text-muted-foreground">{user?.firstName || user?.email}</span>
              <Button variant="ghost" size="icon" onClick={logout} data-testid="button-logout">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
        {mobileMenuOpen && (
          <div className="sm:hidden border-t px-4 py-3 space-y-2 bg-white dark:bg-gray-900">
            <div className="flex items-center gap-2 mb-2">
              <User className="w-4 h-4" />
              <span className="text-sm font-medium">{user?.firstName} {user?.lastName}</span>
            </div>
            {navItems.map(n => (
              <button key={n.key} onClick={() => { setActiveTab(n.key); setMobileMenuOpen(false); }}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 ${activeTab === n.key ? "bg-primary/10 font-medium" : "hover:bg-muted"}`}>
                <n.icon className="w-4 h-4" /> {n.label}
              </button>
            ))}
            <button onClick={logout} className="w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 text-red-600 hover:bg-red-50">
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        )}
      </header>

      <div className="hidden sm:block border-b bg-white dark:bg-gray-900">
        <div className="max-w-4xl mx-auto px-4">
          <nav className="flex gap-1">
            {navItems.map(n => (
              <button key={n.key} onClick={() => setActiveTab(n.key)}
                className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                  activeTab === n.key ? "border-current" : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
                style={activeTab === n.key ? { color: branding?.primaryColor } : {}}
                data-testid={`tab-${n.key}`}>
                <n.icon className="w-4 h-4" /> {n.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 py-6">
        {activeTab === "dashboard" && <DashboardPage />}
        {activeTab === "attendance" && <AttendancePage />}
        {activeTab === "progress" && <ProgressPage />}
        {activeTab === "timetable" && <TimetablePage />}
        {activeTab === "announcements" && <AnnouncementsPage />}
      </main>

      <nav className="sm:hidden fixed bottom-0 left-0 right-0 border-t bg-white dark:bg-gray-900 z-50">
        <div className="flex justify-around py-2">
          {navItems.slice(0, 5).map(n => (
            <button key={n.key} onClick={() => setActiveTab(n.key)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 text-xs ${
                activeTab === n.key ? "font-medium" : "text-muted-foreground"
              }`}
              style={activeTab === n.key ? { color: branding?.primaryColor } : {}}
              data-testid={`nav-${n.key}`}>
              <n.icon className="w-5 h-5" />
              {n.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

function DashboardPage() {
  const { students, branding, token } = useSchool();
  const [dashData, setDashData] = useState<any>(null);

  useEffect(() => {
    schoolApi("/api/school-app/dashboard", token).then(setDashData).catch(() => {});
  }, [token]);

  return (
    <div className="space-y-6 pb-20 sm:pb-0">
      <div>
        <h2 className="text-lg font-bold" data-testid="text-dashboard-title">Dashboard</h2>
        <p className="text-sm text-muted-foreground">Welcome to {branding?.schoolName}</p>
      </div>

      {students.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center text-muted-foreground">
            <User className="w-12 h-12 mx-auto mb-3 text-muted-foreground/50" />
            <p>No students linked to your account yet.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {students.map(s => (
            <Card key={s.id} data-testid={`card-student-${s.id}`}>
              <CardContent className="pt-4">
                <div className="flex items-center gap-3">
                  {s.photoUrl ? (
                    <img src={s.photoUrl} alt="" className="w-12 h-12 rounded-full object-cover" />
                  ) : (
                    <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold"
                      style={{ backgroundColor: s.beltColor || branding?.primaryColor || "#666" }}>
                      {s.firstName?.charAt(0)}{s.lastName?.charAt(0)}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{s.firstName} {s.lastName}</p>
                    <p className="text-sm text-muted-foreground">{s.rank || "No rank"}</p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span>Attendance: {s.attendanceRate ?? 0}%</span>
                      {s.lastAttendance && (
                        <span>Last: {new Date(s.lastAttendance).toLocaleDateString("en-GB")}</span>
                      )}
                    </div>
                  </div>
                  {s.beltColor && (
                    <div className="w-6 h-6 rounded-full border-2 border-gray-200" style={{ backgroundColor: s.beltColor }}
                      title={s.rank || ""} />
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {dashData && dashData.recentAttendance?.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Recent Attendance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {dashData.recentAttendance.slice(0, 10).map((a: any) => {
                const student = students.find(s => s.id === a.studentId);
                return (
                  <div key={a.id} className="flex items-center justify-between py-1.5 border-b last:border-0">
                    <div className="text-sm">
                      <span className="font-medium">{student?.firstName} {student?.lastName}</span>
                      <span className="text-muted-foreground ml-2">{new Date(a.date).toLocaleDateString("en-GB")}</span>
                    </div>
                    <Badge variant={a.status === "present" ? "default" : "secondary"} className="text-xs">
                      {a.status}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function AttendancePage() {
  const { token, students, branding } = useSchool();
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    schoolApi("/api/school-app/attendance", token)
      .then(data => { setRecords(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [token]);

  const grouped = useMemo(() => {
    const map: Record<string, any[]> = {};
    records.forEach(r => {
      const month = new Date(r.date).toLocaleDateString("en-GB", { year: "numeric", month: "long" });
      if (!map[month]) map[month] = [];
      map[month].push(r);
    });
    return Object.entries(map);
  }, [records]);

  return (
    <div className="space-y-4 pb-20 sm:pb-0">
      <h2 className="text-lg font-bold">Attendance History</h2>
      {loading ? (
        <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
      ) : records.length === 0 ? (
        <Card><CardContent className="pt-6 text-center text-muted-foreground">No attendance records yet.</CardContent></Card>
      ) : (
        grouped.map(([month, recs]) => (
          <Card key={month}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{month}</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-1.5">
                {recs.map((r: any) => {
                  const student = students.find(s => s.id === r.studentId);
                  return (
                    <div key={r.id} className="flex items-center justify-between py-1.5 text-sm border-b last:border-0">
                      <div>
                        <span className="font-medium">{student?.firstName}</span>
                        <span className="text-muted-foreground ml-2">— {r.className}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">{new Date(r.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
                        <Badge variant={r.status === "present" ? "default" : "secondary"} className="text-xs">
                          {r.status}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}

function ProgressPage() {
  const { students, branding } = useSchool();
  return (
    <div className="space-y-4 pb-20 sm:pb-0">
      <h2 className="text-lg font-bold">Progress</h2>
      {students.length === 0 ? (
        <Card><CardContent className="pt-6 text-center text-muted-foreground">No students linked.</CardContent></Card>
      ) : (
        students.map(s => (
          <Card key={s.id}>
            <CardContent className="pt-4">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-14 h-14 rounded-full flex items-center justify-center text-white text-lg font-bold"
                  style={{ backgroundColor: s.beltColor || branding?.primaryColor || "#666" }}>
                  {s.firstName?.charAt(0)}{s.lastName?.charAt(0)}
                </div>
                <div>
                  <p className="font-bold text-lg">{s.firstName} {s.lastName}</p>
                  <div className="flex items-center gap-2 mt-1">
                    {s.beltColor && <div className="w-4 h-4 rounded-full border" style={{ backgroundColor: s.beltColor }} />}
                    <span className="text-sm">{s.rank || "Not ranked"}</span>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 rounded-lg bg-muted/50">
                  <p className="text-2xl font-bold" style={{ color: branding?.primaryColor }}>{s.attendanceRate ?? 0}%</p>
                  <p className="text-xs text-muted-foreground">Attendance Rate</p>
                </div>
                <div className="text-center p-3 rounded-lg bg-muted/50">
                  <p className="text-sm font-medium">{s.lastAttendance ? new Date(s.lastAttendance).toLocaleDateString("en-GB") : "—"}</p>
                  <p className="text-xs text-muted-foreground">Last Session</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}

function TimetablePage() {
  const { token, branding } = useSchool();
  const [timetable, setTimetable] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    schoolApi("/api/school-app/timetable", token)
      .then(data => { setTimetable(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [token]);

  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const grouped = useMemo(() => {
    const map: Record<string, any[]> = {};
    days.forEach(d => { map[d] = []; });
    timetable.forEach(c => { if (map[c.day]) map[c.day].push(c); });
    return Object.entries(map).filter(([, cls]) => cls.length > 0);
  }, [timetable]);

  return (
    <div className="space-y-4 pb-20 sm:pb-0">
      <h2 className="text-lg font-bold">Timetable</h2>
      {loading ? (
        <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
      ) : grouped.length === 0 ? (
        <Card><CardContent className="pt-6 text-center text-muted-foreground">No classes scheduled.</CardContent></Card>
      ) : (
        grouped.map(([day, cls]) => (
          <Card key={day}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium" style={{ color: branding?.primaryColor }}>{day}</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-2">
                {(cls as any[]).sort((a, b) => (a.time || "").localeCompare(b.time || "")).map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between py-2 border-b last:border-0">
                    <div>
                      <p className="font-medium text-sm">{c.name}</p>
                      <p className="text-xs text-muted-foreground">{c.instructor} • {c.location || "TBC"} • {c.level || "All levels"}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm font-medium">{c.time}</p>
                      <p className="text-xs text-muted-foreground">{c.duration} min</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}

function AnnouncementsPage() {
  const { token, branding } = useSchool();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    schoolApi("/api/school-app/announcements", token)
      .then(data => { setItems(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [token]);

  return (
    <div className="space-y-4 pb-20 sm:pb-0">
      <h2 className="text-lg font-bold">Announcements</h2>
      {loading ? (
        <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
      ) : items.length === 0 ? (
        <Card><CardContent className="pt-6 text-center text-muted-foreground">No announcements yet.</CardContent></Card>
      ) : (
        items.map(a => (
          <Card key={a.id}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{a.title}</CardTitle>
                {a.priority === "urgent" && <Badge variant="destructive" className="text-xs">Urgent</Badge>}
              </div>
              <CardDescription>{a.createdAt ? new Date(a.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : ""}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-wrap">{a.content}</p>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
