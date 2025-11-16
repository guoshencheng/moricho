/**
 * 基于绘本分类的提示词构建器
 */

import type { PictureBookCategoryType } from "./picture-book-categories";
import {
	getCategoryByType,
	STORYBOARD_THINKING_CHAIN,
	STORY_SUMMARY_THINKING_CHAIN,
} from "./picture-book-categories";

/**
 * 为故事概要生成分类特定的提示词
 */
export function buildCategorySummaryPrompt(
	categoryType: PictureBookCategoryType,
	formData: Record<string, string | null>,
): string {
	const category = getCategoryByType(categoryType);

	if (!category) {
		return "";
	}

	const parts: string[] = [];

	// 基础信息
	parts.push(`# 绘本分类：${category.name}`);
	parts.push(`类型：${category.isStoryBased ? "故事类" : "非故事类"}`);
	parts.push(`\n描述：${category.description}\n`);

	// 内容创作指南
	parts.push(`## ${category.contentGuide.title}`);
	for (const item of category.contentGuide.items) {
		parts.push(`- ${item}`);
	}
	parts.push("");

	// 节奏模板（如果有）
	if (category.paceTemplate) {
		parts.push(category.paceTemplate);
		parts.push("");
	}

	// 创作要求(基于表单数据)
	parts.push("创作要求");
	for (const field of category.requiredFields) {
		const value = formData[field.key];
		if (value) {
			parts.push(`- ${field.label}：${value}`);
		}
	}
	parts.push("");

	// 特殊提示
	if (category.isStoryBased) {
		parts.push("注意事项");
		parts.push(
			"- 这是故事类绘本,需要完整的故事结构(起因/发展/高潮/结局)",
		);
	} else {
		parts.push("注意事项");
		parts.push("这是非故事类绘本,重点在于知识/概念的呈现,而非情节");
		parts.push("- 内容需要结构化、重复性强,便于记忆");
	}

	parts.push("");

	const summaryThinkingChain = category.isStoryBased
				? STORY_SUMMARY_THINKING_CHAIN
				: null;

	if (summaryThinkingChain?.length) {
		parts.push("## 故事概要思维链");
		for (const item of summaryThinkingChain) {
			parts.push(`- ${item}`);
		}
		parts.push("");
	}

	return parts.join("\n");
}

/**
 * 为分镜详情生成分类特定的提示词
 */
export function buildCategoryStoryboardPrompt(
	categoryType: PictureBookCategoryType,
	formData: Record<string, string | null>,
): string {
	const category = getCategoryByType(categoryType);

	if (!category) {
		return "";
	}

	const parts: string[] = [];

	parts.push(`# 绘本分类：${category.name}`);
	parts.push("");

	// 分镜指南
	parts.push(`## ${category.storyboardGuide.title}`);
	for (const item of category.storyboardGuide.items) {
		parts.push(`- ${item}`);
	}
	parts.push("");

	// 节奏模板（如果有）
	if (category.paceTemplate) {
		parts.push(category.paceTemplate);
		parts.push("");
	}

	const storyboardThinkingChain = category.isStoryBased
				? STORYBOARD_THINKING_CHAIN
				: null;

	if (storyboardThinkingChain?.length) {
		parts.push("## 分镜拆分思维链");
		for (const item of storyboardThinkingChain) {
			parts.push(`- ${item}`);
		}
		parts.push("");
	}

	return parts.join("\n");
}

/**
 * 为初步拆解生成分类特定的提示词
 */
export function buildCategoryElementsPrompt(
	categoryType: PictureBookCategoryType,
	formData: Record<string, string | null>,
): string {
	const category = getCategoryByType(categoryType);

	if (!category) {
		return "";
	}

	const parts: string[] = [];

	parts.push(`# 绘本分类：${category.name}`);
	parts.push("");

	// 内容创作指南
	parts.push(`## ${category.contentGuide.title}`);
	for (const item of category.contentGuide.items) {
		parts.push(`- ${item}`);
	}
	parts.push("");

	// 节奏模板（如果有）
	if (category.paceTemplate) {
		parts.push(category.paceTemplate);
		parts.push("");
	}

	const storyboardThinkingChain = category.isStoryBased
				? STORYBOARD_THINKING_CHAIN
				: null;

	if (storyboardThinkingChain?.length) {
		parts.push("## 分镜拆分思维链");
		for (const item of storyboardThinkingChain) {
			parts.push(`- ${item}`);
		}
		parts.push("");
	}

	return parts.join("\n");
}
