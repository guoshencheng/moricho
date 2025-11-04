'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import client from '@/lib/client-request';
import type { TaskProgress } from '@/lib/queue/types';

interface UseTaskProgressOptions {
  jobId: string | null;
  enabled?: boolean;
  interval?: number; // 轮询间隔（毫秒），默认 2000
  onComplete?: (progress: TaskProgress) => void;
  onError?: (error: Error) => void;
}

export function useTaskProgress({
  jobId,
  enabled = true,
  interval = 2000,
  onComplete,
  onError,
}: UseTaskProgressOptions) {
  const [progress, setProgress] = useState<TaskProgress | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isPollingRef = useRef(false);

  const fetchProgress = useCallback(async () => {
    if (!jobId || isPollingRef.current) return;

    isPollingRef.current = true;
    setIsLoading(true);
    setError(null);

    try {
      const response = await client.get(`/queue/jobs/${jobId}`);
      const data = response.data as TaskProgress;
      setProgress(data);

      // 如果任务完成，停止轮询并调用回调
      if (data.status === 'completed' || data.status === 'failed') {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        onComplete?.(data);
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);
      onError?.(error);
      // 出错时也停止轮询
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    } finally {
      setIsLoading(false);
      isPollingRef.current = false;
    }
  }, [jobId, onComplete, onError]);

  useEffect(() => {
    if (!jobId || !enabled) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // 如果任务已完成，不启动轮询
    if (progress && (progress.status === 'completed' || progress.status === 'failed')) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // 立即获取一次
    fetchProgress();

    // 设置轮询
    intervalRef.current = setInterval(() => {
      fetchProgress();
    }, interval);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [jobId, enabled, interval, fetchProgress]);

  const isCompleted = progress?.status === 'completed' || progress?.status === 'failed';
  const isProcessing = progress?.status === 'processing';
  const progressPercentage =
    progress && progress.totalTasks > 0
      ? Math.round(
          ((progress.completedTasks + progress.failedTasks) /
            progress.totalTasks) *
            100,
        )
      : 0;

  return {
    progress,
    isLoading,
    error,
    isCompleted,
    isProcessing,
    progressPercentage,
    refetch: fetchProgress,
  };
}

