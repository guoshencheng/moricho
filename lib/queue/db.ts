import '@/lib/server-only';

import { prisma } from '@/lib/db/prisma';
import { generateUUID } from '@/lib/string-utils';
import type {
  CreateTaskParams,
  Task,
  TaskStatus,
  TaskType,
} from './types';

/**
 * 创建单个任务
 */
export async function createTask(
  params: CreateTaskParams,
): Promise<Task> {
  const taskId = generateUUID();
  const paramsJson = JSON.stringify(params.params);
  const metadataJson = params.metadata ? JSON.stringify(params.metadata) : null;

  const task = await prisma.task.create({
    data: {
      id: taskId,
      targetId: params.targetId,
      targetType: params.targetType,
      taskType: params.taskType,
      params: paramsJson,
      status: 'pending',
      metadata: metadataJson,
    },
  });

  return {
    id: task.id,
    targetId: task.targetId,
    targetType: task.targetType,
    taskType: task.taskType as TaskType,
    params: JSON.parse(task.params),
    status: task.status as TaskStatus,
    result: task.result ? JSON.parse(task.result) : null,
    errorMessage: task.errorMessage,
    metadata: task.metadata ? JSON.parse(task.metadata) : null,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    processedAt: task.processedAt,
    completedAt: task.completedAt,
  };
}

/**
 * 根据 ID 获取任务
 */
export async function getTaskById(taskId: string): Promise<Task | null> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
  });

  if (!task) return null;

  return {
    id: task.id,
    targetId: task.targetId,
    targetType: task.targetType,
    taskType: task.taskType as TaskType,
    params: JSON.parse(task.params),
    status: task.status as TaskStatus,
    result: task.result ? JSON.parse(task.result) : null,
    errorMessage: task.errorMessage,
    metadata: task.metadata ? JSON.parse(task.metadata) : null,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    processedAt: task.processedAt,
    completedAt: task.completedAt,
  };
}

/**
 * 根据目标查询任务列表
 */
export async function getTasksByTarget(
  targetType: string,
  targetId: string,
  limit = 50,
): Promise<Task[]> {
  const tasks = await prisma.task.findMany({
    where: {
      targetType,
      targetId,
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });

  return tasks.map((task) => ({
    id: task.id,
    targetId: task.targetId,
    targetType: task.targetType,
    taskType: task.taskType as TaskType,
    params: JSON.parse(task.params),
    status: task.status as TaskStatus,
    result: task.result ? JSON.parse(task.result) : null,
    errorMessage: task.errorMessage,
    metadata: task.metadata ? JSON.parse(task.metadata) : null,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    processedAt: task.processedAt,
    completedAt: task.completedAt,
  }));
}

/**
 * 获取下一个待处理的任务
 * 使用条件更新确保原子性，避免多实例重复处理
 */
export async function acquireNextPendingTask(): Promise<Task | null> {
  // 先查找一个 pending 状态的任务
  const task = await prisma.task.findFirst({
    where: { status: 'pending' },
    orderBy: { createdAt: 'asc' },
  });

  if (!task) {
    return null;
  }

  // 使用条件更新原子性地获取任务
  // 只有当状态仍然是 'pending' 时才更新，避免多个实例同时处理同一个任务
  const updated = await prisma.task.updateMany({
    where: {
      id: task.id,
      status: 'pending', // 关键：只有状态仍然是 pending 才能更新
    },
    data: {
      status: 'processing',
      processedAt: new Date(),
    },
  });

  // 如果更新影响的行数为 0，说明任务已被其他实例获取
  if (updated.count === 0) {
    return null;
  }

  // 重新查询获取更新后的完整数据
  const updatedTask = await prisma.task.findUnique({
    where: { id: task.id },
  });

  if (!updatedTask) {
    return null;
  }

  return {
    id: updatedTask.id,
    targetId: updatedTask.targetId,
    targetType: updatedTask.targetType,
    taskType: updatedTask.taskType as TaskType,
    params: JSON.parse(updatedTask.params),
    status: 'processing' as TaskStatus,
    result: updatedTask.result ? JSON.parse(updatedTask.result) : null,
    errorMessage: updatedTask.errorMessage,
    metadata: updatedTask.metadata ? JSON.parse(updatedTask.metadata) : null,
    createdAt: updatedTask.createdAt,
    updatedAt: updatedTask.updatedAt,
    processedAt: updatedTask.processedAt,
    completedAt: updatedTask.completedAt,
  };
}

/**
 * 更新任务状态
 */
export async function updateTaskStatus(
  taskId: string,
  status: TaskStatus,
  data?: {
    result?: Record<string, unknown>;
    errorMessage?: string;
  },
): Promise<void> {
  const updateData: {
    status: string;
    result?: string;
    errorMessage?: string;
    completedAt?: Date;
  } = {
    status,
  };

  if (data) {
    if (data.result) updateData.result = JSON.stringify(data.result);
    if (data.errorMessage) updateData.errorMessage = data.errorMessage;
  }

  // 如果是完成状态，记录完成时间
  if (status === 'completed' || status === 'failed') {
    updateData.completedAt = new Date();
  }

  await prisma.task.update({
    where: { id: taskId },
    data: updateData,
  });
}

/**
 * 统计待处理任务数量
 */
export async function getPendingTaskCount(): Promise<number> {
  return await prisma.task.count({
    where: { status: 'pending' },
  });
}
