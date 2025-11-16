import { updateStory } from "@/lib/db/queries";
import { batchCreateElements } from "@/lib/db/element-queries";
import { batchCreateStoryboards } from "@/lib/db/storyboard-queries";
import { buildStoryboardsFromParams } from "@/lib/data-processors";
import {
	updateStoryElementsSchema,
	type UpdateStoryElementsParams,
} from "@/lib/ai/tool-schemas";
import type { StepType } from "@/lib/types";
import type { z } from "zod";
import type { PictureBookCategoryType } from "@/lib/picture-book-categories";
import { buildCategoryElementsPrompt } from "@/lib/category-prompt-builder";

/**
 * 工具配置: 更新故事元素和初步拆解
 */

// Schema 定义 - 复用已有定义
export const schema = updateStoryElementsSchema;
export type Params = UpdateStoryElementsParams;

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
	const basePrompt = `请生成故事初步拆解的参数，包括:
- characters: 关键人物列表(对象数组)
  每个角色包含:
  - name: 角色名称(简短明了)
  - description: 详细描述(外貌/衣着),  精简描述文字但要保证准确，字数不超过40字

- keyItems: 关键物品列表(对象数组)
  每个物品包含:
  - name: 物品名称
  - description: 详细描述(用途/特征), 精简描述文字但要保证准确，字数不超过40字

- sceneFeatures: 场景特征列表(对象数组)
  每个场景包含:
  - name: 场景名称
  - description: 详细描述(环境/时间/氛围), 精简描述文字但要保证准确，字数不超过40字

- storyboardSummaries: 分镜概要列表(对象数组，每个包含 sequence、sceneDescription、dialogue)

示例格式:
{
  "characters": [
    { "name": "小猫", "description": "浅棕色毛发，绿色眼睛，穿蓝色小背心" }
  ],
  "keyItems": [
    { "name": "钓鱼竿", "description": "细长竹制，约1米长，红色鱼线" }
  ],
  "sceneFeatures": [
    { "name": "河边", "description": "清晨，阳光柔和，水面平静" }
  ]
}

注意:至少提供 6 个，最多 12 个分镜概要。`;

	// 如果有分类信息，添加分类特定的提示词
	let categoryPrompt = "";
	if (context.category && context.formData) {
		categoryPrompt = `\n\n${buildCategoryElementsPrompt(context.category, context.formData)}`;
	}

	return `${categoryPrompt}

${basePrompt}

	故事概要：${context.summary}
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
}): Promise<UpdateStoryElementsParams> {
	const prompt = buildPrompt("elements", context, conversationContext);
	return generateSingle({ prompt, schema }) as Promise<UpdateStoryElementsParams>;
}

// 数据处理器
export async function executeData(params: Params, storyId: string) {
	// 直接使用结构化数据，不需要转换
	const elements = [
		// 人物元素
		...params.characters.map((char, index) => ({
			type: "character" as const,
			name: char.name,
			description: char.description,
			sequence: index,
		})),
		// 物品元素
		...params.keyItems.map((item, index) => ({
			type: "item" as const,
			name: item.name,
			description: item.description,
			sequence: index,
		})),
		// 场景元素
		...params.sceneFeatures.map((scene, index) => ({
			type: "scene" as const,
			name: scene.name,
			description: scene.description,
			sequence: index,
		})),
	];

	await batchCreateElements(storyId, elements);

	// 转换分镜概要数据
	const storyboards = buildStoryboardsFromParams(
		storyId,
		params.storyboardSummaries,
	);
	await batchCreateStoryboards(storyboards);

	// 更新故事步骤
	await updateStory(storyId, { step: 2 });

	return { success: true, message: "故事初步拆解已成功更新" };
}
