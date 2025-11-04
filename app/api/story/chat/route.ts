import { streamText, stepCountIs, type UIMessage, convertToModelMessages, createUIMessageStream, smoothStream, JsonToSseTransformStream } from 'ai';
import { auth } from '@/app/(auth)/auth';
import { getMessagesByStoryId, saveMessage, saveMessages, getStoryById } from '@/lib/db/queries';
import { getElementsByStoryId } from '@/lib/db/element-queries';
import { getStoryboardsByStoryId } from '@/lib/db/storyboard-queries';
import { myProvider, getModelName } from '@/lib/ai/providers';
import { buildPrompt } from '@/lib/ai/prompt-builder';
import { cleanMessagesForModel } from '@/lib/ai/chat-utils';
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

    // 加载统一会话历史（不按步骤拆分）
    const historyMessages = await getMessagesByStoryId(storyId);

    // 获取故事数据用于构建上下文
    const story = await getStoryById(storyId);
    if (!story) {
      return new Response('Story not found', { status: 404 });
    }

    const context: Parameters<typeof buildPrompt>[1] = {
      summary: story.summary,
      elements: await getElementsByStoryId(storyId),
      storyboards: await getStoryboardsByStoryId(storyId),
    };

    // 保存用户消息（固定 chatType 为 'story'）
    await saveMessage({
      storyId,
      id: message.id,
      role: 'user',
      parts: message.parts,
      chatType: 'story',
      stepType,
    });
    
    // 构建对应步骤的提示词
    const basePrompt = buildPrompt(stepType, context);
    
    // 扩展提示词，引导 AI 输出 tool-action
    const toolNames: Record<StepType, string> = {
      summary: 'updateStorySummary',
      elements: 'updateStoryElements',
      details: 'updateStoryboardDetails',
    };
    
    const toolDescriptions: Record<StepType, string> = {
      summary: '更新故事概要（标题、简述、详细概要）',
      elements: '更新故事初步拆解（角色、物品、场景、分镜概要）',
      details: '更新故事分镜详情（详细描述、镜头角度、人物动作、视觉元素）',
    };
    
    const prompt = `${basePrompt}

【重要】当你认为对话已经收集到足够的信息，可以执行工具操作时，请在回复的最后添加一个特殊的 JSON 对象，格式如下：

\`\`\`json
{
  "type": "tool-action",
  "toolName": "${toolNames[stepType]}",
  "description": "根据以上对话，我准备${toolDescriptions[stepType]}"
}
\`\`\`

注意：
1. 这个 JSON 对象应该出现在你的文本回复之后
2. 只有当你确信已经收集到足够信息时才输出这个 JSON
3. 不要在每次回复中都输出，只在适当的时候输出
4. 用户将通过点击按钮来执行实际的工具调用`;

    console.log('prompt', prompt);

    const stream = createUIMessageStream({
      execute: async ({ writer: dataStream }) => {
        // 清理消息历史，移除不兼容的消息
        // biome-ignore lint/suspicious/noExplicitAny: <explanation>
        const allMessages = (historyMessages || []).concat(message as any);
        const cleanedMessages = cleanMessagesForModel(allMessages);
        
        // 移除工具配置，AI 只做对话
        const result = streamText({
          model: myProvider.languageModel(getModelName()), 
          system: prompt,
          // biome-ignore lint/suspicious/noExplicitAny: <explanation>
          messages: convertToModelMessages(cleanedMessages as any), 
          stopWhen: stepCountIs(20),
          experimental_transform: smoothStream({ chunking: 'word' }),
          // 不再提供 tools 配置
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
        // 处理消息并解析 tool-action
        // biome-ignore lint/suspicious/noExplicitAny: 需要扩展 UIMessage 类型以支持 tool-action
        const processedMessages = messages.map((message: any) => {
          // 检查是否为 assistant 消息并包含文本
          if (message.role === 'assistant' && message.parts) {
            // biome-ignore lint/suspicious/noExplicitAny: 需要扩展 part 类型
            const newParts = message.parts.flatMap((part: any) => {
              if (part.type === 'text' && typeof part.text === 'string') {
                // 尝试从文本中解析 tool-action JSON
                const jsonBlockRegex = /```json\s*\n?\s*(\{[^`]*"type"\s*:\s*"tool-action"[^`]*\})\s*\n?\s*```/;
                const match = part.text.match(jsonBlockRegex);
                
                if (match) {
                  try {
                    const jsonStr = match[1];
                    const parsed = JSON.parse(jsonStr);
                    
                    if (parsed.type === 'tool-action' && parsed.toolName && parsed.description) {
                      // 移除 JSON 块，保留其他文本
                      const cleanText = part.text.replace(jsonBlockRegex, '').trim();
                      
                      // 返回分离的 text part 和 tool-action part
                      return [
                        { type: 'text', text: cleanText },
                        {
                          type: 'tool-action',
                          toolName: parsed.toolName,
                          description: parsed.description,
                          status: 'pending',
                        },
                      ];
                    }
                  } catch (error) {
                    console.error('Failed to parse tool-action in onFinish:', error);
                  }
                }
              }
              return [part];
            });
            
            return {
              ...message,
              parts: newParts,
            };
          }
          return message;
        });
        
        // 保存处理后的消息，固定 chatType 为 'story'
        await saveMessages(processedMessages.map((message) => ({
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
