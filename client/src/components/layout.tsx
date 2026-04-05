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
  BookOpen
} from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useStore } from "@/lib/store";
import { useAuth } from "@/hooks/use-auth";
import { usePermissions } from "@/hooks/use-permissions";
import { usePlanFeatures } from "@/hooks/use-plan-features";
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

export default function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [portalAdminOpen, setPortalAdminOpen] = useState(false);
  const [gradingTestingOpen, setGradingTestingOpen] = useState(false);
  const [studentsOpen, setStudentsOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [leadershipOpen, setLeadershipOpen] = useState(false);
  const [ownerOpen, setOwnerOpen] = useState(false);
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

  type NavItem = { name: string; href: string; icon: any; permission: Permission; feature?: string };

  const ownerItems: NavItem[] = [
    { name: t('nav.ownerDashboard', 'Owner Dashboard'), href: "/owner-dashboard", icon: Crown, permission: "owner_dashboard.view", feature: "oos.full" },
    { name: 'Vault', href: "/vault", icon: FolderLock, permission: "vault.view" },
    { name: 'Vault Admin', href: "/vault-admin", icon: ShieldAlert, permission: "vault.manage" },
  ];

  const navigation: NavItem[] = [
    { name: t('nav.attendance', 'Attendance'), href: "/classes", icon: Calendar, permission: "classes.view", feature: "attendance.log" },
    { name: t('nav.instructorPortal', 'Instructor Portal'), href: "/instructor-management", icon: GraduationCap, permission: "staff.manage", feature: "instructor_portal" },
    { name: t('nav.prospects', 'Prospects'), href: "/prospects", icon: UserSearch, permission: "prospects.view" },
    { name: t('nav.classBookings', 'Class Bookings'), href: "/class-bookings", icon: CalendarCheck, permission: "classes.manage" },
    { name: t('nav.calendar', 'Calendar'), href: "/school-calendar", icon: CalendarDays, permission: "classes.view" },
    { name: t('nav.finance', 'Finance'), href: "/finance", icon: PoundSterling, permission: "finance.view" },
    { name: t('nav.settings'), href: "/settings", icon: Settings, permission: "settings.view" },
    { name: "Plan Guide", href: "/plan-guide", icon: BookOpen, permission: "dashboard.view" },
  ];

  const dashboardItems: NavItem[] = [
    { name: t('nav.dashboard'), href: "/dashboard", icon: LayoutDashboard, permission: "dashboard.view", feature: "dashboard.basic" },
    { name: t('nav.staff'), href: "/users", icon: UserCog, permission: "staff.view" },
    { name: t('nav.reports'), href: "/reports", icon: FileText, permission: "reports.view", feature: "eligibility_report" },
    { name: t('nav.locations'), href: "/schools", icon: Globe, permission: "schools.view" },
  ];

  const portalAdminItems: NavItem[] = [
    { name: t('nav.parents'), href: "/parents", icon: UserPlus, permission: "students.view" },
    { name: t('nav.news'), href: "/announcements", icon: Megaphone, permission: "settings.view" },
  ];

  const gradingTestingItems: NavItem[] = [
    { name: t('nav.gradingSheets', 'Grading Sheets'), href: "/grading-templates", icon: FileEdit, permission: "belt_ranks.manage" },
    { name: t('nav.gradingSessions', 'Grading Sessions'), href: "/grading-sessions", icon: ClipboardList, permission: "belt_ranks.manage" },
    { name: t('nav.testingCandidates'), href: "/testing-candidates", icon: ClipboardCheck, permission: "students.view", feature: "grading_ready.flag" },
    { name: t('nav.bulkPromotions', 'Bulk Promotions'), href: "/bulk-promotions", icon: ArrowUpCircle, permission: "belt_ranks.manage", feature: "belt_requirements" },
  ];

  const studentsItems: NavItem[] = [
    { name: t('nav.students'), href: "/students", icon: Users, permission: "students.view" },
    { name: t('nav.leadership', 'Leadership'), href: "/students?tab=leadership", icon: Swords, permission: "settings.view", feature: "leadership.programme" },
    { name: t('nav.starRankings'), href: "/leaderboard", icon: Trophy, permission: "leaderboard.view" },
    { name: t('nav.pendingRewards'), href: "/pending-rewards", icon: Gift, permission: "awards.manage" },
    { name: t('nav.badges', 'Badges'), href: "/badges", icon: Medal, permission: "students.manage" },
  ];

  const leadershipItems: NavItem[] = [
  ];

  const filterByPermissionAndFeature = (items: NavItem[]) => 
    items.filter(item => (user?.isSuperadmin || can(item.permission)) && (user?.isSuperadmin || !item.feature || hasFeature(item.feature)));

  const filteredOwnerItems = filterByPermissionAndFeature(ownerItems);
  const showOwner = filteredOwnerItems.length > 0;
  const isOwnerActive = location === "/owner-dashboard" || location === "/vault" || location === "/vault-admin";

  const filteredPortalAdminItems = filterByPermissionAndFeature(portalAdminItems);
  const showPortalAdmin = filteredPortalAdminItems.length > 0;
  const isPortalAdminActive = location === "/parents" || location === "/announcements";

  const filteredGradingTestingItems = filterByPermissionAndFeature(gradingTestingItems);
  const showGradingTesting = filteredGradingTestingItems.length > 0;
  const isGradingTestingActive = location === "/testing-candidates" || location === "/bulk-promotions" || location === "/grading-templates" || location === "/grading-sessions";

  const filteredStudentsItems = filterByPermissionAndFeature(studentsItems);
  const showStudents = filteredStudentsItems.length > 0;
  const isStudentsActive = location === "/students" || location.startsWith("/students?") || location === "/leaderboard" || location === "/pending-rewards" || location === "/badges" || location.startsWith("/students/");

  const filteredLeadershipItems = filterByPermissionAndFeature(leadershipItems);
  const showLeadership = filteredLeadershipItems.length > 0;
  const isLeadershipActive = location === "/leadership-setup" || location === "/leadership-settings";


  const filteredDashboardItems = filterByPermissionAndFeature(dashboardItems);
  const showDashboard = filteredDashboardItems.length > 0;
  const isDashboardActive = location === "/dashboard" || location === "/users" || location === "/reports" || location === "/schools";

  const filteredNavigation = filterByPermissionAndFeature(navigation);

  const brandedColor = isBranded && franchiseBranding?.primaryColor ? franchiseBranding.primaryColor : undefined;

  const SidebarContent = () => (
    <div
      className="flex flex-col h-full bg-sidebar text-sidebar-foreground border-r border-sidebar-border"
      style={brandedColor ? { '--franchise-accent': brandedColor } as React.CSSProperties : undefined}
    >
      <div className="p-6 flex items-center gap-3">
        <img 
          src={isBranded && franchiseBranding?.logoUrl ? franchiseBranding.logoUrl : "/assets/logo.png"} 
          alt={isBranded && franchiseBranding?.platformName ? `${franchiseBranding.platformName} Logo` : "Budo Attendance Logo"}
          className="w-10 h-10 object-contain"
        />
        <div>
          <h1
            className="text-xl font-display font-bold tracking-wider uppercase"
            style={brandedColor ? { color: brandedColor } : undefined}
          >
            {isBranded && franchiseBranding?.platformName ? franchiseBranding.platformName : "Budo Attendance"}
          </h1>
          <p className="text-xs text-sidebar-foreground/60">{schoolProfile.schoolName || "Global Management"}</p>
          {isBranded && franchiseBranding?.tagline && (
            <p className="text-xs text-sidebar-foreground/40 italic mt-0.5">{franchiseBranding.tagline}</p>
          )}
        </div>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
        {user?.isSuperadmin && (
          <Link href="/admin">
            <div
              className={`flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                location === "/admin"
                  ? "bg-orange-500/20 text-orange-400 shadow-sm border-l-4 border-orange-500"
                  : "hover:bg-orange-500/10 hover:text-orange-400 text-sidebar-foreground/80"
              }`}
            >
              <ShieldCheck className={`w-5 h-5 ${location === "/admin" ? "text-orange-500" : "group-hover:text-orange-500 transition-colors"}`} />
              {t('nav.masterDashboard')}
            </div>
          </Link>
        )}

        {isFranchiseEnabled && (
          <Link href="/franchise">
            <div
              className={`flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                location === "/franchise"
                  ? "bg-purple-500/20 text-purple-400 shadow-sm border-l-4 border-purple-500"
                  : "hover:bg-purple-500/10 hover:text-purple-400 text-sidebar-foreground/80"
              }`}
              data-testid="nav-network-dashboard"
            >
              <Network className={`w-5 h-5 ${location === "/franchise" ? "text-purple-500" : "group-hover:text-purple-500 transition-colors"}`} />
              Network Dashboard
            </div>
          </Link>
        )}

        {showOwner && (
          <Collapsible open={ownerOpen || isOwnerActive} onOpenChange={setOwnerOpen}>
            <CollapsibleTrigger asChild>
              <div
                className={`flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                  isOwnerActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm border-l-4 border-sidebar-primary"
                    : "hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                }`}
              >
                <Crown className={`w-5 h-5 ${isOwnerActive ? "text-sidebar-primary" : "group-hover:text-sidebar-primary transition-colors"}`} />
                <span className="flex-1">{t('nav.ownerDashboard', 'Owner Dashboard')}</span>
                {(ownerOpen || isOwnerActive) ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="pl-4 space-y-1 mt-1">
              {filteredOwnerItems.map((item) => {
                const isActive = location === item.href;
                return (
                  <Link key={item.name} href={item.href}>
                    <div
                      className={`flex items-center gap-3 px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                          : "hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                      }`}
                    >
                      <item.icon className={`w-4 h-4 ${isActive ? "text-sidebar-primary" : "group-hover:text-sidebar-primary transition-colors"}`} />
                      {item.name}
                    </div>
                  </Link>
                );
              })}
            </CollapsibleContent>
          </Collapsible>
        )}

        {showDashboard && (
          <Collapsible open={dashboardOpen || isDashboardActive} onOpenChange={setDashboardOpen}>
            <CollapsibleTrigger asChild>
              <div
                className={`flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                  isDashboardActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm border-l-4 border-sidebar-primary"
                    : "hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                }`}
              >
                <LayoutDashboard className={`w-5 h-5 ${isDashboardActive ? "text-sidebar-primary" : "group-hover:text-sidebar-primary transition-colors"}`} />
                <span className="flex-1">{t('nav.dashboard')}</span>
                {(dashboardOpen || isDashboardActive) ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="pl-4 space-y-1 mt-1">
              {filteredDashboardItems.map((item) => {
                const isActive = location === item.href;
                return (
                  <Link key={item.name} href={item.href}>
                    <div
                      className={`flex items-center gap-3 px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                          : "hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                      }`}
                    >
                      <item.icon className={`w-4 h-4 ${isActive ? "text-sidebar-primary" : "group-hover:text-sidebar-primary transition-colors"}`} />
                      {item.name}
                    </div>
                  </Link>
                );
              })}
            </CollapsibleContent>
          </Collapsible>
        )}

        {showStudents && (
          <Collapsible open={studentsOpen || isStudentsActive} onOpenChange={setStudentsOpen}>
            <CollapsibleTrigger asChild>
              <div
                className={`flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                  isStudentsActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm border-l-4 border-sidebar-primary"
                    : "hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                }`}
              >
                <Users className={`w-5 h-5 ${isStudentsActive ? "text-sidebar-primary" : "group-hover:text-sidebar-primary transition-colors"}`} />
                <span className="flex-1">{t('nav.students')}</span>
                {(studentsOpen || isStudentsActive) ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="pl-4 space-y-1 mt-1">
              {filteredStudentsItems.map((item) => {
                const isActive = item.href.includes('?')
                  ? location === item.href.split('?')[0] && window.location.search === '?' + item.href.split('?')[1]
                  : location === item.href && !window.location.search.includes('tab=');
                return (
                  <Link key={item.name} href={item.href}>
                    <div
                      className={`flex items-center gap-3 px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                          : "hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                      }`}
                    >
                      <item.icon className={`w-4 h-4 ${isActive ? "text-sidebar-primary" : "group-hover:text-sidebar-primary transition-colors"}`} />
                      {item.name}
                    </div>
                  </Link>
                );
              })}
            </CollapsibleContent>
          </Collapsible>
        )}
        
        {filteredNavigation.map((item) => {
          const isActive = location === item.href;
          return (
            <Link key={item.name} href={item.href}>
              <div
                className={`flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm border-l-4 border-sidebar-primary"
                    : "hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                }`}
              >
                <item.icon className={`w-5 h-5 ${isActive ? "text-sidebar-primary" : "group-hover:text-sidebar-primary transition-colors"}`} />
                {item.name}
              </div>
            </Link>
          );
        })}

        {showGradingTesting && (
          <Collapsible open={gradingTestingOpen || isGradingTestingActive} onOpenChange={setGradingTestingOpen}>
            <CollapsibleTrigger asChild>
              <div
                className={`flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                  isGradingTestingActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm border-l-4 border-sidebar-primary"
                    : "hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                }`}
              >
                <ClipboardCheck className={`w-5 h-5 ${isGradingTestingActive ? "text-sidebar-primary" : "group-hover:text-sidebar-primary transition-colors"}`} />
                <span className="flex-1">{t('nav.gradingTesting', 'Grading/Testing')}</span>
                {(gradingTestingOpen || isGradingTestingActive) ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="pl-4 space-y-1 mt-1">
              {filteredGradingTestingItems.map((item) => {
                const isActive = location === item.href;
                return (
                  <Link key={item.name} href={item.href}>
                    <div
                      className={`flex items-center gap-3 px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                          : "hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                      }`}
                    >
                      <item.icon className={`w-4 h-4 ${isActive ? "text-sidebar-primary" : "group-hover:text-sidebar-primary transition-colors"}`} />
                      {item.name}
                    </div>
                  </Link>
                );
              })}
            </CollapsibleContent>
          </Collapsible>
        )}

        {showLeadership && (
          <Collapsible open={leadershipOpen || isLeadershipActive} onOpenChange={setLeadershipOpen}>
            <CollapsibleTrigger asChild>
              <div
                className={`flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                  isLeadershipActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm border-l-4 border-sidebar-primary"
                    : "hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                }`}
              >
                <Swords className={`w-5 h-5 ${isLeadershipActive ? "text-sidebar-primary" : "group-hover:text-sidebar-primary transition-colors"}`} />
                <span className="flex-1">{t('nav.leadership', 'Leadership')}</span>
                {(leadershipOpen || isLeadershipActive) ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="pl-4 space-y-1 mt-1">
              {filteredLeadershipItems.map((item) => {
                const isActive = location === item.href;
                return (
                  <Link key={item.name} href={item.href}>
                    <div
                      className={`flex items-center gap-3 px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                          : "hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                      }`}
                    >
                      <item.icon className={`w-4 h-4 ${isActive ? "text-sidebar-primary" : "group-hover:text-sidebar-primary transition-colors"}`} />
                      {item.name}
                    </div>
                  </Link>
                );
              })}
            </CollapsibleContent>
          </Collapsible>
        )}


        {showPortalAdmin && (
          <Collapsible open={portalAdminOpen || isPortalAdminActive} onOpenChange={setPortalAdminOpen}>
            <CollapsibleTrigger asChild>
              <div
                className={`flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                  isPortalAdminActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm border-l-4 border-sidebar-primary"
                    : "hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                }`}
              >
                <GraduationCap className={`w-5 h-5 ${isPortalAdminActive ? "text-sidebar-primary" : "group-hover:text-sidebar-primary transition-colors"}`} />
                <span className="flex-1">{t('nav.studentPortalAdmin', 'Student Portal Admin')}</span>
                {(portalAdminOpen || isPortalAdminActive) ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="pl-4 space-y-1 mt-1">
              {filteredPortalAdminItems.map((item) => {
                const isActive = location === item.href;
                return (
                  <Link key={item.name} href={item.href}>
                    <div
                      className={`flex items-center gap-3 px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group ${
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                          : "hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
                      }`}
                    >
                      <item.icon className={`w-4 h-4 ${isActive ? "text-sidebar-primary" : "group-hover:text-sidebar-primary transition-colors"}`} />
                      {item.name}
                    </div>
                  </Link>
                );
              })}
            </CollapsibleContent>
          </Collapsible>
        )}
        
        {externalLinks.length > 0 && (
          <>
            <div className="pt-4 pb-2">
              <p className="px-4 text-xs font-semibold uppercase text-sidebar-foreground/50 tracking-wider">{t('common.externalLinks')}</p>
            </div>
            {externalLinks.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground text-sidebar-foreground/80"
              >
                <ExternalLinkIcon className="w-5 h-5 group-hover:text-sidebar-primary transition-colors" />
                {link.name}
              </a>
            ))}
          </>
        )}
      </nav>

      <div className="p-4 border-t border-sidebar-border">
        <div className="flex items-center gap-3 p-2 rounded-md bg-sidebar-accent/30 mb-4">
          <Avatar className="w-10 h-10 border border-sidebar-border">
            <AvatarImage src={user?.profileImageUrl || undefined} />
            <AvatarFallback>{userInitials}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{displayName}</p>
            <p className="text-xs text-muted-foreground truncate capitalize">{role.replace('_', ' ')}</p>
          </div>
        </div>
        <Button 
          variant="ghost" 
          className="w-full justify-start gap-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          onClick={() => logout()}
          data-testid="button-logout"
        >
          <LogOut className="w-4 h-4" />
          {t('common.signOut')}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background overflow-x-hidden w-full">
      {/* Desktop Sidebar - only visible on screens >= 768px */}
      <aside className="fixed left-0 top-0 h-full w-64 z-30 hidden md:flex">
        <SidebarContent />
      </aside>

      {/* Mobile Header - only visible on screens < 768px */}
      <header className="fixed top-0 left-0 right-0 h-16 px-4 bg-sidebar z-40 flex md:hidden items-center justify-between border-b border-sidebar-border">
        <div className="flex items-center gap-2 min-w-0">
          <Link href="/">
            <Button variant="ghost" size="icon" className="text-sidebar-foreground flex-shrink-0" title="Home">
              <Home className="w-5 h-5" />
            </Button>
          </Link>
          <Swords className="w-6 h-6 text-sidebar-primary flex-shrink-0" />
          <span className="font-display font-bold text-lg text-sidebar-foreground truncate">BUDO</span>
        </div>
        <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="text-sidebar-foreground flex-shrink-0">
              <Menu className="w-6 h-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-[280px] max-w-[85vw] bg-sidebar border-r border-sidebar-border">
            <VisuallyHidden>
              <SheetTitle>{t('common.navigationMenu')}</SheetTitle>
            </VisuallyHidden>
            <SidebarContent />
          </SheetContent>
        </Sheet>
      </header>

      {/* Main Content */}
      <main className="min-h-screen pt-16 md:pt-0 md:ml-64 px-3 sm:px-6 py-4 sm:py-6 overflow-x-hidden">
        <OfflineBanner />
        <div className="w-full max-w-7xl mx-auto space-y-4 sm:space-y-6">
          {children}
        </div>
      </main>
    </div>
  );
}
