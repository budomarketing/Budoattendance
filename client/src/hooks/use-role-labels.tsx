import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { roleLabelsApi, type RoleLabel } from "@/lib/api";

const VALID_ROLES = ['owner', 'manager', 'admin', 'instructor', 'front_desk', 'assistant', 'staff'] as const;
type RoleKey = typeof VALID_ROLES[number];

const DEFAULT_LABELS: Record<RoleKey, string> = {
  owner: 'Owner',
  manager: 'Manager',
  admin: 'Admin',
  instructor: 'Instructor',
  front_desk: 'Front Desk',
  assistant: 'Assistant',
  staff: 'Staff',
};

export function useRoleLabels() {
  const queryClient = useQueryClient();

  const { data: labels = [], isLoading, error } = useQuery<RoleLabel[]>({
    queryKey: ["role-labels"],
    queryFn: roleLabelsApi.getAll,
    staleTime: 30000,
  });

  const updateMutation = useMutation({
    mutationFn: ({ roleKey, displayName }: { roleKey: string; displayName: string }) =>
      roleLabelsApi.update(roleKey, displayName),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["role-labels"] });
    },
  });

  const getDisplayName = (roleKey: string): string => {
    const label = labels.find(l => l.roleKey === roleKey);
    if (label) return label.displayName;
    if (roleKey in DEFAULT_LABELS) {
      return DEFAULT_LABELS[roleKey as RoleKey];
    }
    return roleKey.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  };

  const labelsMap: Record<string, string> = {};
  for (const label of labels) {
    labelsMap[label.roleKey] = label.displayName;
  }
  for (const key of VALID_ROLES) {
    if (!(key in labelsMap)) {
      labelsMap[key] = DEFAULT_LABELS[key];
    }
  }

  return {
    labels,
    labelsMap,
    isLoading,
    error,
    getDisplayName,
    updateLabel: updateMutation.mutate,
    isUpdating: updateMutation.isPending,
  };
}
