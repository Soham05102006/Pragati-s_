import React, { useState } from "react";
import useForum from "../hooks/useForum";
import ForumSidebar from "../components/ForumSidebar";
import ForumThreadView from "../components/ForumThreadView";
import RichTextReplyEditor from "../components/RichTextReplyEditor";
import { MessageSquare, RefreshCw, Plus } from "lucide-react";
import toast, { Toaster } from "react-hot-toast";

const FORUM_CATEGORIES = ["All", "Assignments", "Projects", "Quizzes", "General"];

export default function DiscussionForumPage() {
  const {
    threads,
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
    refresh
  } = useForum();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingThread, setEditingThread] = useState(null);
  const [savingThread, setSavingThread] = useState(false);
  const [draft, setDraft] = useState({ title: "", category: "General", description: "" });

  const handlePostReply = async (content, isAnonymous) => {
    const result = await postReply(content, isAnonymous);
    if (result.success) {
      toast.success("Reply posted successfully!");
    } else {
      toast.error(result.error || "Failed to post reply");
    }
  };

  const handleVoteAction = (threadId, postId, direction) => {
    handleVote(threadId, postId, direction).then((result) => {
      if (result.success) toast.success(`Post ${direction === "up" ? "upvoted" : "downvoted"}`);
      else toast.error(result.error || "Failed to save vote");
    });
  };

  const openNewThread = () => {
    setEditingThread(null);
    setDraft({ title: "", category: "General", description: "" });
    setDialogOpen(true);
  };

  const openEditThread = (thread) => {
    setEditingThread(thread);
    setDraft({ title: thread.title, category: thread.category, description: thread.description });
    setDialogOpen(true);
  };

  const handleSaveThread = async (event) => {
    event.preventDefault();
    setSavingThread(true);
    const result = editingThread
      ? await updateThread(editingThread.id, draft)
      : await createThread(draft);
    setSavingThread(false);
    if (!result.success) {
      toast.error(result.error || "Unable to save discussion");
      return;
    }
    setDialogOpen(false);
    toast.success(editingThread ? "Discussion updated" : "Discussion created");
  };

  const handleDeleteThread = async (threadId) => {
    if (!window.confirm("Delete this discussion and its replies?")) return;
    const result = await deleteThread(threadId);
    if (result.success) toast.success("Discussion deleted");
    else toast.error(result.error || "Unable to delete discussion");
  };

  return (
    <div className="flex flex-col gap-4 max-w-7xl mx-auto select-none">
      <Toaster position="top-right" reverseOrder={false} />

      {/* Header bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white px-6 py-4 border border-slate-200 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl shadow-inner">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg md:text-xl font-extrabold text-slate-800 tracking-tight">
              Discussion Forum
            </h1>
            <p className="text-xs font-semibold text-slate-400 mt-0.5">
              Discuss course topics, assignments, questions and answer announcements with mentees.
            </p>
          </div>
        </div>
        
        <div className="flex gap-2 self-start md:self-auto">
          <button
            onClick={openNewThread}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New discussion</span>
          </button>
          <button
            onClick={refresh}
            className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 font-bold text-xs bg-white shadow-sm transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Main Split View Content Frame */}
      {error ? (
        <div className="p-5 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-sm font-semibold flex items-center justify-between shadow-sm">
          <span>{error}</span>
          <button onClick={refresh} className="underline text-xs hover:text-red-950 font-bold">Retry loading</button>
        </div>
      ) : (
        <div className="flex flex-col md:flex-row gap-6 items-stretch">
          {/* Left Sidebar */}
          <ForumSidebar
            threads={threads}
            activeThreadId={activeThreadId}
            onSelectThread={setActiveThreadId}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            categories={FORUM_CATEGORIES}
          />

          {/* Right Main Thread Detail View & Reply Editor Panel */}
          <div className="flex-1 flex flex-col gap-4 h-[calc(100vh-170px)] overflow-hidden">
            {loading ? (
              <div className="flex-1 bg-white border border-slate-200 rounded-xl flex flex-col items-center justify-center text-slate-400">
                <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
                <p className="text-sm font-medium">Loading discussion thread...</p>
              </div>
            ) : (
              <>
                {/* Active Thread Details Card */}
                <ForumThreadView
                  thread={activeThread}
                  onVote={handleVoteAction}
                  onEditThread={openEditThread}
                  onDeleteThread={handleDeleteThread}
                />
                
                {/* Fixed bottom Rich Text Reply Input Box */}
                {activeThread && (
                  <RichTextReplyEditor
                    onPostReply={handlePostReply}
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}

      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <form onSubmit={handleSaveThread} className="w-full max-w-xl space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-800">
              {editingThread ? "Edit discussion" : "Start a discussion"}
            </h2>
            <label className="block text-sm font-medium text-slate-700">
              Title
              <input required maxLength={255} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Category
              <select value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
                {FORUM_CATEGORIES.filter((category) => category !== "All").map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Description
              <textarea required rows={5} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDialogOpen(false)} className="rounded-lg border px-4 py-2 text-sm text-slate-600">Cancel</button>
              <button type="submit" disabled={savingThread} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {savingThread ? "Saving..." : editingThread ? "Save changes" : "Create discussion"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
