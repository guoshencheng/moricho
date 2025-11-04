'use client';

import { useMemo } from 'react';
import Image from 'next/image';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Loader2, XCircle, Clock } from 'lucide-react';
import type { Storyboard, Asset, ImageStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

interface StoryboardGalleryProps {
  storyboards: Storyboard[];
  assets: Map<string, Asset[]>; // key: storyboardId, value: Asset[]
}

function getStatusInfo(status: ImageStatus) {
  switch (status) {
    case 'done':
      return {
        label: '已完成',
        icon: CheckCircle2,
        className: 'bg-green-500/10 text-green-600 border-green-500/20',
      };
    case 'generating':
      return {
        label: '生成中',
        icon: Loader2,
        className: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
      };
    case 'error':
      return {
        label: '失败',
        icon: XCircle,
        className: 'bg-red-500/10 text-red-600 border-red-500/20',
      };
    default:
      return {
        label: '待生成',
        icon: Clock,
        className: 'bg-gray-500/10 text-gray-600 border-gray-500/20',
      };
  }
}

export default function StoryboardGallery({ storyboards, assets }: StoryboardGalleryProps) {
  // 合并分镜和图片信息
  const galleryItems = useMemo(() => {
    return storyboards.map((storyboard) => {
      const storyboardAssets = assets.get(storyboard.id) || [];
      // 取最新的图片（按创建时间倒序后的第一个）
      const latestAsset = storyboardAssets[0];
      
      return {
        storyboard,
        imageUrl: latestAsset?.assetUrl,
        assetCount: storyboardAssets.length,
      };
    });
  }, [storyboards, assets]);

  const stats = useMemo(() => {
    const total = storyboards.length;
    const completed = storyboards.filter((sb) => sb.imageStatus === 'done').length;
    const generating = storyboards.filter((sb) => sb.imageStatus === 'generating').length;
    const failed = storyboards.filter((sb) => sb.imageStatus === 'error').length;

    return { total, completed, generating, failed };
  }, [storyboards]);

  if (storyboards.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <p>暂无分镜</p>
          <p className="mt-2 text-sm">请先生成分镜详情</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* 统计信息 */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground">总数</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
            <p className="text-xs text-muted-foreground">已完成</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-blue-600">{stats.generating}</div>
            <p className="text-xs text-muted-foreground">生成中</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-red-600">{stats.failed}</div>
            <p className="text-xs text-muted-foreground">失败</p>
          </CardContent>
        </Card>
      </div>

      {/* 图片列表 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {galleryItems.map((item) => {
          const statusInfo = getStatusInfo(item.storyboard.imageStatus);
          const StatusIcon = statusInfo.icon;

          return (
            <Card key={item.storyboard.id} className="overflow-hidden">
              <CardContent className="p-0">
                {/* 图片区域 */}
                <div className="relative aspect-[4/3] bg-muted">
                  {item.imageUrl ? (
                    item.imageUrl.startsWith('data:') ? (
                      <img
                        src={item.imageUrl}
                        className="w-full h-full object-cover"
                        alt={`分镜 ${item.storyboard.sequence}`}
                      />
                    ) : (
                      <Image
                        alt={`分镜 ${item.storyboard.sequence}`}
                        src={item.imageUrl}
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    )
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <div className="text-center space-y-2">
                        <StatusIcon
                          className={cn(
                            'w-12 h-12 mx-auto',
                            item.storyboard.imageStatus === 'generating' && 'animate-spin',
                          )}
                        />
                        <p className="text-sm text-muted-foreground">{statusInfo.label}</p>
                      </div>
                    </div>
                  )}
                  
                  {/* 状态标签 */}
                  <div className="absolute top-3 left-3">
                    <Badge className={statusInfo.className}>
                      {statusInfo.label}
                    </Badge>
                  </div>

                  {/* 历史版本数量 */}
                  {item.assetCount > 1 && (
                    <div className="absolute top-3 right-3">
                      <Badge variant="secondary">
                        {item.assetCount} 个版本
                      </Badge>
                    </div>
                  )}
                </div>

                {/* 描述区域 */}
                <div className="p-4 space-y-2">
                  <h3 className="font-semibold">分镜 {item.storyboard.sequence}</h3>
                  
                  {item.storyboard.summarySceneDescription && (
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {item.storyboard.summarySceneDescription}
                    </p>
                  )}

                  {item.storyboard.detailSceneDescription && (
                    <p className="text-xs text-muted-foreground line-clamp-3 mt-2 pt-2 border-t">
                      {item.storyboard.detailSceneDescription}
                    </p>
                  )}

                  {item.storyboard.imageErrorMessage && (
                    <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-600">
                      {item.storyboard.imageErrorMessage}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
