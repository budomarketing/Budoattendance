CREATE TABLE "attendance_records" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"student_id" varchar NOT NULL,
	"class_id" varchar NOT NULL,
	"class_name" text NOT NULL,
	"date" text NOT NULL,
	"status" text NOT NULL,
	"instructor" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "award_settings" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"accumulation_period" text DEFAULT 'monthly' NOT NULL,
	"period_start_date" text,
	CONSTRAINT "award_settings_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "award_types" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"name" text NOT NULL,
	"point_value" integer DEFAULT 1 NOT NULL,
	"is_active" integer DEFAULT 1 NOT NULL,
	"sort_order" integer DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE "belt_ranks" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"name" text NOT NULL,
	"color" text NOT NULL,
	"stripe" text,
	"sort_order" integer DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE "class_enrollments" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"class_id" varchar NOT NULL,
	"student_id" varchar NOT NULL
);
--> statement-breakpoint
CREATE TABLE "class_programmes" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"class_id" varchar NOT NULL,
	"programme_id" varchar NOT NULL
);
--> statement-breakpoint
CREATE TABLE "classes" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"name" text NOT NULL,
	"instructor" text NOT NULL,
	"day" text NOT NULL,
	"time" text NOT NULL,
	"duration" integer NOT NULL,
	"capacity" integer NOT NULL,
	"enrolled" integer DEFAULT 0 NOT NULL,
	"location" text NOT NULL,
	"level" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "external_links" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"icon" text DEFAULT 'link',
	"sort_order" integer DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE "integration_settings" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"provider" text NOT NULL,
	"api_key" text,
	"secret_key" text,
	"metadata" text,
	"is_enabled" integer DEFAULT 1 NOT NULL,
	"is_configured" integer DEFAULT 0 NOT NULL,
	"last_tested_at" text
);
--> statement-breakpoint
CREATE TABLE "locations" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"name" text NOT NULL,
	"address" text,
	"country" text,
	"logo" text,
	"email" text,
	"phone" text
);
--> statement-breakpoint
CREATE TABLE "payment_links" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"programme_id" varchar,
	"description" text,
	"is_active" integer DEFAULT 1 NOT NULL,
	"created_at" text DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "programmes" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"billing_type" text DEFAULT 'monthly' NOT NULL,
	"amount" integer NOT NULL,
	"currency" text DEFAULT 'GBP' NOT NULL,
	"is_active" integer DEFAULT 1 NOT NULL,
	"created_at" text DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "qr_attendance_sessions" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"class_id" varchar NOT NULL,
	"date" text NOT NULL,
	"token" varchar NOT NULL,
	"expires_at" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	CONSTRAINT "qr_attendance_sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "school_profile" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"school_name" text DEFAULT '' NOT NULL,
	"contact_email" text DEFAULT '',
	"phone_number" text DEFAULT '',
	"address" text DEFAULT '',
	"currency" text DEFAULT 'USD',
	CONSTRAINT "school_profile_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "staff_locations" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"staff_member_id" varchar NOT NULL,
	"location_id" varchar NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff_members" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"role" text DEFAULT 'staff' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"permissions" text[] DEFAULT '{}',
	"created_at" text DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "star_levels" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"level" integer NOT NULL,
	"min_points" integer NOT NULL,
	"color" text DEFAULT '#FFD700' NOT NULL,
	"label" text
);
--> statement-breakpoint
CREATE TABLE "student_awards" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"student_id" varchar NOT NULL,
	"award_type_id" varchar NOT NULL,
	"award_type_name" text NOT NULL,
	"points_awarded" integer NOT NULL,
	"awarded_at" text NOT NULL,
	"note" text
);
--> statement-breakpoint
CREATE TABLE "student_programmes" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"student_id" varchar NOT NULL,
	"programme_id" varchar NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"start_date" text,
	"end_date" text,
	"payment_link_id" varchar,
	"payment_link" text,
	"payment_link_label" text,
	"gocardless_mandate_id" text,
	"gocardless_subscription_id" text,
	"gocardless_customer_id" text,
	"payment_status" text DEFAULT 'pending',
	"created_at" text DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "students" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"enrollment_number" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"role" text DEFAULT 'Student' NOT NULL,
	"rank" text NOT NULL,
	"belt_color" text NOT NULL,
	"belt_stripe" text,
	"stripe_count" integer DEFAULT 0,
	"status" text DEFAULT 'active' NOT NULL,
	"join_date" text NOT NULL,
	"country" text NOT NULL,
	"school" text NOT NULL,
	"attendance_rate" integer DEFAULT 0 NOT NULL,
	"last_attendance" text DEFAULT 'Never',
	"photo_url" text,
	"address" text,
	"city" text,
	"postal_code" text,
	"emergency_contact_name" text,
	"emergency_contact_phone" text,
	"emergency_contact_relation" text,
	"medical_conditions" text,
	"allergies" text,
	"medications" text,
	"medical_notes" text,
	"physician_name" text,
	"physician_phone" text
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"sid" varchar PRIMARY KEY NOT NULL,
	"sess" jsonb NOT NULL,
	"expire" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar NOT NULL,
	"password" varchar NOT NULL,
	"first_name" varchar,
	"last_name" varchar,
	"profile_image_url" varchar,
	"role" varchar DEFAULT 'owner',
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE INDEX "IDX_session_expire" ON "sessions" USING btree ("expire");