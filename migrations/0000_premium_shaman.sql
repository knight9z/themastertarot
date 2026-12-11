-- Sinh bằng `npm run db:generate` (drizzle-kit) từ src/server/db/schema.ts; không sửa tay.
-- Mọi CHECK, kể cả CHECK dùng hàm JSON (loc_text, loc_list) và GLOB (slug) của
-- database-design.md mục 2.1–2.2, đều khai báo bằng check() trong schema.ts nên drizzle-kit
-- tự sinh: file này không có phần viết tay để lần generate sau làm mất.
CREATE TABLE `admin_users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text COLLATE NOCASE NOT NULL,
	`display_name` text NOT NULL,
	`role` text NOT NULL,
	`reader_id` text,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`reader_id`) REFERENCES `readers`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "admin_users_email_format" CHECK("admin_users"."email" LIKE '%_@_%'),
	CONSTRAINT "admin_users_display_name_length" CHECK(length(trim("admin_users"."display_name")) BETWEEN 1 AND 80),
	CONSTRAINT "admin_users_role" CHECK("admin_users"."role" IN ('owner', 'reader')),
	CONSTRAINT "admin_users_is_active_bool" CHECK("admin_users"."is_active" IN (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `admin_users_email_unique` ON `admin_users` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_admin_users_reader` ON `admin_users` (`reader_id`) WHERE "admin_users"."reader_id" IS NOT NULL;--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`occurred_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`actor_email` text NOT NULL,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`before_json` text,
	`after_json` text,
	CONSTRAINT "audit_log_action" CHECK("audit_log"."action" IN ('create', 'update', 'delete')),
	CONSTRAINT "audit_log_entity_type" CHECK("audit_log"."entity_type" IN ('reader', 'package', 'lineage', 'tool', 'category', 'topic', 'draw_guide', 'blessing', 'site_content', 'site_settings', 'media')),
	CONSTRAINT "audit_log_before_json_valid" CHECK("audit_log"."before_json" IS NULL OR (json_valid("audit_log"."before_json"))),
	CONSTRAINT "audit_log_after_json_valid" CHECK("audit_log"."after_json" IS NULL OR (json_valid("audit_log"."after_json")))
);
--> statement-breakpoint
CREATE INDEX `idx_audit_entity` ON `audit_log` (`entity_type`,`entity_id`,"occurred_at" desc);--> statement-breakpoint
CREATE INDEX `idx_audit_time` ON `audit_log` ("occurred_at" desc);--> statement-breakpoint
CREATE TABLE `blessings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`text` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "blessings_text_loc" CHECK(json_valid("blessings"."text") AND json_type("blessings"."text", '$.vi') IS 'text' AND length(trim(json_extract("blessings"."text", '$.vi'))) > 0),
	CONSTRAINT "blessings_is_active_bool" CHECK("blessings"."is_active" IN (0, 1))
);
--> statement-breakpoint
CREATE INDEX `idx_blessings_active` ON `blessings` (`id`) WHERE "blessings"."is_active" = 1;--> statement-breakpoint
CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "categories_id_slug" CHECK(length("categories"."id") BETWEEN 2 AND 64 AND "categories"."id" NOT GLOB '*[^a-z0-9-]*'),
	CONSTRAINT "categories_name_loc" CHECK(json_valid("categories"."name") AND json_type("categories"."name", '$.vi') IS 'text' AND length(trim(json_extract("categories"."name", '$.vi'))) > 0)
);
--> statement-breakpoint
CREATE TABLE `draw_guide_infographics` (
	`method` text NOT NULL,
	`media_id` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`method`, `media_id`),
	FOREIGN KEY (`method`) REFERENCES `draw_guides`(`method`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`media_id`) REFERENCES `media`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `draw_guides` (
	`method` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`author` text,
	`option_reader_draws` text,
	`option_self_draw` text,
	`body` text,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "draw_guides_method" CHECK("draw_guides"."method" IN ('tarot', 'astrology', 'i_ching')),
	CONSTRAINT "draw_guides_title_loc" CHECK(json_valid("draw_guides"."title") AND json_type("draw_guides"."title", '$.vi') IS 'text' AND length(trim(json_extract("draw_guides"."title", '$.vi'))) > 0),
	CONSTRAINT "draw_guides_option_reader_draws_loc" CHECK("draw_guides"."option_reader_draws" IS NULL OR (json_valid("draw_guides"."option_reader_draws") AND json_type("draw_guides"."option_reader_draws", '$.vi') IS 'text' AND length(trim(json_extract("draw_guides"."option_reader_draws", '$.vi'))) > 0)),
	CONSTRAINT "draw_guides_option_self_draw_loc" CHECK("draw_guides"."option_self_draw" IS NULL OR (json_valid("draw_guides"."option_self_draw") AND json_type("draw_guides"."option_self_draw", '$.vi') IS 'text' AND length(trim(json_extract("draw_guides"."option_self_draw", '$.vi'))) > 0)),
	CONSTRAINT "draw_guides_body_loc" CHECK("draw_guides"."body" IS NULL OR (json_valid("draw_guides"."body") AND json_type("draw_guides"."body", '$.vi') IS 'text' AND length(trim(json_extract("draw_guides"."body", '$.vi'))) > 0))
);
--> statement-breakpoint
CREATE TABLE `lineages` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`figure` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "lineages_id_slug" CHECK(length("lineages"."id") BETWEEN 2 AND 64 AND "lineages"."id" NOT GLOB '*[^a-z0-9-]*'),
	CONSTRAINT "lineages_name_loc" CHECK(json_valid("lineages"."name") AND json_type("lineages"."name", '$.vi') IS 'text' AND length(trim(json_extract("lineages"."name", '$.vi'))) > 0),
	CONSTRAINT "lineages_figure_loc" CHECK(json_valid("lineages"."figure") AND json_type("lineages"."figure", '$.vi') IS 'text' AND length(trim(json_extract("lineages"."figure", '$.vi'))) > 0)
);
--> statement-breakpoint
CREATE TABLE `media` (
	`id` text PRIMARY KEY NOT NULL,
	`r2_key` text NOT NULL,
	`kind` text NOT NULL,
	`content_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`width` integer,
	`height` integer,
	`original_filename` text,
	`uploaded_by` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "media_kind" CHECK("media"."kind" IN ('image', 'audio')),
	CONSTRAINT "media_content_type" CHECK("media"."content_type" IN ('image/jpeg', 'image/png', 'image/webp', 'audio/mpeg', 'audio/mp4')),
	CONSTRAINT "media_size_bytes_positive" CHECK("media"."size_bytes" > 0),
	CONSTRAINT "media_width_positive" CHECK("media"."width" IS NULL OR "media"."width" > 0),
	CONSTRAINT "media_height_positive" CHECK("media"."height" IS NULL OR "media"."height" > 0),
	CONSTRAINT "media_original_filename_length" CHECK("media"."original_filename" IS NULL OR length("media"."original_filename") <= 255),
	CONSTRAINT "media_kind_type" CHECK(("media"."kind" = 'image' AND "media"."content_type" LIKE 'image/%') OR ("media"."kind" = 'audio' AND "media"."content_type" IN ('audio/mpeg', 'audio/mp4')))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `media_r2_key_unique` ON `media` (`r2_key`);--> statement-breakpoint
CREATE INDEX `idx_media_kind_created` ON `media` (`kind`,"created_at" desc);--> statement-breakpoint
CREATE TABLE `offerings` (
	`reader_id` text NOT NULL,
	`package_id` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	PRIMARY KEY(`reader_id`, `package_id`),
	FOREIGN KEY (`reader_id`) REFERENCES `readers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`package_id`) REFERENCES `packages`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "offerings_is_active_bool" CHECK("offerings"."is_active" IN (0, 1))
);
--> statement-breakpoint
CREATE INDEX `idx_offerings_package` ON `offerings` (`package_id`);--> statement-breakpoint
CREATE TABLE `packages` (
	`id` text PRIMARY KEY NOT NULL,
	`category_id` text NOT NULL,
	`name` text NOT NULL,
	`summary` text,
	`description` text,
	`method` text NOT NULL,
	`price_vnd` integer,
	`max_questions` integer,
	`deliverables` text DEFAULT '[]' NOT NULL,
	`turnaround_days_min` integer DEFAULT 3 NOT NULL,
	`turnaround_days_max` integer DEFAULT 5 NOT NULL,
	`follow_up_scope` text,
	`is_active` integer DEFAULT false NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "packages_id_slug" CHECK(length("packages"."id") BETWEEN 2 AND 64 AND "packages"."id" NOT GLOB '*[^a-z0-9-]*'),
	CONSTRAINT "packages_name_loc" CHECK(json_valid("packages"."name") AND json_type("packages"."name", '$.vi') IS 'text' AND length(trim(json_extract("packages"."name", '$.vi'))) > 0),
	CONSTRAINT "packages_summary_loc" CHECK("packages"."summary" IS NULL OR (json_valid("packages"."summary") AND json_type("packages"."summary", '$.vi') IS 'text' AND length(trim(json_extract("packages"."summary", '$.vi'))) > 0)),
	CONSTRAINT "packages_description_loc" CHECK("packages"."description" IS NULL OR (json_valid("packages"."description") AND json_type("packages"."description", '$.vi') IS 'text' AND length(trim(json_extract("packages"."description", '$.vi'))) > 0)),
	CONSTRAINT "packages_method" CHECK("packages"."method" IN ('tarot', 'astrology', 'mixed', 'other')),
	CONSTRAINT "packages_price_vnd_positive" CHECK("packages"."price_vnd" IS NULL OR "packages"."price_vnd" > 0),
	CONSTRAINT "packages_max_questions_positive" CHECK("packages"."max_questions" IS NULL OR "packages"."max_questions" > 0),
	CONSTRAINT "packages_deliverables_array" CHECK(json_valid("packages"."deliverables") AND json_type("packages"."deliverables") = 'array'),
	CONSTRAINT "packages_follow_up_scope_loc" CHECK("packages"."follow_up_scope" IS NULL OR (json_valid("packages"."follow_up_scope") AND json_type("packages"."follow_up_scope", '$.vi') IS 'text' AND length(trim(json_extract("packages"."follow_up_scope", '$.vi'))) > 0)),
	CONSTRAINT "packages_is_active_bool" CHECK("packages"."is_active" IN (0, 1)),
	CONSTRAINT "packages_turnaround" CHECK("packages"."turnaround_days_min" >= 1 AND "packages"."turnaround_days_min" <= "packages"."turnaround_days_max"),
	CONSTRAINT "packages_active_complete" CHECK("packages"."is_active" = 0 OR ("packages"."summary" IS NOT NULL AND "packages"."description" IS NOT NULL AND json_array_length("packages"."deliverables") >= 1))
);
--> statement-breakpoint
CREATE INDEX `idx_packages_category_order` ON `packages` (`category_id`,`sort_order`) WHERE "packages"."is_active" = 1;--> statement-breakpoint
CREATE TABLE `reader_deck_photos` (
	`reader_id` text NOT NULL,
	`media_id` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`reader_id`, `media_id`),
	FOREIGN KEY (`reader_id`) REFERENCES `readers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`media_id`) REFERENCES `media`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `reader_tools` (
	`reader_id` text NOT NULL,
	`tool_id` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`reader_id`, `tool_id`),
	FOREIGN KEY (`reader_id`) REFERENCES `readers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tool_id`) REFERENCES `tools`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `idx_reader_tools_tool` ON `reader_tools` (`tool_id`);--> statement-breakpoint
CREATE TABLE `readers` (
	`id` text PRIMARY KEY NOT NULL,
	`display_name` text NOT NULL,
	`lineage_id` text NOT NULL,
	`short_bio` text,
	`full_bio` text,
	`specialties` text,
	`suited_audience` text,
	`thumbnail_id` text,
	`intro_audio_id` text,
	`connection_audio_id` text,
	`is_active` integer DEFAULT false NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`lineage_id`) REFERENCES `lineages`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`thumbnail_id`) REFERENCES `media`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`intro_audio_id`) REFERENCES `media`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`connection_audio_id`) REFERENCES `media`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "readers_id_slug" CHECK(length("readers"."id") BETWEEN 2 AND 64 AND "readers"."id" NOT GLOB '*[^a-z0-9-]*'),
	CONSTRAINT "readers_display_name_length" CHECK(length(trim("readers"."display_name")) BETWEEN 1 AND 80),
	CONSTRAINT "readers_short_bio_loc" CHECK("readers"."short_bio" IS NULL OR (json_valid("readers"."short_bio") AND json_type("readers"."short_bio", '$.vi') IS 'text' AND length(trim(json_extract("readers"."short_bio", '$.vi'))) > 0)),
	CONSTRAINT "readers_full_bio_loc" CHECK("readers"."full_bio" IS NULL OR (json_valid("readers"."full_bio") AND json_type("readers"."full_bio", '$.vi') IS 'text' AND length(trim(json_extract("readers"."full_bio", '$.vi'))) > 0)),
	CONSTRAINT "readers_specialties_loc" CHECK("readers"."specialties" IS NULL OR (json_valid("readers"."specialties") AND json_type("readers"."specialties", '$.vi') IS 'array')),
	CONSTRAINT "readers_suited_audience_loc" CHECK("readers"."suited_audience" IS NULL OR (json_valid("readers"."suited_audience") AND json_type("readers"."suited_audience", '$.vi') IS 'array')),
	CONSTRAINT "readers_is_active_bool" CHECK("readers"."is_active" IN (0, 1)),
	CONSTRAINT "readers_active_complete" CHECK("readers"."is_active" = 0 OR ("readers"."short_bio" IS NOT NULL AND "readers"."full_bio" IS NOT NULL AND "readers"."specialties" IS NOT NULL AND "readers"."thumbnail_id" IS NOT NULL AND "readers"."intro_audio_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX `idx_readers_lineage` ON `readers` (`lineage_id`);--> statement-breakpoint
CREATE INDEX `idx_readers_active_order` ON `readers` (`sort_order`) WHERE "readers"."is_active" = 1;--> statement-breakpoint
CREATE TABLE `site_content` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "site_content_key" CHECK("site_content"."key" IN ('tagline', 'mission', 'philosophy', 'reading_principles', 'process_steps', 'reader_choice_guidance', 'result_delivery', 'energy_connection', 'payment_summary', 'scope_disclaimer')),
	CONSTRAINT "site_content_value_loc" CHECK("site_content"."value" IS NULL OR (json_valid("site_content"."value") AND json_type("site_content"."value", '$.vi') IS 'text' AND length(trim(json_extract("site_content"."value", '$.vi'))) > 0))
);
--> statement-breakpoint
CREATE TABLE `site_settings` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`booking_form_url` text NOT NULL,
	`fanpage_url` text,
	`messenger_url` text,
	`contact_email` text,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "site_settings_singleton" CHECK("site_settings"."id" = 1),
	CONSTRAINT "site_settings_booking_form_url_https" CHECK("site_settings"."booking_form_url" LIKE 'https://_%'),
	CONSTRAINT "site_settings_fanpage_url_https" CHECK("site_settings"."fanpage_url" IS NULL OR ("site_settings"."fanpage_url" LIKE 'https://_%')),
	CONSTRAINT "site_settings_messenger_url_https" CHECK("site_settings"."messenger_url" IS NULL OR ("site_settings"."messenger_url" LIKE 'https://_%')),
	CONSTRAINT "site_settings_contact_email_format" CHECK("site_settings"."contact_email" IS NULL OR ("site_settings"."contact_email" LIKE '%_@_%'))
);
--> statement-breakpoint
CREATE TABLE `tool_photos` (
	`tool_id` text NOT NULL,
	`media_id` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`tool_id`, `media_id`),
	FOREIGN KEY (`tool_id`) REFERENCES `tools`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`media_id`) REFERENCES `media`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `tools` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "tools_id_slug" CHECK(length("tools"."id") BETWEEN 2 AND 64 AND "tools"."id" NOT GLOB '*[^a-z0-9-]*'),
	CONSTRAINT "tools_name_loc" CHECK(json_valid("tools"."name") AND json_type("tools"."name", '$.vi') IS 'text' AND length(trim(json_extract("tools"."name", '$.vi'))) > 0),
	CONSTRAINT "tools_type" CHECK("tools"."type" IN ('tarot_deck', 'oracle_deck', 'i_ching', 'astrology', 'other'))
);
--> statement-breakpoint
CREATE TABLE `topics` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "topics_id_slug" CHECK(length("topics"."id") BETWEEN 2 AND 64 AND "topics"."id" NOT GLOB '*[^a-z0-9-]*'),
	CONSTRAINT "topics_name_loc" CHECK(json_valid("topics"."name") AND json_type("topics"."name", '$.vi') IS 'text' AND length(trim(json_extract("topics"."name", '$.vi'))) > 0)
);
