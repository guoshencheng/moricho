import { auth } from '@/app/(auth)/auth';
import { getJobsByTarget, getJobsByUserId, getTasksByJobId, deriveJobProgress } from '@/lib/queue/db';

/**
 * GET /api/queue/jobs?targetType=story&targetId=xxx 查询指定目标的任务批次
 * 兼容旧的 ?storyId=xxx
 */
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const storyId = searchParams.get('storyId');
    const targetTypeParam = searchParams.get('targetType');
    const targetIdParam = searchParams.get('targetId');
    const limit = Number.parseInt(searchParams.get('limit') || '50', 10);

    let jobs;
    const targetType = targetTypeParam ?? (storyId ? 'story' : null);
    const targetId = targetIdParam ?? storyId;

    if (targetType && targetId) {
      jobs = await getJobsByTarget(targetType, targetId, limit);
    } else {
      jobs = await getJobsByUserId(session.user.id, limit);
    }

    const jobsWithProgress = await Promise.all(
      jobs.map(async (job) => {
        const tasks = await getTasksByJobId(job.id);
        const progress = deriveJobProgress(tasks, job.totalTasks);
        return { ...job, ...progress };
      }),
    );

    return Response.json({ jobs: jobsWithProgress });
  } catch (error) {
    console.error('[Queue API] Failed to get jobs:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}
