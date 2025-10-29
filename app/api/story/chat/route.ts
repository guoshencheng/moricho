import { streamText, stepCountIs, type UIMessage, convertToModelMessages, createUIMessageStream, smoothStream, JsonToSseTransformStream } from 'ai';
import { auth } from '@/app/(auth)/auth';
import { getMessagesByStoryId, saveMessage, saveMessages, updateStory, getStoryById } from '@/lib/db/queries';
import { myProvider, getModelName } from '@/lib/ai/providers';
import { buildPrompt } from '@/lib/ai/prompt-builder';
import { 
  updateStorySummaryTool, 
  updateStoryElementsTool, 
  updateStoryboardDetailsTool 
} from '@/lib/ai/tools';
import { generateUUID } from '@/lib/string-utils';
import type { StoryDataStructure } from '@/lib/ai/standard-data-types';
// import { fillPrompt, STEP1_SYSTEM_PROMPT, STEP1_USER_PROMPT, STEP2_SYSTEM_PROMPT, STEP2_USER_PROMPT, STEP3_SYSTEM_PROMPT, STEP3_USER_PROMPT } from '@/lib/ai/prompts';
// import { storySummarySchema, storyElementsSchema, storyboardDetailsSchema } from '@/lib/types';

export const maxDuration = 60;

type ChatType = 'summary' | 'elements' | 'details';
// type SummaryPayload = { prompt: string };
// type ElementsPayload = { summary: { prompt: string; summary: string } };
// type DetailsPayload = { summaries: any[]; elements: any };

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) return new Response('Unauthorized', { status: 401 });

    const body = await request.json();
    const { chatType, storyId, message } = body as {
      chatType: ChatType;
      storyId: string;
      message: UIMessage;
    };

    if (!chatType || !storyId) return new Response('Missing required fields', { status: 400 });

    const historyMessages = await getMessagesByStoryId(storyId, chatType)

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

    await saveMessage({
      storyId,
      id: message.id,
      role: 'user',
      parts: message.parts,
      chatType,
    });
    // 保存用户消息
    
    const prompt = buildPrompt(chatType, storyData);

    // 根据不同的chatType选择相应的工具
    let tools = {};
    if (chatType === 'summary') {
      tools = { updateStorySummary: updateStorySummaryTool({
        storyId
      }) };
    } else if (chatType === 'elements') {
      tools = { updateStoryElements: updateStoryElementsTool({
        storyId
      }) };
    } else if (chatType === 'details') {
      tools = { updateStoryboardDetails: updateStoryboardDetailsTool({
        storyId
      }) };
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
          // tools: toolObjects, // 使用解析后的工具对象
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
        await saveMessages(messages.map((message) => ({
            id: message.id,
            role: message.role,
            parts: message.parts,
            createdAt: new Date(),
            // attachments: [],
            chatType,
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


