'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import ChatBox from '@/components/chat-box';
import type { ToolCallProps } from '@/components/ai/tool-call';
import DataPanel from '@/components/data-panel';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Card } from '@/components/ui/card';
import type { StorySummary, StepTwoData, StoryboardDetail } from '@/lib/types';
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
  
  const [summary, setSummary] = useState<StorySummary | null>(() => {
    if (!initialStory.storyData) return null;
    try {
      const data = JSON.parse(initialStory.storyData);
      return data.summary || null;
    } catch {
      return null;
    }
  });
  
  const [elements, setElements] = useState<StepTwoData | null>(() => {
    if (!initialStory.storyData) return null;
    try {
      const data = JSON.parse(initialStory.storyData);
      return data.elements || null;
    } catch {
      return null;
    }
  });
  
  const [details, setDetails] = useState<StoryboardDetail[] | null>(() => {
    if (!initialStory.storyData) return null;
    try {
      const data = JSON.parse(initialStory.storyData);
      return data.details || null;
    } catch {
      return null;
    }
  });

  const steps = ['故事概要', '核心元素', '分镜详情'];

  const canGoNext = () => {
    switch (currentStep) {
      case 0:
        return summary !== null;
      case 1:
        return elements !== null;
      case 2:
        return false;
      default:
        return false;
    }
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
          />
        </div>

        {/* Data Panel */}
        <div className="w-96 bg-muted/20 p-0 border-l">
          <div className="px-6 py-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Settings2 className="w-5 h-5" />
              生成数据
            </h2>
          </div>
          <Separator />
          <ScrollArea className="h-[calc(100vh-64px-64px)] p-6">
            <Card className="border-none shadow-none bg-transparent">
              <DataPanel
                currentStep={currentStep}
                summary={summary}
                elements={elements}
                details={details}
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
