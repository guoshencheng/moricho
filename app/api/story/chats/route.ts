import type { NextRequest } from 'next/server'
import { getMessagesByStoryId } from "@/lib/db/queries";


export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const storyId = searchParams.get('storyId') as string
    
    if (!storyId) {
      return new Response('Missing storyId', { status: 400 });
    }
    
    // 加载统一会话的所有消息（不再按 chatType 分片）
    const messages = await getMessagesByStoryId(storyId);
    return Response.json(messages);
  } catch (error) {
    console.error('API error:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}
