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
- **owner**: Full access to all features including billing and belt rank management
- **admin**: All access except billing and belt rank management
- **instructor**: Operational access (dashboard, students view, classes view, attendance, leaderboard, awards)
- **front_desk**: Check-in focused access (dashboard, students view, classes view, attendance, leaderboard, awards)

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