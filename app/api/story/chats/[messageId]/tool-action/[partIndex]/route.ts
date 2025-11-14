import { auth } from '@/app/(auth)/auth';
import { updateMessageToolActionPart } from '@/lib/db/queries';

export async function PATCH(
  request: Request,
  // biome-ignore lint/suspicious/noExplicitAny: <explanation>
  { params }: { params: any }
) {
  try {
    const session = await auth();
    if (!session?.user) return new Response('Unauthorized', { status: 401 });

    const { messageId } = await params;
    const body = await request.json();
    
    // 从 body 中获取 toolName
    const { toolName, ...updates } = body;
    
    if (!toolName) {
      return Response.json(
        {
          success: false,
          error: 'toolName is required',
        },
        { status: 400 }
      );
    }

    // 使用 toolName 更新消息中的 tool-action part
    await updateMessageToolActionPart(messageId, toolName, updates);

    return Response.json({ success: true });
  } catch (error) {
    console.error('Update tool action error:', error);
    return Response.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update tool action',
      },
      { status: 500 }
    );
  }
}

