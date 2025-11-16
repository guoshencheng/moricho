import { z } from "zod";
import { MAX_NARRATION_LENGTH } from "../constants";

/**
 * 工具1: 更新故事摘要的参数 Schema
 */
export const updateStorySummarySchema = z.object({
	title: z.string().describe("故事标题"),
	brief: z.string().describe("故事简述，一句话概括故事主题"),
	summary: z.string().describe("故事详细概要，包括背景、角色、情节、主题等"),
});

export type UpdateStorySummaryParams = z.infer<typeof updateStorySummarySchema>;

/**
 * 工具2: 更新故事初步拆解的参数 Schema
 */
export const updateStoryElementsSchema = z.object({
	characters: z
		.array(
			z.object({
				name: z.string().describe("角色名称"),
				description: z
					.string()
					.describe(
						"角色详细描述，包括外貌(身高/体型/颜色/特征)、衣着(材质/色彩/配饰)",
					),
			}),
		)
		.describe("关键人物列表"),
	keyItems: z
		.array(
			z.object({
				name: z.string().describe("物品名称"),
				description: z
					.string()
					.describe(
						"物品详细描述，包括用途/故事作用、特征(材质/形状/尺寸/颜色/纹理)",
					),
			}),
		)
		.describe("关键物品列表"),
	sceneFeatures: z
		.array(
			z.object({
				name: z.string().describe("场景名称"),
				description: z
					.string()
					.describe(
						"场景详细描述，包括环境(布局/光线/天气)、时间(昼夜/季节)、氛围(情绪色调/背景声/细节)",
					),
			}),
		)
		.describe("场景特征列表"),
	storyboardSummaries: z
		.array(
			z.object({
				sequence: z.number().describe("分镜序号，从1开始"),
				sceneDescription: z
					.string()
					.describe("场景描述，包括场景、人物动作、关键事件"),
				dialogue: z.string().optional().describe("对话内容(可选)"),
			}),
		)
		.describe("分镜概要列表"),
});

export type UpdateStoryElementsParams = z.infer<
	typeof updateStoryElementsSchema
>;

/**
 * 工具3: 更新故事分镜详情的参数 Schema
 */
export const updateStoryboardDetailsSchema = z.object({
	details: z
		.array(
			z.object({
				sequence: z.number().describe("分镜序号，对应已有分镜的序号"),
				summarySceneDescription: z
					.string()
					.describe(
						"场景环境描述。" +
							"必须直接摘录初步拆解中对应场景的完整描述,包含环境/时间/氛围等所有特征。" +
							"禁止包含人物动作、物品使用等动态内容。" +
							'示例:"森林深处的小溪边,溪水清澈流淌,两岸长满青苔的石头,阳光透过树叶洒下斑驳光影,环境宁静祥和"',
					),
				detailedDescription: z
					.string()
					.describe(
						"场景、人物动作、事件的综合描述字符串。" +
							"包含：人物在做什么、发生了什么事件。" +
							"必须是单个文本字符串，不要使用嵌套对象。" +
							'示例："在河边的钓鱼点，河岸边有几块石头，水面平静。小猫坐在石头上，双手握住钓鱼竿，目光专注地注视水面，耐心等待鱼儿上钩。清晨的柔和光线洒在水面上。"',
					),
				cameraAngle: z
					.string()
					.describe(
						"镜头信息的详细文本描述，必须根据当前页的剧情功能与情绪强度，自动选择最恰当的景别、视角、构图，并在描述中体现选择理由。" +
							"景别：远景（环境/转场/孤独感）、中景（故事推进/动作/互动）、近景（情绪/紧张/表情）、特写（高峰/关键瞬间）。" +
							"视角：平视（自然/稳定）、俯视（脆弱/渺小）、仰视（巨大/压力）、主观视角（沉浸）。" +
							"构图：三分法（默认）、居中（强调）、留白（情绪）、左重/右重（方向）、对角线（动态）。" +
							'示例："中景，平视，三分法构图，展示主角与环境互动" 或 "近景，俯视，居中构图，强调脆弱情绪" 或 "特写，仰视，对角线构图，抓取动态瞬间"',
					),
				characterDescription: z
					.string()
					.describe(
						"人物的详细信息描述。" +
							"必须逐条摘录初步拆解中对应人物的名称与完整描述。" +
							"包含：人物外貌特征、衣着打扮等稳定特征。" +
							"人物的即时动作/表情/情绪要写在 detailedDescription 中。" +
							"必须是单个字符串。" +
							'示例："小猫毛色为浅棕色，耳朵尖带一点白色，眼睛呈明亮的绿色。穿着一件蓝色的小背心，尾巴末端有白色斑点。"',
					),
				itemsDescription: z
					.string()
					.optional()
					.describe(
						"物品的详细信息描述（可选）。" +
							"必须逐条摘录初步拆解中对应物品的名称与完整描述。" +
							"包含：物品名称、材质、颜色、尺寸、特征等详细信息。" +
							"在保留原有关键信息的基础上,可补充本分镜中的材质、颜色、尺寸、使用状态等细节。" +
							"必须是单个字符串。" +
							'示例："钓鱼竿：一根细长的竹制钓鱼竿，约1米长，顶端系着红色鱼线，竿身呈自然的竹黄色；鱼篓：小型竹编鱼篓，直径约20厘米，边缘有藤条装饰，篓身呈棕色。"',
					),
			}),
		)
		.describe("分镜详情列表，为每个已有分镜提供详细的描述信息"),
});

export type UpdateStoryboardDetailsParams = z.infer<
	typeof updateStoryboardDetailsSchema
>;

/**
 * 根据工具名称获取对应的 Schema
 */
export function getToolSchema(toolName: string) {
	switch (toolName) {
		case "updateStorySummary":
			return updateStorySummarySchema;
		case "updateStoryElements":
			return updateStoryElementsSchema;
		case "updateStoryboardDetails":
			return updateStoryboardDetailsSchema;
		default:
			throw new Error(`Unknown tool: ${toolName}`);
	}
}

/**
 * 工具名称类型
 */
export type ToolName =
	| "updateStorySummary"
	| "updateStoryElements"
	| "updateStoryboardDetails";

/**
 * 工具参数类型联合
 */
export type ToolParams =
	| UpdateStorySummaryParams
	| UpdateStoryElementsParams
	| UpdateStoryboardDetailsParams;
