import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import { OneClickGenerator } from '@/components/one-click-generator';

export default async function OneClickStoryPage() {
  const session = await auth();
  if (!session?.user) {
    redirect('/login');
  }

  return <OneClickGenerator />;
}

