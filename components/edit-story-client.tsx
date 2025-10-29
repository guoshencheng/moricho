'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Settings2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import ChatBox from '@/components/chat-box';
import type { ToolCallProps } from '@/components/ai/tool-call';
import DataPanel from '@/components/data-panel';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Card } from '@/components/ui/card';
import type { StandardDataItem, StoryDataStructure } from '@/lib/ai/standard-data-types';
import { findDataItem } from '@/lib/ai/standard-data-types';
import { Chat } from '@ai-sdk/react';
import type { UIMessage } from 'ai';
import { getMessagesByStoryId } from '@/lib/db/queries';
import client from '@/lib/client-request';
import { useRequest } from 'ahooks';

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

  const currentChatType = useMemo(() => {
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
            <p className="text-sm text-muted-foreground">
              步骤 {currentStep + 1}/3 - {steps[currentStep]}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={`w-2 h-2 rounded-full ${
                i <= currentStep ? 'bg-primary' : 'bg-muted'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex min-h-0">
        {/* Chat Panel */}
        <div className="flex-1 border-r bg-background min-h-0">
          <ChatBox
            key={currentChatType}
            defaultMessages={[]}
            storyId={initialStory.id}
            chatType={currentChatType}
            placeholder={
              currentStep === 0
                ? '请输入故事提示...'
                : '输入任意内容开始生成...'
            }
            toolCall={toolCall}
            onFinish={refreshStoryData}
          />
        </div>

        {/* Data Panel */}
        <div className="w-96 bg-muted/20 p-0 border-l">
          <div className="px-6 py-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Settings2 className="w-5 h-5" />
              生成数据
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={refreshStoryData}
              disabled={isRefreshing}
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </Button>
          </div>
          <Separator />
          <ScrollArea className="h-[calc(100vh-64px-64px)] p-6">
            <Card className="border-none shadow-none bg-transparent">
              <DataPanel
                storyData={allStoryData}
                currentStep={currentStep}
              />
            </Card>
          </ScrollArea>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t bg-card px-6 py-4 flex items-center justify-between">
        <Button
          variant="outline"
          onClick={handlePrev}
          disabled={currentStep === 0}
        >
          上一步
        </Button>
        <div className="flex-1 text-center text-sm text-muted-foreground">
          {steps[currentStep]}
        </div>
        <Button
          onClick={handleNext}
          disabled={!canGoNext() || currentStep === 2}
        >
          {currentStep === 2 ? '完成' : '下一步'}
        </Button>
      </div>
    </div>
  );
}
