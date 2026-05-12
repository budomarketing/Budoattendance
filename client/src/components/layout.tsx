import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  Users, 
  Calendar, 
  Settings, 
  LogOut, 
  Menu,
  Swords,
  Globe,
  UserCog,
  FileText,
  Trophy,
  Gift,
  ExternalLink as ExternalLinkIcon,
  ShieldCheck,
  UserPlus,
  Megaphone,
  ClipboardCheck,
  ArrowUpCircle,
  Crown,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Medal,
  Home,
  WifiOff,
  CloudUpload,
  Loader2,
  FileEdit,
  ClipboardList,
  FolderLock,
  ShieldAlert,
  UserSearch,
  CalendarCheck,
  CalendarDays,
  PoundSterling,
  Network,
  ChevronsLeft,
  ChevronsRight,
  Plus,
  HelpCircle,
  Sparkles,
  type LucideIcon
} from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useStore } from "@/lib/store";
import { useAuth } from "@/hooks/use-auth";
import { usePermissions } from "@/hooks/use-permissions";
import { usePlanFeatures } from "@/hooks/use-plan-features";
import { useBranding } from "@/hooks/use-branding";
import type { Permission } from "@shared/permissions";
import { useTranslation } from "react-i18next";

interface LayoutProps {
  children: React.ReactNode;
}

function OfflineBanner() {
  const { online, pendingOfflineCount, syncOfflineAttendance } = useStore();
  const [syncing, setSyncing] = useState(false);

  if (online && pendingOfflineCount === 0) return null;

  const handleSync = async () => {
    setSyncing(true);
    try {
      await syncOfflineAttendance();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto mb-3">
      {!online && (
        <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/15 border border-amber-500/30 rounded-lg text-amber-700 dark:text-amber-400 text-sm" data-testid="offline-banner">
          <WifiOff className="w-4 h-4 flex-shrink-0" />
          <span className="font-medium">You're offline</span>
          <span className="text-xs opacity-80">— Attendance will be saved locally and synced when you're back online</span>
        </div>
      )}
      {pendingOfflineCount > 0 && online && (
        <div className="flex items-center gap-2 px-4 py-2 bg-blue-500/15 border border-blue-500/30 rounded-lg text-blue-700 dark:text-blue-400 text-sm" data-testid="pending-sync-banner">
          <CloudUpload className="w-4 h-4 flex-shrink-0" />
          <span>{pendingOfflineCount} attendance record{pendingOfflineCount > 1 ? 's' : ''} waiting to sync</span>
          <Button 
            variant="outline" 
            size="sm" 
            className="ml-auto h-7 text-xs"
            onClick={handleSync}
            disabled={syncing}
            data-testid="button-sync-attendance"
          >
            {syncing ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <CloudUpload className="w-3 h-3 mr-1" />}
            Sync Now
          </Button>
        </div>
      )}
      {pendingOfflineCount > 0 && !online && (
        <div className="flex items-center gap-1 px-4 py-1 text-xs text-amber-600 dark:text-amber-400 opacity-80" data-testid="pending-count-offline">
          <span>{pendingOfflineCount} record{pendingOfflineCount > 1 ? 's' : ''} saved locally, will sync when online</span>
        </div>
      )}
    </div>
  );
}

type NavItem = { name: string; href: string; icon: LucideIcon; permission: Permission; feature?: string };

interface NavSection {
  label: string;
  items: NavItem[];
}

export default function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [gradingOpen, setGradingOpen] = useState(false);
  const { schoolProfile, externalLinks } = useStore();
  const { user, logout } = useAuth();
  const { t } = useTranslation();

  const userInitials = user?.firstName && user?.lastName 
    ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
    : user?.email?.substring(0, 2).toUpperCase() || "U";
  const displayName = user?.firstName && user?.lastName
    ? `${user.firstName} ${user.lastName}`
    : user?.email || "User";

  const { can, role } = usePermissions();
  const { hasFeature } = usePlanFeatures();

  const { data: franchiseStatus } = useQuery<{ enabled: boolean }>({
    queryKey: ["franchise-status"],
    queryFn: () => fetch("/api/franchise/status").then(r => r.json()),
    staleTime: 60000,
  });
  const isFranchiseEnabled = franchiseStatus?.enabled === true;

  const { data: franchiseBranding } = useQuery<{ branded: boolean; platformName?: string; logoUrl?: string; primaryColor?: string; tagline?: string }>({
    queryKey: ["franchise-branding"],
    queryFn: () => fetch("/api/franchise/branding").then(r => r.json()),
    staleTime: 300000,
  });
  const isBranded = franchiseBranding?.branded === true;

  const filterByPermissionAndFeature = (items: NavItem[]) => 
    items.filter(item => (user?.isSuperadmin || can(item.permission)) && (user?.isSuperadmin || !item.feature || hasFeature(item.feature)));

  const overviewItems: NavItem[] = [
    { name: "Overview", href: "/dashboard", icon: LayoutDashboard, permission: "dashboard.view", feature: "dashboard.basic" },
    { name: "Students", href: "/students", icon: Users, permission: "students.view" },
    { name: "Attendance", href: "/classes", icon: Calendar, permission: "classes.view", feature: "attendance.log" },
    { name: "Bookings", href: "/class-bookings", icon: CalendarCheck, permission: "classes.manage" },
    { name: "Calendar", href: "/school-calendar", icon: CalendarDays, permission: "classes.view" },
  ];

  const operationsItems: NavItem[] = [
    { name: "Team", href: "/users", icon: UserCog, permission: "staff.view" },
    { name: "Instructors", href: "/instructor-management", icon: GraduationCap, permission: "staff.manage", feature: "instructor_portal" },
    { name: "Locations", href: "/schools", icon: Globe, permission: "schools.view" },
    { name: "Prospects", href: "/prospects", icon: UserSearch, permission: "prospects.view" },
  ];

  const managementItems: NavItem[] = [
    { name: "Student Pulse AI", href: "/student-pulse-ai", icon: Sparkles, permission: "dashboard.view" },
    { name: "Instructor Command Centre", href: "/instructor-command-centre", icon: Sparkles, permission: "dashboard.view" },
    { name: "Parent Engagement", href: "/parent-engagement-intelligence", icon: Sparkles, permission: "dashboard.view" },
    { name: "Pulse AI Analytics", href: "/student-pulse-ai/analytics", icon: Sparkles, permission: "dashboard.view" },
    { name: "Network Intelligence", href: "/student-pulse-ai/network", icon: Sparkles, permission: "dashboard.view" },
    { name: "Pulse AI Predictions", href: "/student-pulse-ai/predictions", icon: Sparkles, permission: "dashboard.view" },
    { name: "Autopilot Readiness", href: "/student-pulse-ai/autopilot-readiness", icon: Sparkles, permission: "dashboard.view" },
    { name: "Limited Autopilot", href: "/student-pulse-ai/autopilot", icon: Sparkles, permission: "dashboard.view" },
    { name: "Quality Control", href: "/student-pulse-ai/quality", icon: Sparkles, permission: "dashboard.view" },
    { name: "AI Training", href: "/student-pulse-ai/training", icon: Sparkles, permission: "dashboard.view" },
    { name: "AI Setup Wizard", href: "/student-pulse-ai/setup", icon: Sparkles, permission: "dashboard.view" },
    { name: "Instructor Coaching", href: "/student-pulse-ai/coaching", icon: Sparkles, permission: "dashboard.view" },
    { name: "Reports", href: "/reports", icon: FileText, permission: "reports.view", feature: "eligibility_report" },
    { name: "Finance", href: "/finance", icon: PoundSterling, permission: "finance.view" },
    { name: "Cash Payments", href: "/cash-payments", icon: PoundSterling, permission: "finance.view" },
    { name: "Settings", href: "/settings", icon: Settings, permission: "settings.view" },
  ];

  const gradingItems: NavItem[] = [
    { name: "Grading Sheets", href: "/grading-templates", icon: FileEdit, permission: "belt_ranks.manage" },
    { name: "Grading Sessions", href: "/grading-sessions", icon: ClipboardList, permission: "belt_ranks.manage" },
    { name: "Testing Candidates", href: "/testing-candidates", icon: ClipboardCheck, permission: "students.view", feature: "grading_ready.flag" },
    { name: "Bulk Promotions", href: "/bulk-promotions", icon: ArrowUpCircle, permission: "belt_ranks.manage", feature: "belt_requirements" },
  ];

  const studentExtras: NavItem[] = [
    { name: "Star Rankings", href: "/leaderboard", icon: Trophy, permission: "leaderboard.view" },
    { name: "Pending Rewards", href: "/pending-rewards", icon: Gift, permission: "awards.manage" },
    { name: "Badges", href: "/badges", icon: Medal, permission: "students.manage" },
    { name: "Leadership", href: "/students?tab=leadership", icon: Swords, permission: "settings.view", feature: "leadership.programme" },
  ];

  const portalItems: NavItem[] = [
    { name: "Parents", href: "/parents", icon: UserPlus, permission: "students.view" },
    { name: "News", href: "/announcements", icon: Megaphone, permission: "settings.view" },
  ];

  const ownerItems: NavItem[] = [
    { name: "Owner Compliance", href: "/owner-dashboard", icon: Crown, permission: "owner_dashboard.view", feature: "oos.full" },
    { name: "Vault", href: "/vault", icon: FolderLock, permission: "vault.view" },
    { name: "Vault Admin", href: "/vault-admin", icon: ShieldAlert, permission: "vault.manage" },
  ];

  const filteredOverview = filterByPermissionAndFeature(overviewItems);
  const filteredOperations = filterByPermissionAndFeature(operationsItems);
  const filteredManagement = filterByPermissionAndFeature(managementItems);
  const filteredGrading = filterByPermissionAndFeature(gradingItems);
  const filteredStudentExtras = filterByPermissionAndFeature(studentExtras);
  const filteredPortal = filterByPermissionAndFeature(portalItems);
  const filteredOwner = filterByPermissionAndFeature(ownerItems);

  const isGradingActive = ["/testing-candidates", "/bulk-promotions", "/grading-templates", "/grading-sessions"].includes(location);

  const sections: NavSection[] = [
    { label: "OVERVIEW", items: filteredOverview },
    { label: "OPERATIONS", items: filteredOperations },
    { label: "MANAGEMENT", items: filteredManagement },
  ].filter(s => s.items.length > 0);

  const branding = useBranding();
  const brandedColor = isBranded && franchiseBranding?.primaryColor ? franchiseBranding.primaryColor : undefined;
  const accentColor = brandedColor || branding.accent || "hsl(var(--sidebar-primary))";
  const isLightSidebar = branding.sidebarStyle === "light";

  const isItemActive = (item: NavItem) => {
    if (item.href.includes('?')) {
      return location === item.href.split('?')[0] && window.location.search === '?' + item.href.split('?')[1];
    }
    if (item.href === "/students") {
      return location === "/students" && !window.location.search.includes('tab=') || location.startsWith("/students/");
    }
    return location === item.href;
  };

  const currentView = user?.isSuperadmin ? "master" : isFranchiseEnabled ? "network" : "owner";

  const NavLink = ({ item, isCollapsed }: { item: NavItem; isCollapsed: boolean }) => {
    const active = isItemActive(item);
    const content = (
      <Link href={item.href}>
        <div
          className={`flex items-center gap-3 rounded-lg text-[13px] cursor-pointer group relative
            transition-all duration-[250ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
            isCollapsed ? "justify-center px-2 py-2.5" : "px-3 py-2"
          } ${active ? sidebarItemActive : sidebarItemIdle}`}
          data-testid={`nav-${item.href.replace('/', '')}`}
        >
          {active && (
            <div
              className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full transition-all duration-300 shadow-[0_0_8px_rgba(var(--accent-glow),0.4)]"
              style={{ backgroundColor: accentColor }}
            />
          )}
          <item.icon
            className={`w-[18px] h-[18px] shrink-0 transition-all duration-[250ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
              active ? "scale-105" : "group-hover:text-slate-200 group-hover:translate-x-[1px] group-hover:scale-[1.04]"
            }`}
            style={active ? { color: accentColor } : {}}
          />
          {!isCollapsed && (
            <span className={`transition-all duration-[250ms] ${active ? "" : "group-hover:translate-x-[1px]"}`}>
              {item.name}
            </span>
          )}
        </div>
      </Link>
    );

    if (isCollapsed) {
      return (
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>{content}</TooltipTrigger>
          <TooltipContent side="right" className="bg-slate-800/95 backdrop-blur-sm text-white border-slate-700/50 text-xs shadow-xl">
            {item.name}
          </TooltipContent>
        </Tooltip>
      );
    }
    return content;
  };

  const SectionLabel = ({ label, isCollapsed }: { label: string; isCollapsed: boolean }) => {
    if (isCollapsed) {
      return <div className={`my-3 mx-2 h-px ${sidebarDivider}`} />;
    }
    return (
      <div className="pt-6 pb-1.5 px-3">
        <span className={`text-[10px] font-semibold uppercase tracking-[0.12em] ${sidebarMuted}`}>{label}</span>
      </div>
    );
  };

  const sidebarClasses = isLightSidebar
    ? "bg-[#F8FAFC]/[0.98] text-slate-700"
    : "bg-[#0F172A]/[0.97] text-slate-300";
  const sidebarBorder = isLightSidebar ? "border-black/[0.06]" : "border-white/[0.06]";
  const sidebarItemActive = isLightSidebar
    ? "bg-black/[0.05] text-slate-900 font-medium"
    : "bg-white/[0.08] text-white font-medium backdrop-blur-[2px] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)]";
  const sidebarItemIdle = isLightSidebar
    ? "text-slate-500 hover:text-slate-800 hover:bg-black/[0.03]"
    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]";
  const sidebarMuted = isLightSidebar ? "text-slate-400" : "text-slate-500/80";
  const sidebarDivider = isLightSidebar ? "bg-gradient-to-r from-transparent via-slate-300/50 to-transparent" : "bg-gradient-to-r from-transparent via-slate-700/50 to-transparent";
  const sidebarCardBg = isLightSidebar ? "bg-black/[0.03] border border-black/[0.05]" : "bg-white/[0.03] border border-white/[0.05]";
  const sidebarNameColor = isLightSidebar ? "text-slate-900" : "text-white";

  const SidebarContent = ({ isCollapsed = false }: { isCollapsed?: boolean }) => (
    <div className={`flex flex-col h-full backdrop-blur-xl select-none ${sidebarClasses}`}>
      <div className={`flex items-center gap-3 ${sidebarBorder} border-b shrink-0 ${isCollapsed ? "justify-center p-3" : "px-4 py-4"}`}>
        <img 
          src={isBranded && franchiseBranding?.logoUrl ? franchiseBranding.logoUrl : (branding.logoUrl || "/assets/logo.png")} 
          alt={isBranded && franchiseBranding?.platformName ? `${franchiseBranding.platformName} Logo` : "Budo Attendance Logo"}
          className="w-8 h-8 object-contain shrink-0 rounded"
        />
        {!isCollapsed && (
          <div className="min-w-0 flex-1">
            <h1 className={`text-sm font-bold tracking-wide uppercase truncate ${sidebarNameColor}`}
              style={brandedColor ? { color: brandedColor } : undefined}>
              {isBranded && franchiseBranding?.platformName ? franchiseBranding.platformName : "Budo"}
            </h1>
            <p className="text-[11px] text-slate-500 truncate">{branding.schoolName || schoolProfile.schoolName || "Management"}</p>
          </div>
        )}
      </div>

      {!isCollapsed && (
        <div className="px-3 pt-3 shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg ${isLightSidebar ? "bg-black/[0.03] hover:bg-black/[0.06] border border-black/[0.06] text-slate-600" : "bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] text-slate-300"} text-xs transition-all duration-200`} data-testid="workspace-switcher">
                <div className="w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold shrink-0" style={{ backgroundColor: accentColor, color: '#0F172A' }}>
                  {currentView === "master" ? "M" : currentView === "network" ? "N" : "O"}
                </div>
                <span className="flex-1 text-left font-medium truncate">
                  {currentView === "master" ? "Master View" : currentView === "network" ? "Network View" : "Owner View"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className={`w-52 backdrop-blur-lg shadow-2xl ${isLightSidebar ? "bg-white/95 border-slate-200 text-slate-700" : "bg-[#1E293B]/95 border-slate-700/50 text-slate-300"}`}>
              {user?.isSuperadmin && (
                <Link href="/admin">
                  <DropdownMenuItem className="gap-2 cursor-pointer hover:bg-white/10 hover:text-white focus:bg-white/10 focus:text-white">
                    <ShieldCheck className="w-4 h-4 text-orange-400" />
                    Master View
                  </DropdownMenuItem>
                </Link>
              )}
              {isFranchiseEnabled && (
                <Link href="/franchise">
                  <DropdownMenuItem className="gap-2 cursor-pointer hover:bg-white/10 hover:text-white focus:bg-white/10 focus:text-white">
                    <Network className="w-4 h-4 text-purple-400" />
                    Network View
                  </DropdownMenuItem>
                </Link>
              )}
              <Link href="/dashboard">
                <DropdownMenuItem className="gap-2 cursor-pointer hover:bg-white/10 hover:text-white focus:bg-white/10 focus:text-white">
                  <Crown className="w-4 h-4 text-amber-400" />
                  Owner View
                </DropdownMenuItem>
              </Link>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {!isCollapsed && (
        <div className="px-3 pt-3 shrink-0">
          <Link href="/students">
            <div
              className="w-full flex items-center justify-start gap-2 h-8 px-3 text-xs font-medium rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
              style={{ backgroundColor: branding.accent || branding.primary || '#16A34A', color: branding.accentContrast || '#ffffff' }}
              data-testid="button-quick-add-student"
            >
              <Plus className="w-3.5 h-3.5" style={{ color: branding.accentContrast || '#ffffff' }} />
              Add Student
            </div>
          </Link>
        </div>
      )}

      <TooltipProvider>
        <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-1 space-y-0.5 scrollbar-thin">
          {sections.map((section) => (
            <div key={section.label}>
              <SectionLabel label={section.label} isCollapsed={isCollapsed} />
              {section.items.map((item) => (
                <NavLink key={item.href} item={item} isCollapsed={isCollapsed} />
              ))}
            </div>
          ))}

          {filteredGrading.length > 0 && (
            <div>
              <SectionLabel label="GRADING & TESTING" isCollapsed={isCollapsed} />
              {isCollapsed ? (
                filteredGrading.map((item) => (
                  <NavLink key={item.href} item={item} isCollapsed={isCollapsed} />
                ))
              ) : (
                <Collapsible open={gradingOpen || isGradingActive} onOpenChange={setGradingOpen}>
                  <CollapsibleTrigger asChild>
                    <div
                      className={`flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] cursor-pointer group
                        transition-all duration-[250ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
                        isGradingActive ? sidebarItemActive : sidebarItemIdle
                      }`}
                    >
                      <ClipboardCheck
                        className={`w-[18px] h-[18px] shrink-0 transition-all duration-[250ms] ${
                          isGradingActive ? "scale-105" : "group-hover:translate-x-[1px] group-hover:scale-[1.04]"
                        }`}
                        style={isGradingActive ? { color: accentColor } : {}}
                      />
                      <span className={`flex-1 transition-all duration-[250ms] ${isGradingActive ? "" : "group-hover:translate-x-[1px]"}`}>Grading & Testing</span>
                      <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-[250ms] ${(gradingOpen || isGradingActive) ? "rotate-180" : ""}`} />
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="ml-4 space-y-0.5 mt-0.5">
                    {filteredGrading.map((item) => {
                      const active = isItemActive(item);
                      return (
                        <Link key={item.href} href={item.href}>
                          <div
                            className={`flex items-center gap-3 px-3 py-1.5 rounded-lg text-[13px] cursor-pointer group relative
                              transition-all duration-[250ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
                              active ? sidebarItemActive : sidebarItemIdle
                            }`}
                          >
                            <item.icon
                              className={`w-4 h-4 shrink-0 transition-all duration-[250ms] ${
                                active ? "" : "group-hover:translate-x-[1px]"
                              }`}
                              style={active ? { color: accentColor } : {}}
                            />
                            <span className={`transition-all duration-[250ms] ${active ? "" : "group-hover:translate-x-[1px]"}`}>{item.name}</span>
                          </div>
                        </Link>
                      );
                    })}
                  </CollapsibleContent>
                </Collapsible>
              )}
            </div>
          )}

          {filteredStudentExtras.length > 0 && (
            <div>
              <SectionLabel label="AWARDS & RANKINGS" isCollapsed={isCollapsed} />
              {filteredStudentExtras.map((item) => (
                <NavLink key={item.href} item={item} isCollapsed={isCollapsed} />
              ))}
            </div>
          )}

          {filteredOwner.length > 0 && (
            <div>
              <SectionLabel label="OWNER" isCollapsed={isCollapsed} />
              {filteredOwner.map((item) => (
                <NavLink key={item.href} item={item} isCollapsed={isCollapsed} />
              ))}
            </div>
          )}

          {filteredPortal.length > 0 && (
            <div>
              <SectionLabel label="STUDENT APP" isCollapsed={isCollapsed} />
              {filteredPortal.map((item) => (
                <NavLink key={item.href} item={item} isCollapsed={isCollapsed} />
              ))}
            </div>
          )}

          <div>
            <SectionLabel label="RESOURCES" isCollapsed={isCollapsed} />
            <NavLink
              item={{ name: "Help Centre", href: "/plan-guide", icon: HelpCircle, permission: "dashboard.view" }}
              isCollapsed={isCollapsed}
            />
          </div>

          {externalLinks.length > 0 && !isCollapsed && (
            <div>
              <SectionLabel label="LINKS" isCollapsed={isCollapsed} />
              {externalLinks.map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] cursor-pointer group ${sidebarItemIdle} transition-all duration-[250ms] ease-[cubic-bezier(0.4,0,0.2,1)]`}
                >
                  <ExternalLinkIcon className="w-[18px] h-[18px] shrink-0 group-hover:text-slate-200 group-hover:translate-x-[1px] transition-all duration-[250ms]" />
                  <span className="truncate group-hover:translate-x-[1px] transition-all duration-[250ms]">{link.name}</span>
                </a>
              ))}
            </div>
          )}
        </nav>
      </TooltipProvider>

      <div className={`shrink-0 border-t ${sidebarBorder} ${isCollapsed ? "p-2" : "p-3"}`}>
        {!isCollapsed ? (
          <div className={`flex items-center gap-3 p-2.5 rounded-lg ${sidebarCardBg} mb-2 transition-all duration-200`}>
            <Avatar className={`w-8 h-8 border ${isLightSidebar ? "border-slate-300" : "border-slate-600"}`}>
              <AvatarImage src={user?.profileImageUrl || undefined} />
              <AvatarFallback className={`text-xs ${isLightSidebar ? "bg-slate-200 text-slate-700" : "bg-slate-700 text-white"}`}>{userInitials}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className={`text-xs font-medium truncate ${sidebarNameColor}`}>{displayName}</p>
              <p className="text-[10px] text-slate-500 truncate capitalize">{role.replace('_', ' ')}</p>
            </div>
            <Link href="/settings">
              <button className="p-1.5 rounded-md hover:bg-white/[0.08] text-slate-500 hover:text-slate-200 transition-all duration-200 hover:rotate-45" data-testid="nav-settings-shortcut">
                <Settings className="w-3.5 h-3.5" />
              </button>
            </Link>
          </div>
        ) : (
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <div className="flex justify-center mb-2">
                <Avatar className="w-8 h-8 border border-slate-600 cursor-pointer">
                  <AvatarImage src={user?.profileImageUrl || undefined} />
                  <AvatarFallback className="bg-slate-700 text-white text-xs">{userInitials}</AvatarFallback>
                </Avatar>
              </div>
            </TooltipTrigger>
            <TooltipContent side="right" className="bg-slate-800 text-white border-slate-700 text-xs">
              {displayName}
            </TooltipContent>
          </Tooltip>
        )}
        <Button 
          variant="ghost" 
          className={`w-full gap-2 text-slate-400 hover:text-red-400 hover:bg-red-500/[0.06] text-xs transition-all duration-[250ms] group ${isCollapsed ? "justify-center px-0" : "justify-start"}`}
          onClick={() => logout()}
          data-testid="button-logout"
        >
          <LogOut className="w-4 h-4 transition-transform duration-[250ms] group-hover:-translate-x-[1px]" />
          {!isCollapsed && <span>{t('common.signOut')}</span>}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background overflow-x-hidden w-full">
      <aside className={`fixed left-0 top-0 h-full z-30 hidden md:flex flex-col transition-all duration-[280ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${isLightSidebar ? "shadow-[4px_0_24px_-2px_rgba(0,0,0,0.08),1px_0_0_0_rgba(0,0,0,0.04)]" : "shadow-[4px_0_24px_-2px_rgba(0,0,0,0.3),1px_0_0_0_rgba(255,255,255,0.03)]"} ${collapsed ? "w-16" : "w-60"}`}>
        <SidebarContent isCollapsed={collapsed} />
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={`absolute -right-3 top-20 w-6 h-6 rounded-full flex items-center justify-center transition-all duration-200 z-50 shadow-xl hover:scale-110 opacity-0 hover:opacity-100 group-hover/aside:opacity-100 ${isLightSidebar ? "bg-white border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50" : "bg-[#1E293B] border border-white/[0.08] text-slate-400 hover:text-white hover:bg-slate-600"}`}
          style={{ opacity: 1 }}
          data-testid="button-collapse-sidebar"
        >
          {collapsed ? <ChevronsRight className="w-3.5 h-3.5" /> : <ChevronsLeft className="w-3.5 h-3.5" />}
        </button>
      </aside>

      <header className={`fixed top-0 left-0 right-0 h-14 px-4 backdrop-blur-xl z-40 flex md:hidden items-center justify-between border-b ${isLightSidebar ? "bg-white/[0.97] border-slate-200 shadow-[0_2px_16px_-2px_rgba(0,0,0,0.06)]" : "bg-[#0F172A]/[0.97] border-white/[0.06] shadow-[0_2px_16px_-2px_rgba(0,0,0,0.3)]"}`}>
        <div className="flex items-center gap-2 min-w-0">
          <Link href="/">
            <Button variant="ghost" size="icon" className={`flex-shrink-0 ${isLightSidebar ? "text-slate-600 hover:bg-black/5 hover:text-slate-900" : "text-slate-300 hover:bg-white/10 hover:text-white"}`} title="Home">
              <Home className="w-5 h-5" />
            </Button>
          </Link>
          <img src={branding.logoUrl || "/assets/logo.png"} alt="Logo" className="w-6 h-6 object-contain" />
          <span className={`font-bold text-sm tracking-wide uppercase ${sidebarNameColor}`}>BUDO</span>
        </div>
        <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className={`flex-shrink-0 ${isLightSidebar ? "text-slate-600 hover:bg-black/5 hover:text-slate-900" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}>
              <Menu className="w-5 h-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className={`p-0 w-[260px] max-w-[85vw] border-r ${isLightSidebar ? "bg-[#F8FAFC] border-slate-200" : "bg-[#0F172A] border-slate-700/50"}`}>
            <VisuallyHidden>
              <SheetTitle>{t('common.navigationMenu')}</SheetTitle>
            </VisuallyHidden>
            <SidebarContent isCollapsed={false} />
          </SheetContent>
        </Sheet>
      </header>

      <main className={`min-h-screen pt-14 md:pt-0 transition-all duration-[280ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${collapsed ? "md:ml-16" : "md:ml-60"} px-3 sm:px-6 py-4 sm:py-6 overflow-x-hidden`}>
        <OfflineBanner />
        <div className="w-full max-w-7xl mx-auto space-y-4 sm:space-y-6">
          {children}
        </div>
      </main>
    </div>
  );
}
