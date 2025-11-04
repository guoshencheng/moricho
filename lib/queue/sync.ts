import 'server-only';

import { getStoryById, updateStory } from '@/lib/db/queries';
import {
  convertStoryboardImagesToStandard,
  extractStoryboardDetails,
  extractStoryboardImages,
  mergeStoryData,
  type StoryDataStructure,
} from '@/lib/ai/standard-data-types';
import { getJobById, getTasksByJobId, deriveJobProgress } from './db';
import type { Task } from './types';
import type { StoryboardImageResult } from '@/lib/types';

/**
 * 将队列任务结果转换为 StoryboardImageResult 格式
 */
function convertTaskToImageResult(task: Task): StoryboardImageResult | null {
  // 只处理图片生成任务
  if (task.taskType !== 'image_generation') {
    return null;
  }

  const params = task.params as {
    detailId: string;
    summaryId: string;
    prompt: string;
  };

  const result = task.result as {
    imageUrls?: string[];
    base64List?: string[];
  } | null;

  let status: StoryboardImageResult['status'] = 'pending';
  if (task.status === 'done') {
    status = 'done';
  } else if (task.status === 'failed' || task.status === 'expired') {
    status = 'error';
  } else if (task.status === 'generating' || task.status === 'submitted') {
    status = 'generating';
  }

  return {
    detailId: params.detailId,
    summaryId: params.summaryId,
    taskId: '', // 不再存储即梦的 taskId
    prompt: params.prompt,
    status,
    imageUrls: result?.imageUrls,
    base64List: result?.base64List,
    errorMessage: task.errorMessage ?? undefined,
    requestId: task.requestId ?? undefined,
    timeElapsed: task.timeElapsed ?? undefined,
    generatedAt: task.completedAt?.toISOString() || new Date().toISOString(),
  };
}

/**
 * 同步任务结果到 storyData
 * 当任务批次完成时调用此函数（仅对图片生成任务）
 */
export async function syncJobResultsToStoryData(jobId: string): Promise<void> {
  try {
    const job = await getJobById(jobId);
    if (!job) {
      console.warn(`[Sync] Job ${jobId} not found`);
      return;
    }

    // 只同步图片生成任务
    if (job.taskType !== 'image_generation') {
      return;
    }

    if (job.targetType !== 'story' || !job.targetId) {
      console.warn(
        `[Sync] Job ${jobId} has unsupported target ${job.targetType ?? 'unknown'}`,
      );
      return;
    }

    const storyId = job.targetId;
    const story = await getStoryById(storyId);
    if (!story || !story.storyData) {
      console.warn(`[Sync] Story ${storyId} not found or has no data`);
      return;
    }

    // 解析现有数据
    let parsedData: StoryDataStructure | null = null;
    try {
      const data = JSON.parse(story.storyData);
      parsedData = Array.isArray(data) ? (data as StoryDataStructure) : null;
    } catch (error) {
      console.error('[Sync] Invalid storyData JSON:', error);
      return;
    }

    // 获取现有的图片结果
    const existingImages = extractStoryboardImages(parsedData);
    const existingMap = new Map(
      existingImages.map((image) => [image.detailId, image]),
    );

    // 查询任务数据并转换为 StoryboardImageResult 格式
    const tasks = await getTasksByJobId(jobId);
    const { status } = deriveJobProgress(tasks, job.totalTasks);
    if (status !== 'completed' && status !== 'failed') {
      return;
    }

    const taskResults: StoryboardImageResult[] = tasks
      .map((task) => convertTaskToImageResult(task))
      .filter((item): item is StoryboardImageResult => item !== null);

    // 合并结果：任务结果优先，保留未在任务中的现有结果
    const mergedMap = new Map<string, StoryboardImageResult>();
    for (const image of existingImages) {
      mergedMap.set(image.detailId, image);
    }
    for (const image of taskResults) {
      mergedMap.set(image.detailId, image);
    }

    // 获取所有分镜详情，确保顺序正确
    const details = extractStoryboardDetails(parsedData);
    const orderedImages = details
      .map((detail) => mergedMap.get(detail.id))
      .filter((item): item is StoryboardImageResult => Boolean(item));

    // 转换为标准化格式并合并
    const standardImages = convertStoryboardImagesToStandard(orderedImages);
    const mergedStoryData = mergeStoryData(parsedData, standardImages);

    // 更新数据库
    await updateStory(storyId, {
      storyData: JSON.stringify(mergedStoryData),
    });

    console.log(
      `[Sync] Synced ${taskResults.length} image results to story ${storyId}`,
    );
  } catch (error) {
    console.error(`[Sync] Failed to sync job ${jobId} results:`, error);
  }
}
