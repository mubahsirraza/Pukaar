-- CreateEnum
CREATE TYPE "ReportPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "UpdateVisibility" AS ENUM ('PUBLIC', 'INTERNAL');

-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ResolutionReviewStatus" AS ENUM ('CONFIRMED', 'REOPEN_REQUESTED', 'REOPEN_APPROVED', 'REOPEN_REJECTED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'REPORT_TRANSFER_REQUESTED';
ALTER TYPE "AuditAction" ADD VALUE 'REPORT_TRANSFER_ACCEPTED';
ALTER TYPE "AuditAction" ADD VALUE 'REPORT_TRANSFER_REJECTED';
ALTER TYPE "AuditAction" ADD VALUE 'REPORT_UPDATE_CREATED';
ALTER TYPE "AuditAction" ADD VALUE 'REPORT_RESOLUTION_SUBMITTED';
ALTER TYPE "AuditAction" ADD VALUE 'REPORT_REOPEN_REQUESTED';
ALTER TYPE "AuditAction" ADD VALUE 'REPORT_REOPENED';
ALTER TYPE "AuditAction" ADD VALUE 'REPORT_RESOLUTION_CONFIRMED';
ALTER TYPE "AuditAction" ADD VALUE 'REPORT_PRIORITY_CHANGED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'REPORT_TRANSFER_REQUESTED';
ALTER TYPE "NotificationType" ADD VALUE 'REPORT_TRANSFERRED';
ALTER TYPE "NotificationType" ADD VALUE 'REPORT_TRANSFER_ACCEPTED';
ALTER TYPE "NotificationType" ADD VALUE 'REPORT_TRANSFER_REJECTED';
ALTER TYPE "NotificationType" ADD VALUE 'REPORT_PROGRESS_UPDATE';
ALTER TYPE "NotificationType" ADD VALUE 'REPORT_REOPEN_REQUESTED';
ALTER TYPE "NotificationType" ADD VALUE 'REPORT_REOPENED';
ALTER TYPE "NotificationType" ADD VALUE 'REPORT_RESOLUTION_CONFIRMED';

-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "dueAt" TIMESTAMP(3),
ADD COLUMN     "priority" "ReportPriority" NOT NULL DEFAULT 'NORMAL',
ADD COLUMN     "resolutionEvidenceUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "resolutionNotes" TEXT,
ADD COLUMN     "resolutionSubmittedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ReportUpdate" (
    "id" UUID NOT NULL,
    "reportId" UUID NOT NULL,
    "authorId" UUID,
    "visibility" "UpdateVisibility" NOT NULL DEFAULT 'PUBLIC',
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportUpdate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportTransfer" (
    "id" UUID NOT NULL,
    "reportId" UUID NOT NULL,
    "fromDepartmentId" UUID NOT NULL,
    "toDepartmentId" UUID NOT NULL,
    "requestedById" UUID NOT NULL,
    "reviewedById" UUID,
    "reason" TEXT NOT NULL,
    "responseNote" TEXT,
    "status" "TransferStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "ReportTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResolutionReview" (
    "id" UUID NOT NULL,
    "reportId" UUID NOT NULL,
    "citizenId" UUID NOT NULL,
    "status" "ResolutionReviewStatus" NOT NULL,
    "message" TEXT,
    "reviewedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "ResolutionReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReportUpdate_reportId_createdAt_idx" ON "ReportUpdate"("reportId", "createdAt");

-- CreateIndex
CREATE INDEX "ReportUpdate_authorId_idx" ON "ReportUpdate"("authorId");

-- CreateIndex
CREATE INDEX "ReportUpdate_visibility_idx" ON "ReportUpdate"("visibility");

-- CreateIndex
CREATE INDEX "ReportTransfer_reportId_createdAt_idx" ON "ReportTransfer"("reportId", "createdAt");

-- CreateIndex
CREATE INDEX "ReportTransfer_fromDepartmentId_idx" ON "ReportTransfer"("fromDepartmentId");

-- CreateIndex
CREATE INDEX "ReportTransfer_toDepartmentId_idx" ON "ReportTransfer"("toDepartmentId");

-- CreateIndex
CREATE INDEX "ReportTransfer_status_idx" ON "ReportTransfer"("status");

-- CreateIndex
CREATE INDEX "ReportTransfer_requestedById_idx" ON "ReportTransfer"("requestedById");

-- CreateIndex
CREATE INDEX "ResolutionReview_reportId_createdAt_idx" ON "ResolutionReview"("reportId", "createdAt");

-- CreateIndex
CREATE INDEX "ResolutionReview_citizenId_idx" ON "ResolutionReview"("citizenId");

-- CreateIndex
CREATE INDEX "ResolutionReview_status_idx" ON "ResolutionReview"("status");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "Notification_createdAt_idx" ON "Notification"("createdAt");

-- CreateIndex
CREATE INDEX "Report_priority_idx" ON "Report"("priority");

-- CreateIndex
CREATE INDEX "Report_dueAt_idx" ON "Report"("dueAt");

-- CreateIndex
CREATE INDEX "User_isSuperAdmin_idx" ON "User"("isSuperAdmin");

-- AddForeignKey
ALTER TABLE "ReportUpdate" ADD CONSTRAINT "ReportUpdate_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportUpdate" ADD CONSTRAINT "ReportUpdate_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportTransfer" ADD CONSTRAINT "ReportTransfer_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportTransfer" ADD CONSTRAINT "ReportTransfer_fromDepartmentId_fkey" FOREIGN KEY ("fromDepartmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportTransfer" ADD CONSTRAINT "ReportTransfer_toDepartmentId_fkey" FOREIGN KEY ("toDepartmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportTransfer" ADD CONSTRAINT "ReportTransfer_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportTransfer" ADD CONSTRAINT "ReportTransfer_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResolutionReview" ADD CONSTRAINT "ResolutionReview_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResolutionReview" ADD CONSTRAINT "ResolutionReview_citizenId_fkey" FOREIGN KEY ("citizenId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResolutionReview" ADD CONSTRAINT "ResolutionReview_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
