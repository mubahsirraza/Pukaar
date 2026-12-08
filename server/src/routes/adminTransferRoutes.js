
const express = require("express");

const {
  getTransferRequests,
  decideTransferRequest,
} = require("../controllers/reportTransferController");

const {
  protect,
  authorizeSuperAdmin,
} = require("../middleware/authMiddleware");

const router = express.Router();

// Every endpoint in this router is restricted to the actual Super Admin.
router.use(protect, authorizeSuperAdmin);

// List transfer requests. Default status is PENDING.
router.get("/", getTransferRequests);

// Approve or reject a transfer request.
router.patch("/:id/decision", decideTransferRequest);

module.exports = router;
