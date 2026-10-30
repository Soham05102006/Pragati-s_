import { pool } from "../config/db.js";
import { resolveUserIntId } from "../utils/userResolver.js";

// ==========================================
// UTILITY & HELPER FUNCTIONS
// ==========================================
const withClient = async (fn) => {
  const client = await pool.connect();
  try {
    return await fn(client);
  } finally {
    client.release();
  }
};

const getModuleForMentor = async (client, moduleId, mentorId) => {
  const { rows } = await client.query(
    `
    SELECT m.id, m.course_id, cm.id AS student_module_id
    FROM modules m
    JOIN courses c ON c.id = m.course_id
    LEFT JOIN course_modules cm ON cm.source_mentor_module_id = m.id
    JOIN mentors ON mentors.id = c.mentor_id
    JOIN users ON users.id = mentors.user_id
    JOIN auth_users ON auth_users.id = users.auth_user_id
    WHERE m.id = $1
      AND auth_users.uuid_id = $2
    `,
    [moduleId, mentorId],
  );

  return rows[0] || null;
};

const getLessonForMentor = async (client, lessonId, mentorId) => {
  const { rows } = await client.query(
    `
    SELECT
      l.id,
      l.module_id,
      l.mentor_module_id,
      l.title,
      l.video_url,
      l.hls_url,
      l.thumbnail_url,
      l.duration_sec,
      l.lesson_type,
      l.status,
      l.prerequisites,
      l.chapter_markers,
      l.archived_video_urls,
      l.order_index,
      m.course_id
    FROM lessons l
    JOIN modules m ON m.id = l.mentor_module_id
    JOIN courses c ON c.id = m.course_id
    JOIN mentors ON mentors.id = c.mentor_id
    JOIN users ON users.id = mentors.user_id
    JOIN auth_users ON auth_users.id = users.auth_user_id
    WHERE l.id = $1
      AND auth_users.uuid_id = $2
    `,
    [lessonId, mentorId],
  );

  return rows[0] || null;
};

const getResourceForMentor = async (client, resourceId, mentorId) => {
  const { rows } = await client.query(
    `
    SELECT r.*
    FROM resources r
    LEFT JOIN lessons l ON l.id = r.lesson_id
    LEFT JOIN modules m ON m.id = l.mentor_module_id
    LEFT JOIN courses c1 ON c1.id = m.course_id
    LEFT JOIN courses c2 ON c2.id = r.course_id
    LEFT JOIN mentors mentor1 ON mentor1.id = c1.mentor_id
    LEFT JOIN users user1 ON user1.id = mentor1.user_id
    LEFT JOIN auth_users auth1 ON auth1.id = user1.auth_user_id
    LEFT JOIN mentors mentor2 ON mentor2.id = c2.mentor_id
    LEFT JOIN users user2 ON user2.id = mentor2.user_id
    LEFT JOIN auth_users auth2 ON auth2.id = user2.auth_user_id
    WHERE r.id = $1
      AND (
        auth1.uuid_id = $2
        OR auth2.uuid_id = $2
      )
    `,
    [resourceId, mentorId],
  );

  return rows[0] || null;
};

// ==========================================
// LESSON & RESOURCE SERVICES
// ==========================================

export const reorderLessonsInModule = async ({
  mentorId,
  moduleId,
  lessonOrder,
}) =>
  withClient(async (client) => {
    await client.query("BEGIN");

    try {
      const module = await getModuleForMentor(client, moduleId, mentorId);
      if (!module) {
        const err = new Error("Module not found");
        err.statusCode = 404;
        throw err;
      }

      const { rows: moduleLessons } = await client.query(
        `
        SELECT id
        FROM lessons
        WHERE mentor_module_id = $1
        ORDER BY order_index ASC, id ASC
        FOR UPDATE
        `,
        [moduleId],
      );

      const moduleLessonIds = moduleLessons.map((row) => row.id);
      const inputLessonIds = lessonOrder.map((item) => item.lessonId);

      if (inputLessonIds.length !== moduleLessonIds.length) {
        const err = new Error(
          "All lessons in the module must be included in lessonOrder",
        );
        err.statusCode = 400;
        throw err;
      }

      const inputSet = new Set(inputLessonIds);
      for (const id of moduleLessonIds) {
        if (!inputSet.has(id)) {
          const err = new Error("All lessonIds must belong to this module");
          err.statusCode = 400;
          throw err;
        }
      }

      await client.query(
        `UPDATE lessons
         SET lesson_order = lesson_order + 100000
         WHERE mentor_module_id = $1`,
        [moduleId],
      );

      for (const item of lessonOrder) {
        const result = await client.query(
          `
          UPDATE lessons
          SET order_index = $1,
              lesson_order = $1,
              updated_at = NOW()
          WHERE id = $2
            AND mentor_module_id = $3
          `,
          [item.orderIndex, item.lessonId, moduleId],
        );

        if (result.rowCount !== 1) {
          const err = new Error("Failed to update lesson order");
          err.statusCode = 400;
          throw err;
        }
      }

      await client.query("COMMIT");
      return { updatedCount: lessonOrder.length };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });

export const reorderModulesInCourse = async ({
  userId,
  courseId,
  moduleOrder,
}) =>
  withClient(async (client) => {
    await client.query("BEGIN");

    try {
      const { rows: courseRows } = await client.query(
        `SELECT courses.id
         FROM courses
         JOIN mentors ON mentors.id = courses.mentor_id
         JOIN users ON users.id = mentors.user_id
         JOIN auth_users ON auth_users.id = users.auth_user_id
         WHERE courses.id = $1 AND auth_users.uuid_id = $2`,
        [courseId, userId],
      );
      if (courseRows.length === 0) {
        const err = new Error("Course not found");
        err.statusCode = 404;
        throw err;
      }

      const { rows: modules } = await client.query(
        `SELECT id
         FROM modules
         WHERE course_id = $1
         ORDER BY order_index, id
         FOR UPDATE`,
        [courseId],
      );
      const moduleIds = modules.map(({ id }) => Number(id));
      const requestedIds = moduleOrder.map(({ id }) => Number(id));
      if (
        requestedIds.length !== moduleIds.length ||
        new Set(requestedIds).size !== requestedIds.length ||
        moduleIds.some((id) => !requestedIds.includes(id))
      ) {
        const err = new Error("moduleOrder must contain every module in this course exactly once");
        err.statusCode = 400;
        throw err;
      }

      await client.query(
        `UPDATE modules SET order_index = order_index + 100000 WHERE course_id = $1`,
        [courseId],
      );
      for (const item of moduleOrder) {
        await client.query(
          `UPDATE modules SET order_index = $1 WHERE id = $2 AND course_id = $3`,
          [item.orderIndex, item.id, courseId],
        );
      }

      await client.query("COMMIT");
      return { updatedCount: moduleOrder.length };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });

export const updateModuleById = async ({ userId, moduleId, title }) => {
  const { rows } = await pool.query(
    `UPDATE modules
     SET title = $1
     WHERE id = $2
       AND EXISTS (
         SELECT 1
         FROM courses
         JOIN mentors ON mentors.id = courses.mentor_id
         JOIN users ON users.id = mentors.user_id
         JOIN auth_users ON auth_users.id = users.auth_user_id
         WHERE courses.id = modules.course_id
           AND auth_users.uuid_id = $3
       )
     RETURNING id, title`,
    [title.trim(), moduleId, userId],
  );
  if (rows.length === 0) {
    const err = new Error("Module not found");
    err.statusCode = 404;
    throw err;
  }
  return rows[0];
};

export const addLessonToModule = async ({
  mentorId,
  moduleId,
  title,
  type = "Lesson",
  description,
  prerequisites = [],
  estimatedDuration,
  status = "draft",
}) =>
  withClient(async (client) => {
    await client.query("BEGIN");

    try {
      const module = await getModuleForMentor(client, moduleId, mentorId);
      if (!module) {
        const err = new Error("Module not found");
        err.statusCode = 404;
        throw err;
      }

      const prerequisiteIds = Array.isArray(prerequisites)
        ? [...new Set(prerequisites.map(Number))]
        : [];

      if (prerequisiteIds.length > 0) {
        const { rows: validPrereqs } = await client.query(
          `
          SELECT l.id
          FROM lessons l
          JOIN modules m ON m.id = l.mentor_module_id
          WHERE l.id = ANY($1::int[])
            AND m.course_id = $2
          `,
          [prerequisiteIds, module.course_id],
        );

        if (validPrereqs.length !== prerequisiteIds.length) {
          const err = new Error(
            "prerequisites must be valid lesson IDs within the same course",
          );
          err.statusCode = 400;
          throw err;
        }
      }

      const { rows: orderRows } = await client.query(
        `
        SELECT COALESCE(MAX(order_index), -1) + 1 AS next_order
        FROM lessons
        WHERE mentor_module_id = $1
        `,
        [moduleId],
      );

      const nextOrder = Number(orderRows[0].next_order);

      const { rows } = await client.query(
        `
        INSERT INTO lessons (
          module_id,
          mentor_module_id,
          title,
          lesson_type,
          description,
          duration,
          duration_sec,
          status,
          prerequisites,
          order_index,
          lesson_order,
          updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10, NOW())
        RETURNING id, order_index, status, lesson_type
        `,
        [
          module.student_module_id,
          moduleId,
          title,
          type,
          description || null,
          estimatedDuration === undefined || estimatedDuration === null
            ? null
            : `${Math.ceil(estimatedDuration / 60)} min`,
          estimatedDuration ?? null,
          status,
          prerequisiteIds.length ? prerequisiteIds.map(String) : null,
          nextOrder,
        ],
      );

      await client.query("COMMIT");
      return rows[0];
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });

export const updateLessonById = async ({ mentorId, lessonId, payload }) =>
  withClient(async (client) => {
    await client.query("BEGIN");

    try {
      const lesson = await getLessonForMentor(client, lessonId, mentorId);
      if (!lesson) {
        const err = new Error("Not found");
        err.statusCode = 404;
        throw err;
      }

      if (payload.status !== undefined) {
        const currentStatus = lesson.status;
        const nextStatus = payload.status;

        const allowed = {
          draft: ["published"],
          published: ["unpublished"],
          unpublished: ["published"],
        };

        if (
          currentStatus !== nextStatus &&
          !(allowed[currentStatus] || []).includes(nextStatus)
        ) {
          const err = new Error(
            `Invalid status transition from ${currentStatus} to ${nextStatus}`,
          );
          err.statusCode = 400;
          throw err;
        }
      }

      if (payload.prerequisites !== undefined) {
        const prerequisiteIds = [...new Set(payload.prerequisites.map(Number))];

        if (prerequisiteIds.length > 0) {
          const { rows: validPrereqs } = await client.query(
            `
            SELECT l.id
            FROM lessons l
            JOIN modules m ON m.id = l.mentor_module_id
            WHERE l.id = ANY($1::int[])
              AND m.course_id = $2
            `,
            [prerequisiteIds, lesson.course_id],
          );

          if (validPrereqs.length !== prerequisiteIds.length) {
            const err = new Error(
              "prerequisites must be valid lesson IDs within the same course",
            );
            err.statusCode = 400;
            throw err;
          }
        }
      }

      const nextArchived = Array.isArray(lesson.archived_video_urls)
        ? [...lesson.archived_video_urls]
        : [];

      let newVideoUrl = lesson.video_url;
      if (
        payload.videoUrl !== undefined &&
        payload.videoUrl !== lesson.video_url
      ) {
        if (lesson.video_url) {
          nextArchived.push(lesson.video_url);
        }
        newVideoUrl = payload.videoUrl;
      }

      const updatedTitle =
        payload.title !== undefined ? payload.title : lesson.title;
      const updatedType =
        payload.type !== undefined ? payload.type : lesson.lesson_type;
      const updatedHlsUrl =
        payload.hlsUrl !== undefined ? payload.hlsUrl : lesson.hls_url;
      const updatedThumbnailUrl =
        payload.thumbnailUrl !== undefined
          ? payload.thumbnailUrl
          : lesson.thumbnail_url;
      const updatedDuration =
        payload.duration !== undefined ? payload.duration : lesson.duration_sec;
      const updatedStatus =
        payload.status !== undefined ? payload.status : lesson.status;
      const updatedPrerequisites =
        payload.prerequisites !== undefined
          ? payload.prerequisites.map(String)
          : lesson.prerequisites;
      const updatedMarkers =
        payload.chapterMarkers !== undefined
          ? payload.chapterMarkers
          : lesson.chapter_markers;

      const { rows } = await client.query(
        `
        UPDATE lessons
        SET title = $1,
            lesson_type = $14,
            video_url = $2,
            hls_url = $3,
            thumbnail_url = $4,
            duration = $13,
            duration_sec = $5,
            status = $6,
            prerequisites = $7,
            chapter_markers = $8,
            archived_video_urls = $9,
            updated_at = NOW()
        WHERE id = $10
          AND module_id = $11
          AND mentor_module_id = $12
        RETURNING id, status
        `,
        [
          updatedTitle,
          newVideoUrl,
          updatedHlsUrl,
          updatedThumbnailUrl,
          updatedDuration ?? null,
          updatedStatus,
          updatedPrerequisites ?? null,
          updatedMarkers ?? null,
          nextArchived.length ? nextArchived : null,
          lessonId,
          lesson.module_id,
          lesson.mentor_module_id,
          updatedDuration === null || updatedDuration === undefined
            ? null
            : `${Math.ceil(updatedDuration / 60)} min`,
          updatedType,
        ],
      );

      if (rows.length === 0) {
        const err = new Error("Not found");
        err.statusCode = 404;
        throw err;
      }

      await client.query("COMMIT");
      return rows[0];
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });

export const deleteLessonById = async ({ mentorId, lessonId }) =>
  withClient(async (client) => {
    const lesson = await getLessonForMentor(client, lessonId, mentorId);
    if (!lesson) {
      const err = new Error("Lesson not found");
      err.statusCode = 404;
      throw err;
    }

    await client.query("DELETE FROM lessons WHERE id = $1", [lessonId]);
    return true;
  });

export const moveLessonToModule = async ({ mentorId, lessonId, moduleId }) =>
  withClient(async (client) => {
    await client.query("BEGIN");
    try {
      const lesson = await getLessonForMentor(client, lessonId, mentorId);
      const destination = await getModuleForMentor(client, moduleId, mentorId);
      if (!lesson || !destination) {
        const err = new Error("Lesson or destination section not found");
        err.statusCode = 404;
        throw err;
      }
      if (Number(lesson.course_id) !== Number(destination.course_id)) {
        const err = new Error("Lessons can only be moved within the same course");
        err.statusCode = 400;
        throw err;
      }

      const { rows } = await client.query(
        `SELECT COALESCE(MAX(order_index), -1) + 1 AS next_order
         FROM lessons
         WHERE mentor_module_id = $1`,
        [moduleId],
      );
      const nextOrder = Number(rows[0].next_order);
      await client.query(
        `UPDATE lessons
         SET module_id = $1,
             mentor_module_id = $2,
             order_index = $3,
             lesson_order = $3,
             updated_at = NOW()
         WHERE id = $4`,
        [destination.student_module_id, moduleId, nextOrder, lessonId],
      );
      await client.query("COMMIT");
      return true;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });

export const checkLessonAccessByUser = async ({ userId, lessonId }) =>
  withClient(async (client) => {
    const studentUserResult = await client.query(
      `SELECT user_id FROM students WHERE id = $1 AND user_id IS NOT NULL`,
      [userId],
    );
    const studentUserId = studentUserResult.rows[0]?.user_id;
    if (!studentUserId) {
      const err = new Error("Student account is not linked to a user");
      err.statusCode = 404;
      throw err;
    }

    const { rows: lessonRows } = await client.query(
      `
      SELECT l.prerequisites
      FROM lessons l
      JOIN course_modules cm ON cm.id = l.module_id
      JOIN training_courses tc ON tc.id = cm.course_id
      LEFT JOIN courses mentor_course
        ON mentor_course.id = tc.source_mentor_course_id
      LEFT JOIN student_course_enrollments enrollment
        ON enrollment.course_id = tc.id AND enrollment.student_id = $2
      LEFT JOIN drive_enrollments drive_enrollment
        ON drive_enrollment.drive_id = mentor_course.drive_id
       AND drive_enrollment.student_id = $2
      LEFT JOIN mentor_course_student_access student_access
        ON student_access.course_id = mentor_course.id
       AND student_access.student_id = $2
      WHERE l.id = $1
        AND l.status = 'published'
        AND tc.status = 'published'
        AND (
          tc.source_mentor_course_id IS NULL
          OR (
            mentor_course.status = 'published'
            AND (
              (mentor_course.visibility = 'Private'
                AND student_access.student_id IS NOT NULL)
              OR (
                mentor_course.visibility IS DISTINCT FROM 'Private'
                AND (
                  (mentor_course.access_visibility = 'Everyone'
                    AND (enrollment.status = 'active' OR drive_enrollment.student_id IS NOT NULL))
                  OR (mentor_course.access_visibility = 'Organization Members Only'
                    AND drive_enrollment.student_id IS NOT NULL)
                  OR (mentor_course.access_visibility = 'Specific Users'
                    AND student_access.student_id IS NOT NULL)
                )
              )
            )
          )
        )
      `,
      [lessonId, studentUserId],
    );

    if (lessonRows.length === 0) {
      const err = new Error("Not found");
      err.statusCode = 404;
      throw err;
    }

    const requiredLessons = Array.isArray(lessonRows[0].prerequisites)
      ? lessonRows[0].prerequisites
          .map(Number)
          .filter((n) => Number.isInteger(n))
      : [];

    if (requiredLessons.length === 0) {
      return { hasAccess: true, requiredLessons: [] };
    }

    const { rows: completedRows } = await client.query(
      `
      SELECT lesson_id
      FROM lesson_progress
      WHERE student_id = $1
        AND lesson_id = ANY($2::int[])
        AND completed_at IS NOT NULL
      `,
      [userId, requiredLessons],
    );

    const completedSet = new Set(
      completedRows.map((row) => Number(row.lesson_id)),
    );
    const hasAccess = requiredLessons.every((lessonIdValue) =>
      completedSet.has(lessonIdValue),
    );

    return { hasAccess, requiredLessons };
  });

export const addResourceRecord = async ({
  mentorId,
  lessonId = null,
  courseId = null,
  title,
  fileUrl,
  type,
}) =>
  withClient(async (client) => {
    const belongsToLesson = lessonId !== null && lessonId !== undefined;
    const belongsToCourse = courseId !== null && courseId !== undefined;

    if (belongsToLesson) {
      const { rows } = await client.query(
        `
        SELECT l.id
        FROM lessons l
        JOIN modules m ON m.id = l.mentor_module_id
        JOIN courses c ON c.id = m.course_id
        JOIN mentors ON mentors.id = c.mentor_id
        JOIN users ON users.id = mentors.user_id
        JOIN auth_users ON auth_users.id = users.auth_user_id
        WHERE l.id = $1
          AND auth_users.uuid_id = $2
        `,
        [lessonId, mentorId],
      );

      if (rows.length === 0) {
        const err = new Error("Lesson not found");
        err.statusCode = 404;
        throw err;
      }
    }

    if (belongsToCourse) {
      const { rows } = await client.query(
        `
        SELECT courses.id
        FROM courses
        JOIN mentors ON mentors.id = courses.mentor_id
        JOIN users ON users.id = mentors.user_id
        JOIN auth_users ON auth_users.id = users.auth_user_id
        WHERE courses.id = $1
          AND auth_users.uuid_id = $2
        `,
        [courseId, mentorId],
      );

      if (rows.length === 0) {
        const err = new Error("Course not found");
        err.statusCode = 404;
        throw err;
      }
    }

    const { rows } = await client.query(
      `
      INSERT INTO resources (
        lesson_id,
        course_id,
        title,
        file_url,
        type
      )
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id
      `,
      [lessonId, courseId, title, fileUrl, type],
    );

    return rows[0];
  });

export const deleteResourceById = async ({ mentorId, resourceId }) =>
  withClient(async (client) => {
    const resource = await getResourceForMentor(client, resourceId, mentorId);

    if (!resource) {
      const err = new Error("Not found");
      err.statusCode = 404;
      throw err;
    }

    await client.query(
      `
      DELETE FROM resources
      WHERE id = $1
      `,
      [resourceId],
    );

    return true;
  });

// ==========================================
// COURSE & MODULE SERVICES
// ==========================================

export const createCourseService = async ({
  userId,
  title,
  description,
  shortDescription,
  category,
  subcategory,
  level,
  language,
  estimatedDuration,
  thumbnailUrl,
  visibility,
  pricingModel,
  currency,
  basePrice,
  skillTags,
  driveId,
}) => {
  try {
    const mentorQuery = `
      SELECT mentors.id
      FROM mentors
      INNER JOIN users ON users.id = mentors.user_id
      INNER JOIN auth_users ON auth_users.id = users.auth_user_id
      WHERE auth_users.uuid_id = $1
    `;

    const driveQuery = `
      SELECT recruitment_drives.id
      FROM recruitment_drives
      INNER JOIN users ON users.id = recruitment_drives.mentor_id
      INNER JOIN auth_users ON auth_users.id = users.auth_user_id
      WHERE recruitment_drives.id = $1
        AND auth_users.uuid_id = $2
    `;

    const mentorRes = await pool.query(mentorQuery, [userId]);
    const mentorId = mentorRes.rows[0]?.id;

    if (!mentorId) {
      return {
        status: "FORBIDDEN",
      };
    }

    const driveRes = await pool.query(driveQuery, [driveId, userId]);

    if (driveRes.rows.length === 0) {
      return {
        status: "FORBIDDEN",
      };
    }

    const createCourseQuery = `
      INSERT INTO courses (
        title,
        description,
        short_description,
        category,
        subcategory,
        level,
        language,
        estimated_duration,
        thumbnail_url,
        visibility,
        pricing_model,
        currency,
        base_price,
        skill_tags,
        drive_id,
        mentor_id,
        status
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
        $14, $15, $16, $17
      )
      RETURNING id, status
    `;

    const courseResult = await pool.query(createCourseQuery, [
      title.trim(),
      description?.trim() || "",
      shortDescription?.trim() || "",
      category || null,
      subcategory || null,
      level || null,
      language || null,
      estimatedDuration || null,
      thumbnailUrl || null,
      visibility || "Draft",
      pricingModel || "Paid",
      currency || "INR",
      basePrice === "" || basePrice === undefined ? null : basePrice,
      skillTags,
      driveId,
      mentorId,
      visibility === "Published" ? "published" : "draft",
    ]);

    const createdCourse = courseResult.rows[0];

    const createModuleQuery = `
      INSERT INTO modules (
        course_id,
        title,
        order_index
      )
      VALUES ($1, $2, $3)
      RETURNING id
    `;

    const moduleResult = await pool.query(createModuleQuery, [
      createdCourse.id,
      "Module 1",
      0,
    ]);

    return {
      courseId: createdCourse.id,
      firstModuleId: moduleResult.rows[0].id,
      status: createdCourse.status,
    };
  } catch (error) {
    console.error("createCourseService Error:", error);
    throw error;
  }
};

export const getCoursesService = async ({
  userId,
  userRole,
  status,
  driveId,
}) => {
  try {
    const intUserId = await resolveUserIntId(userId);
    let mentorId = null;

    if (userRole === "mentor") {
      const mentorRes = await pool.query(`SELECT id FROM mentors WHERE user_id = $1`, [intUserId]);
      mentorId = mentorRes.rows[0]?.id;

      if (!mentorId) {
        const ins = await pool.query(
          `INSERT INTO mentors (user_id, bio, expertise_tags, status, verified)
           VALUES ($1, 'Mentor', ARRAY['Engineering'], 'active', true)
           ON CONFLICT DO NOTHING RETURNING id`,
          [intUserId]
        );
        mentorId = ins.rows[0]?.id;
        if (!mentorId) {
          const secondTry = await pool.query(`SELECT id FROM mentors WHERE user_id = $1`, [intUserId]);
          mentorId = secondTry.rows[0]?.id;
        }
      }
    }

    let query = `
      SELECT
        courses.id AS "courseId",
        courses.title,
        COALESCE(courses.short_description, courses.description, '') AS description,
        courses.category,
        courses.thumbnail_url AS "thumbnailUrl",
        courses.skill_tags AS "skillTags",
        courses.status,
        courses.drive_id AS "driveId",
        COALESCE(NULLIF(mentors.name, ''), users.full_name, 'Mentor') AS mentor,
        COUNT(modules.id)::int AS "moduleCount",
        (
          SELECT COUNT(DISTINCT enrollment.student_id)::int
          FROM training_courses tc
          JOIN student_course_enrollments enrollment
            ON enrollment.course_id = tc.id AND enrollment.status = 'active'
          WHERE tc.source_mentor_course_id = courses.id
        ) AS students,
        courses.created_at AS "createdAt"
      FROM courses
      JOIN mentors ON mentors.id = courses.mentor_id
      JOIN users ON users.id = mentors.user_id
      LEFT JOIN modules ON modules.course_id = courses.id
      WHERE 1=1
    `;

    const values = [];

    if (userRole === "mentor" && mentorId) {
      values.push(mentorId);
      query += ` AND courses.mentor_id = $${values.length}`;
    }

    if (status) {
      values.push(status);
      query += ` AND LOWER(courses.status) = LOWER($${values.length})`;
    }

    if (driveId) {
      values.push(driveId);
      query += ` AND courses.drive_id = $${values.length}`;
    }

    query += `
      GROUP BY courses.id, mentors.name, users.full_name
      ORDER BY courses.created_at DESC
    `;

    const result = await pool.query(query, values);
    return result.rows;
  } catch (error) {
    console.error("getCoursesService Error:", error);
    throw error;
  }
};

export const getCourseByIdService = async ({ userId, courseId }) => {
  try {
    const getCourseQuery = `
      SELECT
        courses.id AS "courseId",
        courses.title,
        courses.status,
        courses.description AS "fullDescription",
        courses.short_description AS "shortDescription",
        courses.category,
        courses.subcategory,
        courses.level,
        courses.language,
        courses.estimated_duration AS "estimatedDuration",
        courses.thumbnail_url AS "thumbnailUrl",
        courses.visibility,
        courses.access_visibility AS "accessVisibility",
        courses.additional_categories AS "additionalCategories",
        courses.additional_tags AS "additionalTags",
        courses.requirements,
        courses.allow_self_enroll AS "allowSelfEnroll",
        courses.require_approval AS "requireApproval",
        courses.enable_certificate AS "enableCertificate",
        courses.downloadable_certificate AS "downloadableCertificate",
        courses.enable_discussion AS "enableDiscussion",
        courses.enable_reviews AS "enableReviews",
        courses.preview_lecture_id AS "previewLectureId",
        courses.meta_title AS "metaTitle",
        courses.meta_description AS "metaDescription",
        courses.pricing_model AS "pricingModel",
        courses.currency,
        courses.base_price AS "basePrice",
        courses.skill_tags AS "skillTags",
        auth_users.uuid_id AS mentor_auth_uuid,
        modules.id AS "moduleId",
        modules.title AS "moduleTitle",
        modules.order_index AS "moduleOrder",
        lessons.id AS "lessonId",
        lessons.title AS "lessonTitle",
        lessons.duration AS "lessonDuration",
        lessons.lesson_type AS "lessonType"
      FROM courses
      INNER JOIN mentors ON mentors.id = courses.mentor_id
      INNER JOIN users ON users.id = mentors.user_id
      INNER JOIN auth_users ON auth_users.id = users.auth_user_id
      LEFT JOIN modules ON modules.course_id = courses.id
      LEFT JOIN lessons
        ON lessons.mentor_module_id = modules.id
      WHERE courses.id = $1
      ORDER BY modules.order_index ASC, lessons.lesson_order ASC
    `;

    const result = await pool.query(getCourseQuery, [courseId]);

    if (result.rows.length === 0) {
      return {
        statusCode: 404,
        message: "Course not found",
      };
    }

    const firstRow = result.rows[0];

    if (String(firstRow.mentor_auth_uuid) !== String(userId)) {
      return {
        statusCode: 403,
        message: "Forbidden",
      };
    }

    const formattedCourse = {
      courseId: firstRow.courseId,
      title: firstRow.title,
      status: firstRow.status,
      fullDescription: firstRow.fullDescription || "",
      shortDescription:
        firstRow.shortDescription || firstRow.fullDescription || "",
      category: firstRow.category || "",
      subcategory: firstRow.subcategory || "",
      level: firstRow.level || "",
      language: firstRow.language || "",
      estimatedDuration: firstRow.estimatedDuration || "",
      thumbnailUrl: firstRow.thumbnailUrl || "",
      thumbnail: firstRow.thumbnailUrl || "",
      visibility:
        firstRow.visibility ||
        (firstRow.status === "published" ? "Published" : "Draft"),
      accessVisibility: firstRow.accessVisibility || "Everyone",
      additionalCategories: firstRow.additionalCategories || [],
      additionalTags: firstRow.additionalTags || [],
      requirements: firstRow.requirements || "",
      allowSelfEnroll: firstRow.allowSelfEnroll,
      requireApproval: firstRow.requireApproval,
      enableCertificate: firstRow.enableCertificate,
      downloadableCertificate: firstRow.downloadableCertificate,
      enableDiscussion: firstRow.enableDiscussion,
      enableReviews: firstRow.enableReviews,
      previewLectureId: firstRow.previewLectureId
        ? String(firstRow.previewLectureId)
        : "",
      metaTitle: firstRow.metaTitle || "",
      metaDescription: firstRow.metaDescription || "",
      pricingModel: firstRow.pricingModel || "Paid",
      currency: firstRow.currency || "INR",
      basePrice:
        firstRow.basePrice === null ? "" : String(firstRow.basePrice ?? ""),
      skillTags: firstRow.skillTags || [],
      modules: [],
    };

    const moduleById = new Map();
    for (const row of result.rows) {
      if (row.moduleId && !moduleById.has(row.moduleId)) {
        const module = {
          id: row.moduleId,
          moduleId: row.moduleId,
          title: row.moduleTitle,
          orderIndex: row.moduleOrder,
          lectures: [],
          lessons: [],
        };
        moduleById.set(row.moduleId, module);
        formattedCourse.modules.push(module);
      }

      if (row.lessonId) {
        const module = moduleById.get(row.moduleId);
        const lecture = {
          id: row.lessonId,
          title: row.lessonTitle,
          type: row.lessonType || "Lesson",
          duration: row.lessonDuration || "",
        };
        module.lectures.push(lecture);
        module.lessons.push(lecture);
      }
    }

    return {
      statusCode: 200,
      data: formattedCourse,
    };
  } catch (error) {
    console.error("getCourseByIdService Error:", error);
    throw error;
  }
};

export const getCourseStudentAccessService = async ({ userId, courseId }) => {
  const result = await pool.query(
    `SELECT auth_users.uuid_id AS mentor_auth_uuid
     FROM courses
     JOIN mentors ON mentors.id = courses.mentor_id
     JOIN users ON users.id = mentors.user_id
     JOIN auth_users ON auth_users.id = users.auth_user_id
     WHERE courses.id = $1`,
    [courseId],
  );
  if (!result.rows[0]) {
    const error = new Error("Course not found");
    error.statusCode = 404;
    throw error;
  }
  if (String(result.rows[0].mentor_auth_uuid) !== String(userId)) {
    const error = new Error("Forbidden");
    error.statusCode = 403;
    throw error;
  }

  const [students, selected] = await Promise.all([
    pool.query(
      `SELECT
         users.id,
         COALESCE(
           NULLIF(students.full_name, ''),
           NULLIF(students.name, ''),
           NULLIF(users.full_name, ''),
           NULLIF(users.username, ''),
           users.email
         ) AS name,
         users.email
       FROM users
       LEFT JOIN students ON students.user_id = users.id
       WHERE LOWER(users.role) = 'student'
       ORDER BY name ASC, users.id ASC`,
    ),
    pool.query(
      `SELECT student_id
       FROM mentor_course_student_access
       WHERE course_id = $1
       ORDER BY student_id ASC`,
      [courseId],
    ),
  ]);
  return {
    students: students.rows,
    allowedStudentIds: selected.rows.map((row) => row.student_id),
  };
};

export const updateCourseStudentAccessService = async ({
  userId,
  courseId,
  studentIds,
}) =>
  withClient(async (client) => {
    const owner = await client.query(
      `SELECT auth_users.uuid_id AS mentor_auth_uuid
       FROM courses
       JOIN mentors ON mentors.id = courses.mentor_id
       JOIN users ON users.id = mentors.user_id
       JOIN auth_users ON auth_users.id = users.auth_user_id
       WHERE courses.id = $1`,
      [courseId],
    );
    if (!owner.rows[0]) {
      const error = new Error("Course not found");
      error.statusCode = 404;
      throw error;
    }
    if (String(owner.rows[0].mentor_auth_uuid) !== String(userId)) {
      const error = new Error("Forbidden");
      error.statusCode = 403;
      throw error;
    }

    const uniqueIds = [...new Set(studentIds)];
    const validStudents = await client.query(
      `SELECT id
       FROM users
       WHERE id = ANY($1::int[])
         AND LOWER(role) = 'student'`,
      [uniqueIds],
    );
    if (validStudents.rowCount !== uniqueIds.length) {
      const error = new Error("One or more selected users are not students");
      error.statusCode = 400;
      throw error;
    }

    await client.query("BEGIN");
    try {
      await client.query(
        `DELETE FROM mentor_course_student_access WHERE course_id = $1`,
        [courseId],
      );
      if (uniqueIds.length) {
        await client.query(
          `INSERT INTO mentor_course_student_access (course_id, student_id)
           SELECT $1, selected.student_id
           FROM unnest($2::int[]) AS selected(student_id)`,
          [courseId, uniqueIds],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
    return { allowedStudentIds: uniqueIds };
  });

export const getCourseEnrollmentRequestsService = async ({ userId, courseId }) => {
  const owner = await pool.query(
    `SELECT auth_users.uuid_id AS mentor_auth_uuid
     FROM courses
     JOIN mentors ON mentors.id = courses.mentor_id
     JOIN users ON users.id = mentors.user_id
     JOIN auth_users ON auth_users.id = users.auth_user_id
     WHERE courses.id = $1`,
    [courseId],
  );
  if (!owner.rows[0]) {
    const error = new Error("Course not found");
    error.statusCode = 404;
    throw error;
  }
  if (String(owner.rows[0].mentor_auth_uuid) !== String(userId)) {
    const error = new Error("Forbidden");
    error.statusCode = 403;
    throw error;
  }

  const result = await pool.query(
    `SELECT
       enrollment.id,
       enrollment.student_id AS "studentId",
       enrollment.status,
       enrollment.enrolled_at AS "enrolledAt",
       COALESCE(
         NULLIF(students.full_name, ''),
         NULLIF(students.name, ''),
         NULLIF(users.full_name, ''),
         users.email
       ) AS "studentName",
       users.email
     FROM student_course_enrollments enrollment
     JOIN training_courses tc ON tc.id = enrollment.course_id
     JOIN courses ON courses.id = tc.source_mentor_course_id
     JOIN users ON users.id = enrollment.student_id
     LEFT JOIN students ON students.user_id = users.id
     WHERE courses.id = $1
       AND enrollment.status = 'pending'
     ORDER BY enrollment.enrolled_at ASC`,
    [courseId],
  );
  return result.rows;
};

export const reviewCourseEnrollmentService = async ({
  userId,
  courseId,
  enrollmentId,
  status,
}) =>
  withClient(async (client) => {
    const owner = await client.query(
      `SELECT auth_users.uuid_id AS mentor_auth_uuid
       FROM courses
       JOIN mentors ON mentors.id = courses.mentor_id
       JOIN users ON users.id = mentors.user_id
       JOIN auth_users ON auth_users.id = users.auth_user_id
       WHERE courses.id = $1`,
      [courseId],
    );
    if (!owner.rows[0]) {
      const error = new Error("Course not found");
      error.statusCode = 404;
      throw error;
    }
    if (String(owner.rows[0].mentor_auth_uuid) !== String(userId)) {
      const error = new Error("Forbidden");
      error.statusCode = 403;
      throw error;
    }
    if (!["active", "rejected"].includes(status)) {
      const error = new Error("Enrollment status must be active or rejected");
      error.statusCode = 400;
      throw error;
    }
    const result = await client.query(
      `UPDATE student_course_enrollments enrollment
       SET status = $1, reviewed_at = NOW()
       FROM training_courses tc
       WHERE enrollment.id = $2
         AND enrollment.course_id = tc.id
         AND tc.source_mentor_course_id = $3
         AND enrollment.status = 'pending'
       RETURNING enrollment.id, enrollment.status, enrollment.reviewed_at`,
      [status, enrollmentId, courseId],
    );
    if (!result.rows[0]) {
      const error = new Error("Pending enrollment request not found");
      error.statusCode = 404;
      throw error;
    }
    return result.rows[0];
  });

export const updateCourseService = async ({
  courseId,
  userId,
  title,
  description,
  fullDescription,
  shortDescription,
  category,
  subcategory,
  level,
  language,
  estimatedDuration,
  thumbnailUrl,
  visibility,
  accessVisibility,
  additionalCategories,
  additionalTags,
  requirements,
  allowSelfEnroll,
  requireApproval,
  enableCertificate,
  downloadableCertificate,
  enableDiscussion,
  enableReviews,
  previewLectureId,
  metaTitle,
  metaDescription,
  pricingModel,
  currency,
  basePrice,
  skillTags,
  status,
}) => {
  try {
    const checkQuery = `
      SELECT
        courses.id,
        courses.status,
        auth_users.uuid_id AS mentor_auth_uuid
      FROM courses
      INNER JOIN mentors ON mentors.id = courses.mentor_id
      INNER JOIN users ON users.id = mentors.user_id
      INNER JOIN auth_users ON auth_users.id = users.auth_user_id
      WHERE courses.id = $1
    `;

    const checkRes = await pool.query(checkQuery, [courseId]);

    if (checkRes.rows.length === 0) {
      return {
        statusCode: 404,
        success: false,
        message: "Course not found",
      };
    }

    const courseData = checkRes.rows[0];

    if (String(courseData.mentor_auth_uuid) !== String(userId)) {
      return {
        statusCode: 403,
        success: false,
        message: "Forbidden",
      };
    }

    if (previewLectureId) {
      const lessonResult = await pool.query(
        `SELECT lessons.id
         FROM lessons
         JOIN modules ON modules.id = lessons.mentor_module_id
         WHERE lessons.id = $1 AND modules.course_id = $2`,
        [previewLectureId, courseId],
      );
      if (lessonResult.rowCount !== 1) {
        return {
          statusCode: 400,
          success: false,
          message: "Preview lecture must belong to this course",
        };
      }
    }

    const currentStatus = courseData.status;

    if (status !== undefined && status !== currentStatus) {
      if (currentStatus === "archived") {
        return {
          statusCode: 400,
          success: false,
          message: "Cannot update status of an archived course",
        };
      }
      if (currentStatus === "published" && status === "draft") {
        return {
          statusCode: 400,
          success: false,
          message: "Cannot transition status back to draft from published",
        };
      }
    }

    const updates = [];
    const values = [];
    let index = 1;

    const editableFields = [
      ["title", title, (value) => value.trim()],
      ["description", fullDescription ?? description, (value) => value.trim()],
      ["short_description", shortDescription, (value) => value.trim()],
      ["category", category],
      ["subcategory", subcategory],
      ["level", level],
      ["language", language],
      ["estimated_duration", estimatedDuration],
      ["thumbnail_url", thumbnailUrl],
      ["visibility", visibility],
      ["access_visibility", accessVisibility],
      ["additional_categories", additionalCategories],
      ["additional_tags", additionalTags],
      ["requirements", requirements],
      ["allow_self_enroll", allowSelfEnroll],
      ["require_approval", requireApproval],
      ["enable_certificate", enableCertificate],
      ["downloadable_certificate", downloadableCertificate],
      ["enable_discussion", enableDiscussion],
      ["enable_reviews", enableReviews],
      [
        "preview_lecture_id",
        previewLectureId === "" ? null : previewLectureId,
      ],
      ["meta_title", metaTitle],
      ["meta_description", metaDescription],
      ["pricing_model", pricingModel],
      ["currency", currency],
      ["base_price", basePrice, (value) => (value === "" ? null : value)],
      ["skill_tags", skillTags],
      ["status", status],
    ];

    for (const [column, value, transform] of editableFields) {
      if (value !== undefined) {
        updates.push(`${column} = $${index++}`);
        values.push(transform ? transform(value) : value);
      }
    }

    if (updates.length === 0) {
      return {
        statusCode: 400,
        success: false,
        message: "No fields provided for update",
      };
    }

    values.push(courseId);

    const updateCourseQuery = `
      UPDATE courses
      SET ${updates.join(", ")}, updated_at = NOW()
      WHERE id = $${index}
      RETURNING id, status
    `;

    const updateResult = await pool.query(updateCourseQuery, values);

    return {
      statusCode: 200,
      success: true,
      courseId: updateResult.rows[0].id,
      status: updateResult.rows[0].status,
    };
  } catch (error) {
    console.error("updateCourseService Error:", error);
    throw error;
  }
};

export const deleteCourseService = async ({ courseId, userId }) => {
  try {
    const checkQuery = `
      SELECT
        courses.id,
        auth_users.uuid_id AS mentor_auth_uuid
      FROM courses
      INNER JOIN mentors ON mentors.id = courses.mentor_id
      INNER JOIN users ON users.id = mentors.user_id
      INNER JOIN auth_users ON auth_users.id = users.auth_user_id
      WHERE courses.id = $1
    `;

    const checkRes = await pool.query(checkQuery, [courseId]);

    if (checkRes.rows.length === 0) {
      return {
        statusCode: 404,
        success: false,
        message: "Course not found",
      };
    }

    const courseData = checkRes.rows[0];

    if (String(courseData.mentor_auth_uuid) !== String(userId)) {
      return {
        statusCode: 403,
        success: false,
        message: "Forbidden",
      };
    }

    const archiveQuery = `
      UPDATE courses
      SET status = 'archived', updated_at = NOW()
      WHERE id = $1
    `;

    await pool.query(archiveQuery, [courseId]);

    return {
      statusCode: 200,
      success: true,
      message: "Course archived successfully",
    };
  } catch (error) {
    console.error("deleteCourseService Error:", error);
    throw error;
  }
};

export const createModuleService = async ({
  courseId,
  userId,
  title,
  orderIndex,
}) => {
  try {
    const checkQuery = `
      SELECT
        courses.id,
        auth_users.uuid_id AS mentor_auth_uuid
      FROM courses
      INNER JOIN mentors ON mentors.id = courses.mentor_id
      INNER JOIN users ON users.id = mentors.user_id
      INNER JOIN auth_users ON auth_users.id = users.auth_user_id
      WHERE courses.id = $1
    `;

    const checkRes = await pool.query(checkQuery, [courseId]);

    if (checkRes.rows.length === 0) {
      return {
        statusCode: 404,
        success: false,
        message: "Course not found",
      };
    }

    const courseData = checkRes.rows[0];

    if (String(courseData.mentor_auth_uuid) !== String(userId)) {
      return {
        statusCode: 403,
        success: false,
        message: "Forbidden",
      };
    }

    const createModuleQuery = `
      INSERT INTO modules (
        course_id,
        title,
        order_index
      )
      VALUES ($1, $2, $3)
      RETURNING id, order_index
    `;

    const result = await pool.query(createModuleQuery, [
      courseId,
      title.trim(),
      orderIndex,
    ]);

    return {
      statusCode: 201,
      success: true,
      moduleId: result.rows[0].id,
      orderIndex: result.rows[0].order_index,
    };
  } catch (error) {
    console.error("createModuleService Error:", error);
    throw error;
  }
};

export const deleteModuleService = async ({ moduleId, userId }) => {
  try {
    const checkQuery = `
      SELECT
        modules.id,
        auth_users.uuid_id AS mentor_auth_uuid
      FROM modules
      INNER JOIN courses ON courses.id = modules.course_id
      INNER JOIN mentors ON mentors.id = courses.mentor_id
      INNER JOIN users ON users.id = mentors.user_id
      INNER JOIN auth_users ON auth_users.id = users.auth_user_id
      WHERE modules.id = $1
    `;

    const checkRes = await pool.query(checkQuery, [moduleId]);

    if (checkRes.rows.length === 0) {
      return {
        statusCode: 404,
        success: false,
        message: "Module not found",
      };
    }

    const moduleData = checkRes.rows[0];

    if (String(moduleData.mentor_auth_uuid) !== String(userId)) {
      return {
        statusCode: 403,
        success: false,
        message: "Forbidden",
      };
    }

    const deleteQuery = `
      DELETE FROM modules
      WHERE id = $1
    `;

    await pool.query(deleteQuery, [moduleId]);

    return {
      statusCode: 200,
      success: true,
      message: "Module deleted",
    };
  } catch (error) {
    console.error("deleteModuleService Error:", error);
    throw error;
  }
};
