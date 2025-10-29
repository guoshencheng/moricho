'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Copy, ChevronDown, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import type { StandardDataItem, StoryDataStructure } from '@/lib/ai/standard-data-types';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

interface DataPanelProps {
  storyData: StoryDataStructure | null;
  currentStep: number;
}

// 递归渲染标准化数据项
function renderDataItem(item: string | StandardDataItem | StandardDataItem[], depth = 0): React.ReactNode {
  // 如果是字符串，直接显示
  if (typeof item === 'string') {
    return (
      <div className="text-sm whitespace-pre-wrap text-muted-foreground">
        {item}
      </div>
    );
  }

  // 如果是数组，递归渲染每一项
  if (Array.isArray(item)) {
    return (
      <div className="space-y-3">
        {item.map((child, index) => {
          const key = typeof child === 'object' && !Array.isArray(child) && child.key 
            ? child.key 
            : `item-${depth}-${index}`;
          return (
            <div key={key}>
              {renderDataItem(child, depth)}
            </div>
          );
        })}
      </div>
    );
  }

  // 如果是对象
  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`已复制 ${label}`);
  };

  const extractText = (data: string | StandardDataItem | StandardDataItem[]): string => {
    if (typeof data === 'string') return data;
    if (Array.isArray(data)) return data.map((d) => extractText(d)).join('\n');
    return `${data.label}: ${extractText(data.data)}`;
  };

  const content = extractText(item);

  // 根据深度决定样式
  if (depth === 0) {
    // 顶层：使用可折叠的Card
    return <CollapsibleCard key={item.key} item={item} depth={depth} />;
  }
  
  if (depth === 1) {
    // 第二层：使用带边框的区块
    return (
      <div className="border rounded-lg p-3">
        <div className="flex items-center justify-between mb-2">
          <h4 className="font-semibold text-sm">{item.label}</h4>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => copyToClipboard(content, item.label)}
          >
            <Copy className="w-4 h-4" />
          </Button>
        </div>
        {renderDataItem(item.data, depth + 1)}
      </div>
    );
  }
  
  // 更深层：简单的标签和内容
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium text-muted-foreground">{item.label}</p>
      {renderDataItem(item.data, depth + 1)}
    </div>
  );
}

// 可折叠的Card组件
function CollapsibleCard({ item, depth }: { item: StandardDataItem & { key?: string; label: string; data: string | StandardDataItem | StandardDataItem[] }; depth: number }) {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card>
        <CardHeader className="py-3">
          <CollapsibleTrigger asChild>
            <div className="flex items-center justify-between cursor-pointer hover:opacity-80">
              <CardTitle className="text-lg flex items-center gap-2">
                {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                {item.label}
              </CardTitle>
            </div>
          </CollapsibleTrigger>
        </CardHeader>
        <CollapsibleContent>
          <CardContent>
            {renderDataItem(item.data, depth + 1)}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}

export default function DataPanel({ storyData, currentStep }: DataPanelProps) {
  if (!storyData) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <p>暂无数据</p>
        </CardContent>
      </Card>
    );
  }

  // 将所有存在的数据收集到数组中
  const dataItems: StandardDataItem[] = [];
  if (storyData.summary) dataItems.push(storyData.summary);
  if (storyData.elements) dataItems.push(storyData.elements);
  if (storyData.details) dataItems.push(storyData.details);

  if (dataItems.length === 0) {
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
      {dataItems.map((item) => {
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

