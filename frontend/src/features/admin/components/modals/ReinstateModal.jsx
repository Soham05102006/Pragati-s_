import Modal from "react-modal";

export default function ReinstateModal({
    isOpen,
    onClose,
    onConfirm,
    company,
}) {
    return (
        <Modal
            isOpen={isOpen}
            onRequestClose={onClose}
            ariaHideApp={false}
            className="bg-[#242424] border border-[#383838] text-white p-6 rounded-2xl w-full max-w-md mx-auto mt-40 outline-none shadow-2xl shadow-black/60"
            overlayClassName="fixed inset-0 bg-black/70 backdrop-blur-sm flex justify-center items-start z-50 p-4"
        >
            <h2 className="text-xl font-bold text-white mb-2">
                Reinstate Company
            </h2>

            <p className="text-sm text-gray-300 mb-6 leading-relaxed">
                Are you sure you want to reinstate{" "}
                <span className="font-semibold text-white">
                    {company?.name}
                </span>
                ?
            </p>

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
                    onClick={onConfirm}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white rounded-xl text-sm font-medium transition cursor-pointer shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                >
                    Reinstate
                </button>
            </div>
        </Modal>
    );
}