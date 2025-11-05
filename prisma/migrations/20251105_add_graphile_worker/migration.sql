-- CreateTable
-- Graphile Worker 表放在 public schema 中，使用 graphile_worker_ 前缀避免命名冲突
CREATE TABLE IF NOT EXISTS "public"."graphile_worker_jobs" (
    "id" BIGSERIAL NOT NULL,
    "job_queue_id" BIGINT,
    "task_identifier" VARCHAR(128) NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "priority" INTEGER NOT NULL DEFAULT 0,
    "run_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "max_attempts" INTEGER NOT NULL DEFAULT 25,
    "last_error" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "key" VARCHAR(512),
    "locked_at" TIMESTAMPTZ,
    "locked_by" VARCHAR(128),
    "revision" INTEGER NOT NULL DEFAULT 0,
    "flags" JSONB,

    CONSTRAINT "graphile_worker_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "public"."graphile_worker_job_queues" (
    "id" BIGSERIAL NOT NULL,
    "queue_name" VARCHAR(128) NOT NULL,
    "job_count" INTEGER NOT NULL DEFAULT 0,
    "locked_at" TIMESTAMPTZ,
    "locked_by" VARCHAR(128),

    CONSTRAINT "graphile_worker_job_queues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "public"."graphile_worker_known_crontabs" (
    "identifier" VARCHAR(128) NOT NULL,
    "known_since" TIMESTAMPTZ NOT NULL,
    "last_execution" TIMESTAMPTZ,

    CONSTRAINT "graphile_worker_known_crontabs_pkey" PRIMARY KEY ("identifier")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "public"."graphile_worker_migrations" (
    "id" SERIAL NOT NULL,
    "ts" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "breaking" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "graphile_worker_migrations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "jobs_priority_run_at_id_idx" ON "public"."graphile_worker_jobs"("priority" ASC, "run_at" ASC, "id" ASC);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "jobs_task_identifier_idx" ON "public"."graphile_worker_jobs"("task_identifier");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "jobs_locked_at_idx" ON "public"."graphile_worker_jobs"("locked_at");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "graphile_worker_job_queues_queue_name_key" ON "public"."graphile_worker_job_queues"("queue_name");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "job_queues_queue_name_idx" ON "public"."graphile_worker_job_queues"("queue_name");

-- 添加触发器：自动更新 updated_at
CREATE OR REPLACE FUNCTION "public".graphile_worker_update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'update_jobs_updated_at' 
        AND tgrelid = 'public.graphile_worker_jobs'::regclass
    ) THEN
        CREATE TRIGGER update_jobs_updated_at 
        BEFORE UPDATE ON "public"."graphile_worker_jobs"
        FOR EACH ROW EXECUTE FUNCTION "public".graphile_worker_update_updated_at();
    END IF;
END$$;

-- 插入初始迁移记录
INSERT INTO "public"."graphile_worker_migrations" (id, ts, breaking)
VALUES (1, CURRENT_TIMESTAMP, false)
ON CONFLICT (id) DO NOTHING;

-- 说明：Graphile Worker 表已成功创建
-- 这些表将被 Graphile Worker 用于管理任务队列

