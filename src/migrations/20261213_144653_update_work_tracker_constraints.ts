import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "attendance" ALTER COLUMN "work_date" SET DATA TYPE varchar;
  CREATE INDEX "attendance_status_idx" ON "attendance" USING btree ("status");
  CREATE UNIQUE INDEX "employee_workDate_idx" ON "attendance" USING btree ("employee_id","work_date");
  CREATE INDEX "work_sessions_status_idx" ON "work_sessions" USING btree ("status");
  CREATE UNIQUE INDEX "work_sessions_one_active_per_employee_idx" ON "work_sessions" USING btree ("employee_id") WHERE "work_sessions"."status" = 'active';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "attendance_status_idx";
  DROP INDEX "employee_workDate_idx";
  DROP INDEX "work_sessions_status_idx";
  DROP INDEX "work_sessions_one_active_per_employee_idx";
  ALTER TABLE "attendance" ALTER COLUMN "work_date" SET DATA TYPE timestamp(3) with time zone;`)
}
