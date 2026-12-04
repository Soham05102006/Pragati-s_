-- 078_optimize_request_communication_indexes.sql
-- Add targeted B-tree, compound, and partial indexes to accelerate
-- Request & Communication queries, role/sender/receiver filtering, sorting,
-- unread tracking, and user display-name joins without redundant scans.

CREATE INDEX IF NOT EXISTS idx_colleges_user_id
  ON colleges(user_id)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_companies_user_id
  ON companies(user_id)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_mentors_user_id
  ON mentors(user_id)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_requests_created_at_id
  ON requests(created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_requests_receiver_status_created
  ON requests(receiver_user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_requests_sender_status_created
  ON requests(sender_user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_requests_sender_role_created
  ON requests(sender_role, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_requests_receiver_role_created
  ON requests(receiver_role, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_requests_priority_created
  ON requests(priority, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_requests_category_created
  ON requests(category, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_requests_unseen_partial
  ON requests(id)
  WHERE seen_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_request_recipients_unread_partial
  ON request_recipients(recipient_user_id, request_id)
  WHERE read_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_notification_deliveries_user_status
  ON notification_deliveries(user_id, delivery_status);

