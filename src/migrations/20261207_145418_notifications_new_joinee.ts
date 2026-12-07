import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_notifications_type" ADD VALUE 'new_joinee' BEFORE 'system';
  ALTER TABLE "users" ADD COLUMN "activity_and_updates_new_joinees_in_app" boolean DEFAULT true;
  ALTER TABLE "users" ADD COLUMN "activity_and_updates_new_joinees_email" boolean DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "notifications" ALTER COLUMN "type" SET DATA TYPE text;
  DROP TYPE "public"."enum_notifications_type";
  CREATE TYPE "public"."enum_notifications_type" AS ENUM('task_assigned', 'mention', 'task_completed', 'comment_reply', 'due_date_reminder', 'project_invitation', 'project_updated', 'team_membership', 'team_updated', 'system');
  ALTER TABLE "notifications" ALTER COLUMN "type" SET DATA TYPE "public"."enum_notifications_type" USING "type"::"public"."enum_notifications_type";
  ALTER TABLE "users" DROP COLUMN "activity_and_updates_new_joinees_in_app";
  ALTER TABLE "users" DROP COLUMN "activity_and_updates_new_joinees_email";`)
}
