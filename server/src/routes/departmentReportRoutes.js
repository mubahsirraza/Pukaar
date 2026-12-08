
const express = require("express");

const {
  getDepartmentReportStats,
  getDepartmentReports,
  getDepartmentReportById,
  updateDepartmentReportStatus,
  getDepartmentAnalytics,
} = require("../controllers/departmentReportController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const router = express.Router();

// Only authenticated department staff can access these routes.
router.use(protect, authorize("DEPARTMENT"));

// Department analytics — data is restricted to the logged-in user's department.
router.get("/analytics", getDepartmentAnalytics);

// Department dashboard statistics.
router.get("/stats", getDepartmentReportStats);

// List reports assigned to the logged-in staff member's department.
router.get("/", getDepartmentReports);

// Update the status of a report belonging to that department.
router.patch("/:id/status", updateDepartmentReportStatus);

// Retrieve one report belonging to that department.
router.get("/:id", getDepartmentReportById);

module.exports = router;
