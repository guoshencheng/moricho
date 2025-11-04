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
import type { StoryDataStructure } from '@/lib/ai/standard-data-types';
import {
  findDataItem,
  extractStyleFromStoryData,
  convertStyleToStandard,
  mergeStoryData,
} from '@/lib/ai/standard-data-types';
import { cn } from '@/lib/utils';
import { useTaskProgress } from '@/hooks/use-task-progress';
import client from '@/lib/client-request';

interface Story {
  id: string;
  step: number;
  isCompleted: boolean;
  title: string | null;
  brief: string | null;
  storyData: string | null;
  messages: Array<{
    id: string;
    role: string;
    parts: string | null;
    createdAt: Date;
  }>;
}

interface EditStoryClientProps {
  story: Story;
}

const PICTURE_BOOK_STYLE_PRESETS = [
  {
    id: 'watercolor-dreamy',
    name: '梦幻水彩',
    description: '柔和粉彩色调与轻盈笔触，营造梦幻童话般的朦胧光影。',
    palette: '粉彩色调、自然光晕',
    keywords: 'watercolor, soft, dreamy, fairy tale',
  },
  {
    id: 'crayon-texture',
    name: '蜡笔手绘',
    description: '保留颗粒质感与手绘线条，色彩饱满，富有童趣与动感。',
    palette: '高饱和原色、温暖色系',
    keywords: 'crayon, textured, playful, childlike',
  },
  {
    id: 'gouache-bold',
    name: '厚涂丙烯',
    description: '大胆笔触与强烈对比的色块，充满力量感与艺术表现力。',
    palette: '高对比暖冷色、粗犷笔触',
    keywords: 'gouache, bold, expressive, painterly',
  },
  {
    id: 'flat-graphic',
    name: '扁平几何',
    description: '干净的几何图形与块面配色，整体风格现代而简洁。',
    palette: '明快对比色、干净留白',
    keywords: 'flat, geometric, modern, graphic',
  },
  {
    id: 'ink-wash',
    name: '国风水墨',
    description: '墨水晕染配合留白构图，融入东方神韵与诗意氛围。',
    palette: '黑白灰+点彩、自然留白',
    keywords: 'ink, oriental, poetic, wash',
  },
] as const;

export default function EditStoryClient({ story: initialStory }: EditStoryClientProps) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(initialStory.step - 1);
  const [storyData, setStoryData] = useState<string | null>(initialStory.storyData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSavingStyle, setIsSavingStyle] = useState(false);
  const [isGeneratingImages, setIsGeneratingImages] = useState(false);
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);

  // 手动刷新数据
  const refreshStoryData = useCallback(async (showSuccessToast = true) => {
    setIsRefreshing(true);
    try {
      const response = await client.get(`/stories/${initialStory.id}`);
      setStoryData(response.data.storyData);
      if (showSuccessToast) {
        toast.success('数据已刷新');
      }
    } catch (error) {
      console.error('Failed to refresh story data:', error);
      toast.error('刷新失败');
    } finally {
      setIsRefreshing(false);
    }
  }, [initialStory.id]);

  // 启动任务处理器
  useEffect(() => {
    client.post('/queue/start').catch((err) => {
      console.error('Failed to start task processor:', err);
    });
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
    interval: 1000, // 1秒轮询一次，避免过于频繁
    onComplete: async (completedProgress) => {
      setIsGeneratingImages(false);
      const successCount = completedProgress.completedTasks;
      const failureCount = completedProgress.failedTasks;
      toast.success(
        `绘本图片生成完成：成功 ${successCount}，失败 ${failureCount}`,
      );
      await refreshStoryData(false);
      setCurrentJobId(null); // 清除 jobId，停止轮询
    },
    onError: (error) => {
      console.error('Failed to poll task progress:', error);
      toast.error('查询任务进度失败');
    },
  });

  const handleGenerateImages = useCallback(async () => {
    setIsGeneratingImages(true);
    setCurrentJobId(null); // 重置
    try {
      const response = await client.post(`/stories/${initialStory.id}/images`, {});

      const data = response.data;
      if (data.jobId) {
        setCurrentJobId(data.jobId);
        toast.success(`已创建 ${data.totalTasks} 个图片生成任务，正在处理中...`);
      } else {
        // 兼容旧格式（不应该发生）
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
  
  // 解析storyData，获取所有数据
  const allStoryData = useMemo<StoryDataStructure | null>(() => {
    if (!storyData) return null;
    try {
      return JSON.parse(storyData);
    } catch {
      return null;
    }
  }, [storyData]);

  const currentStyle = useMemo(() => extractStyleFromStoryData(allStoryData), [allStoryData]);

  const selectedStylePreset = useMemo(() => {
    if (!currentStyle) return null;
    return (
      PICTURE_BOOK_STYLE_PRESETS.find((preset) => preset.id === currentStyle.id) ??
      PICTURE_BOOK_STYLE_PRESETS.find((preset) => preset.name === currentStyle.name) ??
      null
    );
  }, [currentStyle]);

  const styleSelectValue = useMemo(() => {
    if (!currentStyle) return undefined;
    const preset = PICTURE_BOOK_STYLE_PRESETS.find((item) => item.id === currentStyle.id);
    return preset ? preset.id : undefined;
  }, [currentStyle]);

  const steps = ['故事概要', '初步拆解', '分镜详情', '绘本排版'];

  const canGoNext = () => {
    if (!allStoryData || !Array.isArray(allStoryData)) return false;
    // 根据当前步骤检查对应数据是否存在
    if (currentStep === 0) return findDataItem(allStoryData, 'summary') !== undefined;
    if (currentStep === 1) return findDataItem(allStoryData, 'elements') !== undefined;
    if (currentStep === 2) return findDataItem(allStoryData, 'details') !== undefined;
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
        await client.patch(`/stories/${initialStory.id}/style`, preset);
        setStoryData((prev) => {
          let parsed: StoryDataStructure | null = null;
          if (prev) {
            try {
              parsed = JSON.parse(prev) as StoryDataStructure;
            } catch (error) {
              console.warn('Failed to parse local storyData while updating style:', error);
            }
          }
          const merged = mergeStoryData(parsed, convertStyleToStandard(preset));
          return JSON.stringify(merged);
        });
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
    return 'layout'; // 第四步
  }, [currentStep]);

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
                  disabled={isGeneratingImages || isProcessing}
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
                <div
                  key={label}
                  className={cn(
                    'flex-1 rounded-md border px-3 py-2 text-center text-xs font-medium transition-colors',
                    index === currentStep
                      ? 'border-primary/60 bg-primary/10 text-primary'
                      : 'border-transparent bg-background text-muted-foreground'
                  )}
                >
                  {label}
                </div>
              ))}
            </div>
          </div>

          <div className="px-6 py-5 border-b space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">绘本风格</span>
              <span className="text-xs text-muted-foreground">
                {isSavingStyle
                  ? '保存中...'
                  : currentStyle?.name ?? '未设置'}
              </span>
            </div>
            <Select
              disabled={isSavingStyle}
              value={styleSelectValue}
              onValueChange={handleStyleChange}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="选择或更新绘本风格" />
              </SelectTrigger>
              <SelectContent>
                {PICTURE_BOOK_STYLE_PRESETS.map((preset) => (
                  <SelectItem key={preset.id} value={preset.id}>
                    <div className="space-y-1">
                      <span className="font-medium">{preset.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {preset.description}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {selectedStylePreset?.description ??
                currentStyle?.description ??
                '选择一个绘本风格，AI 会在后续步骤中保持视觉基调一致。'}
            </p>
          </div>

          <div className="px-6 py-4 border-b">
            <span className="text-sm font-medium text-muted-foreground">
              {currentStep === 3 ? '绘本图片' : '创作数据'}
            </span>
          </div>

          <ScrollArea className="flex-1 px-6 py-4">
            <Card className="border-none shadow-none bg-transparent">
              {currentStep === 3 ? (
                <StoryboardGallery storyData={allStoryData} />
              ) : (
                <DataPanel
                  storyData={allStoryData}
                  currentStep={currentStep}
                />
              )}
            </Card>
          </ScrollArea>

          <div className="border-t px-6 py-4 flex flex-col gap-3">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>步骤控制</span>
              <span>{steps[currentStep]}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                className="flex-1"
                variant="outline"
                onClick={handlePrev}
                disabled={currentStep === 0}
              >
                上一步
              </Button>
              <Button
                className="flex-1"
                onClick={handleNext}
                disabled={!canGoNext() || currentStep === 3}
              >
                {currentStep === 3 ? '完成' : '下一步'}
              </Button>
            </div>
          </div>
        </aside>

        {/* Chat Panel */}
        <div className="flex-[1] bg-background min-w-0 p-6">
          <ChatBox
            defaultMessages={[]}
            storyId={initialStory.id}
            stepType={currentStepType}
            placeholder={
              currentStep === 0
                ? '请输入故事提示...'
                : '输入任意内容开始生成...'
            }
            onFinish={refreshStoryData}
          />
        </div>
      </div>
    </div>
  );
}
