import express from "express";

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

// GET /api/v1/forum/threads
router.get("/threads", (req, res) => {
  const { category } = req.query;
  if (category && category !== "All") {
    const filtered = threads.filter(t => t.category.toLowerCase() === category.toLowerCase());
    return res.json(filtered);
  }
  res.json(threads);
});

// POST /api/v1/forum/threads/:threadId/reply
router.post("/threads/:threadId/reply", (req, res) => {
  const { threadId } = req.params;
  const { content, isAnonymous, author } = req.body;

  const thread = threads.find(t => t.id === threadId);
  const newPost = {
    id: `post-${Date.now()}`,
    author: isAnonymous ? "Anonymous Student" : (author || "Dr. Ramesh Sharma"),
    isAnonymous: Boolean(isAnonymous),
    isMentor: !isAnonymous,
    time: "Just now",
    content: content || "",
    votes: 0,
    voted: null
  };

  if (thread) {
    thread.posts.push(newPost);
    thread.repliesCount = thread.posts.length - 1;
  }

  res.status(201).json(newPost);
});

// POST /api/v1/forum/threads
router.post("/threads", (req, res) => {
  const newThread = {
    id: `thread-${Date.now()}`,
    title: req.body.title || "New Discussion",
    category: req.body.category || "General",
    startedBy: req.body.startedBy || "Mentor User",
    startedAt: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    timeAgo: "Just now",
    repliesCount: 0,
    description: req.body.description || "",
    posts: [
      {
        id: `post-${Date.now()}`,
        author: req.body.startedBy || "Mentor User",
        isAnonymous: false,
        isMentor: true,
        time: "Just now",
        content: req.body.description || "",
        votes: 0,
        voted: null
      }
    ]
  };
  threads.unshift(newThread);
  res.status(201).json(newThread);
});

export default router;
