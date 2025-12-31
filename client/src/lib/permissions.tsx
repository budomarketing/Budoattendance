export type Permission = 
  | 'view_dashboard'
  | 'view_students'
  | 'manage_students'
  | 'view_classes'
  | 'manage_classes'
  | 'view_attendance'
  | 'take_attendance'
  | 'view_schools'
  | 'manage_schools'
  | 'view_staff'
  | 'manage_staff'
  | 'view_settings'
  | 'manage_integrations';

export type StaffRole = 'owner' | 'admin' | 'instructor' | 'assistant' | 'staff';

export const ROLE_LABELS: Record<StaffRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  instructor: 'Instructor',
  assistant: 'Assistant',
  staff: 'Staff',
};

export const ROLE_DESCRIPTIONS: Record<StaffRole, string> = {
  owner: 'Full access to all features and settings',
  admin: 'Manage students, classes, staff, and view reports',
  instructor: 'Manage classes, take attendance, view students',
  assistant: 'Take attendance, view students and classes',
  staff: 'View-only access to basic information',
};

export const ROLE_PERMISSIONS: Record<StaffRole, Permission[]> = {
  owner: [
    'view_dashboard',
    'view_students',
    'manage_students',
    'view_classes',
    'manage_classes',
    'view_attendance',
    'take_attendance',
    'view_schools',
    'manage_schools',
    'view_staff',
    'manage_staff',
    'view_settings',
    'manage_integrations',
  ],
  admin: [
    'view_dashboard',
    'view_students',
    'manage_students',
    'view_classes',
    'manage_classes',
    'view_attendance',
    'take_attendance',
    'view_schools',
    'manage_schools',
    'view_staff',
    'manage_staff',
    'view_settings',
  ],
  instructor: [
    'view_dashboard',
    'view_students',
    'view_classes',
    'manage_classes',
    'view_attendance',
    'take_attendance',
    'view_schools',
  ],
  assistant: [
    'view_dashboard',
    'view_students',
    'view_classes',
    'view_attendance',
    'take_attendance',
  ],
  staff: [
    'view_dashboard',
    'view_students',
    'view_classes',
    'view_attendance',
  ],
};

export const PERMISSION_LABELS: Record<Permission, string> = {
  view_dashboard: 'View Dashboard',
  view_students: 'View Students',
  manage_students: 'Manage Students',
  view_classes: 'View Classes',
  manage_classes: 'Manage Classes',
  view_attendance: 'View Attendance',
  take_attendance: 'Take Attendance',
  view_schools: 'View Schools',
  manage_schools: 'Manage Schools',
  view_staff: 'View Staff',
  manage_staff: 'Manage Staff',
  view_settings: 'View Settings',
  manage_integrations: 'Manage Integrations',
};

export const PERMISSION_GROUPS = {
  dashboard: ['view_dashboard'],
  students: ['view_students', 'manage_students'],
  classes: ['view_classes', 'manage_classes'],
  attendance: ['view_attendance', 'take_attendance'],
  schools: ['view_schools', 'manage_schools'],
  staff: ['view_staff', 'manage_staff'],
  settings: ['view_settings', 'manage_integrations'],
} as const;

export function hasPermission(role: StaffRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function hasAnyPermission(role: StaffRole, permissions: Permission[]): boolean {
  return permissions.some(p => hasPermission(role, p));
}

export function hasAllPermissions(role: StaffRole, permissions: Permission[]): boolean {
  return permissions.every(p => hasPermission(role, p));
}

export function getPermissionsForRole(role: StaffRole): Permission[] {
  return ROLE_PERMISSIONS[role] || [];
}

export const NAV_PERMISSIONS: Record<string, Permission> = {
  '/dashboard': 'view_dashboard',
  '/students': 'view_students',
  '/classes': 'view_classes',
  '/schools': 'view_schools',
  '/users': 'view_staff',
  '/settings': 'view_settings',
};
