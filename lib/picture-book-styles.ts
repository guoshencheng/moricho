export type PictureBookStylePreset = {
	id: string;
	name: string;
	description: string;
	keywords: string;
	matchers: string[];
	baseWeight?: number;
};

type StoryboardSnippet = {
	summarySceneDescription?: string | null;
	detailSceneDescription?: string | null;
};

type StyleInferenceInput = {
	title?: string | null;
	brief?: string | null;
	summary?: string | null;
	prompt?: string | null;
	storyboards?: StoryboardSnippet[];
};

export type StyleInferenceResult = {
	preset: PictureBookStylePreset;
	matchedKeywords: string[];
	score: number;
};

// ============================================================================
// 年龄组和教育目的配置
// ============================================================================

export type AgeGroup = "2-4" | "4-6" | "6-8";

export type EducationalPurpose = {
	id: string;
	label: string;
	ageGroups: AgeGroup[];
};

export const EDUCATIONAL_PURPOSES: EducationalPurpose[] = [
	// 2-4岁：低幼阶段
	{ id: "basic-emotion", label: "基础情绪认知", ageGroups: ["2-4"] },
	{ id: "daily-habits", label: "日常习惯", ageGroups: ["2-4"] },
	{ id: "sensory-experience", label: "感官体验", ageGroups: ["2-4"] },
	{ id: "simple-social", label: "简单社交", ageGroups: ["2-4"] },
	{ id: "security-building", label: "安全感建立", ageGroups: ["2-4"] },
	{ id: "world-recognition", label: "认识世界", ageGroups: ["2-4"] },

	// 4-6岁：学前阶段
	{ id: "emotion-management", label: "情绪管理进阶", ageGroups: ["4-6"] },
	{ id: "social-themes", label: "社交主题", ageGroups: ["4-6"] },
	{ id: "basic-values", label: "初步价值观", ageGroups: ["4-6"] },
	{ id: "habit-building", label: "习惯建立进阶", ageGroups: ["4-6"] },
	{ id: "imagination-exploration", label: "想象力探索", ageGroups: ["4-6"] },
	{ id: "basic-knowledge", label: "初步知识启蒙", ageGroups: ["4-6"] },

	// 6-8岁：早小学阶段
	{ id: "complex-emotion", label: "复杂情绪", ageGroups: ["6-8"] },
	{ id: "abstract-values", label: "抽象价值观", ageGroups: ["6-8"] },
	{ id: "social-challenges", label: "社交难题", ageGroups: ["6-8"] },
	{ id: "knowledge-expansion", label: "知识启蒙扩展", ageGroups: ["6-8"] },
	{ id: "self-growth", label: "自我成长", ageGroups: ["6-8"] },
	{ id: "adventure-growth", label: "轻度冒险＋内在成长", ageGroups: ["6-8"] },
];

export const AGE_GROUPS: { value: AgeGroup; label: string }[] = [
	{ value: "2-4", label: "2-4岁（低幼阶段）" },
	{ value: "4-6", label: "4-6岁（学前阶段）" },
	{ value: "6-8", label: "6-8岁（早小学阶段）" },
];

export function getEducationalPurposesByAge(
	ageGroup: AgeGroup | null,
): EducationalPurpose[] {
	if (!ageGroup) return [];
	return EDUCATIONAL_PURPOSES.filter((purpose) =>
		purpose.ageGroups.includes(ageGroup),
	);
}

export const PICTURE_BOOK_STYLE_PRESETS: PictureBookStylePreset[] = [
	{
		id: "watercolor-dreamy",
		name: "梦幻水彩",
		description: "柔和粉彩色调与轻盈笔触，营造梦幻童话般的朦胧光影。",
		keywords: "watercolor, soft, dreamy, fairy tale",
		matchers: [
			"梦",
			"魔法",
			"星光",
			"月光",
			"森林",
			"花海",
			"云朵",
			"soft",
			"fairy",
			"wonder",
			"gentle",
			"sprout",
		],
		baseWeight: 1.2,
	},
	{
		id: "crayon-texture",
		name: "蜡笔手绘",
		description: "保留颗粒质感与手绘线条，色彩饱满，富有童趣与动感。",
		keywords: "crayon, textured, playful, childlike",
		matchers: [
			"校园",
			"游戏",
			"嬉戏",
			"朋友",
			"小朋友",
			"顽皮",
			"乐园",
			"手工",
			"play",
			"kindergarten",
			"daily",
			"pet",
		],
		baseWeight: 0.8,
	},
	{
		id: "gouache-bold",
		name: "厚涂丙烯",
		description: "大胆笔触与强烈对比的色块，充满力量感与艺术表现力。",
		keywords: "gouache, bold, expressive, painterly",
		matchers: [
			"冒险",
			"勇敢",
			"探险",
			"海盗",
			"旅程",
			"雪山",
			"骑士",
			"巨龙",
			"战斗",
			"hero",
			"quest",
			"explorer",
		],
		baseWeight: 0.9,
	},
	{
		id: "flat-graphic",
		name: "扁平几何",
		description: "干净的几何图形与块面配色，整体风格现代而简洁。",
		keywords: "flat, geometric, modern, graphic",
		matchers: [
			"未来",
			"科技",
			"机器人",
			"太空",
			"城市",
			"航天",
			"实习",
			"赛博",
			"space",
			"robot",
			"modern",
			"graph",
		],
		baseWeight: 0.7,
	},
	{
		id: "ink-wash",
		name: "国风水墨",
		description: "墨水晕染配合留白构图，融入东方神韵与诗意氛围。",
		keywords: "ink, oriental, poetic, wash",
		matchers: [
			"东方",
			"古风",
			"山水",
			"江湖",
			"竹林",
			"诗意",
			"琴",
			"云雾",
			"庙宇",
			"dragon",
			"oriental",
			"poetic",
			"china",
		],
		baseWeight: 0.85,
	},
];

export const DEFAULT_PICTURE_BOOK_STYLE =
	PICTURE_BOOK_STYLE_PRESETS.find(
		(preset) => preset.id === "watercolor-dreamy",
	) || PICTURE_BOOK_STYLE_PRESETS[0];

const isAscii = (text: string) => {
	for (let i = 0; i < text.length; i++) {
		if (text.charCodeAt(i) > 127) return false;
	}
	return true;
};

const includesKeyword = (source: string, keyword: string) => {
	if (!keyword.trim()) return false;
	if (isAscii(keyword)) {
		return source.toLowerCase().includes(keyword.toLowerCase());
	}
	return source.includes(keyword);
};

export function getStylePresetByName(name?: string | null) {
	if (!name) return null;
	return (
		PICTURE_BOOK_STYLE_PRESETS.find((preset) => preset.name === name) || null
	);
}

export function inferStylePresetFromStory(
	input: StyleInferenceInput,
): StyleInferenceResult | null {
	const textChunks = [
		input.title,
		input.brief,
		input.summary,
		input.prompt,
		...(input.storyboards?.flatMap((item) => [
			item.summarySceneDescription,
			item.detailSceneDescription,
		]) || []),
	].filter(Boolean) as string[];

	if (textChunks.length === 0) {
		return null;
	}

	const combined = textChunks.join(" ");
	if (!combined.trim()) {
		return null;
	}

	let bestResult: StyleInferenceResult | null = null;

	for (const preset of PICTURE_BOOK_STYLE_PRESETS) {
		const matchedKeywords = preset.matchers.filter((keyword) =>
			includesKeyword(combined, keyword),
		);
		const diversityBonus = matchedKeywords.length > 2 ? 1 : 0;
		const score =
			(preset.baseWeight ?? 0) + matchedKeywords.length * 2 + diversityBonus;

		if (!bestResult || score > bestResult.score) {
			bestResult = {
				preset,
				matchedKeywords,
				score,
			};
		}
	}

	if (!bestResult) {
		return null;
	}

	if (bestResult.score === 0) {
		return {
			preset: DEFAULT_PICTURE_BOOK_STYLE,
			matchedKeywords: [],
			score: 0.1,
		};
	}

	return bestResult;
}
