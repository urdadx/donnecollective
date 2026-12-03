CREATE TABLE `subscriber` (
	`id` text PRIMARY KEY,
	`email` text NOT NULL UNIQUE,
	`source` text DEFAULT 'popup' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
ALTER TABLE `product` ADD `images` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `product` ADD `fabric` text DEFAULT '95% cotton, 5% elastane' NOT NULL;--> statement-breakpoint
ALTER TABLE `product` ADD `weight` text DEFAULT '220 GSM' NOT NULL;--> statement-breakpoint
ALTER TABLE `product` ADD `fit` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `product` ADD `care` text DEFAULT '' NOT NULL;