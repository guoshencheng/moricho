import '@/lib/server-only';

import { prisma } from './prisma';
import { generateUUID } from '../string-utils';

export type User = {
  id: string
  email: string;
  password: string | null;
};

export type Story = {
  id: string;
  userId: string;
  title: string | null;
  brief: string | null;
  summary: string | null;
  storyData: string | null; // @deprecated - 已废弃
  styleName: string | null;
  styleDescription: string | null;
  styleKeywords: string | null;
  step: number;
  isCompleted: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type Message = {
  id: string;
  chatType: string; // 固定为 'story'
  stepType: string; // 保留字段，存储统一会话标识
  storyId: string;
  role: string;
  // biome-ignore lint/suspicious/noExplicitAny: <explanation>
  parts: Array<any>
  createdAt: Date;
};

// User queries
export async function getUser(email: string): Promise<Array<User>> {
  try {
    const users = await prisma.user.findMany({
      where: { email },
    });
    return users;
  } catch (error) {
    console.error('Failed to get user:', error);
    throw new Error('Failed to get user by email');
  }
}

export async function createUser(email: string, password: string) {
  const { hash } = await import('bcrypt-ts');
  const hashedPassword = await hash(password, 10);

  try {
    return await prisma.user.create({
      data: {
        id: generateUUID(),
        email,
        password: hashedPassword,
      },
    });
  } catch (error) {
    console.error('Failed to create user:', error);
    throw new Error('Failed to create user');
  }
}

// Story queries
export async function createStory(userId: string) {
  try {
    return await prisma.story.create({
      data: {
        id: generateUUID(),
        userId,
        step: 1,
        isCompleted: false,
      },
    });
  } catch (error) {
    console.error('Failed to create story:', error);
    throw new Error('Failed to create story');
  }
}

export async function getStoryById(id: string) {
  try {
    return await prisma.story.findUnique({
      where: { id },
    });
  } catch (error) {
    console.error('Failed to get story:', error);
    throw new Error('Failed to get story by id');
  }
}

export async function getStoryWithMessagesById(id: string) {
  try {
    const story = await prisma.story.findUnique({
      where: { id },
    });

    if (!story) return null;

    const messages = await prisma.message.findMany({
      where: { storyId: id },
      orderBy: { createdAt: 'asc' },
    });

    return {
      ...story,
      messages,
    };
  } catch (error) {
    console.error('Failed to get story with messages:', error);
    throw new Error('Failed to get story with messages by id');
  }
}

export interface UserStoryListItem {
  id: string;
  step: number;
  isCompleted: boolean;
  createdAt: Date;
  updatedAt: Date;
  promptPreview: string;
}

export async function getUserStories(userId: string) {
  try {
    const stories = await prisma.story.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    
    // 手动查询每个故事的消息数量
    const storiesWithCount = await Promise.all(
      stories.map(async (story) => {
        const messageCount = await prisma.message.count({
          where: { storyId: story.id },
        });
        return {
          ...story,
          _count: {
            messages: messageCount,
          },
        };
      })
    );
    
    return storiesWithCount;
  } catch (error) {
    console.error('Failed to get user stories:', error);
    throw new Error('Failed to get user stories');
  }
}

/**
 * 获取格式化后的用户故事列表（用于列表展示）
 */
export async function getUserStoriesFormatted(userId: string): Promise<UserStoryListItem[]> {
  try {
    const stories = await getUserStories(userId);
    
    return stories.map((story) => {
      // 使用 title 或 brief 作为预览
      const promptPreview = story.title 
        ? (story.title.length > 50 ? `${story.title.substring(0, 50)}...` : story.title)
        : story.brief
        ? (story.brief.length > 50 ? `${story.brief.substring(0, 50)}...` : story.brief)
        : '未开始';

      return {
        id: story.id,
        step: story.step,
        isCompleted: story.isCompleted,
        createdAt: story.createdAt,
        updatedAt: story.updatedAt,
        promptPreview,
      };
    });
  } catch (error) {
    console.error('Failed to get formatted user stories:', error);
    throw new Error('Failed to get formatted user stories');
  }
}

export async function updateStory(
  id: string,
  data: Partial<{
    step: number;
    isCompleted: boolean;
    title: string;
    brief: string;
    summary: string;
    storyData: string; // @deprecated
    styleName: string;
    styleDescription: string;
    styleKeywords: string;
  }>,
) {
  try {
    return await prisma.story.update({
      where: { id },
      data,
    });
  } catch (error) {
    console.error('Failed to update story:', error);
    throw new Error('Failed to update story');
  }
}

/**
 * 更新故事概要
 */
export async function updateStorySummary(id: string, summary: string) {
  try {
    return await prisma.story.update({
      where: { id },
      data: { summary },
    });
  } catch (error) {
    console.error('Failed to update story summary:', error);
    throw new Error('Failed to update story summary');
  }
}

/**
 * 更新故事风格
 */
export async function updateStoryStyle(
  id: string,
  style: {
    name: string;
    description?: string;
    keywords?: string;
  }
) {
  try {
    return await prisma.story.update({
      where: { id },
      data: {
        styleName: style.name,
        styleDescription: style.description || null,
        styleKeywords: style.keywords || null,
      },
    });
  } catch (error) {
    console.error('Failed to update story style:', error);
    throw new Error('Failed to update story style');
  }
}

export async function deleteStory(id: string) {
  try {
    const story = await prisma.story.findUnique({
      where: { id },
      select: { elementIds: true },
    });

    // 删除关联的消息
    await prisma.message.deleteMany({
      where: { storyId: id },
    });
    
    // 删除关联的元素（会级联删除元素的资源）
    if (story?.elementIds?.length) {
      await prisma.element.deleteMany({
        where: {
          id: {
            in: story.elementIds,
          },
        },
      });
    }
    
    // 删除关联的分镜
    const storyboards = await prisma.storyboard.findMany({
      where: { storyId: id },
      select: { id: true },
    });
    
    const storyboardIds = storyboards.map(sb => sb.id);
    
    // 删除分镜的资源
    if (storyboardIds.length > 0) {
      await prisma.asset.deleteMany({
        where: {
          targetId: { in: storyboardIds },
          targetType: 'storyboard',
        },
      });
    }
    
    // 删除分镜
    await prisma.storyboard.deleteMany({
      where: { storyId: id },
    });
    
    // 最后删除故事
    return await prisma.story.delete({
      where: { id },
    });
  } catch (error) {
    console.error('Failed to delete story:', error);
    throw new Error('Failed to delete story');
  }
}

export async function saveMessages(messages: Array<Message>) {
  try {
    return await prisma.message.createMany({
      data: messages.map(m => ({
        id: m.id,
        storyId: m.storyId,
        chatType: m.chatType || 'story', // 默认固定为 'story'
        stepType: 'story',
        role: m.role,
        parts: JSON.stringify(m.parts),
        createdAt: m.createdAt || new Date(),
      })),
    });
  } catch (error) {
    console.error('Failed to save messages:', error); 
  }
}

// Message queries
export async function saveMessage(data: Omit<Message, 'createdAt'>) {
  try {
    return await prisma.message.create({
      data: {
        id: data.id,
        storyId: data.storyId,
        role: data.role,
        parts: JSON.stringify(data.parts), // 将parts数组转换为JSON字符串
        chatType: data.chatType || 'story', // 默认固定为 'story'
        stepType: 'story',
        createdAt: new Date(),
      },
    });
  } catch (error) {
    console.error('Failed to save message:', error);
    throw new Error('Failed to save message');
  }
}

/**
 * 获取故事的所有消息（统一会话，不再按 chatType 分片）
 * @param storyId 故事ID
 */
export async function getMessagesByStoryId(
  storyId: string
) {
  try {
    const where: { storyId: string; chatType?: string } = { 
      storyId,
      chatType: 'story', // 固定查询统一会话
    };
    
    const messages = await prisma.message.findMany({
      where,
      orderBy: { createdAt: 'asc' },
    });
    
    // 返回符合 AI SDK UIMessage 格式的消息
    return messages.map(msg => {
      try {
        const parts = msg.parts ? JSON.parse(msg.parts) : [];
        return {
          id: msg.id,
          role: msg.role,
          parts: parts,
          createdAt: msg.createdAt,
        };
      } catch (error) {
        console.error('Failed to parse message parts:', error, 'parts:', msg.parts);
        // 如果解析失败，返回空 parts
        return {
          id: msg.id,
          role: msg.role,
          parts: [],
          createdAt: msg.createdAt,
        };
      }
    });
  } catch (error) {
    console.error('Failed to get messages by story id:', error);
    throw new Error('Failed to get messages by story id');
  }
}

/**
 * 更新消息中的 tool-action part 状态
 * @param messageId 消息ID
 * @param toolName 工具名称，用于查找对应的 tool-action part
 * @param updates 要更新的字段
 */
export async function updateMessageToolActionPart(
  messageId: string,
  toolName: string,
  updates: {
    status?: string;
    // biome-ignore lint/suspicious/noExplicitAny: 工具参数类型不确定
    params?: any;
    // biome-ignore lint/suspicious/noExplicitAny: 工具结果类型不确定
    result?: any;
    error?: string;
    retryCount?: number;
  }
) {
  try {
    // 获取当前消息
    const message = await prisma.message.findUnique({
      where: { id: messageId },
    });

    if (!message) {
      throw new Error('Message not found');
    }

    // 解析 parts
    const parts = message.parts ? JSON.parse(message.parts) : [];
    
    // 查找第一个匹配 toolName 的 tool-action part
    const toolActionIndex = parts.findIndex(
      // biome-ignore lint/suspicious/noExplicitAny: part 类型动态
      (part: any) => part.type === 'tool-action' && part.toolName === toolName
    );
    
    if (toolActionIndex === -1) {
      throw new Error(`Tool action part with toolName "${toolName}" not found`);
    }

    // 更新找到的 tool-action part
    parts[toolActionIndex] = {
      ...parts[toolActionIndex],
      ...updates,
    };

    // 保存更新后的 parts
    return await prisma.message.update({
      where: { id: messageId },
      data: {
        parts: JSON.stringify(parts),
      },
    });
  } catch (error) {
    console.error('Failed to update message tool action part:', error);
    throw new Error('Failed to update message tool action part');
  }
}
