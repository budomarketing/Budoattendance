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
  schoolProfile,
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
  type SchoolProfile,
  type InsertSchoolProfile,
} from "@shared/schema";
import { db, pool } from "./db";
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

  // School Profile
  getSchoolProfile(): Promise<SchoolProfile | undefined>;
  upsertSchoolProfile(profile: InsertSchoolProfile): Promise<SchoolProfile>;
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

  // School Profile - using raw SQL for production compatibility
  async getSchoolProfile(): Promise<SchoolProfile | undefined> {
    try {
      const result = await pool.query(
        'SELECT id, school_name as "schoolName", contact_email as "contactEmail", currency FROM school_profile LIMIT 1'
      );
      return result.rows[0] || undefined;
    } catch (error) {
      console.error("Error getting school profile:", error);
      return undefined;
    }
  }

  async upsertSchoolProfile(profile: InsertSchoolProfile): Promise<SchoolProfile> {
    // Use DELETE + INSERT approach to avoid issues with NULL ids or missing records
    // This is simpler and more reliable than UPDATE with WHERE clause
    try {
      // Delete all existing records (there should only be one)
      await pool.query('DELETE FROM school_profile');
      
      // Insert the new record
      const result = await pool.query(
        'INSERT INTO school_profile (id, school_name, contact_email, currency) VALUES (gen_random_uuid(), $1, $2, $3) RETURNING id, school_name as "schoolName", contact_email as "contactEmail", currency',
        [profile.schoolName, profile.contactEmail, profile.currency]
      );
      return result.rows[0];
    } catch (error: any) {
      console.error("Error upserting school profile:", error);
      throw error;
    }
  }
}

export const storage = new DatabaseStorage();
