import { auth } from '@/app/(auth)/auth';
import { getJobById, getTasksByJobId, deriveJobProgress } from '@/lib/queue/db';
import type { TaskProgress } from '@/lib/queue/types';

/**
 * GET /api/queue/jobs/[jobId]
 * 查询单个任务批次的状态
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ jobId: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { jobId } = await params;
    const job = await getJobById(jobId);

    if (!job) {
      return new Response('Job not found', { status: 404 });
    }

    if (job.userId !== session.user.id) {
      return new Response('Forbidden', { status: 403 });
    }

    // 查询任务数据
    const tasks = await getTasksByJobId(jobId);

    const { status, completedTasks, failedTasks } = deriveJobProgress(
      tasks,
      job.totalTasks,
    );

    const progress: TaskProgress = {
      jobId: job.id,
      totalTasks: job.totalTasks,
      completedTasks,
      failedTasks,
      status,
      tasks: tasks.map((task) => {
        let progress: number | undefined;
        if (task.status === 'done') {
          progress = 100;
        } else if (task.status === 'generating') {
          progress = 50; // 估算进度
        } else if (task.status === 'submitted') {
          progress = 25;
        } else if (task.status === 'pending') {
          progress = 0;
        } else {
          progress = undefined;
        }

        return {
          id: task.id,
          status: task.status,
          progress,
        };
      }),
    };

    return Response.json(progress);
  } catch (error) {
    console.error('[Queue API] Failed to get job:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}
