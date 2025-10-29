import { fillPrompt, SPLIT_ELEMENTS_SYSTEM_PROMPT, STORYBOARD_DETAILS_SYSTEM_PROMPT, SUMMARY_SYSTEM_PROMPT } from "./prompts";
import type { StoryDataStructure, StandardDataItem } from "./standard-data-types";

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

export const buildSummaryPrompt = () => {
  return fillPrompt(SUMMARY_SYSTEM_PROMPT, {})
}

export const buildSplitElementsPrompt = (storyData?: StoryDataStructure | null) => {
  const variables: Record<string, string> = {};
  
  // 如果有故事摘要数据，添加到上下文中
  if (storyData?.summary) {
    variables.storySummary = formatStandardData(storyData.summary);
  } else {
    variables.storySummary = '（暂无故事摘要）';
  }
  
  return fillPrompt(SPLIT_ELEMENTS_SYSTEM_PROMPT, variables)
}

export const buildStoryboardDetailsPrompt = (storyData?: StoryDataStructure | null) => {
  const variables: Record<string, string> = {};
  
  // 如果有故事摘要数据，添加到上下文中
  if (storyData?.summary) {
    variables.storySummary = formatStandardData(storyData.summary);
  } else {
    variables.storySummary = '（暂无故事摘要）';
  }
  
  // 如果有核心元素数据，添加到上下文中
  if (storyData?.elements) {
    variables.storyElements = formatStandardData(storyData.elements);
  } else {
    variables.storyElements = '（暂无核心元素）';
  }
  
  return fillPrompt(STORYBOARD_DETAILS_SYSTEM_PROMPT, variables)
}


export const buildPrompt = (chatType: ChatType, storyData?: StoryDataStructure | null) => {
  switch (chatType) {
    case 'summary':
      return buildSummaryPrompt()
    case 'elements':
      return buildSplitElementsPrompt(storyData)
    case 'details':
      return buildStoryboardDetailsPrompt(storyData)
    default:
      throw new Error(`Invalid chat type: ${chatType}`)
  }
}