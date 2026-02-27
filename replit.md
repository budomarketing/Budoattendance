# Budo Attendance

## Overview

Budo Attendance is a martial arts school management platform designed to streamline operations including student management, class scheduling, attendance tracking, and multi-location support. The platform aims to provide a comprehensive solution for martial arts schools to manage their students, classes, and administrative tasks efficiently, thereby improving student retention, progression, and overall business health. Key capabilities include multi-style student tracking, advanced role-based access control, a student portal, and an Owner Operating System (OOS) for strategic insights.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Core Technologies
The application is a full-stack TypeScript application utilizing React for the frontend and Express.js for the backend. PostgreSQL serves as the primary data store, with Drizzle ORM managing database interactions.

### Frontend
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter
- **State Management**: React Context and TanStack React Query
- **UI Components**: Shadcn/ui (built on Radix UI)
- **Styling**: Tailwind CSS
- **Forms**: React Hook Form with Zod validation
- **Build Tool**: Vite
- **Architecture**: Pages-based structure with shared and UI primitive components.

### Backend
- **Framework**: Express.js with TypeScript
- **Database ORM**: Drizzle ORM
- **API Design**: RESTful endpoints
- **Build Process**: esbuild
- **Architecture**: Employs a storage layer for database abstraction and handles CRUD operations for various entities.

### Data Model
The PostgreSQL database stores key entities such as Students (with multi-style and belt progression), Classes, Locations, Attendance Records, Class Enrollments, Integration Settings, Award Types, Student Awards, Award Settings, Programmes (with flexible billing), and Student Programmes. A shared schema (`shared/schema.ts`) ensures consistency between frontend and backend.

### Shared Code
The `shared/` directory contains common definitions like Drizzle table schemas and Zod validation schemas.

### Key Features and Design Patterns
- **Role-Based Access Control (RBAC)**: Comprehensive system with `owner`, `manager`, `admin`, `instructor`, `front_desk`, `assistant`, and `staff` roles. Permissions are defined in `shared/permissions.ts` and enforced via Express middleware and React hooks.
- **Plan Control System**: Manages feature access based on subscription tiers (Starter, Pro, Elite). Features are gated at both the backend (middleware) and frontend (hooks/components), with global and per-tenant plan settings. Includes a comprehensive feature catalogue with 51 features across 10 categories (core, students, classes, progression, insights, gamification, leadership, staff, training, portals, admin). Features sync automatically on server startup via `syncFeaturesCatalog()`.
- **Student Portal**: Provides students/parents access to attendance, awards, announcements, and training assignments with separate authentication.
- **Multi-Style & Instructor Support**: Students can be assigned to multiple martial arts styles, each with independent belt tracking, and can have multiple instructors, potentially linked to specific styles.
- **Owner Operating System (OOS)**: A unified dashboard for school owners, featuring customisable role labels, AI-generated insights, weekly scorecards, and playbooks.
- **Grading/Graduation System**: Custom grading sheet builder with belt-dependent criteria, multiple scoring types (pass/fail, numeric scales, multiple choice), grading sessions for testing students with auto-save scoring. Sessions support style and belt system selection to filter students and target belts, instructor assignment, and session locking (add/remove students disabled when not in draft). Located under Grading/Testing nav menu. Tables: `grading_templates`, `grading_template_criteria`, `grading_sessions`, `grading_session_students`, `grading_scores`.
- **Prospects Management System**: Full pipeline for managing prospective students from initial enquiry through trial classes to membership conversion. Features include: pipeline kanban board with configurable stages (NEW_LEAD → CONTACTED → TRIAL_BOOKED → TRIAL_ATTENDED → FOLLOW_UP → ENROLLED/LOST), prospect inbox with search/filter, trial booking management, prospect-to-student conversion, and KPI dashboard (show rate, join rate, source breakdown). Permissions: `prospects.view`, `prospects.manage`. Tables: `prospects`, `pipeline_stages`, `trial_types`, `trial_bookings`, `prospect_outcomes`. Students table extended with `converted_from_prospect_id`. **Trial-to-Attendance Integration**: When a prospect has a trial booking for a class, they automatically appear in the attendance dialog for that class on the booked date, shown with a purple "Trial" badge. Marking a trial prospect as present auto-updates their pipeline stage to TRIAL_ATTENDED. Attendance records support `isTrial` and `prospectId` fields. API: GET `/api/trial-bookings/class/:classId/date/:date`.
- **Calendar Sync Integration**: iCal feed generation for class schedules. Users generate a unique calendar token via Settings > Integrations, producing a subscribable ICS URL. Supports one-click subscribe for Google Calendar, Outlook, and Apple Calendar. Feed generates floating-time events (timezone-agnostic) for 8 weeks ahead. Token can be regenerated or disabled. Suspended accounts are blocked from feed access. Users table extended with `calendar_token`.
- **Account Security**: Settings > Security tab provides functional password change (current + new + confirm) and login email change (new email + password confirmation). API endpoints: POST `/api/account/change-password`, POST `/api/account/change-email`.
- **School Calendar**: Interactive calendar view for all school events and classes. Features month and week views, colour-coded event types (blue for classes, amber for grading sessions, custom colours for custom events), day-click detail panels with full event info. Handles both weekly recurring and one-off classes. Navigation syncs between month and week views. **Custom event management**: click-to-add events on any day (double-click), edit/delete custom events, drag-and-drop rescheduling, multiple event types (custom, holiday, closure, staff holiday, seminar, competition, other), colour picker, all-day vs timed events, multi-day event support. Permission-gated: `classes.view` to see, `classes.manage` to add/edit/delete/drag events. Tables: `calendar_events`. Route: `/school-calendar`.
- **Class Booking System**: Online session booking for parents via Student Portal. Features include: programme-based eligibility, capacity management, configurable booking/cancellation windows, waitlist with auto-promotion, session instance generation per class day, admin roster view, and booking settings per class. Admin page at `/class-bookings` with sessions/roster and settings tabs. Parent portal has a Bookings tab with browse-sessions and my-bookings views. Tables: `class_booking_settings`, `class_session_instances`, `class_bookings`, `class_waitlist`, `booking_forms`, `booking_form_versions`, `booking_form_responses`. Permissions: `classes.manage` (admin), parent portal uses `verifyParentToken`.
- **Finance Module**: Comprehensive financial tracking for martial arts schools. Features include: income/expense transaction logging with categories, multi-location support, recurring transaction rules (weekly/monthly/quarterly/yearly) with auto-generation scheduler, dashboard with summary cards (total income, expenses, net profit) and category breakdowns, date range and location filtering. Default categories seeded on first access (Membership Fees, Grading Fees, Rent, Utilities, etc.). Amounts stored in cents with GBP formatting. Route: `/finance` with 5 tabs (Dashboard, Transactions, Tax Year, Recurring, Categories). Permissions: `finance.view`, `finance.manage`. Tables: `finance_categories`, `finance_transactions`, `finance_recurring_rules`. Recurring job runs hourly on server to auto-create transactions from due rules. Payment sync integrations: GoCardless (pulls confirmed/paid_out payments via API, stores `gc:{paymentId}` in notes) and Stripe (pulls succeeded charges via Charges API, stores `stripe:{chargeId}` in notes). Both use global duplicate prevention, pagination, and auto-create income categories ("GoCardless Payments" / "Stripe Payments"). **Tax Year Summary**: Configurable tax year presets for multiple countries (US/Jan-Dec, UK/6Apr-5Apr, India/Japan/NZ/1Apr-31Mar, Australia/Jul-Jun, South Africa/Mar-Feb) plus custom date range. Shows total income/expenses/net profit, monthly bar chart, income/expense by category tables, and monthly summary table. API: GET `/api/finance/tax-summary`. **CSV Export**: Download all transactions as CSV with date range filtering. Includes date, type, category, description, vendor, amount, receipt/reference, notes. API: GET `/api/finance/export-csv`. **Receipt/Reference Tracking**: Optional `receipt_ref` field on transactions for invoice numbers, receipt references, etc.
- **SumUp Payment Integration**: Card reader and online payment sync to Finance module. Uses SumUp API v0.1 (`api.sumup.com`) with API key authentication. Pulls successful transactions with pagination (up to 5000), duplicate prevention via `sumup:{transaction_code}` in notes, auto-creates "SumUp Payments" income category. Settings card at Integrations tab, sync button on Finance page. API: POST `/api/finance/sumup-sync` (requires `finance.manage`).
- **Class Log System**: Instructors document what they covered after each class session. Owners/admins build customisable form templates with configurable fields (short text, long text, dropdown, checkbox) in the Instructor Management page's "Class Log Form" tab. Instructors fill out the active template from their portal's "Class Log" tab — select a class, set the date, fill in template fields, add notes, and submit. Submission history viewable by both instructors (own logs) and admins. Tables: `class_log_templates`, `class_log_template_fields`, `class_log_entries`. Field values stored as JSON in `class_log_entries.fieldValues`. Admin API: GET/POST `/api/class-log-templates`, PATCH/DELETE `/api/class-log-templates/:id`, GET/POST `/api/class-log-templates/:id/fields`, PATCH/DELETE `/api/class-log-template-fields/:id`, GET `/api/class-log-entries`. Instructor portal API: GET `/api/instructor-portal/class-log-template`, POST/GET `/api/instructor-portal/class-log-entries`.
- **Timesheet System**: Owners build and publish timesheets to the instructor portal. Create timesheets with a title and week-starting date, add shift entries per instructor (date, start/end time, break minutes, role, location, notes), then publish to make visible in the instructor portal. Draft/published status toggle. Instructor portal shows published timesheets with shift details and total hours. Tables: `timesheets`, `timesheet_entries`. Admin API: GET/POST `/api/timesheets`, GET/PATCH/DELETE `/api/timesheets/:id`, POST `/api/timesheets/:id/publish`, POST `/api/timesheets/:id/unpublish`, GET/POST `/api/timesheets/:id/entries`, PATCH/DELETE `/api/timesheet-entries/:id`. Instructor portal API: GET `/api/instructor-portal/timesheets`, GET `/api/instructor-portal/timesheets/:id/entries`.
- **GoHighLevel CRM Integration**: Configurable contact sync from GoHighLevel CRM to Prospects. Uses GHL API v2 (services.leadconnectorhq.com) with Private Integration Token and Location ID stored in integration_settings metadata. Features: fetch all GHL tags, select tags to filter contacts, paginated contact retrieval (up to 5000), duplicate prevention by email/phone against existing prospects, automatic creation as NEW_LEAD prospects with GO_HIGH_LEVEL source. UI: "Sync Contacts" button on connected GHL card opens dialog with tag picker (select all/clear/individual toggle), sync results summary. API: GET `/api/ghl/tags` (requires `settings.manage`), POST `/api/ghl/sync-contacts` (requires `prospects.manage`).

## External Dependencies

- **Database**: PostgreSQL (via `DATABASE_URL`)
- **ORM**: Drizzle ORM
- **UI Libraries**: Radix UI, Shadcn/ui, Tailwind CSS
- **Form Management**: React Hook Form
- **Validation**: Zod
- **Data Fetching**: TanStack React Query
- **Charting**: Recharts
- **Session Management**: connect-pg-simple, express-session
- **Fonts**: Google Fonts (Oswald, Inter)