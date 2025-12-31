import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { 
  insertStudentSchema,
  insertClassSchema,
  insertAttendanceRecordSchema,
  insertLocationSchema,
} from "@shared/schema";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // ========== STUDENTS ==========
  app.get("/api/students", async (req, res) => {
    try {
      const students = await storage.getStudents();
      res.json(students);
    } catch (error) {
      console.error("Error fetching students:", error);
      res.status(500).json({ error: "Failed to fetch students" });
    }
  });

  app.get("/api/students/:id", async (req, res) => {
    try {
      const student = await storage.getStudent(req.params.id);
      if (!student) {
        return res.status(404).json({ error: "Student not found" });
      }
      res.json(student);
    } catch (error) {
      console.error("Error fetching student:", error);
      res.status(500).json({ error: "Failed to fetch student" });
    }
  });

  app.post("/api/students", async (req, res) => {
    try {
      const validatedData = insertStudentSchema.parse(req.body);
      const student = await storage.createStudent(validatedData);
      res.status(201).json(student);
    } catch (error) {
      console.error("Error creating student:", error);
      res.status(400).json({ error: "Failed to create student", details: error });
    }
  });

  app.patch("/api/students/:id", async (req, res) => {
    try {
      const student = await storage.updateStudent(req.params.id, req.body);
      if (!student) {
        return res.status(404).json({ error: "Student not found" });
      }
      res.json(student);
    } catch (error) {
      console.error("Error updating student:", error);
      res.status(400).json({ error: "Failed to update student" });
    }
  });

  app.delete("/api/students/:id", async (req, res) => {
    try {
      const success = await storage.deleteStudent(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Student not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting student:", error);
      res.status(500).json({ error: "Failed to delete student" });
    }
  });

  // ========== CLASSES ==========
  app.get("/api/classes", async (req, res) => {
    try {
      const allClasses = await storage.getClasses();
      // Get student IDs for each class
      const classesWithStudents = await Promise.all(
        allClasses.map(async (cls) => {
          const studentIds = await storage.getClassEnrollments(cls.id);
          return { ...cls, studentIds };
        })
      );
      res.json(classesWithStudents);
    } catch (error) {
      console.error("Error fetching classes:", error);
      res.status(500).json({ error: "Failed to fetch classes" });
    }
  });

  app.get("/api/classes/:id", async (req, res) => {
    try {
      const cls = await storage.getClass(req.params.id);
      if (!cls) {
        return res.status(404).json({ error: "Class not found" });
      }
      const studentIds = await storage.getClassEnrollments(cls.id);
      res.json({ ...cls, studentIds });
    } catch (error) {
      console.error("Error fetching class:", error);
      res.status(500).json({ error: "Failed to fetch class" });
    }
  });

  app.post("/api/classes", async (req, res) => {
    try {
      const validatedData = insertClassSchema.parse(req.body);
      const cls = await storage.createClass(validatedData);
      res.status(201).json({ ...cls, studentIds: [] });
    } catch (error) {
      console.error("Error creating class:", error);
      res.status(400).json({ error: "Failed to create class", details: error });
    }
  });

  app.patch("/api/classes/:id", async (req, res) => {
    try {
      const cls = await storage.updateClass(req.params.id, req.body);
      if (!cls) {
        return res.status(404).json({ error: "Class not found" });
      }
      const studentIds = await storage.getClassEnrollments(cls.id);
      res.json({ ...cls, studentIds });
    } catch (error) {
      console.error("Error updating class:", error);
      res.status(400).json({ error: "Failed to update class" });
    }
  });

  app.delete("/api/classes/:id", async (req, res) => {
    try {
      const success = await storage.deleteClass(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Class not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting class:", error);
      res.status(500).json({ error: "Failed to delete class" });
    }
  });

  // ========== CLASS ENROLLMENTS ==========
  app.post("/api/classes/:classId/enroll/:studentId", async (req, res) => {
    try {
      await storage.enrollStudent(req.params.classId, req.params.studentId);
      res.status(200).json({ message: "Student enrolled successfully" });
    } catch (error) {
      console.error("Error enrolling student:", error);
      res.status(400).json({ error: "Failed to enroll student" });
    }
  });

  app.delete("/api/classes/:classId/enroll/:studentId", async (req, res) => {
    try {
      await storage.unenrollStudent(req.params.classId, req.params.studentId);
      res.status(200).json({ message: "Student unenrolled successfully" });
    } catch (error) {
      console.error("Error unenrolling student:", error);
      res.status(400).json({ error: "Failed to unenroll student" });
    }
  });

  // ========== ATTENDANCE ==========
  app.get("/api/attendance", async (req, res) => {
    try {
      const records = await storage.getAttendanceRecords();
      res.json(records);
    } catch (error) {
      console.error("Error fetching attendance:", error);
      res.status(500).json({ error: "Failed to fetch attendance" });
    }
  });

  app.get("/api/attendance/student/:studentId", async (req, res) => {
    try {
      const records = await storage.getStudentAttendance(req.params.studentId);
      res.json(records);
    } catch (error) {
      console.error("Error fetching student attendance:", error);
      res.status(500).json({ error: "Failed to fetch attendance" });
    }
  });

  app.get("/api/attendance/class/:classId/:date", async (req, res) => {
    try {
      const records = await storage.getClassAttendance(req.params.classId, req.params.date);
      res.json(records);
    } catch (error) {
      console.error("Error fetching class attendance:", error);
      res.status(500).json({ error: "Failed to fetch attendance" });
    }
  });

  app.post("/api/attendance", async (req, res) => {
    try {
      const validatedData = insertAttendanceRecordSchema.parse(req.body);
      const record = await storage.createAttendanceRecord(validatedData);
      res.status(201).json(record);
    } catch (error) {
      console.error("Error creating attendance record:", error);
      res.status(400).json({ error: "Failed to create attendance record", details: error });
    }
  });

  // Batch attendance submission
  app.post("/api/attendance/batch", async (req, res) => {
    try {
      const { records } = req.body;
      if (!Array.isArray(records)) {
        return res.status(400).json({ error: "Records must be an array" });
      }
      
      const createdRecords = await Promise.all(
        records.map((record) => {
          const validatedData = insertAttendanceRecordSchema.parse(record);
          return storage.createAttendanceRecord(validatedData);
        })
      );
      
      res.status(201).json(createdRecords);
    } catch (error) {
      console.error("Error creating batch attendance:", error);
      res.status(400).json({ error: "Failed to create attendance records", details: error });
    }
  });

  // ========== LOCATIONS ==========
  app.get("/api/locations", async (req, res) => {
    try {
      const locations = await storage.getLocations();
      // Get schedules for each location
      const locationsWithSchedules = await Promise.all(
        locations.map(async (location) => {
          const schedule = await storage.getLocationSchedules(location.id);
          return { ...location, schedule };
        })
      );
      res.json(locationsWithSchedules);
    } catch (error) {
      console.error("Error fetching locations:", error);
      res.status(500).json({ error: "Failed to fetch locations" });
    }
  });

  app.get("/api/locations/:id", async (req, res) => {
    try {
      const location = await storage.getLocation(req.params.id);
      if (!location) {
        return res.status(404).json({ error: "Location not found" });
      }
      const schedule = await storage.getLocationSchedules(location.id);
      res.json({ ...location, schedule });
    } catch (error) {
      console.error("Error fetching location:", error);
      res.status(500).json({ error: "Failed to fetch location" });
    }
  });

  app.post("/api/locations", async (req, res) => {
    try {
      const validatedData = insertLocationSchema.parse(req.body);
      const location = await storage.createLocation(validatedData);
      res.status(201).json({ ...location, schedule: [] });
    } catch (error) {
      console.error("Error creating location:", error);
      res.status(400).json({ error: "Failed to create location", details: error });
    }
  });

  app.patch("/api/locations/:id", async (req, res) => {
    try {
      const location = await storage.updateLocation(req.params.id, req.body);
      if (!location) {
        return res.status(404).json({ error: "Location not found" });
      }
      const schedule = await storage.getLocationSchedules(location.id);
      res.json({ ...location, schedule });
    } catch (error) {
      console.error("Error updating location:", error);
      res.status(400).json({ error: "Failed to update location" });
    }
  });

  app.delete("/api/locations/:id", async (req, res) => {
    try {
      const success = await storage.deleteLocation(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Location not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting location:", error);
      res.status(500).json({ error: "Failed to delete location" });
    }
  });

  return httpServer;
}
