
const jwt = require("jsonwebtoken");
const { prisma } = require("../config/db");

// Verify JWT and authenticate user.
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please log in.",
      });
    }

    const token = authHeader.split(" ")[1];

    if (!token || !process.env.JWT_SECRET) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        isSuperAdmin: true,
        departmentId: true,
        createdAt: true,
        department: {
          select: {
            id: true,
            name: true,
            isActive: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: "Your account is unavailable. Please log in again.",
      });
    }

    // Super Admin privileges are valid only for ADMIN accounts.
    const isSuperAdmin =
      user.role === "ADMIN" && user.isSuperAdmin === true;

    // Department accounts must always have an active linked department.
    if (
      user.role === "DEPARTMENT" &&
      (!user.departmentId ||
        !user.department ||
        !user.department.isActive)
    ) {
      return res.status(403).json({
        success: false,
        message: "Your department access is currently unavailable.",
      });
    }

    req.user = {
      ...user,
      isSuperAdmin,
    };

    next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token.",
      });
    }

    console.error("Authentication error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Authentication failed.",
    });
  }
};

// Restrict routes to specific roles.
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource.",
      });
    }

    next();
  };
};

// Restrict sensitive operations to the actual Super Admin.
const authorizeSuperAdmin = (req, res, next) => {
  if (
    !req.user ||
    req.user.role !== "ADMIN" ||
    req.user.isSuperAdmin !== true
  ) {
    return res.status(403).json({
      success: false,
      message: "Only the Super Admin can perform this action.",
    });
  }

  next();
};

module.exports = {
  protect,
  authorize,
  authorizeSuperAdmin,
};
