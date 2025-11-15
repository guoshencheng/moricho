import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { getStoryById } from "@/lib/db/queries";
import { getStoryboardsByStoryId } from "@/lib/db/storyboard-queries";
import type { ImageGenerationPayload } from "@/lib/queue/tasks/image_generation";
import { buildStoryboardImagePrompt } from "@/lib/storyboards/image-prompt";

const requestSchema = z.object({
	regenerate: z.boolean().optional(),
	width: z.number().int().positive().optional(),
	height: z.number().int().positive().optional(),
	scale: z.number().min(0).max(1).optional(),
});

export const dynamic = "force-dynamic";

const DEFAULT_IMAGE_WIDTH = 2048;
const DEFAULT_IMAGE_HEIGHT = 2048;

export async function POST(
	request: Request,
	{ params }: { params: Promise<{ id: string; storyboardId: string }> },
) {
	try {
		const session = await auth();
		if (!session?.user) {
			return new Response("Unauthorized", { status: 401 });
		}

		const { id: storyId, storyboardId } = await params;
		const story = await getStoryById(storyId);

		if (!story) {
			return new Response("Story not found", { status: 404 });
		}

		if (story.userId !== session.user.id) {
			return new Response("Forbidden", { status: 403 });
		}

		const bodyText = await request.text();
		let rawBody: unknown = {};
		if (bodyText) {
			try {
				rawBody = JSON.parse(bodyText);
			} catch {
				return new Response("Invalid JSON body", { status: 400 });
			}
		}
		const body = requestSchema.parse(rawBody);
		const width = body.width ?? DEFAULT_IMAGE_WIDTH;
		const height = body.height ?? DEFAULT_IMAGE_HEIGHT;

		// 获取所有分镜，找到目标分镜
		const storyboards = await getStoryboardsByStoryId(storyId);
		const storyboard = storyboards.find((sb) => sb.id === storyboardId);

		if (!storyboard) {
			return new Response("Storyboard not found", { status: 404 });
		}

		// 检查是否需要生成（如果不是重新生成模式，且状态为 done 或 generating，则跳过）
		if (!body.regenerate) {
			if (
				storyboard.imageStatus === "done" ||
				storyboard.imageStatus === "generating"
			) {
				return Response.json({
					success: false,
					message: `Storyboard already ${storyboard.imageStatus}. Use regenerate=true to force re-generation.`,
				});
			}
		}

		// 构建 prompt
		const prompt = buildStoryboardImagePrompt(storyboard, {
			styleName: story.styleName || undefined,
			styleDescription: story.styleDescription || undefined,
			styleKeywords: story.styleKeywords || undefined,
		});

		// 添加任务到 Bull 队列（动态导入以避免构建时执行）
		const payload: ImageGenerationPayload = {
			storyboardId,
			prompt,
			width,
			height,
			scale: body.scale,
			metadata: {
				storyId,
				sequence: storyboard.sequence,
				regenerate: body.regenerate ?? false,
			},
		};

		const { quickAddJobWrapper } = await import("@/lib/queue/bull-adapter");
		await quickAddJobWrapper("image_generation", payload, {
			// 可选：设置任务优先级、最大重试次数等
			attempts: 3,
			removeOnComplete: true,
		});

		return Response.json({
			success: true,
			message: "Image generation task created",
			storyboardId,
		});
	} catch (error) {
		console.error("[Single Image Generation API] Route error:", error);
		if (error instanceof z.ZodError) {
			return new Response(error.message, { status: 400 });
		}
		return new Response("Internal Server Error", { status: 500 });
	}
}
