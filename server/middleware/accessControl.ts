import { Request, Response, NextFunction } from "express";
import { storage } from "../storage";

export function requireActiveAccess() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user as any;
      
      if (!user) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      if (user.isSuperadmin) {
        return next();
      }

      const ownerId = user.ownerId || user.claims?.sub;
      
      if (!ownerId) {
        return next();
      }

      const settings = await storage.getTenantSettings(ownerId);
      
      if (!settings) {
        return next();
      }

      if (settings.accessStatus === 'suspended') {
        return res.status(403).json({ 
          message: "Access suspended",
          code: "ACCESS_SUSPENDED",
          accessStatus: "suspended"
        });
      }

      if (settings.accessStatus === 'expired') {
        return res.status(403).json({ 
          message: "Subscription expired",
          code: "ACCESS_EXPIRED",
          accessStatus: "expired"
        });
      }

      if (settings.accessMode !== 'unlimited' && settings.accessExpiresAt) {
        const today = new Date().toISOString().split('T')[0];
        if (settings.accessExpiresAt < today) {
          await storage.updateTenantAccess(ownerId, { accessStatus: 'expired' });
          return res.status(403).json({ 
            message: "Subscription expired",
            code: "ACCESS_EXPIRED",
            accessStatus: "expired"
          });
        }
      }

      next();
    } catch (error) {
      console.error("Access control error:", error);
      next();
    }
  };
}

export function requireSuperadmin() {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.user as any;
    
    if (!user) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    if (!user.isSuperadmin) {
      return res.status(403).json({ message: "Superadmin access required" });
    }

    next();
  };
}
