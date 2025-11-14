import { createStory } from '@/lib/db/queries';
import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';

export default async function NewStoryPage() {
  const session = await auth();
  
  if (!session?.user) {
    redirect('/login');
  }

  const story = await createStory(session.user.id);
  
  redirect(`/stories/${story.id}/edit-v2`);
}

