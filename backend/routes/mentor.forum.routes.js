import express from "express";
import authMiddleware, { optionalAuthMiddleware } from "../middleware/authMiddleware.js";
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

router.get("/threads", optionalAuthMiddleware, getThreads);
router.post("/threads", ...forumAccess, createThread);
router.put("/threads/:threadId", ...forumAccess, updateThread);
router.delete("/threads/:threadId", ...forumAccess, deleteThread);
router.post("/threads/:threadId/reply", ...forumAccess, addReply);
router.put("/threads/:threadId/posts/:postId", ...forumAccess, updatePost);
router.delete("/threads/:threadId/posts/:postId", ...forumAccess, deletePost);
router.post("/threads/:threadId/posts/:postId/vote", ...forumAccess, voteOnPost);

export default router;
