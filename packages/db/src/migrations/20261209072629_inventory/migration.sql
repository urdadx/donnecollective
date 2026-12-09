CREATE TABLE `inventory` (
	`product_id` text NOT NULL,
	`color` text DEFAULT '' NOT NULL,
	`size` text DEFAULT '' NOT NULL,
	`quantity` integer DEFAULT 0 NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	CONSTRAINT `inventory_pk` PRIMARY KEY(`product_id`, `color`, `size`),
	CONSTRAINT `fk_inventory_product_id_product_id_fk` FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON DELETE CASCADE,
	CONSTRAINT "inventory_quantity_not_negative" CHECK("quantity" >= 0)
);
--> statement-breakpoint
ALTER TABLE `order` ADD `stock_state` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `order` ADD `stock_shortfall` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `order_item` ADD `stock_held` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `product` ADD `track_stock` integer DEFAULT false NOT NULL;