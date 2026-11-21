import { useState } from "react";
import Modal from "react-modal";
import toast from "react-hot-toast";

export default function SuspendModal({ isOpen, onClose, onConfirm, company, }) {
  const [reason, setReason] = useState("");
  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={onClose}
      ariaHideApp={false}
      className="bg-[#242424] border border-[#383838] text-white p-6 rounded-2xl w-full max-w-md mx-auto mt-40 outline-none shadow-2xl shadow-black/60"
      overlayClassName="fixed inset-0 bg-black/70 backdrop-blur-sm flex justify-center items-start z-50 p-4"
    >
      <h2 className="text-xl font-bold text-white mb-2">
        Suspend Company
      </h2>

      <p className="text-sm text-gray-300 mb-4 leading-relaxed">
        Are you sure you want to suspend{" "}
        <span className="font-semibold text-white">
          {company?.name}
        </span>
        ?
      </p>

      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Enter suspension reason (minimum 5 characters)..."
        className="w-full bg-[#1E1E1E] text-white placeholder-gray-500 border border-[#383838] rounded-xl p-3 h-28 mb-4 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500/30 hover:border-gray-500 transition-colors duration-150 resize-none text-sm"
      />

      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl border border-[#383838] bg-[#2A2A2A] text-gray-300 hover:bg-[#333333] hover:text-white hover:border-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-500/40 transition cursor-pointer text-sm font-medium"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={() => {
            if (reason.trim().length < 5) {
              toast.error(
                "Reason must contain at least 5 characters"
              );
              return;
            }
            onConfirm(reason);
          }}
          className="px-5 py-2 bg-orange-600 hover:bg-orange-500 active:bg-orange-700 text-white rounded-xl text-sm font-medium transition cursor-pointer shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-500/40"
        >
          Suspend
        </button>
      </div>
    </Modal>
  );
}