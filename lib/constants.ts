export const isProductionEnvironment = process.env.NODE_ENV === 'production';
export const isDevelopmentEnvironment = process.env.NODE_ENV === 'development';
export const isTestEnvironment = Boolean(
  process.env.PLAYWRIGHT_TEST_BASE_URL ||
    process.env.PLAYWRIGHT ||
    process.env.CI_PLAYWRIGHT,
);

export const guestRegex = /^guest-\d+$/;

// 默认用户名和密码（用于测试环境）
export const DEFAULT_USERNAME = process.env.DEFAULT_USERNAME || 'guest';
export const DEFAULT_PASSWORD = process.env.DEFAULT_PASSWORD || 'iamguest123';

// 超级管理员账号（优先级高于普通用户）
export const ADMIN_EMAIL = process.env.ADMIN_EMAIL || ''
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || ''

// 分镜旁白最大长度（字符数）
export const MAX_NARRATION_LENGTH = 20;

