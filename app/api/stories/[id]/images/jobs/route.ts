import { auth } from '@/app/(auth)/auth';
import { getStoryById } from '@/lib/db/queries';
import { getJobsByStoryId } from '@/lib/queue/db';

/**
 * GET /api/stories/[id]/images/jobs
 * 查询故事的最新图片生成任务
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { id: storyId } = await params;
    
    // 验证故事所有权
    const story = await getStoryById(storyId);
    if (!story) {
      return new Response('Story not found', { status: 404 });
    }
    if (story.userId !== session.user.id) {
      return new Response('Forbidden', { status: 403 });
    }

    const jobs = await getJobsByStoryId(storyId, 10); // 获取最新的10个任务

    // 返回最新的未完成的图片生成任务（如果有）
    const latestJob = jobs.find(
      (job) =>
        job.taskType === 'image_generation' &&
        (job.status === 'pending' || job.status === 'processing'),
    ) || jobs.find((job) => job.taskType === 'image_generation') || null;

    return Response.json({ job: latestJob });
  } catch (error) {
    console.error('[Queue API] Failed to get latest job for story:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}

