import { auth } from "@/app/(auth)/auth";
import { getUserStoriesFormatted, createStory } from "@/lib/db/queries";

export async function GET() {
	try {
		const session = await auth();
		if (!session?.user) {
			throw new Error("Session not found");
		}

		const stories = await getUserStoriesFormatted(session.user.id);

		return Response.json(stories);
	} catch (error) {
		console.error("API error:", error);
		return new Response("Internal Server Error", { status: 500 });
	}
}

export async function POST() {
	try {
		const session = await auth();
		if (!session?.user) {
			throw new Error("Session not found");
		}

		const story = await createStory(session.user.id);

		return Response.json({
			id: story.id,
			step: story.step,
			isCompleted: story.isCompleted,
		});
	} catch (error) {
		console.error("API error:", error);
		return new Response("Internal Server Error", { status: 500 });
	}
}
