import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import {
  addReply,
  createThread,
  deletePost,
  deleteThread,
  getThreads,
  updatePost,
  updateThread,
  voteOnPost,
} from "../controllers/mentor.forum.controller.js";

const router = express.Router();
const forumAccess = [authMiddleware, roleMiddleware("mentor", "student", "admin")];

// GET /api/v1/forum/threads (Public-read preserved per existing design)
router.get("/threads", getThreads);

router.post("/threads", authMiddleware, roleMiddleware("mentor", "student", "admin"), createThread);
router.put("/threads/:threadId", ...forumAccess, updateThread);
router.delete("/threads/:threadId", ...forumAccess, deleteThread);
router.post("/threads/:threadId/reply", authMiddleware, roleMiddleware("mentor", "student", "admin"), addReply);
router.put("/threads/:threadId/posts/:postId", ...forumAccess, updatePost);
router.delete("/threads/:threadId/posts/:postId", ...forumAccess, deletePost);
router.post("/threads/:threadId/posts/:postId/vote", ...forumAccess, voteOnPost);

export default router;
