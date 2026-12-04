import Bull from "bull";
import { pool } from "../config/db.js";
import { sendNotificationEmail } from "../services/emailService.js";

// Redis is optional for local/student development. Do not create a Bull
// connection unless REDIS_URL is explicitly configured; this prevents Bull
// from repeatedly reconnecting to a missing local Redis instance and adding
// event listeners on every retry.
const REDIS_URL = String(process.env.REDIS_URL || "").trim();

let redisAvailable = Boolean(REDIS_URL);

export const isEmailQueueAvailable = () => redisAvailable;

const createDisabledQueue = () => ({
  add: async () => null,
  process: () => undefined,
  on: () => undefined,
  close: async () => undefined,
});

export const emailQueue = REDIS_URL
  ? new Bull("email-notifications", REDIS_URL, {
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    })
  : createDisabledQueue();

if (REDIS_URL) {
  emailQueue.process(async (job) => {
    const { userId, title, message, type, linkUrl } = job.data;

    const userResult = await pool.query(
      `SELECT id, email, COALESCE(NULLIF(TRIM(full_name), ''), email) AS name
       FROM users
       WHERE id = $1`,
      [userId]
    );
    if (!userResult.rows.length) throw new Error(`User ${userId} not found`);

    const user = userResult.rows[0];
    const result = await sendNotificationEmail({
      to: user.email,
      recipientName: user.name,
      title,
      message,
      actionUrl: linkUrl || '',
      module: 'notifications',
      eventType: type || 'queued_notification',
      userId: user.id,
    });

    if (!result.accepted && !result.skipped) {
      throw new Error(result.error || "Email dispatch failed");
    }
  });

  emailQueue.on("completed", (job) => {
    console.log(`Email job ${job.id} completed for user ${job.data.userId}`);
  });

  emailQueue.on("failed", (job, err) => {
    console.error(`Email job ${job.id} failed for user ${job.data.userId}:`, err.message);
  });

  emailQueue.on("error", (err) => {
    if (err?.code === "ECONNREFUSED") {
      redisAvailable = false;
      console.warn("⚠️ Redis is unavailable. Direct email fallback remains available; Bull queue paused.");
    } else {
      console.error("Email queue error:", err?.message || err);
    }
  });

  emailQueue.on("ready", () => {
    redisAvailable = true;
  });
}
