# Budo Attendance

## Overview

Budo Attendance is a martial arts school management platform designed to streamline operations across student management, class scheduling, attendance tracking, and multi-location support. Its primary purpose is to enhance efficiency for martial arts schools, improve student retention and progression, and provide strategic insights for business growth. Key capabilities include multi-style student tracking, advanced role-based access control, a dedicated student portal, and an Owner Operating System (OOS) for administrative and analytical needs. The platform aims to be a comprehensive solution for martial arts school administration, ultimately boosting overall business health and market potential.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

Budo Attendance is a full-stack TypeScript application built with a React frontend and an Express.js backend, utilizing PostgreSQL as its primary database managed by Drizzle ORM.

### Frontend
- **Framework**: React 18 with TypeScript
- **UI Components**: Shadcn/ui (built on Radix UI)
- **Styling**: Tailwind CSS
- **State Management**: React Context and TanStack React Query
- **Forms**: React Hook Form with Zod validation
- **Architecture**: Pages-based structure with shared and UI primitive components.

### Backend
- **Framework**: Express.js with TypeScript
- **Database ORM**: Drizzle ORM
- **API Design**: RESTful endpoints
- **Architecture**: Employs a storage layer for database abstraction and handles CRUD operations.

### Data Model
The PostgreSQL database schema supports core entities such as Students (with multi-style and belt progression), Classes, Locations, Attendance Records, Class Enrollments, Awards, and Programmes.

### Key Features and Design Patterns
- **Role-Based Access Control (RBAC)**: A robust system managing user permissions across various roles (owner, manager, admin).
- **Plan Control System**: Manages feature access based on subscription tiers (Starter, Pro, Elite, Network Owner).
- **Student Portal**: Provides students and parents access to attendance, awards, badges, leaderboard, and announcements. Both the Parent Portal (`parent-portal.tsx`) and the white-labeled School App (`school-app.tsx`) include an Awards page with Points History, Earned/Available Badges, and a School Leaderboard. Backend routes in `schoolAppRoutes.ts` serve award, badge, and leaderboard data for the School App.
- **Multi-Style & Instructor Support**: Allows students to be assigned to multiple martial arts styles with independent belt tracking.
- **Owner Operating System (OOS)**: A unified dashboard offering customizable role labels, AI-generated insights, scorecards, and a custom Form Builder for various administrative forms.
- **School Forms System**: Custom form builder with field types: text, textarea, number, select, radio, checkbox, date, section headers, images, and fillable tables (column headers + configurable rows). Forms are created by owners, sent to instructors, and submissions reviewed. Table answers stored as JSON arrays of row objects.
- **Grading/Graduation System**: Features a custom grading sheet builder with belt-dependent criteria, section headers, images, and fillable tables as layout elements. Grading sessions skip layout types from scoring calculations. Supports grading sessions with per-student scoring.
- **Prospects Management System**: Manages prospective students from lead generation to enrollment, including a Kanban board and trial booking.
- **Calendar Sync Integration**: Generates iCal feeds for class schedules and school events, supporting integration with popular calendar services.
- **School Calendar**: Interactive calendar view for managing and displaying school events and classes, supporting recurring events and drag-and-drop rescheduling.
- **Class Booking System**: Enables online session booking for students via the Student Portal, with programme-based eligibility and capacity management.
- **Finance Module**: Comprehensive financial tracking including income/expense logging, recurring transaction rules, multi-location support, and integration with payment providers. Features a Student Mapping system for transactions and an Auto-Categorisation engine for financial transactions, plus "Revenue at Risk" reporting.
- **Engagement Quality & Churn Risk Scoring**: Tracks student engagement and identifies churn risk using weighted factors.
- **GoHighLevel CRM Integration**: Configurable contact sync and appointment webhook integration to manage prospects.
- **Elite Business Intelligence**: Provides advanced financial analytics and metrics for Elite plan subscribers.
- **Budo Pulse Automation**: Automates communication for failed payments via webhooks to GoHighLevel CRM and generates follow-up tasks.
- **Payment Health Card**: Displays a student's payment and attendance health status on their profile.
- **Staff Assessments**: Template-based assessment system for evaluating staff/instructors with rating, text, yes/no, scale question types plus image and table layout elements. Images display inline (non-scoring); tables show column headers with fillable rows. Assessment responses use `ratingValue`, `textValue`, `booleanValue` fields matching the schema.
- **Franchise/Licensing System**: A hidden superadmin-managed system for creating franchise groups, managing sub-schools, and enabling white-label branding and network-level dashboards with KPIs, compliance tracking, and alerts. Network owners can view student profiles for any sub-school via `/api/hq/schools/:schoolUserId/students` and `/api/hq/schools/:schoolUserId/students/:studentId` endpoints. Includes bulk network actions (assign/remove/transfer schools) in the Master Dashboard Schools tab, scheduled daily HQ alert generation, franchise onboarding checklist (auto-calculated from real data, shown per-school in the Network tab), and side-by-side school comparison mode in the franchise dashboard Schools tab.
- **Bulk Student Delete**: Multi-select checkboxes in student list with "Delete Selected" bulk action bar, confirmation dialog, and `POST /api/students/bulk-delete` endpoint (deduped, capped at 200, reports failures). Selections auto-prune when filters change.
- **Class Enrollment Count**: `enrolled` field on classes is now derived dynamically from `classEnrollments` table (tenant-scoped) in `getClasses`/`getClass` — no longer relies on manually incremented counter, preventing drift.
- **Student Messages**: Direct messaging from student profile to the student's portal. Admins can compose messages (title + content) from the student details page via the "Send Message" button. Messages appear on the student app dashboard with unread indicators and mark-as-read on click. Data stored in `student_messages` table with routes at `/api/student-messages` (admin) and `/api/school-app/messages/:studentId` (student app).
- **Belt End Stripe Colours**: Belt ranks support a separate `endStripeColor` for end stripes (the small vertical bars), independent of the central stripe colour. Defaults to the centre stripe if not set. Stored in `belt_ranks.end_stripe_color`. UI: "End Stripe Colour" dropdown appears in the belt editor when end stripes > 0.
- **Multi-Tenant Branding System**: Customizable school branding with primary/accent colors, sidebar style (dark/light), logo upload, and school display name. CSS variables (`--primary-color`, `--accent-color`, `--brand-primary`, `--brand-accent`, `--button-primary`, `--button-primary-text`, `--sidebar-bg`, `--sidebar-text`, `--sidebar-muted`, `--sidebar-hover`, `--sidebar-active-bg`) are injected into `:root` via the reusable `applyBrandingToDOM()` function and `useBranding` hook (`client/src/hooks/use-branding.tsx`), initialized in `BrandingInitializer` wrapper in `App.tsx`. Sidebar (`layout.tsx`) dynamically switches between dark and light themes. Settings > Branding tab provides color pickers, sidebar style toggle, 8 preset themes, logo upload (via object storage presigned URLs), school display name input, live preview panel with auto-contrast text, "Undo Changes" and "Reset to Defaults" buttons. Schema fields: `school_profile.accent_color`, `school_profile.sidebar_style`. Backend: PATCH `/api/school-profile` accepts `schoolName`, `accentColor`, `sidebarStyle`, `logoUrl` with hex color validation (#RRGGBB).
- **Partner Businesses**: Admin-managed partner/sponsor businesses displayed in the student-facing School App. Each partner has a name, URL, description, and optional uploaded logo (stored in object storage). Managed in Settings > Student App tab. Controlled by the "partners" module toggle in enabled modules. Data stored in `partner_businesses` table with CRUD routes at `/api/partner-businesses` and student-facing route at `/api/school-app/partner-businesses`.
- **Plan Guide**: In-app guide page (`/plan-guide`) showing step-by-step instructions for each subscription plan, accessible from the sidebar.
- **Instructor App**: Mobile-first PWA at `/:slug/instructor/*` for instructors. Features: login (school-branded), invite accept (token-based), bottom-nav shell (Home, Classes, Students, Plans, More), one-tap attendance register, student search, lesson plans view. Auth uses HMAC-SHA256 signed token stored as `instructor_${slug}_token` in localStorage. Schema: `instructor_app_invites` table, `school_profile.instructor_app_enabled` field. API: `/api/instructor-app/*` endpoints. Admin invite management from Users page dropdown AND dedicated "Instructor App" tab in Settings. Settings tab includes: enable/disable toggle, app URL display with copy/open links, invite management (send/resend/revoke), and instructor users list. Per-instructor app access controls in Instructor Management page: App Status column with quick actions (send invite, copy link, resend, revoke) in instructor list table, and "Instructor App Access" card in edit dialog showing status, role, email, last invite/login dates with action buttons. Enable App Access dialog with role selector (Assistant/Instructor/Senior/Head/Admin Staff). Revoke deactivates instructor account. Endpoints: `GET /api/admin/instructors/:id/app-access-status`, `POST .../send-invite`, `POST .../resend-invite`, `GET .../invite-link`, `POST .../revoke-app-access` — all plan-gated with `instructor_portal` feature. Class plans support named sections (stored as JSON in `class_plans.sections` field) — admin builds structured plans with sections like "Warm Up", "Stretching", "Main Class Body", each with a name and content. Section editor supports add/remove/reorder with up/down arrows. Instructor app renders sections as numbered cards with header and body. Push to App feature: admin can push published plans to the instructor app via `POST /api/class-plans/:id/push` — sets `pushedAt`/`pushedBy` fields; instructor app sorts pushed plans first and shows animated "NEW" badge + blue highlight for plans pushed within 3 days. Separate manifest (`manifest-instructor.json`). Service worker v11.
- **Student Pulse AI — Suggested Messages (Phase 8)**: AI-assisted message personalisation. Owner generates / regenerates / edits / approves draft messages per insight; nothing is ever auto-sent. Tone (5: friendly_supportive, professional_direct, motivational, parent_focused, student_focused) configurable per school in AI Settings and overridable per message. Channel-aware: SMS (short), email (longer), internal_note (staff only), instructor_task. Template-based generator is the default; OpenAI (gpt-4o-mini) used only if `OPENAI_API_KEY` is set — dynamic import + try/catch fallback so missing key/module never breaks the app. Safety filter strips AI mentions (incl. standalone "AI"), risk/confidence scores, medical/guaranteed claims, and shaming/pressure phrases — applied to every channel including OpenAI output. Owner-only "Why this message" explanation stored in `messageExplanation` and stripped from API responses for non-owner roles. Full version history in `ai_message_versions` (regenerate snapshots prior body before overwrite); restore any prior version via "Use this version". Schema: `ai_settings.message_tone` + 7 new `ai_action_suggestions` columns (messageTone, messageChannel, aiGeneratedMessage, editedMessage, finalMessage, messageStatus, messageExplanation, messageGenerator). Routes: `POST /api/ai-pulse/suggestions/:id/generate-message|regenerate-message|edit-message|approve-message|reject-message`, `GET .../message-versions`. `GET /api/ai-pulse/suggestions` filters by status/channel/tone/insightType. Dashboard card "Suggested Messages Awaiting Approval" + new page at `/student-pulse-ai/suggested-messages`.
- **Master Dashboard (Superadmin)**: 6-tab structure — Dashboard (summary metrics), Schools (list + detail dialog with profile/entitlements/features/OOS/engagement), Plans (CRUD + feature assignment), Billing (access control with trial/unlimited/Budo Pulse/revoke + filters), Franchise (groups/branding), Admin (superadmin management). School Detail dialog shows per-school feature overrides (inherit/force-on/force-off) layered on top of plan defaults. `school_feature_overrides` table stores per-school overrides. `tenant_settings` has `isFree/freeReason/billingStatus/billingMode` fields. Budo Pulse access (`billingMode = 'budo_pulse'`) replaces "free account" terminology — provides full plan features with £0 billing, set/removed via Billing tab.

## External Dependencies

- **Database**: PostgreSQL
- **ORM**: Drizzle ORM
- **UI Libraries**: Radix UI, Shadcn/ui
- **Form Management**: React Hook Form
- **Validation**: Zod
- **Data Fetching**: TanStack React Query
- **Charting**: Recharts
- **Session Management**: connect-pg-simple, express-session
- **Payment Providers**: Stripe, GoCardless, SumUp
- **CRM**: GoHighLevel
- **Email**: Gmail SMTP via nodemailer (per-school-owner configuration in Student App Settings > Email Settings). Resend is used as a fallback when SMTP is not configured (uses `RESEND_API_KEY` and `RESEND_FROM_EMAIL` env vars from the Resend integration, sends from `training@trmartialart.com`). Each school owner can configure their own Gmail address + App Password in settings. SMTP password is stored in `school_profile.smtp_password` (plaintext) but never returned in API responses.