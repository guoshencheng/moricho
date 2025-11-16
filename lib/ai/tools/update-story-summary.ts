import { updateStory } from "@/lib/db/queries";
import {
	updateStorySummarySchema,
	type UpdateStorySummaryParams,
} from "@/lib/ai/tool-schemas";
import type { StepType } from "@/lib/types";
import type { z } from "zod";
import type { PictureBookCategoryType } from "@/lib/picture-book-categories";
import { buildCategorySummaryPrompt } from "@/lib/category-prompt-builder";

/**
 * 工具配置: 更新故事摘要
 */

// Schema 定义 - 复用已有定义
export const schema = updateStorySummarySchema;
export type Params = UpdateStorySummaryParams;

// Prompt 构建器
export function buildPrompt(
	stepType: StepType,
	context: {
		summary?: string | null;
		elements?: Array<{ type: string; name: string; description: string }>;
		storyboards?: Array<{ sequence: number }>;
		category?: PictureBookCategoryType | null;
		formData?: Record<string, string | null>;
	},
	conversationContext?: string,
): string {
	const basePrompt = `请生成故事概要的参数，包括:
- title: 故事标题(简短、吸引人)
- brief: 故事简述(一句话概括故事主题和核心内容)
- summary: 故事详细概要(包括背景、角色、情节、主题等完整信息)

注意:所有三个字段都是必需的，请确保都提供内容。`;

	// 如果有分类信息，添加分类特定的提示词
	let categoryPrompt = "";
	if (context.category && context.formData) {
		categoryPrompt = `\n\n${buildCategorySummaryPrompt(context.category, context.formData)}`;
	}

	if (conversationContext) {
		return `${conversationContext}

${categoryPrompt}

${basePrompt}

必须以 JSON 格式返回，并确保包含所有必需字段。`;
	}

	return `${categoryPrompt}

${basePrompt}

必须以 JSON 格式返回，并确保包含所有必需字段。`;
}

/**
 * 自定义参数生成逻辑 - 标准单次调用
 */
export async function generateParams<T>({
	context,
	conversationContext,
	generateSingle,
}: {
	context: {
		summary?: string | null;
		elements?: Array<{ type: string; name: string; description: string }>;
		storyboards?: Array<{ sequence: number }>;
	};
	conversationContext?: string;
	generateSingle: (params: {
		prompt: string;
		schema: z.ZodType;
	}) => Promise<T>;
}): Promise<UpdateStorySummaryParams> {
	console.log("Generating story summary params...", context, conversationContext);
	const prompt = buildPrompt("summary", context, conversationContext);
	console.log("Prompt:", prompt)
	return generateSingle({ prompt, schema }) as Promise<UpdateStorySummaryParams>;
}

// 数据处理器
export async function executeData(params: Params, storyId: string) {
	const { title, brief, summary } = params;
	await updateStory(storyId, { title, brief, summary });
	return { success: true, message: "故事摘要已成功更新" };
}
