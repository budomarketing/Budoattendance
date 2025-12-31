import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { usersApi } from "@/lib/api";
import { useAuth } from "@/hooks/use-auth";
import type { User } from "@shared/schema";

interface PermissionsContextType {
  currentUser: User | null;
  permissions: Record<string, boolean>;
  hasPermission: (permissionKey: string) => boolean;
  loading: boolean;
}

const PermissionsContext = createContext<PermissionsContextType | undefined>(undefined);

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const { user: authUser, isLoading: authLoading } = useAuth();
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authUser) {
      setPermissions({});
      return;
    }
    
    setLoading(true);
    usersApi.getPermissions(authUser.id)
      .then(setPermissions)
      .catch((err) => {
        console.error("Failed to load permissions:", err);
        setPermissions({});
      })
      .finally(() => setLoading(false));
  }, [authUser?.id]);

  const hasPermission = (permissionKey: string): boolean => {
    if (!authUser) return false;
    if (authUser.role?.toLowerCase() === "admin" || authUser.role?.toLowerCase() === "owner") return true;
    return permissions[permissionKey] === true;
  };

  return (
    <PermissionsContext.Provider value={{ 
      currentUser: authUser as User | null, 
      permissions, 
      hasPermission,
      loading: authLoading || loading 
    }}>
      {children}
    </PermissionsContext.Provider>
  );
}

export function usePermissions() {
  const context = useContext(PermissionsContext);
  if (!context) {
    throw new Error("usePermissions must be used within a PermissionsProvider");
  }
  return context;
}

export const NAV_PERMISSIONS: Record<string, string> = {
  "/dashboard": "dashboard.view",
  "/students": "students.view",
  "/classes": "classes.view",
  "/schools": "schools.view",
  "/users": "staff.view",
  "/settings": "settings.view",
};
