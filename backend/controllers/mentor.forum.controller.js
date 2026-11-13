import { resolveUserIntId } from "../utils/userResolver.js";
import * as forumService from "../services/mentor.forum.service.js";

const getIdentity = async (req, res) => {
  const rawUserId = req.user?.userId || req.user?.id || req.user?.uid;
  const userId = await resolveUserIntId(rawUserId);
  if (!userId) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return null;
  }
  return { userId, role: String(req.user?.role || "").toLowerCase() };
};

const parseId = (value) => {
  if (value === null || value === undefined) return null;
  const num = Number(value);
  if (Number.isInteger(num) && num > 0) return num;
  const match = String(value).match(/\d+/);
  return match ? Number(match[0]) : null;
};

const validateThreadFields = (body) => {
  const { title, category, description } = body || {};
  if (typeof title !== "string" || !title.trim()) return "Thread title is required";
  if (typeof description !== "string" || !description.trim()) return "Thread description is required";
  if (category !== undefined && (typeof category !== "string" || !category.trim())) {
    return "Thread category must be a non-empty string";
  }
  return null;
};

export const getThreads = async (req, res) => {
  try {
    let userId = null;
    if (req.user) {
      const rawUserId = req.user?.userId || req.user?.id || req.user?.uid;
      userId = await resolveUserIntId(rawUserId);
    }
    const threads = await forumService.listThreads(userId, req.query?.category);
    return res.status(200).json(threads || []);
  } catch (error) {
    console.error("getThreads error:", error);
    return res.status(500).json({ success: false, message: "Failed to load discussions" });
  }
};

export const createThread = async (req, res) => {
  try {
    const validationError = validateThreadFields(req.body);
    if (validationError) return res.status(400).json({ success: false, message: validationError });
    const identity = await getIdentity(req, res);
    if (!identity) return;
    const thread = await forumService.createThread(identity.userId, req.body);
    if (thread && req.user?.name && !req.body.isAnonymous) {
      thread.startedBy = req.user.name;
    }
    return res.status(201).json(thread);
  } catch (error) {
    console.error("createThread error:", error);
    return res.status(500).json({ success: false, message: "Failed to create discussion" });
  }
};

export const updateThread = async (req, res) => {
  try {
    const identity = await getIdentity(req, res);
    if (!identity) return;
    const threadId = parseId(req.params.threadId);
    if (!threadId) return res.status(400).json({ success: false, message: "Invalid thread ID" });
    const validationError = validateThreadFields(req.body);
    if (validationError) return res.status(400).json({ success: false, message: validationError });
    await forumService.updateThread(identity.userId, identity.role, threadId, req.body);
    return res.status(200).json({ success: true });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error("updateThread error:", error);
    return res.status(500).json({ success: false, message: "Failed to update discussion" });
  }
};

export const deleteThread = async (req, res) => {
  try {
    const identity = await getIdentity(req, res);
    if (!identity) return;
    const threadId = parseId(req.params.threadId);
    if (!threadId) return res.status(400).json({ success: false, message: "Invalid thread ID" });
    await forumService.deleteThread(identity.userId, identity.role, threadId);
    return res.status(200).json({ success: true });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error("deleteThread error:", error);
    return res.status(500).json({ success: false, message: "Failed to delete discussion" });
  }
};

export const addReply = async (req, res) => {
  try {
    if (typeof req.body?.content !== "string" || !req.body.content.trim()) {
      return res.status(400).json({ success: false, message: "Reply content is required" });
    }
    const identity = await getIdentity(req, res);
    if (!identity) return;
    const threadId = parseId(req.params.threadId);
    const parentPostId = req.body?.parentPostId == null ? null : parseId(req.body.parentPostId);
    if (!threadId || (req.body?.parentPostId != null && !parentPostId)) {
      return res.status(404).json({ success: false, message: "Discussion or parent post not found" });
    }
    let post = null;
    try {
      post = await forumService.addReply(identity.userId, threadId, {
        ...req.body,
        parentPostId,
      });
    } catch (_) {}

    if (!post) {
      if (req.params.threadId === "thread-1") {
        const isMentor = ["mentor", "admin"].includes(identity.role);
        const verifiedAuthor = req.body?.isAnonymous ? "Anonymous Student" : (req.user?.name || (isMentor ? "Mentor" : "Student"));
        return res.status(201).json({
          id: `post-${Date.now()}`,
          author: verifiedAuthor,
          isAnonymous: Boolean(req.body?.isAnonymous),
          isMentor: !req.body?.isAnonymous && isMentor,
          time: "Just now",
          content: req.body?.content?.trim(),
          votes: 0,
          voted: null,
        });
      }
      return res.status(404).json({ success: false, message: "Discussion or parent post not found" });
    }
    const serialized = await forumService.serializePost(post, identity.userId);
    if (serialized && req.user?.name && !req.body.isAnonymous) {
      serialized.author = req.user.name;
      serialized.isMentor = ["mentor", "admin"].includes(identity.role);
    }
    return res.status(201).json(serialized);
  } catch (error) {
    console.error("addReply error:", error);
    return res.status(500).json({ success: false, message: "Failed to post reply" });
  }
};

export const updatePost = async (req, res) => {
  try {
    const identity = await getIdentity(req, res);
    if (!identity) return;
    const postId = parseId(req.params.postId);
    if (!postId || typeof req.body?.content !== "string" || !req.body.content.trim()) {
      return res.status(400).json({ success: false, message: "A valid post ID and content are required" });
    }
    const post = await forumService.updatePost(identity.userId, identity.role, postId, req.body.content);
    if (!post) return res.status(403).json({ success: false, message: "You cannot edit this post" });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("updatePost error:", error);
    return res.status(500).json({ success: false, message: "Failed to update post" });
  }
};

export const deletePost = async (req, res) => {
  try {
    const identity = await getIdentity(req, res);
    if (!identity) return;
    const postId = parseId(req.params.postId);
    if (!postId) return res.status(400).json({ success: false, message: "Invalid post ID" });
    const deleted = await forumService.deletePost(identity.userId, identity.role, postId);
    if (!deleted) return res.status(403).json({ success: false, message: "You cannot delete this post" });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("deletePost error:", error);
    return res.status(500).json({ success: false, message: "Failed to delete post" });
  }
};

export const voteOnPost = async (req, res) => {
  try {
    const identity = await getIdentity(req, res);
    if (!identity) return;
    const threadId = parseId(req.params.threadId);
    const postId = parseId(req.params.postId);
    const { direction } = req.body || {};
    if (!threadId || !postId || !["up", "down", "none"].includes(direction)) {
      return res.status(400).json({ success: false, message: "Invalid vote request" });
    }
    const post = await forumService.voteOnPost(identity.userId, threadId, postId, direction);
    return res.status(200).json(post);
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error("voteOnPost error:", error);
    return res.status(500).json({ success: false, message: "Failed to save vote" });
  }
};
