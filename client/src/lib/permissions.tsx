import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { usersApi, User } from "@/lib/api";

interface PermissionsContextType {
  currentUser: User | null;
  permissions: Record<string, boolean>;
  setCurrentUser: (user: User | null) => void;
  hasPermission: (permissionKey: string) => boolean;
  loading: boolean;
}

const PermissionsContext = createContext<PermissionsContextType | undefined>(undefined);

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUserState] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    usersApi.getAll().then(setUsers).catch(console.error);
  }, []);

  useEffect(() => {
    if (!currentUser && users.length > 0) {
      const admin = users.find(u => u.role === "Admin") || users[0];
      if (admin) setCurrentUserState(admin);
    }
  }, [users, currentUser]);

  useEffect(() => {
    if (!currentUser) {
      setPermissions({});
      return;
    }
    
    setLoading(true);
    usersApi.getPermissions(currentUser.id)
      .then(setPermissions)
      .catch((err) => {
        console.error("Failed to load permissions:", err);
        setPermissions({});
      })
      .finally(() => setLoading(false));
  }, [currentUser]);

  const setCurrentUser = (user: User | null) => {
    setCurrentUserState(user);
  };

  const hasPermission = (permissionKey: string): boolean => {
    if (!currentUser) return false;
    if (currentUser.role === "Admin") return true;
    return permissions[permissionKey] === true;
  };

  return (
    <PermissionsContext.Provider value={{ 
      currentUser, 
      permissions, 
      setCurrentUser, 
      hasPermission,
      loading 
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
