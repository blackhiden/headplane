CREATE TABLE `policy_history` (
	`id` text PRIMARY KEY NOT NULL,
	`policy` text NOT NULL,
	`note` text,
	`created_at` integer NOT NULL
);
