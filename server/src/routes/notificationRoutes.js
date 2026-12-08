
const express = require("express");

const {
  getMyNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} = require("../controllers/notificationController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const router = express.Router();

// Citizens and department staff can access their own notifications.
router.use(protect, authorize("CITIZEN", "DEPARTMENT"));

// Get all notifications.
router.get("/", getMyNotifications);

// Get unread notification count.
router.get("/unread-count", getUnreadNotificationCount);

// Mark all notifications as read.
router.patch("/read-all", markAllNotificationsAsRead);

// Mark one notification as read.
router.patch("/:id/read", markNotificationAsRead);

module.exports = router;
