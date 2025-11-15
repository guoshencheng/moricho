import { auth } from "@/app/(auth)/auth";
import { getStoryById } from "@/lib/db/queries";
import { getStoryboardsByStoryId } from "@/lib/db/storyboard-queries";
import { buildStoryboardImagePrompt } from "@/lib/storyboards/image-prompt";

export const dynamic = "force-dynamic";

export async function GET(
	_request: Request,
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

		const storyboards = await getStoryboardsByStoryId(storyId);
		const storyboard = storyboards.find((sb) => sb.id === storyboardId);

		if (!storyboard) {
			return new Response("Storyboard not found", { status: 404 });
		}

		const prompt = buildStoryboardImagePrompt(storyboard, {
			styleName: story.styleName ?? undefined,
			styleDescription: story.styleDescription ?? undefined,
			styleKeywords: story.styleKeywords ?? undefined,
		});

		return Response.json({
			storyId,
			storyboardId,
			prompt,
		});
	} catch (error) {
		console.error("[Storyboard Prompt API] Route error:", error);
		return new Response("Internal Server Error", { status: 500 });
	}
}
