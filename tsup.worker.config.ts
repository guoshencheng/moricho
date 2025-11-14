import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['scripts/worker.ts'],
  format: ['cjs'],
  target: 'node18',
  outDir: 'dist/worker',
  clean: true,
  bundle: true,
  minify: false,
  sourcemap: true,
  splitting: false,
  treeshake: true,
  // 排除这些包，因为它们需要在运行时动态加载或需要原生模块
  external: [
    // Prisma Client 需要运行时生成，不能打包
    '@prisma/client',
    'prisma',
  ],
  // 路径别名解析
  esbuildOptions(options) {
    options.alias = {
      '@': '.',
    };
  },
  // 环境变量注入
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  // 输出文件名
  outExtension() {
    return {
      js: '.js',
    };
  },
});

