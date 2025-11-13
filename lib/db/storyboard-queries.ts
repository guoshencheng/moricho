import '@/lib/server-only';

import { prisma } from './prisma';
import { generateUUID } from '../string-utils';

export type ImageStatus = 'pending' | 'generating' | 'done' | 'error';

export type Storyboard = {
  id: string;
  storyId: string;
  sequence: number;
  summarySceneDescription: string | null;
  summaryDialogue: string | null;
  detailSceneDescription: string | null;
  detailCharacterActions: string | null; // @deprecated - 使用 characterDescription
  characterDescription: string | null;
  detailItemsDescription: string | null;
  detailCameraAngle: string | null;
  detailVisualElements: string | null;
  narration: string | null; // 分镜旁白，最多10个字
  imageStatus: ImageStatus;
  imageErrorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateStoryboardData = {
  storyId: string;
  sequence: number;
  summarySceneDescription?: string;
  summaryDialogue?: string;
};

export type UpdateStoryboardDetailData = {
  detailSceneDescription?: string;
  detailCharacterActions?: string; // @deprecated - 使用 characterDescription
  characterDescription?: string;
  detailItemsDescription?: string;
  detailCameraAngle?: string;
  detailVisualElements?: string;
  narration?: string; // 分镜旁白，最多10个字
};

/**
 * 创建单个分镜
 */
export async function createStoryboard(data: CreateStoryboardData): Promise<Storyboard> {
  try {
    const storyboard = await prisma.storyboard.create({
      data: {
        id: generateUUID(),
        storyId: data.storyId,
        sequence: data.sequence,
        summarySceneDescription: data.summarySceneDescription ?? null,
        summaryDialogue: data.summaryDialogue ?? null,
      },
    });
    
    return storyboard as Storyboard;
  } catch (error) {
    console.error('Failed to create storyboard:', error);
    throw new Error('Failed to create storyboard');
  }
}

/**
 * 批量创建分镜
 */
export async function batchCreateStoryboards(storyboards: CreateStoryboardData[]): Promise<void> {
  if (storyboards.length === 0) return;
  
  try {
    await prisma.$transaction(
      storyboards.map((sb) =>
        prisma.storyboard.upsert({
          where: {
            storyId_sequence: {
              storyId: sb.storyId,
              sequence: sb.sequence,
            },
          },
          create: {
            id: generateUUID(),
            storyId: sb.storyId,
            sequence: sb.sequence,
            summarySceneDescription: sb.summarySceneDescription ?? null,
            summaryDialogue: sb.summaryDialogue ?? null,
          },
          update: {
            summarySceneDescription: sb.summarySceneDescription ?? null,
            summaryDialogue: sb.summaryDialogue ?? null,
          },
        })
      )
    );
  } catch (error) {
    console.error('Failed to batch create storyboards:', error);
    throw new Error('Failed to batch create storyboards');
  }
}

/**
 * 根据故事ID获取所有分镜
 */
export async function getStoryboardsByStoryId(storyId: string): Promise<Storyboard[]> {
  try {
    const storyboards = await prisma.storyboard.findMany({
      where: { storyId },
      orderBy: { sequence: 'asc' },
    });
    
    return storyboards as Storyboard[];
  } catch (error) {
    console.error('Failed to get storyboards by story id:', error);
    throw new Error('Failed to get storyboards by story id');
  }
}

/**
 * 根据ID获取单个分镜
 */
export async function getStoryboardById(id: string): Promise<Storyboard | null> {
  try {
    const storyboard = await prisma.storyboard.findUnique({
      where: { id },
    });
    
    return storyboard as Storyboard | null;
  } catch (error) {
    console.error('Failed to get storyboard by id:', error);
    throw new Error('Failed to get storyboard by id');
  }
}

/**
 * 根据故事ID和序号获取分镜
 */
export async function getStoryboardBySequence(
  storyId: string,
  sequence: number
): Promise<Storyboard | null> {
  try {
    const storyboard = await prisma.storyboard.findUnique({
      where: {
        storyId_sequence: {
          storyId,
          sequence,
        },
      },
    });
    
    return storyboard as Storyboard | null;
  } catch (error) {
    console.error('Failed to get storyboard by sequence:', error);
    throw new Error('Failed to get storyboard by sequence');
  }
}

/**
 * 更新分镜详情
 */
export async function updateStoryboard(
  id: string,
  data: Partial<UpdateStoryboardDetailData>
): Promise<Storyboard> {
  try {
    const storyboard = await prisma.storyboard.update({
      where: { id },
      data,
    });
    
    return storyboard as Storyboard;
  } catch (error) {
    console.error('Failed to update storyboard:', error);
    throw new Error('Failed to update storyboard');
  }
}

/**
 * 批量更新分镜详情
 */
export async function batchUpdateStoryboards(
  updates: Array<{ id: string; data: Partial<UpdateStoryboardDetailData> }>
): Promise<void> {
  try {
    await Promise.all(
      updates.map((update) =>
        prisma.storyboard.update({
          where: { id: update.id },
          data: update.data,
        })
      )
    );
  } catch (error) {
    console.error('Failed to batch update storyboards:', error);
    throw new Error('Failed to batch update storyboards');
  }
}

/**
 * 更新分镜图片生成状态
 */
export async function updateStoryboardImageStatus(
  id: string,
  status: ImageStatus,
  errorMessage?: string
): Promise<Storyboard> {
  try {
    const storyboard = await prisma.storyboard.update({
      where: { id },
      data: {
        imageStatus: status,
        imageErrorMessage: errorMessage ?? null,
      },
    });
    
    return storyboard as Storyboard;
  } catch (error) {
    console.error('Failed to update storyboard image status:', error);
    throw new Error('Failed to update storyboard image status');
  }
}

/**
 * 删除分镜
 */
export async function deleteStoryboard(id: string): Promise<void> {
  try {
    await prisma.storyboard.delete({
      where: { id },
    });
  } catch (error) {
    console.error('Failed to delete storyboard:', error);
    throw new Error('Failed to delete storyboard');
  }
}

/**
 * 删除故事的所有分镜
 */
export async function deleteStoryboardsByStoryId(storyId: string): Promise<void> {
  try {
    await prisma.storyboard.deleteMany({
      where: { storyId },
    });
  } catch (error) {
    console.error('Failed to delete storyboards by story id:', error);
    throw new Error('Failed to delete storyboards by story id');
  }
}
