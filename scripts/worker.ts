import 'dotenv/config';

import { startWorker, stopWorker } from '@/lib/queue/bull-adapter';

async function main(): Promise<void> {
  const concurrency = Number.parseInt(
    process.env.IMAGE_GENERATION_MAX_CONCURRENCY ?? '1',
    10,
  );

  console.log('[Worker] Starting Bull worker', { concurrency });

  const queue = await startWorker({ concurrency });

  try {
    await queue.isReady();
    console.log('[Worker] Bull queue connection ready');
  } catch (error) {
    console.error('[Worker] Queue failed to become ready', error);
    throw error;
  }

  let shuttingDown = false;
  const shutdown = async (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Worker] Received ${signal}, shutting down...`);

    try {
      await stopWorker();
      console.log('[Worker] Shutdown complete');
      process.exit(0);
    } catch (err) {
      console.error('[Worker] Shutdown encountered error', err);
      process.exit(1);
    }
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  process.on('uncaughtException', (error) => {
    console.error('[Worker] Uncaught exception', error);
    shutdown('SIGTERM');
  });
  process.on('unhandledRejection', (reason) => {
    console.error('[Worker] Unhandled rejection', reason);
    shutdown('SIGTERM');
  });

  console.log('[Worker] Worker is running');
}

main().catch((error) => {
  console.error('[Worker] Failed to start', error);
  process.exit(1);
});
