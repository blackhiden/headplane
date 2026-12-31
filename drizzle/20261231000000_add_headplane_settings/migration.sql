CREATE TABLE `headplane_settings` (
	`id` integer PRIMARY KEY CHECK (`id` = 1) NOT NULL,
	`username` text,
	`name` text,
	`avatar` text,
	`theme` text DEFAULT 'light' NOT NULL
);
