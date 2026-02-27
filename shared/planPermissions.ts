import type { PlanName, FeatureName, AppSettings } from "./schema";

// Feature to plan mapping - which features are included in which plans
const PLAN_FEATURES: Record<PlanName, FeatureName[]> = {
  starter: [
    "attendance.log",
    "belt_history.view",
    "belt_history.edit",
    "dashboard.basic",
  ],
  pro: [
    // Includes all starter features
    "attendance.log",
    "belt_history.view",
    "belt_history.edit",
    "dashboard.basic",
    // Pro-specific features
    "belt_requirements",
    "workshops.tracking",
    "grading_ready.flag",
    "instructor_override",
    "eligibility_report",
    "progress_bars",
  ],
  elite: [
    // Includes all starter features
    "attendance.log",
    "belt_history.view",
    "belt_history.edit",
    "dashboard.basic",
    // Includes all pro features
    "belt_requirements",
    "workshops.tracking",
    "grading_ready.flag",
    "instructor_override",
    "eligibility_report",
    "progress_bars",
    // Elite-specific features
    "missed_class_alerts",
    "attendance_trend_warnings",
    "monthly_readiness_report",
    "coaching_flags",
    "multi_programme_tracking",
    "exports.advanced",
    "oos.full",
    "instructor_portal",
    "elite_bi",
  ],
};

// Plan descriptions for UI display
export const PLAN_INFO: Record<PlanName, { label: string; description: string }> = {
  starter: {
    label: "Starter (Attendance Only)",
    description: "Basic attendance logging, belt history, and dashboard colour status",
  },
  pro: {
    label: "Pro (Progress & Grading Readiness)",
    description: "Belt requirements, workshop tracking, grading-ready flags, eligibility reports, and progress bars",
  },
  elite: {
    label: "Elite (Retention & Insights)",
    description: "Missed class alerts, attendance trends, monthly reports, coaching flags, multi-programme tracking, and advanced exports",
  },
};

// Plan hierarchy (higher index = higher tier)
const PLAN_HIERARCHY: PlanName[] = ["starter", "pro", "elite"];

// Check if a specific plan is enabled in app settings
export function isPlanEnabled(settings: AppSettings | null, planName: PlanName): boolean {
  if (!settings) {
    // Default: all plans enabled
    return true;
  }

  switch (planName) {
    case "starter":
      return settings.starterPlanEnabled === 1;
    case "pro":
      return settings.proPlanEnabled === 1;
    case "elite":
      return settings.elitePlanEnabled === 1;
    default:
      return false;
  }
}

// Get enabled plans list
export function getEnabledPlans(settings: AppSettings | null): PlanName[] {
  return PLAN_HIERARCHY.filter(plan => isPlanEnabled(settings, plan));
}

// Get effective plan - if user's plan is disabled, downgrade to highest enabled plan below it
export function getEffectivePlan(settings: AppSettings | null, userPlan: PlanName): PlanName {
  // If user's plan is enabled, return it
  if (isPlanEnabled(settings, userPlan)) {
    return userPlan;
  }

  // Find the highest enabled plan at or below user's plan level
  const userPlanIndex = PLAN_HIERARCHY.indexOf(userPlan);
  
  for (let i = userPlanIndex - 1; i >= 0; i--) {
    const plan = PLAN_HIERARCHY[i];
    if (isPlanEnabled(settings, plan)) {
      return plan;
    }
  }

  // Fallback: starter should always be enabled, but if somehow all disabled, force starter
  return "starter";
}

// Check if a user has access to a specific feature based on their effective plan
export function hasFeature(settings: AppSettings | null, userPlan: PlanName, feature: FeatureName): boolean {
  const effectivePlan = getEffectivePlan(settings, userPlan);
  const planFeatures = PLAN_FEATURES[effectivePlan];
  return planFeatures.includes(feature);
}

// Get all features available for a plan
export function getPlanFeatures(planName: PlanName): FeatureName[] {
  return PLAN_FEATURES[planName] || [];
}

// Check if user was downgraded (their current plan is disabled)
export function isDowngraded(settings: AppSettings | null, userPlan: PlanName): boolean {
  return !isPlanEnabled(settings, userPlan);
}

// Get downgrade message if applicable
export function getDowngradeMessage(settings: AppSettings | null, userPlan: PlanName): string | null {
  if (!isDowngraded(settings, userPlan)) {
    return null;
  }
  
  const effectivePlan = getEffectivePlan(settings, userPlan);
  const effectiveLabel = PLAN_INFO[effectivePlan].label;
  
  return `Your plan is currently unavailable. You've been placed on ${effectiveLabel} until it's re-enabled.`;
}

// Get feature restriction message
export function getFeatureRestrictionMessage(feature: FeatureName): string {
  return "Your current plan does not include this feature.";
}

// Get minimum plan required for a feature
export function getMinimumPlanForFeature(feature: FeatureName): PlanName {
  // Check from lowest to highest plan
  for (const plan of PLAN_HIERARCHY) {
    if (PLAN_FEATURES[plan].includes(feature)) {
      return plan;
    }
  }
  return "elite"; // Default to highest if not found
}
