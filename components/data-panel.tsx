'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Copy, Users, Package, Mountain, Film } from 'lucide-react';
import { toast } from 'sonner';
import type { StorySummary, StepTwoData, StoryboardDetail } from '@/lib/types';

interface DataPanelProps {
  currentStep: number;
  summary: StorySummary | null;
  elements: StepTwoData | null;
  details: StoryboardDetail[] | null;
}

export default function DataPanel({ currentStep, summary, elements, details }: DataPanelProps) {
  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`已复制 ${label}`);
  };

  if (currentStep === 0 && summary) {
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">故事概要</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-muted-foreground">用户提示</p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard(summary.prompt, '用户提示')}
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-sm whitespace-pre-wrap">{summary.prompt}</p>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-muted-foreground">生成的概要</p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard(summary.summary, '概要')}
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-sm whitespace-pre-wrap">{summary.summary}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (currentStep === 1 && elements) {
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="w-5 h-5" />
              关键人物 ({elements.characters.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {elements.characters.map((character) => (
              <div key={character.id} className="border rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold">{character.name}</h4>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyToClipboard(
                      `姓名: ${character.name}\n外貌: ${character.appearance}\n衣物: ${character.clothing}\n性格: ${character.personality}`,
                      character.name
                    )}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                <div className="text-sm text-muted-foreground space-y-1">
                  <p>外貌: {character.appearance}</p>
                  <p>衣物: {character.clothing}</p>
                  <p>性格: {character.personality}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Package className="w-5 h-5" />
              关键物品 ({elements.keyItems.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {elements.keyItems.map((item) => (
              <div key={item.id} className="border rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold">{item.name}</h4>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyToClipboard(
                      `名称: ${item.name}\n描述: ${item.description}\n特征: ${item.features}`,
                      item.name
                    )}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                <div className="text-sm text-muted-foreground space-y-1">
                  <p>描述: {item.description}</p>
                  <p>特征: {item.features}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Mountain className="w-5 h-5" />
              场景特征 ({elements.sceneFeatures.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {elements.sceneFeatures.map((scene) => (
              <div key={scene.id} className="border rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold">{scene.name}</h4>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyToClipboard(
                      `名称: ${scene.name}\n环境: ${scene.environment}\n时间: ${scene.time}\n氛围: ${scene.atmosphere}`,
                      scene.name
                    )}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                <div className="text-sm text-muted-foreground space-y-1">
                  <p>环境: {scene.environment}</p>
                  <p>时间: {scene.time}</p>
                  <p>氛围: {scene.atmosphere}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Film className="w-5 h-5" />
              分镜概要 ({elements.storyboardSummaries.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {elements.storyboardSummaries.map((storyboard) => (
              <div key={storyboard.id} className="border rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold">分镜 {storyboard.sequence}</h4>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyToClipboard(
                      `分镜 ${storyboard.sequence}\n场景: ${storyboard.sceneDescription}\n对话: ${storyboard.dialogue || '无'}`,
                      `分镜 ${storyboard.sequence}`
                    )}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                <div className="text-sm text-muted-foreground space-y-1">
                  <p>场景: {storyboard.sceneDescription}</p>
                  {storyboard.dialogue && <p>对话: {storyboard.dialogue}</p>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (currentStep === 2 && details) {
    return (
      <div className="space-y-4">
        {details.map((detail, index) => (
          <Card key={detail.id}>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Film className="w-5 h-5" />
                分镜详情 {index + 1}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">详细描述</p>
                <p className="text-sm whitespace-pre-wrap">{detail.detailedDescription}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">镜头角度</p>
                <p className="text-sm">{detail.cameraAngle}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">人物动作</p>
                <p className="text-sm">{detail.characterActions}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">视觉元素</p>
                <p className="text-sm">{detail.visualElements}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => copyToClipboard(
                  `分镜详情 ${index + 1}\n\n详细描述:\n${detail.detailedDescription}\n\n镜头角度:\n${detail.cameraAngle}\n\n人物动作:\n${detail.characterActions}\n\n视觉元素:\n${detail.visualElements}`,
                  `分镜详情 ${index + 1}`
                )}
                className="w-full"
              >
                <Copy className="w-4 h-4 mr-2" />
                复制完整内容
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <Card>
      <CardContent className="py-12 text-center text-muted-foreground">
        <p>暂无数据</p>
      </CardContent>
    </Card>
  );
}

