import { z } from "zod";
import { updateStory } from "@/lib/db/queries";
import {
	batchUpdateStoryboards,
	getStoryboardsByStoryId,
} from "@/lib/db/storyboard-queries";
import { MAX_NARRATION_LENGTH } from "@/lib/constants";
import { formatElementsText } from "@/lib/data-processors";
import {
	updateStoryboardDetailsSchema,
	type UpdateStoryboardDetailsParams,
} from "@/lib/ai/tool-schemas";
import type { StepType, Storyboard } from "@/lib/types";

/**
 * 工具配置: 更新分镜详情
 */

// Schema 定义 - 复用已有定义
export const schema = updateStoryboardDetailsSchema;
export type Params = UpdateStoryboardDetailsParams;

// 单个分镜的 Schema (用于并发生成)
export const singleStoryboardSchema = z.object({
	detailedDescription: z.string(),
	cameraAngle: z.string(),
	characterDescription: z.string(),
	itemsDescription: z.string().optional(),
	visualElements: z.string(),
	narration: z.string().max(MAX_NARRATION_LENGTH),
});

export type SingleStoryboardParams = z.infer<typeof singleStoryboardSchema>;

// Prompt 构建器 - 单个分镜
export function buildPromptForSingle(
	stepType: StepType,
	context: {
		summary?: string | null;
		elements?: Array<{ type: string; name: string; description: string }>;
		storyboards?: Array<{
			sequence: number;
			summarySceneDescription?: string | null;
			summaryDialogue?: string | null;
		}>;
	},
	conversationContext?: string,
	storyboard?: {
		sequence: number;
		summarySceneDescription?: string | null;
		summaryDialogue?: string | null;
	},
): string {
	if (!storyboard) {
		throw new Error("Storyboard is required for single prompt");
	}

	return `
故事概要:
${context?.summary || "未提供故事概要"}

元素信息:
${formatElementsText(context?.elements || [])}

当前分镜概要(序号 ${storyboard.sequence}):
- 场景描述:${storyboard.summarySceneDescription || "未提供"}
- 对话:${storyboard.summaryDialogue || "无"}

请为这个分镜生成详细信息。以下每个字段都必须是**纯文本字符串**,不要使用嵌套对象:

1. detailedDescription (字符串): 完整的场景、人物动作、事件描述
2. cameraAngle (字符串): 镜头信息,用一句话描述景别、角度、视角,例如"中景,低角度,侧前方俯视"
3. characterDescription (字符串): 所有人物的详细描述,包括体型、毛色、服饰、动作、神态,用自然段落文本描述
4. itemsDescription (字符串,可选): 关键物品的详细描述,用自然段落文本描述
5. visualElements (字符串): 视觉元素描述,包括色彩、光线、构图,用自然段落文本描述
6. narration (字符串): 分镜旁白,最多${MAX_NARRATION_LENGTH}个字

重要提示:
- 所有字段必须是字符串类型
- characterDescription 不要返回 JSON 对象,而是描述性文本
- cameraAngle 不要返回对象,而是一句话描述
- itemsDescription 不要返回对象,而是段落文本

必须以 JSON 格式返回。
  `.trim();
}

// Prompt 构建器
export function buildPrompt(
	stepType: StepType,
	context: {
		summary?: string | null;
		elements?: Array<{ type: string; name: string; description: string }>;
		storyboards?: Array<{ sequence: number }>;
	},
	conversationContext?: string,
): string {
	// 此工具使用并发生成，不使用批量 prompt
	throw new Error(
		"updateStoryboardDetails should use generateParams with concurrency",
	);
}

/**
 * 自定义参数生成逻辑 - 并发处理所有分镜
 */
export async function generateParams<T>({
	context,
	conversationContext,
	generateSingle,
}: {
	context: {
		summary?: string | null;
		elements?: Array<{ type: string; name: string; description: string }>;
		storyboards?: Storyboard[];
	};
	conversationContext?: string;
	generateSingle: (params: {
		prompt: string;
		schema: z.ZodType;
	}) => Promise<T>;
}): Promise<UpdateStoryboardDetailsParams> {
	const storyboards = context.storyboards || [];

	if (storyboards.length === 0) {
		throw new Error("没有可生成的分镜");
	}

	// 并发为每个分镜生成详情
	const details = await Promise.all(
		storyboards.map(async (storyboard) => {
			const prompt = buildPromptForSingle(
				"details",
				context,
				conversationContext,
				storyboard,
			);

			const detail = (await generateSingle({
				prompt,
				schema: singleStoryboardSchema,
			})) as SingleStoryboardParams;

			return {
				sequence: storyboard.sequence,
				...detail,
			};
		}),
	);

	return { details };
}

// 数据处理器
export async function executeData(params: Params, storyId: string) {
	const { details } = params;

	// 获取现有的分镜列表
	const storyboards = await getStoryboardsByStoryId(storyId);

	// 创建序号到分镜ID的映射
	const sequenceToIdMap = new Map(
		storyboards.map((sb) => [sb.sequence, sb.id]),
	);

	// 准备批量更新数据
	const updates = details.map((detail) => {
		const storyboardId = sequenceToIdMap.get(detail.sequence);
		if (!storyboardId) {
			throw new Error(`Storyboard with sequence ${detail.sequence} not found`);
		}

		return {
			id: storyboardId,
			data: {
				detailSceneDescription: detail.detailedDescription,
				detailCameraAngle: detail.cameraAngle,
				characterDescription: detail.characterDescription,
				detailItemsDescription: detail.itemsDescription || undefined,
				detailVisualElements: detail.visualElements,
				narration: detail.narration,
			},
		};
	});

	// 批量更新分镜详情
	await batchUpdateStoryboards(updates);

	// 更新故事步骤
	await updateStory(storyId, {
		step: 3,
		isCompleted: true,
	});

	return { success: true, message: "故事分镜详情已成功更新" };
}
