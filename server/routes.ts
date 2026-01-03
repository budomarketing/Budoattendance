import type { Express, Request } from "express";
import { type Server } from "http";
import { storage } from "./storage";
import {
  insertStudentSchema,
  insertClassSchema,
  insertLocationSchema,
  insertAttendanceSchema,
  insertStaffMemberSchema,
  insertBeltRankSchema,
  insertAwardTypeSchema,
  insertStudentAwardSchema,
  insertAwardSettingsSchema,
} from "@shared/schema";
import { z } from "zod";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { setupAuth, isAuthenticated, registerAuthRoutes } from "./replit_integrations/auth";
// GoCardless API - using direct HTTP calls to avoid SDK bundling issues
const GOCARDLESS_SANDBOX_URL = "https://api-sandbox.gocardless.com";
const GOCARDLESS_LIVE_URL = "https://api.gocardless.com";

async function gocardlessRequest(
  apiKey: string, 
  useSandbox: boolean, 
  method: string, 
  endpoint: string, 
  body?: any
) {
  const baseUrl = useSandbox ? GOCARDLESS_SANDBOX_URL : GOCARDLESS_LIVE_URL;
  const response = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "GoCardless-Version": "2015-07-06",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error?.message || `GoCardless API error: ${response.status}`);
  }
  
  return response.json();
}

function getGoCardlessClient(apiKey: string, useSandbox: boolean) {
  return {
    billingRequests: {
      create: async (params: any) => {
        const result = await gocardlessRequest(apiKey, useSandbox, "POST", "/billing_requests", { billing_requests: params });
        return result.billing_requests;
      },
      get: async (id: string) => {
        const result = await gocardlessRequest(apiKey, useSandbox, "GET", `/billing_requests/${id}`);
        return result.billing_requests;
      },
      fulfil: async (id: string) => {
        const result = await gocardlessRequest(apiKey, useSandbox, "POST", `/billing_requests/${id}/actions/fulfil`, {});
        return result.billing_requests;
      },
    },
    billingRequestFlows: {
      create: async (params: any) => {
        const result = await gocardlessRequest(apiKey, useSandbox, "POST", "/billing_request_flows", { billing_request_flows: params });
        return result.billing_request_flows;
      },
      get: async (id: string) => {
        const result = await gocardlessRequest(apiKey, useSandbox, "GET", `/billing_request_flows/${id}`);
        return result.billing_request_flows;
      },
    },
    subscriptions: {
      create: async (params: any) => {
        const result = await gocardlessRequest(apiKey, useSandbox, "POST", "/subscriptions", { subscriptions: params });
        return result.subscriptions;
      },
    },
  };
}

// Helper to get userId from authenticated request
function getUserId(req: Request): string {
  return (req.user as any)?.claims?.sub;
}

// Helper to strip userId from request body (to prevent tampering)
function sanitizeBody<T extends Record<string, any>>(body: T): Omit<T, 'userId'> {
  const { userId, ...rest } = body;
  return rest as Omit<T, 'userId'>;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Setup authentication FIRST (before other routes)
  await setupAuth(app);
  registerAuthRoutes(app);

  // Students
  app.get("/api/students", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const students = await storage.getStudents(userId);
      res.json(students);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch students" });
    }
  });

  app.get("/api/students/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const student = await storage.getStudent(userId, req.params.id);
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }
      res.json(student);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student" });
    }
  });

  app.post("/api/students", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertStudentSchema.omit({ userId: true }).parse(body);
      const student = await storage.createStudent(userId, data);
      res.status(201).json(student);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid student data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create student" });
    }
  });

  app.patch("/api/students/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const student = await storage.updateStudent(userId, req.params.id, body);
      res.json(student);
    } catch (error) {
      res.status(500).json({ message: "Failed to update student" });
    }
  });

  app.delete("/api/students/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStudent(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete student" });
    }
  });

  // Classes
  app.get("/api/classes", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const classes = await storage.getClasses(userId);
      res.json(classes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch classes" });
    }
  });

  app.get("/api/classes/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const cls = await storage.getClass(userId, req.params.id);
      if (!cls) {
        return res.status(404).json({ message: "Class not found" });
      }
      res.json(cls);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch class" });
    }
  });

  app.post("/api/classes", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertClassSchema.omit({ userId: true }).parse(body);
      const created = await storage.createClass(userId, data);
      const cls = await storage.getClass(userId, created.id);
      res.status(201).json(cls);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid class data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create class" });
    }
  });

  app.patch("/api/classes/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      await storage.updateClass(userId, req.params.id, body);
      const cls = await storage.getClass(userId, req.params.id);
      res.json(cls);
    } catch (error) {
      res.status(500).json({ message: "Failed to update class" });
    }
  });

  app.delete("/api/classes/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteClass(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete class" });
    }
  });

  app.post("/api/classes/:classId/enroll/:studentId", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.enrollStudent(userId, req.params.classId, req.params.studentId);
      res.status(200).json({ message: "Student enrolled" });
    } catch (error) {
      res.status(500).json({ message: "Failed to enroll student" });
    }
  });

  app.delete("/api/classes/:classId/enroll/:studentId", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.unenrollStudent(userId, req.params.classId, req.params.studentId);
      res.status(200).json({ message: "Student unenrolled" });
    } catch (error) {
      res.status(500).json({ message: "Failed to unenroll student" });
    }
  });

  // Locations
  app.get("/api/locations", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const locs = await storage.getLocations(userId);
      res.json(locs);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch locations" });
    }
  });

  app.get("/api/locations/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const loc = await storage.getLocation(userId, req.params.id);
      if (!loc) {
        return res.status(404).json({ message: "Location not found" });
      }
      res.json(loc);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch location" });
    }
  });

  app.post("/api/locations", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertLocationSchema.omit({ userId: true }).parse(body);
      const loc = await storage.createLocation(userId, data);
      res.status(201).json(loc);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid location data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create location" });
    }
  });

  app.patch("/api/locations/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const loc = await storage.updateLocation(userId, req.params.id, body);
      res.json(loc);
    } catch (error) {
      res.status(500).json({ message: "Failed to update location" });
    }
  });

  app.delete("/api/locations/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteLocation(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete location" });
    }
  });

  // Attendance
  app.get("/api/attendance", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const records = await storage.getAttendanceRecords(userId);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch attendance" });
    }
  });

  app.get("/api/attendance/student/:studentId", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const records = await storage.getAttendanceByStudent(userId, req.params.studentId);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student attendance" });
    }
  });

  app.get("/api/attendance/class/:classId/:date", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const records = await storage.getAttendanceByClass(userId, req.params.classId, req.params.date);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch class attendance" });
    }
  });

  app.post("/api/attendance", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAttendanceSchema.omit({ userId: true }).parse(body);
      const record = await storage.createAttendance(userId, data);
      res.status(201).json(record);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid attendance data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create attendance record" });
    }
  });

  app.post("/api/attendance/batch", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { records } = req.body;
      if (!Array.isArray(records)) {
        return res.status(400).json({ message: "Records must be an array" });
      }
      const parsedRecords = records.map((r: unknown) => {
        const sanitized = sanitizeBody(r as any);
        return insertAttendanceSchema.omit({ userId: true }).parse(sanitized);
      });
      const created = await storage.createAttendanceBatch(userId, parsedRecords);
      res.status(201).json(created);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid attendance data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create attendance records" });
    }
  });

  // Staff Members
  app.get("/api/staff", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const locationId = req.query.locationId as string | undefined;
      const staffData = await storage.getStaffMembers(userId, locationId);
      res.json(staffData);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch staff members" });
    }
  });

  app.get("/api/staff/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const staff = await storage.getStaffMember(userId, req.params.id);
      if (!staff) {
        return res.status(404).json({ message: "Staff member not found" });
      }
      res.json(staff);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch staff member" });
    }
  });

  app.post("/api/staff", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { locations, ...rawStaffData } = req.body;
      const staffData = sanitizeBody(rawStaffData);
      const data = insertStaffMemberSchema.omit({ userId: true }).parse(staffData);
      const staff = await storage.createStaffMember(userId, data, locations || []);
      res.status(201).json(staff);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid staff data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create staff member" });
    }
  });

  app.patch("/api/staff/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { locations, ...rawStaffData } = req.body;
      const staffData = sanitizeBody(rawStaffData);
      const staff = await storage.updateStaffMember(userId, req.params.id, staffData, locations);
      res.json(staff);
    } catch (error) {
      res.status(500).json({ message: "Failed to update staff member" });
    }
  });

  app.delete("/api/staff/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStaffMember(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete staff member" });
    }
  });

  // School Profile
  app.get("/api/school-profile", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const profile = await storage.getSchoolProfile(userId);
      res.json(profile || { userId, schoolName: "", contactEmail: "", currency: "USD" });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch school profile" });
    }
  });

  app.put("/api/school-profile", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const profile = await storage.updateSchoolProfile(userId, body);
      res.json(profile);
    } catch (error: any) {
      console.error("School profile update error:", error);
      res.status(500).json({ message: "Failed to update school profile", error: error?.message || "Unknown error" });
    }
  });

  // External Links
  app.get("/api/external-links", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const links = await storage.getExternalLinks(userId);
      res.json(links);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch external links" });
    }
  });

  app.post("/api/external-links", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const link = await storage.createExternalLink(userId, body);
      res.status(201).json(link);
    } catch (error) {
      res.status(500).json({ message: "Failed to create external link" });
    }
  });

  app.patch("/api/external-links/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const link = await storage.updateExternalLink(userId, req.params.id, body);
      res.json(link);
    } catch (error) {
      res.status(500).json({ message: "Failed to update external link" });
    }
  });

  app.delete("/api/external-links/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteExternalLink(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete external link" });
    }
  });

  // Belt Ranks
  app.get("/api/belt-ranks", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const ranks = await storage.getBeltRanks(userId);
      res.json(ranks);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch belt ranks" });
    }
  });

  app.post("/api/belt-ranks", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertBeltRankSchema.omit({ userId: true }).parse(body);
      const rank = await storage.createBeltRank(userId, data);
      res.status(201).json(rank);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid belt rank data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create belt rank" });
    }
  });

  app.patch("/api/belt-ranks/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const rank = await storage.updateBeltRank(userId, req.params.id, body);
      res.json(rank);
    } catch (error) {
      res.status(500).json({ message: "Failed to update belt rank" });
    }
  });

  app.delete("/api/belt-ranks/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteBeltRank(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete belt rank" });
    }
  });

  // Award Types
  app.get("/api/award-types", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const awardTypes = await storage.getAwardTypes(userId);
      res.json(awardTypes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch award types" });
    }
  });

  app.post("/api/award-types", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAwardTypeSchema.omit({ userId: true }).parse(body);
      const awardType = await storage.createAwardType(userId, data);
      res.status(201).json(awardType);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid award type data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create award type" });
    }
  });

  app.patch("/api/award-types/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const awardType = await storage.updateAwardType(userId, req.params.id, body);
      res.json(awardType);
    } catch (error) {
      res.status(500).json({ message: "Failed to update award type" });
    }
  });

  app.delete("/api/award-types/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteAwardType(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete award type" });
    }
  });

  // Student Awards
  app.get("/api/students/:studentId/awards", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const awards = await storage.getStudentAwards(userId, req.params.studentId);
      res.json(awards);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student awards" });
    }
  });

  app.get("/api/students/:studentId/points", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const since = req.query.since as string || new Date(0).toISOString();
      const totalPoints = await storage.getStudentPointsSummary(userId, req.params.studentId, since);
      res.json({ totalPoints });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student points" });
    }
  });

  app.post("/api/students/:studentId/awards", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { awardTypeId, note } = req.body;
      
      if (!awardTypeId) {
        return res.status(400).json({ message: "awardTypeId is required" });
      }
      
      // Fetch award type to verify ownership and get name/points
      const awardType = await storage.getAwardType(userId, awardTypeId);
      if (!awardType) {
        return res.status(404).json({ message: "Award type not found" });
      }
      
      if (awardType.isActive !== 1) {
        return res.status(400).json({ message: "Award type is not active" });
      }
      
      const data = {
        studentId: req.params.studentId,
        awardTypeId: awardType.id,
        awardTypeName: awardType.name,
        pointsAwarded: awardType.pointValue,
        awardedAt: new Date().toISOString(),
        note: note || null,
      };
      
      const award = await storage.createStudentAward(userId, data);
      res.status(201).json(award);
    } catch (error) {
      res.status(500).json({ message: "Failed to create student award" });
    }
  });

  app.delete("/api/awards/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStudentAward(userId, req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete award" });
    }
  });

  // Award Settings
  app.get("/api/award-settings", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const settings = await storage.getAwardSettings(userId);
      res.json(settings || { accumulationPeriod: "monthly", periodStartDate: null });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch award settings" });
    }
  });

  app.put("/api/award-settings", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const body = sanitizeBody(req.body);
      const data = insertAwardSettingsSchema.omit({ userId: true }).parse(body);
      const settings = await storage.updateAwardSettings(userId, data);
      res.json(settings);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid settings data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update award settings" });
    }
  });

  // Student Points Export (CSV)
  app.get("/api/students/points/export", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const since = req.query.since as string || new Date(0).toISOString();
      
      // Get all students and their awards
      const [students, allAwards] = await Promise.all([
        storage.getStudents(userId),
        storage.getAllStudentAwards(userId),
      ]);
      
      // Calculate points per student
      const studentPoints = new Map<string, number>();
      for (const award of allAwards) {
        if (award.awardedAt >= since) {
          const current = studentPoints.get(award.studentId) || 0;
          studentPoints.set(award.studentId, current + award.pointsAwarded);
        }
      }
      
      // Build CSV
      const csvRows = ['Student Name,Email,Total Points'];
      for (const student of students) {
        const points = studentPoints.get(student.id) || 0;
        const name = `${student.firstName} ${student.lastName}`.replace(/,/g, ' ');
        const email = (student.email || '').replace(/,/g, ' ');
        csvRows.push(`${name},${email},${points}`);
      }
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="student-points.csv"');
      res.send(csvRows.join('\n'));
    } catch (error) {
      res.status(500).json({ message: "Failed to export student points" });
    }
  });

  // Reports
  app.get("/api/reports/students", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      
      const students = await storage.getStudents(userId);
      
      const csvRows = ['First Name,Last Name,Email,Phone,Belt Rank,Status,Enrollment Number'];
      for (const student of students) {
        const firstName = (student.firstName || '').replace(/,/g, ' ');
        const lastName = (student.lastName || '').replace(/,/g, ' ');
        const email = (student.email || '').replace(/,/g, ' ');
        const phone = (student.phone || '').replace(/,/g, ' ');
        const rank = (student.rank || '').replace(/,/g, ' ');
        const status = student.status || 'active';
        const enrollmentNumber = student.enrollmentNumber || '';
        csvRows.push(`${firstName},${lastName},${email},${phone},${rank},${status},${enrollmentNumber}`);
      }
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="student-list.csv"');
      res.send(csvRows.join('\n'));
    } catch (error) {
      res.status(500).json({ message: "Failed to generate student report" });
    }
  });

  app.get("/api/reports/attendance", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const locationId = req.query.locationId as string | undefined;
      
      const [students, classes, attendanceRecords, locations] = await Promise.all([
        storage.getStudents(userId),
        storage.getClasses(userId),
        storage.getAttendanceRecords(userId),
        storage.getLocations(userId),
      ]);
      
      type StudentType = typeof students[number];
      type ClassType = typeof classes[number];
      const studentMap = new Map<string, StudentType>(students.map(s => [s.id, s]));
      const classMap = new Map<string, ClassType>(classes.map(c => [c.id, c]));
      
      let records = attendanceRecords.filter(a => a.status === 'present');
      if (locationId && locationId !== "all") {
        const location = locations.find(l => l.id === locationId);
        const locationName = location?.name || locationId;
        const locationClassIds = new Set(classes.filter(c => c.location === locationName).map(c => c.id));
        records = records.filter(a => locationClassIds.has(a.classId));
      }
      
      const csvRows = ['Student Name,Class Name,Date,Status'];
      for (const record of records) {
        const student = studentMap.get(record.studentId);
        const cls = classMap.get(record.classId);
        if (!student || !cls) continue;
        
        const studentName = `${student.firstName} ${student.lastName}`.replace(/,/g, ' ');
        const className = (cls.name || '').replace(/,/g, ' ');
        const date = record.date || '';
        csvRows.push(`${studentName},${className},${date},Present`);
      }
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="attendance-report.csv"');
      res.send(csvRows.join('\n'));
    } catch (error) {
      res.status(500).json({ message: "Failed to generate attendance report" });
    }
  });

  app.get("/api/reports/missed-classes", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const locationId = req.query.locationId as string | undefined;
      
      const [students, classes, attendanceRecords, locations] = await Promise.all([
        storage.getStudents(userId),
        storage.getClasses(userId),
        storage.getAttendanceRecords(userId),
        storage.getLocations(userId),
      ]);
      
      type StudentType = typeof students[number];
      type ClassType = typeof classes[number];
      const studentMap = new Map<string, StudentType>(students.map(s => [s.id, s]));
      const classMap = new Map<string, ClassType>(classes.map(c => [c.id, c]));
      
      let records = attendanceRecords.filter(a => a.status === 'absent');
      if (locationId && locationId !== "all") {
        const location = locations.find(l => l.id === locationId);
        const locationName = location?.name || locationId;
        const locationClassIds = new Set(classes.filter(c => c.location === locationName).map(c => c.id));
        records = records.filter(a => locationClassIds.has(a.classId));
      }
      
      const csvRows = ['Student Name,Class Name,Date'];
      for (const record of records) {
        const student = studentMap.get(record.studentId);
        const cls = classMap.get(record.classId);
        if (!student || !cls) continue;
        
        const studentName = `${student.firstName} ${student.lastName}`.replace(/,/g, ' ');
        const className = (cls.name || '').replace(/,/g, ' ');
        const date = record.date || '';
        csvRows.push(`${studentName},${className},${date}`);
      }
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="missed-classes.csv"');
      res.send(csvRows.join('\n'));
    } catch (error) {
      res.status(500).json({ message: "Failed to generate missed classes report" });
    }
  });

  app.get("/api/reports/points", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      
      const [students, allAwards] = await Promise.all([
        storage.getStudents(userId),
        storage.getAllStudentAwards(userId),
      ]);
      
      const studentIds = new Set(students.map(s => s.id));
      
      const csvRows = ['Student Name,Email,Award Type,Points,Date,Note'];
      for (const award of allAwards) {
        if (!studentIds.has(award.studentId)) continue;
        const student = students.find(s => s.id === award.studentId);
        if (!student) continue;
        
        const studentName = `${student.firstName} ${student.lastName}`.replace(/,/g, ' ');
        const email = (student.email || '').replace(/,/g, ' ');
        const awardType = (award.awardTypeName || '').replace(/,/g, ' ');
        const points = award.pointsAwarded || 0;
        const date = award.awardedAt || '';
        const note = (award.note || '').replace(/,/g, ' ').replace(/\n/g, ' ');
        csvRows.push(`${studentName},${email},${awardType},${points},${date},${note}`);
      }
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="points-awards.csv"');
      res.send(csvRows.join('\n'));
    } catch (error) {
      res.status(500).json({ message: "Failed to generate points report" });
    }
  });

  // QR Attendance
  app.post("/api/qr-sessions", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { classId, date, expiryMinutes = 10 } = req.body;
      
      if (!classId || !date) {
        return res.status(400).json({ message: "classId and date are required" });
      }
      
      // Validate class belongs to this user (tenant isolation)
      const cls = await storage.getClass(userId, classId);
      if (!cls) {
        return res.status(404).json({ message: "Class not found" });
      }
      
      // Limit expiry to max 30 minutes
      const safeExpiryMinutes = Math.min(Math.max(1, expiryMinutes), 30);
      const token = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + safeExpiryMinutes * 60 * 1000).toISOString();
      
      const session = await storage.createQrSession(userId, {
        classId,
        date,
        token,
        expiresAt,
        status: "active",
      });
      
      res.status(201).json(session);
    } catch (error) {
      res.status(500).json({ message: "Failed to create QR session" });
    }
  });

  // Public check-in endpoint (no auth required - validates via token)
  app.post("/api/qr-checkin", async (req, res) => {
    try {
      const { token, enrollmentNumber } = req.body;
      
      if (!token || !enrollmentNumber) {
        return res.status(400).json({ message: "Token and enrollment number are required" });
      }
      
      const session = await storage.getQrSessionByToken(token);
      if (!session) {
        return res.status(404).json({ message: "Invalid or expired QR code" });
      }
      
      if (session.status !== "active") {
        return res.status(400).json({ message: "This QR code is no longer active" });
      }
      
      if (new Date(session.expiresAt) < new Date()) {
        return res.status(400).json({ message: "This QR code has expired. Please ask the instructor for a new one." });
      }
      
      const student = await storage.getStudentByEnrollmentNumber(session.userId, enrollmentNumber);
      if (!student) {
        return res.status(404).json({ message: "Student not found. Please check your enrollment number." });
      }
      
      const hasExisting = await storage.hasAttendanceRecord(session.userId, session.classId, student.id, session.date);
      if (hasExisting) {
        return res.status(400).json({ message: "You are already checked in for this class." });
      }
      
      const cls = await storage.getClass(session.userId, session.classId);
      if (!cls) {
        return res.status(404).json({ message: "Class not found" });
      }
      
      await storage.createAttendance(session.userId, {
        studentId: student.id,
        classId: session.classId,
        className: cls.name,
        date: session.date,
        status: "present",
        instructor: cls.instructor,
      });
      
      res.json({ 
        success: true, 
        message: `Welcome, ${student.firstName}! You're checked in.`,
        studentName: `${student.firstName} ${student.lastName}`
      });
    } catch (error) {
      res.status(500).json({ message: "Check-in failed. Please try again." });
    }
  });

  // Get session info for check-in page
  app.get("/api/qr-sessions/:token", async (req, res) => {
    try {
      const session = await storage.getQrSessionByToken(req.params.token);
      if (!session) {
        return res.status(404).json({ message: "Session not found" });
      }
      
      const cls = await storage.getClass(session.userId, session.classId);
      
      res.json({
        className: cls?.name || "Unknown Class",
        date: session.date,
        expiresAt: session.expiresAt,
        isExpired: new Date(session.expiresAt) < new Date() || session.status !== "active",
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch session" });
    }
  });

  // Programmes Routes
  app.get("/api/programmes", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const allProgrammes = await storage.getProgrammes(userId);
      res.json(allProgrammes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch programmes" });
    }
  });

  app.get("/api/programmes/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const programme = await storage.getProgramme(userId, req.params.id);
      if (!programme) {
        return res.status(404).json({ message: "Programme not found" });
      }
      res.json(programme);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch programme" });
    }
  });

  app.post("/api/programmes", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, description, billingType, amount, currency, isActive } = req.body;
      
      if (!name || amount === undefined) {
        return res.status(400).json({ message: "Name and amount are required" });
      }
      
      const programme = await storage.createProgramme(userId, {
        name,
        description: description || null,
        billingType: billingType || "monthly",
        amount: parseInt(amount),
        currency: currency || "GBP",
        isActive: isActive !== undefined ? (isActive ? 1 : 0) : 1,
      });
      
      res.status(201).json(programme);
    } catch (error) {
      res.status(500).json({ message: "Failed to create programme" });
    }
  });

  app.put("/api/programmes/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { name, description, billingType, amount, currency, isActive } = req.body;
      
      const updateData: any = {};
      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (billingType !== undefined) updateData.billingType = billingType;
      if (amount !== undefined) updateData.amount = parseInt(amount);
      if (currency !== undefined) updateData.currency = currency;
      if (isActive !== undefined) updateData.isActive = isActive ? 1 : 0;
      
      const programme = await storage.updateProgramme(userId, req.params.id, updateData);
      res.json(programme);
    } catch (error) {
      res.status(500).json({ message: "Failed to update programme" });
    }
  });

  app.delete("/api/programmes/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteProgramme(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete programme" });
    }
  });

  // Student Programmes Routes
  app.get("/api/students/:studentId/programmes", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const studentProgrammes = await storage.getStudentProgrammes(userId, req.params.studentId);
      res.json(studentProgrammes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student programmes" });
    }
  });

  app.post("/api/students/:studentId/programmes", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { programmeId, startDate } = req.body;
      
      if (!programmeId) {
        return res.status(400).json({ message: "Programme ID is required" });
      }
      
      const studentProgramme = await storage.createStudentProgramme(userId, {
        studentId: req.params.studentId,
        programmeId,
        status: "pending",
        startDate: startDate || new Date().toISOString().split('T')[0],
        endDate: null,
        goCardlessMandateId: null,
        goCardlessSubscriptionId: null,
        goCardlessCustomerId: null,
        paymentStatus: "pending",
      });
      
      res.status(201).json(studentProgramme);
    } catch (error) {
      res.status(500).json({ message: "Failed to add programme to student" });
    }
  });

  app.put("/api/student-programmes/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const updated = await storage.updateStudentProgramme(userId, req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update student programme" });
    }
  });

  app.delete("/api/student-programmes/:id", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      await storage.deleteStudentProgramme(userId, req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to remove programme from student" });
    }
  });

  // GoCardless Payment Setup
  app.post("/api/gocardless/setup-payment", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { studentProgrammeId, studentId, programmeId } = req.body;
      
      // Get GoCardless integration settings
      const gcIntegration = await storage.getIntegration(userId, "gocardless");
      if (!gcIntegration || !gcIntegration.isConfigured || !gcIntegration.isEnabled) {
        return res.status(400).json({ message: "GoCardless is not configured. Please set it up in Settings first." });
      }
      
      // Get student and programme details
      const student = await storage.getStudent(userId, studentId);
      const programme = await storage.getProgramme(userId, programmeId);
      
      if (!student || !programme) {
        return res.status(404).json({ message: "Student or programme not found" });
      }
      
      // Initialize GoCardless client
      const useSandbox = gcIntegration.metadata?.includes("sandbox") || process.env.NODE_ENV !== "production";
      const client = getGoCardlessClient(gcIntegration.apiKey!, useSandbox);
      
      // Create billing request for mandate
      const billingRequest = await client.billingRequests.create({
        mandate_request: {
          currency: programme.currency,
        },
        metadata: {
          studentProgrammeId,
          studentId,
          programmeId,
          userId,
        }
      });
      
      // Create billing request flow with redirect
      const baseUrl = process.env.REPLIT_DEV_DOMAIN 
        ? `https://${process.env.REPLIT_DEV_DOMAIN}` 
        : `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`;
      
      const billingRequestFlow = await client.billingRequestFlows.create({
        redirect_uri: `${baseUrl}/api/gocardless/callback`,
        exit_uri: `${baseUrl}/students/${studentId}?payment=cancelled`,
        links: {
          billing_request: billingRequest.id,
        },
        prefilled_customer: {
          email: student.email,
          given_name: student.firstName,
          family_name: student.lastName,
        },
      });
      
      res.json({
        success: true,
        message: "Payment setup initiated",
        setupUrl: billingRequestFlow.authorisation_url,
        billingRequestId: billingRequest.id,
      });
    } catch (error: any) {
      console.error("GoCardless setup error:", error);
      res.status(500).json({ message: error.message || "Failed to setup GoCardless payment" });
    }
  });
  
  // GoCardless Callback - Complete mandate setup
  app.get("/api/gocardless/callback", async (req, res) => {
    try {
      // GoCardless returns billing_request_flow_id in the callback
      const billingRequestFlowId = req.query.billing_request_flow_id as string;
      const billingRequestId = req.query.billing_request as string;
      
      console.log("GoCardless callback received:", { billingRequestFlowId, billingRequestId });
      
      if (!billingRequestFlowId && !billingRequestId) {
        console.error("Missing billing_request_flow_id and billing_request in callback");
        return res.redirect("/?error=missing_billing_request");
      }
      
      // Get all GoCardless integrations to find the right one
      const allIntegrations = await storage.getAllGoCardlessIntegrations();
      
      for (const integration of allIntegrations) {
        try {
          const useSandbox = integration.metadata?.includes("sandbox") || process.env.NODE_ENV !== "production";
          const client = getGoCardlessClient(integration.apiKey!, useSandbox);
          
          let billingRequest: any;
          
          // If we have billing_request_flow_id, we need to process the flow
          if (billingRequestFlowId) {
            try {
              // Get the flow to find the billing request ID
              const flow = await client.billingRequestFlows.get(billingRequestFlowId);
              if (flow.links?.billing_request) {
                // Get the billing request 
                billingRequest = await client.billingRequests.get(flow.links.billing_request);
                
                console.log("Billing request status:", billingRequest.status);
                
                // If status is 'ready_to_fulfil', we need to manually fulfil it
                // (this happens when auto_fulfil is false)
                if (billingRequest.status === "ready_to_fulfil") {
                  console.log("Fulfilling billing request...");
                  billingRequest = await client.billingRequests.fulfil(flow.links.billing_request);
                  console.log("Billing request fulfilled, new status:", billingRequest.status);
                }
                
                // If still pending, the customer hasn't completed the flow yet
                if (billingRequest.status === "pending") {
                  console.log("Billing request still pending, customer may not have completed flow");
                  continue;
                }
              }
            } catch (flowErr: any) {
              console.error("Error processing billing request flow:", flowErr.message);
              continue;
            }
          } else if (billingRequestId) {
            billingRequest = await client.billingRequests.get(billingRequestId);
            
            // Check if we need to fulfil
            if (billingRequest.status === "ready_to_fulfil") {
              console.log("Fulfilling billing request...");
              billingRequest = await client.billingRequests.fulfil(billingRequestId);
            }
          }
          
          if (!billingRequest || billingRequest.metadata?.userId !== integration.userId) {
            continue;
          }
          
          const mandateId = billingRequest.links?.mandate_request_mandate;
          const customerId = billingRequest.links?.customer;
          const studentProgrammeId = billingRequest.metadata?.studentProgrammeId;
          const programmeId = billingRequest.metadata?.programmeId;
          const studentId = billingRequest.metadata?.studentId;
          
          console.log("GoCardless billing request found:", { mandateId, customerId, studentProgrammeId });
          
          if (mandateId && studentProgrammeId) {
            // Get programme for subscription details
            const programme = await storage.getProgramme(integration.userId, programmeId);
            
            if (programme && programme.billingType !== "one_time") {
              // Create subscription for recurring payments
              const intervalUnit = programme.billingType === "weekly" ? "weekly" : 
                                 programme.billingType === "annual" ? "yearly" : "monthly";
              
              const subscription = await client.subscriptions.create({
                amount: String(programme.amount),
                currency: programme.currency,
                name: programme.name,
                interval_unit: intervalUnit,
                links: {
                  mandate: mandateId,
                },
              });
              
              console.log("GoCardless subscription created:", subscription.id);
              
              // Update student programme with GoCardless IDs
              await storage.updateStudentProgramme(integration.userId, studentProgrammeId, {
                goCardlessMandateId: mandateId,
                goCardlessSubscriptionId: subscription.id,
                goCardlessCustomerId: customerId,
                paymentStatus: "active",
                status: "active",
              });
            } else {
              // One-time payment - just store the mandate
              await storage.updateStudentProgramme(integration.userId, studentProgrammeId, {
                goCardlessMandateId: mandateId,
                goCardlessCustomerId: customerId,
                paymentStatus: "active",
                status: "active",
              });
            }
            
            return res.redirect(`/students/${studentId}?payment=success`);
          }
        } catch (err: any) {
          console.error("GoCardless callback error for integration:", err.message);
          continue;
        }
      }
      
      console.error("No matching integration found for GoCardless callback");
      res.redirect("/?error=payment_setup_failed");
    } catch (error: any) {
      console.error("GoCardless callback error:", error);
      res.redirect("/?error=payment_setup_failed");
    }
  });

  // Integration Settings Routes
  app.get("/api/integrations", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const integrations = await storage.getIntegrations(userId);
      res.json(integrations);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch integrations" });
    }
  });

  app.post("/api/integrations", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { provider, apiKey, secretKey, metadata } = req.body;
      
      if (!provider || !apiKey) {
        return res.status(400).json({ message: "Provider and API key are required" });
      }
      
      const integration = await storage.saveIntegration(userId, {
        provider,
        apiKey,
        secretKey: secretKey || null,
        metadata: metadata || null,
        isEnabled: 1,
        isConfigured: 1,
        lastTestedAt: null,
      });
      
      res.status(201).json(integration);
    } catch (error) {
      res.status(500).json({ message: "Failed to save integration" });
    }
  });

  app.post("/api/integrations/:provider/test", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { provider } = req.params;
      
      const integration = await storage.getIntegration(userId, provider);
      if (!integration) {
        return res.status(404).json({ message: "Integration not found" });
      }
      
      // Update last tested timestamp
      const updated = await storage.updateIntegration(userId, provider, {
        lastTestedAt: new Date().toISOString(),
      });
      
      res.json({ success: true, integration: updated });
    } catch (error) {
      res.status(500).json({ message: "Failed to test integration" });
    }
  });

  app.post("/api/integrations/:provider/toggle", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { provider } = req.params;
      
      const integration = await storage.getIntegration(userId, provider);
      if (!integration) {
        return res.status(404).json({ message: "Integration not found" });
      }
      
      const updated = await storage.updateIntegration(userId, provider, {
        isEnabled: integration.isEnabled === 1 ? 0 : 1,
      });
      
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to toggle integration" });
    }
  });

  app.delete("/api/integrations/:provider", isAuthenticated, async (req, res) => {
    try {
      const userId = getUserId(req);
      const { provider } = req.params;
      
      await storage.deleteIntegration(userId, provider);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete integration" });
    }
  });

  // Register object storage routes for file uploads
  registerObjectStorageRoutes(app);

  return httpServer;
}
