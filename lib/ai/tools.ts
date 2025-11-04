import { tool } from 'ai';
import { z } from 'zod';
import { updateStory, updateStoryStyle } from '@/lib/db/queries';
import { batchCreateElements } from '@/lib/db/element-queries';
import { batchCreateStoryboards, batchUpdateStoryboards, getStoryboardsByStoryId } from '@/lib/db/storyboard-queries';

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
    const storyId = ctx.storyId;
    try {
      // 直接更新故事表字段
      await updateStory(storyId, {
        title,
        brief,
        summary,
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
    const storyId = ctx.storyId;
    try {
      // 1. 创建元素记录
      const elements = [
        // 人物元素
        ...characters.map((char, index) => ({
          storyId,
          type: 'character' as const,
          name: char.name,
          description: `外貌: ${char.appearance}\n衣物: ${char.clothing}\n性格: ${char.personality}`,
          sequence: index,
        })),
        // 物品元素
        ...keyItems.map((item, index) => ({
          storyId,
          type: 'item' as const,
          name: item.name,
          description: `${item.description}\n特征: ${item.features}`,
          sequence: index,
        })),
        // 场景元素
        ...sceneFeatures.map((scene, index) => ({
          storyId,
          type: 'scene' as const,
          name: scene.name,
          description: `环境: ${scene.environment}\n时间: ${scene.time}\n氛围: ${scene.atmosphere}`,
          sequence: index,
        })),
      ];

      await batchCreateElements(elements);

      // 2. 创建分镜概要记录
      const storyboards = storyboardSummaries.map((summary) => ({
        storyId,
        sequence: summary.sequence,
        summarySceneDescription: summary.sceneDescription,
        summaryDialogue: summary.dialogue,
      }));

      await batchCreateStoryboards(storyboards);

      // 3. 更新故事步骤
      await updateStory(storyId, {
        step: 2,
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
        sequence: z.number().describe('分镜序号'),
        detailedDescription: z.string().describe('详细的场景描述，包括所有细节'),
        cameraAngle: z.string().describe('镜头角度，如近景、远景、特写、俯视、仰视等'),
        characterActions: z.string().describe('人物的具体动作和表情'),
        itemsDescription: z.string().optional().describe('物品相关描述（可选）'),
        visualElements: z.string().describe('视觉元素，包括光线、色调、构图等'),
      })
    ).describe('分镜详情列表'),
  }),
  execute: async ({ details }: {
    details: Array<{
      sequence: number;
      detailedDescription: string;
      cameraAngle: string;
      characterActions: string;
      itemsDescription?: string;
      visualElements: string;
    }>;
  }) => {
    const storyId = ctx.storyId;
    try {
      // 1. 获取现有的分镜列表
      const storyboards = await getStoryboardsByStoryId(storyId);
      
      // 2. 创建序号到分镜ID的映射
      const sequenceToIdMap = new Map(
        storyboards.map((sb) => [sb.sequence, sb.id])
      );
      
      // 3. 准备批量更新数据
      const updates = details.map((detail) => {
        const storyboardId = sequenceToIdMap.get(detail.sequence);
        if (!storyboardId) {
          throw new Error(`Storyboard with sequence ${detail.sequence} not found`);
        }
        
        return {
          id: storyboardId,
          data: {
            detailSceneDescription: detail.detailedDescription,
            detailCameraAngle: detail.cameraAngle,
            detailCharacterActions: detail.characterActions,
            detailItemsDescription: detail.itemsDescription || null,
            detailVisualElements: detail.visualElements,
          },
        };
      });
      
      // 4. 批量更新分镜详情
      await batchUpdateStoryboards(updates);
      
      // 5. 更新故事步骤
      await updateStory(storyId, {
        step: 3,
        isCompleted: true,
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
    name: z.string().describe('风格名称，便于在后续阶段引用'),
    description: z.string().optional().describe('风格的详细描述或灵感来源'),
    keywords: z.string().optional().describe('与风格相关的关键词，便于生成画面'),
  }),
  execute: async ({ name, description, keywords }) => {
    const storyId = ctx.storyId;
    try {
      // 直接更新故事表的风格字段
      await updateStoryStyle(storyId, {
        name,
        description,
        keywords,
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
