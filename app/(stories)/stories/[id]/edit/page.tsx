import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import EditStoryClient from '@/components/edit-story-client';
import { getStoryById } from '@/lib/db/queries';
import { getElementsByStoryId } from '@/lib/db/element-queries';
import { getStoryboardsByStoryId } from '@/lib/db/storyboard-queries';
import { getBatchAssetsByTargets } from '@/lib/db/asset-queries';

export default async function EditStoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const { id } = await params;

  if (!session?.user) {
    redirect('/login');
  }

  const story = await getStoryById(id);

  if (!story) {
    redirect('/stories');
  }

  if (story.userId !== session.user.id) {
    redirect('/stories');
  }

  // 加载关联数据
  const [elements, storyboards] = await Promise.all([
    getElementsByStoryId(id),
    getStoryboardsByStoryId(id),
  ]);

  console.log('elements', elements)
  console.log('storyboards', storyboards)
  console.log('story', story)

  // 加载分镜的资源
  const storyboardIds = storyboards.map(sb => sb.id);
  const assetsMap = await getBatchAssetsByTargets(storyboardIds, 'storyboard');

  return (
    <EditStoryClient 
      story={story} 
      elements={elements}
      storyboards={storyboards}
      assetsMap={assetsMap}
    />
  );
}
