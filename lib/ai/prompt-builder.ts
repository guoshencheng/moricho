import {
  SUMMARY_SYSTEM_PROMPT,
  SPLIT_ELEMENTS_SYSTEM_PROMPT,
  STORYBOARD_DETAILS_SYSTEM_PROMPT,
  fillPrompt,
} from "./prompts";
import type { StepType, Element, Storyboard } from "../types";

/**
 * 格式化元素列表为可读文本
 */
function formatElements(elements: Element[]): string {
  if (elements.length === 0) return '无';
  
  const characterElements = elements.filter(e => e.type === 'character');
  const itemElements = elements.filter(e => e.type === 'item');
  const sceneElements = elements.filter(e => e.type === 'scene');
  
  const parts: string[] = [];
  
  if (characterElements.length > 0) {
    parts.push('**关键人物**:');
    characterElements.forEach((char, index) => {
      parts.push(`  ${index + 1}. ${char.name}:`);
      parts.push(`     ${char.description}`);
    });
  }
  
  if (itemElements.length > 0) {
    parts.push('\n**关键物品**:');
    itemElements.forEach((item, index) => {
      parts.push(`  ${index + 1}. ${item.name}:`);
      parts.push(`     ${item.description}`);
    });
  }
  
  if (sceneElements.length > 0) {
    parts.push('\n**场景特征**:');
    sceneElements.forEach((scene, index) => {
      parts.push(`  ${index + 1}. ${scene.name}:`);
      parts.push(`     ${scene.description}`);
    });
  }
  
  return parts.join('\n');
}

/**
 * 格式化分镜概要列表为可读文本
 */
function formatStoryboardSummaries(storyboards: Storyboard[]): string {
  if (storyboards.length === 0) return '无';
  
  const parts: string[] = ['**分镜概要**:'];
  
  // biome-ignore lint/complexity/noForEach: <explanation>
    storyboards.forEach((sb) => {
    parts.push(`  ${sb.sequence}. ${sb.summarySceneDescription || '未提供场景描述'}`);
    if (sb.summaryDialogue) {
      parts.push(`     对话: ${sb.summaryDialogue}`);
    }
  });
  
  return parts.join('\n');
}

/**
 * 构建三个独立的步骤提示词
 * @param stepType 当前步骤类型
 * @param context 上下文数据
 */
export const buildPrompt = (
  stepType: StepType,
  context?: {
    summary?: string | null;
    elements?: Element[];
    storyboards?: Storyboard[];
  },
  isGenerateObjectOnly: boolean = false
): string => {
  switch (stepType) {
    case 'summary':
      // 第一步：生成故事概要，直接返回提示词
      return SUMMARY_SYSTEM_PROMPT;
      
    case 'elements': {
      // 第二步：生成初步拆解，需要填充故事概要
      const storySummary = context?.summary || '未提供故事概要';
      
      return fillPrompt(SPLIT_ELEMENTS_SYSTEM_PROMPT, {
        storySummary,
      });
    }
      
    case 'details': {
      // 第三步：生成分镜详情，需要填充故事概要和初步拆解
      const storySummary = context?.summary || '未提供故事概要';
      
      const elementsText = context?.elements 
        ? formatElements(context.elements)
        : '未提供初步拆解';
      
      const storyboardsText = context?.storyboards
        ? formatStoryboardSummaries(context.storyboards)
        : '未提供分镜概要';
      
      const storyElements = `${elementsText}\n\n${storyboardsText}`;

      console.log('storyElements', storyElements);
      console.log('storySummary', storySummary);
      
      return fillPrompt(STORYBOARD_DETAILS_SYSTEM_PROMPT, {
        storySummary,
        storyElements,
        outputFormat: isGenerateObjectOnly ? '调用工具提交结果' : `
- 请使用 Markdown 格式输出，使用标题、列表、加粗等格式让内容更清晰
- 使用 ## 作为主要章节标题
- 使用 ### 作为子标题
- 使用有序列表或无序列表展示要点`,
      });
    }
      
    default:
      return '';
  }
};
