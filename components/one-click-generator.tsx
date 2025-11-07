'use client';

import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle2, Loader2, AlertTriangle, Circle, Image as ImageIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import client from '@/lib/client-request';

const WORKFLOW_STEPS = [
  { key: 'summary', label: '故事概要', toolName: 'updateStorySummary' },
  { key: 'elements', label: '初步拆解', toolName: 'updateStoryElements' },
  { key: 'details', label: '分镜详情', toolName: 'updateStoryboardDetails' },
] as const;

type WorkflowStepKey = (typeof WORKFLOW_STEPS)[number]['key'];
type WorkflowStepStatus = 'idle' | 'pending' | 'running' | 'success' | 'error';

type WorkflowStepState = {
  key: WorkflowStepKey;
  label: string;
  toolName: string;
  status: WorkflowStepStatus;
  message?: string;
};

type StoryResponse = {
  id: string;
  title: string | null;
  brief: string | null;
  summary: string | null;
};

type StoryboardResponse = {
  id: string;
  sequence: number;
  summarySceneDescription: string | null;
  summaryDialogue: string | null;
  detailSceneDescription: string | null;
  detailCameraAngle: string | null;
  characterDescription: string | null;
  imageStatus: string | null;
};

const DEFAULT_IMAGE_WIDTH = 1728;
const DEFAULT_IMAGE_HEIGHT = 2304;

export function OneClickGenerator() {
  const router = useRouter();
  const [prompt, setPrompt] = useState('');
  const [storyId, setStoryId] = useState<string | null>(null);
  const [storyInfo, setStoryInfo] = useState<StoryResponse | null>(null);
  const [storyboards, setStoryboards] = useState<StoryboardResponse[]>([]);
  const [workflowSteps, setWorkflowSteps] = useState<WorkflowStepState[]>(
    () =>
      WORKFLOW_STEPS.map((step) => ({
        ...step,
        status: 'idle',
      })) as WorkflowStepState[],
  );
  const [isRunningWorkflow, setIsRunningWorkflow] = useState(false);
  const [workflowError, setWorkflowError] = useState<string | null>(null);
  const [isReadyForImages, setIsReadyForImages] = useState(false);
  const [isSubmittingImages, setIsSubmittingImages] = useState(false);

  const progress = useMemo(() => {
    const completed = workflowSteps.filter((step) => step.status === 'success').length;
    return Math.round((completed / WORKFLOW_STEPS.length) * 100);
  }, [workflowSteps]);

  const ensureStoryId = useCallback(async () => {
    if (storyId) return storyId;
    const response = await client.post('/stories');
    const newStoryId = response.data.id as string;
    setStoryId(newStoryId);
    return newStoryId;
  }, [storyId]);

  const updateStepStatus = useCallback(
    (key: WorkflowStepKey, status: WorkflowStepStatus, message?: string) => {
      setWorkflowSteps((prev) =>
        prev.map((step) =>
          step.key === key
            ? {
                ...step,
                status,
                ...(message ? { message } : {}),
              }
            : step,
        ),
      );
    },
    [],
  );

  const resetWorkflow = useCallback(() => {
    setWorkflowSteps(
      WORKFLOW_STEPS.map((step) => ({
        ...step,
        status: 'pending',
        message: undefined,
      })),
    );
    setIsReadyForImages(false);
    setWorkflowError(null);
  }, []);

  const fetchLatestStoryData = useCallback(
    async (id: string) => {
      const [storyRes, storyboardRes] = await Promise.all([
        client.get(`/stories/${id}`),
        client.get(`/stories/${id}/storyboards`),
      ]);

      setStoryInfo({
        id: storyRes.data.id,
        title: storyRes.data.title,
        brief: storyRes.data.brief,
        summary: storyRes.data.summary,
      });

      setStoryboards(storyboardRes.data?.storyboards ?? []);
    },
    [],
  );

  const runWorkflow = useCallback(async () => {
    if (!prompt.trim()) {
      toast.error('请输入提示词');
      return;
    }
    if (isRunningWorkflow) {
      return;
    }

    setIsRunningWorkflow(true);
    resetWorkflow();

    try {
      const id = await ensureStoryId();

      for (const step of WORKFLOW_STEPS) {
        updateStepStatus(step.key, 'running');
        const response = await client.post('/story/execute-tool', {
          storyId: id,
          toolName: step.toolName,
          conversationContext: prompt,
        });

        if (!response.data?.success) {
          throw new Error(response.data?.error || '执行失败，请稍后重试');
        }

        updateStepStatus(step.key, 'success');
      }

      await fetchLatestStoryData(id);
      setIsReadyForImages(true);
      toast.success('故事内容生成完成');
    } catch (error) {
      const message = error instanceof Error ? error.message : '生成失败，请稍后再试';
      setWorkflowError(message);
      toast.error(message);
      console.error('One-click workflow failed:', error);
    } finally {
      setIsRunningWorkflow(false);
    }
  }, [ensureStoryId, fetchLatestStoryData, isRunningWorkflow, prompt, resetWorkflow, updateStepStatus]);

  const submitImageJobs = useCallback(async () => {
    if (!storyId) {
      toast.error('请先生成故事内容');
      return;
    }
    if (storyboards.length === 0) {
      toast.error('暂无可生成的分镜');
      return;
    }

    setIsSubmittingImages(true);

    try {
      await Promise.all(
        storyboards.map((storyboard) =>
          client.post(`/stories/${storyId}/storyboards/${storyboard.id}/image`, {
            width: DEFAULT_IMAGE_WIDTH,
            height: DEFAULT_IMAGE_HEIGHT,
          }),
        ),
      );
      toast.success('所有图片生成任务已提交');
    } catch (error) {
      const message = error instanceof Error ? error.message : '生成图片失败，请重试';
      toast.error(message);
      console.error('Submit images failed:', error);
    } finally {
      setIsSubmittingImages(false);
    }
  }, [storyId, storyboards]);

  const renderStatusIcon = (status: WorkflowStepStatus) => {
    if (status === 'running') {
      return <Loader2 className="w-4 h-4 text-primary animate-spin" />;
    }
    if (status === 'success') {
      return <CheckCircle2 className="w-4 h-4 text-green-500" />;
    }
    if (status === 'error') {
      return <AlertTriangle className="w-4 h-4 text-destructive" />;
    }
    if (status === 'pending') {
      return <Circle className="w-4 h-4 text-muted-foreground" />;
    }
    return <Circle className="w-4 h-4 text-muted-foreground/50" />;
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => router.push('/stories')} className="gap-2">
            <ArrowLeft className="w-4 h-4" />
            返回故事列表
          </Button>
          {storyId && (
            <Button variant="outline" onClick={() => router.push(`/stories/${storyId}/edit`)}>
              前往编辑器
            </Button>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>输入提示词</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              placeholder="描述你想要创作的故事，例如：一个勇敢的小狐狸在森林里寻找遗失的月光..."
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              rows={6}
              disabled={isRunningWorkflow}
            />
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                系统会按照故事概要 → 初步拆解 → 分镜详情的顺序自动完成全部步骤
              </p>
              <Button onClick={runWorkflow} disabled={isRunningWorkflow}>
                {isRunningWorkflow && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                开始一键生成
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <CardTitle>生成进度</CardTitle>
              <Badge variant="secondary">{progress}%</Badge>
            </div>
            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {workflowSteps.map((step) => (
              <div
                key={step.key}
                className="flex items-center justify-between rounded-md border px-3 py-2"
              >
                <div className="flex items-center gap-3">
                  {renderStatusIcon(step.status)}
                  <span className="font-medium">{step.label}</span>
                </div>
                <span className="text-sm text-muted-foreground">
                  {step.status === 'success' && '已完成'}
                  {step.status === 'running' && '生成中'}
                  {step.status === 'error' && '失败'}
                  {step.status === 'pending' && '排队中'}
                  {step.status === 'idle' && '等待中'}
                </span>
              </div>
            ))}
            {workflowError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {workflowError}
              </div>
            )}
          </CardContent>
        </Card>

        {storyInfo?.summary && (
          <Card>
            <CardHeader>
              <CardTitle>故事概要</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {storyInfo.title && <h3 className="text-lg font-semibold">{storyInfo.title}</h3>}
              {storyInfo.brief && (
                <p className="text-sm text-muted-foreground">{storyInfo.brief}</p>
              )}
              <p className="whitespace-pre-wrap text-sm text-muted-foreground">{storyInfo.summary}</p>
            </CardContent>
          </Card>
        )}

        {storyboards.length > 0 && (
          <Card>
            <CardHeader className="flex items-center justify-between">
              <CardTitle>分镜概览</CardTitle>
              <Badge variant="outline">{storyboards.length} 个分镜</Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              {storyboards.map((storyboard) => (
                <div key={storyboard.id} className="rounded-md border p-3">
                  <div className="flex items-center justify-between mb-1">
                    <div className="font-semibold">分镜 {storyboard.sequence}</div>
                    <span className="text-xs text-muted-foreground">{storyboard.imageStatus || '未生成'}</span>
                  </div>
                  {storyboard.summarySceneDescription && (
                    <p className="text-sm text-muted-foreground">
                      {storyboard.summarySceneDescription}
                    </p>
                  )}
                  {storyboard.summaryDialogue && (
                    <p className="text-sm text-muted-foreground mt-1">
                      对话：{storyboard.summaryDialogue}
                    </p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between py-6">
            <div>
              <h3 className="text-lg font-semibold">生成绘本插图</h3>
              <p className="text-sm text-muted-foreground">
                完成故事内容后点击按钮，将为所有分镜创建图片生成任务
              </p>
            </div>
            <Button
              disabled={!isReadyForImages || isSubmittingImages}
              onClick={submitImageJobs}
              className="gap-2"
            >
              {isSubmittingImages ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  提交中...
                </>
              ) : (
                <>
                  <ImageIcon className="w-4 h-4" />
                  生成所有图片
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

