CREATE TABLE `staff_schedules` (
	`id` varchar(36) NOT NULL,
	`staff_id` varchar(36) NOT NULL,
	`start_time` varchar(5) NOT NULL,
	`end_time` varchar(5) NOT NULL,
	`work_days` varchar(20) NOT NULL DEFAULT '1,2,3,4,5',
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `staff_schedules_id` PRIMARY KEY(`id`),
	CONSTRAINT `staff_schedules_staff_idx` UNIQUE(`staff_id`)
);
--> statement-breakpoint
ALTER TABLE `staff_schedules` ADD CONSTRAINT `staff_schedules_staff_id_staff_profiles_id_fk` FOREIGN KEY (`staff_id`) REFERENCES `staff_profiles`(`id`) ON DELETE cascade ON UPDATE no action;