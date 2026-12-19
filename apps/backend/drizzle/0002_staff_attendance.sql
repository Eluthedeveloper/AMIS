CREATE TABLE `staff_attendance` (
	`id` varchar(36) NOT NULL,
	`staff_id` varchar(36) NOT NULL,
	`attendance_date` varchar(10) NOT NULL,
	`check_in_at` datetime,
	`check_out_at` datetime,
	`staff_attendance_status` enum('CHECKED_IN','CHECKED_OUT','MISSING_CHECK_OUT') NOT NULL DEFAULT 'CHECKED_IN',
	`gps_verified` boolean NOT NULL DEFAULT false,
	`qr_verified` boolean NOT NULL DEFAULT false,
	`check_in_latitude` decimal(10,7),
	`check_in_longitude` decimal(10,7),
	`check_in_accuracy` decimal(8,2),
	`check_in_distance` decimal(10,2),
	`check_out_latitude` decimal(10,7),
	`check_out_longitude` decimal(10,7),
	`check_out_distance` decimal(10,2),
	`notes` varchar(500),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `staff_attendance_id` PRIMARY KEY(`id`),
	CONSTRAINT `staff_attendance_unique_idx` UNIQUE(`staff_id`,`attendance_date`)
);
--> statement-breakpoint
CREATE TABLE `staff_attendance_events` (
	`id` varchar(36) NOT NULL,
	`attendance_id` varchar(36) NOT NULL,
	`event_type` varchar(40) NOT NULL,
	`actor_id` varchar(36),
	`metadata` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `staff_attendance_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `staff_profiles` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`employee_id` varchar(30) NOT NULL,
	`department_id` varchar(36),
	`phone` varchar(30),
	`position` varchar(120),
	`status` enum('ACTIVE','INACTIVE','SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
	`hire_date` datetime,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `staff_profiles_id` PRIMARY KEY(`id`),
	CONSTRAINT `staff_profiles_user_idx` UNIQUE(`user_id`),
	CONSTRAINT `staff_profiles_employee_idx` UNIQUE(`employee_id`)
);
--> statement-breakpoint
CREATE TABLE `staff_qr_tokens` (
	`id` varchar(36) NOT NULL,
	`token_hash` varchar(255) NOT NULL,
	`expires_at` datetime NOT NULL,
	`used_at` datetime,
	`used_by` varchar(36),
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `staff_qr_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `staff_qr_token_idx` UNIQUE(`token_hash`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('SUPER_ADMIN','ADMIN','TEACHER','STAFF') NOT NULL DEFAULT 'TEACHER';--> statement-breakpoint
ALTER TABLE `staff_attendance` ADD CONSTRAINT `staff_attendance_staff_id_staff_profiles_id_fk` FOREIGN KEY (`staff_id`) REFERENCES `staff_profiles`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff_attendance_events` ADD CONSTRAINT `staff_attendance_events_attendance_id_staff_attendance_id_fk` FOREIGN KEY (`attendance_id`) REFERENCES `staff_attendance`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff_profiles` ADD CONSTRAINT `staff_profiles_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff_profiles` ADD CONSTRAINT `staff_profiles_department_id_departments_id_fk` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `staff_attendance_date_idx` ON `staff_attendance` (`attendance_date`);--> statement-breakpoint
CREATE INDEX `staff_attendance_status_idx` ON `staff_attendance` (`staff_attendance_status`);--> statement-breakpoint
CREATE INDEX `staff_attendance_events_idx` ON `staff_attendance_events` (`attendance_id`);--> statement-breakpoint
CREATE INDEX `staff_profiles_dept_idx` ON `staff_profiles` (`department_id`);