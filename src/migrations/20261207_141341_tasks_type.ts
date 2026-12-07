import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_tasks_type" AS ENUM('task', 'bug', 'feature');
  ALTER TABLE "tasks" ADD COLUMN "type" "enum_tasks_type" DEFAULT 'task';
  CREATE INDEX "tasks_type_idx" ON "tasks" USING btree ("type");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "tasks_type_idx";
  ALTER TABLE "tasks" DROP COLUMN "type";
  DROP TYPE "public"."enum_tasks_type";`)
}
