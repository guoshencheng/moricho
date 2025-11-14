import * as updateStorySummary from "./update-story-summary";
import * as updateStoryElements from "./update-story-elements";
import * as updateStoryboardDetails from "./update-storyboard-details";

/**
 * 工具配置注册表
 * 每个工具导出:
 * - schema: Zod schema
 * - buildPrompt: 提示词构建函数
 * - executeData: 数据处理函数
 * - needsConcurrency: 是否需要并发
 * - concurrencyConfig?: 并发配置 (如果需要)
 */
export const tools = {
	updateStorySummary,
	updateStoryElements,
	updateStoryboardDetails,
} as const;

export type ToolName = keyof typeof tools;

/**
 * 获取工具配置
 */
export function getToolConfig(toolName: string) {
	if (!(toolName in tools)) {
		throw new Error(`Unknown tool: ${toolName}`);
	}
	return tools[toolName as ToolName];
}
