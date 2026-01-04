import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import connectPg from "connect-pg-simple";
import bcrypt from "bcryptjs";
import { authStorage } from "./storage";
import { isValidRole } from "@shared/permissions";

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
    secret: process.env.SESSION_SECRET || "budo-attendance-secret-key-change-in-production",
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

  passport.serializeUser((user: any, cb) => cb(null, { id: user.id }));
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
      const { email, password, firstName, lastName } = req.body;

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
    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) {
        return res.status(500).json({ message: "Authentication error" });
      }
      if (!user) {
        return res.status(401).json({ message: info?.message || "Invalid credentials" });
      }
      req.login(user, (loginErr) => {
        if (loginErr) {
          return res.status(500).json({ message: "Login failed" });
        }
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
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  return next();
};
