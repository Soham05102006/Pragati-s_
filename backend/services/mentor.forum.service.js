import { pool } from "../config/db.js";

const userDisplayName = (user) => user?.name || user?.fullName || user?.email || "User";

const relativeTime = (timestamp) => {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(timestamp).getTime()) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

const mapPost = (row) => ({
  id: row.id,
  author: row.is_anonymous ? "Anonymous Student" : userDisplayName(row),
  isAnonymous: row.is_anonymous,
  isMentor: !row.is_anonymous && ["mentor", "admin"].includes(String(row.role).toLowerCase()),
  time: row.created_at,
  content: row.content,
  votes: Number(row.votes || 0),
  voted: row.voted === 1 ? "up" : row.voted === -1 ? "down" : null,
  isOwner: row.is_owner,
});

export const listThreads = async (userId, category) => {
  const threadResult = await pool.query(
    `SELECT thread.id, thread.title, thread.category, thread.description,
            thread.created_at AS "startedAt", thread.is_anonymous,
            thread.created_by,
            CASE WHEN thread.is_anonymous THEN 'Anonymous Student'
                 ELSE COALESCE(NULLIF(author.full_name, ''), author.email)
            END AS "startedBy",
            COUNT(post.id)::int AS "postCount"
     FROM mentor_forum_threads thread
     JOIN users author ON author.id = thread.created_by
     LEFT JOIN mentor_forum_posts post
       ON post.thread_id = thread.id AND post.deleted_at IS NULL
     WHERE thread.deleted_at IS NULL
       AND ($1::text IS NULL OR LOWER(thread.category) = LOWER($1))
     GROUP BY thread.id, author.id
     ORDER BY thread.created_at DESC, thread.id DESC`,
    [category && category !== "All" ? category : null],
  );
  const ids = threadResult.rows.map((thread) => thread.id);
  if (!ids.length) return [];

  const postResult = await pool.query(
    `SELECT post.id, post.thread_id, post.user_id, post.content,
            post.is_anonymous, post.created_at, author.full_name AS name,
            author.email, author.role,
            COUNT(vote.user_id)::int AS votes,
            MAX(CASE WHEN vote.user_id = $2 THEN vote.value END)::int AS voted,
            (post.user_id = $2) AS is_owner
     FROM mentor_forum_posts post
     JOIN users author ON author.id = post.user_id
     LEFT JOIN mentor_forum_votes vote ON vote.post_id = post.id
     WHERE post.thread_id = ANY($1::int[]) AND post.deleted_at IS NULL
     GROUP BY post.id, author.id
     ORDER BY post.thread_id, post.created_at, post.id`,
    [ids, userId],
  );

  const postsByThread = new Map();
  for (const row of postResult.rows) {
    const posts = postsByThread.get(row.thread_id) || [];
    posts.push(mapPost(row));
    postsByThread.set(row.thread_id, posts);
  }

  return threadResult.rows.map((thread) => ({
    id: thread.id,
    title: thread.title,
    category: thread.category,
    startedBy: thread.startedBy,
    startedAt: thread.startedAt,
    timeAgo: relativeTime(thread.startedAt),
    repliesCount: Math.max(0, thread.postCount - 1),
    description: thread.description,
    posts: postsByThread.get(thread.id) || [],
    isOwner: thread.created_by === userId,
  }));
};

export const createThread = async (userId, { title, category, description, isAnonymous }) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const thread = await client.query(
      `INSERT INTO mentor_forum_threads (title, category, description, created_by, is_anonymous)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, title, category, description, created_at`,
      [title.trim(), category?.trim() || "General", description.trim(), userId, Boolean(isAnonymous)],
    );
    await client.query(
      `INSERT INTO mentor_forum_posts (thread_id, user_id, content, is_anonymous)
       VALUES ($1, $2, $3, $4)`,
      [thread.rows[0].id, userId, description.trim(), Boolean(isAnonymous)],
    );
    await client.query("COMMIT");
    const rows = await listThreads(userId, null);
    return rows.find((row) => row.id === thread.rows[0].id);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const addReply = async (userId, threadId, { content, isAnonymous, parentPostId }) => {
  const result = await pool.query(
    `INSERT INTO mentor_forum_posts (thread_id, user_id, parent_post_id, content, is_anonymous)
     SELECT thread.id, $2, parent.id, $4, $5
     FROM mentor_forum_threads thread
     LEFT JOIN mentor_forum_posts parent
       ON parent.id = $3 AND parent.thread_id = thread.id AND parent.deleted_at IS NULL
     WHERE thread.id = $1 AND thread.deleted_at IS NULL
       AND ($3::integer IS NULL OR parent.id IS NOT NULL)
     RETURNING id, thread_id, user_id, content, is_anonymous, created_at`,
    [threadId, userId, parentPostId || null, content.trim(), Boolean(isAnonymous)],
  );
  return result.rows[0] || null;
};

const authorizeThreadMutation = async (client, threadId, userId, role) => {
  const result = await client.query(
    `SELECT created_by FROM mentor_forum_threads
     WHERE id = $1 AND deleted_at IS NULL`,
    [threadId],
  );
  if (!result.rows[0]) {
    const error = new Error("Thread not found");
    error.statusCode = 404;
    throw error;
  }
  if (result.rows[0].created_by !== userId && role !== "admin") {
    const error = new Error("You can only manage your own discussions");
    error.statusCode = 403;
    throw error;
  }
};

export const updateThread = async (userId, role, threadId, { title, category, description }) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await authorizeThreadMutation(client, threadId, userId, role);
    const updated = await client.query(
      `UPDATE mentor_forum_threads
       SET title = $2, category = $3, description = $4, updated_at = NOW()
       WHERE id = $1
       RETURNING id`,
      [threadId, title.trim(), category.trim(), description.trim()],
    );
    await client.query(
      `WITH first_post AS (
         SELECT id FROM mentor_forum_posts
         WHERE thread_id = $1 AND parent_post_id IS NULL AND deleted_at IS NULL
         ORDER BY created_at ASC, id ASC
         LIMIT 1
       )
       UPDATE mentor_forum_posts
       SET content = $2, updated_at = NOW()
       WHERE id = (SELECT id FROM first_post)`,
      [threadId, description.trim()],
    );
    await client.query("COMMIT");
    return updated.rowCount > 0;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const deleteThread = async (userId, role, threadId) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await authorizeThreadMutation(client, threadId, userId, role);
    await client.query(
      `UPDATE mentor_forum_threads SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [threadId],
    );
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const updatePost = async (userId, role, threadId, postId, content) => {
  const result = await pool.query(
    `UPDATE mentor_forum_posts post
     SET content = $4, updated_at = NOW()
     FROM mentor_forum_threads thread
     WHERE post.id = $1 AND post.thread_id = $2 AND thread.id = $2
       AND post.deleted_at IS NULL AND thread.deleted_at IS NULL
       AND (post.user_id = $3 OR thread.created_by = $3 OR $5 = 'admin')
     RETURNING post.id, post.thread_id`,
    [postId, threadId, userId, content.trim(), role],
  );
  return result.rows[0] || null;
};

export const deletePost = async (userId, role, threadId, postId) => {
  const result = await pool.query(
    `UPDATE mentor_forum_posts post
     SET deleted_at = NOW(), updated_at = NOW()
     FROM mentor_forum_threads thread
     WHERE post.id = $1 AND post.thread_id = $2 AND thread.id = $2
       AND post.deleted_at IS NULL AND thread.deleted_at IS NULL
       AND (post.user_id = $3 OR thread.created_by = $3 OR $4 = 'admin')
     RETURNING post.id`,
    [postId, threadId, userId, role],
  );
  return result.rowCount > 0;
};

export const voteOnPost = async (userId, threadId, postId, direction) => {
  const normDirection = String(direction || "").toLowerCase().trim();
  if (!["up", "down", "none"].includes(normDirection)) {
    const error = new Error("Invalid vote direction. Must be 'up', 'down', or 'none'");
    error.statusCode = 400;
    throw error;
  }
  const value = normDirection === "up" ? 1 : normDirection === "down" ? -1 : null;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const post = await client.query(
      `SELECT post.id FROM mentor_forum_posts post
       JOIN mentor_forum_threads thread ON thread.id = post.thread_id
       WHERE post.id = $1 AND post.thread_id = $2
         AND post.deleted_at IS NULL AND thread.deleted_at IS NULL
       FOR UPDATE`,
      [postId, threadId],
    );
    if (!post.rowCount) {
      const error = new Error("Discussion post not found");
      error.statusCode = 404;
      throw error;
    }
    if (value === null) {
      await client.query(
        `DELETE FROM mentor_forum_votes WHERE post_id = $1 AND user_id = $2`,
        [postId, userId],
      );
    } else {
      await client.query(
        `INSERT INTO mentor_forum_votes (post_id, user_id, value)
         VALUES ($1, $2, $3)
         ON CONFLICT (post_id, user_id)
         DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        [postId, userId, value],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  const result = await pool.query(
    `SELECT post.id, post.thread_id, post.user_id, post.content, post.is_anonymous,
            post.created_at, author.full_name AS name, author.email, author.role,
            COUNT(vote.user_id)::int AS votes,
            MAX(CASE WHEN vote.user_id = $2 THEN vote.value END)::int AS voted,
            (post.user_id = $2) AS is_owner
     FROM mentor_forum_posts post
     JOIN users author ON author.id = post.user_id
     LEFT JOIN mentor_forum_votes vote ON vote.post_id = post.id
     WHERE post.id = $1
     GROUP BY post.id, author.id`,
    [postId, userId],
  );
  return mapPost(result.rows[0]);
};

export const serializePost = async (post, userId) => {
  const result = await pool.query(
    `SELECT post.id, post.thread_id, post.user_id, post.content, post.is_anonymous,
            post.created_at, author.full_name AS name, author.email, author.role,
            COUNT(vote.user_id)::int AS votes,
            MAX(CASE WHEN vote.user_id = $2 THEN vote.value END)::int AS voted,
            (post.user_id = $2) AS is_owner
     FROM mentor_forum_posts post
     JOIN users author ON author.id = post.user_id
     LEFT JOIN mentor_forum_votes vote ON vote.post_id = post.id
     WHERE post.id = $1
     GROUP BY post.id, author.id`,
    [post.id, userId],
  );
  return result.rows[0] ? mapPost(result.rows[0]) : null;
};

export { userDisplayName };
