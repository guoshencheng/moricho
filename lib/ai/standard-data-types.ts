/**
 * 标准化数据类型定义
 * 用于统一存储所有三步的故事数据
 */

/**
 * 标准化数据项
 * 递归定义，支持嵌套结构
 */
export type StandardDataItem = 
  | StandardDataItem[]
  | {
      key?: string;           // 可选的键值，用于数据检索
      label: string;          // 显示标题
      data: StandardDataItem | string | StandardDataItem[];
    };

/**
 * 完整的故事数据结构
 */
export interface StoryDataStructure {
  summary?: StandardDataItem;   // 第一步：故事摘要数据
  elements?: StandardDataItem;  // 第二步：核心元素数据
  details?: StandardDataItem;   // 第三步：分镜详情数据
}

/**
 * 将故事摘要转换为标准化格式
 */
export function convertSummaryToStandard(summary: string): StandardDataItem {
  return {
    key: 'summary',
    label: '故事概要',
    data: summary
  };
}

/**
 * 将核心元素转换为标准化格式
 */
export function convertElementsToStandard(elements: {
  characters: Array<{
    id: string;
    name: string;
    appearance: string;
    clothing: string;
    personality: string;
  }>;
  keyItems: Array<{
    id: string;
    name: string;
    description: string;
    features: string;
  }>;
  sceneFeatures: Array<{
    id: string;
    name: string;
    environment: string;
    time: string;
    atmosphere: string;
  }>;
  storyboardSummaries: Array<{
    id: string;
    sequence: number;
    sceneDescription: string;
    dialogue?: string;
  }>;
}): StandardDataItem {
  return {
    key: 'elements',
    label: '核心元素',
    data: [
      {
        key: 'characters',
        label: '关键人物',
        data: elements.characters.map(char => ({
          key: char.id,
          label: char.name,
          data: [
            { label: '外貌', data: char.appearance },
            { label: '衣物', data: char.clothing },
            { label: '性格', data: char.personality }
          ]
        }))
      },
      {
        key: 'keyItems',
        label: '关键物品',
        data: elements.keyItems.map(item => ({
          key: item.id,
          label: item.name,
          data: [
            { label: '描述', data: item.description },
            { label: '特征', data: item.features }
          ]
        }))
      },
      {
        key: 'sceneFeatures',
        label: '场景特征',
        data: elements.sceneFeatures.map(scene => ({
          key: scene.id,
          label: scene.name,
          data: [
            { label: '环境', data: scene.environment },
            { label: '时间', data: scene.time },
            { label: '氛围', data: scene.atmosphere }
          ]
        }))
      },
      {
        key: 'storyboardSummaries',
        label: '分镜概要',
        data: elements.storyboardSummaries.map(board => ({
          key: board.id,
          label: `分镜 ${board.sequence}`,
          data: [
            { label: '场景描述', data: board.sceneDescription },
            ...(board.dialogue ? [{ label: '对话', data: board.dialogue }] : [])
          ]
        }))
      }
    ]
  };
}

/**
 * 将分镜详情转换为标准化格式
 */
export function convertDetailsToStandard(details: Array<{
  id: string;
  summaryId: string;
  detailedDescription: string;
  cameraAngle: string;
  characterActions: string;
  visualElements: string;
}>): StandardDataItem {
  return {
    key: 'details',
    label: '分镜详情',
    data: details.map(detail => ({
      key: detail.id,
      label: `分镜详情 (关联: ${detail.summaryId})`,
      data: [
        { label: '详细描述', data: detail.detailedDescription },
        { label: '镜头角度', data: detail.cameraAngle },
        { label: '人物动作', data: detail.characterActions },
        { label: '视觉元素', data: detail.visualElements }
      ]
    }))
  };
}

/**
 * 从标准化数据中提取原始数据
 * 用于向后兼容或数据导出
 */
export function extractFromStandard(storyData: StoryDataStructure) {
  return {
    summary: storyData.summary,
    elements: storyData.elements,
    details: storyData.details
  };
}

/**
 * 合并故事数据
 * 用于逐步更新storyData字段
 */
export function mergeStoryData(
  existing: StoryDataStructure | null,
  updates: Partial<StoryDataStructure>
): StoryDataStructure {
  const current = existing || {};
  return {
    ...current,
    ...updates
  };
}
