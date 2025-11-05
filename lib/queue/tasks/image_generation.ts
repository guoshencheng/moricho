import { submitTask, waitForDone } from '@/lib/ai/jimeng';
import { createAsset } from '@/lib/db/asset-queries';
import { updateStoryboardImageStatus } from '@/lib/db/storyboard-queries';
import type { Job } from 'bull';

/**
 * 图片生成任务的 Payload 类型
 */
export interface ImageGenerationPayload {
  storyboardId: string;
  prompt: string;
  width?: number;
  height?: number;
  scale?: number;
  metadata?: {
    storyId?: string;
    sequence?: number;
    regenerate?: boolean;
  };
}

/**
 * 使用 Bull 处理图片生成任务
 */
export async function processImageGenerationJob(
  job: Job<ImageGenerationPayload>,
): Promise<void> {
  const { storyboardId, prompt, width, height, scale } = job.data;

  if (!prompt || !storyboardId) {
    throw new Error('Missing required parameters: prompt and storyboardId');
  }

  await job.log?.(`Processing image generation for storyboard ${storyboardId}`);
  console.log(`[BullQueue] Processing image generation for storyboard ${storyboardId}`);

  try {
    // 更新分镜状态为生成中
    await updateStoryboardImageStatus(storyboardId, 'generating');

    // 1. 提交任务到即梦 API
    const submitResp = await submitTask({
      prompt,
      width,
      height,
      scale,
    });

    if (submitResp.code !== 10000 || !submitResp.data?.task_id) {
      await updateStoryboardImageStatus(
        storyboardId,
        'error',
        submitResp.message || 'Failed to submit task'
      );
      throw new Error(submitResp.message || 'Failed to submit task');
    }

    const jimengTaskId = submitResp.data.task_id;
    await job.log?.(`Jimeng task ${jimengTaskId} submitted for storyboard ${storyboardId}`);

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
      throw new Error(pollResp.message || 'Failed to get result');
    }

    const jimengStatus = pollResp.data.status;
    if (jimengStatus !== 'done') {
      await updateStoryboardImageStatus(storyboardId, 'error', `Task status: ${jimengStatus}`);
      throw new Error(`Task status: ${jimengStatus}`);
    }

    // 3. 任务成功完成，创建 Asset 记录
    const imageUrl =
      pollResp.data.image_urls?.[0] || pollResp.data.binary_data_base64?.[0];

    if (imageUrl) {
      await createAsset(storyboardId, 'storyboard', imageUrl, {
        width,
        height,
        jimengTaskId,
        timeElapsed: pollResp.time_elapsed,
      });
    }

    // 4. 更新分镜状态为完成
    await updateStoryboardImageStatus(storyboardId, 'done');

    await job.log?.(
      `Image generation completed for storyboard ${storyboardId} in ${pollResp.time_elapsed}ms`,
    );
    console.log(
      `[BullQueue] Image generation completed for storyboard ${storyboardId} in ${pollResp.time_elapsed}ms`,
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await job.log?.(
      `Image generation failed for storyboard ${storyboardId}: ${errorMessage}`,
    );
    console.error(
      `[BullQueue] Image generation failed for storyboard ${storyboardId}: ${errorMessage}`,
    );

    await updateStoryboardImageStatus(
      storyboardId,
      'error',
      errorMessage,
    );

    throw error;
  }
}
