import { auth } from '@/app/(auth)/auth';
import { getTaskById } from '@/lib/queue/db';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { taskId } = await params;
    const task = await getTaskById(taskId);

    if (!task) {
      return new Response('Task not found', { status: 404 });
    }

    return Response.json({
      id: task.id,
      targetId: task.targetId,
      targetType: task.targetType,
      taskType: task.taskType,
      status: task.status,
      result: task.result,
      errorMessage: task.errorMessage,
      metadata: task.metadata,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      processedAt: task.processedAt,
      completedAt: task.completedAt,
    });
  } catch (error) {
    console.error('[Task Status API] Route error:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}

