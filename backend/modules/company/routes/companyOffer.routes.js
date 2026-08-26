const express = require('express');
const router = express.Router();
const offerController = require('../controllers/companyOffer.controller');
const { protect, authorize } = require('../../../middleware/auth.middleware');

router.use(protect, authorize('company'));

router.post("/", offerController.createOffer);
router.get("/", offerController.getOffers);
router.get("/:id", offerController.getOfferById);
router.get("/:id/download", offerController.downloadOfferLetter);
router.patch("/:id/status", offerController.updateOfferStatus);
router.put("/:id/status", offerController.updateOfferStatus);
router.delete("/:id", offerController.deleteOffer);

module.exports = router;
