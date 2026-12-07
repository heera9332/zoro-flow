import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tasks" ADD COLUMN "reported_to_id" integer;
  ALTER TABLE "task_series" ADD COLUMN "reported_to_id" integer;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_reported_to_id_users_id_fk" FOREIGN KEY ("reported_to_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "task_series" ADD CONSTRAINT "task_series_reported_to_id_users_id_fk" FOREIGN KEY ("reported_to_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "tasks_reported_to_idx" ON "tasks" USING btree ("reported_to_id");
  CREATE INDEX "task_series_reported_to_idx" ON "task_series" USING btree ("reported_to_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tasks" DROP CONSTRAINT "tasks_reported_to_id_users_id_fk";
  
  ALTER TABLE "task_series" DROP CONSTRAINT "task_series_reported_to_id_users_id_fk";
  
  DROP INDEX "tasks_reported_to_idx";
  DROP INDEX "task_series_reported_to_idx";
  ALTER TABLE "tasks" DROP COLUMN "reported_to_id";
  ALTER TABLE "task_series" DROP COLUMN "reported_to_id";`)
}
