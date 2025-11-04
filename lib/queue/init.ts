import 'server-only';

import { registerTaskHandler } from './task-registry';
import { imageGenerationHandler } from './handlers/image-generation';

/**
 * 初始化并注册所有任务处理器
 * 应该在应用启动时调用
 */
export function initializeTaskHandlers(): void {
  // 注册图片生成任务处理器
  registerTaskHandler('image_generation', imageGenerationHandler);

  console.log('[TaskHandlers] All task handlers initialized');
}

