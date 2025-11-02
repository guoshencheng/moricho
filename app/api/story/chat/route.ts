import { streamText, stepCountIs, type UIMessage, convertToModelMessages, createUIMessageStream, smoothStream, JsonToSseTransformStream } from 'ai';
import { auth } from '@/app/(auth)/auth';
import { getMessagesByStoryId, saveMessage, saveMessages, getStoryById } from '@/lib/db/queries';
import { myProvider, getModelName } from '@/lib/ai/providers';
import { buildUnifiedPrompt } from '@/lib/ai/prompt-builder';
import { 
  updateStorySummaryTool, 
  updateStoryElementsTool, 
  updateStoryboardDetailsTool 
} from '@/lib/ai/tools';
import { generateUUID } from '@/lib/string-utils';
import type { StoryDataStructure } from '@/lib/ai/standard-data-types';
import type { StepType } from '@/lib/types';

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) return new Response('Unauthorized', { status: 401 });

    const body = await request.json();
    const { chatType, stepType, storyId, message } = body as {
      chatType: 'story'; // 固定为 'story'
      stepType: StepType; // 当前步骤类型，用于告知 agent 用户所在页面
      storyId: string;
      message: UIMessage;
    };

    // 验证必填字段
    if (chatType !== 'story' || !stepType || !storyId) {
      return new Response('Missing required fields: chatType must be "story", stepType and storyId are required', { status: 400 });
    }

    // 加载统一会话的所有历史消息（不再按 chatType 分片）
    const historyMessages = await getMessagesByStoryId(storyId);

    // 获取故事数据用于构建上下文
    const story = await getStoryById(storyId);
    let storyData: StoryDataStructure | null = null;
    
    if (story?.storyData) {
      try {
        storyData = JSON.parse(story.storyData);
      } catch (e) {
        console.warn('Failed to parse story data:', e);
      }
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
    
    // 构建统一提示词（包含当前步骤信息和已有数据上下文）
    const prompt = buildUnifiedPrompt({ stepType, storyData });

    // 始终暴露所有三个工具，让 agent 根据步骤和意图自主判断调用哪个工具
    const tools = {
      updateStorySummary: updateStorySummaryTool({ storyId }),
      updateStoryElements: updateStoryElementsTool({ storyId }),
      updateStoryboardDetails: updateStoryboardDetailsTool({ storyId }),
    };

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


