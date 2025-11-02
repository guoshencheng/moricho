/**
 * 标准化数据类型定义
 * 用于统一存储所有三步的故事数据
 */

/**
 * 标准化数据项
 * 递归定义，支持嵌套结构
 */
export type StandardDataItem = 
  | StoryDataItem[]
  | StoryDataItem;

export type StoryDataItem = {
  key?: string;           // 可选的键值，用于数据检索
  label: string;          // 显示标题
  data: StandardDataItem | string
}
/**
 * 完整的故事数据结构
 * 使用数组存储，通过 key 字段区分不同类型的数据
 */
export type StoryDataStructure = StandardDataItem[];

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
 * 将初步拆解转换为标准化格式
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
    label: '初步拆解',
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
 * 从标准化数据数组中查找指定 key 的数据项
 */
export function findDataItem(storyData: StoryDataStructure | null, key: string): StandardDataItem | undefined {
  if (!storyData || !Array.isArray(storyData)) return undefined;
  return storyData.find(item => {
    if (typeof item === 'string' || Array.isArray(item)) return false;
    return item.key === key;
  });
}

/**
 * 合并故事数据
 * 用于逐步更新storyData字段
 * 如果数组中已存在相同 key 的项，则替换；否则追加
 */
export function mergeStoryData(
  existing: StoryDataStructure | null,
  newItem: StandardDataItem
): StoryDataStructure {
  const current = existing || [];
  
  // 确保 existing 是数组
  if (!Array.isArray(current)) {
    console.warn('existing data is not an array, creating new array');
    return [newItem];
  }
  
  // 获取新项的 key
  const newKey = typeof newItem === 'object' && !Array.isArray(newItem) ? newItem.key : undefined;
  
  if (!newKey) {
    console.warn('newItem does not have a key, appending to array');
    return [...current, newItem];
  }
  
  // 查找是否已存在相同 key 的项
  const existingIndex = current.findIndex(item => {
    if (typeof item === 'string' || Array.isArray(item)) return false;
    return item.key === newKey;
  });
  
  // 如果存在，替换；否则追加
  if (existingIndex >= 0) {
    const updated = [...current];
    updated[existingIndex] = newItem;
    return updated;
  }
  
  return [...current, newItem];
}
