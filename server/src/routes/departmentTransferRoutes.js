const express = require("express");

const {
  createTransferRequest,
} = require("../controllers/reportTransferController");

const {
  getTransferDestinations,
  getDepartmentTransferRequests,
} = require("../controllers/departmentTransferController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect, authorize("DEPARTMENT"));

router.get("/destinations", getTransferDestinations);
router.get("/", getDepartmentTransferRequests);
router.post("/reports/:id", createTransferRequest);

module.exports = router;
