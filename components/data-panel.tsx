'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Copy, ChevronDown, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import type { Element, Storyboard } from '@/lib/types';

interface DataPanelProps {
  summary?: string | null;
  elements?: Element[];
  storyboards?: Storyboard[];
  currentStep: number;
}

// 复制到剪贴板
function copyToClipboard(text: string, label: string) {
  navigator.clipboard.writeText(text);
  toast.success(`已复制 ${label}`);
}

// 元素项组件
function ElementItem({ element }: { element: Element }) {
  const [isOpen, setIsOpen] = useState(false);
  
  const typeLabel = {
    character: '人物',
    item: '物品',
    scene: '场景',
  }[element.type] || element.type;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div className="border rounded-lg p-3">
        <CollapsibleTrigger asChild>
          <div className="flex items-center justify-between cursor-pointer hover:opacity-80 mb-2">
            <h4 className="font-semibold text-sm flex items-center gap-2">
              {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              {element.name} <span className="text-xs text-muted-foreground">({typeLabel})</span>
            </h4>
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                copyToClipboard(`${element.name}\n${element.description}`, element.name);
              }}
            >
              <Copy className="w-4 h-4" />
            </Button>
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="pt-2 text-sm whitespace-pre-wrap text-muted-foreground">
            {element.description}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

// 分镜项组件
function StoryboardItem({ storyboard }: { storyboard: Storyboard }) {
  const [isOpen, setIsOpen] = useState(false);
  
  const content = [
    storyboard.summarySceneDescription && `场景概要: ${storyboard.summarySceneDescription}`,
    storyboard.summaryDialogue && `对话: ${storyboard.summaryDialogue}`,
    storyboard.detailSceneDescription && `场景详情: ${storyboard.detailSceneDescription}`,
    storyboard.detailCharacterActions && `人物动作: ${storyboard.detailCharacterActions}`,
    storyboard.detailItemsDescription && `物品: ${storyboard.detailItemsDescription}`,
    storyboard.detailCameraAngle && `镜头角度: ${storyboard.detailCameraAngle}`,
    storyboard.detailVisualElements && `视觉元素: ${storyboard.detailVisualElements}`,
  ].filter(Boolean).join('\n\n');

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div className="border rounded-lg p-3">
        <CollapsibleTrigger asChild>
          <div className="flex items-center justify-between cursor-pointer hover:opacity-80 mb-2">
            <h4 className="font-semibold text-sm flex items-center gap-2">
              {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              分镜 {storyboard.sequence}
            </h4>
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                copyToClipboard(content, `分镜 ${storyboard.sequence}`);
              }}
            >
              <Copy className="w-4 h-4" />
            </Button>
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="pt-2 space-y-2 text-sm">
            {storyboard.summarySceneDescription && (
              <div>
                <span className="font-medium">场景概要：</span>
                <p className="text-muted-foreground whitespace-pre-wrap">{storyboard.summarySceneDescription}</p>
              </div>
            )}
            {storyboard.summaryDialogue && (
              <div>
                <span className="font-medium">对话：</span>
                <p className="text-muted-foreground whitespace-pre-wrap">{storyboard.summaryDialogue}</p>
              </div>
            )}
            {storyboard.detailSceneDescription && (
              <div className="mt-3 pt-3 border-t">
                <span className="font-medium">场景详情：</span>
                <p className="text-muted-foreground whitespace-pre-wrap">{storyboard.detailSceneDescription}</p>
              </div>
            )}
            {storyboard.detailCharacterActions && (
              <div>
                <span className="font-medium">人物动作：</span>
                <p className="text-muted-foreground whitespace-pre-wrap">{storyboard.detailCharacterActions}</p>
              </div>
            )}
            {storyboard.detailItemsDescription && (
              <div>
                <span className="font-medium">物品：</span>
                <p className="text-muted-foreground whitespace-pre-wrap">{storyboard.detailItemsDescription}</p>
              </div>
            )}
            {storyboard.detailCameraAngle && (
              <div>
                <span className="font-medium">镜头角度：</span>
                <p className="text-muted-foreground whitespace-pre-wrap">{storyboard.detailCameraAngle}</p>
              </div>
            )}
            {storyboard.detailVisualElements && (
              <div>
                <span className="font-medium">视觉元素：</span>
                <p className="text-muted-foreground whitespace-pre-wrap">{storyboard.detailVisualElements}</p>
              </div>
            )}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

export default function DataPanel({ summary, elements = [], storyboards = [], currentStep }: DataPanelProps) {
  // 按类型分组元素
  const characters = elements.filter(e => e.type === 'character');
  const items = elements.filter(e => e.type === 'item');
  const scenes = elements.filter(e => e.type === 'scene');

  return (
    <div className="space-y-6">
      {/* 第一步：故事概要 */}
      {currentStep >= 1 && summary && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>故事概要</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => copyToClipboard(summary, '故事概要')}
              >
                <Copy className="w-4 h-4" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm whitespace-pre-wrap text-muted-foreground">
              {summary}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 第二步：元素和分镜概要 */}
      {currentStep >= 2 && (
        <>
          {/* 关键人物 */}
          {characters.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>关键人物 ({characters.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {characters.map((character) => (
                    <ElementItem key={character.id} element={character} />
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* 关键物品 */}
          {items.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>关键物品 ({items.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {items.map((item) => (
                    <ElementItem key={item.id} element={item} />
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* 场景特征 */}
          {scenes.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>场景特征 ({scenes.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {scenes.map((scene) => (
                    <ElementItem key={scene.id} element={scene} />
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* 分镜概要 */}
          {storyboards.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>分镜列表 ({storyboards.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {storyboards.map((storyboard) => (
                    <StoryboardItem key={storyboard.id} storyboard={storyboard} />
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* 如果没有数据 */}
      {currentStep >= 1 && !summary && elements.length === 0 && storyboards.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <p>暂无数据</p>
            <p className="mt-2 text-sm">请与 AI 对话以生成故事内容</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
