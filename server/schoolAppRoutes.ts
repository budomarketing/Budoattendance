import type { Express, Request, Response, NextFunction } from "express";
import { db } from "./db";
import { schoolProfile, appInvites, parents, parentStudents, students, classes, attendanceRecords, announcements, qrAttendanceSessions, awardTypes, studentAwards, badges, studentBadges, partnerBusinesses, studentMessages, trainingAssignments, trainingItems, leadershipDocuments, leadershipMembers } from "@shared/schema";
import { eq, and, desc, sql, gte } from "drizzle-orm";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { storage } from "./storage";

function generateToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

function verifySchoolAppToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorised" });
  }
  try {
    const decoded = JSON.parse(Buffer.from(authHeader.split(" ")[1], "base64").toString());
    if (!decoded.parentId || !decoded.schoolId) {
      return res.status(401).json({ message: "Invalid token" });
    }
    (req as any).appUser = decoded;
    next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}

export function registerSchoolAppRoutes(app: Express) {

  app.get("/api/schools/:slug/manifest.json", async (req, res) => {
    try {
      const { slug } = req.params;
      const [profile] = await db.select().from(schoolProfile)
        .where(eq(schoolProfile.slug, slug.toLowerCase()));
      if (!profile || !profile.appAccessEnabled) {
        return res.status(404).json({ message: "School not found" });
      }
      const manifest = {
        name: profile.schoolName || "Student App",
        short_name: (profile.schoolName || "Student").substring(0, 12),
        description: `${profile.schoolName} - Student & Parent App`,
        start_url: `/${slug}`,
        scope: `/${slug}`,
        display: "standalone",
        background_color: "#ffffff",
        theme_color: profile.primaryColor || "#dc2626",
        orientation: "any",
        icons: [
          {
            src: profile.logoUrl || "/assets/icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any"
          },
          {
            src: profile.logoUrl || "/assets/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any"
          },
          {
            src: profile.logoUrl || "/assets/icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "maskable"
          },
          {
            src: profile.logoUrl || "/assets/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable"
          }
        ],
        categories: ["education", "fitness"],
        lang: "en"
      };
      res.setHeader("Content-Type", "application/manifest+json");
      res.json(manifest);
    } catch (error) {
      res.status(500).json({ message: "Failed to generate manifest" });
    }
  });

  // ─── Public: Get school branding by slug ───
  app.get("/api/schools/:slug/branding", async (req, res) => {
    try {
      const { slug } = req.params;
      const [profile] = await db.select().from(schoolProfile)
        .where(eq(schoolProfile.slug, slug.toLowerCase()));
      if (!profile || !profile.appAccessEnabled) {
        return res.status(404).json({ message: "School not found" });
      }
      res.json({
        schoolName: profile.schoolName,
        logoUrl: profile.logoUrl,
        primaryColor: profile.primaryColor,
        secondaryColor: profile.secondaryColor,
        welcomeMessage: profile.welcomeMessage,
        enabledModules: (profile.enabledModules || "").split(",").filter(Boolean),
        slug: profile.slug,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch school branding" });
    }
  });

  // ─── Public: Validate invite token ───
  app.get("/api/invite/:token", async (req, res) => {
    try {
      const { token } = req.params;
      const [invite] = await db.select().from(appInvites)
        .where(eq(appInvites.token, token));
      if (!invite) {
        return res.status(404).json({ message: "Invite not found" });
      }
      if (invite.status !== "pending") {
        return res.status(400).json({ message: "Invite already used", status: invite.status });
      }
      if (new Date(invite.expiresAt) < new Date()) {
        return res.status(400).json({ message: "Invite has expired" });
      }
      const [profile] = await db.select().from(schoolProfile)
        .where(eq(schoolProfile.userId, invite.userId));
      if (!profile?.slug) {
        return res.status(404).json({ message: "School not configured" });
      }
      res.json({
        email: invite.email,
        firstName: invite.firstName,
        lastName: invite.lastName,
        role: invite.role,
        schoolSlug: profile.slug,
        schoolName: profile.schoolName,
        logoUrl: profile.logoUrl,
        primaryColor: profile.primaryColor,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to validate invite" });
    }
  });

  // ─── Public: Accept invite and create account ───
  app.post("/api/invite/:token/accept", async (req, res) => {
    try {
      const { token } = req.params;
      const { password, firstName, lastName } = req.body;
      if (!password || password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }
      const [invite] = await db.select().from(appInvites)
        .where(eq(appInvites.token, token));
      if (!invite) {
        return res.status(404).json({ message: "Invite not found" });
      }
      if (invite.status !== "pending") {
        return res.status(400).json({ message: "Invite already used" });
      }
      if (new Date(invite.expiresAt) < new Date()) {
        return res.status(400).json({ message: "Invite has expired" });
      }
      const schoolId = invite.userId;
      const hashedPassword = await bcrypt.hash(password, 10);
      const [existingParent] = await db.select().from(parents)
        .where(and(eq(parents.userId, schoolId), eq(parents.email, invite.email.toLowerCase())));
      let parentId: string;
      if (existingParent) {
        await db.update(parents).set({
          password: hashedPassword,
          firstName: firstName || invite.firstName || existingParent.firstName,
          lastName: lastName || invite.lastName || existingParent.lastName,
          status: "active",
        }).where(eq(parents.id, existingParent.id));
        parentId = existingParent.id;
      } else {
        const [newParent] = await db.insert(parents).values({
          userId: schoolId,
          email: invite.email.toLowerCase(),
          password: hashedPassword,
          firstName: firstName || invite.firstName || "",
          lastName: lastName || invite.lastName || "",
          status: "active",
        }).returning();
        parentId = newParent.id;
        if (invite.studentId) {
          const [existingLink] = await db.select().from(parentStudents)
            .where(and(
              eq(parentStudents.userId, schoolId),
              eq(parentStudents.parentId, parentId),
              eq(parentStudents.studentId, invite.studentId)
            ));
          if (!existingLink) {
            await db.insert(parentStudents).values({
              userId: schoolId,
              parentId,
              studentId: invite.studentId,
              relationship: invite.role === "parent" ? "parent" : "self",
            });
          }
        }
      }
      if (invite.studentId && existingParent) {
        const [existingLink] = await db.select().from(parentStudents)
          .where(and(
            eq(parentStudents.userId, schoolId),
            eq(parentStudents.parentId, parentId),
            eq(parentStudents.studentId, invite.studentId)
          ));
        if (!existingLink) {
          await db.insert(parentStudents).values({
            userId: schoolId,
            parentId,
            studentId: invite.studentId,
            relationship: invite.role === "parent" ? "parent" : "self",
          });
        }
      }
      await db.update(appInvites).set({
        status: "accepted",
        acceptedAt: new Date().toISOString(),
        parentId: parentId,
      }).where(eq(appInvites.id, invite.id));
      const [profile] = await db.select().from(schoolProfile)
        .where(eq(schoolProfile.userId, schoolId));
      const authToken = Buffer.from(JSON.stringify({ parentId, schoolId })).toString("base64");
      res.json({
        token: authToken,
        schoolSlug: profile?.slug,
        schoolName: profile?.schoolName,
      });
    } catch (error) {
      console.error("Error accepting invite:", error);
      res.status(500).json({ message: "Failed to accept invite" });
    }
  });

  // ─── Public: School-specific login ───
  app.post("/api/schools/:slug/login", async (req, res) => {
    try {
      const { slug } = req.params;
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ message: "Email and password required" });
      }
      const [profile] = await db.select().from(schoolProfile)
        .where(eq(schoolProfile.slug, slug.toLowerCase()));
      if (!profile || !profile.appAccessEnabled) {
        return res.status(404).json({ message: "School not found" });
      }
      const schoolId = profile.userId;
      const [parent] = await db.select().from(parents)
        .where(and(eq(parents.userId, schoolId), eq(parents.email, email.toLowerCase())));
      if (!parent) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      if (parent.status !== "active") {
        return res.status(403).json({ message: "Account is not active" });
      }
      const isValid = await bcrypt.compare(password, parent.password);
      if (!isValid) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      await db.update(parents).set({ lastLogin: new Date().toISOString() }).where(eq(parents.id, parent.id));
      const authToken = Buffer.from(JSON.stringify({ parentId: parent.id, schoolId })).toString("base64");
      res.json({
        token: authToken,
        user: {
          id: parent.id,
          email: parent.email,
          firstName: parent.firstName,
          lastName: parent.lastName,
        },
        school: {
          name: profile.schoolName,
          slug: profile.slug,
          logoUrl: profile.logoUrl,
          primaryColor: profile.primaryColor,
        },
      });
    } catch (error) {
      console.error("School login error:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  // ─── Authenticated: Student app data endpoints ───

  app.get("/api/school-app/me", verifySchoolAppToken, async (req, res) => {
    try {
      const { parentId, schoolId } = (req as any).appUser;
      const [parent] = await db.select().from(parents).where(eq(parents.id, parentId));
      if (!parent || parent.userId !== schoolId) {
        return res.status(401).json({ message: "Unauthorised" });
      }
      const linkedStudents = await db.select({
        studentId: parentStudents.studentId,
        relationship: parentStudents.relationship,
      }).from(parentStudents)
        .where(and(eq(parentStudents.userId, schoolId), eq(parentStudents.parentId, parentId)));
      const studentIds = linkedStudents.map(l => l.studentId);
      let studentData: any[] = [];
      if (studentIds.length > 0) {
        const allStudents = await db.select().from(students).where(sql`${students.id} IN (${sql.join(studentIds.map(id => sql`${id}`), sql`,`)})`);
        studentData = allStudents.map(s => ({
          id: s.id,
          firstName: s.firstName,
          lastName: s.lastName,
          rank: s.rank,
          beltColor: s.beltColor,
          attendanceRate: s.attendanceRate,
          lastAttendance: s.lastAttendance,
          photoUrl: s.photoUrl,
          status: s.status,
        }));
      }
      res.json({
        user: { id: parent.id, email: parent.email, firstName: parent.firstName, lastName: parent.lastName },
        students: studentData,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user data" });
    }
  });

  app.get("/api/school-app/dashboard", verifySchoolAppToken, async (req, res) => {
    try {
      const { parentId, schoolId } = (req as any).appUser;
      const linkedStudents = await db.select({ studentId: parentStudents.studentId })
        .from(parentStudents)
        .where(and(eq(parentStudents.userId, schoolId), eq(parentStudents.parentId, parentId)));
      const studentIds = linkedStudents.map(l => l.studentId);
      let myStudents: any[] = [];
      if (studentIds.length > 0) {
        myStudents = await db.select().from(students).where(sql`${students.id} IN (${sql.join(studentIds.map(id => sql`${id}`), sql`,`)})`);
      }
      const allClasses = await db.select().from(classes).where(eq(classes.userId, schoolId));
      const recentDate = new Date();
      recentDate.setDate(recentDate.getDate() - 30);
      const recentAttendance = await db.select().from(attendanceRecords)
        .where(and(
          eq(attendanceRecords.userId, schoolId),
          gte(attendanceRecords.date, recentDate.toISOString().split("T")[0])
        ));
      const myAttendance = recentAttendance.filter(a => studentIds.includes(a.studentId));
      res.json({
        students: myStudents.map(s => ({
          id: s.id, firstName: s.firstName, lastName: s.lastName,
          rank: s.rank, beltColor: s.beltColor, attendanceRate: s.attendanceRate,
          lastAttendance: s.lastAttendance, photoUrl: s.photoUrl,
        })),
        recentAttendance: myAttendance.map(a => ({
          id: a.id, studentId: a.studentId, classId: a.classId, date: a.date, status: a.status,
        })),
        classCount: allClasses.length,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch dashboard" });
    }
  });

  app.get("/api/school-app/attendance", verifySchoolAppToken, async (req, res) => {
    try {
      const { parentId, schoolId } = (req as any).appUser;
      const linked = await db.select({ studentId: parentStudents.studentId })
        .from(parentStudents)
        .where(and(eq(parentStudents.userId, schoolId), eq(parentStudents.parentId, parentId)));
      const studentIds = linked.map(l => l.studentId);
      const records = await db.select().from(attendanceRecords)
        .where(eq(attendanceRecords.userId, schoolId))
        .orderBy(desc(attendanceRecords.date));
      const myRecords = records.filter(r => studentIds.includes(r.studentId));
      const allClasses = await db.select().from(classes).where(eq(classes.userId, schoolId));
      const classMap = Object.fromEntries(allClasses.map(c => [c.id, c.name]));
      res.json(myRecords.map(r => ({
        id: r.id, studentId: r.studentId, classId: r.classId,
        className: classMap[r.classId] || "Unknown",
        date: r.date, status: r.status,
      })));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch attendance" });
    }
  });

  app.get("/api/school-app/timetable", verifySchoolAppToken, async (req, res) => {
    try {
      const { schoolId } = (req as any).appUser;
      const allClasses = await db.select().from(classes).where(eq(classes.userId, schoolId));
      res.json(allClasses.map(c => ({
        id: c.id, name: c.name, day: c.day, time: c.time,
        duration: c.duration, instructor: c.instructor,
        location: c.location, level: c.level,
      })));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch timetable" });
    }
  });

  app.get("/api/school-app/announcements", verifySchoolAppToken, async (req, res) => {
    try {
      const { schoolId } = (req as any).appUser;
      const allAnnouncements = await db.select().from(announcements)
        .where(and(
          eq(announcements.userId, schoolId),
          eq(announcements.isPublished, 1)
        ))
        .orderBy(desc(announcements.createdAt));
      res.json(allAnnouncements.slice(0, 20).map(a => ({
        id: a.id, title: a.title, content: a.content,
        priority: a.priority, createdAt: a.createdAt,
      })));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch announcements" });
    }
  });

  app.post("/api/school-app/qr-checkin/:studentId", verifySchoolAppToken, async (req, res) => {
    try {
      const { parentId, schoolId } = (req as any).appUser;
      const { studentId } = req.params;
      const { token, type } = req.body;

      if (!token || !type) {
        return res.status(400).json({ message: "Token and type are required" });
      }

      const linked = await db.select({ studentId: parentStudents.studentId })
        .from(parentStudents)
        .where(and(eq(parentStudents.userId, schoolId), eq(parentStudents.parentId, parentId)));
      const hasAccess = linked.some(l => l.studentId === studentId);
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }

      const [student] = await db.select().from(students)
        .where(and(eq(students.userId, schoolId), eq(students.id, studentId)));
      if (!student) {
        return res.status(404).json({ message: "Student not found" });
      }

      let classId: string;
      let className: string;
      let date: string;
      let instructor: string | null = null;

      if (type === "permanent") {
        const cls = await storage.getClassByPermanentQrToken(token);
        if (!cls) {
          return res.status(404).json({ message: "Invalid QR code" });
        }
        if (cls.userId !== schoolId) {
          return res.status(403).json({ message: "This QR code belongs to a different school" });
        }
        classId = cls.id;
        className = cls.name;
        date = new Date().toISOString().split('T')[0];
        instructor = cls.instructor;
      } else if (type === "session") {
        const session = await storage.getQrSessionByToken(token);
        if (!session) {
          return res.status(404).json({ message: "Invalid or expired QR code" });
        }
        if (session.userId !== schoolId) {
          return res.status(403).json({ message: "This QR code belongs to a different school" });
        }
        if (session.status !== "active") {
          return res.status(400).json({ message: "This QR code is no longer active" });
        }
        if (new Date(session.expiresAt) < new Date()) {
          return res.status(400).json({ message: "This QR code has expired" });
        }
        const cls = await storage.getClass(session.userId, session.classId);
        classId = session.classId;
        className = cls?.name || "Unknown Class";
        date = session.date;
        instructor = cls?.instructor || null;
      } else {
        return res.status(400).json({ message: "Invalid QR code type" });
      }

      const hasExisting = await storage.hasAttendanceRecord(schoolId, classId, studentId, date);
      if (hasExisting) {
        return res.status(400).json({ message: "Already checked in for this class today" });
      }

      await storage.createAttendance(schoolId, {
        studentId,
        classId,
        className,
        date,
        status: "present",
        instructor,
      });

      res.json({
        success: true,
        message: `${student.firstName} is checked in to ${className}!`,
        className,
      });
    } catch (error) {
      console.error("School app QR check-in error:", error);
      res.status(500).json({ message: "Check-in failed. Please try again." });
    }
  });

  app.get("/api/school-app/awards/:studentId", verifySchoolAppToken, async (req, res) => {
    try {
      const { parentId, schoolId } = (req as any).appUser;
      const { studentId } = req.params;
      const linked = await db.select({ studentId: parentStudents.studentId })
        .from(parentStudents)
        .where(and(eq(parentStudents.userId, schoolId), eq(parentStudents.parentId, parentId)));
      if (!linked.some(l => l.studentId === studentId)) {
        return res.status(403).json({ message: "Access denied" });
      }
      const awards = await db.select({
        id: studentAwards.id,
        pointsAwarded: studentAwards.pointsAwarded,
        awardedAt: studentAwards.awardedAt,
        note: studentAwards.note,
        awardTypeName: awardTypes.name,
      }).from(studentAwards)
        .innerJoin(awardTypes, eq(studentAwards.awardTypeId, awardTypes.id))
        .where(and(eq(studentAwards.userId, schoolId), eq(studentAwards.studentId, studentId)))
        .orderBy(desc(studentAwards.awardedAt));
      res.json(awards);
    } catch (error) {
      console.error("School app awards error:", error);
      res.status(500).json({ message: "Failed to fetch awards" });
    }
  });

  app.get("/api/school-app/badges/:studentId", verifySchoolAppToken, async (req, res) => {
    try {
      const { parentId, schoolId } = (req as any).appUser;
      const { studentId } = req.params;
      const linked = await db.select({ studentId: parentStudents.studentId })
        .from(parentStudents)
        .where(and(eq(parentStudents.userId, schoolId), eq(parentStudents.parentId, parentId)));
      if (!linked.some(l => l.studentId === studentId)) {
        return res.status(403).json({ message: "Access denied" });
      }
      const studentBadgesList = await storage.getStudentBadges(schoolId, studentId);
      const allBadges = await storage.getBadges(schoolId);
      const enriched = studentBadgesList.map(sb => {
        const b = allBadges.find(badge => badge.id === sb.badgeId);
        return {
          ...sb,
          badgeName: (sb as any).badgeName || b?.name || "Unnamed Badge",
          iconName: b?.iconName || "award",
          iconColor: b?.iconColor || "#FFD700",
          badgeType: b?.badgeType || "achievement",
          description: b?.description || "",
          pointsValue: b?.pointsValue || 0,
        };
      });
      res.json(enriched);
    } catch (error) {
      console.error("School app badges error:", error);
      res.status(500).json({ message: "Failed to fetch badges" });
    }
  });

  app.get("/api/school-app/available-badges/:studentId", verifySchoolAppToken, async (req, res) => {
    try {
      const { parentId, schoolId } = (req as any).appUser;
      const { studentId } = req.params;
      const linked = await db.select({ studentId: parentStudents.studentId })
        .from(parentStudents)
        .where(and(eq(parentStudents.userId, schoolId), eq(parentStudents.parentId, parentId)));
      if (!linked.some(l => l.studentId === studentId)) {
        return res.status(403).json({ message: "Access denied" });
      }
      const allBadges = await storage.getBadges(schoolId);
      const studentBadgesList = await storage.getStudentBadges(schoolId, studentId);
      const earnedIds = studentBadgesList.map(sb => sb.badgeId);
      const result = allBadges
        .filter(b => b.isActive === 1)
        .map(badge => ({
          ...badge,
          earned: earnedIds.includes(badge.id),
          earnedAt: studentBadgesList.find(sb => sb.badgeId === badge.id)?.earnedAt,
        }));
      res.json(result);
    } catch (error) {
      console.error("School app available badges error:", error);
      res.status(500).json({ message: "Failed to fetch available badges" });
    }
  });

  app.get("/api/school-app/leaderboard", verifySchoolAppToken, async (req, res) => {
    try {
      const { parentId, schoolId } = (req as any).appUser;
      const linked = await db.select({ studentId: parentStudents.studentId })
        .from(parentStudents)
        .where(and(eq(parentStudents.userId, schoolId), eq(parentStudents.parentId, parentId)));
      const myStudentIds = linked.map(l => l.studentId);
      const limit = parseInt(req.query.limit as string) || 20;
      const fullLeaderboard = await storage.getLeaderboard(schoolId, 1000);
      const ranked = fullLeaderboard.map((entry, index) => ({
        ...entry,
        rank: index + 1,
        isCurrentStudent: myStudentIds.includes(entry.studentId),
      }));
      let result = ranked.slice(0, limit);
      const myEntries = ranked.filter(e => myStudentIds.includes(e.studentId) && !result.some(r => r.studentId === e.studentId));
      result = [...result, ...myEntries];
      res.json(result);
    } catch (error) {
      console.error("School app leaderboard error:", error);
      res.status(500).json({ message: "Failed to fetch leaderboard" });
    }
  });

  app.get("/api/school-app/messages/:studentId", verifySchoolAppToken, async (req, res) => {
    try {
      const { parentId, schoolId } = (req as any).appUser;
      const { studentId } = req.params;
      const linked = await db.select({ studentId: parentStudents.studentId })
        .from(parentStudents)
        .where(and(eq(parentStudents.userId, schoolId), eq(parentStudents.parentId, parentId)));
      const hasAccess = linked.some(l => l.studentId === studentId);
      if (!hasAccess) return res.status(403).json({ message: "Access denied" });
      const msgs = await db.select().from(studentMessages)
        .where(and(eq(studentMessages.userId, schoolId), eq(studentMessages.studentId, studentId)))
        .orderBy(desc(studentMessages.createdAt));
      res.json(msgs);
    } catch (error) {
      console.error("School app messages error:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  app.patch("/api/school-app/messages/:messageId/read", verifySchoolAppToken, async (req, res) => {
    try {
      const { schoolId } = (req as any).appUser;
      await db.update(studentMessages)
        .set({ isRead: 1 })
        .where(and(eq(studentMessages.id, req.params.messageId), eq(studentMessages.userId, schoolId)));
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to mark message as read" });
    }
  });

  app.get("/api/school-app/partner-businesses", verifySchoolAppToken, async (req, res) => {
    try {
      const { schoolId } = (req as any).appUser;
      const partners = await db.select().from(partnerBusinesses)
        .where(and(eq(partnerBusinesses.userId, schoolId), eq(partnerBusinesses.isActive, 1)))
        .orderBy(partnerBusinesses.sortOrder);
      res.json(partners);
    } catch (error) {
      console.error("School app partner businesses error:", error);
      res.status(500).json({ message: "Failed to fetch partner businesses" });
    }
  });

  app.get("/api/school-app/training/:studentId", verifySchoolAppToken, async (req, res) => {
    try {
      const { schoolId } = (req as any).appUser;
      const { studentId } = req.params;
      const assignments = await db.select().from(trainingAssignments)
        .where(and(
          eq(trainingAssignments.userId, schoolId),
          eq(trainingAssignments.studentId, studentId),
        ))
        .orderBy(desc(trainingAssignments.assignedAt));
      const items = await db.select().from(trainingItems)
        .where(eq(trainingItems.userId, schoolId));
      const docs = await db.select().from(leadershipDocuments)
        .where(and(eq(leadershipDocuments.userId, schoolId), eq(leadershipDocuments.isActive, 1)));
      const membership = await db.select().from(leadershipMembers)
        .where(and(
          eq(leadershipMembers.userId, schoolId),
          eq(leadershipMembers.studentId, studentId),
          eq(leadershipMembers.status, "active"),
        ));
      const result = assignments.map(a => ({
        id: a.id,
        title: a.customTitle || items.find(i => i.id === a.trainingItemId)?.title || "Training",
        status: a.status,
        customMessage: a.customMessage,
        dueDate: a.dueDate,
        assignedAt: a.assignedAt,
        completedAt: a.completedAt,
      }));
      res.json({
        isLeadershipMember: membership.length > 0,
        assignments: result,
        documents: docs.map(d => ({
          id: d.id,
          title: d.title,
          description: d.description,
          fileType: d.fileType,
          fileName: d.fileName,
        })),
      });
    } catch (error) {
      console.error("School app training error:", error);
      res.status(500).json({ message: "Failed to fetch training data" });
    }
  });

  app.get("/api/school-app/training-document/:docId/download", async (req, res) => {
    try {
      let schoolId: string;
      const authHeader = req.headers.authorization;
      const queryToken = req.query.token as string;
      const rawToken = authHeader?.startsWith("Bearer ") ? authHeader.split(" ")[1] : queryToken;
      if (!rawToken) return res.status(401).json({ message: "Unauthorised" });
      try {
        const decoded = JSON.parse(Buffer.from(rawToken, "base64").toString());
        if (!decoded.parentId || !decoded.schoolId) return res.status(401).json({ message: "Invalid token" });
        schoolId = decoded.schoolId;
      } catch { return res.status(401).json({ message: "Invalid token" }); }
      const { docId } = req.params;
      const [doc] = await db.select().from(leadershipDocuments)
        .where(and(eq(leadershipDocuments.id, docId), eq(leadershipDocuments.userId, schoolId)));
      if (!doc) {
        return res.status(404).json({ message: "Document not found" });
      }
      const { objectStorageClient, ObjectStorageService, ObjectNotFoundError } = await import('./replit_integrations/object_storage/objectStorage');
      const objectService = new ObjectStorageService();
      try {
        const normalizedPath = objectService.normalizeObjectEntityPath(doc.filePath);
        let file;
        if (normalizedPath.startsWith('/objects/')) {
          file = await objectService.getObjectEntityFile(normalizedPath);
        } else {
          const bucket = objectStorageClient.bucket(process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID!);
          const objectPath = normalizedPath.startsWith('/') ? normalizedPath.slice(1) : normalizedPath;
          file = bucket.file(objectPath);
          const [exists] = await file.exists();
          if (!exists) {
            throw new ObjectNotFoundError();
          }
        }
        res.setHeader('Content-Disposition', `inline; filename="${doc.fileName}"`);
        if (doc.mimeType) {
          res.setHeader('Content-Type', doc.mimeType);
        }
        await objectService.downloadObject(file, res);
      } catch (err) {
        if (err instanceof ObjectNotFoundError) {
          return res.status(404).json({ message: "File not found in storage" });
        }
        throw err;
      }
    } catch (error) {
      console.error("School app document download error:", error);
      res.status(500).json({ message: "Failed to download document" });
    }
  });
}
