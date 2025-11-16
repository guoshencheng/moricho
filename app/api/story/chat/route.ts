import {
	streamText,
	stepCountIs,
	type UIMessage,
	convertToModelMessages,
	createUIMessageStream,
	smoothStream,
	JsonToSseTransformStream,
} from "ai";
import { auth } from "@/app/(auth)/auth";
import {
	getMessagesByStoryId,
	saveMessage,
	saveMessages,
	getStoryById,
} from "@/lib/db/queries";
import { myProvider, getModelName } from "@/lib/ai/providers";
import { cleanMessagesForModel } from "@/lib/ai/chat-utils";
import { generateUUID } from "@/lib/string-utils";
import type { StepType } from "@/lib/types";

export const maxDuration = 60;

export async function POST(request: Request) {
	try {
		const session = await auth();
		if (!session?.user) throw new Error("Session not found");

		const body = await request.json();
		const { storyId, message } = body as {
			chatType: "story"; // 固定为 'story'
			stepType: StepType; // 当前步骤类型
			storyId: string;
			message: UIMessage;
		};

		// 加载统一会话历史（不按步骤拆分）
		const historyMessages = await getMessagesByStoryId(storyId);

		// 获取故事数据用于构建上下文
		const story = await getStoryById(storyId);
		if (!story) {
			return new Response("Story not found", { status: 404 });
		}
		// 保存用户消息（固定 chatType 为 'story'）
		await saveMessage({
			storyId,
			id: message.id,
			role: "user",
			parts: message.parts,
			chatType: "story",
			stepType: '',
		});

		const stream = createUIMessageStream({
			execute: async ({ writer: dataStream }) => {
				// 清理消息历史，移除不兼容的消息
				// biome-ignore lint/suspicious/noExplicitAny: <explanation>
				const allMessages = (historyMessages || []).concat(message as any);
				const cleanedMessages = cleanMessagesForModel(allMessages);

				// 移除工具配置，AI 只做对话
				const result = streamText({
					model: myProvider.languageModel(getModelName()),
					system: '',
					// biome-ignore lint/suspicious/noExplicitAny: <explanation>
					messages: convertToModelMessages(cleanedMessages as any),
					stopWhen: stepCountIs(20),
					experimental_transform: smoothStream({ chunking: "word" }),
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
				// 保存处理后的消息，固定 chatType 为 'story'
				await saveMessages(
					messages.map((message) => ({
						id: message.id,
						role: message.role,
						parts: message.parts,
						createdAt: new Date(),
						chatType: "story",
						stepType: '',
						storyId: storyId,
					})),
				);
			},
			onError: (error: unknown) => {
				console.error("[Chat API] Error:", error);
				return "Oops, an error occurred!";
			},
		});

		// 让前端 @ai-sdk/react/useChat 自动解析（v5 helper）
		// @ts-ignore
		return new Response(stream.pipeThrough(new JsonToSseTransformStream()), {
			headers: {
				"Content-Type": "text/event-stream; charset=utf-8",
				"Cache-Control": "no-cache",
				Connection: "keep-alive",
			},
		});
	} catch (error) {
		console.error("API error:", error);
		return new Response("Internal Server Error", { status: 500 });
	}
}
