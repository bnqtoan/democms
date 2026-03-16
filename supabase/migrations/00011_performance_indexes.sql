-- Phase 5: Performance indexes
-- Composite index for hot query paths
CREATE INDEX idx_entries_workspace_type_status_date
  ON entries(workspace_id, content_type_id, status, created_at DESC);

-- Partial index for published entries (most common API query)
CREATE INDEX idx_entries_published
  ON entries(workspace_id, content_type_id, published_at DESC)
  WHERE status = 'published';

-- BRIN index on created_at for time-range scans
CREATE INDEX idx_entries_created_brin ON entries USING BRIN(created_at);

-- Webhook delivery retry queue optimization
CREATE INDEX idx_webhook_deliveries_retry
  ON webhook_deliveries(next_retry_at ASC)
  WHERE status IN ('pending', 'retrying') AND attempts < 5;

-- Audit log time-range scans
CREATE INDEX idx_audit_logs_created_brin ON audit_logs USING BRIN(created_at);
