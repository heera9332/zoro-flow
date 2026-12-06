import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_users_status" AS ENUM('active', 'inactive', 'suspended');
  CREATE TYPE "public"."enum_invitations_status" AS ENUM('pending', 'accepted', 'revoked', 'expired');
  CREATE TYPE "public"."enum_invitations_email_delivery_status" AS ENUM('sent', 'failed', 'not_configured');
  CREATE TYPE "public"."enum_roles_status" AS ENUM('active', 'inactive');
  CREATE TYPE "public"."enum_role_permissions_scope" AS ENUM('own', 'team', 'all');
  CREATE TYPE "public"."enum_teams_status" AS ENUM('active', 'inactive');
  CREATE TYPE "public"."enum_projects_status" AS ENUM('planning', 'in-progress', 'on-hold', 'review', 'completed', 'archived');
  CREATE TYPE "public"."enum_projects_priority" AS ENUM('low', 'medium', 'high', 'urgent');
  CREATE TYPE "public"."enum_tasks_priority" AS ENUM('low', 'medium', 'high', 'urgent');
  CREATE TYPE "public"."enum_task_series_repeat_type" AS ENUM('scheduled', 'after-completion');
  CREATE TYPE "public"."enum_task_series_end_type" AS ENUM('never', 'date', 'count');
  CREATE TYPE "public"."enum_note_folders_color" AS ENUM('slate', 'blue', 'emerald', 'amber', 'rose', 'violet');
  CREATE TYPE "public"."enum_notes_visibility" AS ENUM('private', 'shared');
  CREATE TYPE "public"."enum_categories_applicable_to" AS ENUM('all', 'projects', 'tasks');
  CREATE TYPE "public"."enum_tags_applicable_to" AS ENUM('all', 'projects', 'tasks');
  CREATE TYPE "public"."enum_notifications_type" AS ENUM('task_assigned', 'mention', 'task_completed', 'comment_reply', 'due_date_reminder', 'project_invitation', 'project_updated', 'team_membership', 'team_updated', 'system');
  CREATE TYPE "public"."enum_notification_template_categories_channels" AS ENUM('inApp', 'email');
  CREATE TYPE "public"."enum_notification_template_categories_type" AS ENUM('preference', 'system');
  CREATE TYPE "public"."enum_notification_template_categories_status" AS ENUM('active', 'inactive');
  CREATE TYPE "public"."enum_notification_templates_channels" AS ENUM('inApp', 'email');
  CREATE TYPE "public"."enum_notification_templates_type" AS ENUM('preference', 'system');
  CREATE TYPE "public"."enum_notification_templates_status" AS ENUM('active', 'inactive');
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'logAuditEvent', 'generateRecurringTasks', 'sendNotificationEmail');
  CREATE TYPE "public"."enum_payload_jobs_log_state" AS ENUM('failed', 'succeeded');
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'logAuditEvent', 'generateRecurringTasks', 'sendNotificationEmail');
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"display_name" varchar,
  	"status" "enum_users_status" DEFAULT 'active' NOT NULL,
  	"manager_id" integer,
  	"profile_first_name" varchar,
  	"profile_last_name" varchar,
  	"profile_avatar_id" integer,
  	"profile_phone" varchar,
  	"account_and_security_login_alerts_in_app" boolean DEFAULT true,
  	"account_and_security_login_alerts_email" boolean DEFAULT true,
  	"account_and_security_password_changes_in_app" boolean DEFAULT true,
  	"account_and_security_password_changes_email" boolean DEFAULT true,
  	"account_and_security_security_changes_in_app" boolean DEFAULT true,
  	"account_and_security_security_changes_email" boolean DEFAULT true,
  	"account_and_security_suspicious_activity_in_app" boolean DEFAULT true,
  	"account_and_security_suspicious_activity_email" boolean DEFAULT true,
  	"projects_project_invitations_in_app" boolean DEFAULT true,
  	"projects_project_invitations_email" boolean DEFAULT true,
  	"projects_membership_changes_in_app" boolean DEFAULT true,
  	"projects_membership_changes_email" boolean DEFAULT true,
  	"projects_project_updates_in_app" boolean DEFAULT true,
  	"projects_project_updates_email" boolean DEFAULT true,
  	"issues_and_tasks_assigned_to_me_in_app" boolean DEFAULT true,
  	"issues_and_tasks_assigned_to_me_email" boolean DEFAULT true,
  	"issues_and_tasks_mentioned_me_in_app" boolean DEFAULT true,
  	"issues_and_tasks_mentioned_me_email" boolean DEFAULT true,
  	"issues_and_tasks_commented_in_app" boolean DEFAULT true,
  	"issues_and_tasks_commented_email" boolean DEFAULT true,
  	"issues_and_tasks_status_changed_in_app" boolean DEFAULT true,
  	"issues_and_tasks_status_changed_email" boolean DEFAULT true,
  	"issues_and_tasks_priority_changed_in_app" boolean DEFAULT true,
  	"issues_and_tasks_priority_changed_email" boolean DEFAULT true,
  	"comments_and_mentions_mentions_in_app" boolean DEFAULT true,
  	"comments_and_mentions_mentions_email" boolean DEFAULT true,
  	"comments_and_mentions_replies_in_app" boolean DEFAULT true,
  	"comments_and_mentions_replies_email" boolean DEFAULT true,
  	"comments_and_mentions_comments_on_my_issues_in_app" boolean DEFAULT true,
  	"comments_and_mentions_comments_on_my_issues_email" boolean DEFAULT true,
  	"assignments_assigned_in_app" boolean DEFAULT true,
  	"assignments_assigned_email" boolean DEFAULT true,
  	"assignments_unassigned_in_app" boolean DEFAULT true,
  	"assignments_unassigned_email" boolean DEFAULT true,
  	"assignments_reassigned_in_app" boolean DEFAULT true,
  	"assignments_reassigned_email" boolean DEFAULT true,
  	"activity_and_updates_following_changes_in_app" boolean DEFAULT true,
  	"activity_and_updates_following_changes_email" boolean DEFAULT true,
  	"approvals_approval_requests_in_app" boolean DEFAULT true,
  	"approvals_approval_requests_email" boolean DEFAULT true,
  	"approvals_approval_decisions_in_app" boolean DEFAULT true,
  	"approvals_approval_decisions_email" boolean DEFAULT true,
  	"deadlines_and_reminders_due_dates_in_app" boolean DEFAULT true,
  	"deadlines_and_reminders_due_dates_email" boolean DEFAULT true,
  	"deadlines_and_reminders_overdue_items_in_app" boolean DEFAULT true,
  	"deadlines_and_reminders_overdue_items_email" boolean DEFAULT true,
  	"deadlines_and_reminders_upcoming_deadlines_in_app" boolean DEFAULT true,
  	"deadlines_and_reminders_upcoming_deadlines_email" boolean DEFAULT true,
  	"billing_and_payments_payment_success_failure_in_app" boolean DEFAULT true,
  	"billing_and_payments_payment_success_failure_email" boolean DEFAULT true,
  	"billing_and_payments_invoice_generated_in_app" boolean DEFAULT true,
  	"billing_and_payments_invoice_generated_email" boolean DEFAULT true,
  	"billing_and_payments_subscription_changes_in_app" boolean DEFAULT true,
  	"billing_and_payments_subscription_changes_email" boolean DEFAULT true,
  	"system_and_infrastructure_service_incidents_in_app" boolean DEFAULT true,
  	"system_and_infrastructure_service_incidents_email" boolean DEFAULT true,
  	"system_and_infrastructure_deployments_in_app" boolean DEFAULT true,
  	"system_and_infrastructure_deployments_email" boolean DEFAULT true,
  	"system_and_infrastructure_system_alerts_in_app" boolean DEFAULT true,
  	"system_and_infrastructure_system_alerts_email" boolean DEFAULT true,
  	"system_and_infrastructure_maintenance_in_app" boolean DEFAULT true,
  	"system_and_infrastructure_maintenance_email" boolean DEFAULT true,
  	"product_updates_new_features_in_app" boolean DEFAULT true,
  	"product_updates_new_features_email" boolean DEFAULT true,
  	"product_updates_product_announcements_in_app" boolean DEFAULT true,
  	"product_updates_product_announcements_email" boolean DEFAULT true,
  	"product_updates_release_updates_in_app" boolean DEFAULT true,
  	"product_updates_release_updates_email" boolean DEFAULT true,
  	"marketing_promotions_in_app" boolean DEFAULT true,
  	"marketing_promotions_email" boolean DEFAULT true,
  	"marketing_newsletters_in_app" boolean DEFAULT true,
  	"marketing_newsletters_email" boolean DEFAULT true,
  	"marketing_product_offers_in_app" boolean DEFAULT true,
  	"marketing_product_offers_email" boolean DEFAULT true,
  	"google_account_google_id" varchar,
  	"google_account_email" varchar,
  	"google_account_connected_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "users_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"roles_id" integer,
  	"teams_id" integer
  );
  
  CREATE TABLE "invitations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL,
  	"display_name" varchar,
  	"message" varchar,
  	"status" "enum_invitations_status" DEFAULT 'pending' NOT NULL,
  	"invited_by_id" integer,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"accepted_at" timestamp(3) with time zone,
  	"accepted_user_id" integer,
  	"email_delivery_status" "enum_invitations_email_delivery_status" DEFAULT 'not_configured',
  	"last_sent_at" timestamp(3) with time zone,
  	"token_hash" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "invitations_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"roles_id" integer,
  	"teams_id" integer,
  	"projects_id" integer
  );
  
  CREATE TABLE "roles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"description" varchar,
  	"is_system" boolean DEFAULT false,
  	"status" "enum_roles_status" DEFAULT 'active' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "permissions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"module" varchar NOT NULL,
  	"action" varchar NOT NULL,
  	"description" varchar,
  	"is_system" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "role_permissions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"role_id" integer NOT NULL,
  	"scope" "enum_role_permissions_scope" DEFAULT 'own' NOT NULL,
  	"description" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "role_permissions_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"permissions_id" integer
  );
  
  CREATE TABLE "teams" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"description" varchar,
  	"manager_id" integer,
  	"status" "enum_teams_status" DEFAULT 'active' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "projects" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"description" jsonb,
  	"category_id" integer,
  	"owner_id" integer NOT NULL,
  	"team_id" integer,
  	"status" "enum_projects_status" DEFAULT 'planning' NOT NULL,
  	"priority" "enum_projects_priority" DEFAULT 'medium' NOT NULL,
  	"start_date" timestamp(3) with time zone,
  	"target_end_date" timestamp(3) with time zone,
  	"actual_end_date" timestamp(3) with time zone,
  	"budget" numeric,
  	"progress" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "projects_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"tags_id" integer,
  	"media_id" integer
  );
  
  CREATE TABLE "tasks_time_entries" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"hours" numeric NOT NULL,
  	"date" timestamp(3) with time zone NOT NULL,
  	"note" varchar
  );
  
  CREATE TABLE "tasks" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"slug" varchar,
  	"description" jsonb,
  	"project_id" integer,
  	"parent_task_id" integer,
  	"category_id" integer,
  	"status_id" integer NOT NULL,
  	"priority" "enum_tasks_priority" DEFAULT 'medium' NOT NULL,
  	"assignee_id" integer,
  	"created_by_id" integer,
  	"team_id" integer,
  	"start_date" timestamp(3) with time zone,
  	"due_date" timestamp(3) with time zone,
  	"completed_at" timestamp(3) with time zone,
  	"recurrence_task_series_id" integer,
  	"recurrence_occurrence_date" timestamp(3) with time zone,
  	"recurrence_occurrence_key" varchar,
  	"recurrence_sequence" numeric,
  	"recurrence_is_generated" boolean DEFAULT false,
  	"estimated_hours" numeric,
  	"logged_hours" numeric DEFAULT 0,
  	"order" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "tasks_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"tags_id" integer,
  	"media_id" integer
  );
  
  CREATE TABLE "task_series" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"source_task_id" integer NOT NULL,
  	"repeat_type" "enum_task_series_repeat_type" DEFAULT 'scheduled' NOT NULL,
  	"recurrence_rule" varchar,
  	"timezone" varchar DEFAULT 'Asia/Kolkata' NOT NULL,
  	"start_date" timestamp(3) with time zone NOT NULL,
  	"end_type" "enum_task_series_end_type" DEFAULT 'never',
  	"end_date" timestamp(3) with time zone,
  	"occurrence_limit" numeric,
  	"start_date_shift_days" numeric DEFAULT 30,
  	"due_date_shift_days" numeric DEFAULT 30,
  	"is_active" boolean DEFAULT true,
  	"generated_count" numeric DEFAULT 1,
  	"last_generated_at" timestamp(3) with time zone,
  	"next_occurrence_date" timestamp(3) with time zone,
  	"team_id" integer,
  	"assignee_id" integer,
  	"created_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "task_statuses" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"order" numeric DEFAULT 0 NOT NULL,
  	"is_visible" boolean DEFAULT true,
  	"color" varchar DEFAULT '#64748B',
  	"is_system" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "note_folders" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"parent_id" integer,
  	"description" varchar,
  	"color" "enum_note_folders_color" DEFAULT 'slate',
  	"owner_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "notes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"content" jsonb,
  	"folder_id" integer,
  	"visibility" "enum_notes_visibility" DEFAULT 'private' NOT NULL,
  	"pinned" boolean DEFAULT false,
  	"owner_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "notes_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"tags_id" integer
  );
  
  CREATE TABLE "categories" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"description" varchar,
  	"color" varchar DEFAULT '#3B82F6',
  	"applicable_to" "enum_categories_applicable_to" DEFAULT 'all' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "tags" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"description" varchar,
  	"color" varchar DEFAULT '#6B7280',
  	"applicable_to" "enum_tags_applicable_to" DEFAULT 'all' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "comments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"content" jsonb NOT NULL,
  	"author_id" integer,
  	"task_id" integer,
  	"project_id" integer,
  	"parent_comment_id" integer,
  	"is_edited" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "comments_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "notifications" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"recipient_id" integer NOT NULL,
  	"sender_id" integer,
  	"type" "enum_notifications_type" NOT NULL,
  	"title" varchar NOT NULL,
  	"message" varchar,
  	"link" varchar,
  	"task_id" integer,
  	"project_id" integer,
  	"team_id" integer,
  	"comment_id" integer,
  	"category_id" integer,
  	"template_id" integer,
  	"read" boolean DEFAULT false NOT NULL,
  	"read_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "notification_template_categories_channels" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_notification_template_categories_channels",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "notification_template_categories_subcategories" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"key" varchar NOT NULL,
  	"description" varchar,
  	"default_in_app" boolean DEFAULT true,
  	"default_email" boolean DEFAULT true,
  	"is_system" boolean DEFAULT false
  );
  
  CREATE TABLE "notification_template_categories" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"key" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"description" varchar,
  	"type" "enum_notification_template_categories_type" DEFAULT 'preference' NOT NULL,
  	"icon" varchar,
  	"order" numeric DEFAULT 0,
  	"is_system" boolean DEFAULT false,
  	"status" "enum_notification_template_categories_status" DEFAULT 'active' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "notification_templates_channels" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_notification_templates_channels",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "notification_templates_variables" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"sample_value" varchar
  );
  
  CREATE TABLE "notification_templates" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"key" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"category_id" integer NOT NULL,
  	"type" "enum_notification_templates_type" DEFAULT 'preference' NOT NULL,
  	"available_placeholders" varchar,
  	"subject" varchar NOT NULL,
  	"in_app_message" varchar,
  	"email_body" varchar,
  	"is_system" boolean DEFAULT false,
  	"status" "enum_notification_templates_status" DEFAULT 'active' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "audit_logs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer,
  	"action" varchar NOT NULL,
  	"module" varchar,
  	"resource_id" varchar,
  	"details" jsonb,
  	"ip_address" varchar,
  	"timestamp" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alt" varchar DEFAULT 'Zoro flow' NOT NULL,
  	"_objectkey" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_jobs_log" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"executed_at" timestamp(3) with time zone NOT NULL,
  	"completed_at" timestamp(3) with time zone NOT NULL,
  	"task_slug" "enum_payload_jobs_log_task_slug" NOT NULL,
  	"task_i_d" varchar NOT NULL,
  	"input" jsonb,
  	"output" jsonb,
  	"state" "enum_payload_jobs_log_state" NOT NULL,
  	"error" jsonb
  );
  
  CREATE TABLE "payload_jobs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"input" jsonb,
  	"completed_at" timestamp(3) with time zone,
  	"total_tried" numeric DEFAULT 0,
  	"has_error" boolean DEFAULT false,
  	"error" jsonb,
  	"task_slug" "enum_payload_jobs_task_slug",
  	"queue" varchar DEFAULT 'default',
  	"wait_until" timestamp(3) with time zone,
  	"processing" boolean DEFAULT false,
  	"meta" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"invitations_id" integer,
  	"roles_id" integer,
  	"permissions_id" integer,
  	"role_permissions_id" integer,
  	"teams_id" integer,
  	"projects_id" integer,
  	"tasks_id" integer,
  	"task_series_id" integer,
  	"task_statuses_id" integer,
  	"note_folders_id" integer,
  	"notes_id" integer,
  	"categories_id" integer,
  	"tags_id" integer,
  	"comments_id" integer,
  	"notifications_id" integer,
  	"notification_template_categories_id" integer,
  	"notification_templates_id" integer,
  	"audit_logs_id" integer,
  	"media_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_jobs_stats" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"stats" jsonb,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users" ADD CONSTRAINT "users_manager_id_users_id_fk" FOREIGN KEY ("manager_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "users" ADD CONSTRAINT "users_profile_avatar_id_media_id_fk" FOREIGN KEY ("profile_avatar_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_roles_fk" FOREIGN KEY ("roles_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_teams_fk" FOREIGN KEY ("teams_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "invitations" ADD CONSTRAINT "invitations_invited_by_id_users_id_fk" FOREIGN KEY ("invited_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "invitations" ADD CONSTRAINT "invitations_accepted_user_id_users_id_fk" FOREIGN KEY ("accepted_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "invitations_rels" ADD CONSTRAINT "invitations_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."invitations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "invitations_rels" ADD CONSTRAINT "invitations_rels_roles_fk" FOREIGN KEY ("roles_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "invitations_rels" ADD CONSTRAINT "invitations_rels_teams_fk" FOREIGN KEY ("teams_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "invitations_rels" ADD CONSTRAINT "invitations_rels_projects_fk" FOREIGN KEY ("projects_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "role_permissions_rels" ADD CONSTRAINT "role_permissions_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."role_permissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "role_permissions_rels" ADD CONSTRAINT "role_permissions_rels_permissions_fk" FOREIGN KEY ("permissions_id") REFERENCES "public"."permissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "teams" ADD CONSTRAINT "teams_manager_id_users_id_fk" FOREIGN KEY ("manager_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "projects" ADD CONSTRAINT "projects_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "projects" ADD CONSTRAINT "projects_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "projects" ADD CONSTRAINT "projects_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "projects_rels" ADD CONSTRAINT "projects_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "projects_rels" ADD CONSTRAINT "projects_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "projects_rels" ADD CONSTRAINT "projects_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "projects_rels" ADD CONSTRAINT "projects_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tasks_time_entries" ADD CONSTRAINT "tasks_time_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tasks_time_entries" ADD CONSTRAINT "tasks_time_entries_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_parent_task_id_tasks_id_fk" FOREIGN KEY ("parent_task_id") REFERENCES "public"."tasks"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_status_id_task_statuses_id_fk" FOREIGN KEY ("status_id") REFERENCES "public"."task_statuses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assignee_id_users_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_recurrence_task_series_id_task_series_id_fk" FOREIGN KEY ("recurrence_task_series_id") REFERENCES "public"."task_series"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tasks_rels" ADD CONSTRAINT "tasks_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tasks_rels" ADD CONSTRAINT "tasks_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "tasks_rels" ADD CONSTRAINT "tasks_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "task_series" ADD CONSTRAINT "task_series_source_task_id_tasks_id_fk" FOREIGN KEY ("source_task_id") REFERENCES "public"."tasks"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "task_series" ADD CONSTRAINT "task_series_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "task_series" ADD CONSTRAINT "task_series_assignee_id_users_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "task_series" ADD CONSTRAINT "task_series_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "note_folders" ADD CONSTRAINT "note_folders_parent_id_note_folders_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."note_folders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "note_folders" ADD CONSTRAINT "note_folders_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notes" ADD CONSTRAINT "notes_folder_id_note_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."note_folders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notes" ADD CONSTRAINT "notes_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notes_rels" ADD CONSTRAINT "notes_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."notes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "notes_rels" ADD CONSTRAINT "notes_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "notes_rels" ADD CONSTRAINT "notes_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "comments" ADD CONSTRAINT "comments_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "comments" ADD CONSTRAINT "comments_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "comments" ADD CONSTRAINT "comments_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "comments" ADD CONSTRAINT "comments_parent_comment_id_comments_id_fk" FOREIGN KEY ("parent_comment_id") REFERENCES "public"."comments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "comments_rels" ADD CONSTRAINT "comments_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."comments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "comments_rels" ADD CONSTRAINT "comments_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_id_users_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_sender_id_users_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_comment_id_comments_id_fk" FOREIGN KEY ("comment_id") REFERENCES "public"."comments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_category_id_notification_template_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."notification_template_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_template_id_notification_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."notification_templates"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notification_template_categories_channels" ADD CONSTRAINT "notification_template_categories_channels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."notification_template_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "notification_template_categories_subcategories" ADD CONSTRAINT "notification_template_categories_subcategories_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."notification_template_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "notification_templates_channels" ADD CONSTRAINT "notification_templates_channels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."notification_templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "notification_templates_variables" ADD CONSTRAINT "notification_templates_variables_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."notification_templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "notification_templates" ADD CONSTRAINT "notification_templates_category_id_notification_template_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."notification_template_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_jobs_log" ADD CONSTRAINT "payload_jobs_log_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payload_jobs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_invitations_fk" FOREIGN KEY ("invitations_id") REFERENCES "public"."invitations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_roles_fk" FOREIGN KEY ("roles_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_permissions_fk" FOREIGN KEY ("permissions_id") REFERENCES "public"."permissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_role_permissions_fk" FOREIGN KEY ("role_permissions_id") REFERENCES "public"."role_permissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_teams_fk" FOREIGN KEY ("teams_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_projects_fk" FOREIGN KEY ("projects_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tasks_fk" FOREIGN KEY ("tasks_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_task_series_fk" FOREIGN KEY ("task_series_id") REFERENCES "public"."task_series"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_task_statuses_fk" FOREIGN KEY ("task_statuses_id") REFERENCES "public"."task_statuses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_note_folders_fk" FOREIGN KEY ("note_folders_id") REFERENCES "public"."note_folders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_notes_fk" FOREIGN KEY ("notes_id") REFERENCES "public"."notes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_comments_fk" FOREIGN KEY ("comments_id") REFERENCES "public"."comments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_notifications_fk" FOREIGN KEY ("notifications_id") REFERENCES "public"."notifications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_notification_template_categ_fk" FOREIGN KEY ("notification_template_categories_id") REFERENCES "public"."notification_template_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_notification_templates_fk" FOREIGN KEY ("notification_templates_id") REFERENCES "public"."notification_templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_audit_logs_fk" FOREIGN KEY ("audit_logs_id") REFERENCES "public"."audit_logs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_manager_idx" ON "users" USING btree ("manager_id");
  CREATE INDEX "users_profile_profile_avatar_idx" ON "users" USING btree ("profile_avatar_id");
  CREATE UNIQUE INDEX "users_google_account_google_account_google_id_idx" ON "users" USING btree ("google_account_google_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE INDEX "users_rels_order_idx" ON "users_rels" USING btree ("order");
  CREATE INDEX "users_rels_parent_idx" ON "users_rels" USING btree ("parent_id");
  CREATE INDEX "users_rels_path_idx" ON "users_rels" USING btree ("path");
  CREATE INDEX "users_rels_roles_id_idx" ON "users_rels" USING btree ("roles_id");
  CREATE INDEX "users_rels_teams_id_idx" ON "users_rels" USING btree ("teams_id");
  CREATE INDEX "invitations_email_idx" ON "invitations" USING btree ("email");
  CREATE INDEX "invitations_status_idx" ON "invitations" USING btree ("status");
  CREATE INDEX "invitations_invited_by_idx" ON "invitations" USING btree ("invited_by_id");
  CREATE INDEX "invitations_accepted_user_idx" ON "invitations" USING btree ("accepted_user_id");
  CREATE INDEX "invitations_token_hash_idx" ON "invitations" USING btree ("token_hash");
  CREATE INDEX "invitations_updated_at_idx" ON "invitations" USING btree ("updated_at");
  CREATE INDEX "invitations_created_at_idx" ON "invitations" USING btree ("created_at");
  CREATE INDEX "invitations_rels_order_idx" ON "invitations_rels" USING btree ("order");
  CREATE INDEX "invitations_rels_parent_idx" ON "invitations_rels" USING btree ("parent_id");
  CREATE INDEX "invitations_rels_path_idx" ON "invitations_rels" USING btree ("path");
  CREATE INDEX "invitations_rels_roles_id_idx" ON "invitations_rels" USING btree ("roles_id");
  CREATE INDEX "invitations_rels_teams_id_idx" ON "invitations_rels" USING btree ("teams_id");
  CREATE INDEX "invitations_rels_projects_id_idx" ON "invitations_rels" USING btree ("projects_id");
  CREATE UNIQUE INDEX "roles_slug_idx" ON "roles" USING btree ("slug");
  CREATE INDEX "roles_status_idx" ON "roles" USING btree ("status");
  CREATE INDEX "roles_updated_at_idx" ON "roles" USING btree ("updated_at");
  CREATE INDEX "roles_created_at_idx" ON "roles" USING btree ("created_at");
  CREATE UNIQUE INDEX "permissions_slug_idx" ON "permissions" USING btree ("slug");
  CREATE INDEX "permissions_module_idx" ON "permissions" USING btree ("module");
  CREATE INDEX "permissions_updated_at_idx" ON "permissions" USING btree ("updated_at");
  CREATE INDEX "permissions_created_at_idx" ON "permissions" USING btree ("created_at");
  CREATE INDEX "role_permissions_role_idx" ON "role_permissions" USING btree ("role_id");
  CREATE INDEX "role_permissions_scope_idx" ON "role_permissions" USING btree ("scope");
  CREATE INDEX "role_permissions_updated_at_idx" ON "role_permissions" USING btree ("updated_at");
  CREATE INDEX "role_permissions_created_at_idx" ON "role_permissions" USING btree ("created_at");
  CREATE INDEX "role_permissions_rels_order_idx" ON "role_permissions_rels" USING btree ("order");
  CREATE INDEX "role_permissions_rels_parent_idx" ON "role_permissions_rels" USING btree ("parent_id");
  CREATE INDEX "role_permissions_rels_path_idx" ON "role_permissions_rels" USING btree ("path");
  CREATE INDEX "role_permissions_rels_permissions_id_idx" ON "role_permissions_rels" USING btree ("permissions_id");
  CREATE UNIQUE INDEX "teams_slug_idx" ON "teams" USING btree ("slug");
  CREATE INDEX "teams_manager_idx" ON "teams" USING btree ("manager_id");
  CREATE INDEX "teams_status_idx" ON "teams" USING btree ("status");
  CREATE INDEX "teams_updated_at_idx" ON "teams" USING btree ("updated_at");
  CREATE INDEX "teams_created_at_idx" ON "teams" USING btree ("created_at");
  CREATE INDEX "projects_title_idx" ON "projects" USING btree ("title");
  CREATE UNIQUE INDEX "projects_slug_idx" ON "projects" USING btree ("slug");
  CREATE INDEX "projects_category_idx" ON "projects" USING btree ("category_id");
  CREATE INDEX "projects_owner_idx" ON "projects" USING btree ("owner_id");
  CREATE INDEX "projects_team_idx" ON "projects" USING btree ("team_id");
  CREATE INDEX "projects_status_idx" ON "projects" USING btree ("status");
  CREATE INDEX "projects_priority_idx" ON "projects" USING btree ("priority");
  CREATE INDEX "projects_updated_at_idx" ON "projects" USING btree ("updated_at");
  CREATE INDEX "projects_created_at_idx" ON "projects" USING btree ("created_at");
  CREATE INDEX "projects_rels_order_idx" ON "projects_rels" USING btree ("order");
  CREATE INDEX "projects_rels_parent_idx" ON "projects_rels" USING btree ("parent_id");
  CREATE INDEX "projects_rels_path_idx" ON "projects_rels" USING btree ("path");
  CREATE INDEX "projects_rels_users_id_idx" ON "projects_rels" USING btree ("users_id");
  CREATE INDEX "projects_rels_tags_id_idx" ON "projects_rels" USING btree ("tags_id");
  CREATE INDEX "projects_rels_media_id_idx" ON "projects_rels" USING btree ("media_id");
  CREATE INDEX "tasks_time_entries_order_idx" ON "tasks_time_entries" USING btree ("_order");
  CREATE INDEX "tasks_time_entries_parent_id_idx" ON "tasks_time_entries" USING btree ("_parent_id");
  CREATE INDEX "tasks_time_entries_user_idx" ON "tasks_time_entries" USING btree ("user_id");
  CREATE INDEX "tasks_title_idx" ON "tasks" USING btree ("title");
  CREATE UNIQUE INDEX "tasks_slug_idx" ON "tasks" USING btree ("slug");
  CREATE INDEX "tasks_project_idx" ON "tasks" USING btree ("project_id");
  CREATE INDEX "tasks_parent_task_idx" ON "tasks" USING btree ("parent_task_id");
  CREATE INDEX "tasks_category_idx" ON "tasks" USING btree ("category_id");
  CREATE INDEX "tasks_status_idx" ON "tasks" USING btree ("status_id");
  CREATE INDEX "tasks_priority_idx" ON "tasks" USING btree ("priority");
  CREATE INDEX "tasks_assignee_idx" ON "tasks" USING btree ("assignee_id");
  CREATE INDEX "tasks_created_by_idx" ON "tasks" USING btree ("created_by_id");
  CREATE INDEX "tasks_team_idx" ON "tasks" USING btree ("team_id");
  CREATE INDEX "tasks_due_date_idx" ON "tasks" USING btree ("due_date");
  CREATE INDEX "tasks_recurrence_recurrence_task_series_idx" ON "tasks" USING btree ("recurrence_task_series_id");
  CREATE INDEX "tasks_recurrence_recurrence_occurrence_key_idx" ON "tasks" USING btree ("recurrence_occurrence_key");
  CREATE INDEX "tasks_updated_at_idx" ON "tasks" USING btree ("updated_at");
  CREATE INDEX "tasks_created_at_idx" ON "tasks" USING btree ("created_at");
  CREATE UNIQUE INDEX "recurrence_taskSeries_recurrence_occurrenceKey_idx" ON "tasks" USING btree ("recurrence_task_series_id","recurrence_occurrence_key");
  CREATE INDEX "tasks_rels_order_idx" ON "tasks_rels" USING btree ("order");
  CREATE INDEX "tasks_rels_parent_idx" ON "tasks_rels" USING btree ("parent_id");
  CREATE INDEX "tasks_rels_path_idx" ON "tasks_rels" USING btree ("path");
  CREATE INDEX "tasks_rels_tags_id_idx" ON "tasks_rels" USING btree ("tags_id");
  CREATE INDEX "tasks_rels_media_id_idx" ON "tasks_rels" USING btree ("media_id");
  CREATE INDEX "task_series_title_idx" ON "task_series" USING btree ("title");
  CREATE INDEX "task_series_source_task_idx" ON "task_series" USING btree ("source_task_id");
  CREATE INDEX "task_series_repeat_type_idx" ON "task_series" USING btree ("repeat_type");
  CREATE INDEX "task_series_is_active_idx" ON "task_series" USING btree ("is_active");
  CREATE INDEX "task_series_next_occurrence_date_idx" ON "task_series" USING btree ("next_occurrence_date");
  CREATE INDEX "task_series_team_idx" ON "task_series" USING btree ("team_id");
  CREATE INDEX "task_series_assignee_idx" ON "task_series" USING btree ("assignee_id");
  CREATE INDEX "task_series_created_by_idx" ON "task_series" USING btree ("created_by_id");
  CREATE INDEX "task_series_updated_at_idx" ON "task_series" USING btree ("updated_at");
  CREATE INDEX "task_series_created_at_idx" ON "task_series" USING btree ("created_at");
  CREATE INDEX "task_statuses_name_idx" ON "task_statuses" USING btree ("name");
  CREATE UNIQUE INDEX "task_statuses_slug_idx" ON "task_statuses" USING btree ("slug");
  CREATE INDEX "task_statuses_order_idx" ON "task_statuses" USING btree ("order");
  CREATE INDEX "task_statuses_updated_at_idx" ON "task_statuses" USING btree ("updated_at");
  CREATE INDEX "task_statuses_created_at_idx" ON "task_statuses" USING btree ("created_at");
  CREATE INDEX "note_folders_name_idx" ON "note_folders" USING btree ("name");
  CREATE INDEX "note_folders_parent_idx" ON "note_folders" USING btree ("parent_id");
  CREATE INDEX "note_folders_owner_idx" ON "note_folders" USING btree ("owner_id");
  CREATE INDEX "note_folders_updated_at_idx" ON "note_folders" USING btree ("updated_at");
  CREATE INDEX "note_folders_created_at_idx" ON "note_folders" USING btree ("created_at");
  CREATE INDEX "notes_title_idx" ON "notes" USING btree ("title");
  CREATE INDEX "notes_folder_idx" ON "notes" USING btree ("folder_id");
  CREATE INDEX "notes_visibility_idx" ON "notes" USING btree ("visibility");
  CREATE INDEX "notes_owner_idx" ON "notes" USING btree ("owner_id");
  CREATE INDEX "notes_updated_at_idx" ON "notes" USING btree ("updated_at");
  CREATE INDEX "notes_created_at_idx" ON "notes" USING btree ("created_at");
  CREATE INDEX "notes_rels_order_idx" ON "notes_rels" USING btree ("order");
  CREATE INDEX "notes_rels_parent_idx" ON "notes_rels" USING btree ("parent_id");
  CREATE INDEX "notes_rels_path_idx" ON "notes_rels" USING btree ("path");
  CREATE INDEX "notes_rels_users_id_idx" ON "notes_rels" USING btree ("users_id");
  CREATE INDEX "notes_rels_tags_id_idx" ON "notes_rels" USING btree ("tags_id");
  CREATE INDEX "categories_name_idx" ON "categories" USING btree ("name");
  CREATE UNIQUE INDEX "categories_slug_idx" ON "categories" USING btree ("slug");
  CREATE INDEX "categories_applicable_to_idx" ON "categories" USING btree ("applicable_to");
  CREATE INDEX "categories_updated_at_idx" ON "categories" USING btree ("updated_at");
  CREATE INDEX "categories_created_at_idx" ON "categories" USING btree ("created_at");
  CREATE INDEX "tags_name_idx" ON "tags" USING btree ("name");
  CREATE UNIQUE INDEX "tags_slug_idx" ON "tags" USING btree ("slug");
  CREATE INDEX "tags_applicable_to_idx" ON "tags" USING btree ("applicable_to");
  CREATE INDEX "tags_updated_at_idx" ON "tags" USING btree ("updated_at");
  CREATE INDEX "tags_created_at_idx" ON "tags" USING btree ("created_at");
  CREATE INDEX "comments_author_idx" ON "comments" USING btree ("author_id");
  CREATE INDEX "comments_task_idx" ON "comments" USING btree ("task_id");
  CREATE INDEX "comments_project_idx" ON "comments" USING btree ("project_id");
  CREATE INDEX "comments_parent_comment_idx" ON "comments" USING btree ("parent_comment_id");
  CREATE INDEX "comments_updated_at_idx" ON "comments" USING btree ("updated_at");
  CREATE INDEX "comments_created_at_idx" ON "comments" USING btree ("created_at");
  CREATE INDEX "comments_rels_order_idx" ON "comments_rels" USING btree ("order");
  CREATE INDEX "comments_rels_parent_idx" ON "comments_rels" USING btree ("parent_id");
  CREATE INDEX "comments_rels_path_idx" ON "comments_rels" USING btree ("path");
  CREATE INDEX "comments_rels_users_id_idx" ON "comments_rels" USING btree ("users_id");
  CREATE INDEX "notifications_recipient_idx" ON "notifications" USING btree ("recipient_id");
  CREATE INDEX "notifications_sender_idx" ON "notifications" USING btree ("sender_id");
  CREATE INDEX "notifications_type_idx" ON "notifications" USING btree ("type");
  CREATE INDEX "notifications_task_idx" ON "notifications" USING btree ("task_id");
  CREATE INDEX "notifications_project_idx" ON "notifications" USING btree ("project_id");
  CREATE INDEX "notifications_team_idx" ON "notifications" USING btree ("team_id");
  CREATE INDEX "notifications_comment_idx" ON "notifications" USING btree ("comment_id");
  CREATE INDEX "notifications_category_idx" ON "notifications" USING btree ("category_id");
  CREATE INDEX "notifications_template_idx" ON "notifications" USING btree ("template_id");
  CREATE INDEX "notifications_read_idx" ON "notifications" USING btree ("read");
  CREATE INDEX "notifications_updated_at_idx" ON "notifications" USING btree ("updated_at");
  CREATE INDEX "notifications_created_at_idx" ON "notifications" USING btree ("created_at");
  CREATE INDEX "notification_template_categories_channels_order_idx" ON "notification_template_categories_channels" USING btree ("order");
  CREATE INDEX "notification_template_categories_channels_parent_idx" ON "notification_template_categories_channels" USING btree ("parent_id");
  CREATE INDEX "notification_template_categories_subcategories_order_idx" ON "notification_template_categories_subcategories" USING btree ("_order");
  CREATE INDEX "notification_template_categories_subcategories_parent_id_idx" ON "notification_template_categories_subcategories" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "notification_template_categories_key_idx" ON "notification_template_categories" USING btree ("key");
  CREATE UNIQUE INDEX "notification_template_categories_slug_idx" ON "notification_template_categories" USING btree ("slug");
  CREATE INDEX "notification_template_categories_type_idx" ON "notification_template_categories" USING btree ("type");
  CREATE INDEX "notification_template_categories_order_idx" ON "notification_template_categories" USING btree ("order");
  CREATE INDEX "notification_template_categories_status_idx" ON "notification_template_categories" USING btree ("status");
  CREATE INDEX "notification_template_categories_updated_at_idx" ON "notification_template_categories" USING btree ("updated_at");
  CREATE INDEX "notification_template_categories_created_at_idx" ON "notification_template_categories" USING btree ("created_at");
  CREATE INDEX "notification_templates_channels_order_idx" ON "notification_templates_channels" USING btree ("order");
  CREATE INDEX "notification_templates_channels_parent_idx" ON "notification_templates_channels" USING btree ("parent_id");
  CREATE INDEX "notification_templates_variables_order_idx" ON "notification_templates_variables" USING btree ("_order");
  CREATE INDEX "notification_templates_variables_parent_id_idx" ON "notification_templates_variables" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "notification_templates_key_idx" ON "notification_templates" USING btree ("key");
  CREATE UNIQUE INDEX "notification_templates_slug_idx" ON "notification_templates" USING btree ("slug");
  CREATE INDEX "notification_templates_category_idx" ON "notification_templates" USING btree ("category_id");
  CREATE INDEX "notification_templates_type_idx" ON "notification_templates" USING btree ("type");
  CREATE INDEX "notification_templates_status_idx" ON "notification_templates" USING btree ("status");
  CREATE INDEX "notification_templates_updated_at_idx" ON "notification_templates" USING btree ("updated_at");
  CREATE INDEX "notification_templates_created_at_idx" ON "notification_templates" USING btree ("created_at");
  CREATE INDEX "audit_logs_user_idx" ON "audit_logs" USING btree ("user_id");
  CREATE INDEX "audit_logs_action_idx" ON "audit_logs" USING btree ("action");
  CREATE INDEX "audit_logs_module_idx" ON "audit_logs" USING btree ("module");
  CREATE INDEX "audit_logs_resource_id_idx" ON "audit_logs" USING btree ("resource_id");
  CREATE INDEX "audit_logs_timestamp_idx" ON "audit_logs" USING btree ("timestamp");
  CREATE INDEX "audit_logs_updated_at_idx" ON "audit_logs" USING btree ("updated_at");
  CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs" USING btree ("created_at");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_jobs_log_order_idx" ON "payload_jobs_log" USING btree ("_order");
  CREATE INDEX "payload_jobs_log_parent_id_idx" ON "payload_jobs_log" USING btree ("_parent_id");
  CREATE INDEX "payload_jobs_completed_at_idx" ON "payload_jobs" USING btree ("completed_at");
  CREATE INDEX "payload_jobs_total_tried_idx" ON "payload_jobs" USING btree ("total_tried");
  CREATE INDEX "payload_jobs_has_error_idx" ON "payload_jobs" USING btree ("has_error");
  CREATE INDEX "payload_jobs_task_slug_idx" ON "payload_jobs" USING btree ("task_slug");
  CREATE INDEX "payload_jobs_queue_idx" ON "payload_jobs" USING btree ("queue");
  CREATE INDEX "payload_jobs_wait_until_idx" ON "payload_jobs" USING btree ("wait_until");
  CREATE INDEX "payload_jobs_processing_idx" ON "payload_jobs" USING btree ("processing");
  CREATE INDEX "payload_jobs_updated_at_idx" ON "payload_jobs" USING btree ("updated_at");
  CREATE INDEX "payload_jobs_created_at_idx" ON "payload_jobs" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_invitations_id_idx" ON "payload_locked_documents_rels" USING btree ("invitations_id");
  CREATE INDEX "payload_locked_documents_rels_roles_id_idx" ON "payload_locked_documents_rels" USING btree ("roles_id");
  CREATE INDEX "payload_locked_documents_rels_permissions_id_idx" ON "payload_locked_documents_rels" USING btree ("permissions_id");
  CREATE INDEX "payload_locked_documents_rels_role_permissions_id_idx" ON "payload_locked_documents_rels" USING btree ("role_permissions_id");
  CREATE INDEX "payload_locked_documents_rels_teams_id_idx" ON "payload_locked_documents_rels" USING btree ("teams_id");
  CREATE INDEX "payload_locked_documents_rels_projects_id_idx" ON "payload_locked_documents_rels" USING btree ("projects_id");
  CREATE INDEX "payload_locked_documents_rels_tasks_id_idx" ON "payload_locked_documents_rels" USING btree ("tasks_id");
  CREATE INDEX "payload_locked_documents_rels_task_series_id_idx" ON "payload_locked_documents_rels" USING btree ("task_series_id");
  CREATE INDEX "payload_locked_documents_rels_task_statuses_id_idx" ON "payload_locked_documents_rels" USING btree ("task_statuses_id");
  CREATE INDEX "payload_locked_documents_rels_note_folders_id_idx" ON "payload_locked_documents_rels" USING btree ("note_folders_id");
  CREATE INDEX "payload_locked_documents_rels_notes_id_idx" ON "payload_locked_documents_rels" USING btree ("notes_id");
  CREATE INDEX "payload_locked_documents_rels_categories_id_idx" ON "payload_locked_documents_rels" USING btree ("categories_id");
  CREATE INDEX "payload_locked_documents_rels_tags_id_idx" ON "payload_locked_documents_rels" USING btree ("tags_id");
  CREATE INDEX "payload_locked_documents_rels_comments_id_idx" ON "payload_locked_documents_rels" USING btree ("comments_id");
  CREATE INDEX "payload_locked_documents_rels_notifications_id_idx" ON "payload_locked_documents_rels" USING btree ("notifications_id");
  CREATE INDEX "payload_locked_documents_rels_notification_template_cate_idx" ON "payload_locked_documents_rels" USING btree ("notification_template_categories_id");
  CREATE INDEX "payload_locked_documents_rels_notification_templates_id_idx" ON "payload_locked_documents_rels" USING btree ("notification_templates_id");
  CREATE INDEX "payload_locked_documents_rels_audit_logs_id_idx" ON "payload_locked_documents_rels" USING btree ("audit_logs_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "users_rels" CASCADE;
  DROP TABLE "invitations" CASCADE;
  DROP TABLE "invitations_rels" CASCADE;
  DROP TABLE "roles" CASCADE;
  DROP TABLE "permissions" CASCADE;
  DROP TABLE "role_permissions" CASCADE;
  DROP TABLE "role_permissions_rels" CASCADE;
  DROP TABLE "teams" CASCADE;
  DROP TABLE "projects" CASCADE;
  DROP TABLE "projects_rels" CASCADE;
  DROP TABLE "tasks_time_entries" CASCADE;
  DROP TABLE "tasks" CASCADE;
  DROP TABLE "tasks_rels" CASCADE;
  DROP TABLE "task_series" CASCADE;
  DROP TABLE "task_statuses" CASCADE;
  DROP TABLE "note_folders" CASCADE;
  DROP TABLE "notes" CASCADE;
  DROP TABLE "notes_rels" CASCADE;
  DROP TABLE "categories" CASCADE;
  DROP TABLE "tags" CASCADE;
  DROP TABLE "comments" CASCADE;
  DROP TABLE "comments_rels" CASCADE;
  DROP TABLE "notifications" CASCADE;
  DROP TABLE "notification_template_categories_channels" CASCADE;
  DROP TABLE "notification_template_categories_subcategories" CASCADE;
  DROP TABLE "notification_template_categories" CASCADE;
  DROP TABLE "notification_templates_channels" CASCADE;
  DROP TABLE "notification_templates_variables" CASCADE;
  DROP TABLE "notification_templates" CASCADE;
  DROP TABLE "audit_logs" CASCADE;
  DROP TABLE "media" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_jobs_log" CASCADE;
  DROP TABLE "payload_jobs" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "payload_jobs_stats" CASCADE;
  DROP TYPE "public"."enum_users_status";
  DROP TYPE "public"."enum_invitations_status";
  DROP TYPE "public"."enum_invitations_email_delivery_status";
  DROP TYPE "public"."enum_roles_status";
  DROP TYPE "public"."enum_role_permissions_scope";
  DROP TYPE "public"."enum_teams_status";
  DROP TYPE "public"."enum_projects_status";
  DROP TYPE "public"."enum_projects_priority";
  DROP TYPE "public"."enum_tasks_priority";
  DROP TYPE "public"."enum_task_series_repeat_type";
  DROP TYPE "public"."enum_task_series_end_type";
  DROP TYPE "public"."enum_note_folders_color";
  DROP TYPE "public"."enum_notes_visibility";
  DROP TYPE "public"."enum_categories_applicable_to";
  DROP TYPE "public"."enum_tags_applicable_to";
  DROP TYPE "public"."enum_notifications_type";
  DROP TYPE "public"."enum_notification_template_categories_channels";
  DROP TYPE "public"."enum_notification_template_categories_type";
  DROP TYPE "public"."enum_notification_template_categories_status";
  DROP TYPE "public"."enum_notification_templates_channels";
  DROP TYPE "public"."enum_notification_templates_type";
  DROP TYPE "public"."enum_notification_templates_status";
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  DROP TYPE "public"."enum_payload_jobs_log_state";
  DROP TYPE "public"."enum_payload_jobs_task_slug";`)
}
