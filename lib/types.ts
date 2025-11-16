import { z } from "zod";
import type { PictureBookCategoryType } from "./picture-book-categories";

// ============================================================================
// TypeScript 接口定义
// ============================================================================

// 步骤类型定义（用于统一 agent 感知当前页面步骤）
export type StepType = "summary" | "elements" | "details";

// 元素类型
export type ElementType = "character" | "item" | "scene";

// 图片生成状态
export type ImageStatus = "pending" | "generating" | "done" | "error";

// 资源目标类型
export type AssetTargetType = "element" | "storyboard";

export const STORY_FORM_KEYS = [
	"ageGroup",
	"educationalPurpose",
	"storyType",
	"customPrompt",
] as const;

export type StoryFormKey = (typeof STORY_FORM_KEYS)[number];
export type StoryFormData = Partial<Record<StoryFormKey, string | null>>;

// 元素信息
export interface Element {
	id: string;
	type: ElementType;
	name: string;
	description: string;
	sequence: number;
	createdAt: Date;
	updatedAt: Date;
}

// 分镜信息
export interface Storyboard {
	id: string;
	storyId: string;
	sequence: number;
	summarySceneDescription: string | null;
	summaryDialogue: string | null;
	detailSceneDescription: string | null;
	detailCharacterActions: string | null; // @deprecated - 使用 characterDescription
	characterDescription: string | null;
	detailItemsDescription: string | null;
	detailCameraAngle: string | null;
	detailVisualElements: string | null;
	narration: string | null; // 分镜旁白，最多10个字
	imageStatus: ImageStatus;
	imageErrorMessage: string | null;
	createdAt: Date;
	updatedAt: Date;
}

// 资源信息
export interface Asset {
	id: string;
	targetId: string;
	targetType: AssetTargetType;
	assetUrl: string;
	metadata: string | null;
	createdAt: Date;
}

// 资源元数据
export interface AssetMetadata {
	width?: number;
	height?: number;
	fileSize?: number;
	mimeType?: string;
	jimengTaskId?: string;
	[key: string]: unknown;
}

// 故事完整数据（包含关联）
export interface StoryWithRelations {
	id: string;
	userId: string;
	title: string | null;
	brief: string | null;
	summary: string | null;
	styleName: string | null;
	styleDescription: string | null;
	styleKeywords: string | null;
	elementIds: string[];
	formData?: StoryFormData | null;
	category?: PictureBookCategoryType | null; // 绘本分类
	step: number;
	isCompleted: boolean;
	createdAt: Date;
	updatedAt: Date;
	elements?: Element[];
	storyboards?: Storyboard[];
	assets?: Map<string, Asset[]>;
}

// ============================================================================
// 以下为旧的类型定义（保留用于兼容性，但标记为废弃）
// ============================================================================

/**
 * @deprecated 使用新的 Element/Storyboard/Asset 类型
 * 故事概要
 */
export interface StorySummary {
	prompt: string; // 用户输入的提示
	summary: string; // 生成的概要
}

/**
 * @deprecated 使用新的 Element 类型（type='character'）
 * 关键人物
 */
export interface Character {
	id: string;
	name: string; // 姓名
	appearance: string; // 外貌描述
	clothing: string; // 衣物描述
	personality: string; // 性格特征
}

/**
 * @deprecated 使用新的 Element 类型（type='item'）
 * 关键物品
 */
export interface KeyItem {
	id: string;
	name: string; // 物品名称
	description: string; // 物品描述
	features: string; // 特征
}

/**
 * @deprecated 使用新的 Element 类型（type='scene'）
 * 场景特征
 */
export interface SceneFeature {
	id: string;
	name: string; // 场景名称
	environment: string; // 环境描述
	time: string; // 时间（白天/夜晚等）
	atmosphere: string; // 氛围
}

/**
 * @deprecated 使用新的 Storyboard 类型（summarySceneDescription字段）
 * 分镜概要
 */
export interface StoryboardSummary {
	id: string;
	sequence: number; // 序号
	sceneDescription: string; // 场景描述
	dialogue?: string; // 对话（可选）
}

/**
 * @deprecated 使用新的 Storyboard 类型（detail*字段）
 * 分镜详情
 */
export interface StoryboardDetail {
	id: string;
	summaryId: string; // 关联的概要ID
	detailedDescription: string; // 详细描述
	cameraAngle: string; // 镜头角度
	characterActions: string; // 人物动作
	visualElements: string; // 视觉元素
	styleNotes: string; // 绘本风格提示
}

/**
 * @deprecated 使用新的 ImageStatus 类型
 */
export type StoryboardImageStatus =
	| "pending"
	| "generating"
	| "done"
	| "not_found"
	| "expired"
	| "error";

/**
 * @deprecated 使用新的 Asset 类型
 */
export interface StoryboardImageResult {
	detailId: string;
	summaryId: string;
	taskId: string;
	prompt: string;
	status: StoryboardImageStatus;
	imageUrls?: string[];
	base64List?: string[];
	requestId?: string;
	timeElapsed?: string;
	errorMessage?: string;
	generatedAt: string; // ISO string
}

/**
 * @deprecated 使用新的 Element[] 和 Storyboard[] 类型
 * 第二步的综合数据结构
 */
export interface StepTwoData {
	characters: Character[]; // 关键人物列表
	keyItems: KeyItem[]; // 关键物品列表
	sceneFeatures: SceneFeature[]; // 场景特征列表
	storyboardSummaries: StoryboardSummary[]; // 分镜概要列表
}

/**
 * @deprecated 使用新的 StoryWithRelations 类型
 * 完整的故事数据结构
 */
export interface StoryData {
	summary: StorySummary | null;
	elements: StepTwoData | null;
	details: StoryboardDetail[] | null;
	images?: StoryboardImageResult[] | null;
}

// 聊天消息类型
export type MessageRole = "user" | "assistant" | "system";

export interface ChatMessage {
	id: string;
	role: MessageRole;
	content: string;
	timestamp: Date;
	data?: unknown; // 附加的结构化数据
	isError?: boolean; // 标记是否为错误消息
}

export interface StepChatState {
	messages: ChatMessage[];
	isLoading: boolean;
	error?: string;
}

// ============================================================================
// 工具执行相关类型
// ============================================================================

/**
 * 工具执行状态
 */
export type ToolActionStatus = "pending" | "executing" | "success" | "failed";

/**
 * 工具名称类型
 */
export type ToolActionName =
	| "updateStorySummary"
	| "updateStoryElements"
	| "updateStoryboardDetails";

/**
 * 工具执行 Part（用于消息中）
 * 这个 part 会由 AI 输出，然后前端渲染为可执行按钮
 */
export interface ToolActionPart {
	type: "tool-action";
	toolName: ToolActionName;
	description: string; // 给用户看的描述，如"根据以上对话，我准备更新故事概要"
	status: ToolActionStatus;
	// biome-ignore lint/suspicious/noExplicitAny: 工具参数类型不确定
	params?: any; // 执行后保存的参数
	// biome-ignore lint/suspicious/noExplicitAny: 工具结果类型不确定
	result?: any; // 执行后保存的结果
	error?: string; // 失败时的错误信息
	retryCount?: number; // 重试次数
}

// ============================================================================
// Zod Schemas（用于 AI generateObject）
// ============================================================================

// 关键人物 Schema
export const characterSchema = z.object({
	id: z.string().describe("唯一标识符"),
	name: z.string().describe("人物姓名"),
	appearance: z.string().describe("外貌描述，包括年龄、身高、体型、面容特征等"),
	clothing: z.string().describe("衣物描述，包括衣服款式、颜色、配饰等"),
	personality: z.string().describe("性格特征，包括主要性格、行为特点等"),
});

// 关键物品 Schema
export const keyItemSchema = z.object({
	id: z.string().describe("唯一标识符"),
	name: z.string().describe("物品名称"),
	description: z.string().describe("物品的基本描述"),
	features: z.string().describe("物品的关键特征，包括外观、材质、功能等"),
});

// 场景特征 Schema
export const sceneFeatureSchema = z.object({
	id: z.string().describe("唯一标识符"),
	name: z.string().describe("场景名称"),
	environment: z.string().describe("环境描述，包括地点、周围事物、环境特点等"),
	time: z.string().describe("时间，如白天、夜晚、清晨、黄昏等"),
	atmosphere: z.string().describe("氛围描述，如温馨、神秘、紧张、欢快等"),
});

// 分镜概要 Schema
export const storyboardSummarySchema = z.object({
	id: z.string().describe("唯一标识符"),
	sequence: z.number().describe("分镜序号，从1开始"),
	sceneDescription: z
		.string()
		.describe("场景描述，包括场景、人物动作、关键事件"),
	dialogue: z.string().optional().describe("对话内容（可选）"),
});

// 分镜详情 Schema
export const storyboardDetailSchema = z.object({
	id: z.string().describe("唯一标识符"),
	summaryId: z.string().describe("关联的分镜概要ID"),
	detailedDescription: z.string().describe("详细的场景描述，包括所有细节"),
	cameraAngle: z
		.string()
		.describe("镜头角度，如近景、远景、特写、俯视、仰视等"),
	characterActions: z.string().describe("人物的具体动作和表情"),
	visualElements: z.string().describe("视觉元素，包括光线、色调、构图等"),
	styleNotes: z.string().describe("绘本风格提示，突出色彩、笔触或质感要求"),
});

// 第一步：故事概要 Schema
export const storySummarySchema = z.object({
	summary: z.string().describe("故事概要，包括故事背景、主要情节、主题思想等"),
});

// 第二步：初步拆解 Schema
export const storyElementsSchema = z.object({
	characters: z.array(characterSchema).describe("关键人物列表"),
	keyItems: z.array(keyItemSchema).describe("关键物品列表"),
	sceneFeatures: z.array(sceneFeatureSchema).describe("场景特征列表"),
	storyboardSummaries: z
		.array(storyboardSummarySchema)
		.describe("分镜概要列表"),
});

// 第三步：分镜详情 Schema
export const storyboardDetailsSchema = z.object({
	details: z.array(storyboardDetailSchema).describe("分镜详情列表"),
});

// 步骤上下文信息（用于在聊天界面顶部显示）
export interface StepContextInfo {
	step1?: {
		prompt: string;
		summaryPreview: string; // 概要摘要
	};
	step2?: {
		charactersCount: number;
		keyItemsCount: number;
		sceneFeaturesCount: number;
		storyboardsCount: number;
	};
}
