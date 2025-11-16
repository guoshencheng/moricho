"use client";

import { useState } from "react";
import {
	getAllCategories,
	getCategoryByType,
	type PictureBookCategoryType,
} from "@/lib/picture-book-categories";
import { Button } from "@/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface CategoryFormProps {
	initialCategory?: PictureBookCategoryType | null;
	initialFormData?: Record<string, string | null> | null;
	onSubmit: (data: {
		category: PictureBookCategoryType;
		formData: Record<string, string>;
	}) => Promise<void>;
	isSubmitting?: boolean;
}

export function CategoryForm({
	initialCategory,
	initialFormData,
	onSubmit,
	isSubmitting: externalIsSubmitting,
}: CategoryFormProps) {
	const [selectedCategory, setSelectedCategory] =
		useState<PictureBookCategoryType | null>(initialCategory || null);
	const [formData, setFormData] = useState<Record<string, string>>(
		initialFormData
			? Object.fromEntries(
					Object.entries(initialFormData).filter(
						([_, v]) => v !== null,
					) as [string, string][],
			  )
			: {},
	);
	const [internalIsSubmitting, setInternalIsSubmitting] = useState(false);

	const isSubmitting = externalIsSubmitting ?? internalIsSubmitting;

	const categories = getAllCategories();
	const categoryConfig = selectedCategory
		? getCategoryByType(selectedCategory)
		: null;

	const handleCategoryChange = (value: string) => {
		setSelectedCategory(value as PictureBookCategoryType);
		setFormData({}); // 重置表单数据
	};

	const handleFieldChange = (key: string, value: string) => {
		setFormData((prev) => ({ ...prev, [key]: value }));
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		if (!selectedCategory || !categoryConfig) {
			return;
		}

		// 验证必填字段
		const requiredFields = categoryConfig.requiredFields.filter(
			(f) => f.required,
		);
		const missingFields = requiredFields.filter((f) => !formData[f.key]);

		if (missingFields.length > 0) {
			alert(
				`请填写必填字段：${missingFields.map((f) => f.label).join("、")}`,
			);
			return;
		}

		setInternalIsSubmitting(true);
		try {
			await onSubmit({
				category: selectedCategory,
				formData,
			});
		} catch (error) {
			console.error("Failed to submit form:", error);
			alert("提交失败，请重试");
		} finally {
			setInternalIsSubmitting(false);
		}
	};

	return (
		<div className="space-y-6">
			<form onSubmit={handleSubmit} className="space-y-6">
						{/* 分类选择 */}
						<div className="space-y-2">
							<div className="text-sm font-medium">
								绘本分类 <span className="text-red-500">*</span>
							</div>
							<Select
								value={selectedCategory || ""}
								onValueChange={handleCategoryChange}
							>
								<SelectTrigger>
									<SelectValue placeholder="请选择绘本分类" />
								</SelectTrigger>
								<SelectContent>
									{categories.map((cat) => (
										<SelectItem key={cat.value} value={cat.value}>
											{cat.label}{" "}
											{cat.isStoryBased ? "(故事类)" : "(非故事类)"}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>

						{/* 分类描述 */}
						{categoryConfig && (
							<div className="bg-muted p-4 rounded-lg space-y-3">
								<p className="text-sm text-muted-foreground">
									{categoryConfig.description}
								</p>
								<div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
									<div>
										<h4 className="font-medium mb-2">
											{categoryConfig.contentGuide.title}
										</h4>
										<ul className="list-disc list-inside space-y-1 text-muted-foreground">
											{categoryConfig.contentGuide.items.map((item) => (
												<li key={item}>{item}</li>
											))}
										</ul>
									</div>
									<div>
										<h4 className="font-medium mb-2">
											{categoryConfig.storyboardGuide.title}
										</h4>
										<ul className="list-disc list-inside space-y-1 text-muted-foreground">
											{categoryConfig.storyboardGuide.items.map((item) => (
												<li key={item}>{item}</li>
											))}
										</ul>
									</div>
								</div>
							</div>
						)}

						{/* 动态表单字段 */}
						{categoryConfig && (
							<div className="space-y-4">
								<h3 className="text-lg font-medium">创作要求</h3>
								{categoryConfig.requiredFields.map((field) => (
									<div key={field.key} className="space-y-2">
										<div className="text-sm font-medium">
											{field.label}
											{field.required && (
												<span className="text-red-500 ml-1">*</span>
											)}
										</div>

										{field.type === "select" && field.options ? (
											<Select
												value={formData[field.key] || ""}
												onValueChange={(value) =>
													handleFieldChange(field.key, value)
												}
											>
												<SelectTrigger>
													<SelectValue placeholder={field.placeholder || "请选择"} />
												</SelectTrigger>
												<SelectContent>
													{field.options.map((opt) => (
														<SelectItem key={opt.value} value={opt.value}>
															{opt.label}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
										) : field.type === "textarea" ? (
											<Textarea
												value={formData[field.key] || ""}
												onChange={(e) =>
													handleFieldChange(field.key, e.target.value)
												}
												placeholder={field.placeholder}
												rows={4}
											/>
										) : (
											<Input
												type="text"
												value={formData[field.key] || ""}
												onChange={(e) =>
													handleFieldChange(field.key, e.target.value)
												}
												placeholder={field.placeholder}
											/>
										)}
									</div>
								))}
							</div>
						)}

						{/* 提交按钮 */}
						<div className="flex justify-end">
							<Button type="submit" disabled={!selectedCategory || isSubmitting}>
								{isSubmitting ? "提交中..." : "继续下一步"}
							</Button>
						</div>
					</form>
				</div>
			);
		}
