import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

type PlanName = "starter" | "pro" | "elite";
type FeatureName =
  | "attendance.log"
  | "belt_history.view"
  | "belt_history.edit"
  | "dashboard.basic"
  | "belt_requirements"
  | "workshops.tracking"
  | "grading_ready.flag"
  | "instructor_override"
  | "eligibility_report"
  | "progress_bars"
  | "missed_class_alerts"
  | "attendance_trend_warnings"
  | "monthly_readiness_report"
  | "coaching_flags"
  | "multi_programme_tracking"
  | "exports.advanced"
  | "oos.full";

interface AppSettings {
  id: string;
  starterPlanEnabled: number;
  proPlanEnabled: number;
  elitePlanEnabled: number;
  updatedAt: string | null;
  updatedBy: string | null;
}

// Feature to plan mapping
const PLAN_FEATURES: Record<PlanName, FeatureName[]> = {
  starter: [
    "attendance.log",
    "belt_history.view",
    "belt_history.edit",
    "dashboard.basic",
  ],
  pro: [
    "attendance.log",
    "belt_history.view",
    "belt_history.edit",
    "dashboard.basic",
    "belt_requirements",
    "workshops.tracking",
    "grading_ready.flag",
    "instructor_override",
    "eligibility_report",
    "progress_bars",
  ],
  elite: [
    "attendance.log",
    "belt_history.view",
    "belt_history.edit",
    "dashboard.basic",
    "belt_requirements",
    "workshops.tracking",
    "grading_ready.flag",
    "instructor_override",
    "eligibility_report",
    "progress_bars",
    "missed_class_alerts",
    "attendance_trend_warnings",
    "monthly_readiness_report",
    "coaching_flags",
    "multi_programme_tracking",
    "exports.advanced",
    "oos.full",
  ],
};

const PLAN_HIERARCHY: PlanName[] = ["starter", "pro", "elite"];

function isPlanEnabled(settings: AppSettings | null, planName: PlanName): boolean {
  if (!settings) return true;
  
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

function getEffectivePlan(settings: AppSettings | null, userPlan: PlanName): PlanName {
  if (isPlanEnabled(settings, userPlan)) {
    return userPlan;
  }
  
  const userPlanIndex = PLAN_HIERARCHY.indexOf(userPlan);
  for (let i = userPlanIndex - 1; i >= 0; i--) {
    const plan = PLAN_HIERARCHY[i];
    if (isPlanEnabled(settings, plan)) {
      return plan;
    }
  }
  
  return "starter";
}

export function usePlanFeatures() {
  const { data: appSettings, isLoading } = useQuery<AppSettings>({
    queryKey: ["/api/plan-settings"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/plan-settings");
      return res.json();
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });
  
  // For now, assume all users are on elite - can be extended later
  const userPlan: PlanName = "elite";
  const effectivePlan = getEffectivePlan(appSettings || null, userPlan);
  
  const hasFeature = (feature: FeatureName): boolean => {
    const features = PLAN_FEATURES[effectivePlan];
    return features.includes(feature);
  };
  
  const hasPlan = (plan: PlanName): boolean => {
    const planIndex = PLAN_HIERARCHY.indexOf(plan);
    const effectiveIndex = PLAN_HIERARCHY.indexOf(effectivePlan);
    return effectiveIndex >= planIndex;
  };
  
  const isDowngraded = !isPlanEnabled(appSettings || null, userPlan);
  
  return {
    appSettings,
    isLoading,
    userPlan,
    effectivePlan,
    hasFeature,
    hasPlan,
    isDowngraded,
    isPlanEnabled: (plan: PlanName) => isPlanEnabled(appSettings || null, plan),
  };
}
