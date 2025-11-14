import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { PlusCircle, Sparkles } from 'lucide-react';
import { getUserStoriesFormatted } from '@/lib/db/queries';
import { StoryListClient } from '@/components/story-list-client';

export default async function StoriesPage() {
  const session = await auth();
  if (!session?.user) {
    redirect('/login');
  }

  const stories = await getUserStoriesFormatted(session.user.id);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">MoriCho</h1>
              <p className="text-muted-foreground mt-1">管理和创作您的绘本故事</p>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" asChild>
                <Link href="/stories/one-click" className="inline-flex items-center gap-2">
                  <Sparkles className="w-5 h-5" />
                  一键生成
                </Link>
              </Button>
              <Button asChild>
                <Link href="/stories/new" className="inline-flex items-center gap-2">
                  <PlusCircle className="w-5 h-5" />
                  创建新故事
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Stories Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <StoryListClient initialStories={stories} />
      </div>
    </div>
  );
}
