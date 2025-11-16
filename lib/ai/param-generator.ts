import { generateObject } from "ai";
import type { z } from "zod";
import { myProvider, getModelName } from "./providers";
import { getToolConfig } from "./tools/index";
import { getStoryById } from "@/lib/db/queries";
import { getElementsByStoryId } from "@/lib/db/element-queries";
import { getStoryboardsByStoryId } from "@/lib/db/storyboard-queries";
import type { Element, Storyboard } from "@/lib/types";
import type { PictureBookCategoryType } from "@/lib/picture-book-categories";

/**
 * 上下文类型定义
 */
type GenerationContext = {
	summary?: string | null;
	elements?: Element[];
	storyboards?: Storyboard[];
	category?: PictureBookCategoryType | string | null;
	formData?: Record<string, string | null> | null;
};

/**
 * 调用 AI 生成对象 - 核心模型调用逻辑
 */
async function callAIGenerateObject<T extends z.ZodType>({
	schema,
	prompt,
}: {
	schema: T;
	prompt: string;
}): Promise<z.infer<T>> {
	const result = await generateObject({
		model: myProvider.languageModel(getModelName()),
		schema,
		prompt,
	});
	return result.object;
}

/**
 * 使用 AI 生成工具参数
 */
export async function generateToolParams(
	storyId: string,
	toolName: string,
	conversationContext?: string,
) {
	// 加载故事数据用于构建上下文
	const story = await getStoryById(storyId);
	if (!story) {
		throw new Error("Story not found");
	}

	console.log(story)

	// 构建上下文
	const context: GenerationContext = {
		summary: story.summary,
		elements: await getElementsByStoryId(storyId),
		storyboards: await getStoryboardsByStoryId(storyId),
		// biome-ignore lint/suspicious/noExplicitAny: Prisma Json type
		category: story.category as any,
		// biome-ignore lint/suspicious/noExplicitAny: Prisma Json type
		formData: story.formData as any,
	};

	// 获取工具配置
	const tool = getToolConfig(toolName);

	// 调用工具的 generateParams 方法
	return tool.generateParams({
		context,
		conversationContext,
		generateSingle: callAIGenerateObject,
	});
}
