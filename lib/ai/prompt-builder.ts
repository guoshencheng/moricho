import {
  SUMMARY_SYSTEM_PROMPT,
  SPLIT_ELEMENTS_SYSTEM_PROMPT,
  STORYBOARD_DETAILS_SYSTEM_PROMPT,
  fillPrompt,
} from "./prompts";
import type { StoryDataStructure, StandardDataItem } from "./standard-data-types";
import type { StepType } from "../types";

/**
 * 将标准化数据转换为可读的文本格式
 */
function formatStandardData(data: StandardDataItem | string, indent = 0): string {
  const spaces = '  '.repeat(indent);
  
  if (typeof data === 'string') {
    return data;
  }
  
  if (Array.isArray(data)) {
    return data.map(item => formatStandardData(item, indent)).join('\n');
  }
  
  if ('label' in data) {
    const label = `${spaces}**${data.label}**:`;
    const content = formatStandardData(data.data, indent + 1);
    return `${label}\n${content}`;
  }
  
  return '';
}

/**
 * 从标准化数据中查找指定 key 的数据项
 */
function findDataItem(data: StoryDataStructure, key: string): StandardDataItem | null {
  if (!data || !Array.isArray(data)) return null;
  
  const item = data.find((d) => {
    if (typeof d === 'object' && 'key' in d) {
      return d.key === key;
    }
    return false;
  });
  
  return item || null;
}

/**
 * 构建三个独立的步骤提示词
 * @param stepType 当前步骤类型
 * @param storyData 已有的故事数据，用于提供上下文
 */
export const buildPrompt = (stepType: StepType, storyData?: StoryDataStructure | null): string => {
  switch (stepType) {
    case 'summary':
      // 第一步：生成故事概要，直接返回提示词
      return SUMMARY_SYSTEM_PROMPT;
      
    case 'elements': {
      // 第二步：生成初步拆解，需要填充故事概要
      const summaryItem = storyData ? findDataItem(storyData, 'summary') : null;
      const storySummary = summaryItem ? formatStandardData(summaryItem) : '未提供故事概要';
      
      return fillPrompt(SPLIT_ELEMENTS_SYSTEM_PROMPT, {
        storySummary,
      });
    }
      
    case 'details': {
      // 第三步：生成分镜详情，需要填充故事概要和初步拆解
      const summaryItem = storyData ? findDataItem(storyData, 'summary') : null;
      const elementsItem = storyData ? findDataItem(storyData, 'elements') : null;
      
      const storySummary = summaryItem ? formatStandardData(summaryItem) : '未提供故事概要';
      const storyElements = elementsItem ? formatStandardData(elementsItem) : '未提供初步拆解';
      
      return fillPrompt(STORYBOARD_DETAILS_SYSTEM_PROMPT, {
        storySummary,
        storyElements,
      });
    }
      
    default:
      return '';
  }
};
