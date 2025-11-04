'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Settings2, RefreshCw, ImageDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import ChatBox from '@/components/chat-box';
import DataPanel from '@/components/data-panel';
import StoryboardGallery from '@/components/storyboard-gallery';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Element, Storyboard, Asset } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useTaskProgress } from '@/hooks/use-task-progress';
import client from '@/lib/client-request';

interface Story {
  id: string;
  step: number;
  isCompleted: boolean;
  title: string | null;
  brief: string | null;
  summary: string | null;
  styleName: string | null;
  styleDescription: string | null;
  styleKeywords: string | null;
  elementIds: string[];
  messages?: Array<{
    id: string;
    role: string;
    parts: string | null;
    createdAt: Date;
  }>;
}

interface EditStoryClientProps {
  story: Story;
  elements: Element[];
  storyboards: Storyboard[];
  assetsMap: Map<string, Asset[]>;
}

const PICTURE_BOOK_STYLE_PRESETS = [
  {
    id: 'watercolor-dreamy',
    name: '梦幻水彩',
    description: '柔和粉彩色调与轻盈笔触，营造梦幻童话般的朦胧光影。',
    keywords: 'watercolor, soft, dreamy, fairy tale',
  },
  {
    id: 'crayon-texture',
    name: '蜡笔手绘',
    description: '保留颗粒质感与手绘线条，色彩饱满，富有童趣与动感。',
    keywords: 'crayon, textured, playful, childlike',
  },
  {
    id: 'gouache-bold',
    name: '厚涂丙烯',
    description: '大胆笔触与强烈对比的色块，充满力量感与艺术表现力。',
    keywords: 'gouache, bold, expressive, painterly',
  },
  {
    id: 'flat-graphic',
    name: '扁平几何',
    description: '干净的几何图形与块面配色，整体风格现代而简洁。',
    keywords: 'flat, geometric, modern, graphic',
  },
  {
    id: 'ink-wash',
    name: '国风水墨',
    description: '墨水晕染配合留白构图，融入东方神韵与诗意氛围。',
    keywords: 'ink, oriental, poetic, wash',
  },
] as const;

export default function EditStoryClient({
  story: initialStory,
  elements: initialElements,
  storyboards: initialStoryboards,
  assetsMap: initialAssetsMap,
}: EditStoryClientProps) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(initialStory.step - 1);
  const [elements, setElements] = useState(initialElements);
  const [storyboards, setStoryboards] = useState(initialStoryboards);
  const [assetsMap, setAssetsMap] = useState(initialAssetsMap);
  const [summary, setSummary] = useState(initialStory.summary);
  const [styleName, setStyleName] = useState(initialStory.styleName);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSavingStyle, setIsSavingStyle] = useState(false);
  const [isGeneratingImages, setIsGeneratingImages] = useState(false);
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);

  // 手动刷新数据
  const refreshStoryData = useCallback(async (showSuccessToast = true) => {
    setIsRefreshing(true);
    try {
      // 并行请求所有数据
      const [storyRes, elementsRes, storyboardsRes] = await Promise.all([
        client.get(`/stories/${initialStory.id}`),
        client.get(`/stories/${initialStory.id}/elements`),
        client.get(`/stories/${initialStory.id}/storyboards`),
      ]);

      setSummary(storyRes.data.summary);
      setStyleName(storyRes.data.styleName);
      setElements(elementsRes.data.elements || []);
      setStoryboards(storyboardsRes.data.storyboards || []);

      // 重新加载资源
      const sbIds = (storyboardsRes.data.storyboards || []).map((sb: Storyboard) => sb.id);
      if (sbIds.length > 0) {
        const assetsRes = await client.get(`/stories/${initialStory.id}/assets`, {
          params: { storyboardIds: sbIds.join(',') },
        });
        setAssetsMap(new Map(Object.entries(assetsRes.data.assets || {})));
      }

      if (showSuccessToast) {
        toast.success('数据已刷新');
      }
    } catch (error) {
      console.error('Failed to refresh story data:', error);
      toast.error('刷新失败，使用本地数据');
    } finally {
      setIsRefreshing(false);
    }
  }, [initialStory.id]);

  // 启动任务处理器
  useEffect(() => {
    // client.post('/queue/start').catch((err) => {
    //   console.error('Failed to start task processor:', err);
    // });
  }, []);

  // 查询该故事的最新任务
  useEffect(() => {
    const fetchLatestJob = async () => {
      try {
        const response = await client.get(`/stories/${initialStory.id}/images/jobs`);
        const job = response.data.job;
        if (job && (job.status === 'pending' || job.status === 'processing')) {
          setCurrentJobId(job.id);
        }
      } catch (error) {
        console.error('Failed to fetch latest job:', error);
      }
    };

    fetchLatestJob();
  }, [initialStory.id]);

  // 使用任务进度 hook
  const {
    progress,
    isLoading: isPollingProgress,
    isCompleted,
    isProcessing,
    progressPercentage,
  } = useTaskProgress({
    jobId: currentJobId,
    enabled: !!currentJobId,
    interval: 1000,
    onComplete: async (completedProgress) => {
      setIsGeneratingImages(false);
      const successCount = completedProgress.completedTasks;
      const failureCount = completedProgress.failedTasks;
      toast.success(
        `绘本图片生成完成：成功 ${successCount}，失败 ${failureCount}`,
      );
      await refreshStoryData(false);
      setCurrentJobId(null);
    },
    onError: (error) => {
      console.error('Failed to poll task progress:', error);
      toast.error('查询任务进度失败');
    },
  });

  const handleGenerateImages = useCallback(async () => {
    setIsGeneratingImages(true);
    setCurrentJobId(null);
    try {
      const response = await client.post(`/stories/${initialStory.id}/images`, {});

      const data = response.data;
      if (data.jobId) {
        setCurrentJobId(data.jobId);
        toast.success(`已创建 ${data.totalTasks} 个图片生成任务，正在处理中...`);
      } else {
        toast.success('任务已提交');
        setIsGeneratingImages(false);
      }
    } catch (error) {
      console.error('Failed to generate storyboard images:', error);
      const message =
        error instanceof Error
          ? error.message
          : '生成绘本图片失败';
      toast.error(message);
      setIsGeneratingImages(false);
    }
  }, [initialStory.id]);

  const currentStylePreset = useMemo(() => {
    if (!styleName) return null;
    return PICTURE_BOOK_STYLE_PRESETS.find((preset) => preset.name === styleName) || null;
  }, [styleName]);

  const steps = ['故事概要', '初步拆解', '分镜详情', '绘本排版'];

  const canGoNext = () => {
    if (currentStep === 0) return !!summary;
    if (currentStep === 1) return elements.length > 0 && storyboards.length > 0;
    if (currentStep === 2) return storyboards.some(sb => sb.detailSceneDescription);
    return false;
  };

  const handleNext = () => {
    if (currentStep < 3 && canGoNext()) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleStyleChange = useCallback(
    async (styleId: string) => {
      const preset = PICTURE_BOOK_STYLE_PRESETS.find((item) => item.id === styleId);
      if (!preset) return;
      setIsSavingStyle(true);
      try {
        await client.patch(`/stories/${initialStory.id}/style`, {
          name: preset.name,
          description: preset.description,
          keywords: preset.keywords,
        });
        setStyleName(preset.name);
        toast.success('绘本风格已更新');
      } catch (error) {
        console.error('Failed to update story style:', error);
        toast.error('更新绘本风格失败');
      } finally {
        setIsSavingStyle(false);
      }
    },
    [initialStory.id],
  );

  const currentStepType = useMemo(() => {
    if (currentStep === 0) return 'summary';
    if (currentStep === 1) return 'elements';
    if (currentStep === 2) return 'details';
    return 'layout';
  }, [currentStep]);

  console.log(currentStepType)

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <div className="border-b bg-card px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/stories')}
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold">创作绘本故事</h1>
            <p className="text-sm text-muted-foreground">与 AI 协作，完善每个创作步骤</p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex min-h-0">
        {/* Data Panel */}
        <aside className="flex-[2] min-w-[360px] max-w-[600px] bg-muted/20 border-r flex flex-col">
          <div className="px-6 py-6 border-b">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <Settings2 className="w-5 h-5" />
                  信息面板
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  步骤 {currentStep + 1}/4 · {steps[currentStep]}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={handleGenerateImages}
                  disabled={isGeneratingImages || isProcessing || storyboards.length === 0}
                >
                  {isGeneratingImages || isProcessing ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <ImageDown className="w-4 h-4" />
                  )}
                  <span className="ml-2">
                    {isGeneratingImages || isProcessing
                      ? progress
                        ? `生成中... ${progress.completedTasks}/${progress.totalTasks} (${progressPercentage}%)`
                        : '生成中...'
                      : '生成图片'}
                  </span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => refreshStoryData()}
                  disabled={isRefreshing}
                >
                  <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                </Button>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2">
              {steps.map((label, index) => (
                // biome-ignore lint/a11y/useKeyWithClickEvents: <explanation>
<div
                  key={label}
                  className={cn(
                    'flex-1 rounded-md border px-3 py-2 text-center text-xs font-medium transition-colors cursor-pointer',
                    index === currentStep
                      ? 'border-primary/60 bg-primary/10 text-primary'
                      : 'border-transparent bg-background text-muted-foreground hover:bg-muted'
                  )}
                  onClick={() => setCurrentStep(index)}
                >
                  {label}
                </div>
              ))}
            </div>
          </div>

          <ScrollArea className="flex-1 px-6 py-6">
            {currentStep === 3 ? (
              <StoryboardGallery storyboards={storyboards} assets={assetsMap} />
            ) : (
              <DataPanel
                summary={summary}
                elements={elements}
                storyboards={storyboards}
                currentStep={currentStep}
              />
            )}
          </ScrollArea>

          <div className="px-6 py-4 border-t flex items-center justify-between">
            <Button variant="outline" onClick={handlePrev} disabled={currentStep === 0}>
              上一步
            </Button>
            <div className="text-sm text-muted-foreground">
              {currentStep + 1} / {steps.length}
            </div>
            <Button onClick={handleNext} disabled={!canGoNext() || currentStep === 3}>
              下一步
            </Button>
          </div>
        </aside>

        {/* Chat Area */}
        <main className="flex-[3] flex flex-col">
          {currentStep < 3 && (
            <div className="flex-1 flex flex-col overflow-auto">
              <div className="px-6 py-4 border-b">
                <h2 className="text-lg font-semibold">AI 对话</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {currentStep === 0 && '描述你想创作的绘本故事'}
                  {currentStep === 1 && '与 AI 讨论故事中的角色、物品和场景'}
                  {currentStep === 2 && '完善分镜的详细描述'}
                </p>
              </div>
              <div className="flex-1 min-h-0">
                <ChatBox
                  storyId={initialStory.id}
                  stepType={currentStepType as 'summary' | 'elements' | 'details'}
                  defaultMessages={[]}
                />
              </div>
            </div>
          )}
          {currentStep === 3 && (
            <div className="flex-1 flex flex-col items-center justify-center p-6">
              <Card className="max-w-md p-6 space-y-4">
                <h2 className="text-xl font-semibold">绘本风格设置</h2>
                <p className="text-sm text-muted-foreground">
                  选择一个绘本风格，然后点击 &ldquo;生成图片&rdquo; 按钮
                </p>
                <Select
                  value={currentStylePreset?.id}
                  onValueChange={handleStyleChange}
                  disabled={isSavingStyle}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="选择绘本风格" />
                  </SelectTrigger>
                  <SelectContent>
                    {PICTURE_BOOK_STYLE_PRESETS.map((preset) => (
                      <SelectItem key={preset.id} value={preset.id}>
                        <div className="flex flex-col">
                          <span className="font-medium">{preset.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {preset.description}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {currentStylePreset && (
                  <div className="mt-4 p-4 bg-muted rounded-lg">
                    <h3 className="font-medium mb-2">{currentStylePreset.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {currentStylePreset.description}
                    </p>
                  </div>
                )}
              </Card>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
