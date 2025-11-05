import '@/lib/server-only';

import { prisma } from './prisma';
import { generateUUID } from '../string-utils';

export type ElementType = 'character' | 'item' | 'scene';

export type Element = {
  id: string;
  type: ElementType;
  name: string;
  description: string;
  sequence: number;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateElementData = {
  id?: string;
  type: ElementType;
  name: string;
  description: string;
  sequence?: number;
};

/**
 * 创建单个元素并关联到故事
 */
export async function createElement(
  storyId: string,
  data: CreateElementData
): Promise<Element> {
  try {
    const element = await prisma.$transaction(async (tx) => {
      const elementId = data.id ?? generateUUID();
      const created = await tx.element.create({
        data: {
          id: elementId,
          type: data.type,
          name: data.name,
          description: data.description,
          sequence: data.sequence ?? 0,
        },
      });

      await tx.story.update({
        where: { id: storyId },
        data: {
          elementIds: {
            push: elementId,
          },
        },
      });

      return created;
    });

    return element as Element;
  } catch (error) {
    console.error('Failed to create element:', error);
    throw new Error('Failed to create element');
  }
}

/**
 * 批量替换故事的元素
 */
export async function batchCreateElements(
  storyId: string,
  elements: CreateElementData[]
): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      const story = await tx.story.findUnique({
        where: { id: storyId },
        select: { elementIds: true },
      });

      if (!story) {
        throw new Error('Story not found');
      }

      const preparedElements = elements.map((el, index) => ({
        id: el.id ?? generateUUID(),
        type: el.type,
        name: el.name,
        description: el.description,
        sequence: el.sequence ?? index,
      }));

      if (story.elementIds.length > 0) {
        await tx.element.deleteMany({
          where: {
            id: {
              in: story.elementIds,
            },
          },
        });
      }

      if (preparedElements.length > 0) {
        await tx.element.createMany({
          data: preparedElements,
        });
      }

      await tx.story.update({
        where: { id: storyId },
        data: {
          elementIds: {
            set: preparedElements.map((item) => item.id),
          },
        },
      });
    });
  } catch (error) {
    console.error('Failed to batch create elements:', error);
    throw new Error('Failed to batch create elements');
  }
}

/**
 * 根据故事ID获取元素列表（可选按类型过滤）
 */
export async function getElementsByStoryId(
  storyId: string,
  type?: ElementType
): Promise<Element[]> {
  try {
    const story = await prisma.story.findUnique({
      where: { id: storyId },
      select: { elementIds: true },
    });

    if (!story || story.elementIds.length === 0) {
      return [];
    }

    const elements = await prisma.element.findMany({
      where: {
        id: {
          in: story.elementIds,
        },
        ...(type ? { type } : {}),
      },
    });

    const elementById = new Map(
      elements.map((element) => [element.id, element as Element])
    );

    const orderedElements = story.elementIds
      .map((id) => elementById.get(id))
      .filter((element): element is Element => Boolean(element));

    return type
      ? orderedElements.filter((element) => element.type === type)
      : orderedElements;
  } catch (error) {
    console.error('Failed to get elements by story id:', error);
    throw new Error('Failed to get elements by story id');
  }
}

/**
 * 根据ID获取单个元素
 */
export async function getElementById(id: string): Promise<Element | null> {
  try {
    const element = await prisma.element.findUnique({
      where: { id },
    });
    
    return element as Element | null;
  } catch (error) {
    console.error('Failed to get element by id:', error);
    throw new Error('Failed to get element by id');
  }
}

/**
 * 更新元素
 */
export async function updateElement(
  id: string,
  data: Partial<{
    name: string;
    description: string;
    sequence: number;
  }>
): Promise<Element> {
  try {
    const element = await prisma.element.update({
      where: { id },
      data,
    });
    
    return element as Element;
  } catch (error) {
    console.error('Failed to update element:', error);
    throw new Error('Failed to update element');
  }
}

/**
 * 删除元素
 */
export async function deleteElement(id: string): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      await tx.element.delete({
        where: { id },
      });

      const story = await tx.story.findFirst({
        where: {
          elementIds: {
            has: id,
          },
        },
        select: { id: true, elementIds: true },
      });

      if (story) {
        await tx.story.update({
          where: { id: story.id },
          data: {
            elementIds: {
              set: story.elementIds.filter((elementId) => elementId !== id),
            },
          },
        });
      }
    });
  } catch (error) {
    console.error('Failed to delete element:', error);
    throw new Error('Failed to delete element');
  }
}

/**
 * 删除故事的所有元素
 */
export async function deleteElementsByStoryId(storyId: string): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      const story = await tx.story.findUnique({
        where: { id: storyId },
        select: { elementIds: true },
      });

      if (!story) {
        return;
      }

      if (story.elementIds.length > 0) {
        await tx.element.deleteMany({
          where: {
            id: {
              in: story.elementIds,
            },
          },
        });
      }

      await tx.story.update({
        where: { id: storyId },
        data: {
          elementIds: {
            set: [],
          },
        },
      });
    });
  } catch (error) {
    console.error('Failed to delete elements by story id:', error);
    throw new Error('Failed to delete elements by story id');
  }
}
