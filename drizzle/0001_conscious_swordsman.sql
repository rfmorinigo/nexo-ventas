ALTER TABLE `products` ADD `equipment` text;--> statement-breakpoint
ALTER TABLE `products` ADD `stock_alert_enabled` integer DEFAULT false NOT NULL;