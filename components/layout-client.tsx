"use client";

import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
	ArrowLeft,
	RefreshCw,
	Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import StoryboardGallery from "@/components/storyboard-gallery";
import { Card } from "@/components/ui/card";
import type { Storyboard, Asset } from "@/lib/types";
import client from "@/lib/client-request";

interface Story {
	id: string;
	title: string | null;
	styleName: string | null;
	styleDescription: string | null;
	styleKeywords: string | null;
}

interface LayoutClientProps {
	story: Story;
	storyboards: Storyboard[];
	assetsMap: Map<string, Asset[]>;
}

const DEFAULT_IMAGE_WIDTH = 2048;
const DEFAULT_IMAGE_HEIGHT = 2048;

export default function LayoutClient({
	story: initialStory,
	storyboards: initialStoryboards,
	assetsMap: initialAssetsMap,
}: LayoutClientProps) {
	const router = useRouter();

	// 数据状态
	const [storyboards, setStoryboards] = useState(initialStoryboards);
	const [assetsMap, setAssetsMap] = useState(initialAssetsMap);

	// 处理状态
	const [isRefreshing, setIsRefreshing] = useState(false);
	const [isGeneratingAll, setIsGeneratingAll] = useState(false);

	// 刷新数据
	const refreshStoryData = useCallback(
		async (showSuccessToast = true) => {
			setIsRefreshing(true);
			try {
				const storyboardsRes = await client.get(
					`/stories/${initialStory.id}/storyboards`,
				);

				const fetchedStoryboards = storyboardsRes.data.storyboards || [];
				setStoryboards(fetchedStoryboards);

				const sbIds = fetchedStoryboards.map((sb: Storyboard) => sb.id);
				let latestAssetsMap = new Map<string, Asset[]>();
				if (sbIds.length > 0) {
					const assetsRes = await client.get(
						`/stories/${initialStory.id}/assets`,
						{
							params: { storyboardIds: sbIds.join(",") },
						},
					);
					const assetEntries = Object.entries(assetsRes.data.assets || {}).map(
						([key, value]) =>
							[key, (value as Asset[]) ?? []] as [string, Asset[]],
					);
					latestAssetsMap = new Map<string, Asset[]>(assetEntries);
					setAssetsMap(latestAssetsMap);
				} else {
					setAssetsMap(new Map());
				}

				if (showSuccessToast) {
					toast.success("数据已刷新");
				}

				return { storyboards: fetchedStoryboards, assetsMap: latestAssetsMap };
			} catch (error) {
				console.error("Failed to refresh story data:", error);
				toast.error("刷新失败");
				return null;
			} finally {
				setIsRefreshing(false);
			}
		},
		[initialStory.id],
	);

	// 单个分镜生成图片
	const handleGenerateSingle = useCallback(
		async (storyboardId: string) => {
			try {
				const response = await client.post(
					`/stories/${initialStory.id}/storyboards/${storyboardId}/image`,
					{
						regenerate: true,
						width: DEFAULT_IMAGE_WIDTH,
						height: DEFAULT_IMAGE_HEIGHT,
					},
				);

				if (response.data.success) {
					toast.success("图片生成任务已创建");
					setTimeout(() => refreshStoryData(false), 2000);
				}
			} catch (error) {
				console.error("Failed to generate single storyboard image:", error);
				toast.error("生成图片失败");
			}
		},
		[initialStory.id, refreshStoryData],
	);

	// 全部生成
	const handleGenerateAll = useCallback(async () => {
		setIsGeneratingAll(true);
		try {
			const targets = storyboards.filter(
				(sb) => sb.imageStatus === "pending" || sb.imageStatus === "error",
			);

			if (targets.length === 0) {
				toast.info("没有可生成的分镜");
				setIsGeneratingAll(false);
				return;
			}

			const promises = targets.map((sb) =>
				client.post(`/stories/${initialStory.id}/storyboards/${sb.id}/image`, {
					width: DEFAULT_IMAGE_WIDTH,
					height: DEFAULT_IMAGE_HEIGHT,
				}),
			);

			await Promise.all(promises);
			toast.success(`已创建 ${targets.length} 个图片生成任务`);

			setTimeout(() => {
				refreshStoryData(false);
				setIsGeneratingAll(false);
			}, 3000);
		} catch (error) {
			console.error("Failed to generate all storyboard images:", error);
			toast.error("批量生成失败");
			setIsGeneratingAll(false);
		}
	}, [initialStory.id, refreshStoryData, storyboards]);

	return (
		<div className="h-screen flex flex-col">
			{/* Header */}
			<div className="border-b bg-card px-6 py-4 flex items-center justify-between">
				<div className="flex items-center gap-4">
					<Button
						variant="ghost"
						size="sm"
						onClick={() => router.push(`/stories/${initialStory.id}/edit-v2`)}
					>
						<ArrowLeft className="w-4 h-4" />
					</Button>
					<div>
						<h1 className="text-xl font-semibold">绘本排版与图片生成</h1>
						<p className="text-sm text-muted-foreground">
							{initialStory.title || "未命名绘本"}
						</p>
					</div>
				</div>
				<div className="flex items-center gap-2">
					<Button
						variant="ghost"
						size="sm"
						onClick={() => refreshStoryData()}
						disabled={isRefreshing}
					>
						<RefreshCw
							className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`}
						/>
						刷新
					</Button>
				</div>
			</div>

			{/* Main Content */}
			<main className="flex-1 overflow-auto p-6 bg-muted/20">
				{storyboards.length === 0 ? (
					<div className="h-full flex items-center justify-center">
						<Card className="max-w-md p-8 text-center space-y-4">
							<div className="w-12 h-12 mx-auto rounded-full bg-muted flex items-center justify-center">
								<span className="text-2xl">📚</span>
							</div>
							<h3 className="text-lg font-semibold">暂无分镜数据</h3>
							<p className="text-sm text-muted-foreground">
								请先在编辑页面生成分镜详情
							</p>
							<Button
								onClick={() => router.push(`/stories/${initialStory.id}/edit-v2`)}
							>
								返回编辑页面
							</Button>
						</Card>
					</div>
				) : (
					<StoryboardGallery
						storyboards={storyboards}
						assets={assetsMap}
						onGenerateSingle={handleGenerateSingle}
						onGenerateAll={handleGenerateAll}
						isGeneratingAll={isGeneratingAll}
					/>
				)}
			</main>
		</div>
	);
}
