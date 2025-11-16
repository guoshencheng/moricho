/**
 * 绘本分类配置
 * 定义各类绘本的元数据和创作规则
 */

export type PictureBookCategoryType =
	| "concept" // 认知/概念类
	| "language" // 英语/语言启蒙类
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
	paceTemplate?: string; // 故事节奏模板（可选）
	requiredFields: {
		label: string;
		key: string;
		type: "text" | "select" | "textarea";
		placeholder?: string;
		options?: { label: string; value: string }[];
		required: boolean;
	}[];
}

export const STORY_SUMMARY_THINKING_CHAIN = [
	"1. 唯一核心主题：明确故事只表达一个核心（如怕黑、分享、勇气），所有段落都围绕该主题展开。",
	"2. 适用年龄：根据目标年龄段决定语言难度与冲突深度，确保孩子能理解并代入。",
	"3. 主角设定：限定为一个主角（动物/孩子/幻想生物），赋予可成长的小缺点作为剧情起点。",
	"4. 一件事件：围绕单一事件展开情节，如第一天上学或找不到心爱玩具，避免并行事件干扰。",
	"5. 情绪曲线：设计起点->上升->高峰->缓和->落点的情绪波形，帮助孩子感知情绪变化。",
	`6. 三幕结构：
   - 开头：设定主角与触发事件
   - 中段：困扰推进并加深情绪
   - 结尾：完成转折、成长、解决并安稳落地`,
	"7. 可画化内容：所有描述都能直接被画面呈现，不写抽象且无法绘制的句子。",
	"8. 节奏模板：根据主题匹配节奏（如情绪类慢高峰、社交类冲突解决、睡前类整体放慢）。",
	"9. 故事完整性检查：主角清晰、主题唯一、情绪曲线完整、事件唯一、结构收束自然。",
];

export const STORYBOARD_THINKING_CHAIN = [
	"1. 总页数确认：确定绘本页数（6-12页或24-32页），并据此规划故事节奏。",
	"2. 一页一个动作/情绪点：每页只呈现一个动作或情绪焦点，保证画面聚焦。",
	`3. 节奏分区（起->承->转->合）：
   - 页1-2：主角与事件引入，节奏快速
   - 页3-5：情绪加深或困扰推进，节奏稳定
   - 页6-7：情绪高峰或冲突，放慢并考虑跨页
   - 页8-9：解决或转折，节奏加快
   - 页10-12：情绪落地结尾，氛围安静`,
	"4. 跨页逻辑：情绪高潮、转折点、大场景要用跨页或全幅大图表现。",
	`5. 画面镜头：
   - 表情近景用于强调情绪
   - 动作中景用于展示行为
   - 环境全景用于营造氛围`,
	"6. 页面转场：动作连续、视线方向统一、场景衔接自然，读者才能顺畅翻页。",
	"7. 可画性检查：避免抽象表达，所有信息都转换为可见的动作、表情或场景。",
	"8. 节奏控制：阅读体验遵循快->慢->快->静的节奏变化。",
	"9. 翻页体验：每页结尾设置推动翻页的悬念或动作未完成点。",
	"10. 分镜总检：确认每页有视觉焦点、主角出场一致、高潮明确、结尾安稳。",
];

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
		paceTemplate: `## 情绪类节奏模板（Emotion Curve）
	
	**目标**：让孩子经历—理解—缓和—落地
	**节奏特征**：慢、感受性强、情绪波形明显
	
	**节奏分布（总共10页）**：
	- 第1-2页：快进入 → 主角当前情绪立即出现（怕黑、生气、难过）
	- 第3-4页：慢渲染 → 环境、动作、表情强化情绪
	- 第5-6页：情绪高峰 → 大跨页，最强情绪（最黑、最生气、最哭点）
	- 第7-8页：缓和平复 → 帮助、发现、理解
	- 第9-10页：安稳收束 → 情绪落地（安心、接受、平静）
	
	**关键词**：慢高峰、大跨页、落在安抚`,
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
		paceTemplate: `## 社交类节奏模板（Social Loop）
	
	**目标**：通过故事体验“如何与别人相处”
	**节奏特征**：轻冲突 + 明显的行动逻辑
	
	**节奏分布（总共10页）**：
	- 第1-2页：快进入 → 出现两个角色 + 关系
	- 第3-4页：小冲突出现 → 争抢、误会、不开心
	- 第5页：冲突升级一点点 → 情绪或动作小升级
	- 第6-7页：解决尝试 → 道歉、协商、等待、轮流
	- 第8页：和解与成功 → 行为示范
	- 第9-10页：关系恢复/提升 → 一起玩、一起笑、一起建构
	
	**关键词**：轻冲突、行为示范、合作画面作为收束`,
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
		paceTemplate: `## 价值观/品格类节奏模板（Growth Arc）
	
	**目标**：呈现一个清晰的“成长点”
	**节奏特征**：弱冲突 + 明显成长瞬间
	
	**节奏分布（总共10页）**：
	- 第1-2页：快进入主角弱点 → 胆小、不敢说不、容易哭
	- 第3-4页：触发事件 → 需要勇气/坚持/诚实的场景
	- 第5页：犹豫、后退、躲避 → 成长前的挣扎
	- 第6-7页：成长瞬间 → 关键动作/决定（必须视觉化）
	- 第8-9页：成果或改变 → 事件解决、表现成长
	- 第10页：稳定落地（新状态） → 主角“新版本”的自己
	
	**关键词**：弱点→触发→挣扎→突破→新自己`,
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
		paceTemplate: `## 习惯养成类节奏模板（Routine Step Model）
	
	**目标**：孩子能“学会并模仿”
	**节奏特征**：动作步骤明确、冲突超低、节奏平稳
	
	**节奏分布（总共10页）**：
	- 第1-2页：提出日常场景 → 晚上要睡觉、吃完饭要刷牙
	- 第3页：主角小小不配合/犹豫 → 可爱的小阻力
	- 第4-5页：引导或方法出现 → 歌曲/游戏/角色帮助
	- 第6-7页：逐步行为过程 → 步骤化分镜（1→2→3→4）
	- 第8页：完成动作 → 做到了
	- 第9-10页：习惯落地 → 平静或奖励性的收束
	
	**关键词**：步骤化、节奏平均、低冲突`,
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
		paceTemplate: `## 成长节点类节奏模板（Transition Curve）
	
	**目标**：让孩子“预演”重要人生事件
	**节奏特征**：情绪起伏比情绪类小，但变化真实
	
	**节奏分布（总共10页）**：
	- 第1-2页：快进入“变化即将发生” → 明天要上幼儿园、要搬家了
	- 第3页：主角情绪 → 担心/不安/期待
	- 第4-5页：新体验登场 → 新环境、新老师、新房间
	- 第6页：短暂的混乱或不适 → 分离瞬间/迷路/不认识
	- 第7-8页：找到支持/亮点 → 有趣的事物/温柔的人
	- 第9页：接受、适应
	- 第10页：稳定落地 → 主角适应后的小成就
	
	**关键词**：预演→体验→不安→亮点→适应`,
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
			}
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
		paceTemplate: `## 睡前类节奏模板（Slow Fade Model）
	
	**目标**：引导睡眠、安抚情绪
	**节奏特征**：超慢、超柔、超稳定
	
	**节奏分布（总共10页）**：
	- 第1-2页：温柔开场、节奏慢
	- 第3-4页：重复节奏（如点名法） → “月亮睡了”、“星星睡了”…
	- 第5-6页：氛围渐暗、动作变慢
	- 第7页：主角准备睡觉
	- 第8-9页：完全安静的画面
	- 第10页：收束在睡着或静止状态
	
	**关键词**：重复、慢、暗、静`,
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
		paceTemplate: `## 科普故事类节奏模板（Discovery Curve）
	
	**目标**：通过故事学习知识，而不是上课
	**节奏特征**：知识点嵌入故事节奏，事件推动知识出现
	
	**节奏分布（总共10页）**：
	- 第1-2页：主角出场 + 好奇点
	- 第3页：遇到一个知识现象 → 雨为什么下、树叶为什么掉
	- 第4-5页：探索 → 尝试、观察
	- 第6页：知识揭示（关键点） → 用画面解释，而不是大段文字
	- 第7-8页：实际体验知识
	- 第9-10页：应用或总结
	
	**关键词**：好奇→探索→揭示→体验→总结`,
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
