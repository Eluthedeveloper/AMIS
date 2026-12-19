ALTER TABLE `attendance_correction_requests`
  ADD COLUMN `requested_status` enum('SCHEDULED','ON_TIME','LATE','MISSED','MISSING_SIGN_OUT','COMPLETED','CANCELLED','PENDING_REVIEW') NOT NULL DEFAULT 'PENDING_REVIEW';
--> statement-breakpoint
UPDATE `attendance_correction_requests`
  SET `requested_status` = 'PENDING_REVIEW'
  WHERE `requested_status` IS NULL OR `requested_status` = '';
