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

interface PlanSettingsResponse {
  id?: string;
  starterPlanEnabled: number;
  proPlanEnabled: number;
  elitePlanEnabled: number;
  updatedAt?: string | null;
  updatedBy?: string | null;
  userPlan: PlanName;
  effectivePlan: PlanName;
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

function isPlanEnabledFromSettings(settings: PlanSettingsResponse | null, planName: PlanName): boolean {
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

export function usePlanFeatures() {
  const { data: planSettings, isLoading } = useQuery<PlanSettingsResponse>({
    queryKey: ["/api/plan-settings"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/plan-settings");
      return res.json();
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });
  
  // Use server-provided plan info (default to starter for new school owners)
  const userPlan: PlanName = planSettings?.userPlan || "starter";
  const effectivePlan: PlanName = planSettings?.effectivePlan || "starter";
  
  const hasFeature = (feature: FeatureName): boolean => {
    const features = PLAN_FEATURES[effectivePlan];
    return features.includes(feature);
  };
  
  const hasPlan = (plan: PlanName): boolean => {
    const planIndex = PLAN_HIERARCHY.indexOf(plan);
    const effectiveIndex = PLAN_HIERARCHY.indexOf(effectivePlan);
    return effectiveIndex >= planIndex;
  };
  
  const isDowngraded = !isPlanEnabledFromSettings(planSettings || null, userPlan);
  
  return {
    appSettings: planSettings,
    isLoading,
    userPlan,
    effectivePlan,
    hasFeature,
    hasPlan,
    isDowngraded,
    isPlanEnabled: (plan: PlanName) => isPlanEnabledFromSettings(planSettings || null, plan),
  };
}
