import { resolveUserIntId } from "../utils/userResolver.js";
import * as forumService from "../services/mentor.forum.service.js";

let mockThreads = [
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
    const userId = await resolveUserIntId(rawUserId);
    if (!userId) {
      if (process.env.NODE_ENV !== "production") {
        return { userId: rawUserId, role: String(req.user?.role || "").toLowerCase() };
      }
      res.status(401).json({ success: false, message: "Unauthorized" });
      return null;
    }
    return { userId, role: String(req.user?.role || "").toLowerCase() };
  } catch (error) {
    if (process.env.NODE_ENV !== "production" && isConnectionError(error)) {
      return { userId: rawUserId, role: String(req.user?.role || "").toLowerCase() };
    }
    res.status(500).json({ success: false, message: "Authentication service unavailable" });
    return null;
  }
};

const parseId = (value) => {
  const id = Number.parseInt(value, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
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
    const isProduction = process.env.NODE_ENV === "production";
    const rawUserId = req.user?.userId || req.user?.id || req.user?.uid;
    const userId = rawUserId ? await resolveUserIntId(rawUserId) : null;
    if (userId) {
      try {
        const threads = await forumService.listThreads(userId, req.query.category);
        if (Array.isArray(threads) && (threads.length > 0 || isProduction)) {
          return res.status(200).json(threads);
        }
      } catch (error) {
        if (isProduction || !isConnectionError(error)) {
          throw error;
        }
      }
    }
    if (isProduction) {
      return res.status(200).json([]);
    }
    const { category } = req.query || {};
    if (category && category !== "All") {
      const filtered = mockThreads.filter((t) => t.category.toLowerCase() === String(category).toLowerCase());
      return res.status(200).json(filtered);
    }
    return res.status(200).json(mockThreads);
  } catch (error) {
    console.error("getThreads error:", error);
    return res.status(500).json({ success: false, message: "Failed to load discussions" });
  }
};

export const createThread = async (req, res) => {
  try {
    // 1. Validation first
    const validationError = validateThreadFields(req.body);
    if (validationError) return res.status(400).json({ success: false, message: validationError });

    const rawUserId = req.user?.userId || req.user?.id || req.user?.uid;
    if (!rawUserId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const isProduction = process.env.NODE_ENV === "production";
    const isMentor = req.user?.role === "mentor" || req.user?.role === "admin";
    const verifiedAuthor = req.user?.name || (isMentor ? "Mentor User" : "Student User");

    const userId = await resolveUserIntId(rawUserId);
    if (userId) {
      try {
        const thread = await forumService.createThread(userId, req.body);
        if (thread) return res.status(201).json(thread);
      } catch (error) {
        if (error.statusCode) {
          return res.status(error.statusCode).json({ success: false, message: error.message });
        }
        if (isProduction || !isConnectionError(error)) {
          throw error;
        }
      }
    }

    if (isProduction) {
      return res.status(500).json({ success: false, message: "Failed to create discussion" });
    }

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
    mockThreads.unshift(newThread);
    return res.status(201).json(newThread);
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
    const rawUserId = req.user?.userId || req.user?.id || req.user?.uid;
    if (!rawUserId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const { content, isAnonymous } = req.body || {};
    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({ success: false, message: "Reply content is required" });
    }

    const isProduction = process.env.NODE_ENV === "production";
    const threadIdParam = req.params.threadId;

    if (!isProduction) {
      const mockThread = mockThreads.find((t) => String(t.id) === String(threadIdParam));
      if (mockThread) {
        const isMentor = req.user?.role === "mentor" || req.user?.role === "admin";
        const verifiedAuthor = isAnonymous ? "Anonymous Student" : (req.user?.name || (isMentor ? "Mentor" : "Student"));

        const newPost = {
          id: `post-${Date.now()}`,
          author: verifiedAuthor,
          isAnonymous: Boolean(isAnonymous),
          isMentor: !isAnonymous && isMentor,
          time: "Just now",
          content: content.trim(),
          votes: 0,
          voted: null,
        };

        mockThread.posts.push(newPost);
        mockThread.repliesCount = mockThread.posts.length - 1;
        return res.status(201).json(newPost);
      }
    }

    const threadId = parseId(threadIdParam);
    if (!threadId) {
      return res.status(404).json({ success: false, message: "Thread not found" });
    }

    const userId = await resolveUserIntId(rawUserId);
    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const parentPostId = req.body?.parentPostId == null ? null : parseId(req.body.parentPostId);
    if (req.body?.parentPostId != null && !parentPostId) {
      return res.status(400).json({ success: false, message: "Invalid discussion or parent post ID" });
    }

    const post = await forumService.addReply(userId, threadId, {
      ...req.body,
      parentPostId,
    });
    if (!post) return res.status(404).json({ success: false, message: "Discussion or parent post not found" });
    const serialized = await forumService.serializePost(post, userId);
    return res.status(201).json(serialized);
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
