
const crypto = require("crypto");
const { prisma } = require("../config/db");
const uploadToCloudinary = require("../utils/uploadToCloudinary");
const cloudinary = require("../config/cloudinary");
const { classifyIssue } = require("../services/aiClassificationService");
const {
  routeClassifiedReport,
} = require("../services/reportRoutingService");

const isValidImage = (buffer) => {
  if (!buffer || buffer.length < 12) return false;

  const isJPEG =
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;

  const isPNG = buffer.subarray(0, 8).equals(
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  );

  const isWEBP =
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP";

  return isJPEG || isPNG || isWEBP;
};

const generateTrackingCode = () => {
  return `PUK-${Date.now()}-${crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;
};

const createReport = async (req, res) => {
  let uploadedImage = null;
  let reportSaved = false;

  try {
    const {
      description,
      latitude,
      longitude,
      locationAddress,
    } = req.body;

    if (
      typeof description !== "string" ||
      !description.trim() ||
      description.trim().length > 2000
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Description is required and must not exceed 2000 characters.",
      });
    }

    const lat = Number(latitude);
    const lng = Number(longitude);

    if (
      latitude === undefined ||
      longitude === undefined ||
      latitude === "" ||
      longitude === "" ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid GPS coordinates.",
      });
    }

    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        success: false,
        message: "Please upload an issue photograph.",
      });
    }

    if (!isValidImage(req.file.buffer)) {
      return res.status(400).json({
        success: false,
        message:
          "The uploaded file is not a valid JPG, PNG, or WEBP image.",
      });
    }

    uploadedImage = await uploadToCloudinary(req.file.buffer);

    const trackingCode = generateTrackingCode();

    const report = await prisma.$transaction(async (tx) => {
      const newReport = await tx.report.create({
        data: {
          trackingCode,
          description: description.trim(),
          imageUrl: uploadedImage.url,
          latitude: lat,
          longitude: lng,
          locationAddress:
            typeof locationAddress === "string"
              ? locationAddress.trim().slice(0, 300) || null
              : null,
          status: "AI_PROCESSING",
          citizenId: req.user.id,
        },
      });

      await tx.statusHistory.create({
        data: {
          reportId: newReport.id,
          oldStatus: null,
          newStatus: "SUBMITTED",
          remarks: "Report submitted successfully.",
          changedBy: req.user.id,
        },
      });

      await tx.statusHistory.create({
        data: {
          reportId: newReport.id,
          oldStatus: "SUBMITTED",
          newStatus: "AI_PROCESSING",
          remarks: "AI classification has started.",
          changedBy: null,
        },
      });

      const aiAnalysis = await tx.aIAnalysis.create({
        data: {
          reportId: newReport.id,
          suggestedCategory: "Pending classification",
          suggestedSeverity: "LOW",
          confidence: 0,
          rationale: "AI analysis is pending.",
          status: "PENDING",
        },
      });

      return {
        ...newReport,
        aiAnalysisId: aiAnalysis.id,
      };
    });

    reportSaved = true;

    let aiResult = null;
    let routingResult = null;
    let aiFailed = false;

    // Step 1: Run Gemini. Only Gemini errors mark the AI analysis FAILED.
    try {
      aiResult = await classifyIssue({
        imageUrl: report.imageUrl,
        description: report.description,
      });
    } catch (aiError) {
      aiFailed = true;

      console.error(
        "AI classification failed:",
        aiError.status || "",
        aiError.message
      );

      await prisma.aIAnalysis.update({
        where: { id: report.aiAnalysisId },
        data: {
          status: "FAILED",
          rationale:
            "AI classification failed. The report requires exception review.",
        },
      });

      // AI failure is also an assignment failure.
      routingResult = await routeClassifiedReport({
        reportId: report.id,
        failureReason:
          "AI classification failed. Manual exception handling is required.",
      });
    }

    // Step 2: Save successful Gemini output independently.
    // This ensures a subsequent routing/database error does not
    // incorrectly turn a successful AI analysis into FAILED.
    if (aiResult) {
      await prisma.aIAnalysis.update({
        where: { id: report.aiAnalysisId },
        data: {
          suggestedCategory: aiResult.suggestedCategory,
          suggestedSeverity: aiResult.suggestedSeverity,
          confidence: aiResult.confidence,
          rationale: aiResult.rationale,
          modelName: aiResult.modelName,
          status: "COMPLETED",
        },
      });

      // Step 3: Match the AI classification to an active department.
      try {
        routingResult = await routeClassifiedReport({
          reportId: report.id,
          categoryName: aiResult.suggestedCategory,
          severity: aiResult.suggestedSeverity,
        });
      } catch (routingError) {
        console.error(
          "Automatic department routing failed:",
          routingError
        );

        // Best-effort exception handling.
        // Do not change the successfully completed AI analysis.
        try {
          await prisma.$transaction(async (tx) => {
            const currentReport = await tx.report.findUnique({
              where: { id: report.id },
              select: { status: true },
            });

            if (!currentReport) return;

            await tx.report.update({
              where: { id: report.id },
              data: {
                status: "ROUTING_FAILED",
                categoryId: null,
                departmentId: null,
              },
            });

            if (currentReport.status !== "ROUTING_FAILED") {
              await tx.statusHistory.create({
                data: {
                  reportId: report.id,
                  oldStatus: currentReport.status,
                  newStatus: "ROUTING_FAILED",
                  remarks:
                    "AI classification completed, but automatic department routing encountered a system error.",
                  changedBy: null,
                },
              });
            }

            await tx.auditLog.create({
              data: {
                action: "REPORT_ROUTING_FAILED",
                entityType: "Report",
                entityId: report.id,
                details: {
                  reason: "ROUTING_SYSTEM_ERROR",
                  error: routingError.message,
                  suggestedCategory: aiResult.suggestedCategory,
                },
              },
            });

            await tx.notification.create({
              data: {
                userId: report.citizenId,
                title: "Report processing requires attention",
                message:
                  "Your report was received and classified, but automatic department assignment encountered a system error.",
                type: "REPORT_ROUTING_FAILED",
              },
            });
          });

          routingResult = {
            success: false,
            status: "ROUTING_FAILED",
            reason: "Automatic department routing encountered a system error.",
          };
        } catch (recoveryError) {
          console.error(
            "Routing exception recovery failed:",
            recoveryError
          );

          return res.status(500).json({
            success: false,
            message:
              "AI classification completed, but report routing could not be saved. Please contact the administrator.",
            reportId: report.id,
          });
        }
      }
    }

    const assigned = routingResult?.success === true;

    return res.status(201).json({
      success: true,
      message: assigned
        ? "Your report was classified and automatically assigned to the responsible department."
        : aiFailed
          ? "Your report was submitted, but AI classification failed. It has been flagged for exception review."
          : "Your report was classified, but automatic department assignment could not be completed. It has been flagged for exception review.",

      report: {
        id: report.id,
        trackingCode: report.trackingCode,
        description: report.description,
        imageUrl: report.imageUrl,
        latitude: report.latitude,
        longitude: report.longitude,
        locationAddress: report.locationAddress,
        status: routingResult?.status || "ROUTING_FAILED",
        createdAt: report.createdAt,
        category: routingResult?.report?.category || null,
        department: routingResult?.report?.department || null,
      },

      aiAnalysis: aiResult
        ? {
            suggestedCategory: aiResult.suggestedCategory,
            suggestedSeverity: aiResult.suggestedSeverity,
            confidence: aiResult.confidence,
            rationale: aiResult.rationale,
            status: "COMPLETED",
          }
        : {
            status: "FAILED",
            message: "AI classification requires exception review.",
          },

      assignment: {
        status: routingResult?.status || "ROUTING_FAILED",
        departmentStaffNotified:
          routingResult?.departmentStaffNotified || 0,
        reason: routingResult?.success
          ? null
          : routingResult?.reason || null,
      },
    });
  } catch (error) {
    console.error("Report submission error:", error);

    if (!reportSaved && uploadedImage?.publicId) {
      try {
        await cloudinary.uploader.destroy(uploadedImage.publicId);
      } catch (cleanupError) {
        console.error(
          "Cloudinary cleanup error:",
          cleanupError.message
        );
      }
    }

    return res.status(500).json({
      success: false,
      message: reportSaved
        ? "Your report was saved, but processing encountered an error. Please contact the administrator."
        : "Report submission failed. Please try again.",
    });
  }
};

// Get all reports submitted by the logged-in citizen.
const getMyReports = async (req, res) => {
  try {
    const reports = await prisma.report.findMany({
      where: {
        citizenId: req.user.id,
      },
      include: {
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
          orderBy: {
            createdAt: "desc",
          },
          take: 1,
          select: {
            suggestedCategory: true,
            suggestedSeverity: true,
            confidence: true,
            rationale: true,
            status: true,
            modelName: true,
            createdAt: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const enrichedReports = reports.map((report) => {
      const latestAI = report.aiAnalyses[0] || null;
      const hasOfficialAssignment =
        Boolean(report.categoryId) && Boolean(report.departmentId);

      return {
        ...report,
        aiAnalyses: undefined,
        classificationSource: latestAI?.status === "COMPLETED"
          ? "AI_CLASSIFIED"
          : latestAI?.status === "FAILED"
            ? "AI_FAILED"
            : "PENDING",
        classificationVerified: false,
        departmentAssignmentStatus: hasOfficialAssignment
          ? "ASSIGNED"
          : report.status === "ROUTING_FAILED"
            ? "ROUTING_FAILED"
            : "NOT_ASSIGNED",
        aiAnalysis: latestAI,
      };
    });

    return res.status(200).json({
      success: true,
      count: enrichedReports.length,
      reports: enrichedReports,
    });
  } catch (error) {
    console.error("Fetch citizen reports error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve your reports.",
    });
  }
};

// Get details and status history of one citizen-owned report.
const getReportById = async (req, res) => {
  try {
    const { id } = req.params;

    const report = await prisma.report.findFirst({
      where: {
        id,
        citizenId: req.user.id,
      },
      include: {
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
          orderBy: {
            createdAt: "desc",
          },
          take: 1,
        },
        statusHistory: {
          select: {
            oldStatus: true,
            newStatus: true,
            remarks: true,
            createdAt: true,
          },
          orderBy: {
            createdAt: "asc",
          },
        },
      },
    });

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Report not found.",
      });
    }

    return res.status(200).json({
      success: true,
      report,
    });
  } catch (error) {
    console.error("Fetch report details error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve report details.",
    });
  }
};

module.exports = {
  createReport,
  getMyReports,
  getReportById,
};
