import { streamText, stepCountIs } from 'ai';
import { auth } from '@/app/(auth)/auth';
import { saveMessage, updateStory } from '@/lib/db/queries';
import { myProvider, getModelName } from '@/lib/ai/providers';
import { STEP3_SYSTEM_PROMPT, STEP3_USER_PROMPT, fillPrompt } from '@/lib/ai/prompts';
import { storyboardDetailsSchema } from '@/lib/types';
import { generateUUID } from '@/lib/utils';

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { summaries, elements, storyId, historyMessages = [] } = await request.json();

    if (!summaries || !elements || !storyId) {
      return new Response('Missing required fields', { status: 400 });
    }

    // 格式化数据
    const summariesText = summaries
      .map((s: any) =>
        `[分镜${s.sequence}] ${s.sceneDescription}${
          s.dialogue ? ` - 对话："${s.dialogue}"` : ''
        }`
      )
      .join('\n');

    const charactersText = elements.characters
      .map((c: any) =>
        `【${c.name}】\n- 外貌：${c.appearance}\n- 衣物：${c.clothing}\n- 性格：${c.personality}`
      )
      .join('\n\n');

    const keyItemsText = elements.keyItems
      .map((i: any) =>
        `【${i.name}】\n- 描述：${i.description}\n- 特征：${i.features}`
      )
      .join('\n\n');

    const sceneFeaturesText = elements.sceneFeatures
      .map((s: any) =>
        `【${s.name}】\n- 环境：${s.environment}\n- 时间：${s.time}\n- 氛围：${s.atmosphere}`
      )
      .join('\n\n');

    // 构造 AI 消息历史
    const messages = [
      ...historyMessages.map((msg: any) => ({
        role: msg.role,
        content: msg.content,
      })),
      {
        role: 'user' as const,
        content: fillPrompt(STEP3_USER_PROMPT, {
          storyboardSummaries: summariesText,
          characters: charactersText,
          keyItems: keyItemsText,
          sceneFeatures: sceneFeaturesText,
        }),
      },
    ];

    let capturedDetails: any = null;

    const result = streamText({
      model: myProvider.languageModel(getModelName()),
      system: STEP3_SYSTEM_PROMPT,
      stopWhen: stepCountIs(20),
      messages,
      tools: {
        submitStoryboardDetails: {
          description: '提交生成的分镜详情列表。',
          parameters: storyboardDetailsSchema,
          execute: async (params: { details: any[] }) => {
            capturedDetails = params.details;
            return {
              success: true,
              message: '分镜详情已成功保存。',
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
          if (capturedDetails) {
            const detailsJson = JSON.stringify(capturedDetails);
            await saveMessage({
              storyId,
              role: 'assistant',
              content: `分镜详情已生成：共${capturedDetails.length}个分镜`,
              step: 3,
            });

            await updateStory(storyId, {
              detailsJson,
              step: 3,
              isCompleted: true,
            });

            controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({
              type: 'result',
              data: capturedDetails,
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

