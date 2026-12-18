CREATE TABLE `resource_annotations` (
	`resource_type` text NOT NULL,
	`resource_id` text NOT NULL,
	`groups` text NOT NULL,
	`note` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`resource_type`, `resource_id`)
);
