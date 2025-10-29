'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Copy, ChevronDown, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import type { StandardDataItem, StoryDataItem, StoryDataStructure } from '@/lib/ai/standard-data-types';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

interface DataPanelProps {
  storyData: StoryDataStructure | null;
  currentStep: number;
}

// 提取文本内容的工具函数
function extractText(data: string | StandardDataItem | StandardDataItem[]): string {
  if (typeof data === 'string') return data;
  if (Array.isArray(data)) return data.map((d) => extractText(d)).join('\n');
  return `${data.label}: ${extractText(data.data)}`;
}

// 复制到剪贴板
function copyToClipboard(text: string, label: string) {
  navigator.clipboard.writeText(text);
  toast.success(`已复制 ${label}`);
}

// 判断数据是否为简单文本
function isSimpleText(data: string | StandardDataItem | StandardDataItem[]): boolean {
  return typeof data === 'string';
}

// 通用的可折叠数据项组件
function CollapsibleDataItem({ 
  item, 
}: { 
  item: StoryDataItem | string; 
}) {
  const [isOpen, setIsOpen] = useState(false); // 默认收起
  const content = extractText(item);

  // 如果子数据是简单文本，直接显示不折叠
  if (typeof item === 'string') {
    return (
      <div className="text-sm whitespace-pre-wrap text-muted-foreground">
        {item as string}
      </div>
    );
  }

  // 其他层级：使用带边框的区块
  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div className="border rounded-lg p-3">
        <CollapsibleTrigger asChild>
          <div className="flex items-center justify-between cursor-pointer hover:opacity-80 mb-2">
            <h4 className="font-semibold text-sm flex items-center gap-2">
              {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              {item.label}
            </h4>
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                copyToClipboard(content, item.label);
              }}
            >
              <Copy className="w-4 h-4" />
            </Button>
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="pt-2">
            {renderDataItem(item.data)}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

// 递归渲染标准化数据项
function renderDataItem(item: string | StandardDataItem | StandardDataItem[]): React.ReactNode {
  // 如果是数组，递归渲染每一项
  if (Array.isArray(item)) {
    return (
      <div className="space-y-3">
        {item.map((child, index) => {
          const key = typeof child === 'object' && !Array.isArray(child) && child.key 
            ? child.key 
            : `item-${index}`;
          return (
            <div key={key}>
              {renderDataItem(child)}
            </div>
          );
        })}
      </div>
    );
  }

  // 如果是对象，使用可折叠组件
  return <CollapsibleDataItem item={item} />;
}

export default function DataPanel({ storyData, currentStep }: DataPanelProps) {
  if (!storyData || !Array.isArray(storyData) || storyData.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <p>暂无数据</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {storyData.map((item) => {
        // 使用item的key作为唯一标识
        const key = typeof item === 'object' && !Array.isArray(item) && item.key 
          ? item.key 
          : `data-${Math.random()}`;
        return (
          <div key={key}>
            {renderDataItem(item, 0)}
          </div>
        );
      })}
    </div>
  );
}

