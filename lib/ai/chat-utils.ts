/**
 * 聊天工具函数
 * 提供对话历史解析等公共功能
 */

/**
 * 解析消息历史为文本格式
 * 只提取用户和助手的文本内容，忽略工具调用等特殊消息
 */
export function parseMessagesHistory(messages: Array<{
  role: string;
  parts: string | unknown;
  createdAt: Date;
}>): string {
  return messages
    .filter((msg) => {
      // 只保留 user 和 assistant 角色的消息
      return msg.role === 'user' || msg.role === 'assistant';
    })
    .map((msg) => {
      try {
        const parts = typeof msg.parts === 'string' ? JSON.parse(msg.parts) : msg.parts;
        
        // 只提取 text 类型的 parts，忽略 tool-call、tool-action 等
        const textParts = parts?.filter((p: { type: string }) => p.type === 'text') || [];
        const text = textParts.map((p: { text: string }) => p.text).join('\n');
        
        return text ? `${msg.role}: ${text}` : '';
      } catch (error) {
        console.error('Failed to parse message:', error);
        return '';
      }
    })
    .filter(Boolean)
    .join('\n\n');
}

/**
 * 清理消息数组，移除不兼容的消息和 parts
 * 用于准备传递给 convertToModelMessages
 */
// biome-ignore lint/suspicious/noExplicitAny: UIMessage 类型复杂
export function cleanMessagesForModel(messages: any[]): any[] {
  return messages
    .filter((msg) => {
      // 只保留 user 和 assistant 角色的消息
      return msg.role === 'user' || msg.role === 'assistant';
    })
    .map((msg) => {
      // 清理 parts，只保留 text 类型
      // biome-ignore lint/suspicious/noExplicitAny: part 类型复杂，需要动态检查
      const cleanedParts = (msg.parts || []).filter((part: any) => {
        // 只保留 text 类型的 part，并且必须有 text 字段
        return part.type === 'text' && typeof part.text === 'string';
      });

      return {
        ...msg,
        parts: cleanedParts.length > 0 ? cleanedParts : [{ type: 'text', text: '' }],
      };
    })
    .filter((msg) => {
      // 过滤掉没有有效内容的消息
      // biome-ignore lint/suspicious/noExplicitAny: part 类型复杂
      return msg.parts.length > 0 && msg.parts.some((p: any) => p.text?.trim());
    });
}

