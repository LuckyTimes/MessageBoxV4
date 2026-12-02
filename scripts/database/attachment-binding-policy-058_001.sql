-- Proposed MB4-058 owner policy. Input for a reviewed MB4-020 generator extension.
-- Execute after generated DDL, within the same migrator transaction and before activation.
LOCK TABLE messaging.messages IN ACCESS EXCLUSIVE MODE;
ALTER TABLE messaging.messages NO FORCE ROW LEVEL SECURITY;

UPDATE messaging.messages AS m
SET attachment_binding_proof = jsonb_build_object('legacy', true, 'attachmentIds', m.attachment_ids)
WHERE m.attachment_binding_proof IS NULL
  AND cardinality(m.attachment_ids) > 0
  AND array_ndims(m.attachment_ids) = 1
  AND array_lower(m.attachment_ids, 1) = 1
  AND (SELECT count(DISTINCT id) FROM unnest(m.attachment_ids) AS ids(id))
      = cardinality(m.attachment_ids)
  AND NOT EXISTS (
    SELECT 1 FROM unnest(m.attachment_ids) AS ids(id)
    WHERE id::text !~ '^(00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff|[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$'
  );

ALTER TABLE messaging.messages FORCE ROW LEVEL SECURITY;

CREATE FUNCTION messaging.immutable_attachment_binding_proof() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  proof jsonb := NEW.attachment_binding_proof;
  raw_generation jsonb;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF proof IS NOT NULL THEN
      RAISE EXCEPTION 'attachment binding proof requires receipt finalization' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF proof IS NOT DISTINCT FROM OLD.attachment_binding_proof THEN
    RETURN NEW;
  END IF;

  raw_generation := proof->'dialogGeneration';
  IF OLD.attachment_binding_proof IS NOT NULL
    OR cardinality(OLD.attachment_ids) <> 0
    OR cardinality(NEW.attachment_ids) = 0
    OR jsonb_typeof(proof) IS DISTINCT FROM 'object'
    OR proof->'attachmentIds' IS DISTINCT FROM to_jsonb(NEW.attachment_ids)
    OR proof->'subjectId' IS DISTINCT FROM to_jsonb(NEW.subject_id)
    OR jsonb_typeof(raw_generation) IS DISTINCT FROM 'number'
  THEN
    RAISE EXCEPTION 'invalid attachment binding finalization' USING ERRCODE = '23514';
  END IF;

  IF proof - ARRAY['attachmentIds', 'dialogGeneration', 'subjectId'] <> '{}'::jsonb
    OR (raw_generation #>> '{}')::numeric NOT BETWEEN 0 AND 9007199254740991
    OR trunc((raw_generation #>> '{}')::numeric) <> (raw_generation #>> '{}')::numeric
    OR (SELECT count(DISTINCT id) FROM unnest(NEW.attachment_ids) AS ids(id))
       <> cardinality(NEW.attachment_ids)
  THEN
    RAISE EXCEPTION 'invalid attachment binding finalization' USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION messaging.immutable_attachment_binding_proof() FROM PUBLIC, mb4_runtime;
CREATE TRIGGER immutable_attachment_binding_proof
BEFORE INSERT OR UPDATE OF attachment_binding_proof ON messaging.messages
FOR EACH ROW EXECUTE FUNCTION messaging.immutable_attachment_binding_proof();
