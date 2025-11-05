#!/usr/bin/env tsx
/**
 * Graphile Worker 启动脚本
 * 用于启动独立的队列处理器
 * 
 * 使用方式：
 * pnpm worker
 * 或
 * tsx scripts/worker.ts
 */

import { startWorker, stopWorker } from '../lib/queue/graphile-adapter';
import path from 'node:path';

async function main() {
  console.log('========================================');
  console.log('  Moricho Queue Worker');
  console.log('========================================');
  console.log('');

  // 从环境变量读取配置
  const concurrency = Number.parseInt(
    process.env.QUEUE_CONCURRENCY || process.env.IMAGE_GENERATION_MAX_CONCURRENCY || '2',
    10,
  );
  const pollInterval = Number.parseInt(process.env.QUEUE_POLL_INTERVAL || '2000', 10);

  console.log('Configuration:');
  console.log(`  - Concurrency: ${concurrency}`);
  console.log(`  - Poll Interval: ${pollInterval}ms`);
  console.log(`  - Database: ${process.env.DATABASE_URL ? '✓ Configured' : '✗ Missing'}`);
  console.log('');

  if (!process.env.DATABASE_URL) {
    console.error('Error: DATABASE_URL environment variable is not set');
    process.exit(1);
  }

  try {
    // 启动 worker
    const runner = await startWorker({
      concurrency,
      pollInterval,
      taskDirectory: path.join(__dirname, '../lib/queue/tasks'),
    });

    console.log('Worker started successfully!');
    console.log('Press Ctrl+C to stop the worker');
    console.log('');

    // 优雅关闭
    const gracefulShutdown = async (signal: string) => {
      console.log('');
      console.log(`Received ${signal}, shutting down gracefully...`);
      await stopWorker();
      console.log('Worker stopped. Goodbye!');
      process.exit(0);
    };

    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

    // 保持进程运行
    await runner.promise;
  } catch (error) {
    console.error('Failed to start worker:', error);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('Unhandled error:', error);
  process.exit(1);
});

