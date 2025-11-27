import { z } from "zod";
import { verifyPluginToken } from "@/lib/auth/plugin-token";
import {
	buildStoryboardImagePrompt,
	type StoryboardPromptSource,
} from "@/lib/storyboards/image-prompt";

const corsHeaders = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const promptSchema = z.object({
	summarySceneDescription: z.string().min(1),
	detailSceneDescription: z.string().optional(),
	detailCameraAngle: z.string().optional(),
	characterDescription: z.string().optional(),
	detailItemsDescription: z.string().optional(),
	styleName: z.string().optional(),
	styleDescription: z.string().optional(),
	styleKeywords: z.string().optional(),
});

export const dynamic = "force-dynamic";

export async function OPTIONS() {
	return new Response(null, { status: 204, headers: corsHeaders });
}

export async function POST(request: Request) {
	const authHeader = request.headers.get("authorization") || "";
	const token = authHeader.startsWith("Bearer ")
		? authHeader.replace("Bearer ", "")
		: null;

	let payload;
	try {
		payload = await verifyPluginToken(token);
		if (!payload?.userId) {
			return new Response("Unauthorized", { status: 401, headers: corsHeaders });
		}
	} catch (error) {
		console.error("[Plugin Prompt] token error:", error);
		return new Response("Invalid token", { status: 401, headers: corsHeaders });
	}

	try {
		const body = await request.json();
		const input = promptSchema.parse(body);
		const clean = (value?: string) => {
			const trimmed = value?.trim() || "";
			return trimmed.length > 0 ? trimmed : null;
		};

		const storyboard: StoryboardPromptSource = {
			summarySceneDescription: clean(input.summarySceneDescription),
			detailSceneDescription: clean(input.detailSceneDescription),
			detailCameraAngle: clean(input.detailCameraAngle),
			characterDescription: clean(input.characterDescription),
			detailItemsDescription: clean(input.detailItemsDescription),
		};

		if (!storyboard.summarySceneDescription) {
			return Response.json(
				{ message: "场景概要不能为空" },
				{ status: 400, headers: corsHeaders },
			);
		}

		const prompt = buildStoryboardImagePrompt(storyboard, {
			styleName: clean(input.styleName) || undefined,
			styleDescription: clean(input.styleDescription) || undefined,
			styleKeywords: clean(input.styleKeywords) || undefined,
		});

		return Response.json(
			{
				prompt,
				length: prompt.length,
				userId: payload.userId,
			},
			{ headers: corsHeaders },
		);
	} catch (error) {
		if (error instanceof z.ZodError) {
			return Response.json(
				{ message: "Invalid payload", issues: error.issues },
				{ status: 400, headers: corsHeaders },
			);
		}

		console.error("[Plugin Prompt] error:", error);
		return new Response("Internal Server Error", {
			status: 500,
			headers: corsHeaders,
		});
	}
}
