import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import connectPg from "connect-pg-simple";
import bcrypt from "bcryptjs";
import { authStorage } from "./storage";
import { isValidRole } from "@shared/permissions";
import { sendPasswordResetEmail, sendSignupNotificationEmail } from "../../email";
import { db } from "../../db";
import { schoolProfile } from "@shared/schema";
import { eq } from "drizzle-orm";
import { storage } from "../../storage";
import { trackEvent, EVENT_TYPES } from "../../trackEvent";

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  return session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: sessionTtl,
    },
  });
}

export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(
      { usernameField: "email", passwordField: "password" },
      async (email, password, done) => {
        try {
          const user = await authStorage.getUserByEmail(email);
          if (!user) {
            return done(null, false, { message: "Invalid email or password" });
          }

          const isValid = await bcrypt.compare(password, user.password);
          if (!isValid) {
            return done(null, false, { message: "Invalid email or password" });
          }

          if (!isValidRole(user.role)) {
            return done(null, false, { message: "Account has invalid role configuration" });
          }

          // Check if user (or their owner) is suspended
          if (user.status === 'suspended') {
            return done(null, false, { message: "Your account has been suspended. Please contact support." });
          }

          // For staff, check if their owner is suspended
          if (user.ownerId) {
            const owner = await authStorage.getUser(user.ownerId);
            if (owner?.status === 'suspended') {
              return done(null, false, { message: "This school's account has been suspended. Please contact support." });
            }
          }

          return done(null, {
            claims: { sub: user.id },
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
            ownerId: user.ownerId, // For staff, this links to the owner whose data they can access
            isSuperadmin: user.isSuperadmin,
          });
        } catch (error) {
          return done(error);
        }
      }
    )
  );

  passport.serializeUser((user: any, cb) => {
    cb(null, { id: user.id });
  });
  passport.deserializeUser(async (session: any, cb) => {
    try {
      // Always fetch fresh user data to ensure ownerId is current
      const user = await authStorage.getUser(session.id);
      if (!user) {
        return cb(null, false);
      }
      
      // Check if user is suspended (force logout)
      if (user.status === 'suspended') {
        return cb(null, false);
      }
      
      // Check if owner is suspended (for staff)
      if (user.ownerId) {
        const owner = await authStorage.getUser(user.ownerId);
        if (owner?.status === 'suspended') {
          return cb(null, false);
        }
      }
      
      cb(null, {
        claims: { sub: user.id },
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        ownerId: user.ownerId,
        isSuperadmin: user.isSuperadmin,
      });
    } catch (error) {
      cb(error);
    }
  });

  // Registration endpoint - only for new school owners
  // Staff accounts must be created through the staff management workflow
  app.post("/api/register", async (req, res) => {
    try {
      const { email, password, firstName, lastName, plan, freeTrial } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required" });
      }

      const existingUser = await authStorage.getUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ message: "Email already registered" });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      // New registrations are always owners (school owners creating their account)
      const user = await authStorage.createUser({
        email,
        password: hashedPassword,
        firstName: firstName || null,
        lastName: lastName || null,
        role: 'owner', // Force owner role for self-registration
      });

      if (!isValidRole(user.role)) {
        return res.status(500).json({ message: "Account role configuration error" });
      }

      // Validate and create tenant settings with selected plan
      const validPlans = ["starter", "pro", "elite"];
      const selectedPlan = validPlans.includes(plan) ? plan : "starter";
      const today = new Date();
      const settingsData: any = {
        plan: selectedPlan,
        accessStatus: "active",
        accessStartAt: today.toISOString().split('T')[0],
      };
      // Free trial is only available on the Elite plan
      if (freeTrial && selectedPlan === "elite") {
        const trialEnd = new Date(today);
        trialEnd.setDate(trialEnd.getDate() + 14);
        settingsData.accessMode = "trial";
        settingsData.accessExpiresAt = trialEnd.toISOString().split('T')[0];
      } else {
        settingsData.accessMode = "subscription";
      }
      try {
        await storage.createOrUpdateTenantSettings(user.id, settingsData);
      } catch (settingsError) {
        console.error("Failed to create tenant settings:", settingsError);
      }

      // Send signup notification email (non-blocking)
      sendSignupNotificationEmail(
        email,
        firstName || "",
        lastName || "",
        selectedPlan,
      ).catch(err => console.error("Failed to send signup notification:", err));

      req.login(
        {
          claims: { sub: user.id },
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
        },
        (err) => {
          if (err) {
            return res.status(500).json({ message: "Login failed after registration" });
          }
          res.json({
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
          });
        }
      );
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ message: "Registration failed" });
    }
  });

  app.post("/api/login", (req, res, next) => {
    console.log("[login] Login attempt for email:", req.body?.email);
    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) {
        console.error("[login] Authentication error:", err);
        return res.status(500).json({ message: "Authentication error" });
      }
      if (!user) {
        console.log("[login] No user found, info:", info);
        return res.status(401).json({ message: info?.message || "Invalid credentials" });
      }
      console.log("[login] User found:", user.id, user.email);
      req.login(user, async (loginErr) => {
        if (loginErr) {
          console.error("[login] Login error:", loginErr);
          return res.status(500).json({ message: "Login failed" });
        }
        console.log("[login] Login successful for:", user.email, "Session ID:", req.sessionID);
        try {
          await authStorage.updateLastLogin(user.id);
        } catch (e) {
          console.error("[login] Failed to update last login:", e);
        }
        try { await trackEvent(user.ownerId || user.id, user.id, EVENT_TYPES.LOGIN); } catch {}
        res.json({
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
        });
      });
    })(req, res, next);
  });

  app.post("/api/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        return res.status(500).json({ message: "Logout failed" });
      }
      res.json({ message: "Logged out successfully" });
    });
  });

  app.get("/api/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        return res.status(500).json({ message: "Logout failed" });
      }
      res.redirect("/login");
    });
  });

  // Request password reset
  app.post("/api/forgot-password", async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }
      
      const user = await authStorage.getUserByEmail(email);
      
      // Always return success to prevent email enumeration
      if (!user) {
        return res.json({ message: "If an account with that email exists, a reset link has been sent." });
      }
      
      // Create reset token
      const token = await authStorage.createPasswordResetToken(user.id);
      
      // Build reset URL
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const resetUrl = `${baseUrl}/reset-password?token=${token}`;
      
      const [userProfile] = await db.select().from(schoolProfile).where(eq(schoolProfile.userId, user.ownerId || user.id));
      const emailSent = await sendPasswordResetEmail(
        user.email,
        user.firstName,
        token,
        resetUrl,
        userProfile ? { smtpEmail: userProfile.smtpEmail || '', smtpPassword: userProfile.smtpPassword || '' } : null
      );
      
      if (!emailSent) {
        console.error('Failed to send password reset email to:', email);
        return res.status(500).json({ 
          message: "We couldn't send the reset email. Please contact your system administrator for a manual password reset.",
          resetUrl
        });
      }
      
      res.json({ message: "If an account with that email exists, a reset link has been sent." });
    } catch (error) {
      console.error("Password reset request error:", error);
      res.status(500).json({ message: "Failed to process password reset request" });
    }
  });

  // Reset password with token
  app.post("/api/reset-password", async (req, res) => {
    try {
      const { token, password } = req.body;
      
      if (!token || !password) {
        return res.status(400).json({ message: "Token and password are required" });
      }
      
      if (password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }
      
      // Validate token
      const resetToken = await authStorage.getValidPasswordResetToken(token);
      
      if (!resetToken) {
        return res.status(400).json({ message: "Invalid or expired reset link. Please request a new one." });
      }
      
      // Hash new password and update
      const hashedPassword = await bcrypt.hash(password, 10);
      await authStorage.updateUserPassword(resetToken.userId, hashedPassword);
      
      // Mark token as used
      await authStorage.markTokenAsUsed(token);
      
      res.json({ message: "Password has been reset successfully. You can now log in with your new password." });
    } catch (error) {
      console.error("Password reset error:", error);
      res.status(500).json({ message: "Failed to reset password" });
    }
  });

  // Validate reset token (for checking if token is valid before showing reset form)
  app.get("/api/validate-reset-token", async (req, res) => {
    try {
      const token = req.query.token as string;
      
      if (!token) {
        return res.status(400).json({ valid: false, message: "Token is required" });
      }
      
      const resetToken = await authStorage.getValidPasswordResetToken(token);
      
      if (!resetToken) {
        return res.json({ valid: false, message: "Invalid or expired reset link" });
      }
      
      res.json({ valid: true });
    } catch (error) {
      console.error("Token validation error:", error);
      res.status(500).json({ valid: false, message: "Failed to validate token" });
    }
  });
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  return next();
};
