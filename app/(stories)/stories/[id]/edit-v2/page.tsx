import { auth } from "@/app/(auth)/auth";
import { redirect } from "next/navigation";
import EditStoryV2Client from "@/components/edit-story-v2-client";
import { getStoryById } from "@/lib/db/queries";
import { getElementsByStoryId } from "@/lib/db/element-queries";
import { getStoryboardsByStoryId } from "@/lib/db/storyboard-queries";
import { getBatchAssetsByTargets } from "@/lib/db/asset-queries";
import type { StoryFormData } from "@/lib/types";

export default async function EditStoryV2Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const session = await auth();
	const { id } = await params;

	if (!session?.user) {
		redirect("/login");
	}

	const story = await getStoryById(id);

	if (!story) {
		redirect("/stories");
	}

	if (story.userId !== session.user.id) {
		redirect("/stories");
	}

	// 加载关联数据
	const [elements, storyboards] = await Promise.all([
		getElementsByStoryId(id),
		getStoryboardsByStoryId(id),
	]);

	// 加载分镜的资源
	const storyboardIds = storyboards.map((sb) => sb.id);
	const assetsMap = await getBatchAssetsByTargets(storyboardIds, "storyboard");

	// 转换 Prisma JsonValue 类型为组件期望的类型
	const storyData = {
		id: story.id,
		step: story.step,
		isCompleted: story.isCompleted,
		title: story.title,
		brief: story.brief,
		summary: story.summary,
		styleName: story.styleName,
		styleDescription: story.styleDescription,
		styleKeywords: story.styleKeywords,
		elementIds: story.elementIds,
		formData: story.formData as StoryFormData | null,
		category: story.category,
	};

	return (
		<EditStoryV2Client
			story={storyData}
			elements={elements}
			storyboards={storyboards}
			assetsMap={assetsMap}
		/>
	);
}
