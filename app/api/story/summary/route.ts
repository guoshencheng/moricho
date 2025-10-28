import { streamText, stepCountIs } from 'ai';
import { auth } from '@/app/(auth)/auth';
import { saveMessage, updateStory } from '@/lib/db/queries';
import { myProvider, getModelName } from '@/lib/ai/providers';
import { STEP1_SYSTEM_PROMPT, STEP1_USER_PROMPT, fillPrompt } from '@/lib/ai/prompts';
import { storySummarySchema } from '@/lib/types';
import { generateUUID } from '@/lib/utils';
import { JsonToSseTransformStream } from 'ai';

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { prompt, storyId, historyMessages = [] } = await request.json();

    if (!prompt || !storyId) {
      return new Response('Missing required fields', { status: 400 });
    }

    // 保存用户消息
    await saveMessage({
      storyId,
      role: 'user',
      content: prompt,
      step: 1,
    });

    // 构造 AI 消息历史
    const messages = [
      ...historyMessages.map((msg: any) => ({
        role: msg.role,
        content: msg.content,
      })),
      { role: 'user' as const, content: fillPrompt(STEP1_USER_PROMPT, { prompt }) },
    ];

    let capturedSummary: string | null = null;

    const result = streamText({
      model: myProvider.languageModel(getModelName()),
      system: STEP1_SYSTEM_PROMPT,
      messages,
      stopWhen: stepCountIs(20),
      tools: {
        submitStorySummary: {
          description: '提交生成的故事概要。',
          parameters: storySummarySchema,
          execute: async (params: { summary: string }) => {
            capturedSummary = params.summary;
            return {
              success: true,
              message: '故事概要已成功保存。',
            };
          },
        },
      },
    });

    // 流式传输响应
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of result.textStream) {
            controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ type: 'text', content: chunk })}\n\n`));
          }

          // 等待完成
          await result.text;

          // 保存助手消息和最终数据
          if (capturedSummary) {
            await saveMessage({
              storyId,
              role: 'assistant',
              content: capturedSummary,
              step: 1,
            });

            await updateStory(storyId, {
              prompt,
              storySummary: capturedSummary,
              step: 1,
            });

            controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({
              type: 'result',
              data: { prompt, summary: capturedSummary },
            })}\n\n`));
          }

          controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
          controller.close();
        } catch (error) {
          console.error('Stream error:', error);
          controller.error(error);
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (error) {
    console.error('API error:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}

