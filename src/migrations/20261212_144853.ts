import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_attendance_status" AS ENUM('present', 'absent', 'half-day');
  CREATE TYPE "public"."enum_work_sessions_status" AS ENUM('active', 'completed');
  CREATE TABLE "attendance" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"employee_id" integer NOT NULL,
  	"work_date" timestamp(3) with time zone NOT NULL,
  	"status" "enum_attendance_status" DEFAULT 'present' NOT NULL,
  	"first_sign_in" timestamp(3) with time zone,
  	"last_sign_out" timestamp(3) with time zone,
  	"total_working_minutes" numeric DEFAULT 0 NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "work_sessions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"employee_id" integer NOT NULL,
  	"attendance_id" integer NOT NULL,
  	"sign_in_at" timestamp(3) with time zone NOT NULL,
  	"sign_out_at" timestamp(3) with time zone,
  	"status" "enum_work_sessions_status" DEFAULT 'active' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "attendance_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "work_sessions_id" integer;
  ALTER TABLE "attendance" ADD CONSTRAINT "attendance_employee_id_users_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "work_sessions" ADD CONSTRAINT "work_sessions_employee_id_users_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "work_sessions" ADD CONSTRAINT "work_sessions_attendance_id_attendance_id_fk" FOREIGN KEY ("attendance_id") REFERENCES "public"."attendance"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "attendance_employee_idx" ON "attendance" USING btree ("employee_id");
  CREATE INDEX "attendance_work_date_idx" ON "attendance" USING btree ("work_date");
  CREATE INDEX "attendance_updated_at_idx" ON "attendance" USING btree ("updated_at");
  CREATE INDEX "attendance_created_at_idx" ON "attendance" USING btree ("created_at");
  CREATE INDEX "work_sessions_employee_idx" ON "work_sessions" USING btree ("employee_id");
  CREATE INDEX "work_sessions_attendance_idx" ON "work_sessions" USING btree ("attendance_id");
  CREATE INDEX "work_sessions_updated_at_idx" ON "work_sessions" USING btree ("updated_at");
  CREATE INDEX "work_sessions_created_at_idx" ON "work_sessions" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_attendance_fk" FOREIGN KEY ("attendance_id") REFERENCES "public"."attendance"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_work_sessions_fk" FOREIGN KEY ("work_sessions_id") REFERENCES "public"."work_sessions"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_attendance_id_idx" ON "payload_locked_documents_rels" USING btree ("attendance_id");
  CREATE INDEX "payload_locked_documents_rels_work_sessions_id_idx" ON "payload_locked_documents_rels" USING btree ("work_sessions_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "attendance" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "work_sessions" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "attendance" CASCADE;
  DROP TABLE "work_sessions" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_attendance_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_work_sessions_fk";
  
  DROP INDEX "payload_locked_documents_rels_attendance_id_idx";
  DROP INDEX "payload_locked_documents_rels_work_sessions_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "attendance_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "work_sessions_id";
  DROP TYPE "public"."enum_attendance_status";
  DROP TYPE "public"."enum_work_sessions_status";`)
}
