import { z } from 'zod';
import { auth } from '@/app/(auth)/auth';
import { getStoryById } from '@/lib/db/queries';
import { prisma } from '@/lib/db/prisma';
import {
  extractStoryboardDetails,
  extractStoryboardImages,
  extractStoryboardSummaries,
  extractStyleFromStoryData,
  type StoryDataStructure,
} from '@/lib/ai/standard-data-types';
import { createTaskJob, createTasks } from '@/lib/queue/db';
import { startTaskProcessor } from '@/lib/queue/task-processor';
import { initializeTaskHandlers } from '@/lib/queue/init';
import type { StoryboardDetail, StoryboardSummary } from '@/lib/types';

const requestSchema = z.object({
  regenerate: z.boolean().optional(),
  detailIds: z.array(z.string().min(1)).optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  scale: z.number().min(0).max(1).optional(),
});

function buildPrompt(
  detail: StoryboardDetail,
  summary: StoryboardSummary | undefined,
  options: {
    styleName?: string;
    styleDescription?: string;
    palette?: string;
    keywords?: string;
  },
) {
  const promptParts = [
    summary?.sceneDescription ? `Scene overview: ${summary.sceneDescription}` : null,
    summary?.dialogue ? `Dialogue: ${summary.dialogue}` : null,
    detail.detailedDescription ? `Detailed scene: ${detail.detailedDescription}` : null,
    detail.cameraAngle ? `Camera angle: ${detail.cameraAngle}` : null,
    detail.characterActions ? `Character actions: ${detail.characterActions}` : null,
    detail.visualElements ? `Visual elements: ${detail.visualElements}` : null,
    detail.styleNotes ? `Illustration style cues: ${detail.styleNotes}` : null,
    options.styleName ? `Overall picture book style: ${options.styleName}` : null,
    options.styleDescription ? `Style description: ${options.styleDescription}` : null,
    options.palette ? `Preferred palette: ${options.palette}` : null,
    options.keywords ? `Keywords: ${options.keywords}` : null,
  ].filter(Boolean) as string[];

  const prompt = promptParts.join('\n');
  if (prompt.length <= 800) {
    return prompt;
  }

  // 简单截断，保留关键信息
  return `${prompt.slice(0, 795)}...`;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { id: storyId } = await params;
    const story = await getStoryById(storyId);

    if (!story) {
      return new Response('Story not found', { status: 404 });
    }

    if (story.userId !== session.user.id) {
      return new Response('Forbidden', { status: 403 });
    }

    if (!story.storyData) {
      return new Response('Story data is empty', { status: 400 });
    }

    let parsedData: StoryDataStructure | null = null;
    try {
      const data = JSON.parse(story.storyData);
      parsedData = Array.isArray(data) ? (data as StoryDataStructure) : null;
    } catch (error) {
      console.error('[Jimeng API] Invalid storyData JSON:', error);
      parsedData = null;
    }

    if (!parsedData) {
      return new Response('Story data format invalid', { status: 422 });
    }

    const bodyText = await request.text();
    let rawBody: unknown = {};
    if (bodyText) {
      try {
        rawBody = JSON.parse(bodyText);
      } catch {
        return new Response('Invalid JSON body', { status: 400 });
      }
    }
    const body = requestSchema.parse(rawBody);

    const details = extractStoryboardDetails(parsedData);
    if (details.length === 0) {
      return new Response('No storyboard details available for image generation', { status: 400 });
    }

    const summaries = extractStoryboardSummaries(parsedData);
    const summaryMap = new Map(summaries.map((summary) => [summary.id, summary]));
    const style = extractStyleFromStoryData(parsedData);
    const existingImages = extractStoryboardImages(parsedData);
    const existingMap = new Map(existingImages.map((image) => [image.detailId, image]));

    const targetDetails = details.filter((detail) => {
      if (body.detailIds && !body.detailIds.includes(detail.id)) {
        return false;
      }
      if (!body.regenerate) {
        const existing = existingMap.get(detail.id);
        if (existing && (existing.status === 'done' || existing.status === 'generating')) {
          return false;
        }
      }
      return true;
    });

    if (targetDetails.length === 0) {
      return Response.json({
        success: true,
        message: 'All storyboard details already have generated images. Use regenerate=true to force re-generation.',
        results: existingImages,
      });
    }

    // 构建任务列表
    const tasks = targetDetails.map((detail) => {
      const summary = summaryMap.get(detail.summaryId);
      const prompt = buildPrompt(detail, summary, {
        styleName: style?.name,
        styleDescription: style?.description,
        palette: style?.palette,
        keywords: style?.keywords,
      });

      return {
        detailId: detail.id,
        summaryId: detail.summaryId,
        prompt,
        metadata: {
          width: body.width,
          height: body.height,
          scale: body.scale,
        },
      };
    });

    // 从环境变量读取并发配置，默认1
    const maxConcurrency = Number.parseInt(
      process.env.IMAGE_GENERATION_MAX_CONCURRENCY || '1',
      10,
    );

    // 步骤1：先创建任务批次（Job）
    const job = await createTaskJob({
      targetId: storyId,
      targetType: 'story',
      userId: session.user.id,
      taskType: 'image_generation',
      metadata: {
        width: body.width,
        height: body.height,
        scale: body.scale,
        regenerate: body.regenerate,
        detailIds: body.detailIds,
        maxConcurrency,
      },
      totalTasks: tasks.length,
    });

    // 步骤2：再批量创建任务（Tasks）- 独立的数据库操作
    try {
      await createTasks(
        tasks.map((task) => ({
          jobId: job.id,
          taskType: 'image_generation',
          params: {
            detailId: task.detailId,
            summaryId: task.summaryId,
            prompt: task.prompt,
            width: task.metadata?.width,
            height: task.metadata?.height,
            scale: task.metadata?.scale,
          },
          metadata: task.metadata,
        })),
      );
    } catch (error) {
      // 如果任务创建失败，需要清理已创建的 job 和可能的 tasks
      console.error('[Image Generation] Failed to create tasks, cleaning up job:', error);
      try {
        // 先删除可能已创建的 tasks（逻辑关联，需要手动删除）
        await prisma.task.deleteMany({
          where: { jobId: job.id },
        });
        // 再删除 job
        await prisma.taskJob.delete({
          where: { id: job.id },
        });
      } catch (cleanupError) {
        console.error('[Image Generation] Failed to cleanup job:', cleanupError);
      }
      throw error;
    }

    // 确保任务处理器已启动（幂等操作）
    initializeTaskHandlers();
    startTaskProcessor({
      maxConcurrency,
    });

    return Response.json({
      success: true,
      jobId: job.id,
      message: `Created ${tasks.length} image generation tasks`,
      totalTasks: tasks.length,
    });
  } catch (error) {
    console.error('[Jimeng API] Route error:', error);
    if (error instanceof z.ZodError) {
      return new Response(error.message, { status: 400 });
    }
    return new Response('Internal Server Error', { status: 500 });
  }
}
