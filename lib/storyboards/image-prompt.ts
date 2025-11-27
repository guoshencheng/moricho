interface BuildPromptOptions {
	styleName?: string;
	styleDescription?: string;
	styleKeywords?: string;
}

/**
 * 轻量的分镜数据接口,供服务端 API 和浏览器插件复用。
 */
export interface StoryboardPromptSource {
	summarySceneDescription: string | null;
	detailSceneDescription: string | null;
	detailCameraAngle: string | null;
	characterDescription: string | null;
	detailItemsDescription: string | null;
}

const MAX_PROMPT_LENGTH = 800;
const TRUNCATED_PROMPT_LENGTH = 795;

/**
 * Build the final prompt used for picture book image generation.
 * This logic mirrors the payload sent to the image generation queue.
 */
export function buildStoryboardImagePrompt(
	storyboard: StoryboardPromptSource,
	options: BuildPromptOptions = {},
) {
	const promptParts = [
		storyboard.summarySceneDescription
			? `Scene overview: ${storyboard.summarySceneDescription}`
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
		options.styleName
			? `Overall picture book style: ${options.styleName}`
			: null,
		options.styleDescription
			? `Style description: ${options.styleDescription}`
			: null,
		options.styleKeywords ? `Keywords: ${options.styleKeywords}` : null,
		"Important: Do not render narration in the image. The image should be purely visual without any written content.",
	].filter(Boolean) as string[];

	const prompt = promptParts.join("\n");

	if (prompt.length <= MAX_PROMPT_LENGTH) {
		return prompt;
	}

	return `${prompt.slice(0, TRUNCATED_PROMPT_LENGTH)}...`;
}
