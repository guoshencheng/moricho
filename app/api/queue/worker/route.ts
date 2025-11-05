import { startWorker, healthCheck } from '@/lib/queue/graphile-adapter';

/**
 * POST /api/queue/worker
 * 在 Next.js 进程中启动 Worker（开发环境使用）
 * 生产环境建议使用独立的 worker 进程（scripts/worker.ts）
 */
export async function POST() {
  try {
    const concurrency = Number.parseInt(
      process.env.QUEUE_CONCURRENCY || process.env.IMAGE_GENERATION_MAX_CONCURRENCY || '2',
      10,
    );

    await startWorker({
      concurrency,
      pollInterval: 2000,
    });

    return Response.json({
      success: true,
      message: 'Worker started',
      concurrency,
    });
  } catch (error) {
    console.error('[Queue Worker API] Failed to start worker:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500 },
    );
  }
}

/**
 * GET /api/queue/worker
 * 健康检查
 */
export async function GET() {
  try {
    const health = await healthCheck();
    return Response.json({
      success: true,
      ...health,
    });
  } catch (error) {
    console.error('[Queue Worker API] Health check failed:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500 },
    );
  }
}

