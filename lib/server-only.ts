// biome-ignore lint/style/useNodejsImportProtocol: <explanation>
import { createRequire } from 'module';

/**
 * 在 Next.js 环境下引入官方的 server-only 验证。
 * 当在独立 Node 进程（如队列 worker）运行时，该模块可能不存在，
 * 因此这里尝试加载，不存在就忽略。
 */
try {
  const require = createRequire(import.meta.url);
  require('server-only');
} catch {
  // no-op：允许在非 Next.js 运行时执行。
}
