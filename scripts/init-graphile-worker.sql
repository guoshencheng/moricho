-- Graphile Worker 初始化脚本
-- 注意：Graphile Worker 会在首次运行时自动创建表结构
-- 这个脚本仅作为参考，通常不需要手动执行

-- 如果需要手动初始化，可以使用：
-- psql $DATABASE_URL < scripts/init-graphile-worker.sql

-- 或者使用 Graphile Worker CLI：
-- npx graphile-worker --connection "$DATABASE_URL" --schema-only

-- Graphile Worker 会创建以下 schema 和表：
-- CREATE SCHEMA IF NOT EXISTS graphile_worker;
-- 
-- 主要表：
-- - graphile_worker.jobs (任务队列)
-- - graphile_worker.job_queues (队列管理)
-- - graphile_worker.known_crontabs (定时任务)
-- - graphile_worker.migrations (迁移历史)

-- 这个文件主要用于文档目的
-- 实际使用时，只需运行 worker 即可自动初始化

\echo '========================================';
\echo 'Graphile Worker 初始化';
\echo '========================================';
\echo '';
\echo '建议：让 Graphile Worker 自动初始化';
\echo '方法：直接运行 pnpm worker';
\echo '';
\echo '如果需要手动初始化：';
\echo 'npx graphile-worker --connection "$DATABASE_URL" --schema-only';
\echo '';

