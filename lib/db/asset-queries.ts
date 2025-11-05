import '@/lib/server-only';

import { prisma } from './prisma';
import { generateUUID } from '../string-utils';

export type TargetType = 'element' | 'storyboard';

export type Asset = {
  id: string;
  targetId: string;
  targetType: TargetType;
  assetUrl: string;
  metadata: string | null;
  createdAt: Date;
};

export type AssetMetadata = {
  width?: number;
  height?: number;
  fileSize?: number;
  mimeType?: string;
  jimengTaskId?: string;
  [key: string]: unknown;
};

/**
 * 创建资源
 */
export async function createAsset(
  targetId: string,
  targetType: TargetType,
  assetUrl: string,
  metadata?: AssetMetadata
): Promise<Asset> {
  try {
    const asset = await prisma.asset.create({
      data: {
        id: generateUUID(),
        targetId,
        targetType,
        assetUrl,
        metadata: metadata ? JSON.stringify(metadata) : null,
      },
    });
    
    return asset as Asset;
  } catch (error) {
    console.error('Failed to create asset:', error);
    throw new Error('Failed to create asset');
  }
}

/**
 * 根据目标获取资源列表
 */
export async function getAssetsByTarget(
  targetId: string,
  targetType: TargetType
): Promise<Asset[]> {
  try {
    const assets = await prisma.asset.findMany({
      where: {
        targetId,
        targetType,
      },
      orderBy: { createdAt: 'desc' },
    });
    
    return assets as Asset[];
  } catch (error) {
    console.error('Failed to get assets by target:', error);
    throw new Error('Failed to get assets by target');
  }
}

/**
 * 批量获取多个目标的资源
 * 返回 Map<targetId, Asset[]>
 */
export async function getBatchAssetsByTargets(
  targetIds: string[],
  targetType: TargetType
): Promise<Map<string, Asset[]>> {
  if (targetIds.length === 0) {
    return new Map();
  }
  
  try {
    const assets = await prisma.asset.findMany({
      where: {
        targetId: { in: targetIds },
        targetType,
      },
      orderBy: { createdAt: 'desc' },
    });
    
    const assetMap = new Map<string, Asset[]>();
    
    for (const asset of assets) {
      const existing = assetMap.get(asset.targetId) || [];
      existing.push(asset as Asset);
      assetMap.set(asset.targetId, existing);
    }
    
    return assetMap;
  } catch (error) {
    console.error('Failed to get batch assets by targets:', error);
    throw new Error('Failed to get batch assets by targets');
  }
}

/**
 * 获取最新的资源（每个目标只返回最新的一个）
 */
export async function getLatestAssetByTarget(
  targetId: string,
  targetType: TargetType
): Promise<Asset | null> {
  try {
    const asset = await prisma.asset.findFirst({
      where: {
        targetId,
        targetType,
      },
      orderBy: { createdAt: 'desc' },
    });
    
    return asset as Asset | null;
  } catch (error) {
    console.error('Failed to get latest asset by target:', error);
    throw new Error('Failed to get latest asset by target');
  }
}

/**
 * 根据ID获取资源
 */
export async function getAssetById(id: string): Promise<Asset | null> {
  try {
    const asset = await prisma.asset.findUnique({
      where: { id },
    });
    
    return asset as Asset | null;
  } catch (error) {
    console.error('Failed to get asset by id:', error);
    throw new Error('Failed to get asset by id');
  }
}

/**
 * 删除资源
 */
export async function deleteAsset(id: string): Promise<void> {
  try {
    await prisma.asset.delete({
      where: { id },
    });
  } catch (error) {
    console.error('Failed to delete asset:', error);
    throw new Error('Failed to delete asset');
  }
}

/**
 * 删除目标的所有资源
 */
export async function deleteAssetsByTarget(
  targetId: string,
  targetType: TargetType
): Promise<void> {
  try {
    await prisma.asset.deleteMany({
      where: {
        targetId,
        targetType,
      },
    });
  } catch (error) {
    console.error('Failed to delete assets by target:', error);
    throw new Error('Failed to delete assets by target');
  }
}
