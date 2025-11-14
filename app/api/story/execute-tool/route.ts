import { generateObject } from 'ai';
import { z } from 'zod';
import { auth } from '@/app/(auth)/auth';
import { getMessagesByStoryId, getStoryById, updateStory, updateStoryStyle } from '@/lib/db/queries';
import { getElementsByStoryId } from '@/lib/db/element-queries';
import { getStoryboardsByStoryId, batchCreateStoryboards, batchUpdateStoryboards } from '@/lib/db/storyboard-queries';
import { batchCreateElements } from '@/lib/db/element-queries';
import { myProvider, getModelName } from '@/lib/ai/providers';
import { buildPrompt } from '@/lib/ai/prompt-builder';
import { getToolSchema } from '@/lib/ai/tool-schemas';
import { parseMessagesHistory } from '@/lib/ai/chat-utils';
import type { StepType } from '@/lib/types';
import type { UpdateStorySummaryParams, UpdateStoryElementsParams, UpdateStoryboardDetailsParams } from '@/lib/ai/tool-schemas';
import { MAX_NARRATION_LENGTH } from '@/lib/constants';

// 增加超时时间，因为并发处理多个分镜可能需要较长时间
export const maxDuration = 120;

/**
 * 执行工具的核心逻辑（从原 tools.ts 提取）
 */
async function executeToolLogic(
  toolName: string,
  // biome-ignore lint/suspicious/noExplicitAny: 工具参数类型不确定
  params: any,
  storyId: string
) {
  switch (toolName) {
    case 'updateStorySummary': {
      const { title, brief, summary } = params as UpdateStorySummaryParams;
      await updateStory(storyId, { title, brief, summary });
      return { success: true, message: '故事摘要已成功更新' };
    }

    case 'updateStoryElements': {
      const { characters, keyItems, sceneFeatures, storyboardSummaries } = params as UpdateStoryElementsParams;
      
      // 标准化入参的辅助函数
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

      // 创建元素记录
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

      // 创建分镜概要记录
      const storyboards = storyboardSummaries.map((summary) => ({
        storyId,
        sequence: summary.sequence,
        summarySceneDescription: summary.sceneDescription,
        summaryDialogue: summary.dialogue,
      }));

      await batchCreateStoryboards(storyboards);

      // 更新故事步骤
      await updateStory(storyId, { step: 2 });

      return { success: true, message: '故事初步拆解已成功更新' };
    }

    case 'updateStoryboardDetails': {
      const { details } = params as UpdateStoryboardDetailsParams;
      
      // 获取现有的分镜列表
      const storyboards = await getStoryboardsByStoryId(storyId);
      
      // 创建序号到分镜ID的映射
      const sequenceToIdMap = new Map(
        storyboards.map((sb) => [sb.sequence, sb.id])
      );
      
      // 准备批量更新数据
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
      
      // 批量更新分镜详情
      await batchUpdateStoryboards(updates);
      
      // 更新故事步骤
      await updateStory(storyId, {
        step: 3,
        isCompleted: true,
      });

      return { success: true, message: '故事分镜详情已成功更新' };
    }

    default:
      throw new Error(`Unknown tool: ${toolName}`);
  }
}

/**
 * 带重试机制的工具执行
 */
async function executeToolWithRetry(
  toolName: string,
  // biome-ignore lint/suspicious/noExplicitAny: 工具参数类型不确定
  params: any,
  storyId: string,
  maxRetries = 2
) {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await executeToolLogic(toolName, params, storyId);
      return {
        success: true,
        result,
        retryCount: attempt,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      console.error(`Tool execution attempt ${attempt + 1} failed:`, lastError);
      
      // 如果还有重试机会，等待一小段时间后重试
      if (attempt < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
      }
    }
  }
  
  // 所有重试都失败
  return {
    success: false,
    error: lastError?.message || 'Tool execution failed after retries',
    retryCount: maxRetries,
  };
}

/**
 * 根据 toolName 推断 stepType
 */
function inferStepTypeFromToolName(toolName: string): StepType {
  switch (toolName) {
    case 'updateStorySummary':
      return 'summary';
    case 'updateStoryElements':
      return 'elements';
    case 'updateStoryboardDetails':
      return 'details';
    default:
      throw new Error(`Unknown tool name: ${toolName}`);
  }
}

/**
 * 根据 toolName 构建特定的指令提示
 */
function buildToolSpecificPrompt(toolName: string): string {
  switch (toolName) {
    case 'updateStorySummary':
      return `请生成故事概要的参数，包括：
- title: 故事标题（简短、吸引人）
- brief: 故事简述（一句话概括故事主题和核心内容）
- summary: 故事详细概要（包括背景、角色、情节、主题等完整信息）

注意：所有三个字段都是必需的，请确保都提供内容。`;
      
    case 'updateStoryElements':
      return `请生成故事初步拆解的参数，包括：
- characters: 关键人物列表（字符串数组，格式："角色名：外貌(身高/体型/颜色/特征)、衣着(材质/色彩/配饰)、性格(行为/情绪)"）
- keyItems: 关键物品列表（字符串数组，格式："物品名：用途/故事作用；特征(材质/形状/尺寸/颜色/纹理)"）
- sceneFeatures: 场景特征列表（字符串数组，格式："场景名：环境(布局/光线/天气)、时间(昼夜/季节)、氛围(情绪色调/背景声/细节)"）
- storyboardSummaries: 分镜概要列表（对象数组，每个包含 id、sequence、sceneDescription、dialogue）

注意：至少提供 6 个，最多 12 个分镜概要。`;
      
    case 'updateStoryboardDetails':
      return `请生成故事分镜详情的参数，包括：
- details: 分镜详情列表（对象数组）

每个分镜详情对象必须包含以下字段（都是字符串类型，不要使用嵌套对象）：
1. sequence: 分镜序号（数字）
2. detailedDescription: 场景、人物动作、事件描述（字符串）- 描述场景在哪里、人物在做什么、发生了什么事件
3. cameraAngle: 镜头信息（字符串）- 包括景别（近景/中景/全景/特写）、角度（平视/俯视/仰视）、视角
4. characterDescription: 人物详细信息（字符串）- 引用人物列表中的设定，整理人物的外貌、身形、衣着等稳定特征
5. itemsDescription: 物品详细信息（可选字符串）- 物品名称、材质、颜色、尺寸、特征等详细描述
6. visualElements: 视觉元素（字符串）- 色彩、光线、构图焦点等
7. narration: 分镜旁白（字符串）- 用于描述当前分镜的核心内容，必须严格控制字数，最多${MAX_NARRATION_LENGTH}个字

注意：人物的表情、情绪、动作等动态信息请放在 detailedDescription 字段中。

**重要**：所有字段都必须是纯文本字符串，不要使用 JSON 对象或嵌套结构。
示例：
{
  "sequence": 1,
  "detailedDescription": "在河边的钓鱼点，河岸边有几块石头，水面平静。小猫坐在石头上，双手握住钓鱼竿，目光专注地注视水面，耐心等待鱼儿上钩。",
  "cameraAngle": "近景，平视视角",
  "characterDescription": "小猫毛色为浅棕色，耳朵尖带一点白色，眼睛呈明亮的绿色。常穿蓝色小背心，尾巴末端带白色斑点，肩上背着迷你鱼篓。",
  "itemsDescription": "钓鱼竿：细长竹制，约1米长，顶端系红色鱼线，竿身竹黄色",
  "visualElements": "以绿色和蓝色为主色调，柔和光线强调水面宁静，焦点集中在小猫和钓鱼竿",
  "narration": "小猫在河边开心的钓鱼"
}

注意：为每个已有的分镜提供详细描述。`;
      
    default:
      return '请根据对话生成相应的工具参数。';
  }
}

/**
 * 生成工具参数
 */
async function generateToolParams(
  storyId: string,
  toolName: string,
  conversationContext?: string
) {
  // 根据 toolName 推断 stepType
  const stepType = inferStepTypeFromToolName(toolName);
  
  // 加载故事数据用于构建上下文
  const story = await getStoryById(storyId);
  if (!story) {
    throw new Error('Story not found');
  }

  // 加载会话历史
  const historyMessages = await getMessagesByStoryId(storyId);

  // 构建上下文
  const context: Parameters<typeof buildPrompt>[1] = {
    summary: story.summary,
    elements: await getElementsByStoryId(storyId),
    storyboards: await getStoryboardsByStoryId(storyId),
  };

  // 对于 updateStoryboardDetails，特殊处理：并发生成所有分镜的详情
  if (toolName === 'updateStoryboardDetails') {
    const storyboards = context.storyboards || [];
    
    if (storyboards.length === 0) {
      throw new Error('没有可生成的分镜');
    }
    
    // 构建元素信息文本
    const formatElementsText = (elementsList: Awaited<ReturnType<typeof getElementsByStoryId>>) => {
      const characterElements = elementsList.filter(e => e.type === 'character');
      const itemElements = elementsList.filter(e => e.type === 'item');
      const sceneElements = elementsList.filter(e => e.type === 'scene');
      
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
    };
    
    // 为每个分镜并发生成详情
    const detailPromises = storyboards.map(async (storyboard) => {
      // 为单个分镜构建专属的提示词
      const singleStoryboardPrompt = `
故事概要：
${story.summary || '未提供故事概要'}

元素信息：
${formatElementsText(context.elements || [])}

当前分镜概要（序号 ${storyboard.sequence}）：
- 场景描述：${storyboard.summarySceneDescription || '未提供'}
- 对话：${storyboard.summaryDialogue || '无'}

请为这个分镜生成详细信息。以下每个字段都必须是**纯文本字符串**，不要使用嵌套对象：

1. detailedDescription (字符串): 完整的场景、人物动作、事件描述
2. cameraAngle (字符串): 镜头信息，用一句话描述景别、角度、视角，例如"中景，低角度，侧前方俯视"
3. characterDescription (字符串): 所有人物的详细描述，包括体型、毛色、服饰、动作、神态，用自然段落文本描述
4. itemsDescription (字符串，可选): 关键物品的详细描述，用自然段落文本描述
5. visualElements (字符串): 视觉元素描述，包括色彩、光线、构图，用自然段落文本描述
6. narration (字符串): 分镜旁白，最多${MAX_NARRATION_LENGTH}个字

重要提示：
- 所有字段必须是字符串类型
- characterDescription 不要返回 JSON 对象，而是描述性文本
- cameraAngle 不要返回对象，而是一句话描述
- itemsDescription 不要返回对象，而是段落文本

必须以 JSON 格式返回。
      `.trim();
      
      // 为单个分镜调用AI生成
      const schema = z.object({
        detailedDescription: z.string(),
        cameraAngle: z.string(),
        characterDescription: z.string(),
        itemsDescription: z.string().optional(),
        visualElements: z.string(),
        narration: z.string().max(MAX_NARRATION_LENGTH),
      });
      
      const result = await generateObject({
        model: myProvider.languageModel(getModelName()),
        schema,
        prompt: singleStoryboardPrompt,
      });
      
      return {
        sequence: storyboard.sequence,
        ...result.object,
      };
    });
    
    // 等待所有并发请求完成
    const details = await Promise.all(detailPromises);
    
    // 返回符合 UpdateStoryboardDetailsParams 格式的数据
    return { details };
  }

  // 其他工具使用标准流程
  // 构建基础提示词
  const basePrompt = buildPrompt(stepType, context, true);

  // 获取工具的 Schema
  const toolSchema = getToolSchema(toolName);

  // 构建用户消息历史
  const conversationHistory = parseMessagesHistory(historyMessages);
  
  // 获取工具特定的指令
  const toolSpecificPrompt = buildToolSpecificPrompt(toolName);

  // 构建最终的提示信息 - 确保包含 "json" 关键字以满足 API 要求
  const finalPrompt = `${basePrompt}

对话历史：
${conversationHistory}

${conversationContext ? `\n当前对话上下文：\n${conversationContext}\n` : ''}

${toolSpecificPrompt}

请基于以上系统提示和对话历史，生成调用工具 ${toolName} 所需的完整参数。
必须以 JSON 格式返回，并确保包含所有必需字段。`;

  // 使用 generateObject 生成工具参数
  const result = await generateObject({
    model: myProvider.languageModel(getModelName()),
    schema: toolSchema,
    prompt: finalPrompt,
  });

  return result.object;
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) return new Response('Unauthorized', { status: 401 });

    const body = await request.json();
    const { storyId, toolName, conversationContext, params } = body as {
      storyId: string;
      toolName: string;
      conversationContext?: string;
      // biome-ignore lint/suspicious/noExplicitAny: 工具参数类型不确定
      params?: any;
    };

    // 验证必填字段（移除 stepType 要求）
    if (!storyId || !toolName) {
      return new Response('Missing required fields: storyId and toolName are required', { status: 400 });
    }

    // 如果没有提供参数，先生成参数
    let toolParams = params;
    if (!toolParams) {
      toolParams = await generateToolParams(storyId, toolName, conversationContext);
    }

    // 执行工具（带重试机制）
    const result = await executeToolWithRetry(toolName, toolParams, storyId);

    return Response.json({
      ...result,
      params: toolParams, // 返回使用的参数
    });
  } catch (error) {
    console.error('Execute tool error:', error);
    return Response.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to execute tool',
      },
      { status: 500 }
    );
  }
}
