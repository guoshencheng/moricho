import 'server-only';

import { prisma } from '@/lib/db/prisma';

/**
 * 旧任务表查询工具
 * 用于查询历史任务记录（使用旧队列系统创建的任务）
 * 
 * 注意：新任务全部通过 Graphile Worker 处理
 * 这个文件仅用于查询历史数据
 */

export interface LegacyTask {
  id: string;
  targetId: string;
  targetType: string;
  taskType: string;
  status: string;
  errorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
  processedAt: Date | null;
  completedAt: Date | null;
}

/**
 * 查询旧任务历史
 */
export async function getLegacyTasks(
  options?: {
    targetType?: string;
    targetId?: string;
    status?: string;
    limit?: number;
  },
): Promise<LegacyTask[]> {
  const { targetType, targetId, status, limit = 50 } = options || {};

  const where: {
    targetType?: string;
    targetId?: string;
    status?: string;
  } = {};

  if (targetType) where.targetType = targetType;
  if (targetId) where.targetId = targetId;
  if (status) where.status = status;

  const tasks = await prisma.task.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      targetId: true,
      targetType: true,
      taskType: true,
      status: true,
      errorMessage: true,
      createdAt: true,
      updatedAt: true,
      processedAt: true,
      completedAt: true,
    },
  });

  return tasks;
}

/**
 * 获取旧任务统计
 */
export async function getLegacyTaskStats(): Promise<{
  total: number;
  pending: number;
  processing: number;
  completed: number;
  failed: number;
}> {
  const [total, pending, processing, completed, failed] = await Promise.all([
    prisma.task.count(),
    prisma.task.count({ where: { status: 'pending' } }),
    prisma.task.count({ where: { status: 'processing' } }),
    prisma.task.count({ where: { status: 'completed' } }),
    prisma.task.count({ where: { status: 'failed' } }),
  ]);

  return { total, pending, processing, completed, failed };
}

/**
 * 清理旧的已完成任务（可选）
 */
export async function cleanupLegacyCompletedTasks(
  daysOld: number = 30,
): Promise<number> {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysOld);

  const result = await prisma.task.deleteMany({
    where: {
      status: 'completed',
      completedAt: {
        lt: cutoffDate,
      },
    },
  });

  return result.count;
}

