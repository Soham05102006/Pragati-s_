import { useState, useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { communicationService } from "../services/communicationService";

export default function useForum() {
  const location = useLocation();
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [searchQuery, setSearchQuery] = useState(location.state?.studentName || "");

  const fetchThreads = async () => {
    try {
      setLoading(true);
      const data = await communicationService.getThreads(selectedCategory);
      setThreads(data);
      if (data && data.length > 0 && !activeThreadId) {
        const studentThread = location.state?.studentName
          ? data.find(t => t.startedBy?.toLowerCase().includes(location.state.studentName.toLowerCase()))
          : null;
        setActiveThreadId(studentThread ? studentThread.id : data[0].id);
      } else if (data.length === 0) {
        setActiveThreadId(null);
      } else if (!data.some((thread) => thread.id === activeThreadId)) {
        setActiveThreadId(data[0].id);
      }
      setError(null);
    } catch (err) {
      setError(err.message || "Failed to fetch threads");
    } finally {
      setLoading(false);
    }
  };

  // Re-fetch when category changes
  useEffect(() => {
    fetchThreads();
  }, [selectedCategory]);

  // Derived filtered threads for list
  const filteredThreads = useMemo(() => {
    return threads.filter((t) => {
      const matchesCategory =
        selectedCategory === "All" ||
        t.category.toLowerCase() === selectedCategory.toLowerCase();
      const matchesSearch =
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [threads, selectedCategory, searchQuery]);

  // Derived currently active thread
  const activeThread = useMemo(() => {
    return threads.find((t) => t.id === activeThreadId) || null;
  }, [threads, activeThreadId]);

  const postReply = async (content, isAnonymous) => {
    if (!activeThreadId) return { success: false, error: "No active thread selected" };
    try {
      const replyData = {
        content,
        isAnonymous,
      };
      
      const newPost = await communicationService.postReply(activeThreadId, replyData);
      
      setThreads((prevThreads) =>
        prevThreads.map((t) => {
          if (t.id === activeThreadId) {
            return {
              ...t,
              repliesCount: t.repliesCount + 1,
              posts: [...t.posts, newPost]
            };
          }
          return t;
        })
      );
      return { success: true };
    } catch (err) {
      console.error("Failed to post reply", err);
      return { success: false, error: err.message };
    }
  };

  const handleVote = async (threadId, postId, direction) => {
    const post = threads.find((thread) => thread.id === threadId)?.posts
      ?.find((item) => item.id === postId);
    if (!post) return { success: false, error: "Discussion post not found" };
    const requestedDirection = post.voted === direction ? "none" : direction;
    try {
      const updatedPost = await communicationService.voteOnPost(
        threadId,
        postId,
        requestedDirection,
      );
      setThreads((current) => current.map((thread) => (
        thread.id === threadId
          ? {
              ...thread,
              posts: thread.posts.map((item) => item.id === postId ? updatedPost : item),
            }
          : thread
      )));
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message || "Failed to save vote" };
    }
  };

  const createThread = async (threadData) => {
    try {
      const thread = await communicationService.createThread(threadData);
      setSelectedCategory("All");
      setThreads((current) => [thread, ...current.filter((item) => item.id !== thread.id)]);
      setActiveThreadId(thread.id);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message || "Failed to create discussion" };
    }
  };

  const updateThread = async (threadId, threadData) => {
    try {
      await communicationService.updateThread(threadId, threadData);
      await fetchThreads();
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message || "Failed to update discussion" };
    }
  };

  const deleteThread = async (threadId) => {
    try {
      await communicationService.deleteThread(threadId);
      const remaining = threads.filter((thread) => thread.id !== threadId);
      setThreads(remaining);
      setActiveThreadId(remaining[0]?.id || null);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message || "Failed to delete discussion" };
    }
  };

  return {
    threads: filteredThreads,
    allThreads: threads,
    activeThread,
    activeThreadId,
    setActiveThreadId,
    loading,
    error,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    postReply,
    handleVote,
    createThread,
    updateThread,
    deleteThread,
    refresh: fetchThreads
  };
}
