'use client';

import { useRef, useEffect, useMemo, useState, Suspense } from 'react';
import {
  useRequest
} from 'ahooks'
import { Button } from '@/components/ui/button';
import { Send, Bot, User } from 'lucide-react';
import MarkdownRenderer from './markdown-renderer';
import { ToolCall, type ToolCallProps } from '@/components/ai/tool-call';
import { useChat, type Chat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import client from '@/lib/client-request';
import { Skeleton } from './ui/skeleton';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface ChatBoxProps {
  defaultMessages: UIMessage[];
  placeholder?: string;
  toolCall?: ToolCallProps | null;
  storyId: string;
  chatType: 'summary' | 'elements' | 'details';
}

export const ChatBoxContainer = ({
  defaultMessages, storyId, chatType, placeholder = '输入消息...', toolCall = null
}: ChatBoxProps) => {
  const { data: historyMessages, loading: historyMessagesLoading } = useRequest(async () => {
    const res = await client.get<UIMessage[]>(`/story/chats?storyId=${storyId}&chatType=${chatType}`);
    return res.data as UIMessage[];
  });
  return historyMessagesLoading  ? <Skeleton className="w-full h-full" /> : (
    <ChatBox
      defaultMessages={historyMessages || defaultMessages}
      storyId={storyId}
      chatType={chatType}
      placeholder={placeholder} toolCall={toolCall} />
  );
}

export function ChatBox({
  defaultMessages, storyId, chatType, placeholder = '输入消息...', toolCall = null }: ChatBoxProps) {
  const { messages: aiMessages, sendMessage, status } = useChat({ 
    messages: defaultMessages,
    transport: new DefaultChatTransport({
      api: '/api/story/chat',
      body: {
        chatType,
        storyId,
      },
    }),
  });
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [inputValue, setInputValue] = useState('');

  // 保持自动吸底
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  });

  const isLoading = status !== 'ready';

  const messages = useMemo(() => {
    return aiMessages.map((m): ChatMessage => {
      const anyMsg = m as unknown as { id?: string; role?: string; content?: unknown; text?: unknown; parts?: unknown[] };
      let text = '';
      if (typeof anyMsg.content === 'string') {
        text = anyMsg.content;
      } else if (Array.isArray(anyMsg.parts)) {
        text = anyMsg.parts
          .map((p: unknown) => {
            if (typeof p === 'string') return p;
            if (p && typeof p === 'object' && 'text' in (p as Record<string, unknown>)) {
              const t = (p as Record<string, unknown>).text;
              return typeof t === 'string' ? t : '';
            }
            return '';
          })
          .join('');
      } else if (typeof anyMsg.text === 'string') {
        text = anyMsg.text;
      } else {
        text = JSON.stringify(anyMsg);
      }
      return {
        id: String(anyMsg.id ?? Math.random()),
        role: (anyMsg.role as 'user' | 'assistant') ?? 'assistant',
        content: text,
        timestamp: new Date(),
      };
    });
  }, [aiMessages]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isLoading) return;
    // @ts-ignore 兼容不同版本的 sendMessage 入参
    sendMessage({ role: 'user', content: inputValue });
    setInputValue('');
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full text-muted-foreground">
            <div className="text-center">
              <Bot className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>开始对话，创作您的绘本故事</p>
            </div>
          </div>
        )}

        {messages.map((message: ChatMessage) => (
          <div
            key={message.id}
            className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
              message.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted'
            }`}>
              {message.role === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
            </div>

            <div className={`flex-1 max-w-[80%] ${message.role === 'user' ? 'flex justify-end' : ''}`}>
              <div className={`rounded-lg p-4 ${
                message.role === 'user' 
                  ? 'bg-primary text-primary-foreground' 
                  : 'bg-muted'
              }`}>
                {message.role === 'user' ? (
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                ) : (
                  <div className="text-sm">
                    <MarkdownRenderer 
                      content={message.content} 
                      className="max-w-none"
                    />
                  </div>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1 px-1">
                {new Date(message.timestamp).toLocaleTimeString('zh-CN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
          </div>
        ))}

        {toolCall && (
          <ToolCall {...toolCall} />
        )}

        {isLoading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="bg-muted rounded-lg p-4">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" />
                  <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                  <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.4s' }} />
                </div>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t bg-background p-4">
        <form onSubmit={onSubmit} className="flex gap-2">
          <input
            className="flex-1 px-4 py-2 rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={placeholder}
            disabled={isLoading}
          />
          <Button type="submit" disabled={!inputValue.trim() || isLoading} size="default">
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}


export default ChatBoxContainer;