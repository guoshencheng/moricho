'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import ChatBox, { type ChatMessage } from '@/components/chat-box';
import DataPanel from '@/components/data-panel';
import type { StorySummary, StepTwoData, StoryboardDetail } from '@/lib/types';

interface Story {
  id: string;
  step: number;
  isCompleted: boolean;
  prompt: string | null;
  storySummary: string | null;
  elementsJson: string | null;
  detailsJson: string | null;
  messages: Array<{
    id: string;
    role: string;
    content: string;
    step: number;
    createdAt: Date;
  }>;
}

interface EditStoryClientProps {
  story: Story;
}

export default function EditStoryClient({ story: initialStory }: EditStoryClientProps) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(initialStory.step - 1);
  const [isLoading, setIsLoading] = useState(false);
  
  const [summary, setSummary] = useState<StorySummary | null>(
    initialStory.prompt && initialStory.storySummary 
      ? { prompt: initialStory.prompt, summary: initialStory.storySummary }
      : null
  );
  
  const [elements, setElements] = useState<StepTwoData | null>(
    initialStory.elementsJson ? JSON.parse(initialStory.elementsJson) : null
  );
  
  const [details, setDetails] = useState<StoryboardDetail[] | null>(
    initialStory.detailsJson ? JSON.parse(initialStory.detailsJson) : null
  );

  const [messages, setMessages] = useState<Record<number, ChatMessage[]>>({
    0: [],
    1: [],
    2: [],
  });

  const steps = ['故事概要', '核心元素', '分镜详情'];

  useEffect(() => {
    // 加载消息历史
    const loadMessages = async () => {
      for (const msg of initialStory.messages) {
        const step = msg.step - 1;
        setMessages(prev => ({
          ...prev,
          [step]: [
            ...(prev[step] || []),
            {
              id: msg.id,
              role: msg.role as 'user' | 'assistant',
              content: msg.content,
              timestamp: new Date(msg.createdAt),
            },
          ],
        }));
      }
    };

    loadMessages();
  }, [initialStory.messages]);

  // 第一步：生成故事概要
  const handleStepOne = async (content: string) => {
    setIsLoading(true);
    try {
      // 添加用户消息
      addMessage(0, 'user', content);

      const response = await fetch('/api/story/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: content,
          storyId: initialStory.id,
          historyMessages: messages[0],
        }),
      });

      if (!response.ok) {
        throw new Error('生成失败');
      }

      // 处理流式响应
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let fullText = '';
      let result: StepTwoData | null = null;

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split('\n\n');

          for (const line of lines) {
            if (!line.trim() || !line.startsWith('data: ')) continue;

            const data = line.replace('data: ', '').trim();
            if (data === '[DONE]') break;

            try {
              const parsed = JSON.parse(data);
              if (parsed.type === 'text') {
                fullText = parsed.content;
                updateLastMessage(0, fullText);
              } else if (parsed.type === 'result') {
                result = parsed.data;
              }
            } catch (e) {
              console.error('Parse error:', e);
            }
          }
        }
      }

      if (result) {
        addMessage(0, 'assistant', result.summary);
        setSummary(result);
        toast.success('故事概要生成成功！');
      }
    } catch (error) {
      console.error('Error:', error);
      addMessage(0, 'assistant', '抱歉，生成失败了。', true);
      toast.error('生成失败，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  // 第二步：生成核心元素
  const handleStepTwo = async (_content: string) => {
    if (!summary) {
      toast.error('请先完成第一步');
      return;
    }

    setIsLoading(true);
    try {
      addMessage(1, 'user', '开始生成核心元素');

      const response = await fetch('/api/story/elements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary,
          storyId: initialStory.id,
          historyMessages: messages[1],
        }),
      });

      if (!response.ok) {
        throw new Error('生成失败');
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let fullText = '';
      let result: StepTwoData | null = null;

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split('\n\n');

          for (const line of lines) {
            if (!line.trim() || !line.startsWith('data: ')) continue;

            const data = line.replace('data: ', '').trim();
            if (data === '[DONE]') break;

            try {
              const parsed = JSON.parse(data);
              if (parsed.type === 'text') {
                fullText = parsed.content;
                updateLastMessage(1, fullText);
              } else if (parsed.type === 'result') {
                result = parsed.data;
              }
            } catch (e) {
              console.error('Parse error:', e);
            }
          }
        }
      }

      if (result) {
        addMessage(1, 'assistant', '核心元素已生成');
        setElements(result);
        toast.success('核心元素生成成功！');
      }
    } catch (error) {
      console.error('Error:', error);
      addMessage(1, 'assistant', '抱歉，生成失败了。', true);
      toast.error('生成失败，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  // 第三步：生成分镜详情
  const handleStepThree = async (_content: string) => {
    if (!elements || !elements.storyboardSummaries) {
      toast.error('请先完成第二步');
      return;
    }

    setIsLoading(true);
    try {
      addMessage(2, 'user', '开始生成分镜详情');

      const response = await fetch('/api/story/details', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summaries: elements.storyboardSummaries,
          elements,
          storyId: initialStory.id,
          historyMessages: messages[2],
        }),
      });

      if (!response.ok) {
        throw new Error('生成失败');
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let fullText = '';
      let result: StoryboardDetail[] | null = null;

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split('\n\n');

          for (const line of lines) {
            if (!line.trim() || !line.startsWith('data: ')) continue;

            const data = line.replace('data: ', '').trim();
            if (data === '[DONE]') break;

            try {
              const parsed = JSON.parse(data);
              if (parsed.type === 'text') {
                fullText = parsed.content;
                updateLastMessage(2, fullText);
              } else if (parsed.type === 'result') {
                result = parsed.data;
              }
            } catch (e) {
              console.error('Parse error:', e);
            }
          }
        }
      }

      if (result) {
        addMessage(2, 'assistant', `分镜详情已生成：共${result.length}个分镜`);
        setDetails(result);
        toast.success('分镜详情生成成功！');
      }
    } catch (error) {
      console.error('Error:', error);
      addMessage(2, 'assistant', '抱歉，生成失败了。', true);
      toast.error('生成失败，请重试');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async (content: string) => {
    switch (currentStep) {
      case 0:
        await handleStepOne(content);
        break;
      case 1:
        await handleStepTwo(content);
        break;
      case 2:
        await handleStepThree(content);
        break;
    }
  };

  const addMessage = (step: number, role: 'user' | 'assistant', content: string, isError = false) => {
    const newMessage: ChatMessage = {
      id: `${Date.now()}-${Math.random()}`,
      role,
      content,
      timestamp: new Date(),
    };

    setMessages(prev => ({
      ...prev,
      [step]: [...(prev[step] || []), newMessage],
    }));

    return newMessage;
  };

  const updateLastMessage = (step: number, content: string) => {
    setMessages(prev => ({
      ...prev,
      [step]: prev[step].map((msg, i, arr) => 
        i === arr.length - 1 ? { ...msg, content } : msg
      ),
    }));
  };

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
      
      // 自动触发第二步或第三步
      if (currentStep === 0 && elements === null) {
        setTimeout(() => handleStepTwo('开始生成核心元素'), 300);
      } else if (currentStep === 1 && details === null) {
        setTimeout(() => handleStepThree('开始生成分镜详情'), 300);
      }
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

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
      <div className="flex-1 flex overflow-hidden">
        {/* Chat Panel */}
        <div className="flex-1 border-r bg-background">
          <ChatBox
            messages={messages[currentStep] || []}
            onSendMessage={handleSendMessage}
            isLoading={isLoading}
            placeholder={
              currentStep === 0
                ? '请输入故事提示...'
                : '输入任意内容开始生成...'
            }
          />
        </div>

        {/* Data Panel */}
        <div className="w-96 overflow-y-auto bg-muted/20 p-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Settings2 className="w-5 h-5" />
              生成数据
            </h2>
          </div>
          <DataPanel
            currentStep={currentStep}
            summary={summary}
            elements={elements}
            details={details}
          />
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

