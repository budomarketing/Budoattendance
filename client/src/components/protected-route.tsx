import { usePermissions } from "@/hooks/use-permissions";
import { useAuth } from "@/hooks/use-auth";
import type { Permission } from "@shared/permissions";
import { Redirect } from "wouter";

interface ProtectedRouteProps {
  children: React.ReactNode;
  permission: Permission;
  fallback?: string;
}

export function ProtectedRoute({ children, permission, fallback = "/dashboard" }: ProtectedRouteProps) {
  const { can } = usePermissions();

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
