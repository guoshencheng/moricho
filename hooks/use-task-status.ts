import { useState, useEffect, useCallback, useRef } from 'react';
import { client } from '@/lib/client-request';

export type TaskStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface TaskStatusResponse {
  id: string;
  targetId: string;
  targetType: string;
  taskType: string;
  status: TaskStatus;
  result?: Record<string, unknown> | null;
  errorMessage?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  processedAt?: string | null;
  completedAt?: string | null;
}

export interface UseTaskStatusOptions {
  taskId: string | null;
  enabled?: boolean;
  interval?: number; // 轮询间隔（毫秒），默认 2000
  onComplete?: (task: TaskStatusResponse) => void;
  onError?: (error: Error) => void;
}

export function useTaskStatus({
  taskId,
  enabled = true,
  interval = 2000,
  onComplete,
  onError,
}: UseTaskStatusOptions) {
  const [task, setTask] = useState<TaskStatusResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const intervalIdRef = useRef<NodeJS.Timeout | null>(null);
  const onCompleteRef = useRef(onComplete);
  const onErrorRef = useRef(onError);

  // 保持回调函数引用最新
  useEffect(() => {
    onCompleteRef.current = onComplete;
    onErrorRef.current = onError;
  }, [onComplete, onError]);

  const fetchTaskStatus = useCallback(async () => {
    if (!taskId) return;

    try {
      setIsLoading(true);
      setError(null);

      const response = await client.get(`/tasks/${taskId}`);
      const taskData = response.data as TaskStatusResponse;
      setTask(taskData);

      // 如果任务完成或失败，停止轮询并触发回调
      if (taskData.status === 'completed' || taskData.status === 'failed') {
        if (intervalIdRef.current) {
          clearInterval(intervalIdRef.current);
          intervalIdRef.current = null;
        }

        if (onCompleteRef.current) {
          onCompleteRef.current(taskData);
        }
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);

      if (onErrorRef.current) {
        onErrorRef.current(error);
      }

      // 错误时也停止轮询
      if (intervalIdRef.current) {
        clearInterval(intervalIdRef.current);
        intervalIdRef.current = null;
      }
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    if (!enabled || !taskId) {
      // 清理定时器
      if (intervalIdRef.current) {
        clearInterval(intervalIdRef.current);
        intervalIdRef.current = null;
      }
      return;
    }

    // 立即执行一次查询
    fetchTaskStatus();

    // 设置定时轮询
    intervalIdRef.current = setInterval(() => {
      fetchTaskStatus();
    }, interval);

    // 清理函数
    return () => {
      if (intervalIdRef.current) {
        clearInterval(intervalIdRef.current);
        intervalIdRef.current = null;
      }
    };
  }, [taskId, enabled, interval, fetchTaskStatus]);

  const isCompleted = task?.status === 'completed';
  const isFailed = task?.status === 'failed';
  const isProcessing = task?.status === 'processing';
  const isPending = task?.status === 'pending';

  return {
    task,
    isLoading,
    error,
    isCompleted,
    isFailed,
    isProcessing,
    isPending,
    refetch: fetchTaskStatus,
  };
}

