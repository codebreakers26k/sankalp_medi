ALTER TABLE queue ADD COLUMN IF NOT EXISTS appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS queue_appointment_unique
    ON queue(appointment_id) WHERE appointment_id IS NOT NULL;
