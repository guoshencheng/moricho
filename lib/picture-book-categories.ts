/**
 * 绘本分类配置
 * 定义各类绘本的元数据和创作规则
 */

export type PictureBookCategoryType =
	| "concept" // 认知/概念类
	| "language" // 英语/语言启蒙类
	| "interactive" // 互动类
	| "observation" // 找找看/观察类
	| "wordless" // 无字绘本
	| "emotion" // 情绪教育类
	| "social" // 社交类
	| "character" // 价值观/品格类
	| "habit" // 习惯养成类
	| "milestone" // 成长节点类
	| "bedtime" // 睡前类
	| "science"; // 科普故事类

/**
 * 绘本分类元数据
 */
export interface PictureBookCategory {
	type: PictureBookCategoryType;
	name: string;
	isStoryBased: boolean; // 是否故事类
	description: string;
	contentGuide: {
		title: string;
		items: string[];
	};
	storyboardGuide: {
		title: string;
		items: string[];
	};
	requiredFields: {
		label: string;
		key: string;
		type: "text" | "select" | "textarea";
		placeholder?: string;
		options?: { label: string; value: string }[];
		required: boolean;
	}[];
}

/**
 * 所有绘本分类配置
 */
export const PICTURE_BOOK_CATEGORIES: Record<
	PictureBookCategoryType,
	PictureBookCategory
> = {
	concept: {
		type: "concept",
		name: "认知/概念类",
		isStoryBased: false,
		description: "通过重复和视觉化帮助儿童认知基础概念（颜色、形状、数字等）",
		contentGuide: {
			title: "内容创作 Guide（写作）",
			items: [
				"一本书一个概念",
				"每页一个知识点",
				"文本重复有节奏",
				"概念要能视觉化",
				"内容有明确序列（颜色/大小）",
			],
		},
		storyboardGuide: {
			title: "分镜 Guide（画面/节奏）",
			items: [
				"页面结构稳定统一",
				"背景简洁、主体突出",
				"概念变化清晰可见",
				"最后一页可做集合页",
				"每页构图保持一致",
			],
		},
		requiredFields: [
			{
				label: "适用年龄",
				key: "ageGroup",
				type: "select",
				options: [
					{ label: "0-2岁", value: "0-2" },
					{ label: "2-4岁", value: "2-4" },
					{ label: "4-6岁", value: "4-6" },
				],
				required: true,
			},
			{
				label: "概念主题",
				key: "conceptTheme",
				type: "select",
				options: [
					{ label: "颜色", value: "color" },
					{ label: "形状", value: "shape" },
					{ label: "数字", value: "number" },
					{ label: "动物", value: "animal" },
					{ label: "其他", value: "other" },
				],
				required: true,
			},
			{
				label: "概念排列顺序",
				key: "conceptOrder",
				type: "text",
				placeholder: "如：红橙黄绿蓝紫，或从小到大",
				required: true,
			},
			{
				label: "每页概念清单",
				key: "conceptList",
				type: "textarea",
				placeholder: "列出每页要呈现的概念，每行一个",
				required: true,
			},
			{
				label: "文本模板",
				key: "textTemplate",
				type: "text",
				placeholder: "如：这是__的__",
				required: false,
			},
		],
	},

	language: {
		type: "language",
		name: "英语/语言启蒙类",
		isStoryBased: false,
		description: "通过重复句型和图文对应帮助儿童语言启蒙",
		contentGuide: {
			title: "内容创作 Guide（写作）",
			items: [
				"一个句型贯穿全书",
				"图文一一对应",
				"难度稳定不跳级",
				"每页呈现一个语言点",
			],
		},
		storyboardGuide: {
			title: "分镜 Guide（画面/节奏）",
			items: [
				"每页一个词/句",
				"构图统一，易记忆",
				"视线焦点突出教学点",
				"结尾可做词汇复习页",
			],
		},
		requiredFields: [
			{
				label: "适用年龄",
				key: "ageGroup",
				type: "select",
				options: [
					{ label: "2-4岁", value: "2-4" },
					{ label: "4-6岁", value: "4-6" },
					{ label: "6-8岁", value: "6-8" },
				],
				required: true,
			},
			{
				label: "词汇范围",
				key: "vocabularyRange",
				type: "textarea",
				placeholder: "列出要学习的词汇，每行一个",
				required: true,
			},
			{
				label: "句型结构",
				key: "sentencePattern",
				type: "text",
				placeholder: "如：I can ___",
				required: true,
			},
			{
				label: "难度级别",
				key: "difficultyLevel",
				type: "select",
				options: [
					{ label: "单词级", value: "word" },
					{ label: "短句级", value: "phrase" },
					{ label: "句子级", value: "sentence" },
				],
				required: true,
			},
		],
	},

	interactive: {
		type: "interactive",
		name: "互动类(翻翻/洞洞/机关)",
		isStoryBased: false,
		description: "通过物理互动(翻/拉/滑)增强儿童参与感",
		contentGuide: {
			title: "内容创作 Guide(写作)",
			items: [
				"主体是'操作'而非故事",
				"每页一个互动目标",
				"以提问驱动阅读",
				"操作结果必须'合理+惊喜'",
			],
		},
		storyboardGuide: {
			title: "分镜 Guide(画面/节奏)",
			items: [
				"互动位置与图逻辑一致",
				"'期待-翻开-揭示'三步节奏",
				"避免过多跨页",
				"机关先设定,再绘画",
			],
		},
		requiredFields: [
			{
				label: "适用年龄",
				key: "ageGroup",
				type: "select",
				options: [
					{ label: "0-2岁", value: "0-2" },
					{ label: "2-4岁", value: "2-4" },
					{ label: "4-6岁", value: "4-6" },
				],
				required: true,
			},
			{
				label: "互动方式",
				key: "interactionType",
				type: "select",
				options: [
					{ label: "翻翻", value: "flip" },
					{ label: "拉拉", value: "pull" },
					{ label: "滑滑", value: "slide" },
					{ label: "洞洞", value: "hole" },
					{ label: "触摸", value: "touch" },
				],
				required: true,
			},
			{
				label: "提问结构",
				key: "questionPattern",
				type: "text",
				placeholder: "如：谁藏在这里？",
				required: true,
			},
			{
				label: "安全尺寸要求",
				key: "safeSizeNote",
				type: "text",
				placeholder: "如：翻页部分不小于3cm",
				required: false,
			},
		],
	},

	observation: {
		type: "observation",
		name: "找找看/观察类",
		isStoryBased: false,
		description: "通过大场景和寻找任务锻炼儿童观察力",
		contentGuide: {
			title: "内容创作 Guide（写作）",
			items: [
				"每页一个任务",
				"难度逐页递增",
				"场景丰富但不混乱",
				"任务必须可完成",
			],
		},
		storyboardGuide: {
			title: "分镜 Guide（画面/节奏）",
			items: [
				"大场景构图",
				"目标物自然嵌入",
				"分区设计（更容易找）",
				"最后一页做总挑战",
			],
		},
		requiredFields: [
			{
				label: "适用年龄",
				key: "ageGroup",
				type: "select",
				options: [
					{ label: "2-4岁", value: "2-4" },
					{ label: "4-6岁", value: "4-6" },
					{ label: "6-8岁", value: "6-8" },
				],
				required: true,
			},
			{
				label: "任务类型",
				key: "taskType",
				type: "select",
				options: [
					{ label: "找特定物品", value: "findItem" },
					{ label: "找不同", value: "findDifference" },
					{ label: "数数", value: "counting" },
					{ label: "配对", value: "matching" },
				],
				required: true,
			},
			{
				label: "难度梯度",
				key: "difficultyProgression",
				type: "text",
				placeholder: "如：3个→5个→8个",
				required: true,
			},
			{
				label: "场景主题",
				key: "sceneTheme",
				type: "text",
				placeholder: "如：森林、海洋、城市",
				required: true,
			},
		],
	},

	wordless: {
		type: "wordless",
		name: "无字绘本(图像叙事)",
		isStoryBased: true,
		description: "完全通过画面讲故事,无文字说明",
		contentGuide: {
			title: "内容创作 Guide(写作)",
			items: [
				"全靠画面讲故事",
				"情绪变化必须画得出来",
				"事件推进靠动作与镜头",
				"文字0字,但逻辑清晰",
			],
		},
		storyboardGuide: {
			title: "分镜 Guide(画面/节奏)",
			items: [
				"使用电影式分镜(推拉/近景/远景)",
				"情绪页用大跨页",
				"节奏'快-慢-快-静'",
				"主角视觉一致",
			],
		},
		requiredFields: [
			{
				label: "适用年龄",
				key: "ageGroup",
				type: "select",
				options: [
					{ label: "2-4岁", value: "2-4" },
					{ label: "4-6岁", value: "4-6" },
					{ label: "6-8岁", value: "6-8" },
				],
				required: true,
			},
			{
				label: "主角视觉形象",
				key: "protagonistVisual",
				type: "textarea",
				placeholder: "描述主角的外观特征、颜色、服饰等",
				required: true,
			},
			{
				label: "主线事件",
				key: "mainEvent",
				type: "textarea",
				placeholder: "简述故事的核心事件线",
				required: true,
			},
			{
				label: "情绪曲线",
				key: "emotionalArc",
				type: "text",
				placeholder: "如：平静→好奇→紧张→释然",
				required: true,
			},
		],
	},

	emotion: {
		type: "emotion",
		name: "情绪教育类",
		isStoryBased: true,
		description: "帮助儿童认识和管理情绪(害怕/生气/难过等)",
		contentGuide: {
			title: "内容创作 Guide(写作)",
			items: [
				"一个情绪=一本书",
				"情绪必须从行为呈现(不讲道理)",
				"用一件小事触发",
				"结尾给出'可模仿的解决方式'",
			],
		},
		storyboardGuide: {
			title: "分镜 Guide（画面/节奏）",
			items: [
				"冲突页用跨页",
				"情绪高点放慢节奏",
				"头部/眼神特写加强情绪",
				"结尾用静态安抚画面",
			],
		},
		requiredFields: [
			{
				label: "适用年龄",
				key: "ageGroup",
				type: "select",
				options: [
					{ label: "2-4岁", value: "2-4" },
					{ label: "4-6岁", value: "4-6" },
					{ label: "6-8岁", value: "6-8" },
				],
				required: true,
			},
			{
				label: "情绪类型",
				key: "emotionType",
				type: "select",
				options: [
					{ label: "害怕", value: "fear" },
					{ label: "生气", value: "anger" },
					{ label: "难过", value: "sadness" },
					{ label: "焦虑", value: "anxiety" },
					{ label: "嫉妒", value: "jealousy" },
					{ label: "其他", value: "other" },
				],
				required: true,
			},
			{
				label: "触发事件",
				key: "triggerEvent",
				type: "textarea",
				placeholder: "简述触发该情绪的具体事件",
				required: true,
			},
			{
				label: "解决方式",
				key: "solution",
				type: "textarea",
				placeholder: "描述儿童可以模仿的情绪处理方式",
				required: true,
			},
		],
	},

	social: {
		type: "social",
		name: "社交类",
		isStoryBased: true,
		description: "培养儿童社交技能(分享/合作/冲突解决)",
		contentGuide: {
			title: "内容创作 Guide(写作)",
			items: [
				"围绕一个社交难题",
				"冲突轻度、适龄、安全",
				"给孩子示范可模仿的行为",
				"人际互动清晰",
			],
		},
		storyboardGuide: {
			title: "分镜 Guide(画面/节奏)",
			items: [
				"两角色对位构图(冲突清晰)",
				"行为变化用连续小动作呈现",
				"解决页放轻节奏",
				"结尾展示'关系修复'画面",
			],
		},
		requiredFields: [
			{
				label: "适用年龄",
				key: "ageGroup",
				type: "select",
				options: [
					{ label: "2-4岁", value: "2-4" },
					{ label: "4-6岁", value: "4-6" },
					{ label: "6-8岁", value: "6-8" },
				],
				required: true,
			},
			{
				label: "社交主题",
				key: "socialTheme",
				type: "select",
				options: [
					{ label: "分享", value: "sharing" },
					{ label: "合作", value: "cooperation" },
					{ label: "友谊", value: "friendship" },
					{ label: "冲突解决", value: "conflictResolution" },
					{ label: "礼貌", value: "manners" },
				],
				required: true,
			},
			{
				label: "冲突类型",
				key: "conflictType",
				type: "textarea",
				placeholder: "描述故事中的社交冲突",
				required: true,
			},
			{
				label: "场景设定",
				key: "sceneSetting",
				type: "select",
				options: [
					{ label: "幼儿园", value: "kindergarten" },
					{ label: "家庭", value: "home" },
					{ label: "游乐场", value: "playground" },
					{ label: "其他", value: "other" },
				],
				required: true,
			},
		],
	},

	character: {
		type: "character",
		name: "价值观/品格类",
		isStoryBased: true,
		description: "培养儿童品格(勇气/坚持/诚实等)",
		contentGuide: {
			title: "内容创作 Guide(写作)",
			items: [
				"有'成长缺口'的主角",
				"冲突服务于价值主题",
				"不说教,靠行动呈现",
				"成长必须自然且小规模",
			],
		},
		storyboardGuide: {
			title: "分镜 Guide（画面/节奏）",
			items: [
				"冲突点跨页",
				"成长瞬间可用内心戏+画面放大",
				"结尾呈现变化前后对比",
			],
		},
		requiredFields: [
			{
				label: "适用年龄",
				key: "ageGroup",
				type: "select",
				options: [
					{ label: "4-6岁", value: "4-6" },
					{ label: "6-8岁", value: "6-8" },
					{ label: "8-10岁", value: "8-10" },
				],
				required: true,
			},
			{
				label: "核心价值",
				key: "coreValue",
				type: "select",
				options: [
					{ label: "勇气", value: "courage" },
					{ label: "坚持", value: "perseverance" },
					{ label: "诚实", value: "honesty" },
					{ label: "善良", value: "kindness" },
					{ label: "责任", value: "responsibility" },
					{ label: "其他", value: "other" },
				],
				required: true,
			},
			{
				label: "主角成长点",
				key: "characterGrowth",
				type: "textarea",
				placeholder: "描述主角的成长缺口和成长目标",
				required: true,
			},
			{
				label: "关键冲突",
				key: "keyChalenge",
				type: "textarea",
				placeholder: "描述服务于价值主题的核心冲突",
				required: true,
			},
		],
	},

	habit: {
		type: "habit",
		name: "习惯养成类",
		isStoryBased: true,
		description: "帮助儿童养成生活习惯(刷牙/睡觉/如厕等)",
		contentGuide: {
			title: "内容创作 Guide(写作)",
			items: [
				"行为流程清晰(步骤化)",
				"冲突很轻(孩子能模仿)",
				"情节贴近日常",
				"结尾给出'正确行为'示范",
			],
		},
		storyboardGuide: {
			title: "分镜 Guide（画面/节奏）",
			items: [
				"步骤用连续画面表示",
				"行为说明用图示代替语言",
				"节奏均匀（避免戏剧冲突）",
				"结尾稳定、温和",
			],
		},
		requiredFields: [
			{
				label: "适用年龄",
				key: "ageGroup",
				type: "select",
				options: [
					{ label: "0-2岁", value: "0-2" },
					{ label: "2-4岁", value: "2-4" },
					{ label: "4-6岁", value: "4-6" },
				],
				required: true,
			},
			{
				label: "目标习惯",
				key: "targetHabit",
				type: "select",
				options: [
					{ label: "刷牙", value: "brushTeeth" },
					{ label: "睡觉", value: "sleeping" },
					{ label: "如厕", value: "toilet" },
					{ label: "洗手", value: "washHands" },
					{ label: "收拾玩具", value: "tidyUp" },
					{ label: "其他", value: "other" },
				],
				required: true,
			},
			{
				label: "行为步骤",
				key: "behaviorSteps",
				type: "textarea",
				placeholder: "列出行为的具体步骤，每行一个",
				required: true,
			},
			{
				label: "触发点与结尾",
				key: "triggerAndEnding",
				type: "textarea",
				placeholder: "描述触发该行为的情境和完成后的正向反馈",
				required: false,
			},
		],
	},

	milestone: {
		type: "milestone",
		name: "成长节点类",
		isStoryBased: true,
		description: "帮助儿童应对成长节点(上幼儿园/换牙/迎接弟妹等)",
		contentGuide: {
			title: "内容创作 Guide(写作)",
			items: [
				"围绕'第一次经历'展开",
				"情绪写实(担心/兴奋/害怕)",
				"给孩子可预演的经验",
				"结尾要落在安全感",
			],
		},
		storyboardGuide: {
			title: "分镜 Guide(画面/节奏)",
			items: [
				"开头展示正常状态",
				"中段'新体验'用大场景",
				"结尾回到稳定画面(安抚)",
			],
		},
		requiredFields: [
			{
				label: "适用年龄",
				key: "ageGroup",
				type: "select",
				options: [
					{ label: "2-4岁", value: "2-4" },
					{ label: "4-6岁", value: "4-6" },
					{ label: "6-8岁", value: "6-8" },
				],
				required: true,
			},
			{
				label: "节点场景",
				key: "milestoneEvent",
				type: "select",
				options: [
					{ label: "上幼儿园", value: "kindergarten" },
					{ label: "换牙", value: "losingTooth" },
					{ label: "迎接弟妹", value: "newSibling" },
					{ label: "搬家", value: "moving" },
					{ label: "其他", value: "other" },
				],
				required: true,
			},
			{
				label: "情绪问题",
				key: "emotionalConcern",
				type: "textarea",
				placeholder: "描述儿童可能面临的情绪问题",
				required: true,
			},
			{
				label: "情绪落点",
				key: "emotionalResolution",
				type: "textarea",
				placeholder: "描述如何回归安全感",
				required: true,
			},
		],
	},

	bedtime: {
		type: "bedtime",
		name: "睡前类",
		isStoryBased: true,
		description: "帮助儿童平静入睡的温和故事",
		contentGuide: {
			title: "内容创作 Guide（写作）",
			items: [
				"超低冲突",
				"语言柔和、重复",
				"情节浅、节奏慢",
				"结尾'睡着/安静'必须实现",
			],
		},
		storyboardGuide: {
			title: "分镜 Guide（画面/节奏）",
			items: [
				"全书使用暖色调",
				"画面大量留白（安定感）",
				"分镜逐渐变暗/安静",
				"结尾用最静的画面",
			],
		},
		requiredFields: [
			{
				label: "适用年龄",
				key: "ageGroup",
				type: "select",
				options: [
					{ label: "0-2岁", value: "0-2" },
					{ label: "2-4岁", value: "2-4" },
					{ label: "4-6岁", value: "4-6" },
				],
				required: true,
			},
			{
				label: "节奏方式",
				key: "rhythmPattern",
				type: "select",
				options: [
					{ label: "重复句式", value: "repetitive" },
					{ label: "倒数", value: "countdown" },
					{ label: "渐弱", value: "diminishing" },
				],
				required: true,
			},
			{
				label: "安抚主题",
				key: "soothingTheme",
				type: "text",
				placeholder: "如：星星、月亮、森林夜晚",
				required: true,
			},
		],
	},

	science: {
		type: "science",
		name: "科普故事类",
		isStoryBased: true,
		description: "通过故事传递科学知识",
		contentGuide: {
			title: "内容创作 Guide（写作）",
			items: [
				"知识必须准确",
				"知识通过'主角体验'展示",
				"信息量要可吸收",
				"避免堆砌知识",
			],
		},
		storyboardGuide: {
			title: "分镜 Guide（画面/节奏）",
			items: [
				"知识点=画面可视化",
				"情节承载科学步骤",
				"大场景揭示知识结构",
				"采用'观察视角'镜头",
			],
		},
		requiredFields: [
			{
				label: "适用年龄",
				key: "ageGroup",
				type: "select",
				options: [
					{ label: "4-6岁", value: "4-6" },
					{ label: "6-8岁", value: "6-8" },
					{ label: "8-10岁", value: "8-10" },
				],
				required: true,
			},
			{
				label: "科普主题",
				key: "scienceTopic",
				type: "text",
				placeholder: "如：动物习性、天气现象、植物生长",
				required: true,
			},
			{
				label: "信息深度",
				key: "informationDepth",
				type: "select",
				options: [
					{ label: "基础认知", value: "basic" },
					{ label: "原理简介", value: "intermediate" },
					{ label: "系统讲解", value: "advanced" },
				],
				required: true,
			},
			{
				label: "呈现方式",
				key: "presentationStyle",
				type: "select",
				options: [
					{ label: "故事体验", value: "story" },
					{ label: "场景观察", value: "observation" },
					{ label: "探索发现", value: "discovery" },
				],
				required: true,
			},
		],
	},
};

/**
 * 获取所有分类列表（用于选择器）
 */
export function getAllCategories(): {
	value: PictureBookCategoryType;
	label: string;
	isStoryBased: boolean;
}[] {
	return Object.values(PICTURE_BOOK_CATEGORIES).map((cat) => ({
		value: cat.type,
		label: cat.name,
		isStoryBased: cat.isStoryBased,
	}));
}

/**
 * 根据类型获取分类配置
 */
export function getCategoryByType(
	type: PictureBookCategoryType,
): PictureBookCategory | undefined {
	return PICTURE_BOOK_CATEGORIES[type];
}
