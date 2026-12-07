ALTER TABLE doctors
    ADD COLUMN IF NOT EXISTS is_emergency_doctor BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE doctors
    ADD COLUMN IF NOT EXISTS emergency_slot SMALLINT;

ALTER TABLE doctors DROP CONSTRAINT IF EXISTS doctors_emergency_slot_check;
ALTER TABLE doctors ADD CONSTRAINT doctors_emergency_slot_check
    CHECK (emergency_slot IS NULL OR emergency_slot IN (1, 2));

CREATE UNIQUE INDEX IF NOT EXISTS doctors_hospital_emergency_slot_unique
    ON doctors(hospital_id, emergency_slot)
    WHERE is_emergency_doctor = TRUE;

ALTER TABLE emergency_queue
    ADD COLUMN IF NOT EXISTS doctor_id UUID REFERENCES doctors(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS emergency_queue_doctor_status_idx
    ON emergency_queue(doctor_id, status, created_at);

CREATE OR REPLACE FUNCTION mediqueue_ensure_emergency_team(target_hospital UUID)
RETURNS VOID AS $$
DECLARE
    emergency_department UUID;
    hospital_name TEXT;
    hospital_phone TEXT;
    slot_number INTEGER;
BEGIN
    SELECT name, phone
      INTO hospital_name, hospital_phone
      FROM hospitals
     WHERE id = target_hospital;

    IF hospital_name IS NULL THEN
        RETURN;
    END IF;

    SELECT id
      INTO emergency_department
      FROM departments
     WHERE hospital_id = target_hospital
       AND LOWER(name) IN ('emergency', 'emergency medicine')
     ORDER BY CASE WHEN LOWER(name) = 'emergency' THEN 0 ELSE 1 END, created_at
     LIMIT 1;

    IF emergency_department IS NULL THEN
        INSERT INTO departments(hospital_id, name, description, floor)
        VALUES (target_hospital, 'Emergency', '24/7 Emergency Department', 'Ground')
        RETURNING id INTO emergency_department;
    END IF;

    FOR slot_number IN 1..2 LOOP
        IF NOT EXISTS (
            SELECT 1
              FROM doctors
             WHERE hospital_id = target_hospital
               AND is_emergency_doctor = TRUE
               AND emergency_slot = slot_number
        ) THEN
            INSERT INTO doctors(
                name, email, phone, hospital_id, department_id, specialization,
                qualification, experience, rating, total_ratings, availability,
                is_on_leave, average_treatment_time, is_emergency_doctor, emergency_slot
            ) VALUES (
                'Emergency Physician ' || slot_number || ' — ' || hospital_name,
                'emergency.' || REPLACE(target_hospital::TEXT, '-', '') || '.' || slot_number || '@mediqueue.local',
                COALESCE(NULLIF(hospital_phone, ''), 'Emergency Desk'),
                target_hospital,
                emergency_department,
                'Emergency Medicine',
                'MBBS, MD (Emergency Medicine)',
                5,
                5.00,
                0,
                '[{"day":"Every day","start":"00:00","end":"23:59"}]'::jsonb,
                FALSE,
                10,
                TRUE,
                slot_number
            );
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
    hospital_record RECORD;
BEGIN
    FOR hospital_record IN SELECT id FROM hospitals LOOP
        PERFORM mediqueue_ensure_emergency_team(hospital_record.id);
    END LOOP;
END $$;

CREATE OR REPLACE FUNCTION mediqueue_provision_emergency_team()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM mediqueue_ensure_emergency_team(NEW.id);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS mediqueue_hospital_emergency_team ON hospitals;
CREATE TRIGGER mediqueue_hospital_emergency_team
    AFTER INSERT ON hospitals
    FOR EACH ROW EXECUTE FUNCTION mediqueue_provision_emergency_team();

CREATE OR REPLACE FUNCTION mediqueue_restore_emergency_team()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.is_emergency_doctor = TRUE THEN
        PERFORM mediqueue_ensure_emergency_team(OLD.hospital_id);
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS mediqueue_emergency_doctor_restore ON doctors;
CREATE TRIGGER mediqueue_emergency_doctor_restore
    AFTER DELETE ON doctors
    FOR EACH ROW EXECUTE FUNCTION mediqueue_restore_emergency_team();
