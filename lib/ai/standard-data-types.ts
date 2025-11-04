/**
 * @deprecated
 * 此文件已废弃，新代码使用独立的数据表存储（Element, Storyboard, Asset）
 * 保留此文件仅为兼容性考虑
 * 请使用 lib/types.ts 中的新类型定义
 */

import type {
  StoryboardDetail,
  StoryboardImageResult,
  StoryboardSummary,
} from '@/lib/types';

/**
 * @deprecated 使用新的数据表结构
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

export type PictureBookStyle = {
  id: string;
  name: string;
  description?: string;
  palette?: string;
  keywords?: string;
};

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
  styleNotes: string;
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
        { label: '视觉元素', data: detail.visualElements },
        { label: '绘本风格提示', data: detail.styleNotes },
      ]
    }))
  };
}

/**
 * 将绘本风格转换为标准化格式
 */
export function convertStyleToStandard(style: PictureBookStyle): StandardDataItem {
  const detailEntries = [
    style.description ? { label: '描述', data: style.description } : null,
    style.palette ? { label: '色彩倾向', data: style.palette } : null,
    style.keywords ? { label: '关键词', data: style.keywords } : null,
  ].filter(Boolean) as StoryDataItem[];

  return {
    key: 'style',
    label: '绘本风格',
    data: {
      key: style.id,
      label: style.name,
      data: detailEntries.length > 0 ? detailEntries : '用户尚未提供更多描述',
    },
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

function isStoryDataItem(value: unknown): value is StoryDataItem {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && 'label' in value && 'data' in value;
}

function extractStringFromItem(item: StandardDataItem | string | undefined, label: string): string {
  if (!item) return '';
  if (typeof item === 'string') return item;
  if (Array.isArray(item)) {
    const match = item.find((child) => isStoryDataItem(child) && child.label === label);
    if (match && isStoryDataItem(match)) {
      return extractStringFromItem(match.data, label);
    }
    return '';
  }
  if (!isStoryDataItem(item)) return '';
  if (item.label === label && typeof item.data === 'string') {
    return item.data;
  }
  return extractStringFromItem(item.data, label);
}

function parseSummaryIdFromLabel(label: string): string {
  const match = label.match(/\(关联:\s*([^)]+)\)/);
  return match ? match[1].trim() : '';
}

/**
 * 从标准化数据中提取分镜概要列表
 */
export function extractStoryboardSummaries(storyData: StoryDataStructure | null): StoryboardSummary[] {
  const result: StoryboardSummary[] = [];
  const elementsItem = findDataItem(storyData, 'elements');
  if (!elementsItem || typeof elementsItem === 'string') return result;

  const elementsData = (elementsItem as StoryDataItem).data;
  if (!Array.isArray(elementsData)) return result;

  const summariesNode = elementsData.find(
    (entry) => isStoryDataItem(entry) && entry.key === 'storyboardSummaries',
  );
  if (!summariesNode || !isStoryDataItem(summariesNode)) return result;

  const summariesData = summariesNode.data;
  if (!Array.isArray(summariesData)) return result;

  for (const summaryItem of summariesData) {
    if (!isStoryDataItem(summaryItem)) continue;
    const description = extractStringFromItem(summaryItem.data, '场景描述');
    const dialogue = extractStringFromItem(summaryItem.data, '对话');
    result.push({
      id: summaryItem.key ?? '',
      sequence: Number.parseInt(summaryItem.label.replace(/\D+/g, ''), 10) || result.length + 1,
      sceneDescription: description,
      dialogue: dialogue || undefined,
    });
  }

  return result;
}

/**
 * 从标准化数据中提取分镜详情列表
 */
export function extractStoryboardDetails(storyData: StoryDataStructure | null): StoryboardDetail[] {
  const result: StoryboardDetail[] = [];
  const detailsItem = findDataItem(storyData, 'details');
  if (!detailsItem || typeof detailsItem === 'string') return result;

  const detailsData = (detailsItem as StoryDataItem).data;
  if (!Array.isArray(detailsData)) return result;

  for (const detailItem of detailsData) {
    if (!isStoryDataItem(detailItem)) continue;
    const summaryId = parseSummaryIdFromLabel(detailItem.label);
    result.push({
      id: detailItem.key ?? '',
      summaryId: summaryId || '',
      detailedDescription: extractStringFromItem(detailItem.data, '详细描述'),
      cameraAngle: extractStringFromItem(detailItem.data, '镜头角度'),
      characterActions: extractStringFromItem(detailItem.data, '人物动作'),
      visualElements: extractStringFromItem(detailItem.data, '视觉元素'),
      styleNotes: extractStringFromItem(detailItem.data, '绘本风格提示'),
    });
  }

  return result;
}

/**
 * 将分镜图片生成结果转换为标准化格式
 */
export function convertStoryboardImagesToStandard(images: StoryboardImageResult[]): StandardDataItem {
  return {
    key: 'storyboardImages',
    label: '分镜图片',
    data: images.map((image) => ({
      key: image.detailId,
      label: `分镜图片 (关联: ${image.summaryId})`,
      data: [
        { label: '生成状态', data: image.status },
        ...(image.errorMessage ? [{ label: '错误信息', data: image.errorMessage }] : []),
        { label: '任务ID', data: image.taskId },
        { label: '提示词', data: image.prompt },
        ...(image.imageUrls?.length
          ? [{ label: '图片URL', data: image.imageUrls.join('\n') }]
          : []),
        ...(image.base64List?.length
          ? [{ label: '图片Base64', data: image.base64List.join('\n') }]
          : []),
        ...(image.timeElapsed ? [{ label: '耗时', data: image.timeElapsed }] : []),
        { label: '生成时间', data: image.generatedAt },
      ],
    })),
  };
}

/**
 * 从故事数据中提取已有的分镜图片生成结果
 */
export function extractStoryboardImages(storyData: StoryDataStructure | null): StoryboardImageResult[] {
  const imagesItem = findDataItem(storyData, 'storyboardImages');
  if (!imagesItem || typeof imagesItem === 'string') return [];

  const imagesData = (imagesItem as StoryDataItem).data;
  if (!Array.isArray(imagesData)) return [];

  const results: StoryboardImageResult[] = [];

  console.log('imagesData', imagesData);
  for (const item of imagesData) {
    if (!isStoryDataItem(item)) continue;
    const payload: StoryboardImageResult = {
      detailId: item.key ?? '',
      summaryId: parseSummaryIdFromLabel(item.label) || '',
      taskId: '',
      prompt: '',
      status: 'pending',
      generatedAt: '',
    };

    if (Array.isArray(item.data)) {
      for (const entry of item.data) {
        console.log('entry', entry);
        if (!isStoryDataItem(entry) || typeof entry.data !== 'string') continue;
        console.log('entry 11', entry);
        if (entry.label === '任务ID') {
          payload.taskId = entry.data;
        } else if (entry.label === '提示词') {
          payload.prompt = entry.data;
        } else if (entry.label === '生成状态') {
          payload.status = entry.data as StoryboardImageResult['status'];
        } else if (entry.label === '图片URL') {
          payload.imageUrls = entry.data.split('\n').filter(Boolean);
        } else if (entry.label === '图片Base64') {
          payload.base64List = entry.data.split('\n').filter(Boolean);
        } else if (entry.label === '错误信息') {
          payload.errorMessage = entry.data;
        } else if (entry.label === '耗时') {
          payload.timeElapsed = entry.data;
        } else if (entry.label === '生成时间') {
          payload.generatedAt = entry.data;
        }
      }
    }

    results.push(payload);
  }

  return results;
}

/**
 * 从故事数据中提取绘本风格信息
 */
export function extractStyleFromStoryData(storyData: StoryDataStructure | null): PictureBookStyle | null {
  const styleItem = findDataItem(storyData, 'style');
  if (!styleItem) return null;

  if (typeof styleItem === 'string') {
    return {
      id: 'custom-style',
      name: styleItem,
    };
  }

  if (Array.isArray(styleItem)) {
    const first = styleItem[0];
    if (first && typeof first === 'object' && !Array.isArray(first)) {
      const inner = first as StoryDataItem;
      const desc = typeof inner.data === 'string' ? inner.data : undefined;
      return {
        id: inner.key ?? 'custom-style',
        name: inner.label,
        description: desc,
      };
    }
    return null;
  }

  const styleData = styleItem as StoryDataItem;
  const base: PictureBookStyle = {
    id: styleData.key ?? 'custom-style',
    name: styleData.label,
  };

  const styleNode = styleData.data;

  if (typeof styleNode === 'string') {
    return {
      ...base,
      description: styleNode,
    };
  }

  if (Array.isArray(styleNode)) {
    const details = styleNode.reduce<Partial<PictureBookStyle>>((acc, entry) => {
      if (typeof entry === 'object' && !Array.isArray(entry)) {
        const value = typeof entry.data === 'string' ? entry.data : '';
        if (entry.label === '描述') acc.description = value;
        if (entry.label === '色彩倾向') acc.palette = value;
        if (entry.label === '关键词') acc.keywords = value;
      }
      return acc;
    }, {});

    return {
      ...base,
      ...details,
    };
  }

  if (typeof styleNode === 'object' && styleNode) {
    const child = styleNode as StoryDataItem;
    const childData = child.data;
    const result: PictureBookStyle = {
      id: child.key ?? base.id,
      name: child.label,
    };

    if (typeof childData === 'string') {
      result.description = childData;
      return result;
    }

    if (Array.isArray(childData)) {
      for (const entry of childData) {
        if (typeof entry === 'object' && !Array.isArray(entry)) {
          const value = typeof entry.data === 'string' ? entry.data : '';
          if (entry.label === '描述') result.description = value;
          if (entry.label === '色彩倾向') result.palette = value;
          if (entry.label === '关键词') result.keywords = value;
        }
      }
    }

    return result;
  }

  return base;
}
