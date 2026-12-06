CREATE TABLE `activity` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text NOT NULL,
	`actor_name` text NOT NULL,
	`action` text NOT NULL,
	`entity_id` text NOT NULL,
	`detail` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `activity_created` ON `activity` (`created_at`);--> statement-breakpoint
CREATE TABLE `members` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`owner_slot` integer,
	`created_at` text NOT NULL,
	CONSTRAINT "valid_role" CHECK("members"."role" IN ('owner','reseller')),
	CONSTRAINT "valid_owner_slot" CHECK(("members"."role" = 'owner' AND "members"."owner_slot" IN (1,2)) OR ("members"."role" = 'reseller' AND "members"."owner_slot" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `members_user_id_unique` ON `members` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `members_email_unique` ON `members` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `members_owner_slot_unique` ON `members` (`owner_slot`);--> statement-breakpoint
CREATE TABLE `order_items` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`product_id` text NOT NULL,
	`name` text NOT NULL,
	`sku` text NOT NULL,
	`quantity` integer NOT NULL,
	`price_cents` integer NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "positive_line_quantity" CHECK("order_items"."quantity" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `order_product` ON `order_items` (`order_id`,`product_id`);--> statement-breakpoint
CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`number` integer NOT NULL,
	`user_id` text NOT NULL,
	`customer` text NOT NULL,
	`contact` text NOT NULL,
	`notes` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`total_cents` integer NOT NULL,
	`idempotency_key` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "valid_order_status" CHECK("orders"."status" IN ('pending','confirmed','cancelled'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `orders_number_unique` ON `orders` (`number`);--> statement-breakpoint
CREATE UNIQUE INDEX `order_request_key` ON `orders` (`user_id`,`idempotency_key`);--> statement-breakpoint
CREATE INDEX `orders_user_status` ON `orders` (`user_id`,`status`);--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`sku` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`brand` text NOT NULL,
	`specs` text NOT NULL,
	`condition` text NOT NULL,
	`location` text NOT NULL,
	`price_cents` integer NOT NULL,
	`quantity` integer NOT NULL,
	`min_stock` integer DEFAULT 1 NOT NULL,
	`status` text DEFAULT 'available' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "nonnegative_stock" CHECK("products"."quantity" >= 0 AND "products"."quantity" <= 100000),
	CONSTRAINT "nonnegative_price" CHECK("products"."price_cents" > 0 AND "products"."price_cents" <= 100000000000),
	CONSTRAINT "valid_product_status" CHECK("products"."status" IN ('available','service','archived'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `products_sku_unique` ON `products` (`sku`);--> statement-breakpoint
CREATE INDEX `products_category_status` ON `products` (`category`,`status`);
--> statement-breakpoint
-- An order changes state once; stock is checked and deducted inside the same transaction.
CREATE TRIGGER orders_validate_transition BEFORE UPDATE OF status ON orders
WHEN NEW.status != OLD.status
BEGIN
 SELECT CASE WHEN OLD.status != 'pending' OR NEW.status NOT IN ('confirmed','cancelled') THEN RAISE(ABORT,'invalid_transition') END;
 SELECT CASE WHEN NEW.status = 'confirmed' AND (
  NOT EXISTS(SELECT 1 FROM order_items WHERE order_id=NEW.id) OR
  EXISTS(SELECT 1 FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id=NEW.id AND (p.status != 'available' OR p.quantity < oi.quantity))
 ) THEN RAISE(ABORT,'insufficient_stock') END;
END;
--> statement-breakpoint
CREATE TRIGGER orders_deduct_stock AFTER UPDATE OF status ON orders
WHEN OLD.status = 'pending' AND NEW.status = 'confirmed'
BEGIN
 UPDATE products SET quantity=quantity-(SELECT oi.quantity FROM order_items oi WHERE oi.order_id=NEW.id AND oi.product_id=products.id),version=version+1,updated_at=NEW.updated_at
 WHERE id IN (SELECT product_id FROM order_items WHERE order_id=NEW.id);
END;
