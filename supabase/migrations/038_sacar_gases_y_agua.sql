-- Sacar gases (mucho / medio / poco) y marca de agua en la comida.

ALTER TYPE care_log_type ADD VALUE IF NOT EXISTS 'sacar_gases';

ALTER TABLE meal_entries
  ADD COLUMN IF NOT EXISTS dio_agua BOOLEAN;
