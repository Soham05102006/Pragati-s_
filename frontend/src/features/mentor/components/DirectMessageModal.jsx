import { useCallback, useEffect, useRef, useState } from "react";
import { X, Send, Loader2, User, CheckCheck, Clock } from "lucide-react";
import { menteeManagementService } from "../services/menteeManagementService";

const getMessageError = (error, fallback) => {
  if (error.response?.status === 502) {
    return "The messaging service is temporarily unavailable. Your message may have been sent; reload the conversation before retrying.";
  }

  return error.response?.data?.error || error.response?.data?.message || fallback;
};

export default function DirectMessageModal({ isOpen, onClose, student }) {
  const [messages, setMessages] = useState([]);
  const [newMessageText, setNewMessageText] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const messagesEndRef = useRef(null);
  const studentId = student?.id;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const loadMessages = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await menteeManagementService.getDirectMessages(studentId);
      setMessages(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load direct messages:", err);
      setError(getMessageError(err, "Unable to load previous conversation. Please try again."));
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    if (isOpen && studentId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Loading state tracks this external request.
      loadMessages();
    }
  }, [isOpen, loadMessages, studentId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const trimmed = newMessageText.trim();
    if (!trimmed || sending) return;

    try {
      setSending(true);
      setError(null);
      const sentMessage = await menteeManagementService.sendDirectMessage(student.id, trimmed);
      setMessages((prev) => [...prev, sentMessage]);
      setNewMessageText("");
    } catch (err) {
      console.error("Failed to send message:", err);
      setError(getMessageError(err, "Failed to send message. Please check your connection and try again."));
    } finally {
      setSending(false);
    }
  };

  if (!isOpen || !student) return null;

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 select-none">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity duration-300 animate-fade-in"
      />

      {/* Modal Dialog Body */}
      <div className="relative z-10 flex h-[620px] w-full max-w-lg flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-sm font-bold text-blue-700">
                {student.name ? student.name[0] : "S"}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-extrabold text-slate-800">{student.name}</h3>
                <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 border border-blue-100">
                  ID: {student.id}
                </span>
              </div>
              <p className="text-xs font-medium text-slate-400 mt-0.5 truncate max-w-[260px]">
                {student.email || student.role || "Direct Mentee Conversation"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Conversation Message List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3.5 bg-slate-50/30">
          {loading ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
              <span className="text-xs font-semibold">Loading conversation history...</span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-700">
              {error}
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center p-6 text-slate-400">
              <div className="h-12 w-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-500 mb-3">
                <User className="h-6 w-6" />
              </div>
              <p className="text-sm font-bold text-slate-700">No previous messages</p>
              <p className="text-xs text-slate-400 mt-1 max-w-xs">
                Start a direct 1-on-1 mentoring conversation with {student.name}. Messages are saved securely to their record.
              </p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isMentor = msg.senderRole === "mentor" || msg.senderName === "Mentor";
              return (
                <div
                  key={msg.id || idx}
                  className={`flex flex-col ${isMentor ? "items-end" : "items-start"}`}
                >
                  <div className="flex items-center gap-1.5 mb-1 px-1 text-[10px] font-bold text-slate-400">
                    <span>{msg.senderName || (isMentor ? "You" : student.name)}</span>
                    <span>•</span>
                    <span className="flex items-center gap-0.5">
                      <Clock className="w-2.5 h-2.5" />
                      {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Just now"}
                    </span>
                    {msg.senderRole === "student" && msg.isRead && (
                      <CheckCheck className="h-3 w-3 text-emerald-500" aria-label="Read" />
                    )}
                  </div>

                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs font-medium leading-relaxed shadow-xs ${
                      isMentor
                        ? "bg-[#004ac6] text-white rounded-br-xs"
                        : "bg-white text-slate-800 border border-slate-200/70 rounded-bl-xs"
                    }`}
                  >
                    {msg.text || msg.message}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input Footer */}
        <form onSubmit={handleSendMessage} className="border-t border-slate-100 bg-white p-4">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newMessageText}
              onChange={(e) => setNewMessageText(e.target.value)}
              placeholder={`Message ${student.name}...`}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs font-medium text-slate-700 outline-none transition-all focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 placeholder-slate-400"
              disabled={sending}
            />
            <button
              type="submit"
              disabled={!newMessageText.trim() || sending}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#004ac6] text-white transition-all hover:bg-blue-700 disabled:opacity-40 disabled:hover:bg-[#004ac6] cursor-pointer"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
