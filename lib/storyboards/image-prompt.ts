import type { Storyboard } from "@/lib/types";

interface BuildPromptOptions {
	styleName?: string;
	styleDescription?: string;
	styleKeywords?: string;
}

const MAX_PROMPT_LENGTH = 800;
const TRUNCATED_PROMPT_LENGTH = 795;

/**
 * Build the final prompt used for picture book image generation.
 * This logic mirrors the payload sent to the image generation queue.
 */
export function buildStoryboardImagePrompt(
	storyboard: Storyboard,
	options: BuildPromptOptions = {},
) {
	const promptParts = [
		storyboard.summarySceneDescription
			? `Scene overview: ${storyboard.summarySceneDescription}`
			: null,
		storyboard.summaryDialogue
			? `Dialogue: ${storyboard.summaryDialogue}`
			: null,
		storyboard.detailSceneDescription
			? `Detailed scene: ${storyboard.detailSceneDescription}`
			: null,
		storyboard.detailCameraAngle
			? `Camera angle: ${storyboard.detailCameraAngle}`
			: null,
		storyboard.characterDescription
			? `Character description: ${storyboard.characterDescription}`
			: null,
		storyboard.detailItemsDescription
			? `Items: ${storyboard.detailItemsDescription}`
			: null,
		storyboard.detailVisualElements
			? `Visual elements: ${storyboard.detailVisualElements}`
			: null,
		options.styleName
			? `Overall picture book style: ${options.styleName}`
			: null,
		options.styleDescription
			? `Style description: ${options.styleDescription}`
			: null,
		options.styleKeywords ? `Keywords: ${options.styleKeywords}` : null,
	].filter(Boolean) as string[];

	const prompt = promptParts.join("\n");

	if (prompt.length <= MAX_PROMPT_LENGTH) {
		return prompt;
	}

	return `${prompt.slice(0, TRUNCATED_PROMPT_LENGTH)}...`;
}
