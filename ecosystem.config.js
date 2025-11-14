module.exports = {
  apps: [
    {
      name: 'moricho',
      script: '.next/standalone/server.js',
      instances: 1,
      exec_mode: 'cluster',
      env: {
        PORT: 4000,
        NODE_ENV: 'production',
        HOSTNAME: "0.0.0.0",
        ALICLOUD_API_KEY: process.env.ALICLOUD_API_KEY,
        ALICLOUD_MODEL: process.env.ALICLOUD_MODEL,
        JWT_SECRET: process.env.JWT_SECRET,
        AI_GATEWAY_API_KEY: process.env.AI_GATEWAY_API_KEY,
        PSQL_URL: process.env.PSQL_URL,
        ADMIN_EMAIL: process.env.ADMIN_EMAIL,
        ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
        VOLC_ACCESS_KEY: process.env.VOLC_ACCESS_KEY,
        VOLC_SECRET_KEY: process.env.VOLC_SECRET_KEY,
        REDIS_URL: process.env.REDIS_URL,
      },
     // 日志配置
     log_file: './logs/server-combined.log',
     out_file: './logs/server-out.log',
     error_file: './logs/server-error.log',
     log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
     
     // 日志轮转配置
     merge_logs: true,
     log_rotate_max_size: '10M',
     log_rotate_retain: '7',
     
      
      // 自动重启配置
      max_memory_restart: '1G',
      
      // 监听文件变化（生产环境建议关闭）
      watch: false,
      
      // 忽略的文件夹
      ignore_watch: ['node_modules', 'logs', 'dist/client'],
      
      // 进程异常自动重启
      autorestart: true,
      max_restarts: 10,
      min_uptime: '10s',
      // 集群模式配置
      instance_var: 'INSTANCE_ID',
      
      // 优雅关闭
      kill_timeout: 5000,
    },
    {
      name: 'moricho-worker',
      script: './dist/worker/worker.js',
      cwd: './',
      env: {
        ALICLOUD_API_KEY: process.env.ALICLOUD_API_KEY,
        ALICLOUD_MODEL: process.env.ALICLOUD_MODEL,
        JWT_SECRET: process.env.JWT_SECRET,
        AI_GATEWAY_API_KEY: process.env.AI_GATEWAY_API_KEY,
        PSQL_URL: process.env.PSQL_URL,
        ADMIN_EMAIL: process.env.ADMIN_EMAIL,
        ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
        VOLC_ACCESS_KEY: process.env.VOLC_ACCESS_KEY,
        VOLC_SECRET_KEY: process.env.VOLC_SECRET_KEY,
        REDIS_URL: process.env.REDIS_URL,
        NODE_ENV: 'production',
        IMAGE_GENERATION_MAX_CONCURRENCY: '1',
      },
      // Worker 任务通常不需要多实例，避免重复消费
      instances: 1,
      autorestart: true,
      max_restarts: 10,
      min_uptime: '10s',
      watch: false,
      // 日志配置
      log_file: './logs/worker-combined.log',
      out_file: './logs/worker-out.log',
      error_file: './logs/worker-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      log_rotate_max_size: '10M',
      log_rotate_retain: '7',
      kill_timeout: 5000,
    }
  ],

  // 部署配置（可选）
  deploy: {
    production: {
      user: 'your-username',
      host: 'your-server-ip',
      ref: 'origin/main',
      repo: 'your-git-repo',
      path: '/var/www/moricho',
      'post-deploy': 'pnpm install && pnpm build && pm2 reload ecosystem.config.js --env production'
    }
  }
};
