import type { UpdateStoryElementsParams } from "@/lib/ai/tool-schemas";

/**
 * 格式化元素信息为文本
 */
export function formatElementsText(
	elementsList: Array<{ type: string; name: string; description: string }>,
) {
	const characterElements = elementsList.filter(
		(e) => e.type === "character",
	);
	const itemElements = elementsList.filter((e) => e.type === "item");
	const sceneElements = elementsList.filter((e) => e.type === "scene");

	const parts: string[] = [];

	if (characterElements.length > 0) {
		parts.push("**关键人物**:");
		characterElements.forEach((char, index) => {
			parts.push(`  ${index + 1}. ${char.name}:`);
			parts.push(`     ${char.description}`);
		});
	}

	if (itemElements.length > 0) {
		parts.push("\n**关键物品**:");
		itemElements.forEach((item, index) => {
			parts.push(`  ${index + 1}. ${item.name}:`);
			parts.push(`     ${item.description}`);
		});
	}

	if (sceneElements.length > 0) {
		parts.push("\n**场景特征**:");
		sceneElements.forEach((scene, index) => {
			parts.push(`  ${index + 1}. ${scene.name}:`);
			parts.push(`     ${scene.description}`);
		});
	}

	return parts.join("\n");
}

/**
 * 将分镜概要转换为数据库格式
 */
export function buildStoryboardsFromParams(
	storyId: string,
	storyboardSummaries: UpdateStoryElementsParams["storyboardSummaries"],
) {
	return storyboardSummaries.map((summary) => ({
		storyId,
		sequence: summary.sequence,
		summarySceneDescription: summary.sceneDescription,
		summaryDialogue: summary.dialogue,
	}));
}
