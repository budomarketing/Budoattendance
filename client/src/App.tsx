import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { StoreProvider } from "@/lib/store";
import { useAuth } from "@/hooks/use-auth";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Students from "@/pages/students";
import StudentDetails from "@/pages/student-details";
import Classes from "@/pages/classes";
import Schools from "@/pages/schools";
import Settings from "@/pages/settings";
import Users from "@/pages/users";
import Reports from "@/pages/reports";
import Leaderboard from "@/pages/leaderboard";
import Login from "@/pages/login";
import CheckIn from "@/pages/check-in";
import { Loader2 } from "lucide-react";

function AuthenticatedRouter() {
  return (
    <StoreProvider>
      <Switch>
        <Route path="/">
          <Redirect to="/dashboard" />
        </Route>
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/students" component={Students} />
        <Route path="/students/:id" component={StudentDetails} />
        <Route path="/classes" component={Classes} />
        <Route path="/schools" component={Schools} />
        <Route path="/users" component={Users} />
        <Route path="/reports" component={Reports} />
        <Route path="/leaderboard" component={Leaderboard} />
        <Route path="/settings" component={Settings} />
        <Route component={NotFound} />
      </Switch>
    </StoreProvider>
  );
}

function AppContent() {
  const { isLoading, isAuthenticated } = useAuth();
  const [location] = useLocation();

  if (location.startsWith("/check-in/")) {
    return <CheckIn />;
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

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <AppContent />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
