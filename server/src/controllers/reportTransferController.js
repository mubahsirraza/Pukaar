
const { prisma } = require("../config/db");

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TRANSFERABLE_STATUSES = [
  "ASSIGNED",
  "VERIFIED_AND_ASSIGNED",
  "IN_PROGRESS",
];

// Department staff request a transfer to another department.
const createTransferRequest = async (req, res) => {
  try {
    const { id: reportId } = req.params;
    const { toDepartmentId, reason } = req.body;

    if (!UUID_REGEX.test(reportId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid report ID.",
      });
    }

    if (!UUID_REGEX.test(toDepartmentId || "")) {
      return res.status(400).json({
        success: false,
        message: "A valid destination department is required.",
      });
    }

    if (
      typeof reason !== "string" ||
      !reason.trim() ||
      reason.trim().length > 1000
    ) {
      return res.status(400).json({
        success: false,
        message: "A transfer reason is required (maximum 1000 characters).",
      });
    }

    const fromDepartmentId = req.user.departmentId;

    if (!fromDepartmentId || fromDepartmentId === toDepartmentId) {
      return res.status(400).json({
        success: false,
        message: "Select a different destination department.",
      });
    }

    const [report, destinationDepartment, superAdmins] =
      await Promise.all([
        prisma.report.findFirst({
          where: {
            id: reportId,
            departmentId: fromDepartmentId,
          },
          include: {
            department: {
              select: { id: true, name: true },
            },
          },
        }),

        prisma.department.findFirst({
          where: {
            id: toDepartmentId,
            isActive: true,
          },
          select: {
            id: true,
            name: true,
          },
        }),

        prisma.user.findMany({
          where: {
            role: "ADMIN",
            isSuperAdmin: true,
            isActive: true,
          },
          select: {
            id: true,
          },
        }),
      ]);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Report not found in your department.",
      });
    }

    if (!TRANSFERABLE_STATUSES.includes(report.status)) {
      return res.status(400).json({
        success: false,
        message: "This report cannot be transferred in its current status.",
      });
    }

    if (!destinationDepartment) {
      return res.status(400).json({
        success: false,
        message: "Destination department does not exist or is inactive.",
      });
    }

    if (superAdmins.length === 0) {
      return res.status(409).json({
        success: false,
        message: "No active Super Admin is configured to review transfers.",
      });
    }

    const existingRequest = await prisma.reportTransfer.findFirst({
      where: {
        reportId,
        status: "PENDING",
      },
    });

    if (existingRequest) {
      return res.status(409).json({
        success: false,
        message: "A transfer request is already pending for this report.",
      });
    }

    const transfer = await prisma.$transaction(async (tx) => {
      const createdTransfer = await tx.reportTransfer.create({
        data: {
          reportId,
          fromDepartmentId,
          toDepartmentId,
          requestedById: req.user.id,
          reason: reason.trim(),
        },
        include: {
          fromDepartment: {
            select: { id: true, name: true },
          },
          toDepartment: {
            select: { id: true, name: true },
          },
          requestedBy: {
            select: { id: true, name: true },
          },
          report: {
            select: {
              id: true,
              trackingCode: true,
              status: true,
            },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          action: "REPORT_TRANSFER_REQUESTED",
          entityType: "ReportTransfer",
          entityId: createdTransfer.id,
          details: {
            reportId,
            trackingCode: report.trackingCode,
            fromDepartment: report.department?.name,
            toDepartment: destinationDepartment.name,
            reason: reason.trim(),
          },
        },
      });

      await tx.notification.createMany({
        data: superAdmins.map((admin) => ({
          userId: admin.id,
          title: "Report transfer requires review",
          message: `Report ${report.trackingCode} has been requested for transfer from ${report.department?.name || "its current department"} to ${destinationDepartment.name}. Reason: ${reason.trim()}`,
          type: "REPORT_TRANSFER_REQUESTED",
        })),
      });

      return createdTransfer;
    });

    return res.status(201).json({
      success: true,
      message: "Transfer request submitted to Super Admin successfully.",
      transfer,
    });
  } catch (error) {
    console.error("Create report transfer request error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit the transfer request.",
    });
  }
};

// Super Admin views transfer requests with complete report information.
const getTransferRequests = async (req, res) => {
  try {
    const status = req.query.status || "PENDING";

    const allowedStatuses = [
      "PENDING",
      "ACCEPTED",
      "REJECTED",
      "CANCELLED",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transfer status filter.",
      });
    }

    const transfers = await prisma.reportTransfer.findMany({
      where: { status },
      include: {
        report: {
          include: {
            citizen: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
              },
            },
            category: {
              select: {
                id: true,
                name: true,
                description: true,
              },
            },
            department: {
              select: {
                id: true,
                name: true,
              },
            },
            aiAnalyses: {
              orderBy: {
                createdAt: "desc",
              },
            },
            statusHistory: {
              orderBy: {
                createdAt: "desc",
              },
            },
            updates: {
              orderBy: {
                createdAt: "desc",
              },
              include: {
                author: {
                  select: {
                    id: true,
                    name: true,
                    role: true,
                  },
                },
              },
            },
          },
        },
        fromDepartment: {
          select: {
            id: true,
            name: true,
          },
        },
        toDepartment: {
          select: {
            id: true,
            name: true,
          },
        },
        requestedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        reviewedBy: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      count: transfers.length,
      transfers,
    });
  } catch (error) {
    console.error("Get report transfer requests error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve transfer requests.",
    });
  }
};

// Super Admin approves or rejects a transfer request.
const decideTransferRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { decision, responseNote } = req.body;

    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transfer request ID.",
      });
    }

    if (!["APPROVE", "REJECT"].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: "Decision must be APPROVE or REJECT.",
      });
    }

    if (
      responseNote !== undefined &&
      (typeof responseNote !== "string" ||
        responseNote.trim().length > 1000)
    ) {
      return res.status(400).json({
        success: false,
        message: "Response note cannot exceed 1000 characters.",
      });
    }

    if (
      decision === "REJECT" &&
      (typeof responseNote !== "string" || !responseNote.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "A reason is required when rejecting a transfer.",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const transfer = await tx.reportTransfer.findUnique({
        where: { id },
        include: {
          report: true,
          fromDepartment: true,
          toDepartment: true,
        },
      });

      if (!transfer) return { error: "NOT_FOUND" };
      if (transfer.status !== "PENDING") {
        return { error: "ALREADY_DECIDED" };
      }

      if (
        transfer.report.departmentId !== transfer.fromDepartmentId
      ) {
        return { error: "REPORT_DEPARTMENT_CHANGED" };
      }

      if (decision === "APPROVE") {
        const destination = await tx.department.findFirst({
          where: {
            id: transfer.toDepartmentId,
            isActive: true,
          },
        });

        if (!destination) return { error: "DESTINATION_INACTIVE" };

        const updatedReport = await tx.report.update({
          where: { id: transfer.reportId },
          data: {
            departmentId: transfer.toDepartmentId,
          },
        });

        const updatedTransfer = await tx.reportTransfer.update({
          where: { id },
          data: {
            status: "ACCEPTED",
            reviewedById: req.user.id,
            reviewedAt: new Date(),
            responseNote: responseNote?.trim() || null,
          },
        });

        const publicMessage =
          `Your report has been transferred from ${transfer.fromDepartment.name} to ${transfer.toDepartment.name} for further handling.`;

        await tx.reportUpdate.create({
          data: {
            reportId: transfer.reportId,
            authorId: req.user.id,
            visibility: "PUBLIC",
            message: publicMessage,
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: req.user.id,
            action: "REPORT_TRANSFER_ACCEPTED",
            entityType: "ReportTransfer",
            entityId: id,
            details: {
              reportId: transfer.reportId,
              trackingCode: transfer.report.trackingCode,
              fromDepartment: transfer.fromDepartment.name,
              toDepartment: transfer.toDepartment.name,
              reason: transfer.reason,
              responseNote: responseNote?.trim() || null,
            },
          },
        });

        const [destinationUsers, citizen] = await Promise.all([
          tx.user.findMany({
            where: {
              role: "DEPARTMENT",
              departmentId: transfer.toDepartmentId,
              isActive: true,
            },
            select: { id: true },
          }),
          tx.user.findUnique({
            where: { id: transfer.report.citizenId },
            select: { id: true },
          }),
        ]);

        const notifications = [
          ...destinationUsers.map((user) => ({
            userId: user.id,
            title: "A report has been transferred to your department",
            message: `Report ${transfer.report.trackingCode} has been transferred from ${transfer.fromDepartment.name} to ${transfer.toDepartment.name}. Please review it.`,
            type: "REPORT_TRANSFERRED",
          })),
          {
            userId: transfer.requestedById,
            title: "Report transfer approved",
            message: `Your transfer request for report ${transfer.report.trackingCode} has been approved.`,
            type: "REPORT_TRANSFER_ACCEPTED",
          },
          ...(citizen
            ? [{
                userId: citizen.id,
                title: "Your report has been transferred",
                message: publicMessage,
                type: "STATUS_UPDATE",
              }]
            : []),
        ];

        if (notifications.length > 0) {
          await tx.notification.createMany({
            data: notifications,
          });
        }

        return {
          transfer: updatedTransfer,
          report: updatedReport,
          message: "Report transferred successfully.",
        };
      }

      const updatedTransfer = await tx.reportTransfer.update({
        where: { id },
        data: {
          status: "REJECTED",
          reviewedById: req.user.id,
          reviewedAt: new Date(),
          responseNote: responseNote.trim(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          action: "REPORT_TRANSFER_REJECTED",
          entityType: "ReportTransfer",
          entityId: id,
          details: {
            reportId: transfer.reportId,
            trackingCode: transfer.report.trackingCode,
            fromDepartment: transfer.fromDepartment.name,
            toDepartment: transfer.toDepartment.name,
            rejectionReason: responseNote.trim(),
          },
        },
      });

      await tx.notification.create({
        data: {
          userId: transfer.requestedById,
          title: "Report transfer request rejected",
          message: `The transfer request for report ${transfer.report.trackingCode} was rejected. Reason: ${responseNote.trim()}`,
          type: "REPORT_TRANSFER_REJECTED",
        },
      });

      return {
        transfer: updatedTransfer,
        message: "Transfer request rejected successfully.",
      };
    });

    if (result.error === "NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: "Transfer request not found.",
      });
    }

    if (result.error === "ALREADY_DECIDED") {
      return res.status(409).json({
        success: false,
        message: "This transfer request has already been reviewed.",
      });
    }

    if (result.error === "REPORT_DEPARTMENT_CHANGED") {
      return res.status(409).json({
        success: false,
        message: "The report's department has changed. This request is no longer valid.",
      });
    }

    if (result.error === "DESTINATION_INACTIVE") {
      return res.status(400).json({
        success: false,
        message: "The destination department is inactive.",
      });
    }

    return res.status(200).json({
      success: true,
      message: result.message,
      transfer: result.transfer,
      ...(result.report ? { report: result.report } : {}),
    });
  } catch (error) {
    console.error("Decide report transfer error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process the transfer decision.",
    });
  }
};

module.exports = {
  createTransferRequest,
  getTransferRequests,
  decideTransferRequest,
};
