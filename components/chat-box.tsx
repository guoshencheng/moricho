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
    <Conversation>
        <ConversationContent>
          {messages.map((message) => (
            <Message from={message.role} key={message.id}>
              <MessageContent>
                <Response>{message.content}</Response>
              </MessageContent>
            </Message>
          ))}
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