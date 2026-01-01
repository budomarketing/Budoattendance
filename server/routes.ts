import type { Express } from "express";
import { type Server } from "http";
import { storage } from "./storage";
import {
  insertStudentSchema,
  insertClassSchema,
  insertLocationSchema,
  insertAttendanceSchema,
  insertUserSchema,
} from "@shared/schema";
import { z } from "zod";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.get("/api/students", async (_req, res) => {
    try {
      const students = await storage.getStudents();
      res.json(students);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch students" });
    }
  });

  app.get("/api/students/:id", async (req, res) => {
    try {
      const student = await storage.getStudent(req.params.id);
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }
      res.json(student);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student" });
    }
  });

  app.post("/api/students", async (req, res) => {
    try {
      const data = insertStudentSchema.parse(req.body);
      const student = await storage.createStudent(data);
      res.status(201).json(student);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid student data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create student" });
    }
  });

  app.patch("/api/students/:id", async (req, res) => {
    try {
      const student = await storage.updateStudent(req.params.id, req.body);
      res.json(student);
    } catch (error) {
      res.status(500).json({ message: "Failed to update student" });
    }
  });

  app.delete("/api/students/:id", async (req, res) => {
    try {
      await storage.deleteStudent(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete student" });
    }
  });

  app.get("/api/classes", async (_req, res) => {
    try {
      const classes = await storage.getClasses();
      res.json(classes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch classes" });
    }
  });

  app.get("/api/classes/:id", async (req, res) => {
    try {
      const cls = await storage.getClass(req.params.id);
      if (!cls) {
        return res.status(404).json({ message: "Class not found" });
      }
      res.json(cls);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch class" });
    }
  });

  app.post("/api/classes", async (req, res) => {
    try {
      const data = insertClassSchema.parse(req.body);
      const created = await storage.createClass(data);
      const cls = await storage.getClass(created.id);
      res.status(201).json(cls);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid class data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create class" });
    }
  });

  app.patch("/api/classes/:id", async (req, res) => {
    try {
      await storage.updateClass(req.params.id, req.body);
      const cls = await storage.getClass(req.params.id);
      res.json(cls);
    } catch (error) {
      res.status(500).json({ message: "Failed to update class" });
    }
  });

  app.delete("/api/classes/:id", async (req, res) => {
    try {
      await storage.deleteClass(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete class" });
    }
  });

  app.post("/api/classes/:classId/enroll/:studentId", async (req, res) => {
    try {
      await storage.enrollStudent(req.params.classId, req.params.studentId);
      res.status(200).json({ message: "Student enrolled" });
    } catch (error) {
      res.status(500).json({ message: "Failed to enroll student" });
    }
  });

  app.delete("/api/classes/:classId/enroll/:studentId", async (req, res) => {
    try {
      await storage.unenrollStudent(req.params.classId, req.params.studentId);
      res.status(200).json({ message: "Student unenrolled" });
    } catch (error) {
      res.status(500).json({ message: "Failed to unenroll student" });
    }
  });

  app.get("/api/locations", async (_req, res) => {
    try {
      const locs = await storage.getLocations();
      res.json(locs);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch locations" });
    }
  });

  app.get("/api/locations/:id", async (req, res) => {
    try {
      const loc = await storage.getLocation(req.params.id);
      if (!loc) {
        return res.status(404).json({ message: "Location not found" });
      }
      res.json(loc);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch location" });
    }
  });

  app.post("/api/locations", async (req, res) => {
    try {
      const data = insertLocationSchema.parse(req.body);
      const loc = await storage.createLocation(data);
      res.status(201).json(loc);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid location data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create location" });
    }
  });

  app.patch("/api/locations/:id", async (req, res) => {
    try {
      const loc = await storage.updateLocation(req.params.id, req.body);
      res.json(loc);
    } catch (error) {
      res.status(500).json({ message: "Failed to update location" });
    }
  });

  app.delete("/api/locations/:id", async (req, res) => {
    try {
      await storage.deleteLocation(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete location" });
    }
  });

  app.get("/api/attendance", async (_req, res) => {
    try {
      const records = await storage.getAttendanceRecords();
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch attendance" });
    }
  });

  app.get("/api/attendance/student/:studentId", async (req, res) => {
    try {
      const records = await storage.getAttendanceByStudent(req.params.studentId);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch student attendance" });
    }
  });

  app.get("/api/attendance/class/:classId/:date", async (req, res) => {
    try {
      const records = await storage.getAttendanceByClass(req.params.classId, req.params.date);
      res.json(records);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch class attendance" });
    }
  });

  app.post("/api/attendance", async (req, res) => {
    try {
      const data = insertAttendanceSchema.parse(req.body);
      const record = await storage.createAttendance(data);
      res.status(201).json(record);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid attendance data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create attendance record" });
    }
  });

  app.post("/api/attendance/batch", async (req, res) => {
    try {
      const { records } = req.body;
      if (!Array.isArray(records)) {
        return res.status(400).json({ message: "Records must be an array" });
      }
      const parsedRecords = records.map((r: unknown) => insertAttendanceSchema.parse(r));
      const created = await storage.createAttendanceBatch(parsedRecords);
      res.status(201).json(created);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid attendance data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create attendance records" });
    }
  });

  app.get("/api/users", async (req, res) => {
    try {
      const locationId = req.query.locationId as string | undefined;
      const usersData = await storage.getUsers(locationId);
      res.json(usersData);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.get("/api/users/:id", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.post("/api/users", async (req, res) => {
    try {
      const { locations, ...userData } = req.body;
      const data = insertUserSchema.parse(userData);
      const user = await storage.createUser(data, locations || []);
      res.status(201).json(user);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid user data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create user" });
    }
  });

  app.patch("/api/users/:id", async (req, res) => {
    try {
      const { locations, ...userData } = req.body;
      const user = await storage.updateUser(req.params.id, userData, locations);
      res.json(user);
    } catch (error) {
      res.status(500).json({ message: "Failed to update user" });
    }
  });

  app.delete("/api/users/:id", async (req, res) => {
    try {
      await storage.deleteUser(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete user" });
    }
  });

  app.get("/api/school-profile", async (_req, res) => {
    try {
      const profile = await storage.getSchoolProfile();
      res.json(profile || { schoolName: "", contactEmail: "", currency: "USD" });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch school profile" });
    }
  });

  app.put("/api/school-profile", async (req, res) => {
    try {
      const profile = await storage.updateSchoolProfile(req.body);
      res.json(profile);
    } catch (error: any) {
      console.error("School profile update error:", error);
      res.status(500).json({ message: "Failed to update school profile", error: error?.message || "Unknown error" });
    }
  });

  app.get("/api/external-links", async (_req, res) => {
    try {
      const links = await storage.getExternalLinks();
      res.json(links);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch external links" });
    }
  });

  app.post("/api/external-links", async (req, res) => {
    try {
      const link = await storage.createExternalLink(req.body);
      res.status(201).json(link);
    } catch (error) {
      res.status(500).json({ message: "Failed to create external link" });
    }
  });

  app.patch("/api/external-links/:id", async (req, res) => {
    try {
      const link = await storage.updateExternalLink(req.params.id, req.body);
      res.json(link);
    } catch (error) {
      res.status(500).json({ message: "Failed to update external link" });
    }
  });

  app.delete("/api/external-links/:id", async (req, res) => {
    try {
      await storage.deleteExternalLink(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete external link" });
    }
  });

  // Register object storage routes for file uploads
  registerObjectStorageRoutes(app);

  return httpServer;
}
