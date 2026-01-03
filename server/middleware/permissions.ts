import { Request, Response, NextFunction } from "express";
import { Permission, StaffRole, hasPermission } from "@shared/permissions";

export function requirePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.user as any;
    
    if (!user) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const role: StaffRole = user.role || user.claims?.role;
    
    if (!role) {
      return res.status(403).json({ message: "No role assigned - permission denied" });
    }

    if (!hasPermission(role, permission)) {
      return res.status(403).json({ message: "Permission denied" });
    }

    next();
  };
}

export function requireAnyPermission(permissions: Permission[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.user as any;
    
    if (!user) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const role: StaffRole = user.role || user.claims?.role;
    
    if (!role) {
      return res.status(403).json({ message: "No role assigned - permission denied" });
    }

    const hasAny = permissions.some(p => hasPermission(role, p));
    if (!hasAny) {
      return res.status(403).json({ message: "Permission denied" });
    }

    next();
  };
}
