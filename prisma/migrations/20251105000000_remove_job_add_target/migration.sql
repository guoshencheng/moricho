-- DropTable
DROP TABLE "moricho_task_job";

-- AlterTable: 删除 jobId，添加 targetId 和 targetType
ALTER TABLE "moricho_task" DROP COLUMN "job_id";
ALTER TABLE "moricho_task" DROP COLUMN "request_id";
ALTER TABLE "moricho_task" DROP COLUMN "time_elapsed";
ALTER TABLE "moricho_task" ADD COLUMN "target_id" TEXT NOT NULL DEFAULT '';
ALTER TABLE "moricho_task" ADD COLUMN "target_type" TEXT NOT NULL DEFAULT '';
ALTER TABLE "moricho_task" ALTER COLUMN "status" SET DEFAULT 'pending';

-- DropIndex: 删除旧索引
DROP INDEX IF EXISTS "moricho_task_job_id_idx";

-- CreateIndex: 创建新索引
CREATE INDEX "moricho_task_target_type_target_id_idx" ON "moricho_task"("target_type", "target_id");
