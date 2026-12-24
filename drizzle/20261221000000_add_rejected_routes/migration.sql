CREATE TABLE `rejected_routes` (
	`node_id` text NOT NULL,
	`route` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`node_id`, `route`)
);
