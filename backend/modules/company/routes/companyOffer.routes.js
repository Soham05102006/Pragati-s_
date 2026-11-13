import express from 'express';
const router = express.Router();
import * as offerController from '../controllers/companyOffer.controller.js';
import authMiddleware from '../../../middleware/authMiddleware.js';
import roleMiddleware from '../../../middleware/roleMiddleware.js';

router.use(authMiddleware, roleMiddleware('company'));

router.post("/", offerController.createOffer);
router.get("/", offerController.getOffers);
router.get("/:id", offerController.getOfferById);
router.get("/:id/download", offerController.downloadOfferLetter);
router.patch("/:id/status", offerController.updateOfferStatus);
router.put("/:id/status", offerController.updateOfferStatus);
router.put("/:id", offerController.updateOffer);
router.delete("/:id", offerController.deleteOffer);

export default router;

