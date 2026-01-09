import { usePermissions } from "@/hooks/use-permissions";
import { usePlanFeatures } from "@/hooks/use-plan-features";
import { useAuth } from "@/hooks/use-auth";
import type { Permission } from "@shared/permissions";
import { Redirect } from "wouter";
import { Loader2 } from "lucide-react";

interface ProtectedRouteProps {
  children: React.ReactNode;
  permission: Permission;
  feature?: string;
  fallback?: string;
  planFallback?: string;
}

export function ProtectedRoute({ 
  children, 
  permission, 
  feature,
  fallback = "/dashboard",
  planFallback = "/plan-restricted"
}: ProtectedRouteProps) {
  const { can } = usePermissions();
  const { hasFeature, isLoading } = usePlanFeatures();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (feature && !hasFeature(feature)) {
    return <Redirect to={planFallback} />;
  }

  if (!can(permission)) {
    return <Redirect to={fallback} />;
  }

  return <>{children}</>;
}

interface SuperadminRouteProps {
  children: React.ReactNode;
  fallback?: string;
}

export function SuperadminRoute({ children, fallback = "/dashboard" }: SuperadminRouteProps) {
  const { user } = useAuth();

  if (!user?.isSuperadmin) {
    return <Redirect to={fallback} />;
  }

  return <>{children}</>;
}
