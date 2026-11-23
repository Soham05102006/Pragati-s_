import { useState } from "react";
import toast from "react-hot-toast";
import Modal from "react-modal";
import { approveCollege, rejectCollege, suspendCollege } from "../services/adminService";

Modal.setAppElement("#root");


export default function CollegeActionButtons({ status, collegeName = "College", collegeId, refreshColleges }) {
  const [isOpen, setIsOpen] = useState(false);
  const [actionType, setActionType] = useState("");
  const [reason, setReason] = useState("");


  const handleApprove = async () => {
    const confirmApprove =
      window.confirm(
        `Are you sure you want to approve ${collegeName}?`
      );
    if (!confirmApprove)
      return;
    try {
      await approveCollege(
        collegeId
      );
      toast.success(
        "College approved successfully"
      );
      await refreshColleges();
    }
    catch (error) {
      toast.error(
        "Approval failed"
      );
      console.log(error);
    }
  };

  const openModal = (type) => {
    setActionType(type);
    setReason("");
    setIsOpen(true);
  };

  const handleConfirm = async () => {
    if (reason.trim().length < 5) {
      toast.error(
        "Reason must contain minimum 5 characters"
      );
      return;
    }
    try {
      if (actionType === "reject") {
        await rejectCollege(
          collegeId,
          reason
        );
      }
      if (actionType === "suspend") {
        await suspendCollege(
          collegeId,
          reason
        );
      }
      toast.success(
        `${actionType} successful`
      );
      await refreshColleges();
      setReason("");
      setIsOpen(false);
    }
    catch (error) {
      toast.error(
        "Action failed"
      );
      console.log(error);
    }

  };
  return (
    <div className="flex items-center gap-2">

      {/* Pending */}
      {status === "pending" && (
        <>
          <button
            onClick={handleApprove}
            className="px-3 py-1 rounded-full bg-green-500 text-white text-sm font-medium hover:bg-green-600 transition cursor-pointer"
          >
            Approve
          </button>

          <button
            onClick={() => openModal("reject")}
            className="px-3 py-1 rounded-full bg-red-500 text-white text-sm font-medium hover:bg-red-600 transition cursor-pointer"
          >
            Reject
          </button>
        </>
      )}

      {/* Approved */}
      {status === "approved" && (
        <button
          onClick={() => openModal("suspend")}
          className="px-3 py-1 rounded-full bg-orange-500 text-white text-sm font-medium hover:bg-orange-600 transition cursor-pointer"
        >
          Suspend
        </button>
      )}

      {/* Suspended */}
      {status === "suspended" && (
        <button
          onClick={handleApprove}
          className="px-3 py-1 rounded-full bg-green-500 text-white text-sm font-medium hover:bg-green-600 transition cursor-pointer"
        >
          Approve
        </button>
      )}

      {/* Rejected */}
      {status === "rejected" && (
        <button
          onClick={handleApprove}
          className="px-3 py-1 rounded-full bg-green-500 text-white text-sm font-medium hover:bg-green-600 transition cursor-pointer"
        >
          Approve
        </button>
      )}

      <Modal
        isOpen={isOpen}
        onRequestClose={() => setIsOpen(false)}
        className="bg-[#242424] border border-[#383838] text-white p-6 rounded-2xl w-full max-w-md mx-auto mt-40 outline-none shadow-2xl shadow-black/60 transition-colors"
        overlayClassName="fixed inset-0 bg-black/70 backdrop-blur-sm flex justify-center items-start z-50 p-4"
      >
        <h2 className="text-xl font-bold text-white mb-2">
          {actionType === "reject"
            ? `Reject ${collegeName}`
            : `Suspend ${collegeName}`}
        </h2>

        <p className="text-sm text-gray-300 mb-4 leading-relaxed">
          {actionType === "reject"
            ? `Please specify a reason for rejecting ${collegeName}. This action will notify the college administrators.`
            : `Are you sure you want to suspend ${collegeName}? Please provide a reason for suspension.`}
        </p>

        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Enter reason (minimum 5 characters)..."
          className="w-full bg-[#1E1E1E] text-white placeholder-gray-500 border border-[#383838] rounded-xl p-3 h-28 mb-4 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 hover:border-gray-500 transition-colors duration-150 resize-none text-sm"
        />

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              setReason("");
            }}
            className="px-4 py-2 rounded-xl border border-[#383838] bg-[#2A2A2A] text-gray-300 hover:bg-[#333333] hover:text-white hover:border-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-500/40 transition cursor-pointer text-sm font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-medium text-sm transition cursor-pointer shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Confirm
          </button>
        </div>
      </Modal>
    </div>
  );
}