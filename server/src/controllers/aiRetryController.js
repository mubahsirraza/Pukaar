
const { prisma } = require("../config/db");
const { classifyIssue } = require("../services/aiClassificationService");
const {
  routeClassifiedReport,
} = require("../services/reportRoutingService");

const isValidUUID = (value) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );

// POST /api/admin/reports/:id/retry-ai
const retryAIClassification = async (req, res) => {
  const reportId = req.params.id;

  try {
    if (!isValidUUID(reportId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid report ID.",
      });
    }

    const report = await prisma.report.findUnique({
      where: { id: reportId },
      include: {
        aiAnalyses: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Report not found.",
      });
    }

    const latestAnalysis = report.aiAnalyses[0];

    if (!latestAnalysis || latestAnalysis.status !== "FAILED") {
      return res.status(409).json({
        success: false,
        message:
          "Only reports with a failed latest AI analysis can be retried.",
      });
    }

    if (report.status !== "ROUTING_FAILED") {
      return res.status(409).json({
        success: false,
        message:
          "Only reports in the routing exception state are eligible for AI retry.",
      });
    }

    if (!report.imageUrl || !report.description) {
      return res.status(400).json({
        success: false,
        message: "Report image or description is missing.",
      });
    }

    const pendingAnalysis = await prisma.aIAnalysis.create({
      data: {
        reportId: report.id,
        suggestedCategory: "Pending classification",
        suggestedSeverity: "LOW",
        confidence: 0,
        rationale: "AI retry is in progress.",
        status: "PENDING",
        modelName: "gemini-3.5-flash-lite",
      },
    });

    let result;

    try {
      result = await classifyIssue({
        imageUrl: report.imageUrl,
        description: report.description,
      });
    } catch (aiError) {
      console.error("AI retry failed:", aiError);

      await prisma.aIAnalysis.update({
        where: { id: pendingAnalysis.id },
        data: {
          status: "FAILED",
          rationale: `Retry failed: ${aiError.message}`.slice(0, 1000),
        },
      });

      return res.status(502).json({
        success: false,
        message:
          "AI classification retry failed. The report remains in the exception state.",
        reportId: report.id,
        analysisId: pendingAnalysis.id,
      });
    }

    // Save successful Gemini analysis before attempting routing.
    const completedAnalysis = await prisma.aIAnalysis.update({
      where: { id: pendingAnalysis.id },
      data: {
        suggestedCategory: result.suggestedCategory,
        suggestedSeverity: result.suggestedSeverity,
        confidence: result.confidence,
        rationale: result.rationale,
        modelName: result.modelName,
        status: "COMPLETED",
      },
    });

    let routingResult;

    try {
      routingResult = await routeClassifiedReport({
        reportId: report.id,
        categoryName: result.suggestedCategory,
        severity: result.suggestedSeverity,
        actorId: req.user.id,
      });
    } catch (routingError) {
      console.error("AI retry routing error:", routingError);

      return res.status(500).json({
        success: false,
        message:
          "AI classification succeeded, but automatic department routing encountered a system error. The AI result has been preserved.",
        reportId: report.id,
        analysisId: completedAnalysis.id,
      });
    }

    return res.status(200).json({
      success: true,
      message: routingResult.success
        ? "AI classification retried successfully and the report was automatically assigned."
        : "AI classification succeeded, but department routing still requires administrator attention.",
      reportId: report.id,
      analysis: completedAnalysis,
      assignment: {
        status: routingResult.status,
        department: routingResult.report?.department || null,
        departmentStaffNotified:
          routingResult.departmentStaffNotified || 0,
        reason: routingResult.success
          ? null
          : routingResult.reason,
      },
    });
  } catch (error) {
    console.error("AI retry controller error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retry AI classification.",
    });
  }
};

module.exports = {
  retryAIClassification,
};
