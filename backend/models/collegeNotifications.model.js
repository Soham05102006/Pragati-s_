import { pool } from "../config/db.js";
import { NOTIFICATION_UPDATE_COLUMNS } from "../constants/collegeCommunication.constants.js";

// Get all notifications (tenant scoped when collegeId provided)
export const getAllNotifications = async (collegeId = null) => {
  const params = [];
  let joinClause = "";
  let whereClause = "";
  if (collegeId) {
    params.push(Number(collegeId));
    joinClause = "JOIN announcements a ON a.id = n.announcement_id";
    whereClause = "WHERE a.college_id = $1";
  }
  const { rows } = await pool.query(
    `SELECT n.*
     FROM announcement_notifications n
     ${joinClause}
     ${whereClause}
     ORDER BY n.created_at DESC`,
    params
  );

  return rows;
};

// Get notification by ID (tenant scoped when collegeId provided)
export const getNotificationById = async (id, collegeId = null) => {
  const params = [id];
  let joinClause = "";
  let collegeFilter = "";
  if (collegeId) {
    params.push(Number(collegeId));
    joinClause = "JOIN announcements a ON a.id = n.announcement_id";
    collegeFilter = " AND a.college_id = $2";
  }
  const { rows } = await pool.query(
    `SELECT n.*
     FROM announcement_notifications n
     ${joinClause}
     WHERE n.id = $1${collegeFilter}`,
    params
  );

  return rows[0];
};

// Create notification
export const createNotification = async ({
  announcement_id,
  title,
  message,
  audience,
  scheduled_at,
}) => {
  const { rows } = await pool.query(
    `INSERT INTO announcement_notifications
      (announcement_id, title, message, audience, scheduled_at)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [
      announcement_id,
      title,
      message,
      audience,
      scheduled_at,
    ]
  );

  return rows[0];
};

// Update notification (Protected against SQL Column Injection - B1)
export const updateNotification = async (id, data) => {
  const fields = [];
  const values = [];
  let index = 1;

  // Filter keys against allowlist
  Object.entries(data).forEach(([key, value]) => {
    if (value !== undefined && NOTIFICATION_UPDATE_COLUMNS.has(key)) {
      fields.push(`${key} = $${index++}`);
      values.push(value);
    }
  });

  if (fields.length === 0) {
    throw new Error("No valid or editable fields provided for update.");
  }

  fields.push(`updated_at = CURRENT_TIMESTAMP`);
  values.push(id);

  const query = `
    UPDATE announcement_notifications
    SET ${fields.join(", ")}
    WHERE id = $${index}
    RETURNING *;
  `;

  const { rows } = await pool.query(query, values);
  return rows[0];
};

// Delete notification
export const deleteNotification = async (id) => {
  const { rows } = await pool.query(
    `DELETE FROM announcement_notifications
     WHERE id = $1
     RETURNING *`,
    [id]
  );

  return rows[0];
};

// Send notification
export const sendNotification = async (id) => {
  const { rows } = await pool.query(
    `UPDATE announcement_notifications
     SET status = 'Sent',
         sent_at = CURRENT_TIMESTAMP
     WHERE id = $1
     RETURNING *`,
    [id]
  );

  return rows[0];
};

// Notification history (tenant scoped when collegeId provided)
export const getNotificationHistory = async (collegeId = null) => {
  const params = [];
  let joinClause = "";
  let whereClause = "";
  if (collegeId) {
    params.push(Number(collegeId));
    joinClause = "JOIN announcements a ON a.id = n.announcement_id";
    whereClause = "WHERE a.college_id = $1";
  }
  const { rows } = await pool.query(
    `SELECT n.*
     FROM announcement_notifications n
     ${joinClause}
     ${whereClause}
     ORDER BY n.sent_at DESC NULLS LAST`,
    params
  );

  return rows;
};

export default {
  getAllNotifications,
  getNotificationById,
  createNotification,
  updateNotification,
  deleteNotification,
  sendNotification,
  getNotificationHistory,
};
