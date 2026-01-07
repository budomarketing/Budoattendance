import { useAuth } from "./use-auth";
import { Permission, StaffRole, ROLE_PERMISSIONS } from "@shared/permissions";

export function usePermissions() {
  const { user } = useAuth();
  
  const role: StaffRole = ((user as any)?.role as StaffRole) || 'front_desk';
  
  const permissions = ROLE_PERMISSIONS[role] || [];

  const can = (permission: Permission): boolean => {
    return permissions.includes(permission);
  };

  const canAny = (perms: Permission[]): boolean => {
    return perms.some(p => permissions.includes(p));
  };

  const canAll = (perms: Permission[]): boolean => {
    return perms.every(p => permissions.includes(p));
  };

  return {
    role,
    permissions,
    can,
    canAny,
    canAll,
    isOwner: role === 'owner',
    isManager: role === 'manager',
    isAdmin: role === 'admin' || role === 'owner' || role === 'manager',
  };
}
