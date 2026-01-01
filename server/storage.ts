import { eq, and, asc } from "drizzle-orm";
import { db } from "./db";
import {
  students,
  classes,
  locations,
  attendanceRecords,
  classEnrollments,
  staffMembers,
  staffLocations,
  schoolProfile,
  externalLinks,
  beltRanks,
  type Student,
  type InsertStudent,
  type ClassSession,
  type InsertClass,
  type Location,
  type InsertLocation,
  type AttendanceRecord,
  type InsertAttendance,
  type StaffMember,
  type InsertStaffMember,
  type SchoolProfile,
  type InsertSchoolProfile,
  type ExternalLink,
  type InsertExternalLink,
  type BeltRank,
  type InsertBeltRank,
} from "@shared/schema";

export interface IStorage {
  // Students
  getStudents(userId: string): Promise<Student[]>;
  getStudent(userId: string, id: string): Promise<Student | undefined>;
  createStudent(student: InsertStudent): Promise<Student>;
  updateStudent(userId: string, id: string, data: Partial<InsertStudent>): Promise<Student>;
  deleteStudent(userId: string, id: string): Promise<void>;

  // Classes
  getClasses(userId: string): Promise<(ClassSession & { studentIds: string[] })[]>;
  getClass(userId: string, id: string): Promise<(ClassSession & { studentIds: string[] }) | undefined>;
  createClass(cls: InsertClass): Promise<ClassSession>;
  updateClass(userId: string, id: string, data: Partial<InsertClass>): Promise<ClassSession>;
  deleteClass(userId: string, id: string): Promise<void>;
  enrollStudent(userId: string, classId: string, studentId: string): Promise<void>;
  unenrollStudent(userId: string, classId: string, studentId: string): Promise<void>;

  // Locations
  getLocations(userId: string): Promise<Location[]>;
  getLocation(userId: string, id: string): Promise<Location | undefined>;
  createLocation(location: InsertLocation): Promise<Location>;
  updateLocation(userId: string, id: string, data: Partial<InsertLocation>): Promise<Location>;
  deleteLocation(userId: string, id: string): Promise<void>;

  // Attendance
  getAttendanceRecords(userId: string): Promise<AttendanceRecord[]>;
  getAttendanceByStudent(userId: string, studentId: string): Promise<AttendanceRecord[]>;
  getAttendanceByClass(userId: string, classId: string, date: string): Promise<AttendanceRecord[]>;
  createAttendance(record: InsertAttendance): Promise<AttendanceRecord>;
  createAttendanceBatch(records: InsertAttendance[]): Promise<AttendanceRecord[]>;

  // Staff Members
  getStaffMembers(userId: string, locationId?: string): Promise<(StaffMember & { locations: string[] })[]>;
  getStaffMember(userId: string, id: string): Promise<(StaffMember & { locations: string[] }) | undefined>;
  createStaffMember(staff: InsertStaffMember, locationIds: string[]): Promise<StaffMember & { locations: string[] }>;
  updateStaffMember(userId: string, id: string, data: Partial<InsertStaffMember>, locationIds?: string[]): Promise<StaffMember & { locations: string[] }>;
  deleteStaffMember(userId: string, id: string): Promise<void>;

  // School Profile
  getSchoolProfile(userId: string): Promise<SchoolProfile | null>;
  updateSchoolProfile(data: InsertSchoolProfile): Promise<SchoolProfile>;

  // External Links
  getExternalLinks(userId: string): Promise<ExternalLink[]>;
  createExternalLink(link: InsertExternalLink): Promise<ExternalLink>;
  updateExternalLink(userId: string, id: string, data: Partial<InsertExternalLink>): Promise<ExternalLink>;
  deleteExternalLink(userId: string, id: string): Promise<void>;

  // Belt Ranks
  getBeltRanks(userId: string): Promise<BeltRank[]>;
  createBeltRank(rank: InsertBeltRank): Promise<BeltRank>;
  updateBeltRank(userId: string, id: string, data: Partial<InsertBeltRank>): Promise<BeltRank>;
  deleteBeltRank(userId: string, id: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Students
  async getStudents(userId: string): Promise<Student[]> {
    return db.select().from(students).where(eq(students.userId, userId));
  }

  async getStudent(userId: string, id: string): Promise<Student | undefined> {
    const [student] = await db.select().from(students).where(
      and(eq(students.id, id), eq(students.userId, userId))
    );
    return student;
  }

  async createStudent(student: InsertStudent): Promise<Student> {
    const [created] = await db.insert(students).values(student).returning();
    return created;
  }

  async updateStudent(userId: string, id: string, data: Partial<InsertStudent>): Promise<Student> {
    const [updated] = await db.update(students).set(data).where(
      and(eq(students.id, id), eq(students.userId, userId))
    ).returning();
    return updated;
  }

  async deleteStudent(userId: string, id: string): Promise<void> {
    await db.delete(attendanceRecords).where(
      and(eq(attendanceRecords.studentId, id), eq(attendanceRecords.userId, userId))
    );
    await db.delete(classEnrollments).where(
      and(eq(classEnrollments.studentId, id), eq(classEnrollments.userId, userId))
    );
    await db.delete(students).where(
      and(eq(students.id, id), eq(students.userId, userId))
    );
  }

  // Classes
  async getClasses(userId: string): Promise<(ClassSession & { studentIds: string[] })[]> {
    const allClasses = await db.select().from(classes).where(eq(classes.userId, userId));
    const allEnrollments = await db.select().from(classEnrollments).where(eq(classEnrollments.userId, userId));
    
    return allClasses.map(cls => ({
      ...cls,
      studentIds: allEnrollments
        .filter(e => e.classId === cls.id)
        .map(e => e.studentId),
    }));
  }

  async getClass(userId: string, id: string): Promise<(ClassSession & { studentIds: string[] }) | undefined> {
    const [cls] = await db.select().from(classes).where(
      and(eq(classes.id, id), eq(classes.userId, userId))
    );
    if (!cls) return undefined;
    
    const enrollments = await db.select().from(classEnrollments).where(
      and(eq(classEnrollments.classId, id), eq(classEnrollments.userId, userId))
    );
    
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

  async updateClass(userId: string, id: string, data: Partial<InsertClass>): Promise<ClassSession> {
    const [updated] = await db.update(classes).set(data).where(
      and(eq(classes.id, id), eq(classes.userId, userId))
    ).returning();
    return updated;
  }

  async deleteClass(userId: string, id: string): Promise<void> {
    await db.delete(attendanceRecords).where(
      and(eq(attendanceRecords.classId, id), eq(attendanceRecords.userId, userId))
    );
    await db.delete(classEnrollments).where(
      and(eq(classEnrollments.classId, id), eq(classEnrollments.userId, userId))
    );
    await db.delete(classes).where(
      and(eq(classes.id, id), eq(classes.userId, userId))
    );
  }

  async enrollStudent(userId: string, classId: string, studentId: string): Promise<void> {
    const [cls] = await db.select().from(classes).where(
      and(eq(classes.id, classId), eq(classes.userId, userId))
    );
    if (!cls) throw new Error("Class not found");

    const [existing] = await db.select().from(classEnrollments).where(
      and(
        eq(classEnrollments.classId, classId),
        eq(classEnrollments.studentId, studentId),
        eq(classEnrollments.userId, userId)
      )
    );

    if (!existing) {
      await db.update(classes).set({
        enrolled: cls.enrolled + 1,
      }).where(and(eq(classes.id, classId), eq(classes.userId, userId)));

      await db.insert(classEnrollments).values({ classId, studentId, userId });
    }
  }

  async unenrollStudent(userId: string, classId: string, studentId: string): Promise<void> {
    const [cls] = await db.select().from(classes).where(
      and(eq(classes.id, classId), eq(classes.userId, userId))
    );
    if (!cls) throw new Error("Class not found");

    const [existing] = await db.select().from(classEnrollments).where(
      and(
        eq(classEnrollments.classId, classId),
        eq(classEnrollments.studentId, studentId),
        eq(classEnrollments.userId, userId)
      )
    );

    if (existing) {
      await db.update(classes).set({
        enrolled: Math.max(0, cls.enrolled - 1),
      }).where(and(eq(classes.id, classId), eq(classes.userId, userId)));

      await db.delete(classEnrollments).where(
        and(
          eq(classEnrollments.classId, classId),
          eq(classEnrollments.studentId, studentId),
          eq(classEnrollments.userId, userId)
        )
      );
    }
  }

  // Locations
  async getLocations(userId: string): Promise<Location[]> {
    return db.select().from(locations).where(eq(locations.userId, userId));
  }

  async getLocation(userId: string, id: string): Promise<Location | undefined> {
    const [location] = await db.select().from(locations).where(
      and(eq(locations.id, id), eq(locations.userId, userId))
    );
    return location;
  }

  async createLocation(location: InsertLocation): Promise<Location> {
    const [created] = await db.insert(locations).values(location).returning();
    return created;
  }

  async updateLocation(userId: string, id: string, data: Partial<InsertLocation>): Promise<Location> {
    const [updated] = await db.update(locations).set(data).where(
      and(eq(locations.id, id), eq(locations.userId, userId))
    ).returning();
    return updated;
  }

  async deleteLocation(userId: string, id: string): Promise<void> {
    await db.delete(locations).where(
      and(eq(locations.id, id), eq(locations.userId, userId))
    );
  }

  // Attendance
  async getAttendanceRecords(userId: string): Promise<AttendanceRecord[]> {
    return db.select().from(attendanceRecords).where(eq(attendanceRecords.userId, userId));
  }

  async getAttendanceByStudent(userId: string, studentId: string): Promise<AttendanceRecord[]> {
    return db.select().from(attendanceRecords).where(
      and(eq(attendanceRecords.studentId, studentId), eq(attendanceRecords.userId, userId))
    );
  }

  async getAttendanceByClass(userId: string, classId: string, date: string): Promise<AttendanceRecord[]> {
    return db.select().from(attendanceRecords).where(
      and(
        eq(attendanceRecords.classId, classId),
        eq(attendanceRecords.date, date),
        eq(attendanceRecords.userId, userId)
      )
    );
  }

  async createAttendance(record: InsertAttendance): Promise<AttendanceRecord> {
    const [created] = await db.insert(attendanceRecords).values(record).returning();
    
    await db.update(students).set({
      lastAttendance: record.date,
    }).where(and(eq(students.id, record.studentId), eq(students.userId, record.userId)));

    return created;
  }

  async createAttendanceBatch(records: InsertAttendance[]): Promise<AttendanceRecord[]> {
    if (records.length === 0) return [];
    
    const created = await db.insert(attendanceRecords).values(records).returning();
    
    for (const record of records) {
      await db.update(students).set({
        lastAttendance: record.date,
      }).where(and(eq(students.id, record.studentId), eq(students.userId, record.userId)));
    }

    return created;
  }

  // Staff Members
  async getStaffMembers(userId: string, locationId?: string): Promise<(StaffMember & { locations: string[] })[]> {
    const allStaff = await db.select().from(staffMembers).where(eq(staffMembers.userId, userId));
    const allStaffLocations = await db.select().from(staffLocations);
    
    let result = allStaff.map(staff => ({
      ...staff,
      locations: allStaffLocations
        .filter(sl => sl.staffMemberId === staff.id)
        .map(sl => sl.locationId),
    }));

    if (locationId) {
      result = result.filter(staff => staff.locations.includes(locationId));
    }

    return result;
  }

  async getStaffMember(userId: string, id: string): Promise<(StaffMember & { locations: string[] }) | undefined> {
    const [staff] = await db.select().from(staffMembers).where(
      and(eq(staffMembers.id, id), eq(staffMembers.userId, userId))
    );
    if (!staff) return undefined;
    
    const locs = await db.select().from(staffLocations).where(eq(staffLocations.staffMemberId, id));
    
    return {
      ...staff,
      locations: locs.map(l => l.locationId),
    };
  }

  async createStaffMember(staffData: InsertStaffMember, locationIds: string[]): Promise<StaffMember & { locations: string[] }> {
    const [created] = await db.insert(staffMembers).values(staffData).returning();
    
    if (locationIds.length > 0) {
      await db.insert(staffLocations).values(
        locationIds.map(locationId => ({ staffMemberId: created.id, locationId }))
      );
    }
    
    return {
      ...created,
      locations: locationIds,
    };
  }

  async updateStaffMember(userId: string, id: string, data: Partial<InsertStaffMember>, locationIds?: string[]): Promise<StaffMember & { locations: string[] }> {
    const [updated] = await db.update(staffMembers).set(data).where(
      and(eq(staffMembers.id, id), eq(staffMembers.userId, userId))
    ).returning();
    
    if (locationIds !== undefined) {
      await db.delete(staffLocations).where(eq(staffLocations.staffMemberId, id));
      if (locationIds.length > 0) {
        await db.insert(staffLocations).values(
          locationIds.map(locationId => ({ staffMemberId: id, locationId }))
        );
      }
    }
    
    const locs = await db.select().from(staffLocations).where(eq(staffLocations.staffMemberId, id));
    
    return {
      ...updated,
      locations: locs.map(l => l.locationId),
    };
  }

  async deleteStaffMember(userId: string, id: string): Promise<void> {
    await db.delete(staffLocations).where(eq(staffLocations.staffMemberId, id));
    await db.delete(staffMembers).where(
      and(eq(staffMembers.id, id), eq(staffMembers.userId, userId))
    );
  }

  // School Profile
  async getSchoolProfile(userId: string): Promise<SchoolProfile | null> {
    const [profile] = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, userId));
    return profile || null;
  }

  async updateSchoolProfile(data: InsertSchoolProfile): Promise<SchoolProfile> {
    const existing = await this.getSchoolProfile(data.userId);
    
    if (existing) {
      const [updated] = await db.update(schoolProfile).set(data).where(eq(schoolProfile.id, existing.id)).returning();
      return updated;
    } else {
      const [created] = await db.insert(schoolProfile).values(data).returning();
      return created;
    }
  }

  // External Links
  async getExternalLinks(userId: string): Promise<ExternalLink[]> {
    return db.select().from(externalLinks).where(eq(externalLinks.userId, userId)).orderBy(asc(externalLinks.sortOrder));
  }

  async createExternalLink(link: InsertExternalLink): Promise<ExternalLink> {
    const [created] = await db.insert(externalLinks).values(link).returning();
    return created;
  }

  async updateExternalLink(userId: string, id: string, data: Partial<InsertExternalLink>): Promise<ExternalLink> {
    const [updated] = await db.update(externalLinks).set(data).where(
      and(eq(externalLinks.id, id), eq(externalLinks.userId, userId))
    ).returning();
    return updated;
  }

  async deleteExternalLink(userId: string, id: string): Promise<void> {
    await db.delete(externalLinks).where(
      and(eq(externalLinks.id, id), eq(externalLinks.userId, userId))
    );
  }

  // Belt Ranks
  async getBeltRanks(userId: string): Promise<BeltRank[]> {
    return db.select().from(beltRanks).where(eq(beltRanks.userId, userId)).orderBy(asc(beltRanks.sortOrder));
  }

  async createBeltRank(rank: InsertBeltRank): Promise<BeltRank> {
    const [created] = await db.insert(beltRanks).values(rank).returning();
    return created;
  }

  async updateBeltRank(userId: string, id: string, data: Partial<InsertBeltRank>): Promise<BeltRank> {
    const [updated] = await db.update(beltRanks).set(data).where(
      and(eq(beltRanks.id, id), eq(beltRanks.userId, userId))
    ).returning();
    return updated;
  }

  async deleteBeltRank(userId: string, id: string): Promise<void> {
    await db.delete(beltRanks).where(
      and(eq(beltRanks.id, id), eq(beltRanks.userId, userId))
    );
  }
}

export const storage = new DatabaseStorage();
