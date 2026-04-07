import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import {
  Home, BookOpen, Users, ClipboardList, MoreHorizontal,
  LogOut, ChevronRight, ChevronLeft, Check, X, Clock, Search, Loader2,
  Calendar, MapPin, User, Bell, FileText, Lock, Settings,
  Download, Share, Plus, Minus, AlertCircle, PlayCircle,
  UserCheck, Smartphone, CheckCircle2, XCircle, Timer, Star
} from "lucide-react";
import DOMPurify from "dompurify";

function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html);
}

interface SchoolBranding {
  schoolName: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  welcomeMessage: string;
  slug: string;
}

interface InstructorData {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
}

interface ClassItem {
  id: string;
  name: string;
  time: string;
  day: string;
  duration: number;
  location: string;
  level: string;
  enrolled: number;
  capacity: number;
  classType: string;
}

interface StudentRegister {
  id: string;
  firstName: string;
  lastName: string;
  rank: string | null;
  beltColor: string | null;
  status: "present" | "absent" | "late" | null;
}

interface Announcement {
  id: string;
  title: string;
  content: string;
  createdAt: string;
}

interface PlanSection {
  name: string;
  content: string;
}

interface LessonPlan {
  id: string;
  title: string;
  description: string | null;
  content: string | null;
  sections: string | null;
  category: string | null;
  fileName: string | null;
  filePath: boolean;
  createdAt: string | null;
  pushedAt: string | null;
}

interface StudentItem {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  rank: string | null;
  beltColor: string | null;
  status: string;
  phone: string | null;
}

type AppScreen = "home" | "classes" | "students" | "plans" | "messages" | "more";

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) } : null;
}

function brandBg(color: string, opacity: number = 0.08): string {
  const rgb = hexToRgb(color);
  if (!rgb) return `rgba(22, 163, 74, ${opacity})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${opacity})`;
}

export default function InstructorApp({ slug }: { slug: string }) {
  const [, navigate] = useLocation();
  const pathParts = window.location.pathname.split("/");
  const subPath = pathParts.slice(3).join("/");

  if (subPath.startsWith("invite/")) {
    const token = subPath.replace("invite/", "");
    return <InvitePage slug={slug} token={token} />;
  }

  if (subPath === "login" || subPath === "") {
    const token = localStorage.getItem(`instructor_${slug}_token`);
    if (token) {
      return <InstructorAppMain slug={slug} />;
    }
    return <LoginPage slug={slug} />;
  }

  if (subPath === "app") {
    const token = localStorage.getItem(`instructor_${slug}_token`);
    if (!token) {
      return <LoginPage slug={slug} />;
    }
    return <InstructorAppMain slug={slug} />;
  }

  return <LoginPage slug={slug} />;
}

function InvitePage({ slug, token }: { slug: string; token: string }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [invite, setInvite] = useState<any>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch(`/api/instructor-app/invite/${token}/validate`)
      .then(r => r.json().then(d => ({ ok: r.ok, data: d })))
      .then(({ ok, data }) => {
        if (!ok) setError(data.message || "Invalid invite");
        else setInvite(data);
      })
      .catch(() => setError("Failed to validate invite"))
      .finally(() => setLoading(false));
  }, [token]);

  const handleAccept = async () => {
    if (password.length < 6) return setError("Password must be at least 6 characters");
    if (password !== confirmPassword) return setError("Passwords do not match");
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/instructor-app/invite/${token}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setDone(true);
      setTimeout(() => {
        window.location.href = `/${slug}/instructor/login`;
      }, 2000);
    } catch (e: any) {
      setError(e.message || "Failed to set up account");
    } finally {
      setSubmitting(false);
    }
  };

  const primaryColor = invite?.primaryColor || "#16A34A";

  if (loading) return <FullScreenLoader />;

  if (error && !invite) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 flex items-center justify-center p-5">
        <div className="bg-white rounded-3xl shadow-xl shadow-black/5 p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-5">
            <AlertCircle className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Invite Not Valid</h2>
          <p className="text-gray-500 leading-relaxed">{error}</p>
          <p className="text-gray-400 text-sm mt-6">Please contact your school for a new invite.</p>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 flex items-center justify-center p-5">
        <div className="bg-white rounded-3xl shadow-xl shadow-black/5 p-8 max-w-md w-full text-center">
          <div className="w-20 h-20 rounded-full mx-auto mb-5 flex items-center justify-center" style={{ backgroundColor: primaryColor }}>
            <Check className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">You're All Set!</h2>
          <p className="text-gray-500">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 flex items-center justify-center p-5">
      <div className="bg-white rounded-3xl shadow-xl shadow-black/5 p-8 max-w-md w-full">
        <div className="text-center mb-8">
          {invite?.logoUrl && (
            <img src={invite.logoUrl} alt={invite.schoolName} className="h-16 w-16 object-contain mx-auto mb-4 rounded-2xl shadow-sm" />
          )}
          <h1 className="text-2xl font-bold text-gray-900">{invite?.schoolName}</h1>
          <p className="text-gray-500 mt-2">Set up your instructor account</p>
        </div>

        <div className="rounded-2xl p-4 mb-6" style={{ backgroundColor: brandBg(primaryColor, 0.06) }}>
          <div className="space-y-1.5">
            <p className="text-sm text-gray-700"><span className="text-gray-400 text-xs uppercase tracking-wide">Name</span><br/>{invite?.firstName} {invite?.lastName}</p>
            <p className="text-sm text-gray-700"><span className="text-gray-400 text-xs uppercase tracking-wide">Email</span><br/>{invite?.email}</p>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 rounded-2xl p-4 mb-5 text-sm text-center font-medium">{error}</div>
        )}

        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1.5 block">Create Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 focus:ring-2 focus:border-transparent focus:outline-none text-base transition-shadow"
              style={{ "--tw-ring-color": primaryColor } as any}
              placeholder="At least 6 characters"
              data-testid="input-invite-password"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1.5 block">Confirm Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 focus:ring-2 focus:border-transparent focus:outline-none text-base transition-shadow"
              placeholder="Confirm your password"
              data-testid="input-invite-confirm-password"
            />
          </div>
          <button
            onClick={handleAccept}
            disabled={submitting}
            className="w-full py-4 rounded-2xl text-white font-semibold text-base transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50 shadow-lg shadow-black/10"
            style={{ backgroundColor: primaryColor }}
            data-testid="button-accept-invite"
          >
            {submitting ? (
              <span className="flex items-center justify-center gap-2"><Loader2 className="w-5 h-5 animate-spin" /> Setting up...</span>
            ) : "Create Account & Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}

function LoginPage({ slug }: { slug: string }) {
  const [branding, setBranding] = useState<SchoolBranding | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch(`/api/schools/${slug}/branding`)
      .then(r => r.json().then(d => ({ ok: r.ok, data: d })))
      .then(({ ok, data }) => {
        if (ok) setBranding(data);
        else setError("School not found");
      })
      .catch(() => setError("Failed to load school"))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/instructor-app/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, schoolSlug: slug }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      localStorage.setItem(`instructor_${slug}_token`, data.token);
      localStorage.setItem(`instructor_${slug}_data`, JSON.stringify(data.instructor));
      window.location.href = `/${slug}/instructor/app`;
    } catch (e: any) {
      setError(e.message || "Login failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <FullScreenLoader />;

  if (!branding) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 flex items-center justify-center p-5">
        <div className="bg-white rounded-3xl shadow-xl shadow-black/5 p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-5">
            <AlertCircle className="w-8 h-8 text-gray-300" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">School Not Found</h2>
          <p className="text-gray-500">This school link is not valid.</p>
        </div>
      </div>
    );
  }

  const primary = branding.primaryColor || "#16A34A";

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 flex items-center justify-center p-5">
      <div className="bg-white rounded-3xl shadow-xl shadow-black/5 p-8 max-w-md w-full">
        <div className="text-center mb-8">
          {branding.logoUrl ? (
            <img src={branding.logoUrl} alt={branding.schoolName} className="h-20 w-20 object-contain mx-auto mb-5 rounded-2xl shadow-sm" />
          ) : (
            <div className="w-20 h-20 rounded-2xl mx-auto mb-5 flex items-center justify-center shadow-sm" style={{ backgroundColor: brandBg(primary, 0.1) }}>
              <BookOpen className="w-10 h-10" style={{ color: primary }} />
            </div>
          )}
          <h1 className="text-2xl font-bold text-gray-900">{branding.schoolName}</h1>
          <p className="text-gray-400 mt-2 text-sm">Instructor Portal</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 rounded-2xl p-4 mb-5 text-sm text-center font-medium">{error}</div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1.5 block">Email</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 focus:ring-2 focus:border-transparent focus:outline-none text-base transition-shadow"
              placeholder="your@email.com"
              required
              autoComplete="email"
              data-testid="input-login-email"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1.5 block">Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 focus:ring-2 focus:border-transparent focus:outline-none text-base transition-shadow"
              placeholder="Your password"
              required
              autoComplete="current-password"
              data-testid="input-login-password"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 rounded-2xl text-white font-semibold text-base transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50 shadow-lg shadow-black/10"
            style={{ backgroundColor: primary }}
            data-testid="button-login"
          >
            {submitting ? (
              <span className="flex items-center justify-center gap-2"><Loader2 className="w-5 h-5 animate-spin" /> Logging in...</span>
            ) : "Log In"}
          </button>
        </form>
      </div>
    </div>
  );
}

function InstructorAppMain({ slug }: { slug: string }) {
  const [screen, setScreen] = useState<AppScreen>("home");
  const [registerClassId, setRegisterClassId] = useState<string | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [schoolBranding, setSchoolBranding] = useState<any>(null);

  useEffect(() => {
    const link = document.querySelector('link[rel="manifest"]');
    if (link) link.setAttribute("href", "/manifest-instructor.json");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", "#1e40af");
    return () => {
      if (link) link.setAttribute("href", "/manifest.json");
      if (meta) meta.setAttribute("content", "#dc2626");
    };
  }, []);

  const token = localStorage.getItem(`instructor_${slug}_token`) || "";
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const apiFetch = useCallback(async (url: string, opts?: RequestInit) => {
    const res = await fetch(url, { ...opts, headers: { ...headers, ...(opts?.headers || {}) } });
    if (res.status === 401) {
      localStorage.removeItem(`instructor_${slug}_token`);
      localStorage.removeItem(`instructor_${slug}_data`);
      window.location.href = `/${slug}/instructor/login`;
      throw new Error("Session expired");
    }
    return res;
  }, [slug, token]);

  const handleLogout = () => {
    localStorage.removeItem(`instructor_${slug}_token`);
    localStorage.removeItem(`instructor_${slug}_data`);
    window.location.href = `/${slug}/instructor/login`;
  };

  if (registerClassId) {
    return (
      <RegisterScreen
        slug={slug}
        classId={registerClassId}
        apiFetch={apiFetch}
        onBack={() => setRegisterClassId(null)}
      />
    );
  }

  if (selectedPlanId) {
    return (
      <PlanDetailScreen
        slug={slug}
        planId={selectedPlanId}
        apiFetch={apiFetch}
        onBack={() => setSelectedPlanId(null)}
      />
    );
  }

  const primary = schoolBranding?.primaryColor || "#16A34A";

  return (
    <div className="min-h-screen bg-[#f8f9fb] flex flex-col">
      <div className="flex-1 overflow-y-auto pb-24 max-w-2xl mx-auto w-full">
        {screen === "home" && <HomeScreen slug={slug} apiFetch={apiFetch} onOpenRegister={setRegisterClassId} onBranding={setSchoolBranding} />}
        {screen === "classes" && <ClassesScreen slug={slug} apiFetch={apiFetch} onOpenRegister={setRegisterClassId} />}
        {screen === "students" && <StudentsScreen slug={slug} apiFetch={apiFetch} />}
        {screen === "messages" && <MessagesScreen slug={slug} apiFetch={apiFetch} primary={primary} />}
        {screen === "plans" && <PlansScreen slug={slug} apiFetch={apiFetch} onSelectPlan={setSelectedPlanId} />}
        {screen === "more" && <MoreScreen slug={slug} apiFetch={apiFetch} onLogout={handleLogout} onNavigate={setScreen} />}
      </div>

      <nav className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-lg border-t border-gray-100 z-50 safe-area-bottom">
        <div className="max-w-2xl mx-auto flex items-center justify-around py-1.5 px-2">
          {([
            { key: "home", icon: Home, label: "Home" },
            { key: "classes", icon: BookOpen, label: "Classes" },
            { key: "messages", icon: Bell, label: "Messages" },
            { key: "students", icon: Users, label: "Students" },
            { key: "more", icon: MoreHorizontal, label: "More" },
          ] as const).map(item => {
            const isActive = screen === item.key || (item.key === "more" && screen === "plans");
            return (
              <button
                key={item.key}
                onClick={() => setScreen(item.key)}
                className={`flex flex-col items-center gap-0.5 py-2 px-4 rounded-xl transition-all ${isActive ? "scale-105" : "text-gray-400 active:scale-95"}`}
                style={isActive ? { color: primary } : undefined}
                data-testid={`nav-${item.key}`}
              >
                <item.icon className="w-6 h-6" strokeWidth={isActive ? 2.5 : 1.5} />
                <span className={`text-[10px] ${isActive ? "font-bold" : "font-medium"}`}>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function HomeScreen({ slug, apiFetch, onOpenRegister, onBranding }: { slug: string; apiFetch: any; onOpenRegister: (id: string) => void; onBranding?: (b: any) => void }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/api/instructor-app/dashboard")
      .then((r: Response) => r.json())
      .then((d: any) => {
        setData(d);
        if (onBranding && d?.school) onBranding(d.school);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <ScreenLoader />;

  const school = data?.school;
  const instructor = data?.instructor;
  const classes = data?.todaysClasses || [];
  const announcements = data?.announcements || [];
  const primary = school?.primaryColor || "#16A34A";
  const now = new Date();
  const timeStr = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const nextClass = classes.length > 0 ? classes.reduce((best: ClassItem, c: ClassItem) => {
    const [h, m] = c.time.split(":").map(Number);
    const classMin = h * 60 + m;
    const nowMin = now.getHours() * 60 + now.getMinutes();
    if (classMin >= nowMin) {
      if (!best) return c;
      const [bh, bm] = best.time.split(":").map(Number);
      return classMin < bh * 60 + bm ? c : best;
    }
    return best;
  }, null as ClassItem | null) : null;

  return (
    <div className="p-5 space-y-6">
      <div className="flex items-center gap-4">
        {school?.logoUrl ? (
          <img src={school.logoUrl} alt={school.name} className="w-14 h-14 rounded-2xl object-contain shadow-sm border border-gray-100" />
        ) : (
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm" style={{ backgroundColor: brandBg(primary, 0.1) }}>
            <BookOpen className="w-7 h-7" style={{ color: primary }} />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-gray-900 truncate" data-testid="text-school-name">{school?.name}</h1>
          <p className="text-sm text-gray-400">{timeStr}</p>
        </div>
      </div>

      <div className="rounded-3xl p-6 shadow-sm border border-gray-100" style={{ background: `linear-gradient(135deg, ${brandBg(primary, 0.04)}, ${brandBg(primary, 0.08)})` }}>
        <p className="text-gray-400 text-sm font-medium">Welcome back,</p>
        <h2 className="text-2xl font-bold text-gray-900 mt-1" data-testid="text-instructor-name">{instructor?.firstName} {instructor?.lastName}</h2>
        {nextClass && (
          <div className="mt-4 pt-4 border-t" style={{ borderColor: brandBg(primary, 0.15) }}>
            <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
              <PlayCircle className="w-4 h-4" style={{ color: primary }} />
              <span className="font-medium" style={{ color: primary }}>Next Up</span>
            </div>
            <p className="font-bold text-gray-900">{nextClass.name}</p>
            <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
              <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{nextClass.time}</span>
              {nextClass.location && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{nextClass.location}</span>}
              <span>{nextClass.enrolled} students</span>
            </div>
          </div>
        )}
      </div>

      {nextClass && (
        <button
          onClick={() => onOpenRegister(nextClass.id)}
          className="w-full py-4 rounded-2xl text-white font-bold text-base shadow-lg transition-all hover:opacity-90 active:scale-[0.98] flex items-center justify-center gap-2.5"
          style={{ backgroundColor: primary, boxShadow: `0 8px 24px ${brandBg(primary, 0.35)}` }}
          data-testid="button-start-register"
        >
          <UserCheck className="w-5 h-5" />
          Take Register — {nextClass.name}
        </button>
      )}

      {classes.length > 0 && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3 px-1">Today's Classes</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {classes.map((c: ClassItem) => (
              <button
                key={c.id}
                onClick={() => onOpenRegister(c.id)}
                className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 text-left hover:shadow-md hover:border-gray-200 transition-all active:scale-[0.98] group"
                data-testid={`card-class-${c.id}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-sm text-gray-900 truncate">{c.name}</h4>
                    <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-400">
                      <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{c.time}</span>
                      <span>{c.duration}m</span>
                    </div>
                    {c.location && <p className="text-xs text-gray-400 mt-1 truncate flex items-center gap-1"><MapPin className="w-3 h-3" />{c.location}</p>}
                  </div>
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ml-2 transition-colors" style={{ backgroundColor: brandBg(primary, 0.08) }}>
                    <ChevronRight className="w-4 h-4" style={{ color: primary }} />
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-gray-50">
                  {c.level && <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600">{c.level}</span>}
                  <span className="text-xs text-gray-400">{c.enrolled}/{c.capacity} students</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {classes.length === 0 && (
        <div className="bg-white rounded-3xl p-10 shadow-sm border border-gray-100 text-center">
          <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mx-auto mb-4">
            <Calendar className="w-8 h-8 text-gray-300" />
          </div>
          <p className="text-gray-900 font-semibold mb-1">No classes today</p>
          <p className="text-gray-400 text-sm">Enjoy your time off!</p>
        </div>
      )}

      {announcements.length > 0 && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3 px-1 flex items-center gap-2">
            <Bell className="w-3.5 h-3.5" /> Announcements
          </h3>
          <div className="space-y-2">
            {announcements.slice(0, 3).map((a: Announcement) => (
              <div key={a.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100" data-testid={`announcement-${a.id}`}>
                <h4 className="font-semibold text-sm text-gray-900">{a.title}</h4>
                <p className="text-xs text-gray-400 mt-1.5 line-clamp-2 leading-relaxed">{a.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ClassesScreen({ slug, apiFetch, onOpenRegister }: { slug: string; apiFetch: any; onOpenRegister: (id: string) => void }) {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/api/instructor-app/classes/today")
      .then((r: Response) => r.json())
      .then(setClasses)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <ScreenLoader />;

  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="p-5 space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Classes</h1>
        <p className="text-sm text-gray-400 mt-0.5">{today}</p>
      </div>

      {classes.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 shadow-sm border border-gray-100 text-center">
          <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mx-auto mb-4">
            <Calendar className="w-8 h-8 text-gray-300" />
          </div>
          <p className="text-gray-900 font-semibold mb-1">No classes today</p>
          <p className="text-gray-400 text-sm">Check back tomorrow</p>
        </div>
      ) : (
        <div className="space-y-3">
          {classes.map(c => (
            <div key={c.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden" data-testid={`class-card-${c.id}`}>
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-base text-gray-900">{c.name}</h3>
                    <div className="flex items-center gap-3 mt-2 text-sm text-gray-400">
                      <span className="flex items-center gap-1.5"><Clock className="w-4 h-4" />{c.time}</span>
                      <span className="flex items-center gap-1">{c.duration}min</span>
                    </div>
                    {c.location && (
                      <p className="text-sm text-gray-400 mt-1.5 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" />{c.location}</p>
                    )}
                    <div className="flex items-center gap-2 mt-3">
                      {c.level && <span className="text-xs font-medium bg-gray-100 text-gray-600 px-2.5 py-1 rounded-full">{c.level}</span>}
                      {c.classType && <span className="text-xs font-medium bg-blue-50 text-blue-600 px-2.5 py-1 rounded-full">{c.classType}</span>}
                      <span className="text-xs text-gray-400 ml-auto">{c.enrolled}/{c.capacity} students</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="border-t border-gray-100 px-5 py-3 bg-gray-50/50">
                <button
                  onClick={() => onOpenRegister(c.id)}
                  className="w-full py-3 rounded-xl bg-gray-900 text-white font-semibold text-sm transition-all hover:bg-gray-800 active:scale-[0.98]"
                  data-testid={`button-register-${c.id}`}
                >
                  Open Register
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RegisterScreen({ slug, classId, apiFetch, onBack }: { slug: string; classId: string; apiFetch: any; onBack: () => void }) {
  const [data, setData] = useState<{ class: any; students: StudentRegister[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [attendance, setAttendance] = useState<Record<string, string>>({});
  const [awardTypes, setAwardTypes] = useState<{ id: string; name: string; pointValue: number }[]>([]);
  const [awardMenuOpen, setAwardMenuOpen] = useState<string | null>(null);
  const [awardSuccess, setAwardSuccess] = useState<string | null>(null);
  const awardMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch("/api/instructor-app/award-types")
      .then((r: Response) => r.json())
      .then((types: any[]) => setAwardTypes(types))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (awardMenuRef.current && !awardMenuRef.current.contains(e.target as Node)) {
        setAwardMenuOpen(null);
      }
    };
    if (awardMenuOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [awardMenuOpen]);

  const handleAwardStudent = async (studentId: string, awardTypeId: string) => {
    try {
      const res = await apiFetch(`/api/instructor-app/students/${studentId}/awards`, {
        method: "POST",
        body: JSON.stringify({ awardTypeId }),
      });
      if (res.ok) {
        setAwardSuccess(studentId);
        setTimeout(() => setAwardSuccess(null), 2000);
      }
    } catch {}
    setAwardMenuOpen(null);
  };

  useEffect(() => {
    apiFetch(`/api/instructor-app/classes/${classId}/register`)
      .then((r: Response) => r.json())
      .then((d: any) => {
        setData(d);
        const initial: Record<string, string> = {};
        d.students.forEach((s: StudentRegister) => {
          if (s.status) initial[s.id] = s.status;
        });
        setAttendance(initial);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [classId]);

  const setStatus = (studentId: string, status: string) => {
    setAttendance(prev => ({ ...prev, [studentId]: status }));
    setSaved(false);
    setSaveError(false);
  };

  const markAll = (status: string) => {
    if (!data) return;
    const newAttendance: Record<string, string> = {};
    data.students.forEach(s => { newAttendance[s.id] = status; });
    setAttendance(newAttendance);
    setSaved(false);
    setSaveError(false);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveError(false);
    try {
      const records = Object.entries(attendance).map(([studentId, status]) => ({ studentId, status }));
      const res = await apiFetch(`/api/instructor-app/classes/${classId}/attendance`, {
        method: "POST",
        body: JSON.stringify({ records }),
      });
      if (res.ok) {
        setSaved(true);
      } else {
        setSaveError(true);
      }
    } catch (e) {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <FullScreenLoader />;

  if (!data) {
    return (
      <div className="min-h-screen bg-[#f8f9fb] flex items-center justify-center p-5">
        <div className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100 text-center max-w-sm w-full">
          <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-7 h-7 text-red-400" />
          </div>
          <p className="text-gray-900 font-semibold mb-2">Couldn't load register</p>
          <p className="text-gray-400 text-sm mb-4">Please try again</p>
          <button onClick={onBack} className="text-sm font-medium text-gray-500 hover:text-gray-700">Go Back</button>
        </div>
      </div>
    );
  }

  const present = Object.values(attendance).filter(s => s === "present").length;
  const absent = Object.values(attendance).filter(s => s === "absent").length;
  const late = Object.values(attendance).filter(s => s === "late").length;
  const unmarked = data.students.length - present - absent - late;
  const total = data.students.length;

  return (
    <div className="min-h-screen bg-[#f8f9fb] flex flex-col">
      <div className="bg-white/95 backdrop-blur-lg border-b border-gray-100 px-5 py-4 flex items-center gap-4 safe-area-top sticky top-0 z-40">
        <button onClick={onBack} className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors active:scale-95" data-testid="button-back-register">
          <ChevronLeft className="w-5 h-5 text-gray-600" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="font-bold text-base text-gray-900 truncate">{data.class.name}</h1>
          <p className="text-xs text-gray-400 mt-0.5">{data.class.time}{data.class.location ? ` · ${data.class.location}` : ""}</p>
        </div>
      </div>

      <div className="bg-white border-b border-gray-100 px-5 py-3 sticky top-[72px] z-30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-sm">
              <div className="w-7 h-7 rounded-lg bg-green-50 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
              </div>
              <span className="font-bold text-green-700">{present}</span>
            </div>
            <div className="flex items-center gap-1.5 text-sm">
              <div className="w-7 h-7 rounded-lg bg-red-50 flex items-center justify-center">
                <XCircle className="w-4 h-4 text-red-500" />
              </div>
              <span className="font-bold text-red-600">{absent}</span>
            </div>
            {late > 0 && (
              <div className="flex items-center gap-1.5 text-sm">
                <div className="w-7 h-7 rounded-lg bg-amber-50 flex items-center justify-center">
                  <Timer className="w-4 h-4 text-amber-500" />
                </div>
                <span className="font-bold text-amber-600">{late}</span>
              </div>
            )}
            {unmarked > 0 && (
              <span className="text-xs text-gray-400 ml-1">{unmarked} unmarked</span>
            )}
          </div>
          <div className="flex gap-1.5">
            <button onClick={() => markAll("present")} className="text-xs font-semibold bg-green-50 text-green-700 px-3 py-1.5 rounded-lg hover:bg-green-100 transition-colors active:scale-95" data-testid="button-mark-all-present">All Present</button>
            <button onClick={() => markAll("absent")} className="text-xs font-semibold bg-red-50 text-red-600 px-3 py-1.5 rounded-lg hover:bg-red-100 transition-colors active:scale-95" data-testid="button-mark-all-absent">All Absent</button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-28">
        <div className="divide-y divide-gray-100">
          {data.students.map((student: StudentRegister) => {
            const status = attendance[student.id];
            return (
              <div
                key={student.id}
                className="bg-white px-5 py-3"
                data-testid={`student-row-${student.id}`}
              >
                <div className="flex items-center gap-3">
                  {student.beltColor && (
                    <div className="w-2 h-10 rounded-full shrink-0" style={{ backgroundColor: student.beltColor }} />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-gray-900">{student.firstName} {student.lastName}</p>
                    {student.rank && <p className="text-xs text-gray-400 mt-0.5">{student.rank}</p>}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => setStatus(student.id, "present")}
                      className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all active:scale-90 ${status === "present" ? "bg-green-500 text-white shadow-md shadow-green-200" : "bg-gray-100 text-gray-400 hover:bg-green-50 hover:text-green-500"}`}
                      aria-label="Present"
                    >
                      <Check className="w-5 h-5" strokeWidth={2.5} />
                    </button>
                    <button
                      onClick={() => setStatus(student.id, "absent")}
                      className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all active:scale-90 ${status === "absent" ? "bg-red-500 text-white shadow-md shadow-red-200" : "bg-gray-100 text-gray-400 hover:bg-red-50 hover:text-red-500"}`}
                      aria-label="Absent"
                    >
                      <X className="w-5 h-5" strokeWidth={2.5} />
                    </button>
                    <button
                      onClick={() => setStatus(student.id, "late")}
                      className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all active:scale-90 ${status === "late" ? "bg-amber-500 text-white shadow-md shadow-amber-200" : "bg-gray-100 text-gray-400 hover:bg-amber-50 hover:text-amber-500"}`}
                      aria-label="Late"
                    >
                      <Clock className="w-4 h-4" strokeWidth={2.5} />
                    </button>
                    {awardTypes.length > 0 && (
                      <div className="relative">
                        <button
                          onClick={() => setAwardMenuOpen(awardMenuOpen === student.id ? null : student.id)}
                          className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all active:scale-90 ${
                            awardSuccess === student.id
                              ? "bg-yellow-400 text-white shadow-md shadow-yellow-200"
                              : "bg-gray-100 text-yellow-500 hover:bg-yellow-50 hover:text-yellow-600"
                          }`}
                          aria-label="Award Points"
                          data-testid={`button-award-${student.id}`}
                        >
                          <Star className="w-4 h-4" strokeWidth={2.5} />
                        </button>
                        {awardMenuOpen === student.id && (
                          <div ref={awardMenuRef} className="absolute right-0 top-14 z-50 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 min-w-[200px] animate-in fade-in slide-in-from-top-2 duration-200">
                            <p className="px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-gray-400">Award Points</p>
                            {awardTypes.map(awardType => (
                              <button
                                key={awardType.id}
                                onClick={() => handleAwardStudent(student.id, awardType.id)}
                                className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-yellow-50 transition-colors text-left"
                                data-testid={`award-option-${awardType.id}`}
                              >
                                <Star className="w-4 h-4 text-yellow-500 shrink-0" />
                                <span className="text-sm font-medium text-gray-900">{awardType.name}</span>
                                <span className="text-xs text-gray-400 ml-auto">+{awardType.pointValue}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {data.students.length === 0 && (
          <div className="text-center py-16">
            <div className="w-14 h-14 rounded-full bg-gray-50 flex items-center justify-center mx-auto mb-4">
              <Users className="w-7 h-7 text-gray-300" />
            </div>
            <p className="text-gray-900 font-semibold mb-1">No students enrolled</p>
            <p className="text-gray-400 text-sm">This class has no students yet</p>
          </div>
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-lg border-t border-gray-100 p-4 safe-area-bottom z-40">
        <div className="max-w-2xl mx-auto">
          {saveError && (
            <p className="text-red-500 text-xs text-center mb-2 font-medium">Failed to save — please try again</p>
          )}
          <button
            onClick={handleSave}
            disabled={saving || Object.keys(attendance).length === 0}
            className={`w-full py-4 rounded-2xl font-bold text-base text-white transition-all active:scale-[0.98] disabled:opacity-40 ${saved ? "bg-green-500" : "bg-gray-900 hover:bg-gray-800"}`}
            data-testid="button-save-register"
          >
            {saving ? (
              <span className="flex items-center justify-center gap-2"><Loader2 className="w-5 h-5 animate-spin" />Saving...</span>
            ) : saved ? (
              <span className="flex items-center justify-center gap-2"><CheckCircle2 className="w-5 h-5" />Saved</span>
            ) : (
              `Save Register · ${Object.keys(attendance).length} of ${total}`
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function StudentsScreen({ slug, apiFetch }: { slug: string; apiFetch: any }) {
  const [query, setQuery] = useState("");
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [initial, setInitial] = useState(true);

  const doSearch = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/instructor-app/students?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = await res.json();
        setStudents(data);
      }
    } catch {} finally {
      setLoading(false);
      setInitial(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    doSearch("");
  }, []);

  useEffect(() => {
    const t = setTimeout(() => doSearch(query), 300);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <div className="p-5 space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Students</h1>
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-300" />
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search by name or email..."
          className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-gray-200 bg-white focus:ring-2 focus:border-transparent focus:outline-none text-base transition-shadow"
          data-testid="input-search-students"
        />
        {loading && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 animate-spin text-gray-300" />}
      </div>

      {!loading && students.length === 0 && !initial && (
        <div className="text-center py-12">
          <div className="w-14 h-14 rounded-full bg-gray-50 flex items-center justify-center mx-auto mb-4">
            <Users className="w-7 h-7 text-gray-300" />
          </div>
          <p className="text-gray-900 font-semibold mb-1">No students found</p>
          <p className="text-gray-400 text-sm">Try a different search term</p>
        </div>
      )}

      <div className="space-y-2">
        {students.map(s => (
          <div key={s.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-3" data-testid={`student-card-${s.id}`}>
            {s.beltColor ? (
              <div className="w-2 h-12 rounded-full shrink-0" style={{ backgroundColor: s.beltColor }} />
            ) : (
              <div className="w-2 h-12 rounded-full shrink-0 bg-gray-200" />
            )}
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm text-gray-900">{s.firstName} {s.lastName}</p>
              {s.rank && <p className="text-xs text-gray-400 mt-0.5">{s.rank}</p>}
              {s.email && <p className="text-xs text-gray-400 truncate mt-0.5">{s.email}</p>}
            </div>
            <span className={`text-xs font-medium px-2.5 py-1 rounded-full shrink-0 ${s.status === "active" ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"}`}>
              {s.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface CombinedMessage {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  source: "announcement" | "message";
  priority?: string | null;
  isRead?: boolean;
}

function MessagesScreen({ slug, apiFetch, primary }: { slug: string; apiFetch: any; primary: string }) {
  const [items, setItems] = useState<CombinedMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadMessages = useCallback(() => {
    setLoading(true);
    setError(false);
    Promise.all([
      apiFetch("/api/instructor-app/announcements").then((r: Response) => r.json()).catch(() => []),
      apiFetch("/api/instructor-app/messages").then((r: Response) => r.json()).catch(() => []),
    ])
      .then(([announcements, messages]: [any[], any[]]) => {
        const combined: CombinedMessage[] = [
          ...announcements.map((a: any) => ({
            id: `ann-${a.id}`,
            title: a.title,
            content: a.content,
            createdAt: a.createdAt,
            source: "announcement" as const,
          })),
          ...messages.map((m: any) => ({
            id: `msg-${m.id}`,
            title: m.title,
            content: m.content,
            createdAt: m.createdAt,
            source: "message" as const,
            priority: m.priority,
            isRead: m.isRead,
          })),
        ];
        combined.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setItems(combined);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [apiFetch]);

  useEffect(() => { loadMessages(); }, [loadMessages]);

  const handleExpand = (item: CombinedMessage) => {
    const isExpanding = expandedId !== item.id;
    setExpandedId(isExpanding ? item.id : null);
    if (isExpanding && item.source === "message" && !item.isRead) {
      const realId = item.id.replace("msg-", "");
      apiFetch(`/api/instructor-app/messages/${realId}/read`, { method: "POST" })
        .then(() => {
          setItems(prev => prev.map(i => i.id === item.id ? { ...i, isRead: true } : i));
        })
        .catch(() => {});
    }
  };

  if (loading) return <ScreenLoader />;

  const priorityColors: Record<string, string> = {
    urgent: "bg-red-100 text-red-700",
    high: "bg-orange-100 text-orange-700",
  };

  return (
    <div className="p-5 space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900" data-testid="text-messages-title">Messages</h1>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: brandBg(primary, 0.1) }}>
          <Bell className="w-5 h-5" style={{ color: primary }} />
        </div>
      </div>

      {error ? (
        <div className="bg-white rounded-3xl p-10 shadow-sm border border-gray-100 text-center">
          <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-red-300" />
          </div>
          <p className="text-gray-900 font-semibold mb-1">Couldn't load messages</p>
          <p className="text-gray-400 text-sm mb-4">Please check your connection and try again</p>
          <button
            onClick={loadMessages}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 active:scale-[0.98]"
            style={{ backgroundColor: primary }}
            data-testid="button-retry-messages"
          >
            Try Again
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 shadow-sm border border-gray-100 text-center">
          <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mx-auto mb-4">
            <Bell className="w-8 h-8 text-gray-300" />
          </div>
          <p className="text-gray-900 font-semibold mb-1" data-testid="text-no-messages">No messages yet</p>
          <p className="text-gray-400 text-sm">Messages from your school will appear here</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isExpanded = expandedId === item.id;
            const dateStr = item.createdAt ? new Date(item.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
            const isUnread = item.source === "message" && !item.isRead;
            return (
              <button
                key={item.id}
                onClick={() => handleExpand(item)}
                className={`w-full bg-white rounded-2xl p-5 shadow-sm text-left hover:shadow-md transition-all active:scale-[0.99] ${isUnread ? "border-2" : "border border-gray-100"}`}
                style={isUnread ? { borderColor: primary } : undefined}
                data-testid={`message-${item.id}`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5" style={{ backgroundColor: brandBg(primary, isUnread ? 0.15 : 0.08) }}>
                    <Bell className="w-4 h-4" style={{ color: primary }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <h3 className={`text-sm text-gray-900 truncate ${isUnread ? "font-extrabold" : "font-bold"}`}>{item.title}</h3>
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: primary }} />
                        )}
                      </div>
                      <ChevronRight className={`w-4 h-4 text-gray-300 shrink-0 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      {dateStr && <p className="text-xs text-gray-400">{dateStr}</p>}
                      {item.priority && item.priority !== "normal" && item.priority !== "low" && (
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${priorityColors[item.priority] || "bg-gray-100 text-gray-600"}`}>
                          {item.priority.charAt(0).toUpperCase() + item.priority.slice(1)}
                        </span>
                      )}
                    </div>
                    {isExpanded ? (
                      <div className="text-sm text-gray-600 mt-3 leading-relaxed whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.content) }} />
                    ) : (
                      <p className="text-xs text-gray-500 mt-2 line-clamp-2 leading-relaxed">{item.content.replace(/<[^>]*>/g, "")}</p>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PlansScreen({ slug, apiFetch, onSelectPlan }: { slug: string; apiFetch: any; onSelectPlan: (id: string) => void }) {
  const [plans, setPlans] = useState<LessonPlan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/api/instructor-app/lesson-plans")
      .then((r: Response) => r.json())
      .then(setPlans)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <ScreenLoader />;

  const isRecentlyPushed = (pushedAt: string | null) => {
    if (!pushedAt) return false;
    const pushed = new Date(pushedAt).getTime();
    const threeDaysAgo = Date.now() - 3 * 24 * 60 * 60 * 1000;
    return pushed > threeDaysAgo;
  };

  const sortedPlans = [...plans].sort((a, b) => {
    const aPushed = a.pushedAt ? new Date(a.pushedAt).getTime() : 0;
    const bPushed = b.pushedAt ? new Date(b.pushedAt).getTime() : 0;
    if (aPushed !== bPushed) return bPushed - aPushed;
    const aCreated = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bCreated = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bCreated - aCreated;
  });

  return (
    <div className="p-5 space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Lesson Plans</h1>
        <p className="text-sm text-gray-400 mt-0.5">Your teaching guides</p>
      </div>

      {sortedPlans.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 shadow-sm border border-gray-100 text-center">
          <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mx-auto mb-4">
            <FileText className="w-8 h-8 text-gray-300" />
          </div>
          <p className="text-gray-900 font-semibold mb-1">No lesson plans yet</p>
          <p className="text-gray-400 text-sm">Plans will appear here when added by your school</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedPlans.map(p => (
            <button
              key={p.id}
              onClick={() => onSelectPlan(p.id)}
              className={`w-full rounded-2xl p-5 shadow-sm text-left hover:shadow-md transition-all active:scale-[0.98] ${isRecentlyPushed(p.pushedAt) ? 'bg-blue-50 border-2 border-blue-200 hover:border-blue-300' : 'bg-white border border-gray-100 hover:border-gray-200'}`}
              data-testid={`plan-card-${p.id}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm text-gray-900">{p.title}</h3>
                    {isRecentlyPushed(p.pushedAt) && (
                      <span className="text-[10px] font-bold bg-blue-600 text-white px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse">NEW</span>
                    )}
                  </div>
                  {p.description && <p className="text-xs text-gray-400 mt-1.5 line-clamp-2 leading-relaxed">{p.description}</p>}
                  <div className="flex items-center gap-2 mt-2.5">
                    {p.category && <span className="text-xs font-medium bg-blue-50 text-blue-600 px-2.5 py-0.5 rounded-full">{p.category}</span>}
                    {(() => {
                      try {
                        const s = p.sections ? JSON.parse(p.sections) : [];
                        return s.length > 0 ? <span className="text-xs font-medium bg-gray-100 text-gray-600 px-2.5 py-0.5 rounded-full">{s.length} section{s.length !== 1 ? 's' : ''}</span> : null;
                      } catch { return null; }
                    })()}
                    {p.filePath && <span className="text-xs font-medium bg-red-50 text-red-500 px-2.5 py-0.5 rounded-full">PDF</span>}
                    {p.pushedAt && <span className="text-xs text-blue-500 font-medium">Shared {new Date(p.pushedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>}
                    {!p.pushedAt && p.createdAt && <span className="text-xs text-gray-300">{new Date(p.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>}
                  </div>
                </div>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isRecentlyPushed(p.pushedAt) ? 'bg-blue-100' : 'bg-gray-100'}`}>
                  <ChevronRight className={`w-4 h-4 ${isRecentlyPushed(p.pushedAt) ? 'text-blue-500' : 'text-gray-400'}`} />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function PlanDetailScreen({ slug, planId, apiFetch, onBack }: { slug: string; planId: string; apiFetch: any; onBack: () => void }) {
  const [plans, setPlans] = useState<LessonPlan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/api/instructor-app/lesson-plans")
      .then((r: Response) => r.json())
      .then(setPlans)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <FullScreenLoader />;
  const plan = plans.find(p => p.id === planId);

  if (!plan) {
    return (
      <div className="min-h-screen bg-[#f8f9fb] flex items-center justify-center p-5">
        <div className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100 text-center max-w-sm w-full">
          <div className="w-14 h-14 rounded-full bg-gray-50 flex items-center justify-center mx-auto mb-4">
            <FileText className="w-7 h-7 text-gray-300" />
          </div>
          <p className="text-gray-900 font-semibold mb-2">Plan not found</p>
          <button onClick={onBack} className="text-sm font-medium text-gray-500 hover:text-gray-700 mt-2">Go Back</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f9fb]">
      <div className="bg-white/95 backdrop-blur-lg border-b border-gray-100 px-5 py-4 flex items-center gap-4 safe-area-top sticky top-0 z-40">
        <button onClick={onBack} className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors active:scale-95" data-testid="button-back-plan">
          <ChevronLeft className="w-5 h-5 text-gray-600" />
        </button>
        <h1 className="font-bold text-base text-gray-900 flex-1 truncate">{plan.title}</h1>
      </div>
      <div className="p-5 space-y-4 max-w-2xl mx-auto">
        <div className="flex items-center gap-2 flex-wrap">
          {plan.category && <span className="text-xs font-medium bg-blue-50 text-blue-600 px-3 py-1 rounded-full">{plan.category}</span>}
          {plan.createdAt && <span className="text-xs text-gray-400">{new Date(plan.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</span>}
        </div>
        {plan.description && <p className="text-gray-600 text-sm leading-relaxed">{plan.description}</p>}
        {plan.filePath && plan.fileName && (
          <button
            onClick={() => {
              const token = localStorage.getItem(`instructor_${slug}_token`);
              if (token) {
                const link = document.createElement('a');
                link.href = `/api/instructor-app/lesson-plans/${plan.id}/download`;
                link.setAttribute('download', plan.fileName || 'class-plan.pdf');
                const xhr = new XMLHttpRequest();
                xhr.open('GET', `/api/instructor-app/lesson-plans/${plan.id}/download`, true);
                xhr.setRequestHeader('Authorization', `Bearer ${token}`);
                xhr.responseType = 'blob';
                xhr.onload = () => {
                  if (xhr.status === 200) {
                    const url = URL.createObjectURL(xhr.response);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = plan.fileName || 'class-plan.pdf';
                    a.click();
                    URL.revokeObjectURL(url);
                  }
                };
                xhr.send();
              }
            }}
            className="w-full bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-4 hover:shadow-md transition-all active:scale-[0.98]"
            data-testid="button-download-plan-pdf"
          >
            <div className="w-11 h-11 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-red-500" />
            </div>
            <div className="flex-1 text-left min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">{plan.fileName}</p>
              <p className="text-xs text-gray-400">Tap to download PDF</p>
            </div>
            <Download className="w-5 h-5 text-gray-400 shrink-0" />
          </button>
        )}
        {(() => {
          let parsedSections: PlanSection[] = [];
          try { if (plan.sections) parsedSections = JSON.parse(plan.sections); } catch {}
          if (parsedSections.length > 0) {
            return (
              <div className="space-y-3">
                {parsedSections.map((section, idx) => (
                  <div key={idx} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="flex items-center gap-3 px-5 py-3.5 bg-gray-50 border-b border-gray-100">
                      <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
                        {idx + 1}
                      </div>
                      <h3 className="font-bold text-sm text-gray-900">{section.name}</h3>
                    </div>
                    {section.content && (
                      <div className="px-5 py-4 text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">
                        {section.content}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          }
          return null;
        })()}
        {plan.content && (
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 prose prose-sm max-w-none prose-headings:text-gray-900 prose-p:text-gray-600 prose-p:leading-relaxed" dangerouslySetInnerHTML={{ __html: sanitizeHtml(plan.content) }} />
        )}
      </div>
    </div>
  );
}

function MoreScreen({ slug, apiFetch, onLogout, onNavigate }: { slug: string; apiFetch: any; onLogout: () => void; onNavigate: (screen: AppScreen) => void }) {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const handler = (e: any) => { e.preventDefault(); setDeferredPrompt(e); };
    window.addEventListener("beforeinstallprompt", handler);

    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
    setIsIOS(ios);

    const installed = window.matchMedia('(display-mode: standalone)').matches;
    setIsInstalled(installed);

    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
    }
  };

  const instructorData = JSON.parse(localStorage.getItem(`instructor_${slug}_data`) || "{}");

  return (
    <div className="p-5 space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">More</h1>

      <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
            <User className="w-7 h-7 text-gray-500" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-base text-gray-900">{instructorData.firstName} {instructorData.lastName}</p>
            <p className="text-sm text-gray-400 truncate">{instructorData.email}</p>
          </div>
        </div>
      </div>

      {!isInstalled && (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
          {deferredPrompt ? (
            <button onClick={handleInstall} className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-gray-50 transition-colors active:bg-gray-100" data-testid="button-install-app">
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                <Download className="w-5 h-5 text-blue-600" />
              </div>
              <div className="flex-1">
                <p className="font-semibold text-sm text-gray-900">Install App</p>
                <p className="text-xs text-gray-400 mt-0.5">Add to your home screen for quick access</p>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
            </button>
          ) : (
            <div className="flex items-center gap-4 px-5 py-4">
              <div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5 text-gray-400" />
              </div>
              <div className="flex-1">
                <p className="font-semibold text-sm text-gray-900">Install App</p>
                {isIOS ? (
                  <p className="text-xs text-gray-400 mt-0.5">Tap <Share className="w-3 h-3 inline" /> Share then "Add to Home Screen"</p>
                ) : (
                  <p className="text-xs text-gray-400 mt-0.5">Use your browser menu to add to home screen</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
        <button onClick={() => onNavigate("plans")} className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-gray-50 transition-colors active:bg-gray-100" data-testid="button-lesson-plans">
          <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5 text-blue-600" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-sm text-gray-900">Lesson Plans</p>
            <p className="text-xs text-gray-400 mt-0.5">View teaching guides and materials</p>
          </div>
          <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
        </button>
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
        <button onClick={onLogout} className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-red-50 transition-colors active:bg-red-100" data-testid="button-logout">
          <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
            <LogOut className="w-5 h-5 text-red-500" />
          </div>
          <div>
            <p className="font-semibold text-sm text-red-600">Sign Out</p>
            <p className="text-xs text-gray-400 mt-0.5">Log out of your account</p>
          </div>
        </button>
      </div>
    </div>
  );
}

function FullScreenLoader() {
  return (
    <div className="min-h-screen bg-[#f8f9fb] flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-gray-300" />
        <p className="text-sm text-gray-400">Loading...</p>
      </div>
    </div>
  );
}

function ScreenLoader() {
  return (
    <div className="flex flex-col items-center justify-center py-16">
      <Loader2 className="w-7 h-7 animate-spin text-gray-300" />
      <p className="text-xs text-gray-400 mt-3">Loading...</p>
    </div>
  );
}
