import { useState, useEffect, useRef, createContext, useContext, useMemo, useCallback } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Loader2, LogOut, Home, Calendar, BarChart3, Clock, Megaphone, User, CheckCircle2, XCircle, Download, Menu, X, QrCode, Camera, Award, Star, Trophy, Medal, Crown, Target, Zap, Flame, GraduationCap, CheckCircle, Building2, ExternalLink, MessageSquare, Share, Smartphone, BookOpen, FileText, Eye } from "lucide-react";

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

function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try { return sessionStorage.getItem("pwa-install-dismissed") === "1"; } catch { return false; }
  });

  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone) {
      setIsInstalled(true);
      return;
    }
    const handler = (e: Event) => { e.preventDefault(); setDeferredPrompt(e); };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", () => setIsInstalled(true));
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    deferredPrompt.prompt();
    const result = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return result.outcome === "accepted";
  };

  const dismiss = () => {
    setDismissed(true);
    try { sessionStorage.setItem("pwa-install-dismissed", "1"); } catch {}
  };

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
  const isSafari = /Safari/.test(navigator.userAgent) && !/CriOS|Chrome/.test(navigator.userAgent);

  return { deferredPrompt, isInstalled, isIOS, isSafari, install, dismissed, dismiss };
}

function InstallBanner({ variant }: { variant?: "compact" | "full" }) {
  const { branding } = useSchool();
  const { deferredPrompt, isInstalled, isIOS, isSafari, install, dismissed, dismiss } = useInstallPrompt();

  if (isInstalled || dismissed) return null;
  const showNativePrompt = !!deferredPrompt;
  const showIOSGuide = isIOS;

  if (!showNativePrompt && !showIOSGuide) return null;

  if (variant === "compact") {
    return (
      <div className="flex items-center gap-3 p-3 rounded-lg border bg-gradient-to-r from-primary/5 to-primary/10 dark:from-primary/10 dark:to-primary/20" data-testid="banner-install-app">
        <Smartphone className="w-8 h-8 text-primary shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium">Install {branding?.schoolName || "this app"}</p>
          <p className="text-xs text-muted-foreground">Add to your home screen for quick access</p>
        </div>
        {showNativePrompt ? (
          <Button size="sm" onClick={install} style={{ backgroundColor: branding?.primaryColor }} data-testid="button-install-app">
            <Download className="w-3 h-3 mr-1" /> Install
          </Button>
        ) : showIOSGuide ? (
          <div className="text-xs text-right text-muted-foreground shrink-0">
            <span>Tap <Share className="w-3 h-3 inline" /> then</span><br />
            <span className="font-medium">"Add to Home Screen"</span>
          </div>
        ) : null}
        <button onClick={dismiss} className="text-muted-foreground hover:text-foreground p-1" data-testid="button-dismiss-install">
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <Card className="border-primary/30 bg-gradient-to-br from-primary/5 to-primary/10 dark:from-primary/10 dark:to-primary/20" data-testid="card-install-app">
      <CardContent className="pt-6 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center text-white text-2xl font-bold shadow-lg"
          style={{ backgroundColor: branding?.primaryColor || "#dc2626" }}>
          {branding?.logoUrl ? (
            <img src={branding.logoUrl} alt="" className="w-12 h-12 object-contain" />
          ) : (
            branding?.schoolName?.charAt(0) || "B"
          )}
        </div>
        <div>
          <h3 className="font-bold text-lg">Install {branding?.schoolName}</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Add this app to your home screen for the best experience — quick access, full screen, and works offline.
          </p>
        </div>
        {showNativePrompt ? (
          <Button className="w-full" onClick={install} style={{ backgroundColor: branding?.primaryColor }} data-testid="button-install-app-full">
            <Download className="w-4 h-4 mr-2" /> Install App
          </Button>
        ) : showIOSGuide ? (
          <div className="space-y-3 text-left p-4 rounded-lg bg-background/60">
            <p className="text-sm font-medium">How to install on iPhone/iPad:</p>
            <div className="space-y-2 text-sm text-muted-foreground">
              <div className="flex items-start gap-2">
                <span className="bg-primary text-primary-foreground w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0">1</span>
                <span>Tap the <Share className="w-4 h-4 inline mx-0.5" /> <strong>Share</strong> button at the bottom of Safari</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="bg-primary text-primary-foreground w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0">2</span>
                <span>Scroll down and tap <strong>"Add to Home Screen"</strong></span>
              </div>
              <div className="flex items-start gap-2">
                <span className="bg-primary text-primary-foreground w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0">3</span>
                <span>Tap <strong>"Add"</strong> in the top right corner</span>
              </div>
            </div>
          </div>
        ) : null}
        <button onClick={dismiss} className="text-xs text-muted-foreground hover:text-foreground underline" data-testid="button-dismiss-install-full">
          Maybe later
        </button>
      </CardContent>
    </Card>
  );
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
    const manifestUrl = `/api/schools/${slug}/manifest.json`;
    let existingLink = document.querySelector('link[rel="manifest"]') as HTMLLinkElement;
    const originalHref = existingLink?.href;
    if (existingLink) {
      existingLink.href = manifestUrl;
    } else {
      existingLink = document.createElement("link");
      existingLink.rel = "manifest";
      existingLink.href = manifestUrl;
      document.head.appendChild(existingLink);
    }
    if (branding?.schoolName) {
      document.title = branding.schoolName;
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) metaTheme.setAttribute("content", branding.primaryColor || "#dc2626");
      const appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
      if (appleTitle) appleTitle.setAttribute("content", branding.schoolName);
    }
    return () => {
      if (existingLink && originalHref) existingLink.href = originalHref;
      document.title = "Budo Attendance";
    };
  }, [slug, branding]);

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
      <div className="w-full max-w-sm space-y-4">
        <Card>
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
        <InstallBanner variant="compact" />
      </div>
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
        <div className="w-full max-w-sm space-y-4">
          <Card>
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
          <InstallBanner variant="full" />
        </div>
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

  const modules = branding?.enabledModules || ["dashboard", "attendance", "progress", "awards", "timetable", "announcements", "training"];
  const navItems = [
    { key: "dashboard", label: "Home", icon: Home },
    { key: "checkin", label: "Check In", icon: QrCode },
    { key: "attendance", label: "Attendance", icon: Calendar },
    { key: "progress", label: "Progress", icon: BarChart3 },
    { key: "awards", label: "Awards", icon: Award },
    { key: "timetable", label: "Timetable", icon: Clock },
    { key: "announcements", label: "News", icon: Megaphone },
    { key: "training", label: "Training", icon: BookOpen },
    { key: "partners", label: "Partners", icon: Building2 },
  ].filter(n => n.key === "checkin" || n.key === "training" || modules.includes(n.key));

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
        {activeTab === "checkin" && <CheckInPage />}
        {activeTab === "attendance" && <AttendancePage />}
        {activeTab === "progress" && <ProgressPage />}
        {activeTab === "awards" && <AwardsPage />}
        {activeTab === "timetable" && <TimetablePage />}
        {activeTab === "announcements" && <AnnouncementsPage />}
        {activeTab === "training" && <TrainingPage />}
        {activeTab === "partners" && <PartnersPage />}
      </main>

      <nav className="sm:hidden fixed bottom-0 left-0 right-0 border-t bg-white dark:bg-gray-900 z-50">
        <div className="flex justify-around py-2 overflow-x-auto">
          {navItems.map(n => (
            <button key={n.key} onClick={() => setActiveTab(n.key)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 text-xs shrink-0 ${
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

function CheckInPage() {
  const { token, students, branding } = useSchool();
  const { toast } = useToast();
  const [selectedStudent, setSelectedStudent] = useState<string>(students.length === 1 ? students[0].id : "");
  const [scannerActive, setScannerActive] = useState(false);
  const [scanResult, setScanResult] = useState<{ success: boolean; message: string } | null>(null);
  const [scanSubmitting, setScanSubmitting] = useState(false);
  const scannerRef = useRef<any>(null);

  const stopScanner = useCallback(() => {
    if (scannerRef.current) {
      scannerRef.current.stop().catch(() => {});
      scannerRef.current = null;
    }
    setScannerActive(false);
  }, []);

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, []);

  const parseQrUrl = (text: string): { token: string; type: "permanent" | "session" } | null => {
    let pathname = text;
    try {
      const parsed = new URL(text, window.location.origin);
      pathname = parsed.pathname;
    } catch {}
    const permanentMatch = pathname.match(/\/permanent-check-in\/(.+)/);
    if (permanentMatch) return { token: permanentMatch[1], type: "permanent" };
    const sessionMatch = pathname.match(/\/check-in\/(.+)/);
    if (sessionMatch) return { token: sessionMatch[1], type: "session" };
    return null;
  };

  const handleQrScan = useCallback(async (decodedText: string) => {
    if (scanSubmitting || !selectedStudent) return;

    const parsed = parseQrUrl(decodedText);
    if (!parsed) {
      setScanResult({ success: false, message: "This doesn't look like a valid attendance QR code." });
      return;
    }

    stopScanner();
    setScanSubmitting(true);
    setScanResult(null);

    try {
      const res = await fetch(`/api/school-app/qr-checkin/${selectedStudent}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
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
  }, [selectedStudent, token, scanSubmitting, stopScanner]);

  const startScanner = useCallback(async () => {
    setScanResult(null);
    setScannerActive(true);

    setTimeout(async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        const scanner = new Html5Qrcode("school-app-qr-reader");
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

  const selectedStudentInfo = students.find(s => s.id === selectedStudent);

  return (
    <div className="space-y-4 pb-20 sm:pb-0">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <QrCode className="w-5 h-5" style={{ color: branding?.primaryColor }} />
            QR Attendance Check-In
          </CardTitle>
          <CardDescription>Scan a class QR code to record attendance</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {students.length > 1 && (
            <div className="space-y-2">
              <Label>Select Student</Label>
              <Select value={selectedStudent} onValueChange={setSelectedStudent}>
                <SelectTrigger data-testid="select-checkin-student">
                  <SelectValue placeholder="Choose a student..." />
                </SelectTrigger>
                <SelectContent>
                  {students.filter(s => s.status !== "inactive").map(s => (
                    <SelectItem key={s.id} value={s.id} data-testid={`option-student-${s.id}`}>
                      {s.firstName} {s.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {selectedStudent && selectedStudentInfo && (
            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
              {selectedStudentInfo.photoUrl ? (
                <img src={selectedStudentInfo.photoUrl} alt="" className="w-10 h-10 rounded-full object-cover" />
              ) : (
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold"
                  style={{ backgroundColor: branding?.primaryColor }}>
                  {selectedStudentInfo.firstName?.charAt(0)}
                </div>
              )}
              <div>
                <p className="font-medium text-sm">{selectedStudentInfo.firstName} {selectedStudentInfo.lastName}</p>
                {selectedStudentInfo.rank && (
                  <p className="text-xs text-muted-foreground">{selectedStudentInfo.rank}</p>
                )}
              </div>
            </div>
          )}

          {!selectedStudent && students.length > 1 && (
            <p className="text-sm text-muted-foreground text-center py-4">Please select a student first</p>
          )}

          {selectedStudent && !scannerActive && !scanResult && (
            <Button
              onClick={startScanner}
              className="w-full h-12 text-base"
              style={{ backgroundColor: branding?.primaryColor }}
              data-testid="button-start-scanner"
            >
              <Camera className="w-5 h-5 mr-2" />
              Scan QR Code
            </Button>
          )}

          {scannerActive && (
            <div className="space-y-3">
              <div id="school-app-qr-reader" className="rounded-lg overflow-hidden" />
              <Button variant="outline" onClick={stopScanner} className="w-full" data-testid="button-stop-scanner">
                Cancel Scan
              </Button>
            </div>
          )}

          {scanSubmitting && (
            <div className="flex items-center justify-center gap-2 py-6">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Checking in...</span>
            </div>
          )}

          {scanResult && (
            <div className={`p-4 rounded-lg border ${scanResult.success ? "bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800" : "bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800"}`}>
              <div className="flex items-center gap-3">
                {scanResult.success ? (
                  <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0" />
                ) : (
                  <XCircle className="w-6 h-6 text-red-600 shrink-0" />
                )}
                <p className={`text-sm font-medium ${scanResult.success ? "text-green-800 dark:text-green-200" : "text-red-800 dark:text-red-200"}`}
                  data-testid="text-scan-result">
                  {scanResult.message}
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => { setScanResult(null); }}
                className="w-full mt-3"
                data-testid="button-scan-again"
              >
                <QrCode className="w-4 h-4 mr-2" />
                Scan Another
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function DashboardPage() {
  const { students, branding, token } = useSchool();
  const [dashData, setDashData] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);

  useEffect(() => {
    schoolApi("/api/school-app/dashboard", token).then(setDashData).catch(() => {});
  }, [token]);

  useEffect(() => {
    if (students.length === 0) return;
    Promise.all(
      students.map(s => schoolApi(`/api/school-app/messages/${s.id}`, token).catch(() => []))
    ).then(results => {
      const all = results.flat().sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setMessages(all);
    });
  }, [token, students]);

  const markRead = async (id: string) => {
    try {
      await fetch(`/api/school-app/messages/${id}/read`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      setMessages(prev => prev.map(m => m.id === id ? { ...m, isRead: 1 } : m));
    } catch {}
  };

  return (
    <div className="space-y-6 pb-20 sm:pb-0">
      <div>
        <h2 className="text-lg font-bold" data-testid="text-dashboard-title">Dashboard</h2>
        <p className="text-sm text-muted-foreground">Welcome to {branding?.schoolName}</p>
      </div>

      <InstallBanner variant="compact" />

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

      {messages.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <MessageSquare className="w-4 h-4" />
              Messages
              {messages.filter(m => !m.isRead).length > 0 && (
                <Badge variant="destructive" className="text-xs ml-1">{messages.filter(m => !m.isRead).length} new</Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {messages.slice(0, 10).map((msg: any) => {
                const student = students.find(s => s.id === msg.studentId);
                return (
                  <div key={msg.id}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${!msg.isRead ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800' : 'bg-muted/30'}`}
                    onClick={() => !msg.isRead && markRead(msg.id)}
                    data-testid={`message-${msg.id}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className={`text-sm font-medium truncate ${!msg.isRead ? 'font-semibold' : ''}`}>{msg.title}</p>
                          {!msg.isRead && <span className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0" />}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{msg.content}</p>
                        <div className="flex items-center gap-2 mt-1.5 text-xs text-muted-foreground">
                          {student && <span>For {student.firstName}</span>}
                          <span>{msg.createdAt ? new Date(msg.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : ""}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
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

function AwardsPage() {
  const { token, students, branding } = useSchool();
  const [selectedStudent, setSelectedStudent] = useState<string>("");
  const [awardsTab, setAwardsTab] = useState("points");
  const [awards, setAwards] = useState<any[]>([]);
  const [earnedBadges, setEarnedBadges] = useState<any[]>([]);
  const [availableBadges, setAvailableBadges] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const active = students.filter(s => s.status !== "inactive");
    if (active.length === 1 && !selectedStudent) {
      setSelectedStudent(active[0].id);
    }
  }, [students, selectedStudent]);

  const fetchAll = useCallback(async (studentId: string) => {
    setLoading(true);
    try {
      const [awardsRes, badgesRes, availableRes, leaderboardRes] = await Promise.all([
        schoolApi(`/api/school-app/awards/${studentId}`, token),
        schoolApi(`/api/school-app/badges/${studentId}`, token),
        schoolApi(`/api/school-app/available-badges/${studentId}`, token),
        schoolApi(`/api/school-app/leaderboard?limit=20`, token),
      ]);
      setAwards(awardsRes || []);
      setEarnedBadges(badgesRes || []);
      setAvailableBadges(availableRes || []);
      setLeaderboard(leaderboardRes || []);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (selectedStudent) fetchAll(selectedStudent);
  }, [selectedStudent, fetchAll]);

  const totalPoints = awards.reduce((sum: number, a: any) => sum + (a.pointsAwarded || 0), 0);

  const getBadgeIcon = (iconName: string, color: string, size: string = "w-6 h-6") => {
    const s = { color };
    switch (iconName) {
      case "trophy": return <Trophy className={size} style={s} />;
      case "star": return <Star className={size} style={s} />;
      case "medal": return <Medal className={size} style={s} />;
      case "target": return <Target className={size} style={s} />;
      case "zap": return <Zap className={size} style={s} />;
      case "crown": return <Crown className={size} style={s} />;
      case "flame": return <Flame className={size} style={s} />;
      case "graduation-cap": return <GraduationCap className={size} style={s} />;
      case "calendar": return <Calendar className={size} style={s} />;
      case "check-circle": return <CheckCircle className={size} style={s} />;
      default: return <Award className={size} style={s} />;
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

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  };

  return (
    <div className="space-y-4 pb-20 sm:pb-0">
      <h2 className="text-lg font-bold">Awards & Points</h2>

      {students.length > 1 && (
        <Select value={selectedStudent} onValueChange={setSelectedStudent}>
          <SelectTrigger data-testid="select-awards-student">
            <SelectValue placeholder="Choose a student..." />
          </SelectTrigger>
          <SelectContent>
            {students.filter(s => s.status !== "inactive").map(s => (
              <SelectItem key={s.id} value={s.id} data-testid={`option-awards-student-${s.id}`}>
                {s.firstName} {s.lastName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {!selectedStudent && students.length > 1 && (
        <Card><CardContent className="pt-6 text-center text-muted-foreground">Please select a student first.</CardContent></Card>
      )}

      {selectedStudent && loading && (
        <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
      )}

      {selectedStudent && !loading && (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Card>
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-bold" style={{ color: branding?.primaryColor }}>{totalPoints}</p>
                <p className="text-xs text-muted-foreground">Total Points</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-bold" style={{ color: branding?.primaryColor }}>{earnedBadges.length}</p>
                <p className="text-xs text-muted-foreground">Badges Earned</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 text-center">
                <p className="text-2xl font-bold" style={{ color: branding?.primaryColor }}>{awards.length}</p>
                <p className="text-xs text-muted-foreground">Awards</p>
              </CardContent>
            </Card>
          </div>

          <Tabs value={awardsTab} onValueChange={setAwardsTab}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="points" data-testid="tab-points">
                <Star className="w-4 h-4 mr-1" /> Points
              </TabsTrigger>
              <TabsTrigger value="badges" data-testid="tab-badges">
                <Medal className="w-4 h-4 mr-1" /> Badges
              </TabsTrigger>
              <TabsTrigger value="leaderboard" data-testid="tab-leaderboard">
                <Trophy className="w-4 h-4 mr-1" /> Ranks
              </TabsTrigger>
            </TabsList>

            <TabsContent value="points">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Points History</CardTitle>
                </CardHeader>
                <CardContent>
                  {awards.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Star className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No awards yet</p>
                      <p className="text-sm mt-2">Keep training to earn your first points!</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {awards.map((a: any) => (
                        <div key={a.id} className="flex items-center justify-between py-2 border-b last:border-0" data-testid={`award-entry-${a.id}`}>
                          <div>
                            <p className="font-medium text-sm">{a.awardTypeName}</p>
                            <p className="text-xs text-muted-foreground">{formatDate(a.awardedAt)}{a.note ? ` — ${a.note}` : ""}</p>
                          </div>
                          <Badge variant="secondary">+{a.pointsAwarded}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="badges">
              <div className="space-y-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Medal className="w-5 h-5 text-yellow-500" /> Earned Badges
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {earnedBadges.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Medal className="w-12 h-12 mx-auto mb-4 opacity-50" />
                        <p>No badges earned yet</p>
                        <p className="text-sm mt-2">Keep training to earn your first badge!</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {earnedBadges.map((badge: any) => (
                          <div key={badge.id} className="flex flex-col items-center p-3 rounded-lg border bg-gradient-to-b from-background to-muted/30" data-testid={`badge-earned-${badge.id}`}>
                            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-yellow-400/20 to-amber-600/20 flex items-center justify-center mb-2">
                              {getBadgeIcon(badge.iconName, badge.iconColor, "w-7 h-7")}
                            </div>
                            <h4 className="font-medium text-center text-xs">{badge.badgeName}</h4>
                            {badge.description && <p className="text-xs text-muted-foreground text-center mt-0.5 line-clamp-2">{badge.description}</p>}
                            <div className="flex items-center gap-1 mt-1">
                              <Star className="w-3 h-3 text-yellow-500" />
                              <span className="text-xs font-medium">{badge.pointsValue} pts</span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">Earned: {formatDate(badge.earnedAt)}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Target className="w-5 h-5" /> Badges to Earn
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {availableBadges.filter((b: any) => !b.earned).length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Trophy className="w-12 h-12 mx-auto mb-4 opacity-50" />
                        <p>You've earned all available badges!</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {availableBadges.filter((b: any) => !b.earned).map((badge: any) => (
                          <div key={badge.id} className="flex flex-col items-center p-3 rounded-lg border border-dashed opacity-60 hover:opacity-100 transition-opacity" data-testid={`badge-available-${badge.id}`}>
                            <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mb-2">
                              {getBadgeIcon(badge.iconName || "award", badge.iconColor || "#9CA3AF", "w-7 h-7")}
                            </div>
                            <h4 className="font-medium text-center text-xs">{badge.name}</h4>
                            {badge.criteria && <p className="text-xs text-muted-foreground text-center mt-0.5 line-clamp-2">{badge.criteria}</p>}
                            {badge.pointsValue > 0 && (
                              <div className="flex items-center gap-1 mt-1">
                                <Star className="w-3 h-3 text-muted-foreground" />
                                <span className="text-xs text-muted-foreground">{badge.pointsValue} pts</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="leaderboard">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-yellow-500" /> School Leaderboard
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {leaderboard.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Trophy className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No leaderboard data yet</p>
                      <p className="text-sm mt-2">Start earning points to see the rankings!</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {leaderboard.map((entry: any) => (
                        <div key={entry.studentId}
                          className={`flex items-center gap-3 p-3 rounded-lg border ${entry.isCurrentStudent ? "bg-primary/5 border-primary/30 ring-2 ring-primary/20" : "hover:bg-muted/50"}`}
                          data-testid={`leaderboard-entry-${entry.studentId}`}>
                          <div className="w-8 flex items-center justify-center">
                            {getRankMedal(entry.rank)}
                          </div>
                          <div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                            style={{ backgroundColor: branding?.primaryColor || "#666" }}>
                            {entry.studentName?.split(" ").map((n: string) => n[0]).join("")}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className={`font-medium text-sm truncate ${entry.isCurrentStudent ? "text-primary" : ""}`}>
                              {entry.studentName}
                              {entry.isCurrentStudent && <span className="ml-1 text-xs">(You)</span>}
                            </h4>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground">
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
                            <div className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              entry.rank === 1 ? "bg-yellow-100 text-yellow-800" :
                              entry.rank === 2 ? "bg-gray-100 text-gray-800" :
                              "bg-amber-100 text-amber-800"
                            }`}>
                              {entry.rank === 1 ? "1st" : entry.rank === 2 ? "2nd" : "3rd"}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}

function TrainingPage() {
  const { token, students, branding } = useSchool();
  const [selectedStudent, setSelectedStudent] = useState<string>("");
  const [trainingData, setTrainingData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const active = students.filter(s => s.status !== "inactive");
    if (active.length === 1 && !selectedStudent) {
      setSelectedStudent(active[0].id);
    }
  }, [students, selectedStudent]);

  const fetchTraining = useCallback(async (studentId: string) => {
    setLoading(true);
    try {
      const data = await schoolApi(`/api/school-app/training/${studentId}`, token);
      setTrainingData(data);
    } catch {
      setTrainingData(null);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (selectedStudent) fetchTraining(selectedStudent);
  }, [selectedStudent, fetchTraining]);

  const handleViewDocument = (docId: string) => {
    const tokenStr = token || "";
    window.open(`/api/school-app/training-document/${docId}/download?token=${encodeURIComponent(tokenStr)}`, "_blank");
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "";
    return new Date(dateStr).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed": return <Badge className="bg-green-500" data-testid={`badge-status-${status}`}>Completed</Badge>;
      case "in_progress": return <Badge className="bg-blue-500" data-testid={`badge-status-${status}`}>In Progress</Badge>;
      case "viewed": return <Badge className="bg-blue-400" data-testid={`badge-status-${status}`}>Viewed</Badge>;
      case "assigned": return <Badge variant="secondary" data-testid={`badge-status-${status}`}>Assigned</Badge>;
      default: return <Badge variant="secondary" data-testid={`badge-status-${status}`}>{status}</Badge>;
    }
  };

  if (!selectedStudent && students.filter(s => s.status !== "inactive").length > 1) {
    return (
      <div className="space-y-4 pb-20 sm:pb-0">
        <h2 className="text-lg font-bold" data-testid="text-training-title">Leadership Training</h2>
        <Select value={selectedStudent} onValueChange={setSelectedStudent}>
          <SelectTrigger data-testid="select-training-student">
            <SelectValue placeholder="Choose a student..." />
          </SelectTrigger>
          <SelectContent>
            {students.filter(s => s.status !== "inactive").map(s => (
              <SelectItem key={s.id} value={s.id} data-testid={`option-training-student-${s.id}`}>
                {s.firstName} {s.lastName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: branding?.primaryColor }} />
      </div>
    );
  }

  if (!trainingData?.isLeadershipMember) {
    return (
      <div className="space-y-4 pb-20 sm:pb-0">
        <h2 className="text-lg font-bold" data-testid="text-training-title">Leadership Training</h2>
        {students.length > 1 && (
          <Select value={selectedStudent} onValueChange={setSelectedStudent}>
            <SelectTrigger data-testid="select-training-student">
              <SelectValue placeholder="Choose a student..." />
            </SelectTrigger>
            <SelectContent>
              {students.filter(s => s.status !== "inactive").map(s => (
                <SelectItem key={s.id} value={s.id} data-testid={`option-training-student-${s.id}`}>
                  {s.firstName} {s.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Card>
          <CardContent className="pt-6 text-center">
            <GraduationCap className="w-12 h-12 mx-auto mb-3 text-muted-foreground" />
            <p className="font-medium" data-testid="text-no-leadership">Not enrolled in Leadership Programme</p>
            <p className="text-sm text-muted-foreground mt-1">Contact your instructor for more information about the leadership programme.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-20 sm:pb-0">
      <h2 className="text-lg font-bold" data-testid="text-training-title">Leadership Training</h2>

      {students.length > 1 && (
        <Select value={selectedStudent} onValueChange={setSelectedStudent}>
          <SelectTrigger data-testid="select-training-student">
            <SelectValue placeholder="Choose a student..." />
          </SelectTrigger>
          <SelectContent>
            {students.filter(s => s.status !== "inactive").map(s => (
              <SelectItem key={s.id} value={s.id} data-testid={`option-training-student-${s.id}`}>
                {s.firstName} {s.lastName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {trainingData.documents?.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground mb-2">Training Modules</h3>
          <div className="space-y-2">
            {trainingData.documents.map((doc: any) => (
              <Card key={doc.id} data-testid={`card-training-doc-${doc.id}`}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-primary/10" style={{ color: branding?.primaryColor }}>
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate" data-testid={`text-doc-title-${doc.id}`}>{doc.title}</p>
                    {doc.description && <p className="text-xs text-muted-foreground truncate">{doc.description}</p>}
                  </div>
                  <Button size="sm" variant="outline" onClick={() => handleViewDocument(doc.id)} data-testid={`button-view-doc-${doc.id}`}>
                    <Eye className="w-4 h-4 mr-1" />
                    View
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {trainingData.assignments?.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground mb-2">Assigned Tasks</h3>
          <div className="space-y-2">
            {trainingData.assignments.map((a: any) => (
              <Card key={a.id} data-testid={`card-assignment-${a.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm" data-testid={`text-assignment-title-${a.id}`}>{a.title}</p>
                      {a.customMessage && <p className="text-xs text-muted-foreground mt-1">{a.customMessage}</p>}
                      <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                        <span>Assigned: {formatDate(a.assignedAt)}</span>
                        {a.dueDate && <span>Due: {formatDate(a.dueDate)}</span>}
                      </div>
                    </div>
                    {getStatusBadge(a.status)}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {(!trainingData.assignments?.length && !trainingData.documents?.length) && (
        <Card>
          <CardContent className="pt-6 text-center">
            <BookOpen className="w-12 h-12 mx-auto mb-3 text-muted-foreground" />
            <p className="font-medium" data-testid="text-no-training">No training assigned yet</p>
            <p className="text-sm text-muted-foreground mt-1">Your instructor will assign training modules when ready.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function PartnersPage() {
  const { token, branding } = useSchool();
  const [partners, setPartners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    schoolApi("/api/school-app/partner-businesses", token)
      .then(data => { setPartners(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [token]);

  return (
    <div className="space-y-4 pb-20 sm:pb-0">
      <h2 className="text-lg font-bold">Our Partners</h2>
      {loading ? (
        <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
      ) : partners.length === 0 ? (
        <Card><CardContent className="pt-6 text-center text-muted-foreground">No partner businesses listed yet.</CardContent></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {partners.map(p => (
            <Card key={p.id} className="overflow-hidden hover:shadow-md transition-shadow cursor-pointer" data-testid={`partner-card-${p.id}`}>
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="block">
                <CardContent className="p-4 flex items-start gap-4">
                  {p.logoPath ? (
                    <img src={p.logoPath} alt={p.name} className="w-16 h-16 object-contain rounded-lg flex-shrink-0 bg-muted p-1" />
                  ) : (
                    <div className="w-16 h-16 bg-muted rounded-lg flex items-center justify-center flex-shrink-0">
                      <Building2 className="w-8 h-8 text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-semibold text-sm truncate">{p.name}</h3>
                      <ExternalLink className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                    </div>
                    {p.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{p.description}</p>}
                    <p className="text-xs mt-1 truncate" style={{ color: branding?.primaryColor || "#3b82f6" }}>{p.url}</p>
                  </div>
                </CardContent>
              </a>
            </Card>
          ))}
        </div>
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
      <h2 className="text-lg font-bold">News</h2>
      {loading ? (
        <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
      ) : items.length === 0 ? (
        <Card><CardContent className="pt-6 text-center text-muted-foreground">No news yet.</CardContent></Card>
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
