
import { streamText, stepCountIs } from 'ai';
import { auth } from '@/app/(auth)/auth';
import { saveMessage, updateStory } from '@/lib/db/queries';
import { myProvider, getModelName } from '@/lib/ai/providers';
import { buildPrompt } from '@/lib/ai/prompt-builder';
// import { fillPrompt, STEP1_SYSTEM_PROMPT, STEP1_USER_PROMPT, STEP2_SYSTEM_PROMPT, STEP2_USER_PROMPT, STEP3_SYSTEM_PROMPT, STEP3_USER_PROMPT } from '@/lib/ai/prompts';
// import { storySummarySchema, storyElementsSchema, storyboardDetailsSchema } from '@/lib/types';

export const maxDuration = 60;

type ChatType = 'summary' | 'elements' | 'details';
type UIMessage = { role: 'user' | 'assistant' | 'system'; content: string };
// type SummaryPayload = { prompt: string };
// type ElementsPayload = { summary: { prompt: string; summary: string } };
// type DetailsPayload = { summaries: any[]; elements: any };

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) return new Response('Unauthorized', { status: 401 });

    const body = await request.json();
    const { chatType, storyId, id, messages = [] } = body as {
      chatType: ChatType;
      storyId: string;
      // payload: SummaryPayload | ElementsPayload | DetailsPayload;
      id?: string;
      messages?: Array<UIMessage>;
    };

    if (!chatType || !storyId) return new Response('Missing required fields', { status: 400 });

    const lastUser = Array.isArray(messages) ? [...messages].reverse().find((m) => m.role === 'user') : null;
    if (lastUser?.content) await saveMessage({ storyId, role: 'user', content: lastUser.content, chatType });
    const prompt = buildPrompt(chatType);

    const result = streamText({ model: myProvider.languageModel(getModelName()), system: prompt, messages, stopWhen: stepCountIs(20), tools: {}, onFinish: async () => {
      const text = await result.text;
      saveMessage({ storyId, role: 'assistant', content: text, chatType });
    }});

    // 让前端 @ai-sdk/react/useChat 自动解析（v5 helper）
    // @ts-ignore
    return result.toUIMessageStreamResponse();
  } catch (error) {
    console.error('API error:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}


