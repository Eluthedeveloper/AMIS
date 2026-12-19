ALTER TABLE `qr_tokens` ADD INDEX `qr_tokens_expires_at_idx` (`expires_at`);
ALTER TABLE `staff_qr_tokens` ADD INDEX `staff_qr_tokens_expires_at_idx` (`expires_at`);
ALTER TABLE `auth_sessions` ADD INDEX `auth_sessions_expires_at_idx` (`expires_at`);
ALTER TABLE `password_reset_tokens` ADD INDEX `password_reset_tokens_expires_at_idx` (`expires_at`);
