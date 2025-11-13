'use client';

import { useMemo, useState, useRef, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Loader2, XCircle, Clock, Image as ImageIcon, RefreshCw } from 'lucide-react';
import type { Storyboard, Asset, ImageStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

interface StoryboardGalleryProps {
  storyboards: Storyboard[];
  assets: Map<string, Asset[]>; // key: storyboardId, value: Asset[]
  onGenerateSingle?: (storyboardId: string) => Promise<void>;
  onGenerateAll?: () => Promise<void>;
  isGeneratingAll?: boolean;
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

/**
 * 使用 canvas 绘制分镜图和旁白
 * 布局：上部分为分镜图，下部分为旁白文字
 */
function drawStoryboardWithNarration(
  canvas: HTMLCanvasElement,
  imageUrl: string,
  narration: string | null,
  width: number,
  height: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('无法获取 canvas 上下文'));
      return;
    }

    // 设置 canvas 尺寸
    canvas.width = width;
    canvas.height = height;

    // 旁白区域高度（固定比例，约为总高度的15%）
    const narrationHeight = Math.floor(height * 0.15);
    const imageHeight = height - narrationHeight;

    // 加载图片
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    
    img.onload = () => {
      // 清空画布
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);

      // 绘制分镜图（上部分）
      const imageAspectRatio = img.width / img.height;
      const canvasImageWidth = width;
      const canvasImageHeight = canvasImageWidth / imageAspectRatio;
      
      let drawX = 0;
      let drawY = 0;
      let drawWidth = canvasImageWidth;
      let drawHeight = canvasImageHeight;

      // 如果图片高度超过可用区域，按高度缩放
      if (canvasImageHeight > imageHeight) {
        drawHeight = imageHeight;
        drawWidth = drawHeight * imageAspectRatio;
        drawX = (width - drawWidth) / 2;
      } else {
        // 如果图片宽度超过画布，按宽度缩放
        if (drawWidth > width) {
          drawWidth = width;
          drawHeight = drawWidth / imageAspectRatio;
        }
        drawX = (width - drawWidth) / 2;
        drawY = (imageHeight - drawHeight) / 2;
      }

      ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);

      // 绘制旁白文字（下部分）
      if (narration) {
        const narrationY = imageHeight;
        const padding = 16;
        
        // 绘制背景
        ctx.fillStyle = '#f8f9fa';
        ctx.fillRect(0, narrationY, width, narrationHeight);

        // 绘制文字
        ctx.fillStyle = '#1f2937';
        ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // 文字垂直居中
        const textY = narrationY + narrationHeight / 2;
        ctx.fillText(narration, width / 2, textY);
      }

      resolve();
    };

    img.onerror = () => {
      reject(new Error('图片加载失败'));
    };

    img.src = imageUrl;
  });
}

/**
 * 分镜图片组件（带旁白）
 */
function StoryboardImageWithNarration({
  imageUrl,
  narration,
  alt,
  className,
}: {
  imageUrl: string;
  narration: string | null;
  alt: string;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !imageUrl) return;

    const canvas = canvasRef.current;
    const container = canvas.parentElement;
    if (!container) return;

    const draw = () => {
      // 获取容器尺寸
      const rect = container.getBoundingClientRect();
      const width = rect.width || 300; // 默认宽度
      const height = rect.height || 400; // 默认高度

      if (width === 0 || height === 0) return; // 如果尺寸为0，跳过绘制

      setIsLoading(true);
      setError(null);

      drawStoryboardWithNarration(canvas, imageUrl, narration, width, height)
        .then(() => {
          setIsLoading(false);
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : '绘制失败');
          setIsLoading(false);
        });
    };

    // 初始绘制
    draw();

    // 监听容器尺寸变化
    const resizeObserver = new ResizeObserver(() => {
      draw();
    });

    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
    };
  }, [imageUrl, narration]);

  if (error) {
    return (
      <div className={cn('w-full h-full flex items-center justify-center bg-muted', className)}>
        <p className="text-sm text-muted-foreground">{error}</p>
      </div>
    );
  }

  return (
    <div className={cn('relative w-full h-full', className)}>
      <canvas
        ref={canvasRef}
        className="w-full h-full"
        style={{ display: isLoading ? 'none' : 'block' }}
      />
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      )}
    </div>
  );
}

export default function StoryboardGallery({ 
  storyboards, 
  assets, 
  onGenerateSingle,
  onGenerateAll,
  isGeneratingAll = false,
}: StoryboardGalleryProps) {
  const [generatingIds, setGeneratingIds] = useState<Set<string>>(new Set());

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
    const pending = storyboards.filter((sb) => sb.imageStatus === 'pending').length;

    return { total, completed, generating, failed, pending };
  }, [storyboards]);

  const hasPending = stats.pending > 0;
  const showBatchButton = Boolean(onGenerateAll && storyboards.length > 0);
  const batchButtonLabel = hasPending
    ? `全部生成 (${stats.pending} 个待生成)`
    : '全部重新生成';
  const BatchIcon = hasPending ? ImageIcon : RefreshCw;

  const handleGenerateSingle = async (storyboardId: string) => {
    if (!onGenerateSingle) return;
    
    setGeneratingIds(prev => new Set(prev).add(storyboardId));
    try {
      await onGenerateSingle(storyboardId);
    } finally {
      setGeneratingIds(prev => {
        const next = new Set(prev);
        next.delete(storyboardId);
        return next;
      });
    }
  };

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
      {/* 顶部操作栏 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">分镜图片</h2>
          <p className="text-sm text-muted-foreground mt-1">
            为每个分镜生成插画图片
          </p>
        </div>
        {showBatchButton && (
          <Button size="lg" onClick={onGenerateAll} disabled={isGeneratingAll}>
            {isGeneratingAll ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                生成中...
              </>
            ) : (
              <>
                <BatchIcon className="w-4 h-4 mr-2" />
                {batchButtonLabel}
              </>
            )}
          </Button>
        )}
      </div>

      {/* 统计信息 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {galleryItems.map((item) => {
          const statusInfo = getStatusInfo(item.storyboard.imageStatus);
          const StatusIcon = statusInfo.icon;

          return (
            <Card key={item.storyboard.id} className="overflow-hidden">
              <CardContent className="p-0">
                {/* 图片区域 */}
                <div className="relative aspect-[3/4] bg-muted">
                  {item.imageUrl ? (
                    <StoryboardImageWithNarration
                      imageUrl={item.imageUrl}
                      narration={item.storyboard.narration}
                      alt={`分镜 ${item.storyboard.sequence}`}
                      className="w-full h-full"
                    />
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

                  {/* 操作按钮 */}
                  {onGenerateSingle && (
                    <div className="mt-4 pt-4 border-t">
                      {item.storyboard.imageStatus === 'pending' && (
                        <Button
                          size="sm"
                          className="w-full"
                          onClick={() => handleGenerateSingle(item.storyboard.id)}
                          disabled={generatingIds.has(item.storyboard.id)}
                        >
                          {generatingIds.has(item.storyboard.id) ? (
                            <>
                              <Loader2 className="w-3 h-3 mr-2 animate-spin" />
                              生成中...
                            </>
                          ) : (
                            <>
                              <ImageIcon className="w-3 h-3 mr-2" />
                              生成图片
                            </>
                          )}
                        </Button>
                      )}
                      {item.storyboard.imageStatus === 'generating' && (
                        <Button
                          size="sm"
                          className="w-full"
                          disabled
                        >
                          <Loader2 className="w-3 h-3 mr-2 animate-spin" />
                          生成中...
                        </Button>
                      )}
                      {item.storyboard.imageStatus === 'done' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full"
                          onClick={() => handleGenerateSingle(item.storyboard.id)}
                          disabled={generatingIds.has(item.storyboard.id)}
                        >
                          {generatingIds.has(item.storyboard.id) ? (
                            <>
                              <Loader2 className="w-3 h-3 mr-2 animate-spin" />
                              重新生成中...
                            </>
                          ) : (
                            <>
                              <RefreshCw className="w-3 h-3 mr-2" />
                              重新生成
                            </>
                          )}
                        </Button>
                      )}
                      {item.storyboard.imageStatus === 'error' && (
                        <Button
                          size="sm"
                          variant="destructive"
                          className="w-full"
                          onClick={() => handleGenerateSingle(item.storyboard.id)}
                          disabled={generatingIds.has(item.storyboard.id)}
                        >
                          {generatingIds.has(item.storyboard.id) ? (
                            <>
                              <Loader2 className="w-3 h-3 mr-2 animate-spin" />
                              重试中...
                            </>
                          ) : (
                            <>
                              <RefreshCw className="w-3 h-3 mr-2" />
                              重试
                            </>
                          )}
                        </Button>
                      )}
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
