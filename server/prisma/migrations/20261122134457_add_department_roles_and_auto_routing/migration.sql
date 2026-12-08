-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'REPORT_AUTO_ASSIGNED';
ALTER TYPE "AuditAction" ADD VALUE 'REPORT_ROUTING_FAILED';
ALTER TYPE "AuditAction" ADD VALUE 'REPORT_TRANSFERRED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'REPORT_ASSIGNED';
ALTER TYPE "NotificationType" ADD VALUE 'REPORT_ROUTING_FAILED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ReportStatus" ADD VALUE 'ASSIGNED';
ALTER TYPE "ReportStatus" ADD VALUE 'ROUTING_FAILED';

-- AlterEnum
ALTER TYPE "UserRole" ADD VALUE 'DEPARTMENT';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "departmentId" UUID;

-- CreateIndex
CREATE INDEX "User_departmentId_idx" ON "User"("departmentId");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
