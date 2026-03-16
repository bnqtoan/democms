-- Content types, entries, versioning
CREATE TYPE entry_status AS ENUM ('draft', 'in_review', 'published', 'archived');

CREATE TABLE content_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  description text,
  schema jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, slug)
);

CREATE INDEX idx_content_types_workspace ON content_types(workspace_id);

CREATE TABLE entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type_id uuid NOT NULL REFERENCES content_types ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES workspaces ON DELETE CASCADE,
  title text,
  slug text,
  data jsonb NOT NULL DEFAULT '{}',
  status entry_status NOT NULL DEFAULT 'draft',
  published_at timestamptz,
  scheduled_at timestamptz,
  created_by uuid REFERENCES auth.users,
  updated_by uuid REFERENCES auth.users,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_entries_workspace ON entries(workspace_id);
CREATE INDEX idx_entries_content_type ON entries(content_type_id);
CREATE INDEX idx_entries_status ON entries(workspace_id, status);
CREATE INDEX idx_entries_data ON entries USING GIN(data);
CREATE INDEX idx_entries_scheduled ON entries(scheduled_at) WHERE scheduled_at IS NOT NULL AND status = 'draft';

CREATE TABLE entry_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES entries ON DELETE CASCADE,
  data jsonb NOT NULL,
  title text,
  version integer NOT NULL,
  created_by uuid REFERENCES auth.users,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_entry_versions_entry ON entry_versions(entry_id, version DESC);

-- Auto-version on entry changes
CREATE OR REPLACE FUNCTION create_entry_version()
RETURNS trigger AS $$
DECLARE
  next_version integer;
BEGIN
  SELECT COALESCE(MAX(version), 0) + 1 INTO next_version
  FROM entry_versions WHERE entry_id = NEW.id;

  INSERT INTO entry_versions (entry_id, data, title, version, created_by)
  VALUES (NEW.id, NEW.data, NEW.title, next_version, NEW.updated_by);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER entry_version_on_insert
  AFTER INSERT ON entries
  FOR EACH ROW EXECUTE FUNCTION create_entry_version();

CREATE TRIGGER entry_version_on_update
  AFTER UPDATE OF data, title ON entries
  FOR EACH ROW
  WHEN (OLD.data IS DISTINCT FROM NEW.data OR OLD.title IS DISTINCT FROM NEW.title)
  EXECUTE FUNCTION create_entry_version();

CREATE TRIGGER content_types_updated_at BEFORE UPDATE ON content_types
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER entries_updated_at BEFORE UPDATE ON entries
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
