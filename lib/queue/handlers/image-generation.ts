import { submitTask, waitForDone } from '@/lib/ai/jimeng';
import type { TaskHandler, TaskParams, TaskResult, TaskJob } from '../types';
import { getJobById, updateJobStatus } from '../db';
import { syncJobResultsToStoryData } from '../sync';

/**
 * 图片生成任务处理器
 * 处理即梦图片生成任务
 */
export const imageGenerationHandler: TaskHandler = {
  async process(task, job) {
    const params = task.params as {
      prompt: string;
      width?: number;
      height?: number;
      scale?: number;
    };

    if (!params.prompt) {
      return {
        errorMessage: 'Missing required parameter: prompt',
      };
    }

    // 1. 提交任务到即梦 API
    const submitResp = await submitTask({
      prompt: params.prompt,
      width: params.width,
      height: params.height,
      scale: params.scale,
    });

    if (submitResp.code !== 10000 || !submitResp.data?.task_id) {
      return {
        errorMessage: submitResp.message || 'Failed to submit task',
      };
    }

    const jimengTaskId = submitResp.data.task_id;

    // 2. 轮询等待任务完成
    const pollResp = await waitForDone(jimengTaskId, {
      intervalMs: 3000,
      timeoutMs: 300000, // 5分钟
      withUrl: true,
    });
    console.log(pollResp)

    if (pollResp.code !== 10000 || !pollResp.data) {
      return {
        errorMessage: pollResp.message || 'Failed to get result',
        requestId: pollResp.request_id,
        timeElapsed: pollResp.time_elapsed,
      };
    }

    const jimengStatus = pollResp.data.status;
    if (jimengStatus !== 'done') {
      return {
        errorMessage: `Task status: ${jimengStatus}`,
        requestId: pollResp.request_id,
        timeElapsed: pollResp.time_elapsed,
      };
    }

    // 任务成功完成
    const result: TaskResult = {
      imageUrls: pollResp.data.image_urls ?? undefined,
      base64List: pollResp.data.binary_data_base64 ?? undefined,
    };

    // 3. 检查任务批次是否完成，如果完成则同步到 storyData
    // 注意：这里需要重新查询 job，因为状态可能已经更新
    await updateJobStatus(job.id);
    const updatedJob = await getJobById(job.id);
    if (
      updatedJob &&
      (updatedJob.status === 'completed' || updatedJob.status === 'failed')
    ) {
      await syncJobResultsToStoryData(updatedJob.id);
    }

    return {
      result,
      requestId: pollResp.request_id,
      timeElapsed: pollResp.time_elapsed,
    };
  },
};

