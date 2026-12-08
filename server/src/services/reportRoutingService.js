
const { prisma } = require("../config/db");

/**
 * Assign a classified report to exactly one active department.
 *
 * No assignment is made if:
 * - The AI category does not exist or is inactive.
 * - No active routing rule exists.
 * - More than one active routing rule exists.
 * - The department has no active department staff notification recipients.
 *
 * Note: A department can still receive an assignment when it has no
 * active staff accounts. The report remains assigned to that department.
 */
const routeClassifiedReport = async ({
  reportId,
  categoryName,
  severity,
  actorId = null,
  failureReason = null,
}) => {
  return prisma.$transaction(async (tx) => {
    const report = await tx.report.findUnique({
      where: { id: reportId },
      select: {
        id: true,
        trackingCode: true,
        citizenId: true,
        status: true,
      },
    });

    if (!report) {
      throw new Error("Report not found during department routing.");
    }

    let failure = failureReason;

    let category = null;
    let routingRules = [];

    if (!failure) {
      category = await tx.issueCategory.findFirst({
        where: {
          name: {
            equals: categoryName,
            mode: "insensitive",
          },
          isActive: true,
        },
        select: {
          id: true,
          name: true,
        },
      });

      if (!category) {
        failure = `No active issue category matches the AI classification: ${categoryName}.`;
      }
    }

    if (!failure) {
      routingRules = await tx.routingRule.findMany({
        where: {
          categoryId: category.id,
          isActive: true,
          department: {
            isActive: true,
          },
        },
        include: {
          department: {
            select: {
              id: true,
              name: true,
              isActive: true,
            },
          },
        },
      });

      if (routingRules.length === 0) {
        failure = `No active department routing rule exists for ${category.name}.`;
      } else if (routingRules.length !== 1) {
        failure = `Multiple active routing rules exist for ${category.name}. Administrator configuration is required.`;
      }
    }

    // Safely handle classification or routing exceptions.
    if (failure) {
      await tx.report.update({
        where: { id: report.id },
        data: {
          status: "ROUTING_FAILED",
          categoryId: null,
          departmentId: null,
        },
      });

      if (report.status !== "ROUTING_FAILED") {
        await tx.statusHistory.create({
          data: {
            reportId: report.id,
            oldStatus: report.status,
            newStatus: "ROUTING_FAILED",
            remarks: failure.slice(0, 1000),
            changedBy: actorId,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId,
          action: "REPORT_ROUTING_FAILED",
          entityType: "Report",
          entityId: report.id,
          details: {
            reason: failure,
            suggestedCategory: categoryName || null,
          },
        },
      });

      await tx.notification.create({
        data: {
          userId: report.citizenId,
          title: "Report processing requires attention",
          message:
            "Your report was received, but automatic classification or department assignment could not be completed. It has been flagged for review.",
          type: "REPORT_ROUTING_FAILED",
        },
      });

      return {
        success: false,
        status: "ROUTING_FAILED",
        reason: failure,
      };
    }

    const department = routingRules[0].department;

    // Save the official category and department assignment.
    const assignedReport = await tx.report.update({
      where: { id: report.id },
      data: {
        categoryId: category.id,
        departmentId: department.id,
        status: "ASSIGNED",
      },
      include: {
        category: {
          select: { id: true, name: true },
        },
        department: {
          select: { id: true, name: true },
        },
      },
    });

    await tx.statusHistory.create({
      data: {
        reportId: report.id,
        oldStatus: report.status,
        newStatus: "ASSIGNED",
        remarks: `Automatically classified as ${category.name} and assigned to ${department.name}.`,
        changedBy: actorId,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId,
        action: "REPORT_AUTO_ASSIGNED",
        entityType: "Report",
        entityId: report.id,
        details: {
          categoryId: category.id,
          categoryName: category.name,
          departmentId: department.id,
          departmentName: department.name,
          severity: severity || null,
        },
      },
    });

    // Notify all active staff members belonging to this department.
    const departmentStaff = await tx.user.findMany({
      where: {
        role: "DEPARTMENT",
        isActive: true,
        departmentId: department.id,
      },
      select: {
        id: true,
      },
    });

    if (departmentStaff.length > 0) {
      await tx.notification.createMany({
        data: departmentStaff.map((staff) => ({
          userId: staff.id,
          title: "New report assigned",
          message: `A new civic issue report (${report.trackingCode}) has been assigned to ${department.name}.`,
          type: "REPORT_ASSIGNED",
        })),
      });
    }

    // Notify the citizen.
    await tx.notification.create({
      data: {
        userId: report.citizenId,
        title: "Report assigned successfully",
        message: `Your report has been classified as ${category.name} and assigned to ${department.name}.`,
        type: "REPORT_ASSIGNED",
      },
    });

    return {
      success: true,
      status: "ASSIGNED",
      report: assignedReport,
      departmentStaffNotified: departmentStaff.length,
    };
  });
};

module.exports = {
  routeClassifiedReport,
};
