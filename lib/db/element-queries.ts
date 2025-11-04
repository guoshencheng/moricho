import 'server-only';

import { prisma } from './prisma';
import { generateUUID } from '../string-utils';

export type ElementType = 'character' | 'item' | 'scene';

export type Element = {
  id: string;
  storyId: string;
  type: ElementType;
  name: string;
  description: string;
  sequence: number;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateElementData = {
  storyId: string;
  type: ElementType;
  name: string;
  description: string;
  sequence?: number;
};

/**
 * 创建单个元素
 */
export async function createElement(data: CreateElementData): Promise<Element> {
  try {
    const element = await prisma.element.create({
      data: {
        id: generateUUID(),
        storyId: data.storyId,
        type: data.type,
        name: data.name,
        description: data.description,
        sequence: data.sequence ?? 0,
      },
    });
    
    return element as Element;
  } catch (error) {
    console.error('Failed to create element:', error);
    throw new Error('Failed to create element');
  }
}

/**
 * 批量创建元素
 */
export async function batchCreateElements(elements: CreateElementData[]): Promise<void> {
  if (elements.length === 0) return;
  
  try {
    await prisma.element.createMany({
      data: elements.map((el) => ({
        id: generateUUID(),
        storyId: el.storyId,
        type: el.type,
        name: el.name,
        description: el.description,
        sequence: el.sequence ?? 0,
      })),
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
    const where: { storyId: string; type?: ElementType } = { storyId };
    if (type) {
      where.type = type;
    }
    
    const elements = await prisma.element.findMany({
      where,
      orderBy: [
        { type: 'asc' },
        { sequence: 'asc' },
      ],
    });
    
    return elements as Element[];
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
    await prisma.element.delete({
      where: { id },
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
    await prisma.element.deleteMany({
      where: { storyId },
    });
  } catch (error) {
    console.error('Failed to delete elements by story id:', error);
    throw new Error('Failed to delete elements by story id');
  }
}

