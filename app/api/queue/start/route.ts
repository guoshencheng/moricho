import { startTaskProcessor } from '@/lib/queue/task-processor';
import { initializeTaskHandlers } from '@/lib/queue/init';

/**
 * POST /api/queue/start
 * 启动任务处理器（幂等操作）
 * 可以在应用启动时调用，或者在第一次创建任务时自动调用
 */
export async function POST() {
  try {
    // 初始化任务处理器注册表
    initializeTaskHandlers();

    // 从环境变量读取配置，默认并发数为1
    const maxConcurrency = Number.parseInt(
      process.env.IMAGE_GENERATION_MAX_CONCURRENCY || '1',
      10,
    );

    startTaskProcessor({
      maxConcurrency,
    });

    return Response.json({
      success: true,
      message: 'Task processor started',
      maxConcurrency,
    });
  } catch (error) {
    console.error('[Queue Start] Failed to start processor:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}

