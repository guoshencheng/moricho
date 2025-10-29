'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRequest } from 'ahooks';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { FileText, Calendar, Edit, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { UserStoryListItem } from '@/lib/db/queries';

const stepLabels = ['故事概要', '核心元素', '分镜详情'];

interface StoryListClientProps {
  initialStories: UserStoryListItem[];
}

export function StoryListClient({ initialStories }: StoryListClientProps) {
  const [stories, setStories] = useState(initialStories);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [storyToDelete, setStoryToDelete] = useState<string | null>(null);

  // 使用 useRequest 管理删除请求
  const { loading: isDeleting, runAsync: deleteStory } = useRequest(
    async (storyId: string) => {
      const response = await fetch(`/api/stories/${storyId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete story');
      }

      return response.json();
    },
    {
      manual: true,
      onSuccess: (_, [storyId]) => {
        setStories((prev) => prev.filter((s) => s.id !== storyId));
        toast.success('故事已删除');
      },
      onError: (error) => {
        console.error('Delete error:', error);
        toast.error('删除失败，请重试');
      },
    }
  );

  const handleDelete = (storyId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setStoryToDelete(storyId);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!storyToDelete) return;
    await deleteStory(storyToDelete);
    setDeleteDialogOpen(false);
    setStoryToDelete(null);
  };

  if (stories.length === 0) {
    return (
      <div className="text-center py-20">
        <FileText className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
        <h3 className="text-xl font-semibold mb-2">还没有故事</h3>
        <p className="text-muted-foreground mb-6">创建您的第一个绘本故事</p>
        <Link
          href="/stories/new"
          className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
        >
          创建新故事
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {stories.map((story) => (
        <div
          key={story.id}
          className="bg-card border rounded-lg p-6 hover:shadow-lg transition-shadow relative"
        >
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-muted-foreground" />
              <span className="text-sm font-medium text-muted-foreground">
                {stepLabels[story.step - 1]}
              </span>
            </div>
            <Badge variant="secondary">步骤 {story.step}/3</Badge>
          </div>

          <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
            {story.promptPreview}
          </p>

          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4">
            <Calendar className="w-4 h-4" />
            {new Date(story.createdAt).toLocaleDateString('zh-CN')}
          </div>

          <div className="flex gap-2">
            <Button asChild variant="outline" className="flex-1 justify-center">
              <Link
                href={`/stories/${story.id}/edit`}
                className="inline-flex items-center gap-2 text-sm font-medium"
              >
                <Edit className="w-4 h-4" />
                继续编辑
              </Link>
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={(e) => handleDelete(story.id, e)}
              disabled={isDeleting}
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              {isDeleting ? <Spinner /> : <Trash2 className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      ))}
    </div>

    <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>确认删除</AlertDialogTitle>
          <AlertDialogDescription>
            确定要删除这个故事吗？此操作无法撤销，所有相关数据将被永久删除。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>取消</AlertDialogCancel>
          <AlertDialogAction
            onClick={confirmDelete}
            disabled={isDeleting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isDeleting ? (
              <>
                <Spinner className="mr-2" />
                删除中...
              </>
            ) : (
              '删除'
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>
  );
}
