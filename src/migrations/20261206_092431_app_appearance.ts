import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
	CREATE TYPE "public"."enum_app_appearance_radius_preset" AS ENUM('subtle', 'sharp', 'rounded', 'pill', 'custom');
  CREATE TABLE "app_appearance" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"primary_color" varchar,
  	"light_background" varchar,
  	"light_surface" varchar,
  	"dark_background" varchar,
  	"dark_surface" varchar,
  	"radius_preset" "enum_app_appearance_radius_preset" DEFAULT 'subtle' NOT NULL,
  	"custom_radius_px" numeric DEFAULT 6,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "app_appearance" CASCADE;
  DROP TYPE "public"."enum_app_appearance_radius_preset";`)
}
