import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { StoreProvider } from "@/lib/store";
import { useBranding as useBrandingHook } from "@/hooks/use-branding";
import { useAuth } from "@/hooks/use-auth";
import { ProtectedRoute, SuperadminRoute } from "@/components/protected-route";
import React, { Suspense } from "react";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Students from "@/pages/students";
import StudentDetails from "@/pages/student-details";
import Classes from "@/pages/classes";
import Schools from "@/pages/schools";
const Settings = React.lazy(() => import("@/pages/settings"));
import BulkPromotions from "@/pages/bulk-promotions";
import Users from "@/pages/users";
import Reports from "@/pages/reports";
import Leaderboard from "@/pages/leaderboard";
import PendingRewards from "@/pages/pending-rewards";
import TestingCandidates from "@/pages/testing-candidates";
import Login from "@/pages/login";
import ResetPassword from "@/pages/reset-password";
import CheckIn from "@/pages/check-in";
import PermanentCheckIn from "@/pages/permanent-check-in";
import MasterDashboard from "@/pages/master-dashboard";
import StudentPulseAI from "@/pages/student-pulse-ai";
import StudentPulseAISettings from "@/pages/student-pulse-ai-settings";
import StudentPulseAIAutomationQueue from "@/pages/student-pulse-ai-automation-queue";
import StudentPulseAIWorkflowMappings from "@/pages/student-pulse-ai-workflow-mappings";
import StudentPulseAISuggestedMessages from "@/pages/student-pulse-ai-suggested-messages";
import StudentPulseAIDailyBriefing from "@/pages/student-pulse-ai-daily-briefing";
import StudentPulseAIOutcomes from "@/pages/student-pulse-ai-outcomes";
import InstructorCommandCentre from "@/pages/instructor-command-centre";
import ParentEngagementIntelligence from "@/pages/parent-engagement-intelligence";
import StudentPulseAIAnalytics from "@/pages/student-pulse-ai-analytics";
import StudentPulseAINetwork from "@/pages/student-pulse-ai-network";
import StudentPulseAIPredictions from "@/pages/student-pulse-ai-predictions";
import StudentPulseAIAutopilotReadiness from "@/pages/student-pulse-ai-autopilot-readiness";
import StudentPulseAIAutopilot from "@/pages/student-pulse-ai-autopilot";
import StudentPulseAIQuality from "@/pages/student-pulse-ai-quality";
import StudentPulseAITraining from "@/pages/student-pulse-ai-training";
import StudentPulseAISetup from "@/pages/student-pulse-ai-setup";
import StudentPulseAICoaching from "@/pages/student-pulse-ai-coaching";
import Parents from "@/pages/parents";
import Announcements from "@/pages/announcements";
import ParentPortal from "@/pages/parent-portal";
import InstructorPortal from "@/pages/instructor-portal";
import SchoolApp from "@/pages/school-app";
import InstructorApp from "@/pages/instructor-app";
import OwnerDashboard from "@/pages/owner-dashboard";
import StaffLeave from "@/pages/staff-leave";
import PlanRestricted from "@/pages/plan-restricted";
import TrainingInbox from "@/pages/training-inbox";
import LeadershipSetup from "@/pages/leadership-setup";
import LeadershipSettings from "@/pages/leadership-settings";
import FeatureDisabled from "@/pages/feature-disabled";
import Badges from "@/pages/badges";
import InstructorManagement from "@/pages/instructor-management";
import GradingTemplates from "@/pages/grading-templates";
import GradingSessions from "@/pages/grading-sessions";
import SubscriptionExpired from "@/pages/subscription-expired";
import Vault from "@/pages/vault";
import VaultAdmin from "@/pages/vault-admin";
import Prospects from "@/pages/prospects";
import ClassBookings from "@/pages/class-bookings";
import SchoolCalendar from "@/pages/school-calendar";
import Finance from "@/pages/finance";
import CashPayments from "@/pages/cash-payments";
import FranchiseDashboard from "@/pages/franchise-dashboard";
import PlanGuide from "@/pages/plan-guide";
import { useSchoolFeatures } from "@/hooks/use-school-features";
import { Loader2 } from "lucide-react";

function LeadershipSetupGated() {
  const { isLeadershipEnabled, isLoading } = useSchoolFeatures();
  
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  
  if (!isLeadershipEnabled) {
    return <FeatureDisabled featureName="Leadership Programme" />;
  }
  
  return <LeadershipSetup />;
}

function LeadershipSettingsGated() {
  const { isLeadershipEnabled, isLoading } = useSchoolFeatures();
  
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  
  if (!isLeadershipEnabled) {
    return <FeatureDisabled featureName="Leadership Programme" />;
  }
  
  return <LeadershipSettings />;
}

function TrainingInboxGated() {
  const { isTrainingInboxEnabled, isLoading } = useSchoolFeatures();
  
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  
  if (!isTrainingInboxEnabled) {
    return <FeatureDisabled featureName="Training Inbox" />;
  }
  
  return <TrainingInbox />;
}

function BrandingInitializer({ children }: { children: React.ReactNode }) {
  useBrandingHook();
  return <>{children}</>;
}

function AuthenticatedRouter() {
  return (
    <StoreProvider>
      <BrandingInitializer>
      <Switch>
        <Route path="/">
          <Redirect to="/dashboard" />
        </Route>
        <Route path="/dashboard">
          <ProtectedRoute permission="dashboard.view" feature="dashboard.basic">
            <Dashboard />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAI />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/settings">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAISettings />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/automation-queue">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAIAutomationQueue />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/workflow-mappings">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAIWorkflowMappings />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/suggested-messages">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAISuggestedMessages />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/daily-briefing">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAIDailyBriefing />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/outcomes">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAIOutcomes />
          </ProtectedRoute>
        </Route>
        <Route path="/instructor-command-centre">
          <ProtectedRoute permission="dashboard.view">
            <InstructorCommandCentre />
          </ProtectedRoute>
        </Route>
        <Route path="/parent-engagement-intelligence">
          <ProtectedRoute permission="dashboard.view">
            <ParentEngagementIntelligence />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/analytics">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAIAnalytics />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/network">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAINetwork />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/predictions">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAIPredictions />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/autopilot-readiness">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAIAutopilotReadiness />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/autopilot">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAIAutopilot />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/quality">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAIQuality />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/training">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAITraining />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/setup">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAISetup />
          </ProtectedRoute>
        </Route>
        <Route path="/student-pulse-ai/coaching">
          <ProtectedRoute permission="dashboard.view">
            <StudentPulseAICoaching />
          </ProtectedRoute>
        </Route>
        <Route path="/students">
          <ProtectedRoute permission="students.view">
            <Students />
          </ProtectedRoute>
        </Route>
        <Route path="/students/:id">
          <ProtectedRoute permission="students.view">
            <StudentDetails />
          </ProtectedRoute>
        </Route>
        <Route path="/classes">
          <ProtectedRoute permission="classes.view" feature="attendance.log">
            <Classes />
          </ProtectedRoute>
        </Route>
        <Route path="/schools">
          <ProtectedRoute permission="schools.view">
            <Schools />
          </ProtectedRoute>
        </Route>
        <Route path="/users">
          <ProtectedRoute permission="staff.view">
            <Users />
          </ProtectedRoute>
        </Route>
        <Route path="/reports">
          <ProtectedRoute permission="reports.view" feature="eligibility_report">
            <Reports />
          </ProtectedRoute>
        </Route>
        <Route path="/leaderboard">
          <ProtectedRoute permission="leaderboard.view">
            <Leaderboard />
          </ProtectedRoute>
        </Route>
        <Route path="/pending-rewards">
          <ProtectedRoute permission="awards.manage">
            <PendingRewards />
          </ProtectedRoute>
        </Route>
        <Route path="/badges">
          <ProtectedRoute permission="students.manage">
            <Badges />
          </ProtectedRoute>
        </Route>
        <Route path="/testing-candidates">
          <ProtectedRoute permission="students.view" feature="grading_ready.flag">
            <TestingCandidates />
          </ProtectedRoute>
        </Route>
        <Route path="/settings">
          <ProtectedRoute permission="settings.view">
            <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>}>
              <Settings />
            </Suspense>
          </ProtectedRoute>
        </Route>
        <Route path="/grading-templates">
          <ProtectedRoute permission="belt_ranks.manage">
            <GradingTemplates />
          </ProtectedRoute>
        </Route>
        <Route path="/grading-sessions">
          <ProtectedRoute permission="belt_ranks.manage">
            <GradingSessions />
          </ProtectedRoute>
        </Route>
        <Route path="/bulk-promotions">
          <ProtectedRoute permission="belt_ranks.manage" feature="belt_requirements">
            <BulkPromotions />
          </ProtectedRoute>
        </Route>
        <Route path="/vault">
          <ProtectedRoute permission="vault.view">
            <Vault />
          </ProtectedRoute>
        </Route>
        <Route path="/vault-admin">
          <ProtectedRoute permission="vault.manage">
            <VaultAdmin />
          </ProtectedRoute>
        </Route>
        <Route path="/prospects">
          <ProtectedRoute permission="prospects.view">
            <Prospects />
          </ProtectedRoute>
        </Route>
        <Route path="/class-bookings">
          <ProtectedRoute permission="classes.manage">
            <ClassBookings />
          </ProtectedRoute>
        </Route>
        <Route path="/school-calendar">
          <ProtectedRoute permission="classes.view">
            <SchoolCalendar />
          </ProtectedRoute>
        </Route>
        <Route path="/finance">
          <ProtectedRoute permission="finance.view">
            <Finance />
          </ProtectedRoute>
        </Route>
        <Route path="/cash-payments">
          <ProtectedRoute permission="finance.view">
            <CashPayments />
          </ProtectedRoute>
        </Route>
        <Route path="/admin">
          <SuperadminRoute>
            <MasterDashboard />
          </SuperadminRoute>
        </Route>
        <Route path="/franchise">
          <ProtectedRoute permission="owner_dashboard.view">
            <FranchiseDashboard />
          </ProtectedRoute>
        </Route>
        <Route path="/parents">
          <ProtectedRoute permission="students.view">
            <Parents />
          </ProtectedRoute>
        </Route>
        <Route path="/announcements">
          <ProtectedRoute permission="settings.view">
            <Announcements />
          </ProtectedRoute>
        </Route>
        <Route path="/owner-dashboard">
          <ProtectedRoute permission="owner_dashboard.view" feature="oos.full">
            <OwnerDashboard />
          </ProtectedRoute>
        </Route>
        <Route path="/staff-leave">
          <ProtectedRoute permission="staff.view">
            <StaffLeave />
          </ProtectedRoute>
        </Route>
        <Route path="/instructor-management">
          <ProtectedRoute permission="staff.manage">
            <InstructorManagement />
          </ProtectedRoute>
        </Route>
        <Route path="/leadership-setup">
          <LeadershipSetupGated />
        </Route>
        <Route path="/leadership-settings">
          <ProtectedRoute permission="students.manage">
            <LeadershipSettingsGated />
          </ProtectedRoute>
        </Route>
        <Route path="/my-training">
          <TrainingInboxGated />
        </Route>
        <Route path="/owner-focus">
          <Redirect to="/owner-dashboard" />
        </Route>
        <Route path="/owner-scorecard">
          <Redirect to="/owner-dashboard" />
        </Route>
        <Route path="/owner-playbooks">
          <Redirect to="/owner-dashboard" />
        </Route>
        <Route path="/plan-guide">
          <ProtectedRoute permission="dashboard.view">
            <PlanGuide />
          </ProtectedRoute>
        </Route>
        <Route path="/plan-restricted">
          <PlanRestricted />
        </Route>
        <Route path="/subscription-expired">
          <SubscriptionExpired />
        </Route>
        <Route component={NotFound} />
      </Switch>
      </BrandingInitializer>
    </StoreProvider>
  );
}

function AppContent() {
  const { isLoading, isAuthenticated } = useAuth();
  const [location] = useLocation();

  if (location.startsWith("/check-in/")) {
    return <CheckIn />;
  }

  if (location.startsWith("/permanent-check-in/")) {
    return <PermanentCheckIn />;
  }

  if (location.startsWith("/parent-portal") || location.startsWith("/student-portal")) {
    return <ParentPortal />;
  }

  if (location.startsWith("/instructor-portal")) {
    return <InstructorPortal />;
  }

  if (location.startsWith("/reset-password")) {
    return <ResetPassword />;
  }

  const knownPrefixes = ["/", "/dashboard", "/students", "/classes", "/schools", "/users", "/reports",
    "/leaderboard", "/pending-rewards", "/badges", "/testing-candidates", "/settings", "/grading",
    "/grading-templates", "/grading-sessions",
    "/bulk-promotions", "/vault", "/vault-admin", "/prospects", "/class-bookings", "/school-calendar", "/finance",
    "/admin", "/franchise", "/parents", "/announcements", "/owner-dashboard", "/staff-leave",
    "/instructor-management", "/leadership", "/leadership-settings", "/leadership-setup", "/my-training", "/owner-focus", "/owner-scorecard",
    "/owner-playbooks", "/plan-guide", "/plan-restricted", "/subscription-expired", "/login",
    "/student-pulse-ai", "/instructor-command-centre", "/parent-engagement-intelligence", "/cash-payments",
    "/check-in", "/permanent-check-in", "/parent-portal", "/student-portal", "/instructor-portal",
    "/reset-password", "/api"];
  const firstSegment = "/" + (location.split("/")[1] || "");
  const isKnownRoute = knownPrefixes.some(p => firstSegment === p || location.startsWith(p + "/"));
  if (!isKnownRoute && firstSegment.length > 1) {
    const slug = location.split("/")[1];
    const secondSegment = location.split("/")[2];
    if (secondSegment === "instructor") {
      return <InstructorApp slug={slug} />;
    }
    return <SchoolApp slug={slug} />;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  return <AuthenticatedRouter />;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 40, fontFamily: "sans-serif" }}>
          <h1 style={{ color: "red" }}>Something went wrong</h1>
          <pre style={{ whiteSpace: "pre-wrap", background: "#f5f5f5", padding: 16, borderRadius: 8, marginTop: 16 }}>
            {this.state.error?.message}
            {"\n\n"}
            {this.state.error?.stack}
          </pre>
          <button onClick={() => window.location.reload()} style={{ marginTop: 16, padding: "8px 16px", cursor: "pointer" }}>
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <AppContent />
        </TooltipProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}

export default App;
