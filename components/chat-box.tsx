'use client';

import { useRef, useEffect, useMemo, useState, Suspense } from 'react';
import {
  useRequest
} from 'ahooks'
import { ToolCall, type ToolCallProps } from '@/components/ai/tool-call';
import { useChat, type Chat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import client from '@/lib/client-request';
import { Skeleton } from './ui/skeleton';
import { Message, MessageContent } from '@/components/ui/shadcn-io/ai/message';
import { Conversation, ConversationContent, ConversationScrollButton } from '@/components/ui/shadcn-io/ai/conversation';
import { Response } from '@/components/ui/shadcn-io/ai/response';
import { Tool, ToolHeader, ToolContent, ToolInput, ToolOutput } from '@/components/ui/shadcn-io/ai/tool';
import { PromptInput, PromptInputButton, PromptInputModelSelect, PromptInputModelSelectTrigger, PromptInputSubmit, PromptInputTextarea, PromptInputToolbar, PromptInputTools } from '@/components/ui/shadcn-io/ai/prompt-input';
import { MicIcon, PaperclipIcon } from 'lucide-react';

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
  return (
    <div className="px-4 h-full py-4" >
      {
  historyMessagesLoading  ? <Skeleton className="w-full h-full p-4" /> : (
    <ChatBox
      defaultMessages={historyMessages || defaultMessages}
      storyId={storyId}
      chatType={chatType}
      placeholder={placeholder} toolCall={toolCall} />
      )}
    </div>
  )
}

export function ChatBox({
  defaultMessages, storyId, chatType, placeholder = '输入消息...', toolCall = null }: ChatBoxProps) {
  const { messages: aiMessages, sendMessage, status } = useChat({ 
    messages: defaultMessages,
    transport: new DefaultChatTransport({
      api: '/api/story/chat',
      prepareSendMessagesRequest({ messages, id, body }) {
        return {
          body: {
            id,
            message: messages.at(-1),
            chatType,
            storyId,
          },
        };
      }}),
  });
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [inputValue, setInputValue] = useState('');

  // 保持自动吸底
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  });

  const isLoading = status !== 'ready';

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
    <div className="flex flex-col h-full">
    <Conversation>
        <ConversationContent>
          {aiMessages.map((message) => {
            // AI SDK 5 使用 parts 数组结构
            const msg = message as unknown as {
              id: string;
              role: 'user' | 'assistant' | 'tool';
              parts?: Array<
                | { type: 'text'; text: string }
                | { type: 'tool-invocation'; toolInvocation: {
                    toolCallId: string;
                    toolName: string;
                    state: 'result' | 'call' | 'partial-call';
                    args?: Record<string, unknown>;
                    // biome-ignore lint/suspicious/noExplicitAny: <explanation>
                    result?: any;
                  }}
              >;
              // 兼容旧的 content 字段
              content?: string;
            };

            // 从 parts 数组中提取文本内容和工具调用
            let textContent = '';
            const toolInvocations: Array<{
              toolCallId: string;
              toolName: string;
              state: 'result' | 'call' | 'partial-call';
              args?: Record<string, unknown>;
              // biome-ignore lint/suspicious/noExplicitAny: <explanation>
              result?: any;
            }> = [];

            if (msg.parts && Array.isArray(msg.parts)) {
              // 处理 parts 数组
              for (const part of msg.parts) {
                if (part.type === 'text') {
                  textContent += part.text;
                } else if (part.type === 'tool-invocation') {
                  toolInvocations.push(part.toolInvocation);
                }
              }
            } else if (msg.content) {
              // 兼容旧的 content 字段
              textContent = msg.content;
            }
            console.log(toolInvocations, msg.parts)

            return (
              // biome-ignore lint/suspicious/noExplicitAny: <explanation>
              <Message from={msg.role as any} key={msg.id}>
                <MessageContent>
                  {textContent && <Response>{textContent}</Response>}
                  
                  {/* 显示工具调用 */}
                  {toolInvocations.length > 0 && (
                    <div className="mt-2 space-y-2">
                      {toolInvocations.map((invocation) => (
                        <Tool key={invocation.toolCallId}>
                          <ToolHeader 
                            type={`tool-${invocation.toolName}` as `tool-${string}`}
                            state={
                              invocation.state === 'result' 
                                ? 'output-available'
                                : invocation.state === 'call'
                                ? 'input-available'
                                : invocation.state === 'partial-call'
                                ? 'input-streaming'
                                : 'output-error'
                            }
                          />
                          <ToolContent>
                            {invocation.args && (
                              <ToolInput input={invocation.args} />
                            )}
                            {invocation.result && (
                              <ToolOutput 
                                output={
                                  <div className="p-2">
                                    <pre className="text-xs whitespace-pre-wrap break-words">
                                      {JSON.stringify(invocation.result, null, 2)}
                                    </pre>
                                  </div>
                                }
                                errorText={undefined}
                              />
                            )}
                          </ToolContent>
                        </Tool>
                      ))}
                    </div>
                  )}
                </MessageContent>
              </Message>
            );
          })}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>
      <PromptInput onSubmit={onSubmit}>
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