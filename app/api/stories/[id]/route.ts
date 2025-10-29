import { auth } from '@/app/(auth)/auth';
import { getStoryById, deleteStory } from '@/lib/db/queries';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { id } = await params;
    const story = await getStoryById(id);

    if (!story) {
      return new Response('Story not found', { status: 404 });
    }

    // 检查权限
    if (story.userId !== session.user.id) {
      return new Response('Forbidden', { status: 403 });
    }

    return Response.json(story);
  } catch (error) {
    console.error('API error:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { id } = await params;
    const story = await getStoryById(id);

    if (!story) {
      return new Response('Story not found', { status: 404 });
    }

    // 检查权限
    if (story.userId !== session.user.id) {
      return new Response('Forbidden', { status: 403 });
    }

    await deleteStory(id);

    return Response.json({ success: true });
  } catch (error) {
    console.error('API error:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}

