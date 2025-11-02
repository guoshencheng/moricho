import { tool } from 'ai';
import { z } from 'zod';
import { updateStory, getStoryById } from '@/lib/db/queries';
import {
  convertSummaryToStandard,
  convertElementsToStandard,
  convertDetailsToStandard,
  convertStyleToStandard,
  mergeStoryData,
  type StoryDataStructure,
} from './standard-data-types';

/**
 * 工具1: 更新故事摘要
 * 用于更新故事的标题、简述和概要
 */
export const updateStorySummaryTool = (ctx: {
  storyId: string;
}) => tool({
  description: '更新故事的摘要信息，包括标题、简述和详细概要',
  inputSchema: z.object({
    title: z.string().describe('故事标题'),
    brief: z.string().describe('故事简述，一句话概括故事主题'),
    summary: z.string().describe('故事详细概要，包括背景、角色、情节、主题等'),
  }),
  execute: async ({ title, brief, summary }: { title: string; brief: string; summary: string }) => {
    const storyId = ctx.storyId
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
      const mergedData = mergeStoryData(existingData, standardSummary);

      await updateStory(storyId, {
        title,           // 标题独立存储
        brief,           // 简述独立存储
        storyData: JSON.stringify(mergedData),  // 合并后的标准化数据
      });

      return {
        success: true,
        message: '故事摘要已成功更新',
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
 * 工具2: 更新故事初步拆解
 * 用于更新故事的初步拆解和初步分镜信息
 */
export const updateStoryElementsTool = (ctx: { storyId: string }) => tool({
  description: '更新故事的初步拆解，包括角色、物品、场景特征和初步分镜信息',
  inputSchema: z.object({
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
    )
      .min(6, '至少提供6个分镜概要')
      .max(12, '最多提供12个分镜概要')
      .describe('分镜概要列表'),
  }),
  execute: async ({ characters, keyItems, sceneFeatures, storyboardSummaries }: {
    characters: Array<{ id: string; name: string; appearance: string; clothing: string; personality: string }>;
    keyItems: Array<{ id: string; name: string; description: string; features: string }>;
    sceneFeatures: Array<{ id: string; name: string; environment: string; time: string; atmosphere: string }>;
    storyboardSummaries: Array<{ id: string; sequence: number; sceneDescription: string; dialogue?: string }>;
  }) => {
    try {
      // 获取现有的故事数据
      const storyId = ctx.storyId
      const storyResult = await getStoryById(storyId);
      let existingData: StoryDataStructure | null = null;
      
      if (storyResult && 'storyData' in storyResult && storyResult.storyData) {
        try {
          existingData = JSON.parse(storyResult.storyData as string);
        } catch (e) {
          console.warn('Failed to parse existing storyData:', e);
        }
      }
      
      // 将初步拆解转换为标准化格式
      const standardElements = convertElementsToStandard({
        characters,
        keyItems,
        sceneFeatures,
        storyboardSummaries,
      });

      // 合并到现有数据中
      const mergedData = mergeStoryData(existingData, standardElements);

      await updateStory(storyId, {
        storyData: JSON.stringify(mergedData),
        step: 2, // 更新步骤为第二步
      });

      return {
        success: true,
        message: '故事初步拆解已成功更新',
      };
    } catch (error) {
      console.error('Failed to update story elements:', error);
      return {
        success: false,
        message: '更新故事初步拆解失败',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  },
});

/**
 * 工具3: 更新故事分镜详情
 * 用于更新故事的分镜详情列表
 */
export const updateStoryboardDetailsTool = (ctx: { storyId: string }) => tool({
  description: '更新故事的分镜详情，包括详细场景描述、镜头角度、人物动作和视觉元素',
  inputSchema: z.object({
    details: z.array(
      z.object({
        id: z.string().describe('分镜详情唯一标识符'),
        summaryId: z.string().describe('关联的分镜概要ID'),
        detailedDescription: z.string().describe('详细的场景描述，包括所有细节'),
        cameraAngle: z.string().describe('镜头角度，如近景、远景、特写、俯视、仰视等'),
        characterActions: z.string().describe('人物的具体动作和表情'),
        visualElements: z.string().describe('视觉元素，包括光线、色调、构图等'),
        styleNotes: z.string().describe('绘本风格提示，说明该分镜应体现的风格特征、色彩或笔触'),
      })
    ).describe('分镜详情列表'),
  }),
  execute: async ({ details }: {
    details: Array<{
      id: string;
      summaryId: string;
      detailedDescription: string;
      cameraAngle: string;
      characterActions: string;
      visualElements: string;
      styleNotes: string;
    }>;
  }) => {
    const storyId = ctx.storyId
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
      const mergedData = mergeStoryData(existingData, standardDetails);

      await updateStory(storyId, {
        storyData: JSON.stringify(mergedData),
        step: 3, // 更新步骤为第三步
        isCompleted: true, // 标记故事已完成
      });

      return {
        success: true,
        message: '故事分镜详情已成功更新',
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
 * 工具4: 更新绘本风格
 * 用于设置或更新整个故事的绘本视觉风格
 */
export const updateStoryStyleTool = (ctx: { storyId: string }) => tool({
  description: '设置或更新绘本的视觉风格，请提供风格名称和简要描述',
  inputSchema: z.object({
    id: z.string().describe('风格唯一标识符，可使用预设ID或自定义'),
    name: z.string().describe('风格名称，便于在后续阶段引用'),
    description: z.string().optional().describe('风格的详细描述或灵感来源'),
    palette: z.string().optional().describe('色彩倾向或配色参考'),
    keywords: z.string().optional().describe('与风格相关的关键词，便于生成画面'),
  }),
  execute: async ({ id, name, description, palette, keywords }) => {
    const storyId = ctx.storyId;
    try {
      const storyResult = await getStoryById(storyId);
      let existingData: StoryDataStructure | null = null;

      if (storyResult && 'storyData' in storyResult && storyResult.storyData) {
        try {
          existingData = JSON.parse(storyResult.storyData as string);
        } catch (e) {
          console.warn('Failed to parse existing storyData:', e);
        }
      }

      const standardStyle = convertStyleToStandard({
        id,
        name,
        description,
        palette,
        keywords,
      });

      const mergedData = mergeStoryData(existingData, standardStyle);

      await updateStory(storyId, {
        storyData: JSON.stringify(mergedData),
      });

      return {
        success: true,
        message: '绘本风格已成功更新',
      };
    } catch (error) {
      console.error('Failed to update story style:', error);
      return {
        success: false,
        message: '更新绘本风格失败',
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
  updateStoryStyle: updateStoryStyleTool,
};
