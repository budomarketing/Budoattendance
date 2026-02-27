import { ReactNode } from "react";
import { usePlanFeatures } from "@/hooks/use-plan-features";
import { Loader2 } from "lucide-react";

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
  | "oos.full"
  | "elite_bi";

interface FeatureGateProps {
  feature?: FeatureName;
  requiredPlan?: PlanName;
  children: ReactNode;
  fallback?: ReactNode;
  showLoading?: boolean;
}

export function FeatureGate({
  feature,
  requiredPlan,
  children,
  fallback = null,
  showLoading = false,
}: FeatureGateProps) {
  const { hasFeature, hasPlan, isLoading } = usePlanFeatures();

  if (isLoading) {
    if (showLoading) {
      return (
        <div className="flex items-center justify-center p-4">
          <Loader2 className="h-4 w-4 animate-spin" />
        </div>
      );
    }
    return null;
  }

  let hasAccess = true;

  if (feature) {
    hasAccess = hasAccess && hasFeature(feature);
  }

  if (requiredPlan) {
    hasAccess = hasAccess && hasPlan(requiredPlan);
  }

  if (!hasAccess) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

interface PlanBadgeProps {
  plan: PlanName;
  className?: string;
}

export function PlanBadge({ plan, className = "" }: PlanBadgeProps) {
  const { isPlanEnabled } = usePlanFeatures();
  const isEnabled = isPlanEnabled(plan);

  const planColors = {
    starter: isEnabled ? "bg-gray-500" : "bg-gray-300",
    pro: isEnabled ? "bg-blue-500" : "bg-blue-300",
    elite: isEnabled ? "bg-purple-500" : "bg-purple-300",
  };

  const planLabels = {
    starter: "Starter",
    pro: "Pro",
    elite: "Elite",
  };

  return (
    <span 
      className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium text-white ${planColors[plan]} ${className}`}
      data-testid={`badge-plan-${plan}`}
    >
      {planLabels[plan]}
      {!isEnabled && " (Disabled)"}
    </span>
  );
}
