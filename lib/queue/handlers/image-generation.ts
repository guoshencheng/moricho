import { submitTask, waitForDone } from '@/lib/ai/jimeng';
import type { TaskHandler, TaskParams, TaskResult } from '../types';
import { createAsset } from '@/lib/db/asset-queries';
import { updateStoryboardImageStatus } from '@/lib/db/storyboard-queries';

/**
 * 图片生成任务处理器
 * 处理即梦图片生成任务
 */
export const imageGenerationHandler: TaskHandler = {
  async process(task, job) {
    const params = task.params as {
      storyboardId: string;
      prompt: string;
      width?: number;
      height?: number;
      scale?: number;
    };

    if (!params.prompt || !params.storyboardId) {
      return {
        errorMessage: 'Missing required parameters: prompt and storyboardId',
      };
    }

    const { storyboardId } = params;

    try {
      // 更新分镜状态为生成中
      await updateStoryboardImageStatus(storyboardId, 'generating');

      // 1. 提交任务到即梦 API
      const submitResp = await submitTask({
        prompt: params.prompt,
        width: params.width,
        height: params.height,
        scale: params.scale,
      });

      if (submitResp.code !== 10000 || !submitResp.data?.task_id) {
        await updateStoryboardImageStatus(
          storyboardId,
          'error',
          submitResp.message || 'Failed to submit task'
        );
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

      if (pollResp.code !== 10000 || !pollResp.data) {
        await updateStoryboardImageStatus(
          storyboardId,
          'error',
          pollResp.message || 'Failed to get result'
        );
        return {
          errorMessage: pollResp.message || 'Failed to get result',
          requestId: pollResp.request_id,
          timeElapsed: pollResp.time_elapsed,
        };
      }

      const jimengStatus = pollResp.data.status;
      if (jimengStatus !== 'done') {
        await updateStoryboardImageStatus(
          storyboardId,
          'error',
          `Task status: ${jimengStatus}`
        );
        return {
          errorMessage: `Task status: ${jimengStatus}`,
          requestId: pollResp.request_id,
          timeElapsed: pollResp.time_elapsed,
        };
      }

      // 3. 任务成功完成，创建 Asset 记录
      const imageUrl = pollResp.data.image_urls?.[0] || pollResp.data.binary_data_base64?.[0];
      
      if (imageUrl) {
        await createAsset(
          storyboardId,
          'storyboard',
          imageUrl,
          {
            width: params.width,
            height: params.height,
            jimengTaskId,
            timeElapsed: pollResp.time_elapsed,
          }
        );
      }

      // 4. 更新分镜状态为完成
      await updateStoryboardImageStatus(storyboardId, 'done');

      const result: TaskResult = {
        imageUrls: pollResp.data.image_urls ?? undefined,
        base64List: pollResp.data.binary_data_base64 ?? undefined,
      };

      console.log(`[Image Generation] Storyboard ${storyboardId} image generated successfully`);

      return {
        result,
        requestId: pollResp.request_id,
        timeElapsed: pollResp.time_elapsed,
      };
    } catch (error) {
      console.error(`[Image Generation] Error processing storyboard ${storyboardId}:`, error);
      await updateStoryboardImageStatus(
        storyboardId,
        'error',
        error instanceof Error ? error.message : 'Unknown error'
      );
      return {
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  },
};
