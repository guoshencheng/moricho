import { z } from 'zod';
import { auth } from '@/app/(auth)/auth';
import { getStoryById, updateStoryStyle } from '@/lib/db/queries';

const requestSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  keywords: z.string().optional(),
});

export async function PATCH(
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

    const raw = await request.json();
    const body = requestSchema.parse(raw);

    // 直接更新故事表的风格字段
    await updateStoryStyle(storyId, {
      name: body.name,
      description: body.description,
      keywords: body.keywords,
    });

    return Response.json({
      success: true,
      style: {
        name: body.name,
        description: body.description,
        keywords: body.keywords,
      },
    });
  } catch (error) {
    console.error('[Style API] Error:', error);
    if (error instanceof z.ZodError) {
      return new Response(error.message, { status: 400 });
    }
    return new Response('Internal Server Error', { status: 500 });
  }
}
