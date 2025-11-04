import { auth } from '@/app/(auth)/auth';
import { getStoryById } from '@/lib/db/queries';
import { getStoryboardsByStoryId } from '@/lib/db/storyboard-queries';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { id: storyId } = await params;
    const story = await getStoryById(storyId);

    if (!story) {
      return new Response('Story not found', { status: 404 });
    }

    if (story.userId !== session.user.id) {
      return new Response('Forbidden', { status: 403 });
    }

    const storyboards = await getStoryboardsByStoryId(storyId);

    return Response.json({
      success: true,
      storyboards,
    });
  } catch (error) {
    console.error('[Storyboards API] Error:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}

