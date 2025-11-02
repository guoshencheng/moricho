'use client';

import { useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Settings2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import ChatBox from '@/components/chat-box';
import type { ToolCallProps } from '@/components/ai/tool-call';
import DataPanel from '@/components/data-panel';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import type { StoryDataStructure } from '@/lib/ai/standard-data-types';
import { findDataItem } from '@/lib/ai/standard-data-types';
import { cn } from '@/lib/utils';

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

export default function EditStoryClient({ story: initialStory }: EditStoryClientProps) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(initialStory.step - 1);
  const [toolCall, setToolCall] = useState<ToolCallProps | null>(null);
  const [storyData, setStoryData] = useState<string | null>(initialStory.storyData);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // 手动刷新数据
  const refreshStoryData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const response = await fetch(`/api/stories/${initialStory.id}`);
      if (response.ok) {
        const data = await response.json();
        setStoryData(data.storyData);
        toast.success('数据已刷新');
      }
    } catch (error) {
      console.error('Failed to refresh story data:', error);
      toast.error('刷新失败');
    } finally {
      setIsRefreshing(false);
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

  const steps = ['故事概要', '核心元素', '分镜详情'];

  const canGoNext = () => {
    if (!allStoryData || !Array.isArray(allStoryData)) return false;
    // 根据当前步骤检查对应数据是否存在
    if (currentStep === 0) return findDataItem(allStoryData, 'summary') !== undefined;
    if (currentStep === 1) return findDataItem(allStoryData, 'elements') !== undefined;
    return false;
  };

  const handleNext = () => {
    if (currentStep < 2 && canGoNext()) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const currentStepType = useMemo(() => {
    return currentStep === 0 ? 'summary' : currentStep === 1 ? 'elements' : 'details';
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
                  步骤 {currentStep + 1}/3 · {steps[currentStep]}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={refreshStoryData}
                disabled={isRefreshing}
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              </Button>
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

          <div className="px-6 py-4 border-b">
            <span className="text-sm font-medium text-muted-foreground">创作数据</span>
          </div>

          <ScrollArea className="flex-1 px-6 py-4">
            <Card className="border-none shadow-none bg-transparent">
              <DataPanel
                storyData={allStoryData}
                currentStep={currentStep}
              />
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
                disabled={!canGoNext() || currentStep === 2}
              >
                {currentStep === 2 ? '完成' : '下一步'}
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
            toolCall={toolCall}
            onFinish={refreshStoryData}
          />
        </div>
      </div>
    </div>
  );
}
