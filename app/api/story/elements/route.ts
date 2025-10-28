import { streamText, stepCountIs } from 'ai';
import { auth } from '@/app/(auth)/auth';
import { saveMessage, updateStory } from '@/lib/db/queries';
import { myProvider, getModelName } from '@/lib/ai/providers';
import { STEP2_SYSTEM_PROMPT, STEP2_USER_PROMPT, fillPrompt } from '@/lib/ai/prompts';
import { storyElementsSchema } from '@/lib/types';
import { generateUUID } from '@/lib/utils';

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { summary, storyId, historyMessages = [] } = await request.json();

    if (!summary || !storyId) {
      return new Response('Missing required fields', { status: 400 });
    }

    // 构造 AI 消息历史
    const messages = [
      ...historyMessages.map((msg: any) => ({
        role: msg.role,
        content: msg.content,
      })),
      { role: 'user' as const, content: fillPrompt(STEP2_USER_PROMPT, { summary: summary.summary }) },
    ];

    let capturedElements: any = null;

    const result = streamText({
      model: myProvider.languageModel(getModelName()),
      system: STEP2_SYSTEM_PROMPT,
      messages,
      stopWhen: stepCountIs(20),
      tools: {
        submitStoryElements: {
          description: '提交生成的故事核心元素。',
          parameters: storyElementsSchema,
          execute: async (params: any) => {
            capturedElements = {
              characters: params.characters,
              keyItems: params.keyItems,
              sceneFeatures: params.sceneFeatures,
              storyboardSummaries: params.storyboardSummaries,
            };
            return {
              success: true,
              message: '核心元素已成功保存。',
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
          if (capturedElements) {
            const elementsJson = JSON.stringify(capturedElements);
            await saveMessage({
              storyId,
              role: 'assistant',
              content: `核心元素已生成：${capturedElements.characters.length}个人物，${capturedElements.keyItems.length}个物品，${capturedElements.sceneFeatures.length}个场景，${capturedElements.storyboardSummaries.length}个分镜`,
              step: 2,
            });

            await updateStory(storyId, {
              elementsJson,
              step: 2,
            });

            controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({
              type: 'result',
              data: capturedElements,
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

