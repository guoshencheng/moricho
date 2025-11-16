import { auth } from "@/app/(auth)/auth";
import { getStoryById, deleteStory, updateStory } from "@/lib/db/queries";
import { z } from "zod";

export async function GET(
	request: Request,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const session = await auth();
		if (!session?.user) {
			return new Response("Unauthorized", { status: 401 });
		}

		const { id } = await params;
		const story = await getStoryById(id);

		if (!story) {
			return new Response("Story not found", { status: 404 });
		}

		// 检查权限
		if (story.userId !== session.user.id) {
			return new Response("Forbidden", { status: 403 });
		}

		return Response.json(story);
	} catch (error) {
		console.error("API error:", error);
		return new Response("Internal Server Error", { status: 500 });
	}
}

export async function DELETE(
	request: Request,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const session = await auth();
		if (!session?.user) {
			return new Response("Unauthorized", { status: 401 });
		}

		const { id } = await params;
		const story = await getStoryById(id);

		if (!story) {
			return new Response("Story not found", { status: 404 });
		}

		// 检查权限
		if (story.userId !== session.user.id) {
			return new Response("Forbidden", { status: 403 });
		}

		await deleteStory(id);

		return Response.json({ success: true });
	} catch (error) {
		console.error("API error:", error);
		return new Response("Internal Server Error", { status: 500 });
	}
}

const patchSchema = z
	.object({
		// 支持直接更新 category
		category: z.string().nullable().optional(),
		// formData 现在接受任意字段（动态表单）
		formData: z.record(z.string(), z.union([z.string(), z.null()])).optional(),
	})
	.passthrough();

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function PATCH(
	request: Request,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const session = await auth();
		if (!session?.user) {
			return new Response("Unauthorized", { status: 401 });
		}

		const { id } = await params;
		const story = await getStoryById(id);

		if (!story) {
			return new Response("Story not found", { status: 404 });
		}

		// 检查权限
		if (story.userId !== session.user.id) {
			return new Response("Forbidden", { status: 403 });
		}

		const rawBody = await request.json();
		const parsedBody = patchSchema.parse(rawBody);

		// 准备更新数据
		const updates: {
			category?: string | null;
			// biome-ignore lint/suspicious/noExplicitAny: Prisma Json type
			formData?: any;
		} = {};

		// 处理 category
		if (parsedBody.category !== undefined) {
			updates.category = parsedBody.category;
		}

		// 处理 formData - 合并现有数据和新数据
		if (parsedBody.formData !== undefined) {
			const existingFormData = isRecord(story.formData)
				? (story.formData as Record<string, string | null>)
				: {};

			updates.formData = {
				...existingFormData,
				...parsedBody.formData,
			};
		}

		// 如果没有任何更新，返回错误
		if (Object.keys(updates).length === 0) {
			return Response.json(
				{ success: false, message: "No updates provided" },
				{ status: 400 },
			);
		}

		await updateStory(id, updates);

		return Response.json({ success: true, ...updates });
	} catch (error) {
		console.error("API error:", error);
		return new Response("Internal Server Error", { status: 500 });
	}
}
