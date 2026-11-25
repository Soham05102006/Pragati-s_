import * as offerRepository from '../repositories/companyOffer.repository.js';

// export const createOffer = async (companyId, payload) => {
//   return await offerRepository.createOffer(companyId, payload);
// };

// export const getOffers = async (companyId) => {
//   return await offerRepository.getAllOffers(companyId);
// };

export const createOffer = async (companyId, payload) => {
  return await offerRepository.createOffer(companyId, payload);
};

export const getOffers = async (companyId) => {
  return await offerRepository.getAllOffers(companyId);
};

export const getOfferById = async (id, companyId) => {
  return await offerRepository.getOfferById(id, companyId);
};

export const updateOffer = async (id, payload, companyId) => {
  return await offerRepository.updateOffer(id, payload, companyId);
};
export const updateOfferStatus = async (id, status, companyId) => {
  return await offerRepository.updateOfferStatus(id, status, companyId);
};

export const deleteOffer = async (id, companyId) => {
  return await offerRepository.deleteOffer(id, companyId);
};

const generateOfferLetterText = (offer) => {
  const companyName = offer.companyName || "Company";
  const candidateName = offer.candidateName || "Candidate";
  const role = offer.role || "N/A";
  const packageVal = offer.package || "N/A";
  const joiningDate = offer.joiningDate || "TBD";
  const status = offer.status || "PENDING";
  const refNum = offer.offerLetterNumber || "N/A";
  const dateStr = offer.createdAt || new Date().toISOString().split("T")[0];

  return `OFFER LETTER
==================================================
Reference Number: ${refNum}
Date: ${dateStr}

Company: ${companyName}

Dear ${candidateName},

We are pleased to offer you the position of ${role} at ${companyName}.

OFFER DETAILS:
--------------------------------------------------
Candidate Name : ${candidateName}
${offer.candidateEmail ? `Email          : ${offer.candidateEmail}\n` : ''}Position / Role: ${role}
Annual Package : ${packageVal}
Joining Date   : ${joiningDate}
Offer Status   : ${status}

We look forward to having you on our team.

Best Regards,
${companyName} Hiring Team
==================================================
`;
};

export { generateOfferLetterText };

export const getOfferForDownload = async (id, companyId) => {
  const offer = await offerRepository.getOfferForDownload(id, companyId);
  if (!offer) return null;

  const candidateSlug = (offer.candidateName || "Candidate")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_");
  const filename = `Offer_Letter_${candidateSlug}.txt`;
  const content = generateOfferLetterText(offer);
  

  return { filename, content };
  
};
export const getOfferDataForPDF = async (id, companyId) => {
  const offer = await offerRepository.getOfferForDownload(id, companyId);
  if (!offer) return null;

  const candidateSlug = (offer.candidateName || 'Candidate')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_');

  return { filename: `Offer_Letter_${candidateSlug}.pdf`, offer };
};

const offerService = {
  createOffer,
  getOffers,
  getOfferById,
  updateOffer,
  updateOfferStatus,
  deleteOffer,
  generateOfferLetterText,
  getOfferForDownload,
  getOfferDataForPDF,
};

export default offerService;
