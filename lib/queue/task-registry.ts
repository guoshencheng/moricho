import type { TaskHandler, TaskParams, TaskResult } from './types';

// 任务处理器注册表
const taskHandlers = new Map<string, TaskHandler>();

/**
 * 注册任务处理器
 */
export function registerTaskHandler(taskType: string, handler: TaskHandler): void {
  taskHandlers.set(taskType, handler);
  console.log(`[TaskRegistry] Registered handler for task type: ${taskType}`);
}

/**
 * 获取任务处理器
 */
export function getTaskHandler(taskType: string): TaskHandler | null {
  return taskHandlers.get(taskType) || null;
}

/**
 * 获取所有已注册的任务类型
 */
export function getRegisteredTaskTypes(): string[] {
  return Array.from(taskHandlers.keys());
}

