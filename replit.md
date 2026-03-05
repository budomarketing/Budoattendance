# Budo Attendance

## Overview

Budo Attendance is a martial arts school management platform designed to streamline operations including student management, class scheduling, attendance tracking, and multi-location support. It aims to provide a comprehensive solution for martial arts schools to manage students, classes, and administrative tasks efficiently, thereby improving student retention, progression, and overall business health. Key capabilities include multi-style student tracking, advanced role-based access control, a student portal, and an Owner Operating System (OOS) for strategic insights.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

The application is a full-stack TypeScript application utilizing React for the frontend and Express.js for the backend, with PostgreSQL as the primary data store managed by Drizzle ORM.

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
- **Architecture**: Employs a storage layer for database abstraction and handles CRUD operations.

### Data Model
The PostgreSQL database stores entities such as Students (multi-style and belt progression), Classes, Locations, Attendance Records, Class Enrollments, Integration Settings, Awards, Programmes (with flexible billing), and Student Programmes. A shared schema ensures consistency across the stack.

### Key Features and Design Patterns
- **Role-Based Access Control (RBAC)**: Comprehensive system with various roles (`owner`, `manager`, `admin`, etc.) and enforced permissions.
- **Plan Control System**: Manages feature access based on subscription tiers (Starter, Pro, Elite) with global and per-tenant settings.
- **Student Portal**: Provides students/parents access to attendance, awards, announcements, and training assignments.
- **Multi-Style & Instructor Support**: Students can be assigned to multiple martial arts styles with independent belt tracking and multiple instructors.
- **Owner Operating System (OOS)**: Unified dashboard for school owners with customisable role labels, AI-generated insights, and scorecards.
- **Grading/Graduation System**: Custom grading sheet builder with belt-dependent criteria, multiple scoring types, and grading sessions for testing students.
- **Prospects Management System**: Manages prospective students from lead to enrollment, including a Kanban board, trial booking, and KPI dashboard. Integrates trial-to-attendance, where trial prospects appear in attendance dialogs.
- **Calendar Sync Integration**: iCal feed generation for class schedules and school events (holidays, closures, seminars, competitions) with unique calendar tokens, one-click subscribe for Google Calendar, Outlook, and Apple Calendar, and proper iCal escaping. Feed URL: `GET /api/calendar/:token/feed.ics`. Token management: `POST/GET/DELETE /api/account/calendar-token`. UI: Calendar Sync card in Settings with enable/disable, copy URL, quick subscribe buttons, regenerate, and disable feed. School events include all-day and timed events with multi-day support.
- **Account Security**: Provides functional password and login email change features.
- **School Calendar**: Interactive calendar view for all school events and classes, supporting recurring and one-off events, custom event management, and drag-and-drop rescheduling.
- **Class Booking System**: Online session booking via Student Portal with programme-based eligibility, capacity management, waitlists, and configurable booking settings.
- **Finance Module**: Comprehensive financial tracking with income/expense logging, recurring transaction rules, multi-location support, and a dashboard. Includes automated syncing with payment providers (Stripe, GoCardless, SumUp) via webhooks and API integrations for transactions and subscriptions, as well as a tax year summary and CSV export. Includes Student Mapping system: auto-maps Stripe/GoCardless transactions to students via subscription ID, customer ID, email, or phone. Unmapped payments appear in a Mapping Inbox tab with auto-suggest and manual mapping. Mapping backfills student billing fields (billing_email, billing_phone, stripe_customer_id, stripe_subscription_id) so future payments auto-map. Service: `server/studentMapping.ts`. API: GET `/api/finance/unmapped`, GET `/api/finance/unmapped-count`, POST `/api/finance/transactions/:id/map`, GET `/api/finance/transactions/:id/suggestions`. Includes Auto-Categorisation engine: categorises transactions (membership_fees, grading, private_training, merchandise, events, rent, wages, utilities, marketing, equipment, insurance, other) via keyword rules + school-level overrides. Priority: manual > school rules > global defaults. New transactions auto-categorised on sync. Backfill runs at startup for last 90 days. Revenue at Risk v1: identifies active students absent 14+ days, sums their estimated membership fees as at-risk revenue. Service: `server/transactionCategorizer.ts`. DB: `auto_category`, `category_source`, `raw_description` on `finance_transactions`; `transaction_category_rules` table. API: PATCH `/api/finance/transactions/:id/category`, GET `/api/finance/revenue-at-risk`, GET `/api/finance/uncategorised-count`, POST `/api/finance/backfill-categories`, GET `/api/finance/category-labels`.
- **Class Log System**: Allows instructors to document class content using customisable form templates, viewable by instructors and admins.
- **Timesheet System**: Enables owners to build and publish timesheets for instructors, visible in the instructor portal with shift details and total hours.
- **Engagement Quality Tracking & Churn Risk Scoring**: Master Admin Dashboard feature that tracks school engagement quality and identifies churn risk using weighted factors (recency, breadth, frequency, onboarding, trend) based on usage events.
- **GoHighLevel CRM Integration**: Configurable contact sync from GoHighLevel CRM to Prospects, allowing filtering by tags, duplicate prevention, and automatic prospect creation. Includes GHL Appointment Webhook Sync: inbound webhook endpoint `POST /api/integrations/ghl/appointment-event` receives appointment_booked/cancelled/no_show events from GHL Workflows. Secured via per-school `X-AP-SECRET` header validated against `ghl_integrations` table. Upserts prospects with dedupe by (school, appointment_id) > email > phone. Maps GHL calendar names to programmes via `ghl_calendar_programme_map` table. Status mapping: booked→TRIAL_BOOKED, cancelled→CANCELLED, no_show→NO_SHOW. Webhook event logging in `webhook_event_logs` table (30-day retention, daily cleanup). Prospects table extended with source, trialStartAt/EndAt, ghlAppointmentId, ghlCalendarName, programme, lastEventType/At. UI: "Budo Pulse" source badge + trial info on prospect rows and detail dialog; source filter dropdown; GHL Appointment Sync settings card in Settings with webhook secret generator, calendar→programme mapping CRUD, setup guide with GHL workflow instructions, and webhook logs viewer. Service: `server/ghlAppointmentWebhook.ts`. API: GET/PUT `/api/integrations/ghl`, POST `/api/integrations/ghl/test-webhook`, CRUD `/api/integrations/ghl/calendar-map`, GET `/api/integrations/ghl/webhook-logs`.
- **Elite Business Intelligence**: Plan-gated (Elite only) finance analytics panel on the Finance Dashboard. Service: `server/eliteFinanceMetrics.ts` computes 11 metrics from subscriptions + transactions: paying members, MRR, revenue per member, 30-day income/expenses/profit, profit margin %, failed revenue impact %, 30-day revenue growth %, and break-even member count. Cached via `elite_finance_snapshots` table (daily snapshots, 90-day retention). Nightly scheduler runs at midnight to precompute. Dashboard loads from cache if <12 hours old, otherwise recalculates live. UI: Purple-themed card in Dashboard tab with 6 metric tiles and info tooltips. Gated by `elite_bi` feature (in `planPermissions.ts` and `feature-gate.tsx`). Backend gated via `requirePlanFeature("elite_bi")`. API: GET `/api/finance/elite-bi`. Table: `elite_finance_snapshots`.
- **Budo Pulse Automation**: Failed payment webhook automation to GoHighLevel CRM. `automation_outbox` table queues events (payment_failed, payment_failed_escalation, payment_recovered) with deduplication via `eventKey`. Outbox worker runs every 60s, posts to configured webhook URLs with exponential backoff (max 5 attempts) and quiet hours support. Escalation job runs daily — unresolved failures >3 days get escalation events + staff tasks created in `oos_tasks` (type=FAILED_PAYMENT_FOLLOWUP). Recovery auto-resolves outbox entries and completes linked tasks. `budo_pulse_integrations` table stores per-school webhook URLs and settings. UI: Settings card for webhook config + enable toggle + test button; Pulse badge on failed transactions in finance table; "Payments: Action needed" badge on student profiles; Payment Follow-Up Tasks section on Owner Dashboard Today tab. Service: `server/automationOutbox.ts`. API: GET/PUT `/api/integrations/budo-pulse`, POST `/api/integrations/budo-pulse/test`, GET `/api/automation/outbox`.
- **Payment Health Card**: Compact card on Student Profile combining finance + attendance signals. Server function `getStudentPaymentHealth(schoolId, studentId)` in `server/studentPaymentHealth.ts` returns status enum (ok/failed/at_risk/needs_mapping), days_past_due, has_unmapped_payments, last_attended_at, days_absent, linked_task info. Status priority: needs_mapping > failed > at_risk > ok. Card shows status badge, next action (linked task assignee + due date + Open Task button), and last attended with 14-day absence badge. API: GET `/api/students/:id/payment-health`.
- **Franchise/Licensing System**: Hidden franchise management system for offering the platform to school networks (franchise, licence, or association). Superadmin creates franchise groups via Master Dashboard "Franchise" tab, assigning an existing tenant as HQ. Pricing model: HQ pays £199/mo, each sub-school pays £129/mo (£79 platform share, £50 owner share). `franchise_groups` table stores group config, pricing (in pence), and white-label branding (platformName, logoUrl, primaryColor, supportEmail, tagline). `franchise_members` table stores sub-schools with invite codes and status (pending/active/suspended/removed). `franchise_enabled` column on `tenant_settings` controls visibility. Schools are added to franchise groups by superadmin only (not via email invite). When enabled, the school owner sees a "Network Dashboard" nav item linking to `/franchise` — a tabbed dashboard with: **Command Centre** (10 KPI cards, 3 Recharts charts for student growth/attendance/trials trends, School Health Leaderboard with weighted health score 0-100), **Schools** (card grid with search, drill-down school detail showing KPIs, charts, compliance items, and network tasks CRUD), **Compliance** (network-wide vault compliance overview with category/school filters and CSV export), **Alerts** (auto-generated alerts for attendance drops >15% WoW, net student loss, low trials, missing compliance docs — with severity badges and mark-resolved), **Network** (revenue overview, member management with suspend/reactivate/release). Health Score formula: (AttendanceRate30d × 0.35) + (RetentionRate30d × 0.25) + (TrialConversionRate30d × 0.20) + (NetGrowth30dNormalized × 0.20). White-label branding: superadmin sets branding per franchise group; sidebar dynamically applies custom logo, platform name, primary colour, and tagline. Completely invisible to regular school owners. DB: `franchise_groups`, `franchise_members`, `tenant_settings.franchise_enabled`, `hq_alerts`, `hq_tasks`. Service: `server/hqDashboard.ts`. API: Superadmin — GET/POST/PATCH/DELETE `/api/admin/franchise-groups`, POST `/api/admin/franchise-groups/:id/add-school`, PATCH `/api/admin/tenants/:id/franchise`. Owner — GET `/api/franchise/status`, GET `/api/franchise/branding`, GET `/api/franchise/dashboard`, GET `/api/franchise/members`, PATCH `/api/franchise/members/:id/status`, DELETE `/api/franchise/members/:id`, POST `/api/franchise/members/:id/release`. HQ Analytics — GET `/api/hq/summary`, GET `/api/hq/leaderboard`, GET `/api/hq/trends`, GET `/api/hq/schools/:schoolUserId`, GET `/api/hq/compliance`, GET `/api/hq/compliance/export`, GET `/api/hq/alerts`, PATCH `/api/hq/alerts/:id/resolve`, POST `/api/hq/tasks`, GET `/api/hq/tasks`, PATCH `/api/hq/tasks/:id`. UI: `client/src/pages/franchise-dashboard.tsx`, Franchise tab in `master-dashboard.tsx`.

## External Dependencies

- **Database**: PostgreSQL
- **ORM**: Drizzle ORM
- **UI Libraries**: Radix UI, Shadcn/ui
- **Form Management**: React Hook Form
- **Validation**: Zod
- **Data Fetching**: TanStack React Query
- **Charting**: Recharts
- **Session Management**: connect-pg-simple, express-session
- **Fonts**: Google Fonts (Oswald, Inter)
- **Payment Providers**: Stripe, GoCardless, SumUp
- **CRM**: GoHighLevel