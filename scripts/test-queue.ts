#!/usr/bin/env tsx
/**
 * 队列系统测试脚本
 * 用于验证 Graphile Worker 是否正常工作
 * 
 * 使用方式：
 * tsx scripts/test-queue.ts
 */

import { quickAddJobWrapper, getWorkerUtils } from '../lib/queue/graphile-adapter';
import type { ImageGenerationPayload } from '../lib/queue/tasks/image_generation';

async function testQueue() {
  console.log('========================================');
  console.log('  Queue System Test');
  console.log('========================================');
  console.log('');

  try {
    // 1. 检查数据库连接
    console.log('1. Checking database connection...');
    const utils = await getWorkerUtils();
    console.log('   ✓ Database connected');
    console.log('');

    // 2. 添加测试任务
    console.log('2. Adding test job to queue...');
    const payload: ImageGenerationPayload = {
      storyboardId: 'test-' + Date.now(),
      prompt: 'Test image generation task',
      width: 1024,
      height: 768,
      metadata: {
        test: true,
      },
    };

    await quickAddJobWrapper('image_generation', payload, {
      maxAttempts: 1, // 测试任务只尝试一次
    });
    console.log('   ✓ Test job added');
    console.log('');

    // 3. 查询队列状态
    console.log('3. Checking queue status...');
    const jobs = await utils.withPgClient(async (client) => {
      const result = await client.query(`
        SELECT id, task_identifier, attempts, last_error, created_at
        FROM graphile_worker.jobs
        ORDER BY created_at DESC
        LIMIT 5
      `);
      return result.rows;
    });

    console.log(`   Found ${jobs.length} recent jobs:`);
    for (const job of jobs) {
      console.log(`   - Job ${job.id}: ${job.task_identifier} (attempts: ${job.attempts})`);
    }
    console.log('');

    // 4. 清理测试任务（可选）
    console.log('4. Cleaning up test jobs...');
    const deleted = await utils.withPgClient(async (client) => {
      const result = await client.query(`
        DELETE FROM graphile_worker.jobs
        WHERE task_identifier = 'image_generation'
        AND payload->>'storyboardId' LIKE 'test-%'
        RETURNING id
      `);
      return result.rowCount || 0;
    });
    console.log(`   ✓ Cleaned up ${deleted} test job(s)`);
    console.log('');

    // 5. 释放资源
    await utils.release();

    console.log('========================================');
    console.log('  ✅ All tests passed!');
    console.log('========================================');
    console.log('');
    console.log('Next steps:');
    console.log('1. Start the worker: pnpm worker');
    console.log('2. Start the app: pnpm dev');
    console.log('3. Test image generation in the UI');
    console.log('');
  } catch (error) {
    console.error('');
    console.error('========================================');
    console.error('  ❌ Test failed!');
    console.error('========================================');
    console.error('');
    console.error('Error:', error);
    console.error('');
    console.error('Troubleshooting:');
    console.error('1. Check DATABASE_URL is set correctly');
    console.error('2. Ensure PostgreSQL is running');
    console.error('3. Run: pnpm db:migrate');
    console.error('');
    process.exit(1);
  }
}

testQueue().catch((error) => {
  console.error('Unhandled error:', error);
  process.exit(1);
});

