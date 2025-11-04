import { z } from 'zod';
import { auth } from '@/app/(auth)/auth';
import { getStoryById } from '@/lib/db/queries';
import { getStoryboardsByStoryId } from '@/lib/db/storyboard-queries';
import { createTask } from '@/lib/queue/db';
import { startTaskProcessor } from '@/lib/queue/task-processor';
import { initializeTaskHandlers } from '@/lib/queue/init';
import type { Storyboard } from '@/lib/types';

const requestSchema = z.object({
  regenerate: z.boolean().optional(),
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
  console.log('prompt', prompt);
  if (prompt.length <= 800) {
    return prompt;
  }

  // 简单截断，保留关键信息
  return `${prompt.slice(0, 795)}...`;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; storyboardId: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { id: storyId, storyboardId } = await params;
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

    // 获取所有分镜，找到目标分镜
    const storyboards = await getStoryboardsByStoryId(storyId);
    const storyboard = storyboards.find((sb) => sb.id === storyboardId);

    if (!storyboard) {
      return new Response('Storyboard not found', { status: 404 });
    }

    // 检查是否需要生成（如果不是重新生成模式，且状态为 done 或 generating，则跳过）
    if (!body.regenerate) {
      if (storyboard.imageStatus === 'done' || storyboard.imageStatus === 'generating') {
        return Response.json({
          success: false,
          message: `Storyboard already ${storyboard.imageStatus}. Use regenerate=true to force re-generation.`,
        });
      }
    }

    // 构建 prompt
    const prompt = buildPrompt(storyboard, {
      styleName: story.styleName || undefined,
      styleDescription: story.styleDescription || undefined,
      styleKeywords: story.styleKeywords || undefined,
    });

    // 创建任务
    const task = await createTask({
      targetId: storyboardId,
      targetType: 'storyboard',
      taskType: 'image_generation',
      params: {
        prompt,
        width: body.width,
        height: body.height,
        scale: body.scale,
      },
      metadata: {
        storyId,
        sequence: storyboard.sequence,
        regenerate: body.regenerate,
      },
    });

    // 确保任务处理器已启动
    initializeTaskHandlers();
    startTaskProcessor({
      maxConcurrency: Number.parseInt(
        process.env.IMAGE_GENERATION_MAX_CONCURRENCY || '1',
        10,
      ),
    });

    return Response.json({
      success: true,
      taskId: task.id,
      message: 'Image generation task created',
    });
  } catch (error) {
    console.error('[Single Image Generation API] Route error:', error);
    if (error instanceof z.ZodError) {
      return new Response(error.message, { status: 400 });
    }
    return new Response('Internal Server Error', { status: 500 });
  }
}

