'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Settings2, RefreshCw, Loader2, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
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
import client from '@/lib/client-request';
import { PICTURE_BOOK_STYLE_PRESETS, getStylePresetByName, AGE_GROUPS, getEducationalPurposesByAge, type AgeGroup } from '@/lib/picture-book-styles';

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
  formAgeGroup: string | null;
  formEducationalPurpose: string | null;
  formStoryType: string | null;
  formCustomPrompt: string | null;
}

interface EditStoryV2ClientProps {
  story: Story;
  elements: Element[];
  storyboards: Storyboard[];
  assetsMap: Map<string, Asset[]>;
}

// 处理步骤类型
type ProcessStep = 'form' | 'summary' | 'breakdown' | 'details' | 'layout';
type StepStatus = 'idle' | 'processing' | 'success' | 'error';

const DEFAULT_IMAGE_WIDTH = 2048;
const DEFAULT_IMAGE_HEIGHT = 2048;

const STEP_LABELS = {
  form: '填写表单',
  summary: '生成概要',
  breakdown: '故事拆分',
  details: '分镜详情',
  layout: '绘本排版',
} as const;

export default function EditStoryV2Client({
  story: initialStory,
  elements: initialElements,
  storyboards: initialStoryboards,
  assetsMap: initialAssetsMap,
}: EditStoryV2ClientProps) {
  const router = useRouter();
  
  // 表单数据
  const [ageGroup, setAgeGroup] = useState<AgeGroup | ''>('');
  const [educationalPurpose, setEducationalPurpose] = useState('');
  const [storyType, setStoryType] = useState('');
  const [customPrompt, setCustomPrompt] = useState('');
  
  // 数据状态
  const [elements, setElements] = useState(initialElements);
  const [storyboards, setStoryboards] = useState(initialStoryboards);
  const [assetsMap, setAssetsMap] = useState(initialAssetsMap);
  const [summary, setSummary] = useState(initialStory.summary);
  const [styleName, setStyleName] = useState(initialStory.styleName);
  
  // 处理状态
  const [currentStep, setCurrentStep] = useState<ProcessStep>('form');
  const [stepStatuses, setStepStatuses] = useState<Record<ProcessStep, StepStatus>>({
    form: 'idle',
    summary: 'idle',
    breakdown: 'idle',
    details: 'idle',
    layout: 'idle',
  });
  
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSavingStyle, setIsSavingStyle] = useState(false);
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);

  // 获取教育目的选项
  const educationalPurposes = useMemo(() => {
    if (!ageGroup) return [];
    return getEducationalPurposesByAge(ageGroup);
  }, [ageGroup]);

  // 更新步骤状态
  const updateStepStatus = useCallback((step: ProcessStep, status: StepStatus) => {
    setStepStatuses(prev => ({ ...prev, [step]: status }));
  }, []);

  // 初始化：从 story 数据恢复表单和状态
  useEffect(() => {
    // 恢复表单数据
    if (initialStory.formAgeGroup) {
      setAgeGroup(initialStory.formAgeGroup as AgeGroup);
    }
    if (initialStory.formEducationalPurpose) {
      setEducationalPurpose(initialStory.formEducationalPurpose);
    }
    if (initialStory.formStoryType) {
      setStoryType(initialStory.formStoryType);
    }
    if (initialStory.formCustomPrompt) {
      setCustomPrompt(initialStory.formCustomPrompt);
    }
    
    // 根据 story.step 恢复当前步骤和状态
    const storyStep = initialStory.step;
    
    if (storyStep >= 1 && initialStory.summary) {
      // 已完成概要
      setCurrentStep('summary');
      updateStepStatus('form', 'success');
      updateStepStatus('summary', 'success');
    }
    
    if (storyStep >= 2 && initialElements.length > 0) {
      // 已完成拆分
      setCurrentStep('breakdown');
      updateStepStatus('breakdown', 'success');
    }
    
    if (storyStep >= 3 && initialStoryboards.some(sb => sb.detailSceneDescription)) {
      // 已完成详情
      setCurrentStep('details');
      updateStepStatus('details', 'success');
    }
    
    if (initialStory.isCompleted) {
      // 全部完成，进入排版
      setCurrentStep('layout');
      updateStepStatus('layout', 'idle');
    }
  }, [initialStory, initialElements, initialStoryboards, updateStepStatus]);

  // 刷新数据
  const refreshStoryData = useCallback(async (showSuccessToast = true) => {
    setIsRefreshing(true);
    try {
      const [storyRes, elementsRes, storyboardsRes] = await Promise.all([
        client.get(`/stories/${initialStory.id}`),
        client.get(`/stories/${initialStory.id}/elements`),
        client.get(`/stories/${initialStory.id}/storyboards`),
      ]);

      setSummary(storyRes.data.summary);
      setStyleName(storyRes.data.styleName);
      setElements(elementsRes.data.elements || []);
      const fetchedStoryboards = storyboardsRes.data.storyboards || [];
      setStoryboards(fetchedStoryboards);

      const sbIds = fetchedStoryboards.map((sb: Storyboard) => sb.id);
      let latestAssetsMap = new Map<string, Asset[]>();
      if (sbIds.length > 0) {
        const assetsRes = await client.get(`/stories/${initialStory.id}/assets`, {
          params: { storyboardIds: sbIds.join(',') },
        });
        const assetEntries = Object.entries(assetsRes.data.assets || {}).map(
          ([key, value]) => [key, (value as Asset[]) ?? []] as [string, Asset[]],
        );
        latestAssetsMap = new Map<string, Asset[]>(assetEntries);
        setAssetsMap(latestAssetsMap);
      } else {
        setAssetsMap(new Map());
      }

      if (showSuccessToast) {
        toast.success('数据已刷新');
      }
      
      return { storyboards: fetchedStoryboards, assetsMap: latestAssetsMap };
    } catch (error) {
      console.error('Failed to refresh story data:', error);
      toast.error('刷新失败');
      return null;
    } finally {
      setIsRefreshing(false);
    }
  }, [initialStory.id]);

  // 保存表单数据
  const saveFormData = useCallback(async () => {
    try {
      await client.patch(`/stories/${initialStory.id}`, {
        formAgeGroup: ageGroup,
        formEducationalPurpose: educationalPurpose,
        formStoryType: storyType,
        formCustomPrompt: customPrompt,
      });
    } catch (error) {
      console.error('Failed to save form data:', error);
      // 不阻塞流程，静默失败
    }
  }, [initialStory.id, ageGroup, educationalPurpose, storyType, customPrompt]);

  // 处理概要生成
  const handleGenerateSummary = useCallback(async () => {
    if (!ageGroup || !educationalPurpose || !storyType) {
      toast.error('请填写完整的表单信息');
      return;
    }

    const selectedPurpose = educationalPurposes.find(p => p.id === educationalPurpose);
    const prompt = `
请为${ageGroup}岁的儿童创作一个绘本故事。
教育目标：${selectedPurpose?.label}
故事类型：${storyType}
${customPrompt ? `补充要求：${customPrompt}` : ''}

请生成完整的故事概要，包括背景、角色、情节发展和主题。
    `.trim();

    setCurrentStep('summary');
    updateStepStatus('summary', 'processing');
    
    // 先保存表单数据
    await saveFormData();

    try {
      const response = await client.post('/story/execute-tool', {
        storyId: initialStory.id,
        toolName: 'updateStorySummary',
        conversationContext: prompt,
      });

      if (response.data.success) {
        await refreshStoryData(false);
        updateStepStatus('summary', 'success');
        toast.success('故事概要生成成功');
        updateStepStatus('form', 'success'); // 标记表单已完成
        
        // 自动进入下一步
        setTimeout(() => handleGenerateBreakdown(), 1000);
      } else {
        throw new Error(response.data.message || '生成失败');
      }
    } catch (error) {
      console.error('Failed to generate summary:', error);
      updateStepStatus('summary', 'error');
      toast.error('生成故事概要失败');
    }
  }, [ageGroup, educationalPurpose, storyType, customPrompt, educationalPurposes, initialStory.id, refreshStoryData, updateStepStatus, saveFormData]);

  // 处理故事拆分
  const handleGenerateBreakdown = useCallback(async () => {
    setCurrentStep('breakdown');
    updateStepStatus('breakdown', 'processing');

    try {
      const response = await client.post('/story/execute-tool', {
        storyId: initialStory.id,
        toolName: 'updateStoryElements',
        conversationContext: '请根据故事概要生成详细的人物、物品、场景和分镜列表',
      });

      if (response.data.success) {
        await refreshStoryData(false);
        updateStepStatus('breakdown', 'success');
        toast.success('故事拆分完成');
        
        // 自动进入下一步
        setTimeout(() => handleGenerateDetails(), 1000);
      } else {
        throw new Error(response.data.message || '生成失败');
      }
    } catch (error) {
      console.error('Failed to generate breakdown:', error);
      updateStepStatus('breakdown', 'error');
      toast.error('故事拆分失败');
    }
  }, [initialStory.id, refreshStoryData, updateStepStatus]);

  // 处理分镜详情（后端并发）
  const handleGenerateDetails = useCallback(async () => {
    setCurrentStep('details');
    updateStepStatus('details', 'processing');

    try {
      // 调用后端接口，后端会并发处理所有分镜
      const response = await client.post('/story/execute-tool', {
        storyId: initialStory.id,
        toolName: 'updateStoryboardDetails',
        conversationContext: '请为所有分镜生成详细信息',
      });

      if (response.data.success) {
        await refreshStoryData(false);
        updateStepStatus('details', 'success');
        toast.success(`${response.data.message}`);
        
        // 自动进入排版步骤
        setTimeout(() => {
          setCurrentStep('layout');
          updateStepStatus('layout', 'idle');
        }, 1000);
      } else {
        throw new Error(response.data.message || '生成失败');
      }
    } catch (error) {
      console.error('Failed to generate details:', error);
      updateStepStatus('details', 'error');
      toast.error('分镜详情生成失败');
    }
  }, [initialStory.id, refreshStoryData, updateStepStatus]);

  // 单个分镜生成图片
  const handleGenerateSingle = useCallback(async (storyboardId: string) => {
    try {
      const response = await client.post(
        `/stories/${initialStory.id}/storyboards/${storyboardId}/image`,
        { regenerate: true, width: DEFAULT_IMAGE_WIDTH, height: DEFAULT_IMAGE_HEIGHT }
      );

      if (response.data.success) {
        toast.success('图片生成任务已创建');
        setTimeout(() => refreshStoryData(false), 2000);
      }
    } catch (error) {
      console.error('Failed to generate single storyboard image:', error);
      toast.error('生成图片失败');
    }
  }, [initialStory.id, refreshStoryData]);

  // 全部生成
  const handleGenerateAll = useCallback(async () => {
    setIsGeneratingAll(true);
    try {
      const targets = storyboards.filter(
        (sb) => sb.imageStatus === 'pending' || sb.imageStatus === 'error'
      );

      if (targets.length === 0) {
        toast.info('没有可生成的分镜');
        setIsGeneratingAll(false);
        return;
      }

      const promises = targets.map((sb) =>
        client.post(`/stories/${initialStory.id}/storyboards/${sb.id}/image`, {
          width: DEFAULT_IMAGE_WIDTH,
          height: DEFAULT_IMAGE_HEIGHT,
        })
      );

      await Promise.all(promises);
      toast.success(`已创建 ${targets.length} 个图片生成任务`);
      
      setTimeout(() => {
        refreshStoryData(false);
        setIsGeneratingAll(false);
      }, 3000);
    } catch (error) {
      console.error('Failed to generate all storyboard images:', error);
      toast.error('批量生成失败');
      setIsGeneratingAll(false);
    }
  }, [initialStory.id, refreshStoryData, storyboards]);

  // 风格修改
  const handleStyleChange = useCallback(async (styleId: string) => {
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
  }, [initialStory.id]);

  const currentStylePreset = useMemo(() => getStylePresetByName(styleName), [styleName]);

  // 渲染步骤状态图标
  const renderStepStatus = (step: ProcessStep) => {
    const status = stepStatuses[step];
    if (status === 'processing') {
      return <Loader2 className="w-4 h-4 text-primary animate-spin" />;
    }
    if (status === 'success') {
      return <CheckCircle2 className="w-4 h-4 text-green-500" />;
    }
    return null;
  };

  // 当前步骤索引（用于DataPanel）
  const currentStepIndex = useMemo(() => {
    if (currentStep === 'form' || currentStep === 'summary') return 0;
    if (currentStep === 'breakdown') return 1;
    if (currentStep === 'details') return 2;
    return 3;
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
            <h1 className="text-xl font-semibold">创作绘本故事 V2</h1>
            <p className="text-sm text-muted-foreground">按流程自动生成完整绘本</p>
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
                  {STEP_LABELS[currentStep]}
                </p>
              </div>
              <div className="flex items-center gap-2">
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
            
            {/* 步骤进度 */}
            <div className="mt-4 space-y-2">
              {(Object.keys(STEP_LABELS) as ProcessStep[]).map((step) => (
                <div
                  key={step}
                  className={cn(
                    'flex items-center justify-between rounded-md border px-3 py-2 text-sm',
                    step === currentStep
                      ? 'border-primary/60 bg-primary/10 text-primary'
                      : stepStatuses[step] === 'success'
                      ? 'border-green-200 bg-green-50 text-green-700'
                      : stepStatuses[step] === 'error'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-transparent bg-background text-muted-foreground'
                  )}
                >
                  <span>{STEP_LABELS[step]}</span>
                  {renderStepStatus(step)}
                </div>
              ))}
            </div>
          </div>

          <ScrollArea className="flex-1 px-6 py-6">
            <div className="space-y-6">
              <Card className="p-6 space-y-4">
                <h2 className="text-xl font-semibold">绘本风格设置</h2>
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
              </Card>

              <DataPanel
                summary={summary}
                elements={elements}
                storyboards={storyboards}
                currentStep={currentStepIndex}
              />
            </div>
          </ScrollArea>
        </aside>

        {/* Main Area */}
        <main className="flex-[3] flex flex-col overflow-auto">
          {currentStep === 'form' ? (
            <div className="flex-1 p-8">
              <Card className="max-w-2xl mx-auto p-8 space-y-6">
                <div>
                  <h2 className="text-2xl font-bold mb-2">创作参数设置</h2>
                  <p className="text-muted-foreground">
                    填写以下信息，AI 将根据您的需求自动生成完整的绘本故事
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="block text-sm font-medium mb-2">
                      宝宝适用年龄 <span className="text-red-500">*</span>
                    </div>
                    <Select value={ageGroup} onValueChange={(value) => setAgeGroup(value as AgeGroup)}>
                      <SelectTrigger>
                        <SelectValue placeholder="选择年龄段" />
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

                  <div>
                    <div className="block text-sm font-medium mb-2">
                      教育目标 <span className="text-red-500">*</span>
                    </div>
                    <Select 
                      value={educationalPurpose} 
                      onValueChange={setEducationalPurpose}
                      disabled={!ageGroup}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={ageGroup ? "选择教育目标" : "请先选择年龄段"} />
                      </SelectTrigger>
                      <SelectContent>
                        {educationalPurposes.map((purpose) => (
                          <SelectItem key={purpose.id} value={purpose.id}>
                            {purpose.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <div className="block text-sm font-medium mb-2">
                      绘本类型 <span className="text-red-500">*</span>
                    </div>
                    <Input
                      placeholder="例如：童话故事、科普知识、生活习惯等"
                      value={storyType}
                      onChange={(e) => setStoryType(e.target.value)}
                    />
                  </div>

                  <div>
                    <div className="block text-sm font-medium mb-2">
                      补充说明（可选）
                    </div>
                    <Textarea
                      placeholder="您还有什么特殊要求吗？例如：希望包含某些角色、场景或情节..."
                      value={customPrompt}
                      onChange={(e) => setCustomPrompt(e.target.value)}
                      rows={4}
                    />
                  </div>
                </div>

                <Button 
                  className="w-full" 
                  size="lg"
                  onClick={handleGenerateSummary}
                  disabled={!ageGroup || !educationalPurpose || !storyType || stepStatuses.summary === 'processing'}
                >
                  {stepStatuses.summary === 'processing' ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      生成中...
                    </>
                  ) : (
                    '开始生成'
                  )}
                </Button>
              </Card>
            </div>
          ) : currentStep === 'layout' ? (
            <div className="flex-1 p-6">
              <StoryboardGallery 
                storyboards={storyboards} 
                assets={assetsMap}
                onGenerateSingle={handleGenerateSingle}
                onGenerateAll={handleGenerateAll}
                isGeneratingAll={isGeneratingAll}
              />
            </div>
          ) : (currentStep === 'summary' || currentStep === 'breakdown' || currentStep === 'details') ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <Card className="max-w-md p-8 text-center space-y-4">
                {stepStatuses[currentStep] === 'processing' ? (
                  <>
                    <Loader2 className="w-12 h-12 mx-auto text-primary animate-spin" />
                    <h3 className="text-lg font-semibold">
                      {STEP_LABELS[currentStep]}处理中...
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      请稍候，AI 正在为您生成内容
                    </p>
                  </>
                ) : stepStatuses[currentStep] === 'success' ? (
                  <>
                    <CheckCircle2 className="w-12 h-12 mx-auto text-green-500" />
                    <h3 className="text-lg font-semibold">
                      {STEP_LABELS[currentStep]}完成
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      内容已生成，可以继续下一步
                    </p>
                    <Button 
                      size="lg" 
                      onClick={() => {
                        if (currentStep === 'summary') handleGenerateBreakdown();
                        else if (currentStep === 'breakdown') handleGenerateDetails();
                        else if (currentStep === 'details') {
                          setCurrentStep('layout');
                          updateStepStatus('layout', 'idle');
                        }
                      }}
                    >
                      {currentStep === 'details' ? '进入排版' : '继续下一步'}
                    </Button>
                  </>
                ) : stepStatuses[currentStep] === 'error' ? (
                  <>
                    <div className="w-12 h-12 mx-auto rounded-full bg-red-100 flex items-center justify-center">
                      <span className="text-2xl">❌</span>
                    </div>
                    <h3 className="text-lg font-semibold text-red-600">
                      {STEP_LABELS[currentStep]}失败
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      生成失败，请重试
                    </p>
                    <Button 
                      size="lg"
                      variant="destructive"
                      onClick={() => {
                        if (currentStep === 'summary') handleGenerateSummary();
                        else if (currentStep === 'breakdown') handleGenerateBreakdown();
                        else if (currentStep === 'details') handleGenerateDetails();
                      }}
                    >
                      重试
                    </Button>
                  </>
                ) : null}
              </Card>
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
