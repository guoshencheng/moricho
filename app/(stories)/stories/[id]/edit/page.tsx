import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import EditStoryClient from '@/components/edit-story-client';
import { getStoryById } from '@/lib/db/queries';
import { getElementsByStoryId } from '@/lib/db/element-queries';
import { getStoryboardsByStoryId } from '@/lib/db/storyboard-queries';
import { getBatchAssetsByTargets } from '@/lib/db/asset-queries';

const STEP_NAME_TO_INDEX: Record<string, number> = {
  summary: 0,
  elements: 1,
  details: 2,
  layout: 3,
};

const MAX_STEP_INDEX = 3;

function parseStepQuery(step?: string | string[]) {
  if (!step) return undefined;
  const value = Array.isArray(step) ? step[0] : step;
  if (!value) return undefined;
  const normalized = value.toLowerCase();
  if (normalized in STEP_NAME_TO_INDEX) {
    return STEP_NAME_TO_INDEX[normalized];
  }

  const numeric = Number(value);
  if (!Number.isNaN(numeric)) {
    const zeroBased = numeric - 1;
    return Math.min(Math.max(zeroBased, 0), MAX_STEP_INDEX);
  }

  return undefined;
}

export default async function EditStoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ step?: string | string[] }>;
}) {
  const session = await auth();
  const { id } = await params;
  const query = (await searchParams) ?? {};
  const initialStepOverride = parseStepQuery(query.step);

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

  // 加载分镜的资源
  const storyboardIds = storyboards.map(sb => sb.id);
  const assetsMap = await getBatchAssetsByTargets(storyboardIds, 'storyboard');

  return (
    <EditStoryClient 
      story={story} 
      elements={elements}
      storyboards={storyboards}
      assetsMap={assetsMap}
      initialStepOverride={initialStepOverride}
    />
  );
}
