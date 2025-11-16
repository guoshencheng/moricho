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

## 1. characters: 关键人物列表(对象数组)
每个角色包含:
- name: 角色名称(简短明了)
- description: 详细描述(外貌/衣着)，字数不超过40字

### 人物描述必须包含的要素：

**如果是动物角色，必须包含：**
- 物种名称（如：小兔子、小熊、小狐狸）
- 毛发/羽毛颜色及纹理（如：雪白的毛发、棕黄色短毛、金色羽毛）
- 眼睛特征（颜色、大小、形状，如：黑亮的大眼睛、蓝色圆眼）
- 体型特征（如：圆滚滚的身材、瘦长身形、小巧玲珑）
- 服饰或装饰（如有，如：红色围巾、蓝色背带裤、小帽子）
- 显著特征（如：长耳朵、蓬松尾巴、尖嘴巴）

**如果是人类角色，必须包含：**
- 年龄段及性别（如：5岁小女孩、老爷爷、年轻妈妈）
- 发型和发色（如：黑色短发、金色长卷发、银白长发）
- 肤色（如：白皙、小麦色、深棕色）
- 服装描述（款式、颜色，如：粉色连衣裙、蓝色工作服）
- 体型特征（如：瘦高、圆润、矮小）
- 标志性配饰（如有，如：圆框眼镜、红色发夹、背包）

### 人物描述示例：
- 动物角色："浅棕色短毛小猫，翠绿色大眼睛，身穿蓝色小背心，粉色蝴蝶结系在脖子上，尾巴蓬松"
- 动物角色："雪白毛发的小兔子，粉红色长耳朵，圆润身材，穿红色背带裤，黑色纽扣眼睛"
- 人类角色："6岁小女孩，黑色齐肩短发配黄色发夹，白皙皮肤，穿粉色连衣裙和白色小皮鞋，圆脸大眼"
- 人类角色："慈祥的老爷爷，银白色短发，戴圆框眼镜，穿灰色毛衣配深蓝长裤，身材微胖"

## 2. keyItems: 关键物品列表(对象数组)
每个物品包含:
- name: 物品名称
- description: 详细描述(用途/特征)，字数不超过40字

### 物品描述必须包含的要素：
- 材质（如：木制、金属、布料、塑料、陶瓷）
- 颜色（主色调及搭配色）
- 尺寸或大小（相对描述，如：小巧的、巨大的、约30厘米长）
- 形状特征（如：圆形、方形、细长、弯曲）
- 表面质感（如：光滑、粗糙、柔软、有花纹）
- 用途或功能（简要说明）
- 独特细节（如：装饰、图案、损坏特征）

### 物品描述示例：
- "竹制钓鱼竿，约1米长，深棕色竹身光滑，顶端系红色细鱼线，银色小鱼钩，手柄处缠绿色布条"
- "陶瓷蜂蜜罐，圆润壶身，奶黄色釉面，壶身印有棕色蜜蜂图案，木质壶盖配小勺，高约15厘米"
- "布质背包，深蓝色帆布材质，前面有黄色星星图案，两条棕色皮质肩带，金属扣具，约20厘米高"
- "木质摇椅，深红色油漆，靠背雕刻花纹，扶手圆润光滑，坐垫铺浅灰色软垫"

## 3. sceneFeatures: 场景特征列表(对象数组)
每个场景包含:
- name: 场景名称
- description: 详细描述(环境/时间/氛围)，字数不超过40字

## 4. storyboardSummaries: 分镜概要列表(对象数组，每个包含 sequence、sceneDescription、dialogue)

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
