import { tool } from 'ai';
import { z } from 'zod';
import { updateStory, getStoryById } from '@/lib/db/queries';
import { 
  convertSummaryToStandard, 
  convertElementsToStandard, 
  convertDetailsToStandard,
  mergeStoryData,
  type StoryDataStructure
} from './standard-data-types';

/**
 * 工具1: 更新故事摘要
 * 用于更新故事的标题、简述和概要
 */
export const updateStorySummaryTool = tool({
  description: '更新故事的摘要信息，包括标题、简述和详细概要',
  inputSchema: z.object({
    storyId: z.string().describe('故事的唯一标识符'),
    title: z.string().describe('故事标题'),
    brief: z.string().describe('故事简述，一句话概括故事主题'),
    summary: z.string().describe('故事详细概要，包括背景、角色、情节、主题等'),
  }),
  execute: async ({ storyId, title, brief, summary }: { storyId: string; title: string; brief: string; summary: string }) => {
    try {
      // 获取现有的故事数据
      const storyResult = await getStoryById(storyId);
      let existingData: StoryDataStructure | null = null;
      
      if (storyResult && 'storyData' in storyResult && storyResult.storyData) {
        try {
          existingData = JSON.parse(storyResult.storyData as string);
        } catch (e) {
          console.warn('Failed to parse existing storyData:', e);
        }
      }
      
      // 将概要转换为标准化格式
      const standardSummary = convertSummaryToStandard(summary);
      
      // 合并到现有数据中
      const mergedData = mergeStoryData(existingData, {
        summary: standardSummary
      });

      await updateStory(storyId, {
        title,           // 标题独立存储
        brief,           // 简述独立存储
        storyData: JSON.stringify(mergedData),  // 合并后的标准化数据
      });

      return {
        success: true,
        message: '故事摘要已成功更新',
        data: {
          title,
          brief,
          summary
        },
      };
    } catch (error) {
      console.error('Failed to update story summary:', error);
      return {
        success: false,
        message: '更新故事摘要失败',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  },
});

/**
 * 工具2: 更新故事核心元素
 * 用于更新故事的核心元素和初步分镜信息
 */
export const updateStoryElementsTool = tool({
  description: '更新故事的核心元素，包括角色、物品、场景特征和初步分镜信息',
  inputSchema: z.object({
    storyId: z.string().describe('故事的唯一标识符'),
    characters: z.array(
      z.object({
        id: z.string().describe('角色唯一标识符'),
        name: z.string().describe('角色姓名'),
        appearance: z.string().describe('外貌描述，包括年龄、身高、体型、面容特征等'),
        clothing: z.string().describe('衣物描述，包括衣服款式、颜色、配饰等'),
        personality: z.string().describe('性格特征，包括主要性格、行为特点等'),
      })
    ).describe('关键人物列表'),
    keyItems: z.array(
      z.object({
        id: z.string().describe('物品唯一标识符'),
        name: z.string().describe('物品名称'),
        description: z.string().describe('物品的基本描述'),
        features: z.string().describe('物品的关键特征，包括外观、材质、功能等'),
      })
    ).describe('关键物品列表'),
    sceneFeatures: z.array(
      z.object({
        id: z.string().describe('场景唯一标识符'),
        name: z.string().describe('场景名称'),
        environment: z.string().describe('环境描述，包括地点、周围事物、环境特点等'),
        time: z.string().describe('时间，如白天、夜晚、清晨、黄昏等'),
        atmosphere: z.string().describe('氛围描述，如温馨、神秘、紧张、欢快等'),
      })
    ).describe('场景特征列表'),
    storyboardSummaries: z.array(
      z.object({
        id: z.string().describe('分镜唯一标识符'),
        sequence: z.number().describe('分镜序号，从1开始'),
        sceneDescription: z.string().describe('场景描述，包括场景、人物动作、关键事件'),
        dialogue: z.string().optional().describe('对话内容(可选)'),
      })
    ).describe('分镜概要列表'),
  }),
  execute: async ({ storyId, characters, keyItems, sceneFeatures, storyboardSummaries }: {
    storyId: string;
    characters: Array<{ id: string; name: string; appearance: string; clothing: string; personality: string }>;
    keyItems: Array<{ id: string; name: string; description: string; features: string }>;
    sceneFeatures: Array<{ id: string; name: string; environment: string; time: string; atmosphere: string }>;
    storyboardSummaries: Array<{ id: string; sequence: number; sceneDescription: string; dialogue?: string }>;
  }) => {
    try {
      // 获取现有的故事数据
      const storyResult = await getStoryById(storyId);
      let existingData: StoryDataStructure | null = null;
      
      if (storyResult && 'storyData' in storyResult && storyResult.storyData) {
        try {
          existingData = JSON.parse(storyResult.storyData as string);
        } catch (e) {
          console.warn('Failed to parse existing storyData:', e);
        }
      }
      
      // 将核心元素转换为标准化格式
      const standardElements = convertElementsToStandard({
        characters,
        keyItems,
        sceneFeatures,
        storyboardSummaries,
      });

      // 合并到现有数据中
      const mergedData = mergeStoryData(existingData, {
        elements: standardElements
      });

      await updateStory(storyId, {
        storyData: JSON.stringify(mergedData),
        step: 2, // 更新步骤为第二步
      });

      return {
        success: true,
        message: '故事核心元素已成功更新',
        data: {
          charactersCount: characters.length,
          keyItemsCount: keyItems.length,
          sceneFeaturesCount: sceneFeatures.length,
          storyboardSummariesCount: storyboardSummaries.length,
        },
      };
    } catch (error) {
      console.error('Failed to update story elements:', error);
      return {
        success: false,
        message: '更新故事核心元素失败',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  },
});

/**
 * 工具3: 更新故事分镜详情
 * 用于更新故事的分镜详情列表
 */
export const updateStoryboardDetailsTool = tool({
  description: '更新故事的分镜详情，包括详细场景描述、镜头角度、人物动作和视觉元素',
  inputSchema: z.object({
    storyId: z.string().describe('故事的唯一标识符'),
    details: z.array(
      z.object({
        id: z.string().describe('分镜详情唯一标识符'),
        summaryId: z.string().describe('关联的分镜概要ID'),
        detailedDescription: z.string().describe('详细的场景描述，包括所有细节'),
        cameraAngle: z.string().describe('镜头角度，如近景、远景、特写、俯视、仰视等'),
        characterActions: z.string().describe('人物的具体动作和表情'),
        visualElements: z.string().describe('视觉元素，包括光线、色调、构图等'),
      })
    ).describe('分镜详情列表'),
  }),
  execute: async ({ storyId, details }: {
    storyId: string;
    details: Array<{
      id: string;
      summaryId: string;
      detailedDescription: string;
      cameraAngle: string;
      characterActions: string;
      visualElements: string;
    }>;
  }) => {
    try {
      // 获取现有的故事数据
      const storyResult = await getStoryById(storyId);
      let existingData: StoryDataStructure | null = null;
      
      if (storyResult && 'storyData' in storyResult && storyResult.storyData) {
        try {
          existingData = JSON.parse(storyResult.storyData as string);
        } catch (e) {
          console.warn('Failed to parse existing storyData:', e);
        }
      }
      
      // 将分镜详情转换为标准化格式
      const standardDetails = convertDetailsToStandard(details);

      // 合并到现有数据中
      const mergedData = mergeStoryData(existingData, {
        details: standardDetails
      });

      await updateStory(storyId, {
        storyData: JSON.stringify(mergedData),
        step: 3, // 更新步骤为第三步
        isCompleted: true, // 标记故事已完成
      });

      return {
        success: true,
        message: '故事分镜详情已成功更新',
        data: {
          detailsCount: details.length,
        },
      };
    } catch (error) {
      console.error('Failed to update storyboard details:', error);
      return {
        success: false,
        message: '更新故事分镜详情失败',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  },
});

/**
 * 导出所有工具的集合
 */
export const storyTools = {
  updateStorySummary: updateStorySummaryTool,
  updateStoryElements: updateStoryElementsTool,
  updateStoryboardDetails: updateStoryboardDetailsTool,
};
