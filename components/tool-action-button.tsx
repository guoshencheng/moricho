'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CheckCircle2, XCircle, Loader2, Play } from 'lucide-react';
import { toast } from 'sonner';
import client from '@/lib/client-request';
import type { ToolActionPart, ToolActionStatus } from '@/lib/types';

interface ToolActionButtonProps {
  messageId: string;
  toolAction: ToolActionPart;
  storyId: string;
  onStatusChange?: (status: ToolActionStatus) => void;
  onSuccess?: () => void;
}

export function ToolActionButton({
  messageId,
  toolAction,
  storyId,
  onStatusChange,
  onSuccess,
}: ToolActionButtonProps) {
  const [currentStatus, setCurrentStatus] = useState<ToolActionStatus>(toolAction.status);
  const [isExecuting, setIsExecuting] = useState(false);

  const handleExecute = async () => {
    if (isExecuting || currentStatus === 'success') return;

    setIsExecuting(true);
    setCurrentStatus('executing');
    onStatusChange?.('executing');

    try {
      // 直接调用 execute-tool API，它会自动生成参数并执行
      // stepType 会从 toolName 自动推断，不需要传递
      const executeResponse = await client.post('/story/execute-tool', {
        storyId,
        toolName: toolAction.toolName,
        conversationContext: toolAction.description,
        // 不传 params，让 API 自动生成
      });

      if (!executeResponse.data.success) {
        throw new Error(executeResponse.data.error || 'Tool execution failed');
      }

      // 更新消息中的 tool-action part 状态（使用 toolName）
      // 注意：URL 中的 partIndex 参数已不再使用，但保留路由结构以避免破坏现有代码
      await client.patch(`/story/chats/${messageId}/tool-action/0`, {
        toolName: toolAction.toolName,
        status: 'success',
        params: executeResponse.data.params,
        result: executeResponse.data.result,
        retryCount: executeResponse.data.retryCount || 0,
      });

      setCurrentStatus('success');
      onStatusChange?.('success');
      toast.success(executeResponse.data.result?.message || '工具执行成功');
      
      // 调用成功回调，触发数据刷新
      if (onSuccess) {
        onSuccess();
      }
    } catch (error) {
      console.error('Tool execution error:', error);
      const errorMessage = error instanceof Error ? error.message : '工具执行失败';

      // 更新状态为失败
      try {
        await client.patch(`/story/chats/${messageId}/tool-action/0`, {
          toolName: toolAction.toolName,
          status: 'failed',
          error: errorMessage,
        });
      } catch (updateError) {
        console.error('Failed to update tool action status:', updateError);
      }

      setCurrentStatus('failed');
      onStatusChange?.('failed');
      toast.error(errorMessage);
    } finally {
      setIsExecuting(false);
    }
  };

  const getButtonContent = () => {
    switch (currentStatus) {
      case 'pending':
        return (
          <>
            <Play className="w-4 h-4" />
            执行操作
          </>
        );
      case 'executing':
        return (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            执行中...
          </>
        );
      case 'success':
        return (
          <>
            <CheckCircle2 className="w-4 h-4" />
            已完成
          </>
        );
      case 'failed':
        return (
          <>
            <XCircle className="w-4 h-4" />
            执行失败，点击重试
          </>
        );
      default:
        return '执行操作';
    }
  };

  const getButtonVariant = () => {
    switch (currentStatus) {
      case 'success':
        return 'outline' as const;
      case 'failed':
        return 'destructive' as const;
      default:
        return 'default' as const;
    }
  };

  return (
    <div className="mt-4 p-4 bg-muted/50 rounded-lg border">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <p className="text-sm font-medium mb-1">准备执行操作</p>
          <p className="text-sm text-muted-foreground">{toolAction.description}</p>
        </div>
        <Button
          onClick={handleExecute}
          disabled={isExecuting || currentStatus === 'success'}
          variant={getButtonVariant()}
          size="sm"
          className="shrink-0"
        >
          {getButtonContent()}
        </Button>
      </div>
      {toolAction.error && currentStatus === 'failed' && (
        <div className="mt-2 text-sm text-destructive">
          错误: {toolAction.error}
        </div>
      )}
    </div>
  );
}

