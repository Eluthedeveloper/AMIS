CREATE TABLE `academic_years` (
	`id` varchar(36) NOT NULL,
	`name` varchar(50) NOT NULL,
	`start_date` datetime NOT NULL,
	`end_date` datetime NOT NULL,
	`is_active` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `academic_years_id` PRIMARY KEY(`id`),
	CONSTRAINT `academic_years_name_idx` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `attendance_correction_requests` (
	`id` varchar(36) NOT NULL,
	`attendance_id` varchar(36),
	`schedule_id` varchar(36) NOT NULL,
	`teacher_id` varchar(36) NOT NULL,
	`lecture_date` varchar(10) NOT NULL,
	`status` enum('PENDING','APPROVED','REJECTED','INFO_REQUESTED') NOT NULL DEFAULT 'PENDING',
	`requested_start` datetime,
	`requested_end` datetime,
	`reason` text NOT NULL,
	`evidence_url` varchar(500),
	`admin_response` text,
	`reviewed_by` varchar(36),
	`reviewed_at` datetime,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `attendance_correction_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36),
	`action` varchar(100) NOT NULL,
	`entity` varchar(100),
	`entity_id` varchar(36),
	`details` text,
	`ip_address` varchar(64),
	`user_agent` varchar(500),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `auth_sessions` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token_hash` varchar(255) NOT NULL,
	`user_agent` varchar(500),
	`ip_address` varchar(64),
	`expires_at` datetime NOT NULL,
	`revoked_at` datetime,
	`replaced_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `auth_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `auth_sessions_token_idx` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `classrooms` (
	`id` varchar(36) NOT NULL,
	`name` varchar(100) NOT NULL,
	`code` varchar(30) NOT NULL,
	`building` varchar(100),
	`floor` varchar(30),
	`capacity` int DEFAULT 40,
	`latitude` decimal(10,7),
	`longitude` decimal(10,7),
	`radius_meters` int DEFAULT 50,
	`qr_enabled` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `classrooms_id` PRIMARY KEY(`id`),
	CONSTRAINT `classrooms_code_idx` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `departments` (
	`id` varchar(36) NOT NULL,
	`name` varchar(150) NOT NULL,
	`code` varchar(20) NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `departments_id` PRIMARY KEY(`id`),
	CONSTRAINT `departments_code_idx` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `gps_verification_records` (
	`id` varchar(36) NOT NULL,
	`attendance_id` varchar(36),
	`teacher_id` varchar(36) NOT NULL,
	`schedule_id` varchar(36),
	`latitude` decimal(10,7) NOT NULL,
	`longitude` decimal(10,7) NOT NULL,
	`accuracy` decimal(8,2),
	`distance` decimal(10,2) NOT NULL,
	`status` enum('VERIFIED','FAILED','SKIPPED') NOT NULL,
	`reason` varchar(255),
	`suspicious` boolean NOT NULL DEFAULT false,
	`ip_address` varchar(64),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `gps_verification_records_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `grades` (
	`id` varchar(36) NOT NULL,
	`name` varchar(50) NOT NULL,
	`level` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `grades_id` PRIMARY KEY(`id`),
	CONSTRAINT `grades_level_idx` UNIQUE(`level`)
);
--> statement-breakpoint
CREATE TABLE `lecture_attendance` (
	`id` varchar(36) NOT NULL,
	`schedule_id` varchar(36) NOT NULL,
	`schedule_version` int NOT NULL DEFAULT 1,
	`teacher_id` varchar(36) NOT NULL,
	`substitute_teacher_id` varchar(36),
	`lecture_date` varchar(10) NOT NULL,
	`subject_id` varchar(36) NOT NULL,
	`grade_id` varchar(36) NOT NULL,
	`section_id` varchar(36) NOT NULL,
	`classroom_id` varchar(36) NOT NULL,
	`scheduled_start` datetime NOT NULL,
	`scheduled_end` datetime NOT NULL,
	`actual_start` datetime,
	`actual_end` datetime,
	`status` enum('SCHEDULED','ON_TIME','LATE','MISSED','MISSING_SIGN_OUT','COMPLETED','CANCELLED','PENDING_REVIEW') NOT NULL DEFAULT 'SCHEDULED',
	`late_minutes` int NOT NULL DEFAULT 0,
	`early_leave_minutes` int NOT NULL DEFAULT 0,
	`gps_verified` boolean NOT NULL DEFAULT false,
	`qr_verified` boolean NOT NULL DEFAULT false,
	`start_latitude` decimal(10,7),
	`start_longitude` decimal(10,7),
	`start_accuracy` decimal(8,2),
	`start_distance` decimal(10,2),
	`end_latitude` decimal(10,7),
	`end_longitude` decimal(10,7),
	`end_distance` decimal(10,2),
	`notes` varchar(500),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lecture_attendance_id` PRIMARY KEY(`id`),
	CONSTRAINT `attendance_unique_idx` UNIQUE(`schedule_id`,`teacher_id`,`lecture_date`)
);
--> statement-breakpoint
CREATE TABLE `lecture_attendance_events` (
	`id` varchar(36) NOT NULL,
	`attendance_id` varchar(36) NOT NULL,
	`event_type` varchar(40) NOT NULL,
	`actor_id` varchar(36),
	`metadata` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lecture_attendance_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lecture_schedule_versions` (
	`id` varchar(36) NOT NULL,
	`schedule_id` varchar(36) NOT NULL,
	`version` int NOT NULL,
	`snapshot` text NOT NULL,
	`changed_by` varchar(36),
	`reason` varchar(500),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lecture_schedule_versions_id` PRIMARY KEY(`id`),
	CONSTRAINT `schedule_versions_uniq` UNIQUE(`schedule_id`,`version`)
);
--> statement-breakpoint
CREATE TABLE `lecture_schedules` (
	`id` varchar(36) NOT NULL,
	`academic_year_id` varchar(36) NOT NULL,
	`semester_id` varchar(36) NOT NULL,
	`grade_id` varchar(36) NOT NULL,
	`section_id` varchar(36) NOT NULL,
	`subject_id` varchar(36) NOT NULL,
	`teacher_id` varchar(36) NOT NULL,
	`classroom_id` varchar(36) NOT NULL,
	`day_of_week` int NOT NULL,
	`start_time` varchar(5) NOT NULL,
	`end_time` varchar(5) NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`status` enum('ACTIVE','CANCELLED','ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
	`effective_from` datetime NOT NULL,
	`effective_to` datetime,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lecture_schedules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `missed_lecture_alerts` (
	`id` varchar(36) NOT NULL,
	`schedule_id` varchar(36) NOT NULL,
	`attendance_id` varchar(36),
	`teacher_id` varchar(36) NOT NULL,
	`lecture_date` varchar(10) NOT NULL,
	`type` varchar(40) NOT NULL,
	`status` enum('OPEN','RESOLVED','DISMISSED') NOT NULL DEFAULT 'OPEN',
	`message` varchar(500),
	`admin_comment` text,
	`resolved_by` varchar(36),
	`resolved_at` datetime,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `missed_lecture_alerts_id` PRIMARY KEY(`id`),
	CONSTRAINT `alerts_unique_idx` UNIQUE(`schedule_id`,`teacher_id`,`lecture_date`,`type`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`title` varchar(200) NOT NULL,
	`message` text NOT NULL,
	`type` varchar(50) NOT NULL DEFAULT 'INFO',
	`link` varchar(255),
	`is_read` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `password_reset_tokens` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token_hash` varchar(255) NOT NULL,
	`expires_at` datetime NOT NULL,
	`used_at` datetime,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `password_reset_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `password_reset_token_idx` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `qr_tokens` (
	`id` varchar(36) NOT NULL,
	`classroom_id` varchar(36) NOT NULL,
	`schedule_id` varchar(36) NOT NULL,
	`token_hash` varchar(255) NOT NULL,
	`expires_at` datetime NOT NULL,
	`used_at` datetime,
	`used_by` varchar(36),
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `qr_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `qr_token_hash_idx` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `school_settings` (
	`id` varchar(36) NOT NULL DEFAULT 'singleton',
	`school_name` varchar(200) NOT NULL DEFAULT 'Bright Victory Academy',
	`address` varchar(500),
	`latitude` decimal(10,7) NOT NULL DEFAULT '9.0300000',
	`longitude` decimal(10,7) NOT NULL DEFAULT '38.7400000',
	`geofence_radius_meters` int NOT NULL DEFAULT 150,
	`gps_accuracy_threshold` int NOT NULL DEFAULT 100,
	`policy` enum('SCHOOL_GPS','CLASSROOM_GPS','SCHOOL_GPS_AND_QR','CLASSROOM_QR','NONE') NOT NULL DEFAULT 'SCHOOL_GPS',
	`early_sign_in_window` int NOT NULL DEFAULT 15,
	`grace_period` int NOT NULL DEFAULT 5,
	`late_threshold` int NOT NULL DEFAULT 5,
	`missing_sign_in_threshold` int NOT NULL DEFAULT 15,
	`require_sign_out` boolean NOT NULL DEFAULT true,
	`require_gps` boolean NOT NULL DEFAULT true,
	`require_qr` boolean NOT NULL DEFAULT false,
	`timezone` varchar(60) NOT NULL DEFAULT 'Africa/Addis_Ababa',
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `school_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sections` (
	`id` varchar(36) NOT NULL,
	`grade_id` varchar(36) NOT NULL,
	`name` varchar(50) NOT NULL,
	`capacity` int DEFAULT 40,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `sections_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `semesters` (
	`id` varchar(36) NOT NULL,
	`academic_year_id` varchar(36) NOT NULL,
	`name` varchar(50) NOT NULL,
	`start_date` datetime NOT NULL,
	`end_date` datetime NOT NULL,
	`is_active` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `semesters_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `subjects` (
	`id` varchar(36) NOT NULL,
	`name` varchar(150) NOT NULL,
	`code` varchar(30) NOT NULL,
	`department_id` varchar(36),
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `subjects_id` PRIMARY KEY(`id`),
	CONSTRAINT `subjects_code_idx` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `substitute_assignments` (
	`id` varchar(36) NOT NULL,
	`schedule_id` varchar(36) NOT NULL,
	`lecture_date` varchar(10) NOT NULL,
	`original_teacher_id` varchar(36) NOT NULL,
	`substitute_teacher_id` varchar(36) NOT NULL,
	`reason` varchar(500),
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `substitute_assignments_id` PRIMARY KEY(`id`),
	CONSTRAINT `substitute_uniq` UNIQUE(`schedule_id`,`lecture_date`)
);
--> statement-breakpoint
CREATE TABLE `teacher_subject_assignments` (
	`id` varchar(36) NOT NULL,
	`teacher_id` varchar(36) NOT NULL,
	`subject_id` varchar(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `teacher_subject_assignments_id` PRIMARY KEY(`id`),
	CONSTRAINT `teacher_subject_uniq` UNIQUE(`teacher_id`,`subject_id`)
);
--> statement-breakpoint
CREATE TABLE `teachers` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`employee_id` varchar(30) NOT NULL,
	`department_id` varchar(36),
	`phone` varchar(30),
	`profile_image_url` varchar(500),
	`status` enum('ACTIVE','INACTIVE','SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
	`hire_date` datetime,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `teachers_id` PRIMARY KEY(`id`),
	CONSTRAINT `teachers_user_idx` UNIQUE(`user_id`),
	CONSTRAINT `teachers_employee_idx` UNIQUE(`employee_id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(36) NOT NULL,
	`email` varchar(190) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`full_name` varchar(150) NOT NULL,
	`role` enum('SUPER_ADMIN','ADMIN','TEACHER') NOT NULL DEFAULT 'TEACHER',
	`status` enum('ACTIVE','INACTIVE','SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
	`phone` varchar(30),
	`avatar_url` varchar(500),
	`must_change_password` boolean NOT NULL DEFAULT false,
	`last_login_at` datetime,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_idx` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `attendance_correction_requests` ADD CONSTRAINT `acr_attendance_id_fk` FOREIGN KEY (`attendance_id`) REFERENCES `lecture_attendance`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `attendance_correction_requests` ADD CONSTRAINT `acr_schedule_id_fk` FOREIGN KEY (`schedule_id`) REFERENCES `lecture_schedules`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `attendance_correction_requests` ADD CONSTRAINT `attendance_correction_requests_teacher_id_teachers_id_fk` FOREIGN KEY (`teacher_id`) REFERENCES `teachers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `auth_sessions` ADD CONSTRAINT `auth_sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `gps_verification_records` ADD CONSTRAINT `gps_verification_records_attendance_id_lecture_attendance_id_fk` FOREIGN KEY (`attendance_id`) REFERENCES `lecture_attendance`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `gps_verification_records` ADD CONSTRAINT `gps_verification_records_teacher_id_teachers_id_fk` FOREIGN KEY (`teacher_id`) REFERENCES `teachers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `gps_verification_records` ADD CONSTRAINT `gps_verification_records_schedule_id_lecture_schedules_id_fk` FOREIGN KEY (`schedule_id`) REFERENCES `lecture_schedules`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_attendance` ADD CONSTRAINT `lecture_attendance_schedule_id_lecture_schedules_id_fk` FOREIGN KEY (`schedule_id`) REFERENCES `lecture_schedules`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_attendance` ADD CONSTRAINT `lecture_attendance_teacher_id_teachers_id_fk` FOREIGN KEY (`teacher_id`) REFERENCES `teachers`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_attendance` ADD CONSTRAINT `lecture_attendance_substitute_teacher_id_teachers_id_fk` FOREIGN KEY (`substitute_teacher_id`) REFERENCES `teachers`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_attendance` ADD CONSTRAINT `lecture_attendance_subject_id_subjects_id_fk` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_attendance` ADD CONSTRAINT `lecture_attendance_grade_id_grades_id_fk` FOREIGN KEY (`grade_id`) REFERENCES `grades`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_attendance` ADD CONSTRAINT `lecture_attendance_section_id_sections_id_fk` FOREIGN KEY (`section_id`) REFERENCES `sections`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_attendance` ADD CONSTRAINT `lecture_attendance_classroom_id_classrooms_id_fk` FOREIGN KEY (`classroom_id`) REFERENCES `classrooms`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_attendance_events` ADD CONSTRAINT `lecture_attendance_events_attendance_id_lecture_attendance_id_fk` FOREIGN KEY (`attendance_id`) REFERENCES `lecture_attendance`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_schedule_versions` ADD CONSTRAINT `lecture_schedule_versions_schedule_id_lecture_schedules_id_fk` FOREIGN KEY (`schedule_id`) REFERENCES `lecture_schedules`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_schedules` ADD CONSTRAINT `lecture_schedules_academic_year_id_academic_years_id_fk` FOREIGN KEY (`academic_year_id`) REFERENCES `academic_years`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_schedules` ADD CONSTRAINT `lecture_schedules_semester_id_semesters_id_fk` FOREIGN KEY (`semester_id`) REFERENCES `semesters`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_schedules` ADD CONSTRAINT `lecture_schedules_grade_id_grades_id_fk` FOREIGN KEY (`grade_id`) REFERENCES `grades`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_schedules` ADD CONSTRAINT `lecture_schedules_section_id_sections_id_fk` FOREIGN KEY (`section_id`) REFERENCES `sections`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_schedules` ADD CONSTRAINT `lecture_schedules_subject_id_subjects_id_fk` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_schedules` ADD CONSTRAINT `lecture_schedules_teacher_id_teachers_id_fk` FOREIGN KEY (`teacher_id`) REFERENCES `teachers`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lecture_schedules` ADD CONSTRAINT `lecture_schedules_classroom_id_classrooms_id_fk` FOREIGN KEY (`classroom_id`) REFERENCES `classrooms`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `missed_lecture_alerts` ADD CONSTRAINT `missed_lecture_alerts_schedule_id_lecture_schedules_id_fk` FOREIGN KEY (`schedule_id`) REFERENCES `lecture_schedules`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `missed_lecture_alerts` ADD CONSTRAINT `missed_lecture_alerts_attendance_id_lecture_attendance_id_fk` FOREIGN KEY (`attendance_id`) REFERENCES `lecture_attendance`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `missed_lecture_alerts` ADD CONSTRAINT `missed_lecture_alerts_teacher_id_teachers_id_fk` FOREIGN KEY (`teacher_id`) REFERENCES `teachers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `password_reset_tokens` ADD CONSTRAINT `password_reset_tokens_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `qr_tokens` ADD CONSTRAINT `qr_tokens_classroom_id_classrooms_id_fk` FOREIGN KEY (`classroom_id`) REFERENCES `classrooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `qr_tokens` ADD CONSTRAINT `qr_tokens_schedule_id_lecture_schedules_id_fk` FOREIGN KEY (`schedule_id`) REFERENCES `lecture_schedules`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sections` ADD CONSTRAINT `sections_grade_id_grades_id_fk` FOREIGN KEY (`grade_id`) REFERENCES `grades`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `semesters` ADD CONSTRAINT `semesters_academic_year_id_academic_years_id_fk` FOREIGN KEY (`academic_year_id`) REFERENCES `academic_years`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `subjects` ADD CONSTRAINT `subjects_department_id_departments_id_fk` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `substitute_assignments` ADD CONSTRAINT `substitute_assignments_schedule_id_lecture_schedules_id_fk` FOREIGN KEY (`schedule_id`) REFERENCES `lecture_schedules`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `substitute_assignments` ADD CONSTRAINT `substitute_assignments_original_teacher_id_teachers_id_fk` FOREIGN KEY (`original_teacher_id`) REFERENCES `teachers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `substitute_assignments` ADD CONSTRAINT `substitute_assignments_substitute_teacher_id_teachers_id_fk` FOREIGN KEY (`substitute_teacher_id`) REFERENCES `teachers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacher_subject_assignments` ADD CONSTRAINT `teacher_subject_assignments_teacher_id_teachers_id_fk` FOREIGN KEY (`teacher_id`) REFERENCES `teachers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacher_subject_assignments` ADD CONSTRAINT `teacher_subject_assignments_subject_id_subjects_id_fk` FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teachers` ADD CONSTRAINT `teachers_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teachers` ADD CONSTRAINT `teachers_department_id_departments_id_fk` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `corrections_teacher_idx` ON `attendance_correction_requests` (`teacher_id`);--> statement-breakpoint
CREATE INDEX `corrections_status_idx` ON `attendance_correction_requests` (`status`);--> statement-breakpoint
CREATE INDEX `audit_user_idx` ON `audit_logs` (`user_id`);--> statement-breakpoint
CREATE INDEX `audit_entity_idx` ON `audit_logs` (`entity`,`entity_id`);--> statement-breakpoint
CREATE INDEX `audit_created_idx` ON `audit_logs` (`created_at`);--> statement-breakpoint
CREATE INDEX `auth_sessions_user_idx` ON `auth_sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `gps_teacher_idx` ON `gps_verification_records` (`teacher_id`);--> statement-breakpoint
CREATE INDEX `gps_attendance_idx` ON `gps_verification_records` (`attendance_id`);--> statement-breakpoint
CREATE INDEX `attendance_teacher_date_idx` ON `lecture_attendance` (`teacher_id`,`lecture_date`);--> statement-breakpoint
CREATE INDEX `attendance_date_idx` ON `lecture_attendance` (`lecture_date`);--> statement-breakpoint
CREATE INDEX `attendance_status_idx` ON `lecture_attendance` (`status`);--> statement-breakpoint
CREATE INDEX `attendance_events_attendance_idx` ON `lecture_attendance_events` (`attendance_id`);--> statement-breakpoint
CREATE INDEX `schedule_versions_schedule_idx` ON `lecture_schedule_versions` (`schedule_id`);--> statement-breakpoint
CREATE INDEX `schedules_teacher_day_idx` ON `lecture_schedules` (`teacher_id`,`day_of_week`);--> statement-breakpoint
CREATE INDEX `schedules_classroom_day_idx` ON `lecture_schedules` (`classroom_id`,`day_of_week`);--> statement-breakpoint
CREATE INDEX `schedules_section_idx` ON `lecture_schedules` (`section_id`);--> statement-breakpoint
CREATE INDEX `schedules_semester_idx` ON `lecture_schedules` (`semester_id`);--> statement-breakpoint
CREATE INDEX `alerts_status_idx` ON `missed_lecture_alerts` (`status`);--> statement-breakpoint
CREATE INDEX `alerts_date_idx` ON `missed_lecture_alerts` (`lecture_date`);--> statement-breakpoint
CREATE INDEX `notifications_user_idx` ON `notifications` (`user_id`,`is_read`);--> statement-breakpoint
CREATE INDEX `qr_schedule_idx` ON `qr_tokens` (`schedule_id`);--> statement-breakpoint
CREATE INDEX `sections_grade_idx` ON `sections` (`grade_id`);--> statement-breakpoint
CREATE INDEX `semesters_year_idx` ON `semesters` (`academic_year_id`);--> statement-breakpoint
CREATE INDEX `substitute_date_idx` ON `substitute_assignments` (`lecture_date`);--> statement-breakpoint
CREATE INDEX `teachers_dept_idx` ON `teachers` (`department_id`);--> statement-breakpoint
CREATE INDEX `users_role_idx` ON `users` (`role`);