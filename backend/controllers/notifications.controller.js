
import { pool } from "../config/db.js";
import * as notificationService from "../services/notification.service.js";
import { resolveUserIntId } from "../utils/userResolver.js";

const getMentorAuthorizedRecipientUserIds = async (rawUserId, targetUserIds) => {
  const mentorUserId = await resolveUserIntId(rawUserId);
  if (!mentorUserId || !targetUserIds.length) return new Set();

  const { rows } = await pool.query(
    `SELECT DISTINCT u.id AS user_id
     FROM users u
     JOIN students s ON s.user_id = u.id
     LEFT JOIN mentors m ON m.user_id = $1
     WHERE u.id = ANY($2::int[])
       AND (
         (m.id IS NOT NULL AND EXISTS (
           SELECT 1 FROM assignments a WHERE a.mentor_id = m.id AND (a.student_id = s.id OR a.student_id = u.id)
         ))
         OR (m.id IS NOT NULL AND EXISTS (
           SELECT 1 FROM mentor_batch_assignments mba
           WHERE mba.mentor_id = m.id
             AND mba.status = 'active'
             AND (mba.batch_id IS NULL OR LOWER(BTRIM(COALESCE(s.batch, ''))) = LOWER(BTRIM(mba.batch_id)))

         ))
         OR (m.id IS NOT NULL AND EXISTS (
           SELECT 1 FROM mentor_course_student_access mcsa
           JOIN courses c ON c.id = mcsa.course_id
           WHERE c.mentor_id = m.id AND (mcsa.student_id = s.id OR mcsa.student_id = u.id)
         ))
         OR EXISTS (
           SELECT 1 FROM student_drive_progress sdp
           JOIN recruitment_drives rd ON rd.id = sdp.drive_id
           WHERE sdp.student_id = s.id AND rd.mentor_id = $1
         )
         OR (m.id IS NOT NULL AND EXISTS (
           SELECT 1 FROM training_progress tp
           JOIN trainings t ON t.training_id = tp.training_id
           WHERE tp.candidate_id = s.id AND t.mentor_id = m.id
         ))
       )`,
    [mentorUserId, targetUserIds]
  );

  return new Set(rows.map((r) => Number(r.user_id)));
};

export const getNotifications = async (req, res) => {
  try {
    const { page, limit } = req.query;

    const rawUserId = req.user?.id || req.user?.userId || req.user?.uid;
    const resolvedUserId = (await resolveUserIntId(rawUserId)) || req.user.id;
    const result = await notificationService.getNotifications({
      userId: resolvedUserId,
      page: parseInt(page, 10) || 1,
      limit: parseInt(limit, 10) || 20,
    });

    return res.status(200).json({
      success: true,
      data: {
        notifications: result.notifications,
        unreadCount: result.unreadCount,
        page: result.page,
        limit: result.limit,
        total: result.total,
      },
    });
  } catch (error) {
    console.error("GET NOTIFICATIONS ERROR:", error.stack || error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const markAsRead = async (req, res) => {
  try {
    const { notificationIds, markAll } = req.body;

    const rawUserId = req.user?.id || req.user?.userId || req.user?.uid;
    const resolvedUserId = (await resolveUserIntId(rawUserId)) || req.user.id;
    const result = await notificationService.markAsRead({
      userId: resolvedUserId,
      notificationIds,
      markAll,
    });

    return res.status(200).json({
      success: true,
      updatedCount: result.updatedCount,
    });
  } catch (error) {
    console.error("MARK NOTIFICATIONS READ ERROR:", error.stack || error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const sendNotification = async (req, res) => {
  try {
    const {
      userIds,
      title,
      message,
      type,
      linkUrl,
      sendEmail,
      role,
      recipients,
    } = req.body;

    const callerRole = req.user?.role;
    const rawSenderId = req.user?.id || req.user?.userId || req.user?.uid;

    if (role && callerRole !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Only admins can broadcast notifications by role",
      });
    }

    if (callerRole === "mentor") {
      const parsedIds = Array.isArray(userIds)
        ? [...new Set(userIds.map(Number).filter((id) => Number.isInteger(id) && id > 0))]
        : [];
      if (!parsedIds.length) {
        return res.status(400).json({
          success: false,
          message: "Mentors must provide target student userIds",
        });
      }
      const allowedIds = await getMentorAuthorizedRecipientUserIds(rawSenderId, parsedIds);
      const hasUnauthorized = parsedIds.some((id) => !allowedIds.has(id));
      if (hasUnauthorized) {
        return res.status(403).json({
          success: false,
          message: "Forbidden: Mentors can only send notifications to assigned mentees or cohort students",
        });
      }
    }

    const resolvedSenderId = (await resolveUserIntId(rawSenderId)) || rawSenderId;

    const result = await notificationService.sendNotification({
      userIds,
      title,
      message,
      type,
      linkUrl,
      sendEmail: Boolean(sendEmail),
      role,
      senderId: resolvedSenderId,
      recipients,
    });

    return res.status(201).json({
      success: true,
      message: result.message || "Notification sent successfully",
      delivered: result.delivered ?? 0,
      emailStats: result.emailStats || null,
    });
  } catch (error) {
    console.error("NOTIFICATION SEND ERROR:", error.stack || error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const getSentNotifications = async (req, res) => {
  try {
    const { page, limit } = req.query;

    const result = await notificationService.getSentNotifications({
      senderId: req.user?.id || req.user?.userId,
      page: parseInt(page, 10) || 1,
      limit: parseInt(limit, 10) || 20,
    });

    return res.status(200).json({
      success: true,
      data: {
        notifications: result.notifications,
        pagination: result.pagination,
      },
    });
  } catch (error) {
    console.error("GET SENT NOTIFICATIONS ERROR:", error.stack || error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};
