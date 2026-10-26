import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "../config/db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationPath = path.resolve(__dirname, "../migrations/046_create_mentor_direct_messages.sql");
const messagesPath = path.resolve(__dirname, "../database/mentor_direct_messages.json");

const parseTimestamp = (value, messageId) => {
  const timestamp = new Date(value);
  if (!value || Number.isNaN(timestamp.getTime())) {
    throw new Error(`Message ${messageId} has an invalid timestamp`);
  }
  return timestamp;
};

const loadLegacyMessages = (legacyData, studentsById, mentorsByUserId) => {
  if (!legacyData || typeof legacyData !== "object" || Array.isArray(legacyData)) {
    throw new Error("Legacy direct-message data must be an object keyed by student ID");
  }

  const imported = [];
  const skippedConversations = [];
  let skippedMessageCount = 0;
  const seenIds = new Set();

  for (const [studentKey, thread] of Object.entries(legacyData)) {
    const studentId = Number(studentKey);
    const student = studentsById.get(studentId);
    if (!Number.isInteger(studentId) || !student) {
      throw new Error(`Legacy conversation has unknown student ID: ${studentKey}`);
    }
    if (!Array.isArray(thread)) {
      throw new Error(`Legacy conversation for student ${studentKey} is not a message array`);
    }

    const databaseNames = new Set(
      [student.name, student.full_name]
        .filter(Boolean)
        .map((name) => String(name).trim().toLowerCase()),
    );
    const legacyStudentNames = thread
      .filter((message) => String(message?.senderRole || "").toLowerCase() === "student")
      .map((message) => String(message.senderName || "").trim().toLowerCase())
      .filter(Boolean);
    if (
      legacyStudentNames.some((name) => !databaseNames.has(name))
    ) {
      skippedConversations.push(studentId);
      skippedMessageCount += thread.length;
      continue;
    }

    for (const legacyMessage of thread) {
      const id = String(legacyMessage?.id || "").trim();
      const senderRole = String(legacyMessage?.senderRole || "").trim().toLowerCase();
      const content = legacyMessage?.message ?? legacyMessage?.text;
      const senderName = String(legacyMessage?.senderName || "").trim();
      if (!id || seenIds.has(id)) {
        throw new Error(`Legacy messages contain a missing or duplicate message ID: ${id || "(empty)"}`);
      }
      seenIds.add(id);
      if (!["mentor", "student", "admin"].includes(senderRole)) {
        throw new Error(`Legacy message ${id} has unsupported sender role: ${senderRole || "(empty)"}`);
      }
      if (typeof content !== "string" || !content.trim() || !senderName) {
        throw new Error(`Legacy message ${id} is missing content or sender name`);
      }

      let mentorUserId = null;
      let senderUserId = null;
      if (senderRole === "mentor") {
        mentorUserId = Number(legacyMessage.senderId);
        senderUserId = mentorUserId;
        if (Number(legacyMessage.recipientId) !== studentId) {
          throw new Error(`Legacy mentor message ${id} does not match its conversation student`);
        }
      } else if (senderRole === "student") {
        mentorUserId = Number(legacyMessage.recipientId);
        const senderId = Number(legacyMessage.senderId);
        if (senderId !== studentId && senderId !== Number(student.user_id)) {
          throw new Error(`Legacy student message ${id} does not match its conversation student`);
        }
        senderUserId = student.user_id ? Number(student.user_id) : null;
      } else {
        if (Number(legacyMessage.recipientId) !== studentId) {
          throw new Error(`Legacy administrator message ${id} does not match its conversation student`);
        }
        senderUserId = Number(legacyMessage.senderId) || null;
      }

      const mentor = mentorUserId === null ? null : mentorsByUserId.get(mentorUserId);
      if (mentorUserId !== null && !mentor) {
        throw new Error(`Legacy message ${id} references unknown mentor user ID ${mentorUserId}`);
      }
      if (senderUserId !== null && !Number.isInteger(senderUserId)) {
        throw new Error(`Legacy message ${id} has an invalid sender user ID`);
      }

      const timestamp = parseTimestamp(legacyMessage.timestamp, id);
      const isRead = legacyMessage.read === true;
      const readAt = isRead
        ? parseTimestamp(legacyMessage.readAt || legacyMessage.timestamp, id)
        : null;

      imported.push({
        id,
        mentorId: mentor?.id ?? null,
        studentId,
        senderUserId,
        senderRole,
        senderName,
        content,
        timestamp,
        isRead,
        readAt,
      });
    }
  }

  return { imported, skippedConversations, skippedMessageCount };
};

const main = async () => {
  const migrationSql = fs.readFileSync(migrationPath, "utf8");
  const legacyData = JSON.parse(fs.readFileSync(messagesPath, "utf8"));
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(migrationSql);

    const studentResult = await client.query("SELECT id, user_id, name, full_name FROM students");
    const mentorResult = await client.query("SELECT id, user_id FROM mentors WHERE user_id IS NOT NULL");
    const studentsById = new Map(studentResult.rows.map((student) => [Number(student.id), student]));
    const mentorsByUserId = new Map(
      mentorResult.rows.map((mentor) => [Number(mentor.user_id), { id: Number(mentor.id) }]),
    );
    const { imported: messages, skippedConversations, skippedMessageCount } = loadLegacyMessages(
      legacyData,
      studentsById,
      mentorsByUserId,
    );

    let insertedCount = 0;
    let existingCount = 0;
    for (const message of messages) {
      const insertResult = await client.query(
        `INSERT INTO mentor_direct_messages
           (id, mentor_id, student_id, sender_user_id, sender_role, sender_name, content, created_at, is_read, read_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO NOTHING
         RETURNING id`,
        [
          message.id,
          message.mentorId,
          message.studentId,
          message.senderUserId,
          message.senderRole,
          message.senderName,
          message.content,
          message.timestamp,
          message.isRead,
          message.readAt,
        ],
      );

      if (insertResult.rowCount > 0) {
        insertedCount += 1;
        continue;
      }

      const existingResult = await client.query(
        `SELECT mentor_id, student_id, sender_user_id, sender_role, sender_name, content, created_at
         FROM mentor_direct_messages
         WHERE id = $1`,
        [message.id],
      );
      const existing = existingResult.rows[0];
      if (
        !existing ||
        (existing.mentor_id === null ? null : Number(existing.mentor_id)) !== message.mentorId ||
        Number(existing.student_id) !== message.studentId ||
        (existing.sender_user_id === null ? null : Number(existing.sender_user_id)) !== message.senderUserId ||
        existing.sender_role !== message.senderRole ||
        existing.sender_name !== message.senderName ||
        existing.content !== message.content ||
        new Date(existing.created_at).getTime() !== message.timestamp.getTime()
      ) {
        throw new Error(`Message ID ${message.id} already exists with different content`);
      }
      existingCount += 1;
    }

    await client.query("COMMIT");
    console.log(
      `Direct-message migration complete: ${messages.length} mapped source messages, ${insertedCount} imported now, ${existingCount} already present, ${skippedMessageCount} skipped for identity review.`,
    );
    if (skippedConversations.length > 0) {
      console.warn(
        `Skipped legacy conversations with student names that do not match PostgreSQL student records: ${skippedConversations.join(", ")}. The original JSON remains unchanged.`,
      );
    }
    console.log(`The JSON source remains unchanged at ${messagesPath}`);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Direct-message migration/import failed; transaction rolled back:", error);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
};

main().catch(async (error) => {
  console.error("Unable to start direct-message migration/import:", error);
  await pool.end();
  process.exitCode = 1;
});
