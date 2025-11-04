import 'server-only';

import { prisma } from '@/lib/db/prisma';
import { generateUUID } from '@/lib/string-utils';
import type {
  CreateJobParams,
  CreateTaskParams,
  TaskJob,
  Task,
  JobWithTasks,
  JobStatus,
  TaskStatus,
  TaskType,
} from './types';

/**
 * 创建任务批次（不包含任务）
 */
export async function createTaskJob(
  params: CreateJobParams,
): Promise<TaskJob> {
  const jobId = generateUUID();
  const metadataJson = params.metadata ? JSON.stringify(params.metadata) : null;

  const job = await prisma.taskJob.create({
    data: {
      id: jobId,
      targetId: params.targetId || null,
      targetType: params.targetType || null,
      userId: params.userId,
      taskType: params.taskType,
      totalTasks: params.totalTasks,
      metadata: metadataJson,
    },
  });

  return {
    id: job.id,
    targetId: job.targetId,
    targetType: job.targetType,
    userId: job.userId,
    taskType: job.taskType as TaskType,
    totalTasks: job.totalTasks,
    metadata: job.metadata ? JSON.parse(job.metadata) : null,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };
}

/**
 * 批量创建任务
 */
export async function createTasks(
  tasks: CreateTaskParams[],
): Promise<void> {
  if (tasks.length === 0) {
    return;
  }

  await prisma.task.createMany({
    data: tasks.map((task) => ({
      id: generateUUID(),
      jobId: task.jobId,
      taskType: task.taskType,
      params: JSON.stringify(task.params),
      status: 'pending',
      metadata: task.metadata ? JSON.stringify(task.metadata) : null,
    })),
  });
}

/**
 * 获取任务批次（不包含任务数据，按需查询）
 */
export async function getJobById(jobId: string): Promise<TaskJob | null> {
  const job = await prisma.taskJob.findUnique({
    where: { id: jobId },
  });

  if (!job) return null;

  return {
    id: job.id,
    targetId: job.targetId,
    targetType: job.targetType,
    userId: job.userId,
    taskType: job.taskType as TaskType,
    totalTasks: job.totalTasks,
    metadata: job.metadata ? JSON.parse(job.metadata) : null,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };
}

/**
 * 获取任务批次的所有任务
 */
export async function getTasksByJobId(jobId: string): Promise<Task[]> {
  const tasks = await prisma.task.findMany({
    where: { jobId },
    orderBy: { createdAt: 'asc' },
  });

  return tasks.map((task) => ({
    id: task.id,
    jobId: task.jobId,
    taskType: task.taskType as TaskType,
    params: JSON.parse(task.params),
    status: task.status as TaskStatus,
    result: task.result ? JSON.parse(task.result) : null,
    errorMessage: task.errorMessage,
    requestId: task.requestId,
    timeElapsed: task.timeElapsed,
    metadata: task.metadata ? JSON.parse(task.metadata) : null,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    processedAt: task.processedAt,
    completedAt: task.completedAt,
  }));
}

/**
 * 获取任务批次（包含所有任务）- 仅在需要完整数据时使用
 */
export async function getJobWithTasks(jobId: string): Promise<JobWithTasks | null> {
  const job = await getJobById(jobId);
  if (!job) return null;

  const tasks = await getTasksByJobId(jobId);

  return {
    ...job,
    tasks,
  };
}

/**
 * 按关联对象查询任务批次
 */
export async function getJobsByTarget(
  targetType: string,
  targetId: string,
  limit = 50,
): Promise<TaskJob[]> {
  const jobs = await prisma.taskJob.findMany({
    where: {
      targetId,
      targetType,
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });

  return jobs.map((job) => ({
    id: job.id,
    targetId: job.targetId,
    targetType: job.targetType,
    userId: job.userId,
    taskType: job.taskType as TaskType,
    totalTasks: job.totalTasks,
    metadata: job.metadata ? JSON.parse(job.metadata) : null,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  }));
}

/**
 * 获取用户的所有任务批次
 */
export async function getJobsByUserId(
  userId: string,
  limit = 50,
): Promise<TaskJob[]> {
  const jobs = await prisma.taskJob.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });

  return jobs.map((job) => ({
    id: job.id,
    targetId: job.targetId,
    targetType: job.targetType,
    userId: job.userId,
    taskType: job.taskType as TaskType,
    totalTasks: job.totalTasks,
    metadata: job.metadata ? JSON.parse(job.metadata) : null,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  }));
}

/**
 * 根据任务列表推导任务批次的进度信息
 */
export function deriveJobProgress(
  tasks: Task[],
  totalTasks: number,
): {
  status: JobStatus;
  completedTasks: number;
  failedTasks: number;
  completedAt: Date | null;
} {
  const effectiveTotal = totalTasks > 0 ? totalTasks : tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'done').length;
  const failedTasks = tasks.filter((t) =>
    ['failed', 'expired'].includes(t.status),
  ).length;
  const processingTasks = tasks.filter((t) =>
    ['submitted', 'generating'].includes(t.status),
  ).length;

  let status: JobStatus = 'pending';

  if (effectiveTotal === 0) {
    status = 'pending';
  } else if (completedTasks + failedTasks >= effectiveTotal) {
    status = failedTasks === effectiveTotal && completedTasks === 0 ? 'failed' : 'completed';
  } else if (processingTasks > 0 || completedTasks > 0 || failedTasks > 0) {
    status = 'processing';
  }

  let completedAt: Date | null = null;
  if (status === 'completed' || status === 'failed') {
    const completedTimestamps = tasks
      .map((t) => t.completedAt)
      .filter((value): value is Date => Boolean(value));
    if (completedTimestamps.length > 0) {
      completedAt = new Date(
        Math.max(...completedTimestamps.map((date) => date.getTime())),
      );
    }
  }

  return { status, completedTasks, failedTasks, completedAt };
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
      status: 'submitted',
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
    jobId: updatedTask.jobId,
    taskType: updatedTask.taskType as TaskType,
    params: JSON.parse(updatedTask.params),
    status: 'submitted' as TaskStatus,
    result: updatedTask.result ? JSON.parse(updatedTask.result) : null,
    errorMessage: updatedTask.errorMessage,
    requestId: updatedTask.requestId,
    timeElapsed: updatedTask.timeElapsed,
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
    requestId?: string;
    timeElapsed?: string;
  },
): Promise<void> {
  const updateData: {
    status: string;
    result?: string;
    errorMessage?: string;
    requestId?: string;
    timeElapsed?: string;
    completedAt?: Date;
  } = {
    status,
  };

  if (data) {
    if (data.result) updateData.result = JSON.stringify(data.result);
    if (data.errorMessage) updateData.errorMessage = data.errorMessage;
    if (data.requestId) updateData.requestId = data.requestId;
    if (data.timeElapsed) updateData.timeElapsed = data.timeElapsed;
  }

  // 如果是完成状态，记录完成时间
  if (status === 'done' || status === 'failed' || status === 'expired') {
    updateData.completedAt = new Date();
  }

  await prisma.task.update({
    where: { id: taskId },
    data: updateData,
  });
}

/**
 * 更新任务批次状态（根据任务完成情况自动更新）
 * 使用逻辑关联，手动查询关联的 tasks
 */
