CREATE TABLE `applications` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`username` text NOT NULL,
	`contact` text NOT NULL,
	`experience` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pending_application_username` ON `applications` (`username`) WHERE "applications"."status"='pending';--> statement-breakpoint
CREATE TABLE `business_rules` (
	`id` integer PRIMARY KEY NOT NULL,
	`commission_bps` integer DEFAULT 3000 NOT NULL,
	`wholesale_discount_bps` integer DEFAULT 3000 NOT NULL,
	`qualifying_sales` integer DEFAULT 5 NOT NULL,
	`hold_days` integer DEFAULT 14 NOT NULL,
	`wholesale_enabled` integer DEFAULT false NOT NULL,
	`version` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `order_meta` (
	`order_id` text PRIMARY KEY NOT NULL,
	`channel` text NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`purchase_code` text,
	`reseller_member_id` text,
	`commission_bps` integer DEFAULT 0 NOT NULL,
	`commission_cents` integer DEFAULT 0 NOT NULL,
	`hold_days` integer DEFAULT 14 NOT NULL,
	`discount_bps` integer DEFAULT 0 NOT NULL,
	`payment_method` text DEFAULT 'coordinate' NOT NULL,
	`payment_status` text DEFAULT 'unpaid' NOT NULL,
	`payment_id` text,
	`payment_link` text,
	`delivery_method` text DEFAULT 'coordinate' NOT NULL,
	`delivery_address` text DEFAULT '' NOT NULL,
	`fulfillment` text DEFAULT 'pending' NOT NULL,
	`delivered_at` text,
	`eligible_at` text,
	`verified` integer DEFAULT false NOT NULL,
	`commission_paid_at` text,
	`payout_reference` text,
	`version` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `order_meta_purchase_code_unique` ON `order_meta` (`purchase_code`);--> statement-breakpoint
CREATE UNIQUE INDEX `order_meta_payment_id_unique` ON `order_meta` (`payment_id`);--> statement-breakpoint
CREATE TABLE `reseller_profiles` (
	`member_id` text PRIMARY KEY NOT NULL,
	`wholesale_approved` integer DEFAULT false NOT NULL,
	`suspended` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `return_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`reason` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`owner_note` text DEFAULT '' NOT NULL,
	`refund_reference` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `return_requests_order_id_unique` ON `return_requests` (`order_id`);--> statement-breakpoint
ALTER TABLE `notifications` ADD `recipient_member_id` text;--> statement-breakpoint
ALTER TABLE `notifications` ADD `target` text DEFAULT 'orders' NOT NULL;
--> statement-breakpoint
INSERT INTO business_rules (id) VALUES (1);
--> statement-breakpoint
CREATE TRIGGER commerce_cancel_validate BEFORE UPDATE OF fulfillment ON order_meta
WHEN NEW.fulfillment='cancelled' AND OLD.fulfillment!='cancelled'
BEGIN
 SELECT CASE WHEN OLD.payment_status!='unpaid' OR OLD.fulfillment='delivered' OR OLD.payment_link IS NOT NULL THEN RAISE(ABORT,'cannot_cancel_paid') END;
END;
--> statement-breakpoint
CREATE TRIGGER commerce_cancel_release AFTER UPDATE OF fulfillment ON order_meta
WHEN NEW.fulfillment='cancelled' AND OLD.fulfillment!='cancelled' AND EXISTS(SELECT 1 FROM orders WHERE id=NEW.order_id AND status='confirmed')
BEGIN
 UPDATE products SET quantity=quantity+(SELECT oi.quantity FROM order_items oi WHERE oi.order_id=NEW.order_id AND oi.product_id=products.id),version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id IN (SELECT product_id FROM order_items WHERE order_id=NEW.order_id);
END;
--> statement-breakpoint
CREATE TRIGGER return_received_restock AFTER UPDATE OF status ON return_requests
WHEN NEW.status='received' AND OLD.status='approved'
BEGIN
 UPDATE products SET quantity=quantity+(SELECT oi.quantity FROM order_items oi WHERE oi.order_id=NEW.order_id AND oi.product_id=products.id),status='service',version=version+1,updated_at=NEW.updated_at WHERE id IN (SELECT product_id FROM order_items WHERE order_id=NEW.order_id);
END;

--> statement-breakpoint
CREATE TRIGGER application_decision_once BEFORE UPDATE OF status ON applications
WHEN OLD.status!='pending'
BEGIN SELECT RAISE(ABORT,'application_already_decided'); END;
--> statement-breakpoint
INSERT INTO order_meta (order_id,channel,reseller_member_id,commission_bps,commission_cents)
SELECT o.id,'legacy',m.id,0,0 FROM orders o LEFT JOIN members m ON m.user_id=o.user_id AND m.role='reseller';
