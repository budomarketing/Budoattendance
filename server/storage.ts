import { eq, and, asc } from "drizzle-orm";
import { db } from "./db";
import {
  students,
  classes,
  locations,
  attendanceRecords,
  classEnrollments,
  users,
  userLocations,
  schoolProfile,
  externalLinks,
  type Student,
  type InsertStudent,
  type ClassSession,
  type InsertClass,
  type Location,
  type InsertLocation,
  type AttendanceRecord,
  type InsertAttendance,
  type User,
  type InsertUser,
  type SchoolProfile,
  type InsertSchoolProfile,
  type ExternalLink,
  type InsertExternalLink,
} from "@shared/schema";

export interface IStorage {
  getStudents(): Promise<Student[]>;
  getStudent(id: string): Promise<Student | undefined>;
  createStudent(student: InsertStudent): Promise<Student>;
  updateStudent(id: string, data: Partial<InsertStudent>): Promise<Student>;
  deleteStudent(id: string): Promise<void>;

  getClasses(): Promise<(ClassSession & { studentIds: string[] })[]>;
  getClass(id: string): Promise<(ClassSession & { studentIds: string[] }) | undefined>;
  createClass(cls: InsertClass): Promise<ClassSession>;
  updateClass(id: string, data: Partial<InsertClass>): Promise<ClassSession>;
  deleteClass(id: string): Promise<void>;
  enrollStudent(classId: string, studentId: string): Promise<void>;
  unenrollStudent(classId: string, studentId: string): Promise<void>;

  getLocations(): Promise<Location[]>;
  getLocation(id: string): Promise<Location | undefined>;
  createLocation(location: InsertLocation): Promise<Location>;
  updateLocation(id: string, data: Partial<InsertLocation>): Promise<Location>;
  deleteLocation(id: string): Promise<void>;

  getAttendanceRecords(): Promise<AttendanceRecord[]>;
  getAttendanceByStudent(studentId: string): Promise<AttendanceRecord[]>;
  getAttendanceByClass(classId: string, date: string): Promise<AttendanceRecord[]>;
  createAttendance(record: InsertAttendance): Promise<AttendanceRecord>;
  createAttendanceBatch(records: InsertAttendance[]): Promise<AttendanceRecord[]>;

  getUsers(locationId?: string): Promise<(User & { locations: string[] })[]>;
  getUser(id: string): Promise<(User & { locations: string[] }) | undefined>;
  createUser(user: InsertUser, locationIds: string[]): Promise<User & { locations: string[] }>;
  updateUser(id: string, data: Partial<InsertUser>, locationIds?: string[]): Promise<User & { locations: string[] }>;
  deleteUser(id: string): Promise<void>;

  getSchoolProfile(): Promise<SchoolProfile | null>;
  updateSchoolProfile(data: InsertSchoolProfile): Promise<SchoolProfile>;

  getExternalLinks(): Promise<ExternalLink[]>;
  createExternalLink(link: InsertExternalLink): Promise<ExternalLink>;
  updateExternalLink(id: string, data: Partial<InsertExternalLink>): Promise<ExternalLink>;
  deleteExternalLink(id: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getStudents(): Promise<Student[]> {
    return db.select().from(students);
  }

  async getStudent(id: string): Promise<Student | undefined> {
    const [student] = await db.select().from(students).where(eq(students.id, id));
    return student;
  }

  async createStudent(student: InsertStudent): Promise<Student> {
    const [created] = await db.insert(students).values(student).returning();
    return created;
  }

  async updateStudent(id: string, data: Partial<InsertStudent>): Promise<Student> {
    const [updated] = await db.update(students).set(data).where(eq(students.id, id)).returning();
    return updated;
  }

  async deleteStudent(id: string): Promise<void> {
    await db.delete(attendanceRecords).where(eq(attendanceRecords.studentId, id));
    await db.delete(classEnrollments).where(eq(classEnrollments.studentId, id));
    await db.delete(students).where(eq(students.id, id));
  }

  async getClasses(): Promise<(ClassSession & { studentIds: string[] })[]> {
    const allClasses = await db.select().from(classes);
    const allEnrollments = await db.select().from(classEnrollments);
    
    return allClasses.map(cls => ({
      ...cls,
      studentIds: allEnrollments
        .filter(e => e.classId === cls.id)
        .map(e => e.studentId),
    }));
  }

  async getClass(id: string): Promise<(ClassSession & { studentIds: string[] }) | undefined> {
    const [cls] = await db.select().from(classes).where(eq(classes.id, id));
    if (!cls) return undefined;
    
    const enrollments = await db.select().from(classEnrollments).where(eq(classEnrollments.classId, id));
    
    return {
      ...cls,
      studentIds: enrollments.map(e => e.studentId),
    };
  }

  async createClass(cls: InsertClass): Promise<ClassSession> {
    const [created] = await db.insert(classes).values({
      ...cls,
      enrolled: 0,
    }).returning();
    return created;
  }

  async updateClass(id: string, data: Partial<InsertClass>): Promise<ClassSession> {
    const [updated] = await db.update(classes).set(data).where(eq(classes.id, id)).returning();
    return updated;
  }

  async deleteClass(id: string): Promise<void> {
    await db.delete(attendanceRecords).where(eq(attendanceRecords.classId, id));
    await db.delete(classEnrollments).where(eq(classEnrollments.classId, id));
    await db.delete(classes).where(eq(classes.id, id));
  }

  async enrollStudent(classId: string, studentId: string): Promise<void> {
    const [cls] = await db.select().from(classes).where(eq(classes.id, classId));
    if (!cls) throw new Error("Class not found");

    const [existing] = await db.select().from(classEnrollments).where(
      and(eq(classEnrollments.classId, classId), eq(classEnrollments.studentId, studentId))
    );

    if (!existing) {
      await db.update(classes).set({
        enrolled: cls.enrolled + 1,
      }).where(eq(classes.id, classId));

      await db.insert(classEnrollments).values({ classId, studentId });
    }
  }

  async unenrollStudent(classId: string, studentId: string): Promise<void> {
    const [cls] = await db.select().from(classes).where(eq(classes.id, classId));
    if (!cls) throw new Error("Class not found");

    const [existing] = await db.select().from(classEnrollments).where(
      and(eq(classEnrollments.classId, classId), eq(classEnrollments.studentId, studentId))
    );

    if (existing) {
      await db.update(classes).set({
        enrolled: Math.max(0, cls.enrolled - 1),
      }).where(eq(classes.id, classId));

      await db.delete(classEnrollments).where(
        and(
          eq(classEnrollments.classId, classId),
          eq(classEnrollments.studentId, studentId)
        )
      );
    }
  }

  async getLocations(): Promise<Location[]> {
    return db.select().from(locations);
  }

  async getLocation(id: string): Promise<Location | undefined> {
    const [location] = await db.select().from(locations).where(eq(locations.id, id));
    return location;
  }

  async createLocation(location: InsertLocation): Promise<Location> {
    const [created] = await db.insert(locations).values(location).returning();
    return created;
  }

  async updateLocation(id: string, data: Partial<InsertLocation>): Promise<Location> {
    const [updated] = await db.update(locations).set(data).where(eq(locations.id, id)).returning();
    return updated;
  }

  async deleteLocation(id: string): Promise<void> {
    await db.delete(locations).where(eq(locations.id, id));
  }

  async getAttendanceRecords(): Promise<AttendanceRecord[]> {
    return db.select().from(attendanceRecords);
  }

  async getAttendanceByStudent(studentId: string): Promise<AttendanceRecord[]> {
    return db.select().from(attendanceRecords).where(eq(attendanceRecords.studentId, studentId));
  }

  async getAttendanceByClass(classId: string, date: string): Promise<AttendanceRecord[]> {
    return db.select().from(attendanceRecords).where(
      and(eq(attendanceRecords.classId, classId), eq(attendanceRecords.date, date))
    );
  }

  async createAttendance(record: InsertAttendance): Promise<AttendanceRecord> {
    const [created] = await db.insert(attendanceRecords).values(record).returning();
    
    await db.update(students).set({
      lastAttendance: record.date,
    }).where(eq(students.id, record.studentId));

    return created;
  }

  async createAttendanceBatch(records: InsertAttendance[]): Promise<AttendanceRecord[]> {
    if (records.length === 0) return [];
    
    const created = await db.insert(attendanceRecords).values(records).returning();
    
    for (const record of records) {
      await db.update(students).set({
        lastAttendance: record.date,
      }).where(eq(students.id, record.studentId));
    }

    return created;
  }

  async getUsers(locationId?: string): Promise<(User & { locations: string[] })[]> {
    const allUsers = await db.select().from(users);
    const allUserLocations = await db.select().from(userLocations);
    
    let result = allUsers.map(user => ({
      ...user,
      locations: allUserLocations
        .filter(ul => ul.userId === user.id)
        .map(ul => ul.locationId),
    }));

    if (locationId) {
      result = result.filter(user => user.locations.includes(locationId));
    }

    return result;
  }

  async getUser(id: string): Promise<(User & { locations: string[] }) | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    if (!user) return undefined;
    
    const locs = await db.select().from(userLocations).where(eq(userLocations.userId, id));
    
    return {
      ...user,
      locations: locs.map(l => l.locationId),
    };
  }

  async createUser(userData: InsertUser, locationIds: string[]): Promise<User & { locations: string[] }> {
    const [created] = await db.insert(users).values(userData).returning();
    
    if (locationIds.length > 0) {
      await db.insert(userLocations).values(
        locationIds.map(locationId => ({ userId: created.id, locationId }))
      );
    }
    
    return {
      ...created,
      locations: locationIds,
    };
  }

  async updateUser(id: string, data: Partial<InsertUser>, locationIds?: string[]): Promise<User & { locations: string[] }> {
    const [updated] = await db.update(users).set(data).where(eq(users.id, id)).returning();
    
    if (locationIds !== undefined) {
      await db.delete(userLocations).where(eq(userLocations.userId, id));
      if (locationIds.length > 0) {
        await db.insert(userLocations).values(
          locationIds.map(locationId => ({ userId: id, locationId }))
        );
      }
    }
    
    const locs = await db.select().from(userLocations).where(eq(userLocations.userId, id));
    
    return {
      ...updated,
      locations: locs.map(l => l.locationId),
    };
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(userLocations).where(eq(userLocations.userId, id));
    await db.delete(users).where(eq(users.id, id));
  }

  async getSchoolProfile(): Promise<SchoolProfile | null> {
    const [profile] = await db.select().from(schoolProfile);
    return profile || null;
  }

  async updateSchoolProfile(data: InsertSchoolProfile): Promise<SchoolProfile> {
    const existing = await this.getSchoolProfile();
    
    if (existing) {
      const [updated] = await db.update(schoolProfile).set(data).where(eq(schoolProfile.id, existing.id)).returning();
      return updated;
    } else {
      const [created] = await db.insert(schoolProfile).values(data).returning();
      return created;
    }
  }

  async getExternalLinks(): Promise<ExternalLink[]> {
    return db.select().from(externalLinks).orderBy(asc(externalLinks.sortOrder));
  }

  async createExternalLink(link: InsertExternalLink): Promise<ExternalLink> {
    const [created] = await db.insert(externalLinks).values(link).returning();
    return created;
  }

  async updateExternalLink(id: string, data: Partial<InsertExternalLink>): Promise<ExternalLink> {
    const [updated] = await db.update(externalLinks).set(data).where(eq(externalLinks.id, id)).returning();
    return updated;
  }

  async deleteExternalLink(id: string): Promise<void> {
    await db.delete(externalLinks).where(eq(externalLinks.id, id));
  }
}

export const storage = new DatabaseStorage();
