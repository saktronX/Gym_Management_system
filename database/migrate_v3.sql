-- ============================================================
-- GymOS — Membership Management Migration (v3)
-- Run ONCE against Gym_Management_System
-- Adds freeze/cancel support on enrollment and payment metadata
-- ============================================================

USE Gym_Management_System;

-- ── enrollment: freeze & notes ────────────────────────────────────────────────
SET @col = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = 'Gym_Management_System'
    AND TABLE_NAME = 'enrollment' AND COLUMN_NAME = 'freeze_until'
);
SET @sql = IF(@col = 0,
  'ALTER TABLE enrollment ADD COLUMN freeze_until DATE NULL AFTER status',
  'SELECT "freeze_until already exists" AS info'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = 'Gym_Management_System'
    AND TABLE_NAME = 'enrollment' AND COLUMN_NAME = 'freeze_reason'
);
SET @sql = IF(@col = 0,
  'ALTER TABLE enrollment ADD COLUMN freeze_reason VARCHAR(500) NULL AFTER freeze_until',
  'SELECT "freeze_reason already exists" AS info'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = 'Gym_Management_System'
    AND TABLE_NAME = 'enrollment' AND COLUMN_NAME = 'notes'
);
SET @sql = IF(@col = 0,
  'ALTER TABLE enrollment ADD COLUMN notes VARCHAR(500) NULL AFTER freeze_reason',
  'SELECT "enrollment.notes already exists" AS info'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── payment: discount, tax, notes ───────────────────────────────────────────
SET @col = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = 'Gym_Management_System'
    AND TABLE_NAME = 'payment' AND COLUMN_NAME = 'discount'
);
SET @sql = IF(@col = 0,
  'ALTER TABLE payment ADD COLUMN discount DECIMAL(10,2) NULL DEFAULT 0 AFTER amount',
  'SELECT "discount already exists" AS info'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = 'Gym_Management_System'
    AND TABLE_NAME = 'payment' AND COLUMN_NAME = 'tax'
);
SET @sql = IF(@col = 0,
  'ALTER TABLE payment ADD COLUMN tax DECIMAL(10,2) NULL DEFAULT 0 AFTER discount',
  'SELECT "tax already exists" AS info'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = 'Gym_Management_System'
    AND TABLE_NAME = 'payment' AND COLUMN_NAME = 'notes'
);
SET @sql = IF(@col = 0,
  'ALTER TABLE payment ADD COLUMN notes VARCHAR(500) NULL AFTER tax',
  'SELECT "payment.notes already exists" AS info'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── Verify ────────────────────────────────────────────────────────────────────
SELECT 'enrollment' AS tbl, COLUMN_NAME, DATA_TYPE, IS_NULLABLE
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = 'Gym_Management_System' AND TABLE_NAME = 'enrollment'
    AND COLUMN_NAME IN ('freeze_until', 'freeze_reason', 'notes')
UNION ALL
SELECT 'payment', COLUMN_NAME, DATA_TYPE, IS_NULLABLE
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = 'Gym_Management_System' AND TABLE_NAME = 'payment'
    AND COLUMN_NAME IN ('discount', 'tax', 'notes')
ORDER BY tbl, COLUMN_NAME;
