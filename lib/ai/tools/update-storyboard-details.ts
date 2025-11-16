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
import type { PictureBookCategoryType } from "@/lib/picture-book-categories";
import { buildCategoryStoryboardPrompt } from "@/lib/category-prompt-builder";

/**
 * 工具配置: 更新分镜详情
 */

// Schema 定义 - 复用已有定义
export const schema = updateStoryboardDetailsSchema;
export type Params = UpdateStoryboardDetailsParams;

// 单个分镜的 Schema (用于并发生成)
export const singleStoryboardSchema = z.object({
	summarySceneDescription: z.string(),
	detailedDescription: z.string(),
	cameraAngle: z.string(),
	characterDescription: z.string(),
	itemsDescription: z.string().optional(),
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
		category?: PictureBookCategoryType | null;
		formData?: Record<string, string | null>;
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

	// 如果有分类信息，添加分类特定的提示词
	let categoryPrompt = "";
	if (context.category && context.formData) {
		categoryPrompt = `${buildCategoryStoryboardPrompt(context.category, context.formData)}\n\n`;
	}

	return `
${categoryPrompt}故事概要:
${context?.summary || "未提供故事概要"}

元素信息:
${formatElementsText(context?.elements || [])}

当前分镜概要(序号 ${storyboard.sequence}):
- 场景描述:${storyboard.summarySceneDescription || "未提供"}
- 对话:${storyboard.summaryDialogue || "无"}

请为这个分镜生成详细信息。以下每个字段都必须是**纯文本字符串**,不要使用嵌套对象:

1. summarySceneDescription (字符串): **仅包含环境描述**
   - 必须直接摘录初步拆解中对应场景的完整描述,包含环境、时间、氛围等所有特征
   - 禁止包含人物动作、物品使用等动态内容
   - 示例:"森林深处的小溪边,溪水清澈流淌,两岸长满青苔的石头,阳光透过树叶洒下斑驳光影,环境宁静祥和"
	 - 精简描述文字但要保证准确，字数不超过100字

2. detailedDescription (字符串): 人物动作、事件的综合描述
   - 描述画面中出现的人物(引用既有角色名称),涵盖位置、动作,并写清当下的表情和情绪变化
   - 如有关键物品,交代其名称、位置与作用(物品的完整特征描述应在 itemsDescription 中)
   - 交代正在发生的事件或动作,让读者能想象画面动态
	 - 精简描述文字但要保证准确，字数不超过150字

3. cameraAngle (字符串): **镜头信息详细描述**
   
   **必须根据当前页的剧情功能与情绪强度，自动选择最恰当的景别、视角、构图，并在描述中体现选择理由**
   
   #### 景别选择规则（Shot Size Rules）：
   - **远景（Wide Shot）**用于：介绍环境、场景转换、表达孤独/渺小感、跨页的大氛围
   - **中景（Medium Shot）**用于：故事推进（最常用）、展示主角动作、展示互动
   - **近景（Close-up）**用于：强调当前情绪、冲突点到来前的紧张、让孩子阅读表情变化
   - **特写（Extreme Close-up）**用于：情绪高峰、关键线索或物件、重要动作瞬间
   
   #### 视角选择规则（Camera Angle Rules）：
   - **平视（Eye-level）**用于：日常感/自然感、情绪稳定、叙事推进（默认，幼儿最易理解）
   - **俯视（High Angle）**用于：表达脆弱/迷茫/害怕、展现角色渺小、掌控全局
   - **仰视（Low Angle）**用于：表达巨大/威严/压力、让主角感受到挑战或敬畏
   - **主观视角（POV）**用于：增强沉浸感、表达角色第一视角
   
   #### 构图选择规则（Composition Rules）：
   - **三分法构图（Rule of Thirds）**：默认构图，主角位于左/右三分之一处，动作清晰
   - **居中构图（Centered）**：强调主角、关键时刻、身份揭露、新角色出现
   - **留白构图（Negative Space）**：孤独/害怕/安静/等待，情绪拉满的画面
   - **左重/右重（Directional Balance）**：主角朝翻页方向移动，突出进展/退缩感
   - **对角线构图**：动态动作（跑/跳/摔倒）、强烈张力
   
   **输出格式示例**：
   - "中景，平视，三分法构图（主角位于右侧三分之一处），展示小猫与环境的互动，推进故事"
   - "近景，俯视，居中构图，强调小兔子脆弱害怕的情绪，放大表情细节"
   - "远景，平视，留白构图（主角位于画面左下角），营造孤独感与空旷氛围"
   - "特写，仰视，对角线构图，捕捉跳跃瞬间的动态张力，情绪高峰"

4. characterDescription (字符串): **仅摘录稳定特征**
   - 针对本分镜出现的角色,逐条摘录初步拆解中对应人物的名称与完整描述
   - 保留外貌、身形、衣着、颜色等稳定特征
   - 角色在当前分镜中的即时动作或情绪变化仅写入 detailedDescription

5. itemsDescription (字符串,可选): **仅摘录稳定特征**
   - 针对画面中出现的关键物品或道具,逐条摘录初步拆解中对应物品的名称与完整描述
   - 在保留原有关键信息的基础上,可补充本分镜中的材质、颜色、尺寸、使用状态等细节
   - 如果该分镜没有关键物品,可以省略该字段

重要提示:
- 所有字段必须是字符串类型
- summarySceneDescription **仅包含环境描述**,必须摘录初步拆解中的场景特征(环境/时间/氛围),禁止包含人物动作
- characterDescription 和 itemsDescription **仅摘录稳定特征**,人物的即时动作/表情/情绪要写在 detailedDescription 中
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
				summarySceneDescription: detail.summarySceneDescription,
				detailSceneDescription: detail.detailedDescription,
				detailCameraAngle: detail.cameraAngle,
				characterDescription: detail.characterDescription,
				detailItemsDescription: detail.itemsDescription || undefined,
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
