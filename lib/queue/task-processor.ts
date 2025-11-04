import {
  acquireNextPendingTask,
  updateTaskStatus,
  updateJobStatus,
  getJobById,
} from './db';
import { getTaskHandler } from './task-registry';
import type { TaskStatus, Task } from './types';

interface TaskProcessorConfig {
  maxConcurrency?: number; // 最大并发数，默认1
  pollInterval?: number; // 轮询间隔（毫秒），默认 3000
  taskTimeout?: number; // 任务超时时间（毫秒），默认 300000 (5分钟)
  queueCheckInterval?: number; // 检查队列间隔（毫秒），默认 2000
}

class TaskProcessor {
  private isRunning = false;
  private config: Required<TaskProcessorConfig>;
  private processingTasks = new Map<string, Promise<void>>();
  private intervalId: NodeJS.Timeout | null = null;

  constructor(config: TaskProcessorConfig = {}) {
    this.config = {
      maxConcurrency: config.maxConcurrency ?? 1,
      pollInterval: config.pollInterval ?? 3000,
      taskTimeout: config.taskTimeout ?? 300000, // 5分钟
      queueCheckInterval: config.queueCheckInterval ?? 2000,
    };
  }

  /**
   * 启动任务处理器
   */
  start(): void {
    if (this.isRunning) {
      console.log('[TaskProcessor] Already running');
      return;
    }

    this.isRunning = true;
    console.log(
      `[TaskProcessor] Started with maxConcurrency=${this.config.maxConcurrency}`,
    );

    // 立即处理一次
    this.processQueue();

    // 定期检查队列
    this.intervalId = setInterval(() => {
      this.processQueue();
    }, this.config.queueCheckInterval);
  }

  /**
   * 停止任务处理器
   */
  stop(): void {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    console.log('[TaskProcessor] Stopped');
  }

  /**
   * 处理队列
   */
  private async processQueue(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    // 如果已达到最大并发数，不再获取新任务
    if (this.processingTasks.size >= this.config.maxConcurrency) {
      return;
    }

    // 获取下一个待处理的任务
    const task = await acquireNextPendingTask();
    if (!task) {
      return;
    }

    // 启动任务处理（异步）
    const taskPromise = this.processTask(task)
      .catch((error) => {
        console.error(`[TaskProcessor] Task ${task.id} failed:`, error);
      })
      .finally(() => {
        this.processingTasks.delete(task.id);
      });

    this.processingTasks.set(task.id, taskPromise);
  }

  /**
   * 处理单个任务
   * 根据 taskType 动态调用对应的处理器
   */
  private async processTask(task: Task): Promise<void> {
    const startTime = Date.now();
    console.log(`[TaskProcessor] Processing task ${task.id} (type: ${task.taskType})`);

    // 获取任务批次信息
    const job = await getJobById(task.jobId);
    if (!job) {
      console.error(`[TaskProcessor] Job ${task.jobId} not found`);
      await updateTaskStatus(task.id, 'failed', {
        errorMessage: 'Job not found',
      });
      return;
    }

    // 获取对应的任务处理器
    const handler = getTaskHandler(task.taskType);
    if (!handler) {
      await updateTaskStatus(task.id, 'failed', {
        errorMessage: `No handler registered for task type: ${task.taskType}`,
      });
      await updateJobStatus(task.jobId);
      return;
    }

    try {
      // 调用处理器处理任务（传入 job 信息供处理器使用）
      const handlerResult = await handler.process(
        {
          id: task.id,
          jobId: task.jobId,
          params: task.params,
          metadata: task.metadata,
        },
        job,
      );

      if (handlerResult.errorMessage) {
        // 处理器返回错误
        await updateTaskStatus(task.id, 'failed', {
          errorMessage: handlerResult.errorMessage,
          requestId: handlerResult.requestId,
          timeElapsed: handlerResult.timeElapsed,
        });
      } else {
        // 任务成功完成
        await updateTaskStatus(task.id, 'done', {
          result: handlerResult.result,
          requestId: handlerResult.requestId,
          timeElapsed: handlerResult.timeElapsed,
        });
      }

      await updateJobStatus(task.jobId);

      const elapsed = Date.now() - startTime;
      console.log(
        `[TaskProcessor] Task ${task.id} completed in ${elapsed}ms`,
      );
    } catch (error) {
      console.error(`[TaskProcessor] Task ${task.id} error:`, error);
      await updateTaskStatus(task.id, 'failed', {
        errorMessage:
          error instanceof Error ? error.message : String(error),
      });
      await updateJobStatus(task.jobId);
    }
  }

  /**
   * 获取当前处理中的任务数量
   */
  getProcessingCount(): number {
    return this.processingTasks.size;
  }

  /**
   * 检查是否正在运行
   */
  getIsRunning(): boolean {
    return this.isRunning;
  }
}

// 单例实例
let processorInstance: TaskProcessor | null = null;

/**
 * 获取任务处理器单例
 */
export function getTaskProcessor(config?: TaskProcessorConfig): TaskProcessor {
  if (!processorInstance) {
    processorInstance = new TaskProcessor(config);
  }
  return processorInstance;
}

/**
 * 启动任务处理器（应该在应用启动时调用）
 */
export function startTaskProcessor(config?: TaskProcessorConfig): void {
  const processor = getTaskProcessor(config);
  processor.start();
}

/**
 * 停止任务处理器（应该在应用关闭时调用）
 */
export function stopTaskProcessor(): void {
  if (processorInstance) {
    processorInstance.stop();
  }
}
