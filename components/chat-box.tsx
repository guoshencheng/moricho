'use client';

import { useRef, useEffect, useMemo, useState, Suspense } from 'react';
import {
  useRequest
} from 'ahooks'
import { ToolCall, type ToolCallProps } from '@/components/ai/tool-call';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import { cn, isToolCallPart } from '@/lib/utils';
import client from '@/lib/client-request';
import { Skeleton } from './ui/skeleton';
import { Message, MessageContent } from '@/components/ui/shadcn-io/ai/message';
import { Conversation, ConversationContent, ConversationScrollButton } from '@/components/ui/shadcn-io/ai/conversation';
import { Response } from '@/components/ui/shadcn-io/ai/response';
import { Tool, ToolHeader, ToolContent, ToolInput, ToolOutput } from '@/components/ui/shadcn-io/ai/tool';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { PromptInput, PromptInputButton, PromptInputModelSelect, PromptInputModelSelectTrigger, PromptInputSubmit, PromptInputTextarea, PromptInputToolbar, PromptInputTools } from '@/components/ui/shadcn-io/ai/prompt-input';
import { BadgeCheckIcon, ChevronRightIcon, MicIcon, PaperclipIcon } from 'lucide-react';
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from '@/components/ui/item';
import { CodeBlock } from './ui/shadcn-io/ai/code-block';
import { DrawerItem } from './ui/custom/drawer-item';
import { ToolActionButton } from '@/components/tool-action-button';
import type { ToolActionPart } from '@/lib/types';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface QuickPrompt {
  label: string;
  message: string;
}

interface ChatBoxProps {
  defaultMessages: UIMessage[];
  placeholder?: string;
  toolCall?: ToolCallProps | null;
  storyId: string;
  stepType: 'summary' | 'elements' | 'details'; // 当前步骤类型，用于告知 agent 用户所在页面
  onFinish?: () => void;
  quickPrompts?: QuickPrompt[];
}

export const ChatBoxContainer = ({
  defaultMessages,
  storyId,
  stepType,
  placeholder = '输入消息...',
  toolCall = null,
  onFinish,
  quickPrompts = [],
}: ChatBoxProps) => {
  const { data: historyMessages, loading: historyMessagesLoading } = useRequest(async () => {
    const res = await client.get<UIMessage[]>(`/story/chats?storyId=${storyId}`);
    return res.data as UIMessage[];
  });
  return (
    <div className="flex h-full min-h-0 flex-col px-4 py-4">
      <div className="flex-1 min-h-0">
        {historyMessagesLoading ? (
          <Skeleton className="h-full w-full" />
        ) : (
          <ChatBox
            defaultMessages={historyMessages || defaultMessages}
            storyId={storyId}
            stepType={stepType}
            placeholder={placeholder}
            toolCall={toolCall}
            onFinish={onFinish}
            quickPrompts={quickPrompts}
          />
        )}
      </div>
    </div>
  )
}

/**
 * 解析文本中的 tool-action JSON 标记
 * 返回 { text: 纯文本部分, toolAction: 解析出的工具操作或null }
 */
function parseToolAction(text: string): { text: string; toolAction: ToolActionPart | null } {
  // 匹配 ```json ... ``` 代码块中的 tool-action
  const jsonBlockRegex = /```json\s*\n?\s*(\{[^`]*"type"\s*:\s*"tool-action"[^`]*\})\s*\n?\s*```/;
  const match = text.match(jsonBlockRegex);
  
  if (!match) {
    return { text, toolAction: null };
  }
  
  try {
    const jsonStr = match[1];
    const parsed = JSON.parse(jsonStr);
    
    if (parsed.type === 'tool-action' && parsed.toolName && parsed.description) {
      // 移除 JSON 块，保留其他文本
      const cleanText = text.replace(jsonBlockRegex, '').trim();
      
      return {
        text: cleanText,
        toolAction: {
          type: 'tool-action',
          toolName: parsed.toolName,
          description: parsed.description,
          status: 'pending',
        },
      };
    }
  } catch (error) {
    console.error('Failed to parse tool-action JSON:', error);
  }
  
  return { text, toolAction: null };
}

export function ChatBox({
  defaultMessages,
  storyId,
  stepType,
  placeholder = '输入消息...',
  toolCall = null,
  onFinish,
  quickPrompts = [],
}: ChatBoxProps) {
  const stepTypeRef = useRef(stepType);
  stepTypeRef.current = stepType;
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/story/chat',
        body: {
          chatType: 'story',
          storyId,
        },
        prepareSendMessagesRequest({ messages, body }) {
          const lastMessage = messages.at(-1);
          if (!lastMessage) {
            return { body: body ?? {} };
          }
          return {
            body: {
              ...(body ?? {}),
              stepType: stepTypeRef.current,
              message: lastMessage,
            },
          };
        },
      }),
    [storyId],
  );

  const { messages: aiMessages, sendMessage, status } = useChat({ 
    messages: defaultMessages,
    onFinish: () => {
      // AI响应结束后的回调
      if (onFinish) {
        onFinish();
      }
    },
    transport,
  });
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [inputValue, setInputValue] = useState('');

  // 保持自动吸底
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  });

  const isLoading = status !== 'ready';

  const handleQuickPrompt = (text: string) => {
    const value = text.trim();
    if (!value || isLoading) return;
    // @ts-ignore 兼容不同版本的 sendMessage 入参
    sendMessage({ role: 'user', parts: [{ type: 'text', text: value }]});
  };

  // 保留原始的messages用于显示工具调用
  // aiMessages已经包含了toolInvocations等属性

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isLoading) return;
    // @ts-ignore 兼容不同版本的 sendMessage 入参
    sendMessage({ role: 'user', parts: [{ type: 'text', text: inputValue }]});
    setInputValue('');
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-auto">
      {quickPrompts.length > 0 && (
        <div className="px-4 pb-3 pt-2 flex flex-wrap gap-2">
          {quickPrompts.map((prompt) => (
            <Button
              key={prompt.label}
              variant="outline"
              size="sm"
              onClick={() => handleQuickPrompt(prompt.message)}
              disabled={isLoading}
            >
              {prompt.label}
            </Button>
          ))}
        </div>
      )}
      <Conversation className="min-h-0">
        <ConversationContent>
          {aiMessages.map((message) => {
            // AI SDK 5 使用 parts 数组结构
            const msg = message as unknown as {
              id: string;
              role: 'user' | 'assistant' | 'tool';
              parts?: Array<
                | { type: 'text'; text: string }
                | { type: 'tool-action' } & ToolActionPart
                | { type: 'tool-${string}'; 
                    toolCallId: string;
                    state: 'result' | 'call' | 'partial-call';
                    // biome-ignore lint/suspicious/noExplicitAny: <explanation>
                    input: any;
                    // biome-ignore lint/suspicious/noExplicitAny: <explanation>
                    output?: any; }
              >;
              // 兼容旧的 content 字段
              content?: string;
            };

            return (
              // biome-ignore lint/suspicious/noExplicitAny: <explanation>
              <Message from={msg.role as any} key={msg.id}>
                <div>
                  {message.parts.map((part, index) => {
                    if (part.type === 'text') {
                      // 检测文本中是否包含 tool-action JSON
                      const { text, toolAction } = parseToolAction(part.text);
                      
                      return (
                        // biome-ignore lint/suspicious/noArrayIndexKey: <explanation>
                        <div key={index}>
                          <MessageContent>
                            <Response>
                              {text}
                            </Response>
                          </MessageContent>
                          {toolAction && msg.role === 'assistant' && (
                            <ToolActionButton
                              messageId={msg.id}
                              toolAction={toolAction}
                              storyId={storyId}
                              onSuccess={() => {
                                // 执行成功后刷新数据
                                if (onFinish) {
                                  onFinish();
                                }
                              }}
                            />
                          )}
                        </div>
                      );
                    }
                    // 渲染已保存的 tool-action part
                    if (part.type === 'tool-action') {
                      const toolActionPart = part as unknown as ToolActionPart;
                      return (
                        // biome-ignore lint/suspicious/noArrayIndexKey: <explanation>
                        <div key={index}>
                          <ToolActionButton
                            messageId={msg.id}
                            toolAction={toolActionPart}
                            storyId={storyId}
                            onSuccess={() => {
                              if (onFinish) {
                                onFinish();
                              }
                            }}
                          />
                        </div>
                      );
                    }
                    if (isToolCallPart(part)) {
                      return (
                        <div key={part.toolCallId} className="mt-4">
                          <Tool>
                            <ToolHeader 
                              type={part.type as `tool-${string}`}
                              // biome-ignore lint/suspicious/noExplicitAny: <explanation>
                              state={part.state as any}
                            />
                            <ToolContent>
                              {part.input && (
                                <ToolInput input={<DrawerItem title="Tool Input" content="点击查看" data={part.input} />} />
                              )}
                              {part.output && (
                                <ToolOutput 
                                  output={
                                    <DrawerItem title="Tool Output" content="点击查看" data={part.output} />
                                  }
                                  errorText={undefined}
                                />
                              )}
                            </ToolContent>
                          </Tool>
                        </div>
                      );
                    }
                    return null;
                  })}
                </div>
              </Message>
            );
          })}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>
      <PromptInput className="shrink-0" onSubmit={onSubmit}>
        <PromptInputTextarea
          onChange={(e) => setInputValue(e.target.value)}
          value={inputValue}
          placeholder="Type your message..."
        />
        <PromptInputToolbar>
          <PromptInputTools>
            <PromptInputButton>
              <PaperclipIcon size={16} />
            </PromptInputButton>
            <PromptInputButton>
              <MicIcon size={16} />
              <span>Voice</span>
            </PromptInputButton>
          </PromptInputTools>
          <PromptInputSubmit disabled={!inputValue.trim()} status={status} />
        </PromptInputToolbar>
      </PromptInput>
    </div>
  );
}


export default ChatBoxContainer;
