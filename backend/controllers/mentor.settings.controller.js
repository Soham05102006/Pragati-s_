import { pool } from "../config/db.js";
import { resolveUserIntId } from "../utils/userResolver.js";

const DEFAULTS = {
  preferences: { timezone: "Asia/Kolkata", language: "English", theme: "Light" },
  availability: {
    monday: true,
    tuesday: true,
    wednesday: true,
    thursday: true,
    friday: true,
    saturday: false,
    sunday: false,
    startTime: "09:00",
    endTime: "17:00",
  },
  notifications: {
    sessionBookings: true,
    menteeMessages: true,
    marketingEmails: false,
    weeklyDigest: true,
  },
  privacy: { profileVisibility: "public", showEmail: false, showActivity: true },
};

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const getUserId = async (req) => {
  const rawUserId = req.user?.id || req.user?.userId || req.user?.uid;
  if (!rawUserId) return null;
  return resolveUserIntId(rawUserId);
};

export const getMentorSettings = async (req, res) => {
  try {
    const userId = await getUserId(req);
    if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });

    const { rows } = await pool.query(
      `SELECT
         users.full_name,
         mentors.bio,
         mentors.avatar_url,
         mentors.expertise_tags,
         mentors.availability_json,
         COALESCE(mentors.settings_json, '{}'::jsonb) AS settings_json
       FROM mentors
       JOIN users ON users.id = mentors.user_id
       WHERE mentors.user_id = $1
       ORDER BY mentors.id ASC
       LIMIT 1`,
      [userId],
    );

    if (!rows[0]) {
      return res.status(404).json({ success: false, message: "Mentor profile not found" });
    }

    const row = rows[0];
    const stored = isObject(row.settings_json) ? row.settings_json : {};
    const profile = isObject(stored.profile) ? stored.profile : {};
    const professional = isObject(stored.professional) ? stored.professional : {};

    return res.status(200).json({
      success: true,
      data: {
        profile: {
          fullName: row.full_name || req.user?.name || "",
          displayName: profile.displayName ?? row.full_name ?? req.user?.name ?? "",
          professionalTitle: profile.professionalTitle ?? "",
          bio: row.bio || "",
          avatar: row.avatar_url || "",
        },
        professional: {
          currentCompany: professional.currentCompany ?? "",
          industry: professional.industry ?? "Software Technology",
          expertise: Array.isArray(row.expertise_tags) ? row.expertise_tags : [],
          linkedin: professional.linkedin ?? "",
          github: professional.github ?? "",
        },
        preferences: { ...DEFAULTS.preferences, ...(isObject(stored.preferences) ? stored.preferences : {}) },
        availability: { ...DEFAULTS.availability, ...(isObject(row.availability_json) ? row.availability_json : {}) },
        notifications: { ...DEFAULTS.notifications, ...(isObject(stored.notifications) ? stored.notifications : {}) },
        privacy: { ...DEFAULTS.privacy, ...(isObject(stored.privacy) ? stored.privacy : {}) },
        certificateTemplate: isObject(stored.certificateTemplate) ? stored.certificateTemplate : null,
      },
    });
  } catch (error) {
    console.error("Get mentor settings error:", error);
    return res.status(500).json({ success: false, message: "Unable to load mentor settings" });
  }
};

export const updateMentorSettings = async (req, res) => {
  let client;
  let transactionStarted = false;

  try {
    const userId = await getUserId(req);
    if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });

    const body = isObject(req.body) ? req.body : {};
    const profile = isObject(body.profile) ? body.profile : {};
    const professional = isObject(body.professional) ? body.professional : {};
    const settingsPayload = {};

    if (isObject(body.profile)) {
      settingsPayload.profile = {
        displayName: typeof profile.displayName === "string" ? profile.displayName.trim() : "",
        professionalTitle: typeof profile.professionalTitle === "string" ? profile.professionalTitle.trim() : "",
      };
    }
    if (isObject(body.professional)) {
      settingsPayload.professional = {
        currentCompany: typeof professional.currentCompany === "string" ? professional.currentCompany.trim() : "",
        industry: typeof professional.industry === "string" ? professional.industry.trim() : "Software Technology",
        linkedin: typeof professional.linkedin === "string" ? professional.linkedin.trim() : "",
        github: typeof professional.github === "string" ? professional.github.trim() : "",
      };
    }
    for (const key of ["preferences", "notifications", "privacy", "certificateTemplate"]) {
      if (isObject(body[key])) settingsPayload[key] = body[key];
    }

    const bio = typeof profile.bio === "string" ? profile.bio : null;
    const avatarUrl = typeof profile.avatar === "string" ? profile.avatar : null;
    const expertise = Array.isArray(professional.expertise)
      ? professional.expertise.filter((tag) => typeof tag === "string").map((tag) => tag.trim()).filter(Boolean)
      : null;
    const availability = isObject(body.availability) ? JSON.stringify(body.availability) : null;

    client = await pool.connect();
    await client.query("BEGIN");
    transactionStarted = true;

    if (typeof profile.fullName === "string") {
      await client.query(
        "UPDATE users SET full_name = $1 WHERE id = $2",
        [profile.fullName.trim(), userId],
      );
    }

    const updated = await client.query(
      `UPDATE mentors
       SET bio = COALESCE($1, bio),
           avatar_url = COALESCE($2, avatar_url),
           expertise_tags = COALESCE($3::text[], expertise_tags),
           availability_json = COALESCE($4::jsonb, availability_json),
           settings_json = COALESCE(settings_json, '{}'::jsonb) || $5::jsonb
       WHERE user_id = $6
       RETURNING id`,
      [
        bio,
        avatarUrl,
        expertise,
        availability,
        JSON.stringify(settingsPayload),
        userId,
      ],
    );

    if (updated.rowCount === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(404).json({ success: false, message: "Mentor profile not found" });
    }

    await client.query("COMMIT");
    transactionStarted = false;

    return res.status(200).json({ success: true, message: "Mentor settings saved" });
  } catch (error) {
    if (client && transactionStarted) {
      try { await client.query("ROLLBACK"); } catch {}
    }
    console.error("Update mentor settings error:", error);
    return res.status(500).json({ success: false, message: "Unable to save mentor settings" });
  } finally {
    client?.release();
  }
};
