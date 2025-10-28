import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import EditStoryClient from '@/components/edit-story-client';
import { getStoryById } from '@/lib/db/queries';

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

  return <EditStoryClient story={story} />;
}

