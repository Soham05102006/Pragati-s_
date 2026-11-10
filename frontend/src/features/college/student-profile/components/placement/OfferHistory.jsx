import React, { useMemo, useState } from "react";
import { Check, Download, Loader2, X } from "lucide-react";
import StatusBadge from "../common/StatusBadge";
import { generateOfferLetterPDF } from "../../utils/generateOfferLetterPDF";
import toast from "react-hot-toast";

export const OfferHistory = ({
  placements = [],
  student = {},
  onAcceptOffer,
  onRejectOffer,
  darkMode,
}) => {
  const [downloadingId, setDownloadingId] = useState(null);

  // Extract companies that have "Placed" or "Offered" status
  const offersList = useMemo(() => {
    return placements.filter(
      (comp) => comp.status === "Placed" || comp.status === "Offered"
    );
  }, [placements]);

  const handleDownloadPDF = async (offer) => {
    const offerKey = offer.id || offer.company;
    try {
      setDownloadingId(offerKey);
      await generateOfferLetterPDF(student, offer);
      toast.success(`Downloaded offer letter for ${offer.company}`);
    } catch (err) {
      console.error("PDF download failed:", err);
      toast.error("Could not generate offer letter PDF.");
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className={`rounded-2xl border p-4 sm:p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)] w-full min-w-0 overflow-hidden ${darkMode ? 'bg-[#2D2D2D] border-[#3D3D3D]' : 'bg-white border-gray-100'}`}>
      <div className="mb-4">
        <h3 className={`text-sm font-bold ${darkMode ? 'text-white' : 'text-gray-800'}`}>Job Offers Secured</h3>
        <p className="text-xs text-gray-400">Offer designations, compensation packages, and action statuses</p>
      </div>

      <div className={`grid gap-4 ${offersList.length <= 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
        {offersList.length === 0 ? (
          <div className="text-center py-6 text-sm text-gray-400">
            No active job offers secured yet.
          </div>
        ) : (
          offersList.map((offer, index) => {
            const isDownloading = downloadingId === (offer.id || offer.company);

            return (
              <div
                key={offer.id || `${offer.company}-${index}`}
                className={`p-4 sm:p-5 rounded-xl border flex flex-col justify-between gap-4 overflow-hidden ${darkMode
                  ? 'bg-gradient-to-br from-[#1A1A1A] to-[#2D2D2D] border-[#3D3D3D]'
                  : 'bg-gradient-to-br from-indigo-50/20 to-white border-indigo-100/60'
                  }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                  <div className="space-y-1 min-w-0 flex-1">
                    <span className={`text-[10px] font-bold uppercase tracking-wider block ${darkMode ? 'text-[#ff6d34]' : 'text-indigo-500'}`}>
                      Offer Letter Issued
                    </span>
                    <h4 className={`text-base sm:text-lg font-bold break-words leading-tight ${darkMode ? 'text-white' : 'text-gray-800'}`}>
                      {offer.company}
                    </h4>
                    <p className={`text-xs font-semibold break-words leading-snug ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                      {offer.role}
                    </p>
                  </div>
                  <div className="self-start sm:self-auto shrink-0">
                    <StatusBadge status={offer.status === "Placed" ? "Accepted" : "Pending"} type="offer" />
                  </div>
                </div>

                <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-t border-b ${darkMode ? 'border-[#3D3D3D]' : 'border-gray-100/60'}`}>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">
                      Compensation
                    </span>
                    <span className={`text-base sm:text-lg font-extrabold truncate block ${darkMode ? 'text-white' : 'text-gray-800'}`}>
                      {offer.ctc}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadPDF(offer)}
                    disabled={isDownloading}
                    className={`inline-flex items-center justify-center gap-1.5 text-xs font-semibold px-3.5 py-2.5 sm:py-2 rounded-xl shrink-0 cursor-pointer shadow-xs transition-all active:scale-[0.98] w-full sm:w-auto ${darkMode
                      ? 'bg-[#1A1A1A] border border-[#3D3D3D] text-gray-200 hover:bg-[#3D3D3D] hover:text-white disabled:opacity-60'
                      : 'text-indigo-600 hover:text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100/60 border border-indigo-200/50 disabled:opacity-60'
                      }`}
                  >
                    {isDownloading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span className="whitespace-nowrap font-medium">{isDownloading ? "Downloading..." : "PDF Letter"}</span>
                  </button>
                </div>

                {offer.status === "Offered" && (
                  <div className="flex gap-2.5 pt-1">
                    <button
                      onClick={() => onRejectOffer?.(offer.id, offer.company)}
                      className={`flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold py-2 rounded-xl transition-all cursor-pointer ${darkMode ? 'border border-rose-500/30 text-rose-400 hover:bg-rose-500/10' : 'border border-rose-200 text-rose-600 hover:bg-rose-50'}`}
                    >
                      <X className="w-4 h-4" />
                      Decline
                    </button>
                    <button
                      onClick={() => onAcceptOffer?.(offer.id, offer.company)}
                      className="flex-1 flex items-center justify-center gap-1.5 bg-[#00bea3] hover:bg-[#00bea3]/90 text-white text-xs font-semibold py-2 rounded-xl transition-all cursor-pointer shadow-sm"
                    >
                      <Check className="w-4 h-4" />
                      Accept
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default OfferHistory;
