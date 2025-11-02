import { z } from 'zod';
import { auth } from '@/app/(auth)/auth';
import { getStoryById, updateStory } from '@/lib/db/queries';
import {
  convertStyleToStandard,
  mergeStoryData,
  type StoryDataStructure,
} from '@/lib/ai/standard-data-types';

const requestSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  palette: z.string().optional(),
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

    let existingData: StoryDataStructure | null = null;
    if (story.storyData) {
      try {
        existingData = JSON.parse(story.storyData) as StoryDataStructure;
      } catch (error) {
        console.warn('[Style API] Failed to parse existing storyData:', error);
      }
    }

    const standardStyle = convertStyleToStandard({
      id: body.id,
      name: body.name,
      description: body.description,
      palette: body.palette,
      keywords: body.keywords,
    });

    const mergedData = mergeStoryData(existingData, standardStyle);

    await updateStory(storyId, {
      storyData: JSON.stringify(mergedData),
    });

    return Response.json({
      success: true,
      style: {
        id: body.id,
        name: body.name,
        description: body.description,
        palette: body.palette,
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
