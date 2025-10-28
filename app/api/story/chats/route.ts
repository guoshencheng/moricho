import type { NextRequest } from 'next/server'
import { getMessagesByStoryId } from "@/lib/db/queries";


export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const storyId = searchParams.get('storyId') as string
    const chatType = searchParams.get('chatType') as 'summary' | 'elements' | 'details'
    const messages = await getMessagesByStoryId(storyId, chatType);
    return Response.json(messages);
  } catch (error) {
    console.error('API error:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}