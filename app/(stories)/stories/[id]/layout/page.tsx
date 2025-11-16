import { auth } from "@/app/(auth)/auth";
import { redirect } from "next/navigation";
import LayoutClient from "@/components/layout-client";
import { getStoryById } from "@/lib/db/queries";
import { getStoryboardsByStoryId } from "@/lib/db/storyboard-queries";
import { getBatchAssetsByTargets } from "@/lib/db/asset-queries";

export default async function LayoutPage({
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

	// 加载分镜数据
	const storyboards = await getStoryboardsByStoryId(id);

	// 加载分镜的资源
	const storyboardIds = storyboards.map((sb) => sb.id);
	const assetsMap = await getBatchAssetsByTargets(storyboardIds, "storyboard");

	return (
		<LayoutClient
			story={story}
			storyboards={storyboards}
			assetsMap={assetsMap}
		/>
	);
}
