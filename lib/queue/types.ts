// 队列相关类型定义

export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
export type TaskStatus = 'pending' | 'submitted' | 'generating' | 'done' | 'failed' | 'expired';

// 任务类型
export type TaskType = 'image_generation' | string; // 可扩展其他类型

// 任务批次的元数据（根据不同的 taskType 有不同的结构）
export interface JobMetadata {
  [key: string]: unknown;
}

// 任务参数（根据不同的 taskType 有不同的结构）
export interface TaskParams {
  [key: string]: unknown;
}

// 任务结果（根据不同的 taskType 有不同的结构）
export interface TaskResult {
  [key: string]: unknown;
}

export interface TaskJob {
  id: string;
  storyId: string | null;
  userId: string;
  taskType: TaskType;
  status: JobStatus;
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  metadata: JobMetadata | null;
  createdAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
}

export interface Task {
  id: string;
  jobId: string;
  taskType: TaskType;
  params: TaskParams;
  status: TaskStatus;
  result: TaskResult | null;
  errorMessage: string | null;
  requestId: string | null;
  timeElapsed: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
  processedAt: Date | null;
  completedAt: Date | null;
}

export interface JobWithTasks extends TaskJob {
  tasks: Task[];
}

export interface CreateJobParams {
  storyId?: string;
  userId: string;
  taskType: TaskType;
  metadata?: JobMetadata;
  totalTasks: number;
}

export interface CreateTaskParams {
  jobId: string;
  taskType: TaskType;
  params: TaskParams;
  metadata?: Record<string, unknown>;
}

export interface TaskProgress {
  jobId: string;
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  status: JobStatus;
  tasks: Array<{
    id: string;
    status: TaskStatus;
    progress?: number; // 0-100
  }>;
}

// 任务处理器接口
export interface TaskHandler {
  /**
   * 处理任务
   * @param task 任务对象
   * @param job 任务批次对象（用于同步等操作）
   * @returns 任务结果
   */
  process(
    task: {
      id: string;
      jobId: string;
      params: TaskParams;
      metadata?: Record<string, unknown> | null;
    },
    job: TaskJob,
  ): Promise<{
    result?: TaskResult;
    errorMessage?: string;
    requestId?: string;
    timeElapsed?: string;
  }>;
}
