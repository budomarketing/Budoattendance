export type StaffRole = 'owner' | 'manager' | 'admin' | 'instructor' | 'front_desk' | 'assistant' | 'staff';

export const VALID_ROLES: StaffRole[] = ['owner', 'manager', 'admin', 'instructor', 'front_desk', 'assistant', 'staff'];

export function isValidRole(role: any): role is StaffRole {
  return VALID_ROLES.includes(role);
}

export type Permission =
  | 'dashboard.view'
  | 'owner_dashboard.view'
  | 'students.view'
  | 'students.manage'
  | 'classes.view'
  | 'classes.manage'
  | 'attendance.view'
  | 'attendance.mark'
  | 'schools.view'
  | 'schools.manage'
  | 'staff.view'
  | 'staff.manage'
  | 'leave.approve'
  | 'roles.rename'
  | 'grading.promote'
  | 'schedule.manage'
  | 'reports.view'
  | 'reports.export'
  | 'leaderboard.view'
  | 'awards.view'
  | 'awards.manage'
  | 'settings.view'
  | 'settings.manage'
  | 'belt_ranks.manage'
  | 'billing.view'
  | 'billing.manage'
  | 'master_dashboard.view'
  | 'master_dashboard.manage'
  | 'oos.full'
  | 'vault.view'
  | 'vault.manage'
  | 'prospects.view'
  | 'prospects.manage'
  | 'finance.view'
  | 'finance.manage';

export const ROLE_PERMISSIONS: Record<StaffRole, Permission[]> = {
  owner: [
    'dashboard.view',
    'owner_dashboard.view',
    'students.view',
    'students.manage',
    'classes.view',
    'classes.manage',
    'attendance.view',
    'attendance.mark',
    'schools.view',
    'schools.manage',
    'staff.view',
    'staff.manage',
    'leave.approve',
    'roles.rename',
    'grading.promote',
    'schedule.manage',
    'reports.view',
    'reports.export',
    'leaderboard.view',
    'awards.view',
    'awards.manage',
    'settings.view',
    'settings.manage',
    'belt_ranks.manage',
    'billing.view',
    'billing.manage',
    'oos.full',
    'vault.view',
    'vault.manage',
    'prospects.view',
    'prospects.manage',
    'finance.view',
    'finance.manage',
  ],
  manager: [
    'dashboard.view',
    'students.view',
    'students.manage',
    'classes.view',
    'classes.manage',
    'attendance.view',
    'attendance.mark',
    'schools.view',
    'schools.manage',
    'staff.view',
    'staff.manage',
    'leave.approve',
    'grading.promote',
    'schedule.manage',
    'reports.view',
    'reports.export',
    'leaderboard.view',
    'awards.view',
    'awards.manage',
    'settings.view',
    'settings.manage',
    'vault.view',
    'vault.manage',
    'prospects.view',
    'prospects.manage',
    'finance.view',
    'finance.manage',
  ],
  admin: [
    'dashboard.view',
    'students.view',
    'students.manage',
    'classes.view',
    'classes.manage',
    'attendance.view',
    'attendance.mark',
    'schools.view',
    'schools.manage',
    'staff.view',
    'staff.manage',
    'leave.approve',
    'grading.promote',
    'schedule.manage',
    'reports.view',
    'reports.export',
    'leaderboard.view',
    'awards.view',
    'awards.manage',
    'settings.view',
    'settings.manage',
    'vault.view',
    'vault.manage',
    'prospects.view',
    'prospects.manage',
    'finance.view',
    'finance.manage',
  ],
  instructor: [
    'dashboard.view',
    'students.view',
    'classes.view',
    'attendance.view',
    'attendance.mark',
    'grading.promote',
    'leaderboard.view',
    'awards.view',
    'awards.manage',
    'vault.view',
  ],
  front_desk: [
    'dashboard.view',
    'students.view',
    'classes.view',
    'attendance.view',
    'attendance.mark',
    'leaderboard.view',
    'awards.view',
    'awards.manage',
    'prospects.view',
    'prospects.manage',
  ],
  assistant: [
    'dashboard.view',
    'students.view',
    'classes.view',
    'attendance.view',
    'attendance.mark',
    'leaderboard.view',
    'awards.view',
  ],
  staff: [
    'dashboard.view',
    'students.view',
    'classes.view',
    'attendance.view',
    'leaderboard.view',
  ],
};

export function getRolePermissions(role: StaffRole): Permission[] {
  return ROLE_PERMISSIONS[role] || [];
}

export function hasPermission(role: StaffRole, permission: Permission): boolean {
  const permissions = getRolePermissions(role);
  return permissions.includes(permission);
}

export function hasAnyPermission(role: StaffRole, permissions: Permission[]): boolean {
  const rolePerms = getRolePermissions(role);
  return permissions.some(p => rolePerms.includes(p));
}

// Superadmin has all permissions including master dashboard
export function getSuperadminPermissions(): Permission[] {
  return [
    ...ROLE_PERMISSIONS.owner,
    'master_dashboard.view',
    'master_dashboard.manage',
  ];
}

export function hasSuperadminPermission(isSuperadmin: boolean, permission: Permission): boolean {
  if (!isSuperadmin) return false;
  const permissions = getSuperadminPermissions();
  return permissions.includes(permission);
}
