-- Full-text search on entries
ALTER TABLE entries ADD COLUMN IF NOT EXISTS search_vector tsvector;

CREATE INDEX idx_entries_search ON entries USING GIN(search_vector);

-- Extract text from jsonb data (including TipTap JSON text nodes)
CREATE OR REPLACE FUNCTION extract_text_from_jsonb(data jsonb) RETURNS text AS $$
DECLARE
  result text := '';
  item jsonb;
  key text;
  val jsonb;
BEGIN
  IF jsonb_typeof(data) = 'string' THEN
    RETURN data #>> '{}';
  ELSIF jsonb_typeof(data) = 'array' THEN
    FOR item IN SELECT jsonb_array_elements(data) LOOP
      result := result || ' ' || extract_text_from_jsonb(item);
    END LOOP;
  ELSIF jsonb_typeof(data) = 'object' THEN
    -- TipTap text node
    IF data ? 'type' AND data->>'type' = 'text' AND data ? 'text' THEN
      RETURN data->>'text';
    END IF;
    FOR key, val IN SELECT * FROM jsonb_each(data) LOOP
      IF key IN ('content', 'text', 'title', 'excerpt', 'body', 'description') OR jsonb_typeof(val) IN ('array', 'object') THEN
        result := result || ' ' || extract_text_from_jsonb(val);
      ELSIF jsonb_typeof(val) = 'string' THEN
        result := result || ' ' || (val #>> '{}');
      END IF;
    END LOOP;
  END IF;
  RETURN result;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Trigger to update search_vector
CREATE OR REPLACE FUNCTION update_entry_search_vector() RETURNS trigger AS $$
BEGIN
  NEW.search_vector := to_tsvector('english',
    COALESCE(NEW.title, '') || ' ' || extract_text_from_jsonb(NEW.data)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER entries_search_vector
  BEFORE INSERT OR UPDATE OF data, title ON entries
  FOR EACH ROW EXECUTE FUNCTION update_entry_search_vector();

-- Update existing entries
UPDATE entries SET search_vector = to_tsvector('english',
  COALESCE(title, '') || ' ' || extract_text_from_jsonb(data)
);
