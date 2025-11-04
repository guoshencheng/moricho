import { z } from 'zod';
import { auth } from '@/app/(auth)/auth';
import { getStoryById } from '@/lib/db/queries';
import { getStoryboardsByStoryId } from '@/lib/db/storyboard-queries';
import { getBatchAssetsByTargets } from '@/lib/db/asset-queries';
import { prisma } from '@/lib/db/prisma';
import { createTaskJob, createTasks } from '@/lib/queue/db';
import { startTaskProcessor } from '@/lib/queue/task-processor';
import { initializeTaskHandlers } from '@/lib/queue/init';
import type { Storyboard } from '@/lib/types';

const requestSchema = z.object({
  regenerate: z.boolean().optional(),
  storyboardIds: z.array(z.string().min(1)).optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  scale: z.number().min(0).max(1).optional(),
});

function buildPrompt(
  storyboard: Storyboard,
  options: {
    styleName?: string;
    styleDescription?: string;
    styleKeywords?: string;
  },
) {
  const promptParts = [
    storyboard.summarySceneDescription ? `Scene overview: ${storyboard.summarySceneDescription}` : null,
    storyboard.summaryDialogue ? `Dialogue: ${storyboard.summaryDialogue}` : null,
    storyboard.detailSceneDescription ? `Detailed scene: ${storyboard.detailSceneDescription}` : null,
    storyboard.detailCameraAngle ? `Camera angle: ${storyboard.detailCameraAngle}` : null,
    storyboard.characterDescription ? `Character description: ${storyboard.characterDescription}` : null,
    storyboard.detailItemsDescription ? `Items: ${storyboard.detailItemsDescription}` : null,
    storyboard.detailVisualElements ? `Visual elements: ${storyboard.detailVisualElements}` : null,
    options.styleName ? `Overall picture book style: ${options.styleName}` : null,
    options.styleDescription ? `Style description: ${options.styleDescription}` : null,
    options.styleKeywords ? `Keywords: ${options.styleKeywords}` : null,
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

    // 1. 获取分镜列表
    const storyboards = await getStoryboardsByStoryId(storyId);
    if (storyboards.length === 0) {
      return new Response('No storyboards available for image generation', { status: 400 });
    }

    // 2. 获取已有的资源（用于判断是否需要重新生成）
    const storyboardIds = storyboards.map(sb => sb.id);
    const assetsMap = await getBatchAssetsByTargets(storyboardIds, 'storyboard');

    // 3. 筛选需要生成图片的分镜
    const targetStoryboards = storyboards.filter((storyboard) => {
      // 如果指定了特定的分镜ID，只处理这些分镜
      if (body.storyboardIds && !body.storyboardIds.includes(storyboard.id)) {
        return false;
      }

      // 如果不是重新生成模式，跳过已经完成或正在生成的分镜
      if (!body.regenerate) {
        if (storyboard.imageStatus === 'done' || storyboard.imageStatus === 'generating') {
          return false;
        }
      }

      return true;
    });

    if (targetStoryboards.length === 0) {
      return Response.json({
        success: true,
        message: 'All storyboards already have generated images. Use regenerate=true to force re-generation.',
        totalStoryboards: storyboards.length,
      });
    }

    // 4. 构建任务列表
    const tasks = targetStoryboards.map((storyboard) => {
      const prompt = buildPrompt(storyboard, {
        styleName: story.styleName || undefined,
        styleDescription: story.styleDescription || undefined,
        styleKeywords: story.styleKeywords || undefined,
      });

      return {
        storyboardId: storyboard.id,
        prompt,
        metadata: {
          width: body.width,
          height: body.height,
          scale: body.scale,
          sequence: storyboard.sequence,
        },
      };
    });

    // 5. 从环境变量读取并发配置，默认1
    const maxConcurrency = Number.parseInt(
      process.env.IMAGE_GENERATION_MAX_CONCURRENCY || '1',
      10,
    );

    // 6. 创建任务批次（Job）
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
        storyboardIds: body.storyboardIds,
        maxConcurrency,
      },
      totalTasks: tasks.length,
    });

    // 7. 批量创建任务（Tasks）
    try {
      await createTasks(
        tasks.map((task) => ({
          jobId: job.id,
          taskType: 'image_generation',
          params: {
            storyboardId: task.storyboardId,
            prompt: task.prompt,
            width: task.metadata?.width,
            height: task.metadata?.height,
            scale: task.metadata?.scale,
          },
          metadata: task.metadata,
        })),
      );
    } catch (error) {
      // 如果任务创建失败，清理已创建的 job
      console.error('[Image Generation] Failed to create tasks, cleaning up job:', error);
      try {
        await prisma.task.deleteMany({
          where: { jobId: job.id },
        });
        await prisma.taskJob.delete({
          where: { id: job.id },
        });
      } catch (cleanupError) {
        console.error('[Image Generation] Failed to cleanup job:', cleanupError);
      }
      throw error;
    }

    // 8. 确保任务处理器已启动（幂等操作）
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
    console.error('[Image Generation API] Route error:', error);
    if (error instanceof z.ZodError) {
      return new Response(error.message, { status: 400 });
    }
    return new Response('Internal Server Error', { status: 500 });
  }
}
