import { auth } from '../(auth)/auth';
import { redirect } from 'next/navigation';

export default async function StoryPage() {
  const session = await auth();
  
  if (!session?.user) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">绘本故事生成器</h1>
        <div className="border rounded-lg p-8 text-center">
          <p className="text-muted-foreground">UI 组件开发中...</p>
          <p className="text-sm mt-4">API Routes 已就绪，请继续完善前端组件</p>
        </div>
      </div>
    </div>
  );
}

