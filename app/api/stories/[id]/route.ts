import { auth } from '@/app/(auth)/auth';
import { getStoryById, deleteStory, updateStory } from '@/lib/db/queries';
import { z } from 'zod';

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

export async function PATCH(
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

    const body = await request.json();
    
    // 定义允许更新的字段
    const allowedFields = [
      'formAgeGroup',
      'formEducationalPurpose',
      'formStoryType',
      'formCustomPrompt',
    ];
    
    // 过滤只保留允许的字段
    const updateData: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (field in body) {
        updateData[field] = body[field];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return Response.json({ success: false, message: 'No valid fields to update' }, { status: 400 });
    }

    await updateStory(id, updateData);

    return Response.json({ success: true });
  } catch (error) {
    console.error('API error:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}

