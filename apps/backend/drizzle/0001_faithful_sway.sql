CREATE TABLE `campuses` (
	`id` varchar(36) NOT NULL,
	`name` varchar(150) NOT NULL,
	`code` varchar(30) NOT NULL,
	`address` varchar(500),
	`latitude` decimal(10,7) NOT NULL,
	`longitude` decimal(10,7) NOT NULL,
	`radius_meters` int NOT NULL DEFAULT 200,
	`gps_accuracy_threshold` int NOT NULL DEFAULT 150,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `campuses_id` PRIMARY KEY(`id`),
	CONSTRAINT `campuses_code_idx` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `classrooms` ADD `campus_id` varchar(36);--> statement-breakpoint
ALTER TABLE `classrooms` ADD CONSTRAINT `classrooms_campus_id_campuses_id_fk` FOREIGN KEY (`campus_id`) REFERENCES `campuses`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `classrooms_campus_idx` ON `classrooms` (`campus_id`);