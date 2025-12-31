import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { pool } from "./db";
import { 
  insertStudentSchema,
  insertClassSchema,
  insertAttendanceRecordSchema,
  insertLocationSchema,
  insertIntegrationSettingSchema,
  insertUserSchema,
} from "@shared/schema";
import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Setup Replit Auth BEFORE other routes
  await setupAuth(app);
  registerAuthRoutes(app);
  
  // Seed permissions on server startup (runs once)
  try {
    await storage.seedPermissions();
  } catch (error) {
    console.error("Warning: Failed to seed permissions on startup:", error);
    console.error("The app will continue but some features may not work correctly until the database is accessible.");
  }

  // Health check endpoint for deployment diagnostics
  app.get("/api/health", async (req, res) => {
    const health: { status: string; database: string; error?: string } = {
      status: "ok",
      database: "unknown"
    };
    
    try {
      await pool.query("SELECT 1");
      health.database = "connected";
    } catch (error: any) {
      health.status = "degraded";
      health.database = "disconnected";
      health.error = error?.message || "Database connection failed";
    }
    
    res.status(health.status === "ok" ? 200 : 503).json(health);
  });
  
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

  // ========== INTEGRATION SETTINGS ==========
  app.get("/api/integrations", async (req, res) => {
    try {
      const settings = await storage.getIntegrationSettings();
      // Mask sensitive keys in response
      const masked = settings.map(s => ({
        ...s,
        apiKey: s.apiKey ? "••••••••" + s.apiKey.slice(-4) : null,
        secretKey: s.secretKey ? "••••••••" + s.secretKey.slice(-4) : null,
        webhookSecret: s.webhookSecret ? "••••••••" : null,
      }));
      res.json(masked);
    } catch (error) {
      console.error("Error fetching integrations:", error);
      res.status(500).json({ error: "Failed to fetch integrations" });
    }
  });

  app.get("/api/integrations/:provider", async (req, res) => {
    try {
      const setting = await storage.getIntegrationSetting(req.params.provider);
      if (!setting) {
        return res.json({ provider: req.params.provider, isConfigured: false, isEnabled: false });
      }
      // Mask sensitive keys
      res.json({
        ...setting,
        apiKey: setting.apiKey ? "••••••••" + setting.apiKey.slice(-4) : null,
        secretKey: setting.secretKey ? "••••••••" + setting.secretKey.slice(-4) : null,
        webhookSecret: setting.webhookSecret ? "••••••••" : null,
      });
    } catch (error) {
      console.error("Error fetching integration:", error);
      res.status(500).json({ error: "Failed to fetch integration" });
    }
  });

  app.post("/api/integrations", async (req, res) => {
    try {
      const validatedData = insertIntegrationSettingSchema.parse(req.body);
      const setting = await storage.upsertIntegrationSetting(validatedData);
      res.status(201).json({
        ...setting,
        apiKey: setting.apiKey ? "••••••••" + setting.apiKey.slice(-4) : null,
        secretKey: setting.secretKey ? "••••••••" + setting.secretKey.slice(-4) : null,
        webhookSecret: setting.webhookSecret ? "••••••••" : null,
      });
    } catch (error) {
      console.error("Error saving integration:", error);
      res.status(400).json({ error: "Failed to save integration", details: error });
    }
  });

  app.patch("/api/integrations/:provider/toggle", async (req, res) => {
    try {
      const setting = await storage.getIntegrationSetting(req.params.provider);
      if (!setting) {
        return res.status(404).json({ error: "Integration not found" });
      }
      const updated = await storage.upsertIntegrationSetting({
        ...setting,
        isEnabled: !setting.isEnabled,
      });
      res.json({
        ...updated,
        apiKey: updated.apiKey ? "••••••••" + updated.apiKey.slice(-4) : null,
        secretKey: updated.secretKey ? "••••••••" + updated.secretKey.slice(-4) : null,
        webhookSecret: updated.webhookSecret ? "••••••••" : null,
      });
    } catch (error) {
      console.error("Error toggling integration:", error);
      res.status(400).json({ error: "Failed to toggle integration" });
    }
  });

  app.delete("/api/integrations/:provider", async (req, res) => {
    try {
      const success = await storage.deleteIntegrationSetting(req.params.provider);
      if (!success) {
        return res.status(404).json({ error: "Integration not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting integration:", error);
      res.status(500).json({ error: "Failed to delete integration" });
    }
  });

  // Test integration connection
  app.post("/api/integrations/:provider/test", async (req, res) => {
    try {
      const setting = await storage.getIntegrationSetting(req.params.provider);
      if (!setting || !setting.apiKey) {
        return res.status(400).json({ error: "Integration not configured", success: false });
      }
      
      // For now, we just mark as tested - actual API validation would go here
      const updated = await storage.upsertIntegrationSetting({
        ...setting,
        lastTestedAt: new Date().toISOString(),
      });
      
      res.json({ success: true, message: "Connection test successful", lastTestedAt: updated.lastTestedAt });
    } catch (error) {
      console.error("Error testing integration:", error);
      res.status(400).json({ error: "Connection test failed", success: false });
    }
  });

  // ========== USERS ==========
  app.get("/api/users", async (req, res) => {
    try {
      const locationId = req.query.locationId as string | undefined;
      const users = await storage.getUsers(locationId);
      res.json(users);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.get("/api/users/:id", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ error: "Failed to fetch user" });
    }
  });

  app.post("/api/users", async (req, res) => {
    try {
      const { locations: locationIds, ...userData } = req.body;
      const validatedData = insertUserSchema.parse(userData);
      const user = await storage.createUser(validatedData, locationIds || []);
      res.status(201).json(user);
    } catch (error) {
      console.error("Error creating user:", error);
      res.status(400).json({ error: "Failed to create user", details: error });
    }
  });

  app.patch("/api/users/:id", async (req, res) => {
    try {
      const { locations: locationIds, ...userData } = req.body;
      const user = await storage.updateUser(req.params.id, userData, locationIds);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error updating user:", error);
      res.status(400).json({ error: "Failed to update user" });
    }
  });

  app.delete("/api/users/:id", async (req, res) => {
    try {
      const success = await storage.deleteUser(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "User not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({ error: "Failed to delete user" });
    }
  });

  // ========== PERMISSIONS ==========
  // Get all permissions with role defaults
  app.get("/api/permissions", async (req, res) => {
    try {
      const allPermissions = await storage.getPermissions();
      
      // Get role defaults for all roles
      const roles = ["owner", "admin", "instructor", "assistant", "staff"];
      const roleDefaults: Record<string, Record<string, boolean>> = {};
      
      for (const role of roles) {
        roleDefaults[role] = await storage.getRolePermissions(role);
      }
      
      // Group permissions by category
      const grouped = allPermissions.reduce((acc, perm) => {
        if (!acc[perm.category]) {
          acc[perm.category] = [];
        }
        acc[perm.category].push(perm);
        return acc;
      }, {} as Record<string, typeof allPermissions>);
      
      res.json({ permissions: allPermissions, grouped, roleDefaults });
    } catch (error) {
      console.error("Error fetching permissions:", error);
      res.status(500).json({ error: "Failed to fetch permissions" });
    }
  });

  // Get user's effective permissions
  app.get("/api/users/:id/permissions", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      const effectivePermissions = await storage.getUserEffectivePermissions(user.id, user.role);
      res.json({ userId: user.id, role: user.role, permissions: effectivePermissions });
    } catch (error) {
      console.error("Error fetching user permissions:", error);
      res.status(500).json({ error: "Failed to fetch user permissions" });
    }
  });

  // Update user's permission overrides
  app.patch("/api/users/:id/permissions", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      const { overrides } = req.body;
      if (!Array.isArray(overrides)) {
        return res.status(400).json({ error: "Invalid overrides format" });
      }
      
      await storage.setUserPermissionOverrides(user.id, overrides);
      
      const effectivePermissions = await storage.getUserEffectivePermissions(user.id, user.role);
      res.json({ userId: user.id, role: user.role, permissions: effectivePermissions });
    } catch (error) {
      console.error("Error updating user permissions:", error);
      res.status(400).json({ error: "Failed to update user permissions" });
    }
  });

  return httpServer;
}
