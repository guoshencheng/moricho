import { auth } from '@/app/(auth)/auth';
import { getStoryById } from '@/lib/db/queries';
import { getBatchAssetsByTargets } from '@/lib/db/asset-queries';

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

    // 从查询参数获取 storyboardIds
    const url = new URL(request.url);
    const storyboardIdsParam = url.searchParams.get('storyboardIds');
    const storyboardIds = storyboardIdsParam ? storyboardIdsParam.split(',') : [];

    if (storyboardIds.length === 0) {
      return Response.json({
        success: true,
        assets: {},
      });
    }

    const assetsMap = await getBatchAssetsByTargets(storyboardIds, 'storyboard');

    // 转换 Map 为普通对象以便 JSON 序列化
    const assetsObject: Record<string, unknown> = {};
    assetsMap.forEach((value, key) => {
      assetsObject[key] = value;
    });

    return Response.json({
      success: true,
      assets: assetsObject,
    });
  } catch (error) {
    console.error('[Assets API] Error:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}

