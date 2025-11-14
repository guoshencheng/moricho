import { auth } from "@/app/(auth)/auth";
import { getToolConfig } from "@/lib/ai/tools/index";
import { generateToolParams } from "@/lib/ai/param-generator";

// 增加超时时间，因为并发处理多个分镜可能需要较长时间
export const maxDuration = 120;

/**
 * 数据库处理逻辑
 */
async function executeToolLogic(
	toolName: string,
	// biome-ignore lint/suspicious/noExplicitAny: 工具参数类型不确定
	params: any,
	storyId: string,
) {
	const tool = getToolConfig(toolName);
	return tool.executeData(params, storyId);
}

/**
 * 带重试机制的工具执行
 */
async function executeToolWithRetry(
	toolName: string,
	// biome-ignore lint/suspicious/noExplicitAny: 工具参数类型不确定
	params: any,
	storyId: string,
	maxRetries = 2,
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
				await new Promise((resolve) =>
					setTimeout(resolve, 1000 * (attempt + 1)),
				);
			}
		}
	}

	// 所有重试都失败
	return {
		success: false,
		error: lastError?.message || "Tool execution failed after retries",
		retryCount: maxRetries,
	};
}

export async function POST(request: Request) {
	try {
		const session = await auth();
		if (!session?.user) return new Response("Unauthorized", { status: 401 });

		const body = await request.json();
		const { storyId, toolName, conversationContext, params } = body as {
			storyId: string;
			toolName: string;
			conversationContext?: string;
			// biome-ignore lint/suspicious/noExplicitAny: 工具参数类型不确定
			params?: any;
		};

		// 验证必填字段
		if (!storyId || !toolName) {
			return new Response(
				"Missing required fields: storyId and toolName are required",
				{ status: 400 },
			);
		}

		// (1) 生成参数
		let toolParams = params;
		if (!toolParams) {
			toolParams = await generateToolParams(
				storyId,
				toolName,
				conversationContext,
			);
		}

		// (2) 数据库处理
		const result = await executeToolWithRetry(toolName, toolParams, storyId);

		return Response.json({
			...result,
			params: toolParams,
		});
	} catch (error) {
		console.error("Execute tool error:", error);
		return Response.json(
			{
				success: false,
				error:
					error instanceof Error ? error.message : "Failed to execute tool",
			},
			{ status: 500 },
		);
	}
}
