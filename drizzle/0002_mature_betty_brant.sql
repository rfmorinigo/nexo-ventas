CREATE TABLE `notification_reads` (
	`id` text PRIMARY KEY NOT NULL,
	`notification_id` text NOT NULL,
	`member_id` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`notification_id`) REFERENCES `notifications`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notification_recipient` ON `notification_reads` (`notification_id`,`member_id`);--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`title` text NOT NULL,
	`detail` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_order_id_unique` ON `notifications` (`order_id`);--> statement-breakpoint
CREATE INDEX `notifications_created` ON `notifications` (`created_at`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_members` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`owner_slot` integer,
	`created_at` text NOT NULL,
	CONSTRAINT "valid_role" CHECK("__new_members"."role" IN ('admin','owner','reseller')),
	CONSTRAINT "valid_owner_slot" CHECK(("__new_members"."role" = 'owner' AND "__new_members"."owner_slot" IN (1,2)) OR ("__new_members"."role" IN ('admin','reseller') AND "__new_members"."owner_slot" IS NULL))
);
--> statement-breakpoint
INSERT INTO `__new_members`("id", "user_id", "email", "name", "role", "owner_slot", "created_at") SELECT "id", "user_id", "email", "name", CASE WHEN "owner_slot"=1 THEN 'admin' ELSE "role" END, CASE WHEN "owner_slot"=1 THEN NULL ELSE "owner_slot" END, "created_at" FROM `members`;--> statement-breakpoint
DROP TABLE `members`;--> statement-breakpoint
ALTER TABLE `__new_members` RENAME TO `members`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `members_user_id_unique` ON `members` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `members_email_unique` ON `members` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `members_owner_slot_unique` ON `members` (`owner_slot`);--> statement-breakpoint
CREATE UNIQUE INDEX `single_admin` ON `members` (`role`) WHERE "members"."role" = 'admin';