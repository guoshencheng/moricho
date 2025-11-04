'use client';

import { useMemo } from 'react';
import Image from 'next/image';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Loader2, XCircle, Clock } from 'lucide-react';
import type { StoryDataStructure } from '@/lib/ai/standard-data-types';
import { extractStoryboardImages, extractStoryboardDetails } from '@/lib/ai/standard-data-types';
import type { StoryboardImageResult } from '@/lib/types';
import { cn } from '@/lib/utils';

interface StoryboardGalleryProps {
  storyData: StoryDataStructure | null;
}

function getStatusInfo(status: StoryboardImageResult['status']) {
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
    case 'not_found':
    case 'expired':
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

export default function StoryboardGallery({ storyData }: StoryboardGalleryProps) {
  const images = useMemo(() => extractStoryboardImages(storyData), [storyData]);
  const details = useMemo(() => extractStoryboardDetails(storyData), [storyData]);

  // 创建映射以便根据 detailId 找到对应的详情
  const detailMap = useMemo(() => {
    return new Map(details.map((detail) => [detail.id, detail]));
  }, [details]);

  // 合并图片和详情信息
  const galleryItems = useMemo(() => {
    return images.map((image) => {
      const detail = detailMap.get(image.detailId);
      return {
        ...image,
        detailDescription: detail?.detailedDescription || '',
      };
    });
  }, [images, detailMap]);

  const stats = useMemo(() => {
    const total = galleryItems.length;
    const completed = galleryItems.filter((item) => item.status === 'done').length;
    const generating = galleryItems.filter((item) => item.status === 'generating').length;
    const failed = galleryItems.filter((item) => 
      item.status === 'error' || item.status === 'not_found' || item.status === 'expired'
    ).length;

    return { total, completed, generating, failed };
  }, [galleryItems]);

  if (galleryItems.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <p>暂无绘本图片</p>
          <p className="mt-2 text-sm">请先生成分镜详情，然后点击&ldquo;生成图片&rdquo;按钮</p>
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
        {galleryItems.map((item, index) => {
          const statusInfo = getStatusInfo(item.status);
          const StatusIcon = statusInfo.icon;
          const imageUrl = item.imageUrls?.[0] || item.base64List?.[0];

          return (
            <Card key={item.detailId} className="overflow-hidden">
              <CardContent className="p-0">
                {/* 图片区域 */}
                <div className="relative aspect-[4/3] bg-muted">
                  {imageUrl ? (
                    imageUrl.startsWith('data:') ? (
                      <img
                        src={imageUrl}
                        className="w-full h-full object-cover"
                        alt="分镜图片"
                      />
                    ) : (
                      <Image
                        alt="分镜图片"
                        src={imageUrl}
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
                            item.status === 'generating' && 'animate-spin',
                          )}
                        />
                        <p className="text-sm text-muted-foreground">{statusInfo.label}</p>
                      </div>
                    </div>
                  )}
                  
                  {/* 状态标签 */}
                  <div className="absolute top-3 left-3">
                    <Badge variant="secondary" className={cn('shadow-sm', statusInfo.className)}>
                      <StatusIcon className={cn(
                        'w-3 h-3 mr-1',
                        item.status === 'generating' && 'animate-spin',
                      )} />
                      {statusInfo.label}
                    </Badge>
                  </div>

                  {/* 序号 */}
                  <div className="absolute top-3 right-3">
                    <Badge variant="secondary" className="shadow-sm">
                      #{index + 1}
                    </Badge>
                  </div>
                </div>

                {/* 信息区域 */}
                <div className="p-4 space-y-2">
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {item.detailDescription || item.prompt}
                  </p>
                  
                  {/* 错误信息 */}
                  {item.errorMessage && (
                    <p className="text-xs text-red-500 line-clamp-1">
                      {item.errorMessage}
                    </p>
                  )}

                  {/* 元数据 */}
                  {item.timeElapsed && (
                    <p className="text-xs text-muted-foreground">
                      耗时: {item.timeElapsed}
                    </p>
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

