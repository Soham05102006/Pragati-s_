import { pool } from '../config/db.js';
import notificationService from './notification.service.js';

const prefEnabled = (row, key) => {
  const settings = row.settings && typeof row.settings === 'object' ? row.settings : {};
  const prefs = row.preferences && typeof row.preferences === 'object' ? row.preferences : {};
  const value = prefs[key] ?? settings[key];
  return value === true || value === 'true';
};

export const getAdminPreference = async (userId, key, fallback = false) => {
  const res = await pool.query(
    `SELECT settings, preferences FROM users WHERE id = $1 AND role = 'admin'`,
    [userId]
  );
  if (res.rows.length === 0) return fallback;
  return prefEnabled(res.rows[0], key);
};

export const getAdminsWithPreference = async (key) => {
  const res = await pool.query(
    `SELECT id, full_name, email, settings, preferences FROM users WHERE role = 'admin'`
  );
  return res.rows.filter((row) => prefEnabled(row, key));
};

export const notifyAdminsWithPreference = async (key, { title, message }) => {
  try {
    const admins = await getAdminsWithPreference(key);
    if (admins.length === 0) return 0;
    await notificationService.sendNotification({
      userIds: admins.map((a) => a.id),
      title,
      message,
      type: notificationService.NOTIFICATION_TYPES.PLATFORM_ANNOUNCEMENT,
      sendEmail: false,
      sendPush: false,
    });
    return admins.length;
  } catch (err) {
    console.warn(`[admin.preferences] Failed to notify admins for ${key}:`, err.message);
    return 0;
  }
};
