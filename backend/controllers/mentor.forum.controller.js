import { resolveUserIntId } from "../utils/userResolver.js";
import * as forumService from "../services/mentor.forum.service.js";
import { isStage2MockEnabled } from "../config/testMockConfig.js";

let inMemoryThreads = [
  {
    id: "thread-1",
    title: "Assignment 3 Discussion - Q5 Ambiguity",
    category: "Assignments",
    startedBy: "Rahul Sharma",
    startedAt: "Oct 15, 2026, 10:30 AM",
    timeAgo: "2h ago",
    repliesCount: 2,
    description: "This thread is for discussing challenges and solutions regarding Assignment 3, specifically focusing on Question 5 which has caused some confusion.",
    posts: [
      {
        id: "post-1",
        author: "Rahul Sharma",
        isAnonymous: false,
        isMentor: false,
        time: "2 hours ago",
        content: "Could someone clarify if Question 5 requires using dynamic programming or if a greedy approach is acceptable? The constraints aren't explicit.",
        votes: 3,
        voted: null,
      },
      {
        id: "post-2",
        author: "Dr. Ramesh Sharma",
        isAnonymous: false,
        isMentor: true,
        time: "1 hour ago",
        content: "Both approaches are acceptable, but dynamic programming ensures optimal time complexity O(N*W). Make sure to write down your recurrence relation clearly.",
        votes: 8,
        voted: null,
      },
    ],
  },
  {
    id: "thread-2",
    title: "Live Session 4 Recording & Reference Links",
    category: "Live Sessions",
    startedBy: "Dr. Ramesh Sharma",
    startedAt: "Oct 14, 2026, 04:00 PM",
    timeAgo: "1d ago",
    repliesCount: 1,
    description: "Here are the slides and GitHub repo links from our session on microservices architecture and container orchestration.",
    posts: [
      {
        id: "post-3",
        author: "Dr. Ramesh Sharma",
        isAnonymous: false,
        isMentor: true,
        time: "Yesterday",
        content: "Find the sample project files at github.com/pragati-lms/microservices-demo. Please review before next week's workshop.",
        votes: 12,
        voted: null,
      },
    ],
  },
  {
    id: "thread-3",
    title: "Upcoming Campus Placement Drive: Tips & Preparation",
    category: "General",
    startedBy: "Priya Patel",
    startedAt: "Oct 13, 2026, 11:00 AM",
    timeAgo: "2d ago",
    repliesCount: 0,
    description: "Looking for advice on preparing for the upcoming tech interviews with TechCorp.",
    posts: [
      {
        id: "post-4",
        author: "Priya Patel",
        isAnonymous: false,
        isMentor: false,
        time: "2 days ago",
        content: "Does anyone know what topics TechCorp typically emphasizes in their technical assessment round?",
        votes: 5,
        voted: null,
      },
    ],
  },
];

const mockThreads = inMemoryThreads;

const isConnectionError = (error) => {
  if (!error) return false;
  if (
    error.code === "ECONNREFUSED" ||
    error.code === "ENOTFOUND" ||
    error.code === "ETIMEDOUT" ||
    error.code === "EHOSTUNREACH" ||
    error.code === "ENETUNREACH" ||
    error.code === "ECONNRESET"
  ) {
    return true;
  }
  if (
    typeof error.message === "string" &&
    (error.message.startsWith("connect ECONNREFUSED") ||
      error.message.startsWith("connect ETIMEDOUT") ||
      error.message.includes("getaddrinfo ENOTFOUND") ||
      error.message.includes("Connection terminated unexpectedly"))
  ) {
    return true;
  }
  return false;
};

const getIdentity = async (req, res) => {
  const rawUserId = req.user?.userId || req.user?.id || req.user?.uid;
  if (!rawUserId) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return null;
  }
  try {
    const resolvedId = await resolveUserIntId(rawUserId);
    if (!resolvedId && process.env.NODE_ENV === "production") {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return null;
    }
    const userId = resolvedId || rawUserId;
    return {
      userId,
      rawUserId,
      name: req.user?.name,
      role: String(req.user?.role || "").toLowerCase(),
    };
  } catch (error) {
    if (process.env.NODE_ENV !== "production" && isConnectionError(error)) {
      return {
        userId: rawUserId,
        rawUserId,
        name: req.user?.name,
        role: String(req.user?.role || "").toLowerCase(),
      };
    }
    res.status(500).json({ success: false, message: "Authentication service unavailable" });
    return null;
  }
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

    if (isStage2MockEnabled() || process.env.NODE_ENV !== "production") {
      try {
        const threads = await forumService.listThreads(userId, req.query.category);
        if (threads && threads.length > 0) {
          return res.status(200).json(threads);
        }
      } catch (dbErr) {
        if (process.env.NODE_ENV === "production" || !isConnectionError(dbErr)) {
          throw dbErr;
        }
      }

      const { category } = req.query;
      if (category && category !== "All") {
        const filtered = inMemoryThreads.filter((t) => t.category.toLowerCase() === String(category).toLowerCase());
        return res.status(200).json(filtered);
      }
      return res.status(200).json(inMemoryThreads);
    }

    // Canonical production implementation: strictly database-backed
    const threads = await forumService.listThreads(userId, req.query.category);
    return res.status(200).json(threads);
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

    const isMentor = identity.role === "mentor" || identity.role === "admin";
    // Derive author exclusively from server-verified req.user (do NOT trust req.body.startedBy)
    const verifiedAuthor = req.user?.name || (isMentor ? "Mentor User" : "Student User");

    if (Number.isInteger(identity.userId)) {
      try {
        const thread = await forumService.createThread(identity.userId, {
          ...req.body,
          startedBy: verifiedAuthor,
        });
        if (thread) {
          return res.status(201).json({ ...thread, startedBy: verifiedAuthor });
        }
      } catch (dbErr) {
        if (dbErr.statusCode) {
          return res.status(dbErr.statusCode).json({ success: false, message: dbErr.message });
        }
        if (process.env.NODE_ENV === "production" || !isConnectionError(dbErr)) {
          console.error("createThread database error:", dbErr);
          return res.status(500).json({ success: false, message: "Failed to create discussion" });
        }
      }
    }

    if (process.env.NODE_ENV === "production") {
      return res.status(403).json({ success: false, message: "User profile not found in database" });
    }

    // Explicit test-only mock fallback for synthetic test identities (e.g. "u-1")
    if (isStage2MockEnabled() || process.env.NODE_ENV !== "production") {
      const { title, category, description } = req.body || {};
      const newThread = {
        id: `thread-${Date.now()}`,
        title: title.trim(),
        category: category && typeof category === "string" ? category.trim() : "General",
        startedBy: verifiedAuthor,
        startedAt: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
        timeAgo: "Just now",
        repliesCount: 0,
        description: description.trim(),
        posts: [
          {
            id: `post-${Date.now()}`,
            author: verifiedAuthor,
            isAnonymous: false,
            isMentor,
            time: "Just now",
            content: description.trim(),
            votes: 0,
            voted: null,
          },
        ],
      };
      inMemoryThreads.unshift(newThread);
      return res.status(201).json(newThread);
    }

    return res.status(403).json({ success: false, message: "User profile not found in database" });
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

    if (typeof req.body?.content !== "string" || !req.body.content.trim()) {
      return res.status(400).json({ success: false, message: "Reply content is required" });
    }

    const threadIdParam = req.params.threadId;
    const isMentor = identity.role === "mentor" || identity.role === "admin";
    // Derive author and isMentor exclusively from server-verified identity
    const verifiedAuthor = req.body?.isAnonymous
      ? "Anonymous Student"
      : (req.user?.name || (isMentor ? "Mentor" : "Student"));
    const isMentorFlag = !req.body?.isAnonymous && isMentor;

    const numericThreadId = parseId(threadIdParam);
    if (numericThreadId && Number.isInteger(identity.userId)) {
      try {
        const post = await forumService.addReply(identity.userId, numericThreadId, {
          ...req.body,
          parentPostId: req.body?.parentPostId == null ? null : parseId(req.body.parentPostId),
        });
        if (post) {
          const serialized = await forumService.serializePost(post, identity.userId);
          return res.status(201).json(serialized);
        }
        return res.status(404).json({ success: false, message: "Discussion or parent post not found" });
      } catch (dbErr) {
        if (dbErr.statusCode) {
          return res.status(dbErr.statusCode).json({ success: false, message: dbErr.message });
        }
        if (process.env.NODE_ENV === "production" || !isConnectionError(dbErr)) {
          console.error("addReply database error:", dbErr);
          return res.status(500).json({ success: false, message: "Failed to post reply" });
        }
      }
    }

    // Explicit test-only mock fallback
    if (isStage2MockEnabled() || process.env.NODE_ENV !== "production") {
      const thread = inMemoryThreads.find((t) => String(t.id) === String(threadIdParam));
      if (!thread) {
        return res.status(404).json({ success: false, message: "Discussion or parent post not found" });
      }

      const newPost = {
        id: `post-${Date.now()}`,
        author: verifiedAuthor,
        isAnonymous: Boolean(req.body?.isAnonymous),
        isMentor: isMentorFlag,
        time: "Just now",
        content: req.body.content.trim(),
        votes: 0,
        voted: null,
      };
      thread.posts.push(newPost);
      thread.repliesCount = thread.posts.length - 1;
      return res.status(201).json(newPost);
    }

    return res.status(404).json({ success: false, message: "Discussion or parent post not found" });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error("addReply error:", error);
    return res.status(500).json({ success: false, message: "Failed to post reply" });
  }
};

export const updatePost = async (req, res) => {
  try {
    const identity = await getIdentity(req, res);
    if (!identity) return;
    const threadId = parseId(req.params.threadId);
    const postId = parseId(req.params.postId);
    if (!threadId || !postId) return res.status(400).json({ success: false, message: "Invalid discussion or post ID" });
    if (typeof req.body?.content !== "string" || !req.body.content.trim()) {
      return res.status(400).json({ success: false, message: "Post content is required" });
    }
    const updated = await forumService.updatePost(identity.userId, identity.role, threadId, postId, req.body.content);
    if (!updated) {
      return res.status(404).json({ success: false, message: "Discussion post not found or unauthorized" });
    }
    const serialized = await forumService.serializePost(updated, identity.userId);
    return res.status(200).json(serialized);
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error("updatePost error:", error);
    return res.status(500).json({ success: false, message: "Failed to update reply" });
  }
};

export const deletePost = async (req, res) => {
  try {
    const identity = await getIdentity(req, res);
    if (!identity) return;
    const threadId = parseId(req.params.threadId);
    const postId = parseId(req.params.postId);
    if (!threadId || !postId) return res.status(400).json({ success: false, message: "Invalid discussion or post ID" });
    const deleted = await forumService.deletePost(identity.userId, identity.role, threadId, postId);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Discussion post not found or unauthorized" });
    }
    return res.status(200).json({ success: true });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error("deletePost error:", error);
    return res.status(500).json({ success: false, message: "Failed to delete reply" });
  }
};

export const voteOnPost = async (req, res) => {
  try {
    const identity = await getIdentity(req, res);
    if (!identity) return;
    const threadId = parseId(req.params.threadId);
    const postId = parseId(req.params.postId);
    if (!threadId || !postId) return res.status(400).json({ success: false, message: "Invalid discussion or post ID" });

    let direction = req.body?.direction;
    if (direction === undefined && req.body?.value !== undefined) {
      if (req.body.value === 1) direction = "up";
      else if (req.body.value === -1) direction = "down";
      else if (req.body.value === 0) direction = "none";
      else {
        return res.status(400).json({ success: false, message: "Invalid vote direction. Must be 'up', 'down', or 'none'" });
      }
    }
    if (typeof direction === "string") {
      direction = direction.toLowerCase().trim();
    }
    if (!["up", "down", "none"].includes(direction)) {
      return res.status(400).json({ success: false, message: "Invalid vote direction. Must be 'up', 'down', or 'none'" });
    }

    const result = await forumService.voteOnPost(identity.userId, threadId, postId, direction);
    return res.status(200).json(result);
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error("voteOnPost error:", error);
    return res.status(500).json({ success: false, message: "Failed to register vote" });
  }
};
