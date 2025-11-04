import { streamText, stepCountIs, type UIMessage, convertToModelMessages, createUIMessageStream, smoothStream, JsonToSseTransformStream } from 'ai';
import { auth } from '@/app/(auth)/auth';
import { getMessagesByStoryId, saveMessage, saveMessages, getStoryById } from '@/lib/db/queries';
import { getElementsByStoryId } from '@/lib/db/element-queries';
import { getStoryboardsByStoryId } from '@/lib/db/storyboard-queries';
import { myProvider, getModelName } from '@/lib/ai/providers';
import { buildPrompt } from '@/lib/ai/prompt-builder';
import {
  updateStorySummaryTool,
  updateStoryElementsTool,
  updateStoryboardDetailsTool,
} from '@/lib/ai/tools';
import { generateUUID } from '@/lib/string-utils';
import type { StepType } from '@/lib/types';

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) return new Response('Unauthorized', { status: 401 });

    const body = await request.json();
    const { chatType, stepType, storyId, message } = body as {
      chatType: 'story'; // 固定为 'story'
      stepType: StepType; // 当前步骤类型
      storyId: string;
      message: UIMessage;
    };

    // 验证必填字段
    if (chatType !== 'story' || !stepType || !storyId) {
      return new Response('Missing required fields: chatType must be "story", stepType and storyId are required', { status: 400 });
    }

    // 加载对应步骤的历史消息（按 stepType 过滤）
    const allMessages = await getMessagesByStoryId(storyId);
    const historyMessages = allMessages.filter(msg => msg.stepType === stepType);

    // 获取故事数据用于构建上下文
    const story = await getStoryById(storyId);
    if (!story) {
      return new Response('Story not found', { status: 404 });
    }

    // 根据步骤类型加载相应的数据
    let elements = [];
    let storyboards = [];
    
    if (stepType === 'details') {
      // 第三步需要元素和分镜概要数据
      [elements, storyboards] = await Promise.all([
        getElementsByStoryId(storyId),
        getStoryboardsByStoryId(storyId),
      ]);
    } else if (stepType === 'elements') {
      // 第二步不需要额外数据，只需要 summary
    }

    // 保存用户消息（固定 chatType 为 'story'，带上 stepType）
    await saveMessage({
      storyId,
      id: message.id,
      role: 'user',
      parts: message.parts,
      chatType: 'story',
      stepType,
    });
    
    // 构建对应步骤的提示词
    const prompt = buildPrompt(stepType, {
      summary: story.summary,
      elements,
      storyboards,
    });

    // 根据步骤类型提供对应的工具
    const tools: Record<string, ReturnType<typeof updateStorySummaryTool | typeof updateStoryElementsTool | typeof updateStoryboardDetailsTool>> = {};
    
    if (stepType === 'summary') {
      tools.updateStorySummary = updateStorySummaryTool({ storyId });
    } else if (stepType === 'elements') {
      tools.updateStoryElements = updateStoryElementsTool({ storyId });
    } else if (stepType === 'details') {
      tools.updateStoryboardDetails = updateStoryboardDetailsTool({ storyId });
    }

    const stream = createUIMessageStream({
      execute: async ({ writer: dataStream }) => {
        // 在execute内部使用工具解析系统，这样可以访问到dataStream

        const result = streamText({
          model: myProvider.languageModel(getModelName()), 
          system: prompt,
          // biome-ignore lint/suspicious/noExplicitAny: <explanation>
          messages: convertToModelMessages((historyMessages || []).concat(message as any) as any), 
          stopWhen: stepCountIs(20),
          experimental_transform: smoothStream({ chunking: 'word' }),
          tools: tools,
        });

        result.consumeStream();

        dataStream.merge(
          result.toUIMessageStream({
            sendReasoning: true,
          }),
        );
      },
      generateId: generateUUID,
      onFinish: async ({ messages }) => {
        // 保存响应消息，固定 chatType 为 'story'，带上 stepType
        await saveMessages(messages.map((message) => ({
            id: message.id,
            role: message.role,
            parts: message.parts,
            createdAt: new Date(),
            chatType: 'story',
            stepType,
            storyId: storyId,
          })))
      },
      onError: (error: unknown) => {
        console.error('[Chat API] Error:', error);
        return 'Oops, an error occurred!';
      },
    });

    // 让前端 @ai-sdk/react/useChat 自动解析（v5 helper）
    // @ts-ignore
    return new Response(stream.pipeThrough(new JsonToSseTransformStream()), {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (error) {
    console.error('API error:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}

