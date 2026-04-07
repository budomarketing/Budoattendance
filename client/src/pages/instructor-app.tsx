import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import {
  Home, BookOpen, Users, ClipboardList, MoreHorizontal,
  LogOut, ChevronRight, Check, X, Clock, Search, Loader2,
  Calendar, MapPin, User, Bell, FileText, Lock, Settings,
  Download, Share, Plus, Minus, AlertCircle
} from "lucide-react";

function sanitizeHtml(html: string): string {
  const div = document.createElement('div');
  div.innerHTML = html;
  div.querySelectorAll('script, iframe, object, embed, form, link, style').forEach(el => el.remove());
  div.querySelectorAll('*').forEach(el => {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.startsWith('on') || attr.value.startsWith('javascript:')) {
        el.removeAttribute(attr.name);
      }
    }
  });
  return div.innerHTML;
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

interface LessonPlan {
  id: string;
  title: string;
  description: string | null;
  content: string | null;
  category: string | null;
  createdAt: string | null;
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

type AppScreen = "home" | "classes" | "students" | "plans" | "more";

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
    if (subPath === "") {
      return <LoginPage slug={slug} />;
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
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Invite Not Valid</h2>
          <p className="text-gray-500">{error}</p>
          <p className="text-gray-400 text-sm mt-4">Please contact your school for a new invite.</p>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center" style={{ backgroundColor: primaryColor }}>
            <Check className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-xl font-bold mb-2">Account Created!</h2>
          <p className="text-gray-500">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full">
        <div className="text-center mb-6">
          {invite?.logoUrl && (
            <img src={invite.logoUrl} alt={invite.schoolName} className="h-16 w-16 object-contain mx-auto mb-3 rounded-xl" />
          )}
          <h1 className="text-2xl font-bold">{invite?.schoolName}</h1>
          <p className="text-gray-500 mt-1">Set up your instructor account</p>
        </div>

        <div className="bg-gray-50 rounded-xl p-4 mb-6">
          <p className="text-sm text-gray-600"><strong>Name:</strong> {invite?.firstName} {invite?.lastName}</p>
          <p className="text-sm text-gray-600"><strong>Email:</strong> {invite?.email}</p>
          <p className="text-sm text-gray-600"><strong>Role:</strong> {invite?.role}</p>
        </div>

        {error && <p className="text-red-500 text-sm mb-4 text-center">{error}</p>}

        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">Create Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:outline-none"
              style={{ focusRingColor: primaryColor } as any}
              placeholder="At least 6 characters"
              data-testid="input-invite-password"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">Confirm Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:outline-none"
              placeholder="Confirm your password"
              data-testid="input-invite-confirm-password"
            />
          </div>
          <button
            onClick={handleAccept}
            disabled={submitting}
            className="w-full py-3 rounded-xl text-white font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: primaryColor }}
            data-testid="button-accept-invite"
          >
            {submitting ? "Setting up..." : "Create Account & Continue"}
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
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center">
          <AlertCircle className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">School Not Found</h2>
          <p className="text-gray-500">This school link is not valid.</p>
        </div>
      </div>
    );
  }

  const primary = branding.primaryColor || "#16A34A";

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full">
        <div className="text-center mb-8">
          {branding.logoUrl && (
            <img src={branding.logoUrl} alt={branding.schoolName} className="h-20 w-20 object-contain mx-auto mb-4 rounded-xl" />
          )}
          <h1 className="text-2xl font-bold">{branding.schoolName}</h1>
          <p className="text-gray-500 mt-1">Instructor Login</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 rounded-xl p-3 mb-4 text-sm text-center">{error}</div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">Email</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:outline-none"
              placeholder="your@email.com"
              required
              data-testid="input-login-email"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:outline-none"
              placeholder="Your password"
              required
              data-testid="input-login-password"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl text-white font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: primary }}
            data-testid="button-login"
          >
            {submitting ? "Logging in..." : "Log In"}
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

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <div className="flex-1 overflow-y-auto pb-20">
        {screen === "home" && <HomeScreen slug={slug} apiFetch={apiFetch} onOpenRegister={setRegisterClassId} />}
        {screen === "classes" && <ClassesScreen slug={slug} apiFetch={apiFetch} onOpenRegister={setRegisterClassId} />}
        {screen === "students" && <StudentsScreen slug={slug} apiFetch={apiFetch} />}
        {screen === "plans" && <PlansScreen slug={slug} apiFetch={apiFetch} onSelectPlan={setSelectedPlanId} />}
        {screen === "more" && <MoreScreen slug={slug} onLogout={handleLogout} />}
      </div>

      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex items-center justify-around py-2 px-1 safe-area-bottom z-50">
        {([
          { key: "home", icon: Home, label: "Home" },
          { key: "classes", icon: BookOpen, label: "Classes" },
          { key: "students", icon: Users, label: "Students" },
          { key: "plans", icon: ClipboardList, label: "Plans" },
          { key: "more", icon: MoreHorizontal, label: "More" },
        ] as const).map(item => (
          <button
            key={item.key}
            onClick={() => setScreen(item.key)}
            className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-lg transition-colors ${screen === item.key ? "text-green-600" : "text-gray-400"}`}
            data-testid={`nav-${item.key}`}
          >
            <item.icon className="w-6 h-6" />
            <span className="text-[10px] font-medium">{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

function HomeScreen({ slug, apiFetch, onOpenRegister }: { slug: string; apiFetch: any; onOpenRegister: (id: string) => void }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/api/instructor-app/dashboard")
      .then((r: Response) => r.json())
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <ScreenLoader />;

  const school = data?.school;
  const instructor = data?.instructor;
  const classes = data?.todaysClasses || [];
  const announcements = data?.announcements || [];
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
    <div className="p-4 space-y-5">
      <div className="flex items-center gap-3">
        {school?.logoUrl && (
          <img src={school.logoUrl} alt={school.name} className="w-12 h-12 rounded-xl object-contain" />
        )}
        <div>
          <h1 className="text-lg font-bold" data-testid="text-school-name">{school?.name}</h1>
          <p className="text-sm text-gray-500">{timeStr}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-5 shadow-sm">
        <p className="text-gray-500 text-sm">Welcome back,</p>
        <h2 className="text-xl font-bold" data-testid="text-instructor-name">{instructor?.firstName} {instructor?.lastName}</h2>
      </div>

      {nextClass && (
        <div className="bg-white rounded-2xl p-5 shadow-sm border-l-4" style={{ borderLeftColor: school?.primaryColor || "#16A34A" }}>
          <p className="text-xs font-semibold uppercase text-gray-400 mb-2">Next Class</p>
          <h3 className="font-bold text-lg">{nextClass.name}</h3>
          <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
            <span className="flex items-center gap-1"><Clock className="w-4 h-4" />{nextClass.time}</span>
            {nextClass.location && <span className="flex items-center gap-1"><MapPin className="w-4 h-4" />{nextClass.location}</span>}
          </div>
          <button
            onClick={() => onOpenRegister(nextClass.id)}
            className="mt-4 w-full py-3 rounded-xl text-white font-semibold text-sm"
            style={{ backgroundColor: school?.primaryColor || "#16A34A" }}
            data-testid="button-start-register"
          >
            Take Register
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        {classes.map((c: ClassItem) => (
          <button
            key={c.id}
            onClick={() => onOpenRegister(c.id)}
            className="bg-white rounded-xl p-4 shadow-sm text-left hover:shadow-md transition-shadow"
            data-testid={`card-class-${c.id}`}
          >
            <h4 className="font-semibold text-sm truncate">{c.name}</h4>
            <p className="text-xs text-gray-500 mt-1 flex items-center gap-1"><Clock className="w-3 h-3" />{c.time}</p>
            {c.location && <p className="text-xs text-gray-400 truncate">{c.location}</p>}
          </button>
        ))}
      </div>

      {classes.length === 0 && (
        <div className="bg-white rounded-2xl p-8 shadow-sm text-center">
          <Calendar className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-400">No classes scheduled today</p>
        </div>
      )}

      {announcements.length > 0 && (
        <div>
          <h3 className="font-bold text-sm text-gray-500 uppercase mb-3 flex items-center gap-2">
            <Bell className="w-4 h-4" /> Announcements
          </h3>
          <div className="space-y-2">
            {announcements.slice(0, 3).map((a: Announcement) => (
              <div key={a.id} className="bg-white rounded-xl p-4 shadow-sm" data-testid={`announcement-${a.id}`}>
                <h4 className="font-semibold text-sm">{a.title}</h4>
                <p className="text-xs text-gray-500 mt-1 line-clamp-2">{a.content}</p>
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
    <div className="p-4 space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Classes</h1>
        <p className="text-sm text-gray-500">{today}</p>
      </div>

      {classes.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 shadow-sm text-center">
          <Calendar className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-400">No classes today</p>
        </div>
      ) : (
        <div className="space-y-3">
          {classes.map(c => (
            <div key={c.id} className="bg-white rounded-2xl p-4 shadow-sm" data-testid={`class-card-${c.id}`}>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h3 className="font-bold text-base">{c.name}</h3>
                  <div className="flex items-center gap-3 mt-1.5 text-sm text-gray-500">
                    <span className="flex items-center gap-1"><Clock className="w-4 h-4" />{c.time}</span>
                    <span>{c.duration}min</span>
                  </div>
                  {c.location && (
                    <p className="text-sm text-gray-400 mt-1 flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{c.location}</p>
                  )}
                  <div className="flex items-center gap-2 mt-2">
                    {c.level && <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{c.level}</span>}
                    <span className="text-xs text-gray-400">{c.enrolled}/{c.capacity} enrolled</span>
                  </div>
                </div>
                <button
                  onClick={() => onOpenRegister(c.id)}
                  className="bg-green-600 text-white px-4 py-2 rounded-xl text-sm font-semibold ml-3 shrink-0"
                  data-testid={`button-register-${c.id}`}
                >
                  Register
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
  const [attendance, setAttendance] = useState<Record<string, string>>({});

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

  const toggleStatus = (studentId: string) => {
    setAttendance(prev => {
      const current = prev[studentId];
      if (!current) return { ...prev, [studentId]: "present" };
      if (current === "present") return { ...prev, [studentId]: "absent" };
      if (current === "absent") return { ...prev, [studentId]: "late" };
      const { [studentId]: _, ...rest } = prev;
      return rest;
    });
    setSaved(false);
  };

  const markAll = (status: string) => {
    if (!data) return;
    const newAttendance: Record<string, string> = {};
    data.students.forEach(s => { newAttendance[s.id] = status; });
    setAttendance(newAttendance);
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const records = Object.entries(attendance).map(([studentId, status]) => ({ studentId, status }));
      await apiFetch(`/api/instructor-app/classes/${classId}/attendance`, {
        method: "POST",
        body: JSON.stringify({ records }),
      });
      setSaved(true);
    } catch (e) {
      console.error("Save failed:", e);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <ScreenLoader />;
  if (!data) return <div className="p-4"><p>Failed to load register</p></div>;

  const present = Object.values(attendance).filter(s => s === "present").length;
  const absent = Object.values(attendance).filter(s => s === "absent").length;
  const late = Object.values(attendance).filter(s => s === "late").length;
  const total = data.students.length;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3 safe-area-top">
        <button onClick={onBack} className="text-gray-500 text-sm font-medium" data-testid="button-back-register">&larr; Back</button>
        <div className="flex-1">
          <h1 className="font-bold text-base">{data.class.name}</h1>
          <p className="text-xs text-gray-500">{data.class.time} &middot; {data.class.location || ""}</p>
        </div>
      </div>

      <div className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4 text-sm">
          <span className="font-semibold">{total} students</span>
          <span className="text-green-600 font-medium">{present} ✓</span>
          <span className="text-red-500 font-medium">{absent} ✗</span>
          {late > 0 && <span className="text-amber-500 font-medium">{late} late</span>}
        </div>
        <div className="flex gap-2">
          <button onClick={() => markAll("present")} className="text-xs bg-green-50 text-green-700 px-2 py-1 rounded-lg font-medium" data-testid="button-mark-all-present">All ✓</button>
          <button onClick={() => markAll("absent")} className="text-xs bg-red-50 text-red-700 px-2 py-1 rounded-lg font-medium" data-testid="button-mark-all-absent">All ✗</button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-24">
        {data.students.map((student: StudentRegister) => {
          const status = attendance[student.id];
          return (
            <button
              key={student.id}
              onClick={() => toggleStatus(student.id)}
              className="w-full flex items-center gap-3 px-4 py-3.5 border-b border-gray-100 active:bg-gray-50 transition-colors"
              data-testid={`student-row-${student.id}`}
            >
              {student.beltColor && (
                <div className="w-3 h-8 rounded-sm shrink-0" style={{ backgroundColor: student.beltColor }} />
              )}
              <div className="flex-1 text-left">
                <p className="font-medium text-sm">{student.firstName} {student.lastName}</p>
                {student.rank && <p className="text-xs text-gray-400">{student.rank}</p>}
              </div>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={{
                backgroundColor: status === "present" ? "#dcfce7" : status === "absent" ? "#fee2e2" : status === "late" ? "#fef3c7" : "#f3f4f6",
              }}>
                {status === "present" && <Check className="w-6 h-6 text-green-600" />}
                {status === "absent" && <X className="w-6 h-6 text-red-500" />}
                {status === "late" && <Clock className="w-6 h-6 text-amber-500" />}
                {!status && <div className="w-3 h-3 rounded-full bg-gray-300" />}
              </div>
            </button>
          );
        })}
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-4 safe-area-bottom">
        <button
          onClick={handleSave}
          disabled={saving || Object.keys(attendance).length === 0}
          className={`w-full py-3.5 rounded-xl font-semibold text-white transition-colors ${saved ? "bg-green-500" : "bg-green-600 hover:bg-green-700"} disabled:opacity-50`}
          data-testid="button-save-register"
        >
          {saving ? "Saving..." : saved ? "✓ Saved" : `Save Register (${Object.keys(attendance).length}/${total})`}
        </button>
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
      const data = await res.json();
      setStudents(data);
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
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Students</h1>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search students..."
          className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:outline-none"
          data-testid="input-search-students"
        />
      </div>

      {loading && <ScreenLoader />}

      {!loading && students.length === 0 && !initial && (
        <div className="text-center py-8 text-gray-400">
          <Users className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p>No students found</p>
        </div>
      )}

      <div className="space-y-2">
        {students.map(s => (
          <div key={s.id} className="bg-white rounded-xl p-4 shadow-sm flex items-center gap-3" data-testid={`student-card-${s.id}`}>
            {s.beltColor && <div className="w-3 h-10 rounded-sm shrink-0" style={{ backgroundColor: s.beltColor }} />}
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm">{s.firstName} {s.lastName}</p>
              {s.rank && <p className="text-xs text-gray-400">{s.rank}</p>}
              {s.email && <p className="text-xs text-gray-400 truncate">{s.email}</p>}
            </div>
            <span className={`text-xs px-2 py-0.5 rounded-full ${s.status === "active" ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-500"}`}>
              {s.status}
            </span>
          </div>
        ))}
      </div>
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

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">Lesson Plans</h1>

      {plans.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 shadow-sm text-center">
          <FileText className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-400">No lesson plans available</p>
        </div>
      ) : (
        <div className="space-y-3">
          {plans.map(p => (
            <button
              key={p.id}
              onClick={() => onSelectPlan(p.id)}
              className="w-full bg-white rounded-xl p-4 shadow-sm text-left hover:shadow-md transition-shadow"
              data-testid={`plan-card-${p.id}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-sm">{p.title}</h3>
                  {p.description && <p className="text-xs text-gray-500 mt-1 line-clamp-2">{p.description}</p>}
                  {p.category && <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full mt-2 inline-block">{p.category}</span>}
                </div>
                <ChevronRight className="w-5 h-5 text-gray-300 shrink-0 mt-0.5" />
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

  if (loading) return <ScreenLoader />;
  const plan = plans.find(p => p.id === planId);
  if (!plan) return <div className="p-4"><button onClick={onBack} className="text-sm text-gray-500">&larr; Back</button><p className="mt-4">Plan not found</p></div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b px-4 py-3 flex items-center gap-3 safe-area-top">
        <button onClick={onBack} className="text-gray-500 text-sm font-medium" data-testid="button-back-plan">&larr; Back</button>
        <h1 className="font-bold text-base flex-1">{plan.title}</h1>
      </div>
      <div className="p-4 space-y-4">
        {plan.category && <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">{plan.category}</span>}
        {plan.description && <p className="text-gray-600 text-sm">{plan.description}</p>}
        {plan.content && (
          <div className="bg-white rounded-xl p-4 shadow-sm prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: sanitizeHtml(plan.content) }} />
        )}
      </div>
    </div>
  );
}

function MoreScreen({ slug, onLogout }: { slug: string; onLogout: () => void }) {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (e: any) => { e.preventDefault(); setDeferredPrompt(e); };
    window.addEventListener("beforeinstallprompt", handler);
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
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-bold">More</h1>

      <div className="bg-white rounded-2xl p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
            <User className="w-6 h-6 text-green-700" />
          </div>
          <div>
            <p className="font-semibold">{instructorData.firstName} {instructorData.lastName}</p>
            <p className="text-sm text-gray-500">{instructorData.email}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        {deferredPrompt && (
          <button onClick={handleInstall} className="w-full flex items-center gap-3 px-5 py-4 border-b border-gray-100 text-left" data-testid="button-install-app">
            <Download className="w-5 h-5 text-green-600" />
            <span className="font-medium text-sm">Install App</span>
          </button>
        )}
        {!deferredPrompt && (
          <div className="px-5 py-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <Download className="w-5 h-5 text-gray-400" />
              <div>
                <p className="font-medium text-sm">Install App</p>
                <p className="text-xs text-gray-400">Tap Share → Add to Home Screen</p>
              </div>
            </div>
          </div>
        )}
        <button onClick={onLogout} className="w-full flex items-center gap-3 px-5 py-4 text-left text-red-600" data-testid="button-logout">
          <LogOut className="w-5 h-5" />
          <span className="font-medium text-sm">Sign Out</span>
        </button>
      </div>
    </div>
  );
}

function FullScreenLoader() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
    </div>
  );
}

function ScreenLoader() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
    </div>
  );
}
