'use client';

import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle2, Loader2, AlertTriangle, Circle, Image as ImageIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  PICTURE_BOOK_STYLE_PRESETS,
  getStylePresetByName,
  inferStylePresetFromStory,
  type PictureBookStylePreset,
  AGE_GROUPS,
  getEducationalPurposesByAge,
  type AgeGroup,
  type EducationalPurpose,
} from '@/lib/picture-book-styles';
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
  styleName: string | null;
  styleDescription: string | null;
  styleKeywords: string | null;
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

const DEFAULT_IMAGE_WIDTH = 2048;
const DEFAULT_IMAGE_HEIGHT = 2048;

export function OneClickGenerator() {
  const router = useRouter();
  const [ageGroup, setAgeGroup] = useState<AgeGroup | ''>('');
  const [educationalPurpose, setEducationalPurpose] = useState<string>('');
  const [customEducationalPurpose, setCustomEducationalPurpose] = useState('');
  const [storyPrompt, setStoryPrompt] = useState('');
  const [storyId, setStoryId] = useState<string | null>(null);
  const [storyInfo, setStoryInfo] = useState<StoryResponse | null>(null);
  const [storyboards, setStoryboards] = useState<StoryboardResponse[]>([]);
  const [stylePreset, setStylePreset] = useState<PictureBookStylePreset | null>(null);
  const [styleMatchKeywords, setStyleMatchKeywords] = useState<string[]>([]);
  const [isAutoSelectingStyle, setIsAutoSelectingStyle] = useState(false);
  const [isSavingStyle, setIsSavingStyle] = useState(false);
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

  const availablePurposes = useMemo(() => {
    if (!ageGroup) return [];
    return getEducationalPurposesByAge(ageGroup);
  }, [ageGroup]);

  const handleAgeGroupChange = useCallback((value: AgeGroup) => {
    setAgeGroup(value);
    setEducationalPurpose('');
    setCustomEducationalPurpose('');
  }, []);

  const handleEducationalPurposeChange = useCallback((value: string) => {
    setEducationalPurpose(value);
    if (value !== 'other') {
      setCustomEducationalPurpose('');
    }
  }, []);

  const buildPrompt = useCallback(() => {
    const parts: string[] = [];
    
    if (ageGroup) {
      const ageLabel = AGE_GROUPS.find(g => g.value === ageGroup)?.label || ageGroup;
      parts.push(`适用年龄：${ageLabel}`);
    }
    
    if (educationalPurpose === 'other' && customEducationalPurpose.trim()) {
      parts.push(`教育目的：${customEducationalPurpose.trim()}`);
    } else if (educationalPurpose && educationalPurpose !== 'other') {
      const purpose = availablePurposes.find(p => p.id === educationalPurpose);
      if (purpose) {
        parts.push(`教育目的：${purpose.label}`);
      }
    }
    
    if (storyPrompt.trim()) {
      parts.push(`故事提示：${storyPrompt.trim()}`);
    }
    
    return parts.join('\n');
  }, [ageGroup, educationalPurpose, customEducationalPurpose, storyPrompt, availablePurposes]);

  const previewPrompt = useMemo(() => {
    return buildPrompt();
  }, [buildPrompt]);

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

  const autoSelectStyle = useCallback(
    async (story: StoryResponse, storyboardsPayload: StoryboardResponse[]) => {
      const promptText = buildPrompt();
      const inference = inferStylePresetFromStory({
        title: story.title,
        brief: story.brief,
        summary: story.summary,
        prompt: promptText,
        storyboards: storyboardsPayload,
      });

      if (!inference) return;

      setIsAutoSelectingStyle(true);
      try {
        await client.patch(`/stories/${story.id}/style`, {
          name: inference.preset.name,
          description: inference.preset.description,
          keywords: inference.preset.keywords,
        });
        setStylePreset(inference.preset);
        setStyleMatchKeywords(inference.matchedKeywords);
        setStoryInfo((prev) =>
          prev?.id === story.id
            ? {
                ...prev,
                styleName: inference.preset.name,
                styleDescription: inference.preset.description,
                styleKeywords: inference.preset.keywords,
              }
            : prev,
        );
        toast.success('已根据故事自动匹配绘本风格');
      } catch (error) {
        console.error('Auto select style failed:', error);
        toast.error('自动设置绘本风格失败，请手动选择');
      } finally {
        setIsAutoSelectingStyle(false);
      }
    },
    [buildPrompt],
  );

  const fetchLatestStoryData = useCallback(
    async (id: string) => {
      const [storyRes, storyboardRes] = await Promise.all([
        client.get(`/stories/${id}`),
        client.get(`/stories/${id}/storyboards`),
      ]);

      const nextStory: StoryResponse = {
        id: storyRes.data.id,
        title: storyRes.data.title,
        brief: storyRes.data.brief,
        summary: storyRes.data.summary,
        styleName: storyRes.data.styleName,
        styleDescription: storyRes.data.styleDescription,
        styleKeywords: storyRes.data.styleKeywords,
      };
      setStoryInfo(nextStory);

      const storyboardList: StoryboardResponse[] = storyboardRes.data?.storyboards ?? [];
      setStoryboards(storyboardList);

      const presetFromStory = getStylePresetByName(nextStory.styleName);
      if (presetFromStory) {
        setStylePreset(presetFromStory);
        setStyleMatchKeywords([]);
        return;
      }

      await autoSelectStyle(nextStory, storyboardList);
    },
    [autoSelectStyle],
  );

  const runWorkflow = useCallback(async () => {
    if (!ageGroup) {
      toast.error('请选择适用年龄');
      return;
    }
    if (!educationalPurpose) {
      toast.error('请选择教育目的');
      return;
    }
    if (educationalPurpose === 'other' && !customEducationalPurpose.trim()) {
      toast.error('请填写自定义教育目的');
      return;
    }
    if (isRunningWorkflow) {
      return;
    }

    const promptText = buildPrompt();
    if (!promptText.trim()) {
      toast.error('请至少填写适用年龄和教育目的');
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
          conversationContext: promptText,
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
  }, [ageGroup, educationalPurpose, customEducationalPurpose, buildPrompt, ensureStoryId, fetchLatestStoryData, isRunningWorkflow, resetWorkflow, updateStepStatus]);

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
      router.push(`/stories/${storyId}/edit-v2?step=layout`);
    } catch (error) {
      const message = error instanceof Error ? error.message : '生成图片失败，请重试';
      toast.error(message);
      console.error('Submit images failed:', error);
    } finally {
      setIsSubmittingImages(false);
    }
  }, [router, storyId, storyboards]);

  const handleStyleChange = useCallback(
    async (styleId: string) => {
      if (!storyId) {
        toast.error('请先生成故事内容');
        return;
      }
      const preset = PICTURE_BOOK_STYLE_PRESETS.find((item) => item.id === styleId);
      if (!preset) return;

      setIsSavingStyle(true);
      try {
        await client.patch(`/stories/${storyId}/style`, {
          name: preset.name,
          description: preset.description,
          keywords: preset.keywords,
        });
        setStylePreset(preset);
        setStyleMatchKeywords([]);
        setStoryInfo((prev) =>
          prev?.id === storyId
            ? {
                ...prev,
                styleName: preset.name,
                styleDescription: preset.description,
                styleKeywords: preset.keywords,
              }
            : prev,
        );
        toast.success('绘本风格已更新');
      } catch (error) {
        console.error('Failed to update story style:', error);
        toast.error('更新绘本风格失败');
      } finally {
        setIsSavingStyle(false);
      }
    },
    [storyId],
  );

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
            <Button variant="outline" onClick={() => router.push(`/stories/${storyId}/edit-v2`)}>
              前往编辑器
            </Button>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>故事信息</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* 适用年龄 */}
            <div className="space-y-2">
              <div className="text-sm font-medium">1. 适用年龄 *</div>
              <Select
                value={ageGroup}
                onValueChange={handleAgeGroupChange}
                disabled={isRunningWorkflow}
              >
                <SelectTrigger>
                  <SelectValue placeholder="请选择适用年龄" />
                </SelectTrigger>
                <SelectContent>
                  {AGE_GROUPS.map((group) => (
                    <SelectItem key={group.value} value={group.value}>
                      {group.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 教育目的 */}
            <div className="space-y-2">
              <div className="text-sm font-medium">2. 教育目的 *</div>
              <Select
                value={educationalPurpose}
                onValueChange={handleEducationalPurposeChange}
                disabled={!ageGroup || isRunningWorkflow}
              >
                <SelectTrigger>
                  <SelectValue placeholder={ageGroup ? '请选择教育目的' : '请先选择适用年龄'} />
                </SelectTrigger>
                <SelectContent>
                  {availablePurposes.map((purpose) => (
                    <SelectItem key={purpose.id} value={purpose.id}>
                      {purpose.label}
                    </SelectItem>
                  ))}
                  <SelectItem value="other">其他</SelectItem>
                </SelectContent>
              </Select>
              {educationalPurpose === 'other' && (
                <Input
                  placeholder="请填写自定义教育目的"
                  value={customEducationalPurpose}
                  onChange={(e) => setCustomEducationalPurpose(e.target.value)}
                  disabled={isRunningWorkflow}
                />
              )}
            </div>

            {/* 故事提示 */}
            <div className="space-y-2">
              <div className="text-sm font-medium">3. 故事提示（选填）</div>
              <Textarea
                placeholder="描述你想要创作的故事，例如：一个勇敢的小狐狸在森林里寻找遗失的月光..."
                value={storyPrompt}
                onChange={(event) => setStoryPrompt(event.target.value)}
                rows={4}
                disabled={isRunningWorkflow}
              />
            </div>

            {/* 实时预览提示词 */}
            {previewPrompt && (
              <div className="space-y-2 rounded-lg border bg-muted/40 p-4">
                <div className="text-sm font-medium text-muted-foreground">生成的提示词预览：</div>
                <div className="whitespace-pre-wrap rounded-md bg-background p-3 text-sm font-mono text-muted-foreground">
                  {previewPrompt}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 pt-2">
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

        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>绘本风格</CardTitle>
              <p className="text-sm text-muted-foreground">
                系统会根据故事自动推荐绘本绘制风格，也可以手动调整
              </p>
            </div>
            <Badge variant={stylePreset ? 'secondary' : 'outline'}>
              {isAutoSelectingStyle ? '自动匹配中' : stylePreset ? '已设置' : '待匹配'}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {stylePreset ? (
              <div className="rounded-lg border bg-muted/40 p-4">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-base font-semibold">{stylePreset.name}</h3>
                  <span className="text-xs text-muted-foreground">{stylePreset.keywords}</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{stylePreset.description}</p>
                {styleMatchKeywords.length > 0 && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    自动匹配依据：{styleMatchKeywords.join('、')}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                完成故事生成后，会自动推荐合适的绘本风格供您参考。
              </p>
            )}
            <div className="space-y-2">
              <p className="text-sm font-medium">重新选择风格</p>
              <Select
                value={stylePreset?.id}
                onValueChange={handleStyleChange}
                disabled={!storyId || isSavingStyle || isAutoSelectingStyle}
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择绘本风格" />
                </SelectTrigger>
                <SelectContent>
                  {PICTURE_BOOK_STYLE_PRESETS.map((preset) => (
                    <SelectItem key={preset.id} value={preset.id}>
                      <div className="flex flex-col">
                        <span className="font-medium">{preset.name}</span>
                        <span className="text-xs text-muted-foreground">{preset.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {(isSavingStyle || isAutoSelectingStyle) && (
                <p className="text-xs text-muted-foreground">
                  {isAutoSelectingStyle ? '系统正在匹配风格...' : '正在保存新的风格...'}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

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
