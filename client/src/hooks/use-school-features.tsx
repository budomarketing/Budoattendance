import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";

export interface SchoolFeatures {
  feature_leadership_module: boolean;
  feature_student_training_inbox: boolean;
}

const DEFAULT_FEATURES: SchoolFeatures = {
  feature_leadership_module: true,
  feature_student_training_inbox: true,
};

export function useSchoolFeatures() {
  const { isAuthenticated, user } = useAuth();

  const { data, isLoading, error } = useQuery<SchoolFeatures>({
    queryKey: ["/api/schools/me/features"],
    queryFn: async () => {
      try {
        const res = await fetch("/api/schools/me/features", {
          credentials: "include",
        });
        if (!res.ok) {
          return DEFAULT_FEATURES;
        }
        return res.json();
      } catch {
        return DEFAULT_FEATURES;
      }
    },
    enabled: isAuthenticated && !user?.isSuperadmin,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const features = data ?? DEFAULT_FEATURES;

  return {
    features,
    isLoading: isLoading && isAuthenticated && !user?.isSuperadmin,
    error,
    isLeadershipEnabled: features.feature_leadership_module,
    isTrainingInboxEnabled: features.feature_student_training_inbox,
  };
}
