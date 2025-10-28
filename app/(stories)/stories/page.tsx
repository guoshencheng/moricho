import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { PlusCircle, FileText, Calendar, Edit } from 'lucide-react';
import { getUserStoriesFormatted, type UserStoryListItem } from '@/lib/db/queries';

export default async function StoriesPage() {
  const session = await auth();
  if (!session?.user) {
    redirect('/login');
  }

  const stories = await getUserStoriesFormatted(session.user.id);

  const stepLabels = ['故事概要', '核心元素', '分镜详情'];
  const stepColors = ['bg-blue-100 text-blue-800', 'bg-yellow-100 text-yellow-800', 'bg-green-100 text-green-800'];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">我的故事</h1>
              <p className="text-muted-foreground mt-1">管理和创作您的绘本故事</p>
            </div>
            <Link
              href="/stories/new"
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
            >
              <PlusCircle className="w-5 h-5" />
              创建新故事
            </Link>
          </div>
        </div>
      </div>

      {/* Stories Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {stories.length === 0 ? (
          <div className="text-center py-20">
            <FileText className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-xl font-semibold mb-2">还没有故事</h3>
            <p className="text-muted-foreground mb-6">创建您的第一个绘本故事</p>
            <Link
              href="/stories/new"
              className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
            >
              <PlusCircle className="w-5 h-5" />
              创建新故事
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {stories.map((story: UserStoryListItem) => (
              <div
                key={story.id}
                className="bg-card border rounded-lg p-6 hover:shadow-lg transition-shadow"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-muted-foreground" />
                    <span className="text-sm font-medium text-muted-foreground">
                      {stepLabels[story.step - 1]} 
                    </span>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${stepColors[story.step - 1]}`}>
                    步骤 {story.step}/3
                  </span>
                </div>

                <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                  {story.promptPreview}
                </p>

                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4">
                  <Calendar className="w-4 h-4" />
                  {new Date(story.createdAt).toLocaleDateString('zh-CN')}
                </div>

                <Link
                  href={`/stories/${story.id}/edit`}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors w-full justify-center text-sm font-medium"
                >
                  <Edit className="w-4 h-4" />
                  继续编辑
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

