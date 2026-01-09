import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

type PlanName = "starter" | "pro" | "elite";

interface PlanSettingsResponse {
  id?: string;
  starterPlanEnabled: number;
  proPlanEnabled: number;
  elitePlanEnabled: number;
  updatedAt?: string | null;
  updatedBy?: string | null;
  userPlan: string;
  effectivePlan: string;
  features: string[];
}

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
    staleTime: 5 * 60 * 1000,
  });
  
  const userPlan = (planSettings?.userPlan || "starter") as PlanName;
  const effectivePlan = (planSettings?.effectivePlan || "starter") as PlanName;
  const features = planSettings?.features || [];
  
  const hasFeature = (feature: string): boolean => {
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
    features,
    hasFeature,
    hasPlan,
    isDowngraded,
    isPlanEnabled: (plan: PlanName) => isPlanEnabledFromSettings(planSettings || null, plan),
  };
}
