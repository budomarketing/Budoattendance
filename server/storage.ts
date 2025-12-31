import { 
  students, 
  classes,
  classEnrollments,
  attendanceRecords,
  locations,
  locationSchedules,
  integrationSettings,
  users,
  userLocations,
  permissions,
  rolePermissions,
  userPermissionOverrides,
  type Student, 
  type InsertStudent,
  type Class,
  type InsertClass,
  type ClassEnrollment,
  type InsertClassEnrollment,
  type AttendanceRecord,
  type InsertAttendanceRecord,
  type Location,
  type InsertLocation,
  type LocationSchedule,
  type InsertLocationSchedule,
  type IntegrationSetting,
  type InsertIntegrationSetting,
  type User,
  type InsertUser,
  type UserLocation,
  type InsertUserLocation,
  type Permission,
  type InsertPermission,
  type RolePermission,
  type UserPermissionOverride,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, sql, inArray } from "drizzle-orm";

export interface IStorage {
  // Students
  getStudents(): Promise<Student[]>;
  getStudent(id: string): Promise<Student | undefined>;
  createStudent(student: InsertStudent): Promise<Student>;
  updateStudent(id: string, student: Partial<InsertStudent>): Promise<Student | undefined>;
  deleteStudent(id: string): Promise<boolean>;

  // Classes
  getClasses(): Promise<Class[]>;
  getClass(id: string): Promise<Class | undefined>;
  createClass(cls: InsertClass): Promise<Class>;
  updateClass(id: string, cls: Partial<InsertClass>): Promise<Class | undefined>;
  deleteClass(id: string): Promise<boolean>;

  // Class Enrollments
  getClassEnrollments(classId: string): Promise<string[]>;
  enrollStudent(classId: string, studentId: string): Promise<void>;
  unenrollStudent(classId: string, studentId: string): Promise<void>;

  // Attendance
  getAttendanceRecords(): Promise<AttendanceRecord[]>;
  getStudentAttendance(studentId: string): Promise<AttendanceRecord[]>;
  getClassAttendance(classId: string, date: string): Promise<AttendanceRecord[]>;
  createAttendanceRecord(record: InsertAttendanceRecord): Promise<AttendanceRecord>;

  // Locations
  getLocations(): Promise<Location[]>;
  getLocation(id: string): Promise<Location | undefined>;
  createLocation(location: InsertLocation): Promise<Location>;
  updateLocation(id: string, location: Partial<InsertLocation>): Promise<Location | undefined>;
  deleteLocation(id: string): Promise<boolean>;

  // Location Schedules
  getLocationSchedules(locationId: string): Promise<LocationSchedule[]>;
  createLocationSchedule(schedule: InsertLocationSchedule): Promise<LocationSchedule>;

  // Integration Settings
  getIntegrationSettings(): Promise<IntegrationSetting[]>;
  getIntegrationSetting(provider: string): Promise<IntegrationSetting | undefined>;
  upsertIntegrationSetting(setting: InsertIntegrationSetting): Promise<IntegrationSetting>;
  deleteIntegrationSetting(provider: string): Promise<boolean>;

  // Users
  getUsers(locationId?: string): Promise<(User & { locations: string[] })[]>;
  getUser(id: string): Promise<(User & { locations: string[] }) | undefined>;
  createUser(user: InsertUser, locationIds: string[]): Promise<User & { locations: string[] }>;
  updateUser(id: string, user: Partial<InsertUser>, locationIds?: string[]): Promise<(User & { locations: string[] }) | undefined>;
  deleteUser(id: string): Promise<boolean>;

  // Permissions
  getPermissions(): Promise<Permission[]>;
  getRolePermissions(role: string): Promise<Record<string, boolean>>;
  getUserEffectivePermissions(userId: string, role: string): Promise<Record<string, boolean>>;
  setUserPermissionOverrides(userId: string, overrides: { permissionKey: string; allowed: boolean }[]): Promise<void>;
  seedPermissions(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Students
  async getStudents(): Promise<Student[]> {
    return await db.select().from(students);
  }

  async getStudent(id: string): Promise<Student | undefined> {
    const [student] = await db.select().from(students).where(eq(students.id, id));
    return student || undefined;
  }

  async createStudent(insertStudent: InsertStudent): Promise<Student> {
    const [student] = await db.insert(students).values(insertStudent).returning();
    return student;
  }

  async updateStudent(id: string, updateData: Partial<InsertStudent>): Promise<Student | undefined> {
    const [student] = await db
      .update(students)
      .set(updateData)
      .where(eq(students.id, id))
      .returning();
    return student || undefined;
  }

  async deleteStudent(id: string): Promise<boolean> {
    const result = await db.delete(students).where(eq(students.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Classes
  async getClasses(): Promise<Class[]> {
    return await db.select().from(classes);
  }

  async getClass(id: string): Promise<Class | undefined> {
    const [cls] = await db.select().from(classes).where(eq(classes.id, id));
    return cls || undefined;
  }

  async createClass(insertClass: InsertClass): Promise<Class> {
    const [cls] = await db.insert(classes).values(insertClass).returning();
    return cls;
  }

  async updateClass(id: string, updateData: Partial<InsertClass>): Promise<Class | undefined> {
    const [cls] = await db
      .update(classes)
      .set(updateData)
      .where(eq(classes.id, id))
      .returning();
    return cls || undefined;
  }

  async deleteClass(id: string): Promise<boolean> {
    const result = await db.delete(classes).where(eq(classes.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Class Enrollments
  async getClassEnrollments(classId: string): Promise<string[]> {
    const enrollments = await db
      .select()
      .from(classEnrollments)
      .where(eq(classEnrollments.classId, classId));
    return enrollments.map(e => e.studentId);
  }

  async enrollStudent(classId: string, studentId: string): Promise<void> {
    await db.insert(classEnrollments).values({ classId, studentId });
    
    // Update enrolled count
    const enrolledStudents = await this.getClassEnrollments(classId);
    await db.update(classes)
      .set({ enrolled: enrolledStudents.length })
      .where(eq(classes.id, classId));
  }

  async unenrollStudent(classId: string, studentId: string): Promise<void> {
    await db.delete(classEnrollments)
      .where(
        and(
          eq(classEnrollments.classId, classId),
          eq(classEnrollments.studentId, studentId)
        )
      );
    
    // Update enrolled count
    const enrolledStudents = await this.getClassEnrollments(classId);
    await db.update(classes)
      .set({ enrolled: enrolledStudents.length })
      .where(eq(classes.id, classId));
  }

  // Attendance
  async getAttendanceRecords(): Promise<AttendanceRecord[]> {
    return await db.select().from(attendanceRecords).orderBy(desc(attendanceRecords.date));
  }

  async getStudentAttendance(studentId: string): Promise<AttendanceRecord[]> {
    return await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.studentId, studentId))
      .orderBy(desc(attendanceRecords.date));
  }

  async getClassAttendance(classId: string, date: string): Promise<AttendanceRecord[]> {
    return await db
      .select()
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.classId, classId),
          eq(attendanceRecords.date, date)
        )
      );
  }

  async createAttendanceRecord(record: InsertAttendanceRecord): Promise<AttendanceRecord> {
    const [attendanceRecord] = await db
      .insert(attendanceRecords)
      .values(record)
      .returning();
    
    // Update student's last attendance
    await db.update(students)
      .set({ lastAttendance: record.date })
      .where(eq(students.id, record.studentId));
    
    return attendanceRecord;
  }

  // Locations
  async getLocations(): Promise<Location[]> {
    return await db.select().from(locations);
  }

  async getLocation(id: string): Promise<Location | undefined> {
    const [location] = await db.select().from(locations).where(eq(locations.id, id));
    return location || undefined;
  }

  async createLocation(insertLocation: InsertLocation): Promise<Location> {
    const [location] = await db.insert(locations).values(insertLocation).returning();
    return location;
  }

  async updateLocation(id: string, updateData: Partial<InsertLocation>): Promise<Location | undefined> {
    const [location] = await db
      .update(locations)
      .set(updateData)
      .where(eq(locations.id, id))
      .returning();
    return location || undefined;
  }

  async deleteLocation(id: string): Promise<boolean> {
    const result = await db.delete(locations).where(eq(locations.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Location Schedules
  async getLocationSchedules(locationId: string): Promise<LocationSchedule[]> {
    return await db
      .select()
      .from(locationSchedules)
      .where(eq(locationSchedules.locationId, locationId));
  }

  async createLocationSchedule(schedule: InsertLocationSchedule): Promise<LocationSchedule> {
    const [locationSchedule] = await db
      .insert(locationSchedules)
      .values(schedule)
      .returning();
    return locationSchedule;
  }

  // Integration Settings
  async getIntegrationSettings(): Promise<IntegrationSetting[]> {
    return await db.select().from(integrationSettings);
  }

  async getIntegrationSetting(provider: string): Promise<IntegrationSetting | undefined> {
    const [setting] = await db
      .select()
      .from(integrationSettings)
      .where(eq(integrationSettings.provider, provider));
    return setting || undefined;
  }

  async upsertIntegrationSetting(setting: InsertIntegrationSetting): Promise<IntegrationSetting> {
    const existing = await this.getIntegrationSetting(setting.provider);
    
    if (existing) {
      const [updated] = await db
        .update(integrationSettings)
        .set(setting)
        .where(eq(integrationSettings.provider, setting.provider))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(integrationSettings)
        .values(setting)
        .returning();
      return created;
    }
  }

  async deleteIntegrationSetting(provider: string): Promise<boolean> {
    const result = await db
      .delete(integrationSettings)
      .where(eq(integrationSettings.provider, provider));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Users
  async getUsers(locationId?: string): Promise<(User & { locations: string[] })[]> {
    let allUsers: User[];
    
    if (locationId) {
      // Get users for a specific location
      const userLocationRows = await db
        .select()
        .from(userLocations)
        .where(eq(userLocations.locationId, locationId));
      
      const userIds = userLocationRows.map(ul => ul.userId);
      if (userIds.length === 0) return [];
      
      allUsers = await db
        .select()
        .from(users)
        .where(inArray(users.id, userIds));
    } else {
      allUsers = await db.select().from(users);
    }
    
    // Get location assignments for all users
    const usersWithLocations = await Promise.all(
      allUsers.map(async (user) => {
        const assignments = await db
          .select()
          .from(userLocations)
          .where(eq(userLocations.userId, user.id));
        return {
          ...user,
          locations: assignments.map(a => a.locationId),
        };
      })
    );
    
    return usersWithLocations;
  }

  async getUser(id: string): Promise<(User & { locations: string[] }) | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    if (!user) return undefined;
    
    const assignments = await db
      .select()
      .from(userLocations)
      .where(eq(userLocations.userId, id));
    
    return {
      ...user,
      locations: assignments.map(a => a.locationId),
    };
  }

  async createUser(insertUser: InsertUser, locationIds: string[]): Promise<User & { locations: string[] }> {
    // Validate location IDs exist
    if (locationIds.length > 0) {
      const existingLocations = await db
        .select({ id: locations.id })
        .from(locations)
        .where(inArray(locations.id, locationIds));
      
      const existingIds = new Set(existingLocations.map(l => l.id));
      const invalidIds = locationIds.filter(id => !existingIds.has(id));
      
      if (invalidIds.length > 0) {
        throw new Error(`Invalid location IDs: ${invalidIds.join(', ')}`);
      }
    }
    
    const [user] = await db.insert(users).values(insertUser).returning();
    
    // Create location assignments
    if (locationIds.length > 0) {
      await db.insert(userLocations).values(
        locationIds.map((locationId, index) => ({
          userId: user.id,
          locationId,
          isPrimary: index === 0,
        }))
      );
    }
    
    return {
      ...user,
      locations: locationIds,
    };
  }

  async updateUser(id: string, updateData: Partial<InsertUser>, locationIds?: string[]): Promise<(User & { locations: string[] }) | undefined> {
    // Validate location IDs exist if provided
    if (locationIds !== undefined && locationIds.length > 0) {
      const existingLocations = await db
        .select({ id: locations.id })
        .from(locations)
        .where(inArray(locations.id, locationIds));
      
      const existingIds = new Set(existingLocations.map(l => l.id));
      const invalidIds = locationIds.filter(locId => !existingIds.has(locId));
      
      if (invalidIds.length > 0) {
        throw new Error(`Invalid location IDs: ${invalidIds.join(', ')}`);
      }
    }
    
    const [user] = await db
      .update(users)
      .set(updateData)
      .where(eq(users.id, id))
      .returning();
    
    if (!user) return undefined;
    
    // Update location assignments if provided
    if (locationIds !== undefined) {
      // Remove existing assignments
      await db.delete(userLocations).where(eq(userLocations.userId, id));
      
      // Create new assignments
      if (locationIds.length > 0) {
        await db.insert(userLocations).values(
          locationIds.map((locationId, index) => ({
            userId: id,
            locationId,
            isPrimary: index === 0,
          }))
        );
      }
    }
    
    // Get current assignments
    const assignments = await db
      .select()
      .from(userLocations)
      .where(eq(userLocations.userId, id));
    
    return {
      ...user,
      locations: assignments.map(a => a.locationId),
    };
  }

  async deleteUser(id: string): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Permissions
  async getPermissions(): Promise<Permission[]> {
    return await db.select().from(permissions).orderBy(permissions.category, permissions.sortOrder);
  }

  async getRolePermissions(role: string): Promise<Record<string, boolean>> {
    const normalizedRole = role.toLowerCase();
    const rolePerms = await db
      .select()
      .from(rolePermissions)
      .where(eq(rolePermissions.role, normalizedRole));
    
    const permMap: Record<string, boolean> = {};
    for (const rp of rolePerms) {
      permMap[rp.permissionKey] = rp.allowed;
    }
    return permMap;
  }

  async getUserEffectivePermissions(userId: string, role: string): Promise<Record<string, boolean>> {
    // Get role defaults first
    const rolePerms = await this.getRolePermissions(role);
    
    // Get user overrides
    const overrides = await db
      .select()
      .from(userPermissionOverrides)
      .where(eq(userPermissionOverrides.userId, userId));
    
    // Merge: user overrides take precedence
    const effectivePerms = { ...rolePerms };
    for (const override of overrides) {
      effectivePerms[override.permissionKey] = override.allowed;
    }
    
    return effectivePerms;
  }

  async setUserPermissionOverrides(
    userId: string, 
    overrides: { permissionKey: string; allowed: boolean }[]
  ): Promise<void> {
    // Delete all existing overrides for this user
    await db.delete(userPermissionOverrides).where(eq(userPermissionOverrides.userId, userId));
    
    // Insert new overrides
    if (overrides.length > 0) {
      await db.insert(userPermissionOverrides).values(
        overrides.map(o => ({
          userId,
          permissionKey: o.permissionKey,
          allowed: o.allowed,
        }))
      );
    }
  }

  async seedPermissions(): Promise<void> {
    // Check if permissions already seeded
    const existingPerms = await db.select().from(permissions);
    if (existingPerms.length > 0) return;

    // Define all permissions
    const permissionCatalog: InsertPermission[] = [
      // Dashboard
      { key: "dashboard.view", category: "Dashboard", label: "View Dashboard", description: "Access the dashboard page", sortOrder: 1 },
      
      // Students
      { key: "students.view", category: "Students", label: "View Students", description: "View student list and details", sortOrder: 1 },
      { key: "students.create", category: "Students", label: "Add Students", description: "Create new student records", sortOrder: 2 },
      { key: "students.edit", category: "Students", label: "Edit Students", description: "Modify student information", sortOrder: 3 },
      { key: "students.delete", category: "Students", label: "Delete Students", description: "Remove student records", sortOrder: 4 },
      
      // Classes
      { key: "classes.view", category: "Classes", label: "View Classes", description: "View class schedules and details", sortOrder: 1 },
      { key: "classes.create", category: "Classes", label: "Create Classes", description: "Create new classes", sortOrder: 2 },
      { key: "classes.edit", category: "Classes", label: "Edit Classes", description: "Modify class information", sortOrder: 3 },
      { key: "classes.delete", category: "Classes", label: "Delete Classes", description: "Remove classes", sortOrder: 4 },
      { key: "classes.enrollStudents", category: "Classes", label: "Manage Enrollment", description: "Enroll/unenroll students in classes", sortOrder: 5 },
      
      // Attendance
      { key: "attendance.view", category: "Attendance", label: "View Attendance", description: "View attendance records", sortOrder: 1 },
      { key: "attendance.record", category: "Attendance", label: "Record Attendance", description: "Mark students present/absent", sortOrder: 2 },
      { key: "attendance.edit", category: "Attendance", label: "Edit Attendance", description: "Modify past attendance records", sortOrder: 3 },
      
      // Schools/Locations
      { key: "schools.view", category: "Schools", label: "View Schools", description: "View school locations", sortOrder: 1 },
      { key: "schools.create", category: "Schools", label: "Add Schools", description: "Create new school locations", sortOrder: 2 },
      { key: "schools.edit", category: "Schools", label: "Edit Schools", description: "Modify school information", sortOrder: 3 },
      { key: "schools.delete", category: "Schools", label: "Delete Schools", description: "Remove school locations", sortOrder: 4 },
      
      // Staff/Users
      { key: "staff.view", category: "Staff", label: "View Staff", description: "View staff members", sortOrder: 1 },
      { key: "staff.create", category: "Staff", label: "Add Staff", description: "Create new staff members", sortOrder: 2 },
      { key: "staff.edit", category: "Staff", label: "Edit Staff", description: "Modify staff information", sortOrder: 3 },
      { key: "staff.delete", category: "Staff", label: "Delete Staff", description: "Remove staff members", sortOrder: 4 },
      { key: "staff.permissions", category: "Staff", label: "Manage Permissions", description: "Change staff permission levels", sortOrder: 5 },
      
      // Settings
      { key: "settings.view", category: "Settings", label: "View Settings", description: "View system settings", sortOrder: 1 },
      { key: "settings.integrations", category: "Settings", label: "Manage Integrations", description: "Configure Stripe, GoCardless, GoHighLevel", sortOrder: 2 },
      
      // Reports (future)
      { key: "reports.view", category: "Reports", label: "View Reports", description: "Access analytics and reports", sortOrder: 1 },
      { key: "reports.export", category: "Reports", label: "Export Reports", description: "Download report data", sortOrder: 2 },
    ];

    await db.insert(permissions).values(permissionCatalog);

    // Define role defaults
    const roleDefaults: { role: string; permissionKey: string; allowed: boolean }[] = [];
    
    // Owner - full access
    for (const perm of permissionCatalog) {
      roleDefaults.push({ role: "owner", permissionKey: perm.key, allowed: true });
    }
    
    // Admin - almost full access
    for (const perm of permissionCatalog) {
      const allowed = !["staff.permissions", "settings.integrations"].includes(perm.key);
      roleDefaults.push({ role: "admin", permissionKey: perm.key, allowed });
    }
    
    // Instructor - manage classes, attendance, view students
    const instructorPerms = [
      "dashboard.view", "students.view", "classes.view", "classes.edit", 
      "classes.enrollStudents", "attendance.view", "attendance.record", 
      "attendance.edit", "reports.view"
    ];
    for (const perm of permissionCatalog) {
      roleDefaults.push({ role: "instructor", permissionKey: perm.key, allowed: instructorPerms.includes(perm.key) });
    }
    
    // Assistant - view and record attendance
    const assistantPerms = [
      "dashboard.view", "students.view", "classes.view", 
      "attendance.view", "attendance.record"
    ];
    for (const perm of permissionCatalog) {
      roleDefaults.push({ role: "assistant", permissionKey: perm.key, allowed: assistantPerms.includes(perm.key) });
    }
    
    // Staff - minimal access
    const staffPerms = ["dashboard.view", "students.view", "classes.view", "attendance.view"];
    for (const perm of permissionCatalog) {
      roleDefaults.push({ role: "staff", permissionKey: perm.key, allowed: staffPerms.includes(perm.key) });
    }

    await db.insert(rolePermissions).values(roleDefaults);
  }
}

export const storage = new DatabaseStorage();
