-- Sacar gases (mucho / medio / poco) y comida de tipo agua.

ALTER TYPE care_log_type ADD VALUE IF NOT EXISTS 'sacar_gases';

ALTER TYPE meal_type ADD VALUE IF NOT EXISTS 'agua';
