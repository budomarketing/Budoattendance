import { Request, Response, NextFunction } from "express";
import { storage } from "../storage";
import { hasFeature, isPlanEnabled, getEffectivePlan } from "@shared/planPermissions";
import type { FeatureName, PlanName } from "@shared/schema";

// Get the user's plan from request (from tenant settings or default to elite)
async function getUserPlan(req: Request): Promise<PlanName> {
  const user = (req as any).user;
  if (!user?.id) {
    return "starter";
  }
  
  const tenantSettings = await storage.getTenantSettings(user.id);
  if (tenantSettings?.plan) {
    return tenantSettings.plan as PlanName;
  }
  
  // Default to elite if no tenant settings exist
  return "elite";
}

// Middleware to require a specific plan feature
export function requirePlanFeature(feature: FeatureName) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const appSettings = await storage.getAppSettings();
      const userPlan = await getUserPlan(req);
      
      if (!hasFeature(appSettings, userPlan, feature)) {
        return res.status(403).json({ 
          message: "This feature is not available with your current plan.",
          requiredFeature: feature,
          code: "PLAN_FEATURE_LOCKED"
        });
      }
      
      next();
    } catch (error) {
      console.error("Plan gating error:", error);
      res.status(500).json({ message: "Failed to check plan access" });
    }
  };
}

// Middleware to require a specific plan level
export function requirePlan(requiredPlan: PlanName) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const appSettings = await storage.getAppSettings();
      
      // Check if the required plan is enabled
      if (!isPlanEnabled(appSettings, requiredPlan)) {
        return res.status(403).json({
          message: "This plan is not currently available.",
          requiredPlan,
          code: "PLAN_DISABLED"
        });
      }
      
      const userPlan = await getUserPlan(req);
      const effectivePlan = getEffectivePlan(appSettings, userPlan);
      
      // Plan hierarchy check
      const planHierarchy: PlanName[] = ["starter", "pro", "elite"];
      const requiredIndex = planHierarchy.indexOf(requiredPlan);
      const effectiveIndex = planHierarchy.indexOf(effectivePlan);
      
      if (effectiveIndex < requiredIndex) {
        return res.status(403).json({
          message: "Your current plan does not include this feature.",
          requiredPlan,
          currentPlan: effectivePlan,
          code: "PLAN_UPGRADE_REQUIRED"
        });
      }
      
      next();
    } catch (error) {
      console.error("Plan gating error:", error);
      res.status(500).json({ message: "Failed to check plan access" });
    }
  };
}

// Attach app settings and effective plan to request for use in routes
export async function attachPlanInfo(req: Request, res: Response, next: NextFunction) {
  try {
    const appSettings = await storage.getAppSettings();
    const userPlan = await getUserPlan(req);
    const effectivePlan = getEffectivePlan(appSettings, userPlan);
    
    (req as any).appSettings = appSettings;
    (req as any).userPlan = userPlan;
    (req as any).effectivePlan = effectivePlan;
    
    next();
  } catch (error) {
    console.error("Plan info attachment error:", error);
    next(); // Continue without plan info
  }
}
