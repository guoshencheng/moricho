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
  description: [
    '更新故事的初步拆解，包括角色、物品、场景特征和初步分镜信息。',
    '请按以下格式提供数据：',
    '1. 角色列表（characters）：字符串数组，格式示例“角色名：外貌(身高、体型、显著特征、颜色)、衣着(材质、色彩、配饰)、性格(行为习惯、情绪表现)”。',
    '2. 物品列表（keyItems）：字符串数组，格式示例“物品名：基本描述(用途/故事意义)、关键特征(材质、形状、尺寸、颜色、纹理)”。',
    '3. 场景列表（sceneFeatures）：字符串数组，格式示例“场景名：环境(地点布局、光线、天气)、时间(昼夜/季节)、氛围(情绪色调、背景声、细节元素)”。',
    '4. 分镜概要（storyboardSummaries）：包含 id、sequence、sceneDescription、dialogue 的对象数组。',
  ].join('\n'),
  inputSchema: z.object({
    characters: z
      .array(z.string().min(1))
      .describe('关键人物列表，字符串格式示例：“角色名：外貌(身高/体型/颜色/特征)、衣着(材质/色彩/配饰)、性格(行为/情绪)”'),
    keyItems: z
      .array(z.string().min(1))
      .describe('关键物品列表，字符串格式示例：“物品名：用途/故事作用；特征(材质/形状/尺寸/颜色/纹理)”'),
    sceneFeatures: z
      .array(z.string().min(1))
      .describe('场景特征列表，字符串格式示例：“场景名：环境(布局/光线/天气)、时间(昼夜/季节)、氛围(情绪色调/背景声/细节)”'),
    storyboardSummaries: z.array(
      z.object({
        id: z.string().describe('分镜唯一标识符'),
        sequence: z.number().describe('分镜序号，从1开始'),
        sceneDescription: z.string().describe('场景描述，包括场景、人物动作、关键事件'),
        dialogue: z.string().optional().describe('对话内容(可选)'),
      })
    )
      .length(6, '必须提供6个分镜概要')
      .describe('分镜概要列表（固定6个）'),
  }),
  execute: async ({ characters, keyItems, sceneFeatures, storyboardSummaries }: {
    characters: string[];
    keyItems: string[];
    sceneFeatures: string[];
    storyboardSummaries: Array<{ id: string; sequence: number; sceneDescription: string; dialogue?: string }>;
  }) => {
    const storyId = ctx.storyId;
    try {
      const normalizeEntry = (value: string, fallbackPrefix: string, index: number) => {
        const trimmed = value.trim();
        if (!trimmed) return null;

        const separators = ['：', ':', '-', '—', '|'];
        for (const separator of separators) {
          const position = trimmed.indexOf(separator);
          if (position !== -1) {
            const name = trimmed.slice(0, position).trim();
            const description = trimmed.slice(position + separator.length).trim();
            if (name && description) {
              return { name, description };
            }
          }
        }

        return {
          name: `${fallbackPrefix}${index + 1}`,
          description: trimmed,
        };
      };

      // 1. 创建元素记录
      const elements = [
        // 人物元素
        ...characters
          .map((entry, index) => normalizeEntry(entry, '角色', index))
          .filter((entry): entry is { name: string; description: string } => Boolean(entry))
          .map((char, index) => ({
            type: 'character' as const,
            name: char.name,
            description: char.description,
            sequence: index,
          })),
        // 物品元素
        ...keyItems
          .map((entry, index) => normalizeEntry(entry, '物品', index))
          .filter((entry): entry is { name: string; description: string } => Boolean(entry))
          .map((item, index) => ({
            type: 'item' as const,
            name: item.name,
            description: item.description,
            sequence: index,
          })),
        // 场景元素
        ...sceneFeatures
          .map((entry, index) => normalizeEntry(entry, '场景', index))
          .filter((entry): entry is { name: string; description: string } => Boolean(entry))
          .map((scene, index) => ({
            type: 'scene' as const,
            name: scene.name,
            description: scene.description,
            sequence: index,
          })),
      ];

      await batchCreateElements(storyId, elements);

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
  description: '更新故事的分镜详情，包括场景描述、镜头信息、人物信息、物品信息和视觉元素',
  inputSchema: z.object({
    details: z.array(
      z.object({
        sequence: z.number().describe('分镜序号'),
        detailedDescription: z.string().describe('场景、人物动作、事件的描述'),
        cameraAngle: z.string().describe('镜头信息，包括景别、角度、视角'),
        characterDescription: z.string().describe('人物的详细信息，包括外貌、衣着、表情、情绪'),
        itemsDescription: z.string().optional().describe('物品详细信息（可选）'),
        visualElements: z.string().describe('视觉元素，包括色彩、光线、构图焦点等'),
        narration: z.string().max(10).describe('分镜旁白，最多10个字'),
      })
    ).describe('分镜详情列表'),
  }),
  execute: async ({ details }: {
    details: Array<{
      sequence: number;
      detailedDescription: string;
      cameraAngle: string;
      characterDescription: string;
      itemsDescription?: string;
      visualElements: string;
      narration: string;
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
            characterDescription: detail.characterDescription,
            detailItemsDescription: detail.itemsDescription || undefined,
            detailVisualElements: detail.visualElements,
            narration: detail.narration,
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
