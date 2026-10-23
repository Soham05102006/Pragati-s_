import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

let threads = [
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
        voted: null
      },
      {
        id: "post-2",
        author: "Dr. Ramesh Sharma",
        isAnonymous: false,
        isMentor: true,
        time: "1 hour ago",
        content: "Both approaches are acceptable, but dynamic programming ensures optimal time complexity O(N*W). Make sure to write down your recurrence relation clearly.",
        votes: 8,
        voted: null
      }
    ]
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
        voted: null
      }
    ]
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
        voted: null
      }
    ]
  }
];

// GET /api/v1/forum/threads (Public-read preserved per existing design)
router.get("/threads", (req, res) => {
  const { category } = req.query;
  if (category && category !== "All") {
    const filtered = threads.filter(t => t.category.toLowerCase() === String(category).toLowerCase());
    return res.json(filtered);
  }
  res.json(threads);
});

// POST /api/v1/forum/threads/:threadId/reply
router.post("/threads/:threadId/reply", authMiddleware, (req, res) => {
  const { threadId } = req.params;
  const { content, isAnonymous } = req.body || {};

  if (!content || typeof content !== "string" || !content.trim()) {
    return res.status(400).json({ success: false, message: "Reply content is required" });
  }

  const thread = threads.find(t => t.id === threadId);
  if (!thread) {
    return res.status(404).json({ success: false, message: "Thread not found" });
  }

  // Derive author and isMentor from verified server identity, preventing impersonation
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
    voted: null
  };

  thread.posts.push(newPost);
  thread.repliesCount = thread.posts.length - 1;

  res.status(201).json(newPost);
});

// POST /api/v1/forum/threads
router.post("/threads", authMiddleware, (req, res) => {
  const { title, category, description } = req.body || {};

  if (!title || typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ success: false, message: "Thread title is required" });
  }
  if (!description || typeof description !== "string" || !description.trim()) {
    return res.status(400).json({ success: false, message: "Thread description is required" });
  }

  const isMentor = req.user?.role === "mentor" || req.user?.role === "admin";
  const verifiedAuthor = req.user?.name || (isMentor ? "Mentor User" : "Student User");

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
        voted: null
      }
    ]
  };

  threads.unshift(newThread);
  res.status(201).json(newThread);
});

export default router;
