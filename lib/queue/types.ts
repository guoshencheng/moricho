// 队列相关类型定义

export type TaskStatus = 'pending' | 'processing' | 'completed' | 'failed';

// 任务类型
export type TaskType = 'image_generation' | string; // 可扩展其他类型

// 目标类型
export type TargetType = 'storyboard' | string; // 可扩展其他类型

// 任务参数（根据不同的 taskType 有不同的结构）
export interface TaskParams {
  [key: string]: unknown;
}

// 任务结果（根据不同的 taskType 有不同的结构）
export interface TaskResult {
  [key: string]: unknown;
}

export interface Task {
  id: string;
  targetId: string;
  targetType: string;
  taskType: TaskType;
  params: TaskParams;
  status: TaskStatus;
  result: TaskResult | null;
  errorMessage: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
  processedAt: Date | null;
  completedAt: Date | null;
}

export interface CreateTaskParams {
  targetId: string;
  targetType: TargetType;
  taskType: TaskType;
  params: TaskParams;
  metadata?: Record<string, unknown>;
}

// 任务处理器接口
export interface TaskHandler {
  /**
   * 处理任务
   * @param task 任务对象
   * @returns 任务结果
   */
  process(
    task: {
      id: string;
      targetId: string;
      targetType: string;
      params: TaskParams;
      metadata?: Record<string, unknown> | null;
    },
  ): Promise<{
    result?: TaskResult;
    errorMessage?: string;
  }>;
}
