
const { prisma } = require("../config/db");

const VALID_STATUSES = [
  "SUBMITTED",
  "AI_PROCESSING",
  "PENDING_VERIFICATION",
  "VERIFIED_AND_ASSIGNED",
  "ASSIGNED",
  "ROUTING_FAILED",
  "IN_PROGRESS",
  "RESOLVED",
  "REJECTED",
  "DUPLICATE",
];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MONTH_NAMES = [
  "January", "February", "March", "April",
  "May", "June", "July", "August",
  "September", "October", "November", "December",
];

const getDepartmentId = (req, res) => {
  if (!req.user || req.user.role !== "DEPARTMENT" || !req.user.departmentId) {
    res.status(403).json({
      success: false,
      message: "An active department staff account is required.",
    });
    return null;
  }

  return req.user.departmentId;
};

// Department dashboard statistics.
const getDepartmentReportStats = async (req, res) => {
  try {
    const departmentId = getDepartmentId(req, res);
    if (!departmentId) return;

    const [totalReports, assigned, inProgress, resolved] =
      await Promise.all([
        prisma.report.count({ where: { departmentId } }),
        prisma.report.count({
          where: { departmentId, status: "ASSIGNED" },
        }),
        prisma.report.count({
          where: { departmentId, status: "IN_PROGRESS" },
        }),
        prisma.report.count({
          where: { departmentId, status: "RESOLVED" },
        }),
      ]);

    return res.status(200).json({
      success: true,
      stats: {
        totalReports,
        assigned,
        inProgress,
        resolved,
        activeReports: assigned + inProgress,
      },
    });
  } catch (error) {
    console.error("Department report statistics error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve department report statistics.",
    });
  }
};

// Department-specific analytics for the shared Analytics page.
// All records are restricted to the authenticated user's department.
const getDepartmentAnalytics = async (req, res) => {
  try {
    const departmentId = getDepartmentId(req, res);
    if (!departmentId) return;

    const currentYear = new Date().getFullYear();
    const requestedYear = Number.parseInt(req.query.year, 10);

    const year =
      Number.isInteger(requestedYear) &&
      requestedYear >= 2000 &&
      requestedYear <= 2100
        ? requestedYear
        : currentYear;

    const department = await prisma.department.findFirst({
      where: {
        id: departmentId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (!department) {
      return res.status(403).json({
        success: false,
        message: "Your department is unavailable or inactive.",
      });
    }

    const reports = await prisma.report.findMany({
      where: { departmentId },
      select: {
        id: true,
        status: true,
        verifiedSeverity: true,
        category: {
          select: { name: true },
        },
        createdAt: true,
        resolvedAt: true,
        aiAnalyses: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            suggestedSeverity: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const totalReports = reports.length;

    // Overview metrics.
    const pendingVerification = reports.filter((report) =>
      ["PENDING_VERIFICATION", "VERIFIED_AND_ASSIGNED"].includes(
        report.status
      )
    ).length;

    const inProgress = reports.filter(
      (report) => report.status === "IN_PROGRESS"
    ).length;

    const resolvedReports = reports.filter(
      (report) => report.status === "RESOLVED"
    );

    const resolved = resolvedReports.length;

    const resolutionRate =
      totalReports > 0 ? (resolved / totalReports) * 100 : 0;

    // Reports by workflow status.
    const statusCounts = {};

    reports.forEach((report) => {
      statusCounts[report.status] =
        (statusCounts[report.status] || 0) + 1;
    });

    const statuses = Object.entries(statusCounts).map(
      ([status, total]) => ({
        status,
        total,
      })
    );

    // Reports by severity. Use verified severity first,
    // then fall back to the latest AI-suggested severity.
    const severityCounts = {};

    reports.forEach((report) => {
      const severity =
        report.verifiedSeverity ||
        report.aiAnalyses?.[0]?.suggestedSeverity;

      if (severity) {
        severityCounts[severity] =
          (severityCounts[severity] || 0) + 1;
      }
    });

    const severities = Object.entries(severityCounts).map(
      ([severity, total]) => ({
        severity,
        total,
      })
    );

    // Reports by category.
    const categoryCounts = {};

    reports.forEach((report) => {
      const category = report.category?.name || "Uncategorized";

      categoryCounts[category] =
        (categoryCounts[category] || 0) + 1;
    });

    const categories = Object.entries(categoryCounts).map(
      ([category, total]) => ({
        category,
        total,
      })
    );

    // Monthly report trends for the selected year.
    const monthlyCounts = Array(12).fill(0);

    reports.forEach((report) => {
      const createdAt = new Date(report.createdAt);

      if (createdAt.getFullYear() === year) {
        monthlyCounts[createdAt.getMonth()] += 1;
      }
    });

    const monthly = MONTH_NAMES.map((monthName, index) => ({
      month: index + 1,
      monthName,
      total: monthlyCounts[index],
    }));

    // Resolution performance.
    const resolutionDurations = resolvedReports
      .filter((report) => report.resolvedAt && report.createdAt)
      .map((report) => {
        const duration =
          new Date(report.resolvedAt).getTime() -
          new Date(report.createdAt).getTime();

        return duration >= 0 ? duration / (1000 * 60 * 60) : null;
      })
      .filter((duration) => duration !== null);

    const averageResolutionTimeHours =
      resolutionDurations.length > 0
        ? resolutionDurations.reduce((sum, value) => sum + value, 0) /
          resolutionDurations.length
        : 0;

    return res.status(200).json({
      success: true,
      department: {
        id: department.id,
        name: department.name,
      },
      overview: {
        totalReports,
        pendingVerification,
        inProgress,
        resolved,
        resolutionRate: Number(resolutionRate.toFixed(2)),
      },
      statuses,
      categories,
      severities,
      // A department user only receives their own department.
      departments: [
        {
          department: department.name,
          total: totalReports,
        },
      ],
      monthly,
      resolution: {
        resolutionRate: Number(resolutionRate.toFixed(2)),
        averageResolutionTimeHours: Number(
          averageResolutionTimeHours.toFixed(2)
        ),
        resolvedReports: resolved,
        totalReports,
      },
    });
  } catch (error) {
    console.error("Department analytics error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve department analytics.",
    });
  }
};

// Retrieve reports assigned only to the logged-in user's department.
const getDepartmentReports = async (req, res) => {
  try {
    const departmentId = getDepartmentId(req, res);
    if (!departmentId) return;

    const { status, q } = req.query;

    if (status && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid report status filter.",
      });
    }

    const requestedPage = Number.parseInt(req.query.page, 10);
    const requestedLimit = Number.parseInt(req.query.limit, 10);

    const page =
      Number.isInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;

    const limit =
      Number.isInteger(requestedLimit) && requestedLimit > 0
        ? Math.min(requestedLimit, 50)
        : 10;

    const where = { departmentId };

    if (status) {
      where.status = status;
    }

    if (typeof q === "string" && q.trim()) {
      const searchTerm = q.trim().slice(0, 100);

      where.OR = [
        {
          trackingCode: {
            contains: searchTerm,
            mode: "insensitive",
          },
        },
        {
          description: {
            contains: searchTerm,
            mode: "insensitive",
          },
        },
      ];
    }

    const [reports, total] = await Promise.all([
      prisma.report.findMany({
        where,
        include: {
          citizen: {
            select: {
              id: true,
              name: true,
              phone: true,
            },
          },
          category: {
            select: {
              id: true,
              name: true,
            },
          },
          department: {
            select: {
              id: true,
              name: true,
            },
          },
          aiAnalyses: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: {
              suggestedCategory: true,
              suggestedSeverity: true,
              confidence: true,
              rationale: true,
              status: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),

      prisma.report.count({ where }),
    ]);

    return res.status(200).json({
      success: true,
      count: reports.length,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      reports,
    });
  } catch (error) {
    console.error("Department report listing error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve department reports.",
    });
  }
};

// Retrieve one report, only if it belongs to the staff member's department.
const getDepartmentReportById = async (req, res) => {
  try {
    const departmentId = getDepartmentId(req, res);
    if (!departmentId) return;

    const { id } = req.params;

    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({
        success: false,
        message: "A valid report ID is required.",
      });
    }

    const report = await prisma.report.findFirst({
      where: {
        id,
        departmentId,
      },
      include: {
        citizen: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        category: true,
        department: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
        aiAnalyses: {
          orderBy: { createdAt: "desc" },
        },
        statusHistory: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Report not found in your department.",
      });
    }

    return res.status(200).json({
      success: true,
      report,
    });
  } catch (error) {
    console.error("Department report detail error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve report details.",
    });
  }
};

// Department staff can move ASSIGNED reports to IN_PROGRESS
// and IN_PROGRESS reports to RESOLVED.
const updateDepartmentReportStatus = async (req, res) => {
  try {
    const departmentId = getDepartmentId(req, res);
    if (!departmentId) return;

    const { id } = req.params;
    const { status, remarks } = req.body;

    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({
        success: false,
        message: "A valid report ID is required.",
      });
    }

    if (!["IN_PROGRESS", "RESOLVED"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be IN_PROGRESS or RESOLVED.",
      });
    }

    if (
      remarks !== undefined &&
      (typeof remarks !== "string" || remarks.trim().length > 1000)
    ) {
      return res.status(400).json({
        success: false,
        message: "Remarks must be text with a maximum of 1000 characters.",
      });
    }

    const statusRemarks =
      typeof remarks === "string" ? remarks.trim() : "";

    const result = await prisma.$transaction(async (tx) => {
      const report = await tx.report.findFirst({
        where: {
          id,
          departmentId,
        },
      });

      if (!report) {
        return { error: "NOT_FOUND" };
      }

      if (
        status === "IN_PROGRESS" &&
        report.status !== "ASSIGNED"
      ) {
        return { error: "INVALID_STATUS" };
      }

      if (
        status === "RESOLVED" &&
        report.status !== "IN_PROGRESS"
      ) {
        return { error: "INVALID_STATUS" };
      }

      const updatedReport = await tx.report.update({
        where: { id },
        data: {
          status,
          ...(status === "RESOLVED"
            ? { resolvedAt: new Date() }
            : {}),
        },
        include: {
          category: true,
          department: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      await tx.statusHistory.create({
        data: {
          reportId: id,
          oldStatus: report.status,
          newStatus: status,
          remarks: statusRemarks || null,
          changedBy: req.user.id,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          action: "STATUS_CHANGED",
          entityType: "Report",
          entityId: id,
          details: {
            trackingCode: report.trackingCode,
            departmentId,
            oldStatus: report.status,
            newStatus: status,
            remarks: statusRemarks || null,
          },
        },
      });

      await tx.notification.create({
        data: {
          userId: report.citizenId,
          title:
            status === "RESOLVED"
              ? "Your report has been resolved"
              : "Work has started on your report",
          message:
            status === "RESOLVED"
              ? `Your report ${report.trackingCode} has been marked as resolved.`
              : `The responsible department has started work on your report ${report.trackingCode}.`,
          type:
            status === "RESOLVED"
              ? "REPORT_RESOLVED"
              : "STATUS_UPDATE",
        },
      });

      return { report: updatedReport };
    });

    if (result.error === "NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: "Report not found in your department.",
      });
    }

    if (result.error === "INVALID_STATUS") {
      return res.status(400).json({
        success: false,
        message:
          status === "IN_PROGRESS"
            ? "Only ASSIGNED reports can be moved to IN_PROGRESS."
            : "Only IN_PROGRESS reports can be marked as RESOLVED.",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        status === "RESOLVED"
          ? "Report marked as resolved successfully."
          : "Report moved to IN_PROGRESS successfully.",
      report: result.report,
    });
  } catch (error) {
    console.error("Department report status update error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update department report status.",
    });
  }
};

module.exports = {
  getDepartmentReportStats,
  getDepartmentAnalytics,
  getDepartmentReports,
  getDepartmentReportById,
  updateDepartmentReportStatus,
};
