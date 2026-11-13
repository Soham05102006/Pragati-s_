import { useState } from "react";
import toast from "react-hot-toast";

import ResolveDisputeModal from "./ResolveDisputeModal";
import EscalateDisputeModal from "./EscalateDisputeModal";

import {
  reviewDispute,
  resolveDispute,
  escalateDispute,
} from "../services/adminService";

export default function DisputeActionBar({
  dispute,
  refreshDispute,
  darkMode,
}) {
  const [loading, setLoading] = useState(false);
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [showEscalateModal, setShowEscalateModal] = useState(false);

  const status = (dispute?.status || "").toLowerCase().replace(/\s+/g, "_");

  const handleReview = async () => {
    try {
      setLoading(true);
      await reviewDispute(dispute.id);
      toast.success("Dispute marked as In Review");
      if (refreshDispute) {
        await refreshDispute();
      }
    } catch (err) {
      console.error("Failed to mark dispute in review:", err);
      toast.error(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Failed to move dispute to In Review."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResolve = async (resolution) => {
    try {
      setLoading(true);
      // If currently open, move to in_review first so the state machine validates cleanly
      if (status === "open") {
        await reviewDispute(dispute.id);
      }
      await resolveDispute(dispute.id, resolution);
      toast.success("Dispute resolved successfully");
      setShowResolveModal(false);
      if (refreshDispute) {
        await refreshDispute();
      }
    } catch (err) {
      console.error("Failed to resolve dispute:", err);
      toast.error(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Failed to resolve dispute."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEscalate = async (reason) => {
    try {
      setLoading(true);
      await escalateDispute(dispute.id, reason);
      toast.success("Dispute escalated to urgent priority");
      setShowEscalateModal(false);
      if (refreshDispute) {
        await refreshDispute();
      }
    } catch (err) {
      console.error("Failed to escalate dispute:", err);
      toast.error(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Failed to escalate dispute."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div
        className={`rounded-lg p-6 ${
          darkMode
            ? "bg-slate-900 border border-slate-700"
            : "bg-white shadow"
        }`}
      >
        <h2 className="text-xl font-semibold mb-5">Admin Actions</h2>

        <div className="flex flex-wrap gap-4">
          {/* Mark In Review */}
          {status === "open" && (
            <button
              disabled={loading}
              onClick={handleReview}
              className="px-5 py-2 rounded-lg bg-yellow-500 hover:bg-yellow-600 text-white disabled:opacity-50 transition font-medium"
            >
              {loading ? "Processing..." : "Mark In Review"}
            </button>
          )}

          {/* Resolve */}
          {status !== "resolved" && (
            <button
              disabled={loading}
              onClick={() => setShowResolveModal(true)}
              className="px-5 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white disabled:opacity-50 transition font-medium"
            >
              Resolve Dispute
            </button>
          )}

          {/* Escalate */}
          {status !== "resolved" && status !== "escalated" && (
            <button
              disabled={loading}
              onClick={() => setShowEscalateModal(true)}
              className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 transition font-medium"
            >
              Escalate
            </button>
          )}
        </div>
      </div>

      {/* Resolve Modal */}
      <ResolveDisputeModal
        open={showResolveModal}
        darkMode={darkMode}
        onClose={() => setShowResolveModal(false)}
        onResolve={handleResolve}
      />

      {/* Escalate Modal */}
      <EscalateDisputeModal
        open={showEscalateModal}
        darkMode={darkMode}
        onClose={() => setShowEscalateModal(false)}
        onEscalate={handleEscalate}
      />
    </>
  );
}
