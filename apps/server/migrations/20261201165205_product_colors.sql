ALTER TABLE `order_item` ADD `color` text;--> statement-breakpoint
ALTER TABLE `product` ADD `colors` text DEFAULT '[]' NOT NULL;