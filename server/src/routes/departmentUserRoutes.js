
const express = require("express");

const {
  createDepartmentUser,
  getDepartmentUsers,
  updateDepartmentUser,
  resetDepartmentUserPassword,
  updateDepartmentUserStatus,
} = require("../controllers/departmentUserController");

const {
  protect,
  authorizeSuperAdmin,
} = require("../middleware/authMiddleware");

const router = express.Router();

// All department account management routes are Super Admin only.
router.use(protect, authorizeSuperAdmin);

router.route("/")
  .get(getDepartmentUsers)
  .post(createDepartmentUser);

// Edit staff name, email, phone, or department.
router.patch("/:id", updateDepartmentUser);

// Reset staff password.
router.patch("/:id/reset-password", resetDepartmentUserPassword);

// Activate or deactivate staff account.
router.patch("/:id/status", updateDepartmentUserStatus);

module.exports = router;
