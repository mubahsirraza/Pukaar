const { prisma } = require("../config/db");

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const getDepartmentId = (req, res) => {
  if (
    !req.user ||
    req.user.role !== "DEPARTMENT" ||
    !req.user.departmentId
  ) {
    res.status(403).json({
      success: false,
      message: "An active department staff account is required.",
    });
    return null;
  }

  return req.user.departmentId;
};

const getTransferDestinations = async (req, res) => {
  try {
    const departmentId = getDepartmentId(req, res);
    if (!departmentId) return;

    const currentDepartment = await prisma.department.findFirst({
      where: { id: departmentId, isActive: true },
      select: { id: true },
    });

    if (!currentDepartment) {
      return res.status(403).json({
        success: false,
        message: "Your department is unavailable or inactive.",
      });
    }

    const departments = await prisma.department.findMany({
      where: {
        isActive: true,
        id: { not: departmentId },
      },
      select: {
        id: true,
        name: true,
        description: true,
      },
      orderBy: { name: "asc" },
    });

    return res.status(200).json({
      success: true,
      count: departments.length,
      departments,
    });
  } catch (error) {
    console.error("Get transfer destinations error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve destination departments.",
    });
  }
};

const getDepartmentTransferRequests = async (req, res) => {
  try {
    const departmentId = getDepartmentId(req, res);
    if (!departmentId) return;

    const { reportId, status } = req.query;

    if (reportId && !UUID_REGEX.test(reportId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid report ID.",
      });
    }

    const allowedStatuses = [
      "PENDING",
      "ACCEPTED",
      "REJECTED",
      "CANCELLED",
    ];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transfer status filter.",
      });
    }

    const where = {
      fromDepartmentId: departmentId,
    };

    if (reportId) where.reportId = reportId;
    if (status) where.status = status;

    const transfers = await prisma.reportTransfer.findMany({
      where,
      include: {
        report: {
          select: {
            id: true,
            trackingCode: true,
            status: true,
          },
        },
        fromDepartment: {
          select: { id: true, name: true },
        },
        toDepartment: {
          select: { id: true, name: true },
        },
        requestedBy: {
          select: { id: true, name: true },
        },
        reviewedBy: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.status(200).json({
      success: true,
      count: transfers.length,
      transfers,
    });
  } catch (error) {
    console.error("Get department transfer requests error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve your department's transfer requests.",
    });
  }
};

module.exports = {
  getTransferDestinations,
  getDepartmentTransferRequests,
};
