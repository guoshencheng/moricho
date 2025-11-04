import { auth } from '@/app/(auth)/auth';
import { getJobsByStoryId, getJobsByUserId } from '@/lib/queue/db';

/**
 * GET /api/queue/jobs?storyId=xxx 或 /api/queue/jobs
 * 查询任务批次列表
 */
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const storyId = searchParams.get('storyId');
    const limit = Number.parseInt(searchParams.get('limit') || '50', 10);

    let jobs;
    if (storyId) {
      jobs = await getJobsByStoryId(storyId, limit);
    } else {
      jobs = await getJobsByUserId(session.user.id, limit);
    }

    return Response.json({ jobs });
  } catch (error) {
    console.error('[Queue API] Failed to get jobs:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}

