import 'server-only';

import { run, quickAddJob, makeWorkerUtils, type WorkerUtils } from 'graphile-worker';
import type { TaskOptions, Runner } from 'graphile-worker';

/**
 * Graphile Worker 适配器
 * 提供统一的队列接口，底层使用 Graphile Worker
 */

let workerRunner: Runner | null = null;
let workerUtils: WorkerUtils | null = null;

/**
 * 获取 PostgreSQL 连接字符串
 * 优先使用 PSQL_URL，如果不存在则使用 DATABASE_URL（向后兼容）
 */
function getDatabaseUrl(): string {
  const url = process.env.PSQL_URL || process.env.DATABASE_URL;
  if (!url) {
    throw new Error('PSQL_URL or DATABASE_URL environment variable is not set');
  }
  return url;
}

/**
 * 获取或创建 WorkerUtils 实例
 * 用于添加任务到队列
 */
export async function getWorkerUtils(): Promise<WorkerUtils> {
  if (!workerUtils) {
    workerUtils = await makeWorkerUtils({
      connectionString: getDatabaseUrl(),
    });
  }
  return workerUtils;
}

/**
 * 添加任务到队列
 * @param taskIdentifier 任务类型标识符（例如：'image_generation'）
 * @param payload 任务参数
 * @param options 任务选项（优先级、延迟等）
 */
export async function addJob<T = Record<string, unknown>>(
  taskIdentifier: string,
  payload: T,
  options?: TaskOptions,
): Promise<{ id: string }> {
  const utils = await getWorkerUtils();
  
  const job = await utils.addJob(taskIdentifier, payload, options);
  
  return { id: String(job.id) };
}

/**
 * 快速添加任务（使用连接池，更高性能）
 * 适合在 API 路由中使用
 */
export async function quickAddJobWrapper<T = Record<string, unknown>>(
  taskIdentifier: string,
  payload: T,
  options?: TaskOptions,
): Promise<void> {
  await quickAddJob(
    { connectionString: getDatabaseUrl() },
    taskIdentifier,
    payload,
    options,
  );
}

/**
 * 启动 Worker 实例
 * 应该在独立的进程或服务中运行
 */
export async function startWorker(options?: {
  concurrency?: number;
  pollInterval?: number;
  taskDirectory?: string;
}): Promise<Runner> {
  if (workerRunner) {
    console.log('[GraphileWorker] Worker already running');
    return workerRunner;
  }

  const {
    concurrency = 1,
    pollInterval = 2000,
    taskDirectory = './lib/queue/tasks',
  } = options || {};

  console.log('[GraphileWorker] Starting worker...', {
    concurrency,
    pollInterval,
    taskDirectory,
  });

  workerRunner = await run({
    connectionString: getDatabaseUrl(),
    concurrency,
    pollInterval,
    taskDirectory,
    
    // 任务列表（也可以用 taskDirectory 自动加载）
    taskList: {
      // 将在 tasks/ 目录中定义具体的 task
    },
  });

  console.log('[GraphileWorker] Worker started successfully');

  return workerRunner;
}

/**
 * 停止 Worker
 */
export async function stopWorker(): Promise<void> {
  if (workerRunner) {
    await workerRunner.stop();
    workerRunner = null;
    console.log('[GraphileWorker] Worker stopped');
  }

  if (workerUtils) {
    await workerUtils.release();
    workerUtils = null;
    console.log('[GraphileWorker] WorkerUtils released');
  }
}

/**
 * 健康检查
 */
export async function healthCheck(): Promise<{
  isRunning: boolean;
  hasUtils: boolean;
}> {
  return {
    isRunning: workerRunner !== null,
    hasUtils: workerUtils !== null,
  };
}

