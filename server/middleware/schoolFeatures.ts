import { Request, Response, NextFunction } from "express";
import { storage } from "../storage";
import type { SchoolFeatureKey } from "@shared/schema";

export async function isSchoolFeatureEnabled(
  schoolId: string,
  featureKey: SchoolFeatureKey
): Promise<boolean> {
  const feature = await storage.getSchoolFeature(schoolId, featureKey);
  if (!feature) {
    return true;
  }
  return feature.enabled === 1;
}

export function requireSchoolFeature(featureKey: SchoolFeatureKey) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const user = req.user as any;

    if (!user) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    const schoolId = user.claims?.metadata?.owner_id || user.claims?.sub;

    if (!schoolId) {
      return res.status(403).json({ error: "Unable to determine school context" });
    }

    const enabled = await isSchoolFeatureEnabled(schoolId, featureKey);

    if (!enabled) {
      return res.status(403).json({ error: "This feature is not enabled for your school." });
    }

    next();
  };
}
