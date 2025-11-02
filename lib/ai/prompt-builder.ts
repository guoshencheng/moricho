import { UNIFIED_STORY_SYSTEM_PROMPT } from "./prompts";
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
 * 构建统一的故事生成提示词
 * @param stepType 当前步骤类型，用于告知 agent 用户所在的页面
 * @param storyData 已有的故事数据，用于提供上下文
 */
export const buildUnifiedPrompt = (params: {
  stepType: StepType;
  storyData?: StoryDataStructure | null;
}): string => {
  const { stepType, storyData } = params;
  
  // 构建当前步骤信息段落
  const stepInfo = getStepInfo(stepType);
  
  // 构建已有数据上下文段落
  const contextInfo = buildContextInfo(storyData, stepType);
  
  // 拼接完整提示词
  return `${UNIFIED_STORY_SYSTEM_PROMPT}

## 当前步骤信息

**当前步骤类型（stepType）**: ${stepType}

${stepInfo}

${contextInfo}`;
};

/**
 * 获取步骤信息描述
 */
function getStepInfo(stepType: StepType): string {
  switch (stepType) {
    case 'summary':
      return `**当前阶段**: 故事概要（第一步）

你现在处于故事创作的**第一步**：生成故事概要。

你的主要任务是：
- 根据用户提供的故事提示，创作一个完整的绘本故事概要
- 包括故事背景、主要角色、故事情节（起因、经过、高潮、结局）、主题思想、目标受众
- 完成后调用 \`updateStorySummary\` 工具保存数据`;
      
    case 'elements':
      return `**当前阶段**: 初步拆解（第二步）

你现在处于故事创作的**第二步**：生成初步拆解。

你的主要任务是：
- 基于已生成的故事概要，提取和设计故事中的初步拆解
- 包括：关键人物（2-5个）、关键物品（1-3个）、场景特征（2-4个）、分镜概要（6-12个分镜）
- 完成后调用 \`updateStoryElements\` 工具保存数据`;
      
    case 'details':
      return `**当前阶段**: 分镜详情（第三步）

你现在处于故事创作的**第三步**：生成分镜详情。

你的主要任务是：
- 基于故事概要和初步拆解，为每个分镜生成详细的绘画指导说明
- 包括：详细描述（包含场景、人物、物品、取景、动作）、镜头角度、人物动作、视觉元素
- 完成后调用 \`updateStoryboardDetails\` 工具保存数据`;
      
    default:
      return '';
  }
}

/**
 * 构建已有数据的上下文信息
 */
function buildContextInfo(storyData: StoryDataStructure | null | undefined, stepType: StepType): string {
  if (!storyData || !Array.isArray(storyData)) {
    return `## 已有数据上下文

目前还没有保存的故事数据。`;
  }
  
  const contextParts: string[] = [];
  contextParts.push('## 已有数据上下文');
  contextParts.push('');
  contextParts.push('以下是已经保存的故事数据，你可以参考这些内容保持一致性：');
  contextParts.push('');
  
  // 查找并格式化概要数据
  const summaryItem = findDataItem(storyData, 'summary');
  if (summaryItem) {
    contextParts.push('### 📝 故事概要');
    contextParts.push(formatStandardData(summaryItem));
    contextParts.push('');
  }
  
  // 查找并格式化初步拆解数据（只在第二步和第三步显示）
  if (stepType === 'elements' || stepType === 'details') {
    const elementsItem = findDataItem(storyData, 'elements');
    if (elementsItem) {
      contextParts.push('### 🎨 初步拆解');
      contextParts.push(formatStandardData(elementsItem));
      contextParts.push('');
    } else if (stepType === 'details') {
      contextParts.push('### ⚠️ 提示');
      contextParts.push('未找到初步拆解数据。请确保在生成分镜详情之前已经完成初步拆解的设计。');
      contextParts.push('');
    }
  }
  
  // 查找并格式化分镜详情数据（只在第三步显示）
  if (stepType === 'details') {
    const detailsItem = findDataItem(storyData, 'details');
    if (detailsItem) {
      contextParts.push('### 🎬 已有分镜详情');
      contextParts.push('以下是一些已生成的分镜详情，你可以参考或在此基础上完善：');
      contextParts.push(formatStandardData(detailsItem));
      contextParts.push('');
    }
  }
  
  if (contextParts.length === 2) {
    contextParts.push('目前还没有保存的故事数据。');
  }
  
  return contextParts.join('\n');
}

/**
 * 向后兼容：旧的 buildPrompt 函数
 * @deprecated 请使用 buildUnifiedPrompt
 */
export const buildPrompt = (stepType: StepType, storyData?: StoryDataStructure | null) => {
  return buildUnifiedPrompt({ stepType, storyData });
}