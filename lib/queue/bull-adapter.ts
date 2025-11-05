import '@/lib/server-only';

import Queue from 'bull';
import type { JobOptions, Queue as BullQueue } from 'bull';
import { processImageGenerationJob } from './tasks/image_generation';

const QUEUE_NAME = 'moricho-tasks';
const QUEUE_PREFIX = 'moricho';

let producerQueue: BullQueue | null = null;
let workerQueue: BullQueue | null = null;
let workerStarted = false;

function getRedisUrl(): string {
  const url = process.env.REDIS_URL;
  if (!url) {
    throw new Error('REDIS_URL environment variable is not set');
  }
  return url;
}

function createQueueInstance(): BullQueue {
  const queue = new Queue(QUEUE_NAME, getRedisUrl(), {
    prefix: QUEUE_PREFIX,
  });

  queue.on('error', (error) => {
    console.error('[BullQueue] Connection error:', error);
  });

  return queue;
}

export function getQueue(): BullQueue {
  if (!producerQueue) {
    producerQueue = createQueueInstance();
  }
  return producerQueue;
}

export async function addJob<T = Record<string, unknown>>(
  taskIdentifier: string,
  payload: T,
  options?: JobOptions,
): Promise<{ id: string }> {
  const queue = getQueue();
  const job = await queue.add(taskIdentifier, payload, options);
  return { id: String(job.id) };
}

export async function quickAddJobWrapper<T = Record<string, unknown>>(
  taskIdentifier: string,
  payload: T,
  options?: JobOptions,
): Promise<void> {
  const queue = getQueue();
  await queue.add(taskIdentifier, payload, options);
}

export interface WorkerOptions {
  concurrency?: number;
}

export async function startWorker(options?: WorkerOptions): Promise<BullQueue> {
  if (workerStarted && workerQueue) {
    console.log('[BullQueue] Worker already running');
    return workerQueue;
  }

  const concurrency = options?.concurrency ?? 1;
  const queue = createQueueInstance();

  queue.process('image_generation', concurrency, async (job) => {
    await processImageGenerationJob(job);
  });

  queue.on('completed', (job) => {
    console.log(`[BullQueue] Job ${job.id} completed`);
  });

  queue.on('failed', (job, error) => {
    const jobId = job?.id ? String(job.id) : 'unknown';
    console.error(`[BullQueue] Job ${jobId} failed:`, error);
  });

  workerQueue = queue;
  workerStarted = true;

  console.log('[BullQueue] Worker started', {
    concurrency,
    queueName: QUEUE_NAME,
    prefix: QUEUE_PREFIX,
  });

  return queue;
}

export async function stopWorker(): Promise<void> {
  if (workerQueue) {
    await workerQueue.close();
    workerQueue = null;
  }

  workerStarted = false;
  console.log('[BullQueue] Worker stopped');
}

export async function healthCheck(): Promise<{
  isRunning: boolean;
  queueReady: boolean;
  waiting: number;
  active: number;
  failed: number;
}> {
  const queue = workerQueue ?? producerQueue;

  if (!queue) {
    return {
      isRunning: false,
      queueReady: false,
      waiting: 0,
      active: 0,
      failed: 0,
    };
  }

  try {
    await queue.isReady();
  } catch (error) {
    console.error('[BullQueue] Health check failed:', error);
    return {
      isRunning: workerStarted,
      queueReady: false,
      waiting: 0,
      active: 0,
      failed: 0,
    };
  }

  const [waiting, active, failed] = await Promise.all([
    queue.getWaitingCount(),
    queue.getActiveCount(),
    queue.getFailedCount(),
  ]);

  return {
    isRunning: workerStarted,
    queueReady: true,
    waiting,
    active,
    failed,
  };
}
