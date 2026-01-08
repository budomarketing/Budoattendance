# Budo Attendance

## Overview

Budo Attendance is a martial arts school management platform designed to streamline operations including student management, class scheduling, attendance tracking, and multi-location support. The application follows a full-stack TypeScript architecture with a React frontend and Express backend, using PostgreSQL for data persistence.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight client-side routing)
- **State Management**: React Context (StoreProvider) combined with TanStack React Query for server state
- **UI Components**: Shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with custom theme configuration
- **Forms**: React Hook Form with Zod validation
- **Build Tool**: Vite

The frontend follows a pages-based architecture where each route maps to a page component under `client/src/pages/`. Shared components live in `client/src/components/` with UI primitives in the `ui/` subdirectory.

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Database ORM**: Drizzle ORM with PostgreSQL
- **API Design**: RESTful endpoints prefixed with `/api/`
- **Build Process**: esbuild for production bundling

The backend uses a storage layer pattern (`server/storage.ts`) that abstracts database operations, making it easy to swap implementations. Routes are registered in `server/routes.ts` and handle CRUD operations for students, classes, locations, attendance records, and integration settings.

### Data Storage
- **Database**: PostgreSQL
- **Schema Location**: `shared/schema.ts` (shared between frontend and backend)
- **Migrations**: Drizzle Kit with output to `./migrations`

Key entities include:
- Students (with belt rank, enrollment status, attendance tracking)
- Classes (scheduling, capacity, instructor assignment)
- Locations (multi-school support with country-based organization)
- Attendance Records (linking students to class sessions)
- Class Enrollments (many-to-many student-class relationships)
- Integration Settings (for third-party service configuration)
- Award Types (configurable awards with point values)
- Student Awards (records of points awarded to students)
- Award Settings (accumulation period configuration: weekly/monthly/quarterly/yearly)
- Programmes (fee structures with billing type: monthly/weekly/annual/one-time, amounts stored in pence/cents)
- Student Programmes (programme enrollments with GoCardless mandate/subscription IDs for payment tracking)

### Shared Code
The `shared/` directory contains code used by both frontend and backend:
- `schema.ts`: Drizzle table definitions and Zod validation schemas (using drizzle-zod)

### Build Configuration
- Development: Vite dev server on port 5000 with HMR
- Production: Vite builds frontend to `dist/public`, esbuild bundles server to `dist/index.cjs`
- The Express server serves static files in production and uses Vite middleware in development

## External Dependencies

### Database
- **PostgreSQL**: Primary database, connection via `DATABASE_URL` environment variable
- **Drizzle ORM**: Type-safe database queries with PostgreSQL dialect

### UI Framework
- **Radix UI**: Accessible component primitives (dialog, dropdown, tabs, etc.)
- **Shadcn/ui**: Pre-styled component library using Radix primitives
- **Tailwind CSS**: Utility-first styling with custom theme variables

### Form Handling
- **React Hook Form**: Form state management
- **Zod**: Schema validation (integrated via @hookform/resolvers and drizzle-zod)

### Data Fetching
- **TanStack React Query**: Server state management and caching

### Charts
- **Recharts**: Data visualization for dashboard analytics

### Session Management
- **connect-pg-simple**: PostgreSQL session store
- **express-session**: Session middleware support

### Fonts
- Google Fonts: Oswald (display) and Inter (body text)

## Role-Based Access Control (RBAC)

### Roles
- **owner**: Full access to all features including billing, belt rank management, and Owner Dashboard
- **manager**: Between owner and admin - includes leave approval, role renaming, grading, and schedule management
- **admin**: All access except billing and belt rank management
- **instructor**: Operational access (dashboard, students view, classes view, attendance, leaderboard, awards)
- **front_desk**: Check-in focused access (dashboard, students view, classes view, attendance, leaderboard, awards)
- **assistant**: Limited operational access
- **staff**: Basic access

### Implementation Files
- `shared/permissions.ts`: Permission types, role-permission mappings, helper functions
- `server/middleware/permissions.ts`: Express middleware for route protection (requirePermission, requireAnyPermission)
- `client/src/hooks/use-permissions.tsx`: React hook for UI permission checks (can, canAny, canAll)
- `client/src/components/protected-route.tsx`: Route-level access control component

### Security Features
- Role validation at login rejects users with invalid/missing roles
- Middleware fails closed (403) when role is undefined
- No fallback defaults - explicit role required
- All mutation and export routes are protected with appropriate permission guards

## Plan Control System

### Subscription Tiers
- **Starter (Attendance Only)**: Basic attendance logging, belt history, and dashboard
- **Pro (Progress & Grading)**: Belt requirements, workshop tracking, grading-ready flags, eligibility reports, progress bars
- **Elite (Retention & Insights)**: Missed class alerts, attendance trends, monthly reports, coaching flags, multi-programme tracking, OOS

### Implementation Files
- `shared/schema.ts`: app_settings table (global plan toggles) and tenant_settings.plan field
- `shared/planPermissions.ts`: Feature-to-plan mapping, plan helpers (isPlanEnabled, getEffectivePlan, hasFeature)
- `server/middleware/planGating.ts`: Express middleware (requirePlanFeature, requirePlan, attachPlanInfo)
- `client/src/hooks/use-plan-features.tsx`: React hook for checking plan features
- `client/src/components/feature-gate.tsx`: Component for UI feature gating
- `client/src/pages/plan-restricted.tsx`: Page shown when feature is locked

### Key Concepts
- **Global Plan Toggles**: Superadmins can enable/disable entire plan tiers from Master Dashboard → Plans tab
- **Per-Tenant Plans**: Each tenant has a plan field (defaults to elite) in tenant_settings
- **Effective Plan**: When a user's plan is disabled globally, they're downgraded to the highest available plan
- **Feature Gating**: Backend middleware and frontend components check effective plan before showing features

### API Routes
- `GET /api/plan-settings`: Returns global settings + user's effective plan (authenticated users)
- `GET /api/admin/app-settings`: Returns global plan settings (superadmin only)
- `PATCH /api/admin/app-settings`: Update global plan toggles (superadmin only)

## Student Portal

The Student Portal (formerly Parent Portal) provides parents and students with access to view progress, attendance, awards, announcements, and training assignments.

### Features
- **Overview**: Student profile, attendance summary, awards summary, recent announcements
- **Attendance**: Full attendance history with present/absent status
- **Awards**: Complete awards and points earned list
- **Announcements**: School announcements with priority indicators
- **Training**: Training assignments from the leadership programme with view/complete actions

### Routes
- Both `/student-portal` and `/parent-portal` routes are supported for backward compatibility
- Separate authentication from main app (uses parentToken in localStorage)

### API Routes
- `POST /api/parent-portal/login`: Parent authentication with email, password, and school ID
- `GET /api/parent-portal/children`: Get linked students' data (attendance, awards, belt ranks)
- `GET /api/parent-portal/announcements`: Get active school announcements
- `GET /api/parent-portal/school`: Get school profile information
- `GET /api/parent-portal/links`: Get external links for the portal
- `GET /api/parent-portal/training/:studentId`: Get training assignments for a student
- `POST /api/parent-portal/training/:assignmentId/viewed`: Mark training as viewed
- `POST /api/parent-portal/training/:assignmentId/completed`: Mark training as completed

### Implementation Files
- `client/src/pages/parent-portal.tsx`: Main Student Portal component with login and dashboard
- `server/routes.ts`: Parent portal API endpoints with token verification

## Student Cross-Training (Multiple Styles)

Students can train in multiple martial arts styles, each with their own belt progression.

### Features
- **Multiple Styles**: Assign students to multiple martial arts styles (e.g., Karate, Kickboxing)
- **Per-Style Belt Tracking**: Each style has its own belt system and current belt rank
- **Primary Style**: Designate one style as the student's primary discipline
- **Profile Display**: Styles and belts shown in student profile with visual belt colours

### Implementation Files
- `shared/schema.ts`: student_styles table definition
- `server/storage.ts`: CRUD methods for student styles
- `server/routes.ts`: API endpoints under /api/students/:studentId/styles
- `client/src/lib/api.ts`: studentStylesApi for frontend
- `client/src/pages/student-details.tsx`: Styles & Belts section in profile card

### API Routes
- `GET /api/students/:studentId/styles`: List all styles for a student
- `POST /api/students/:studentId/styles`: Add a style to a student
- `PATCH /api/students/:studentId/styles/:styleId`: Update student style
- `DELETE /api/students/:studentId/styles/:styleId`: Remove style from student
- `POST /api/students/:studentId/styles/:styleRecordId/primary`: Set as primary style

## Database Backups

Automated database backup system that exports PostgreSQL data to object storage.

### Features
- **Automated Hourly Backups**: Scheduler runs pg_dump every hour
- **Compressed Storage**: Backups are gzip compressed to save space
- **48-Hour Retention**: Old backups are automatically cleaned up
- **Object Storage**: Backups stored in `.private/backups/` directory
- **Super Admin Controls**: Manual trigger and backup listing endpoints

### Implementation Files
- `scripts/backup-database.ts`: Main backup script using pg_dump
- `server/backup-scheduler.ts`: Integrated hourly scheduler (runs in production only)

### API Routes (Super Admin only)
- `POST /api/admin/backup`: Trigger manual backup
- `GET /api/admin/backups`: List available backups

### Manual Commands
- Run single backup: `npx tsx scripts/backup-database.ts`
- Start scheduler: `npx tsx scripts/backup-scheduler.ts`

### Restore Procedure
1. Download backup file from object storage (`.private/backups/`)
2. Decompress: `gunzip backup-TIMESTAMP.sql.gz`
3. Restore: `psql $DATABASE_URL < backup-TIMESTAMP.sql`

## Owner Operating System

The Owner Operating System (OOS) provides school owners and managers with a centralised command centre for managing their martial arts school operations.

### Features
- **Unified Owner Dashboard**: Single page with 8 tabs consolidating all owner functionality
- **Role Labels**: Per-tenant customisation of role display names (e.g., "Coach" instead of "Instructor")
- **OOS Insights**: AI-generated priorities categorised as critical/important/growth/wins
- **Weekly Scorecard**: Health metrics for retention, progression, capacity, and risk
- **Playbooks**: Step-by-step guides for common management situations (full OOS mode only)

### Implementation Files
- `shared/schema.ts`: role_labels table for storing custom role display names per tenant
- `server/storage.ts`: getRoleLabels, upsertRoleLabel, seedRoleLabels methods
- `client/src/hooks/use-role-labels.tsx`: React hook for fetching and updating role labels with fallback to defaults
- `client/src/pages/owner-dashboard.tsx`: Unified Owner Dashboard with all tabs merged

### Key Entities
- **Role Labels**: Store custom display names for staff roles per school
  - roleKey: The underlying role identifier (owner, manager, admin, instructor, front_desk, assistant, staff)
  - displayName: The customised label shown in the UI
  - Unique per (userId, roleKey) combination

### API Routes
- `GET /api/schools/me/role-labels`: Returns all role labels for the current tenant (seeds defaults on first access)
- `PUT /api/schools/me/role-labels`: Bulk updates role labels (requires roles.rename permission, validates max 30 chars)
- `GET /api/oos/settings`: Returns OOS enabled status and level (lite/full)
- `GET /api/oos/insights`: Returns AI-generated insights for the school
- `GET /api/oos/scorecard`: Returns weekly scorecard with health metrics
- `GET /api/oos/playbooks`: Returns available playbooks (full OOS only)

### Dashboard Tabs
The unified Owner Dashboard provides these tabs:
- **Today**: Today's classes, staff off, pending leave requests, students ready to grade, coverage alerts
- **Focus**: AI-generated insights with snooze/resolve actions (OOS enabled)
- **Scorecard**: Weekly health metrics for retention, progression, capacity, risk (OOS enabled)
- **Staffing**: Staff overview, team directory, coverage alerts for unassigned classes
- **Students**: Active/inactive counts, grading candidates, links to belt promotions and reports
- **Health**: Business metrics - active students, attendance rate, new joins, leavers, retention
- **Playbooks**: Step-by-step guides with suggested messages (full OOS only)
- **Settings**: Role label customisation with character counter and preview