# 数据库重构迁移总结

## 概述

本次重构将原本存储在 `storyData` JSON 字段中的所有数据拆分到了独立的表中，大幅提升了数据库查询效率和可维护性。

## 数据库变更

### 新增表

1. **Element 表** (`moricho_element`)
   - 存储元素信息（人物/物品/场景）
   - 字段：id, storyId, type, name, description, sequence
   - 索引：storyId, (storyId + type), (storyId + sequence)

2. **Storyboard 表** (`moricho_storyboard`)
   - 存储分镜信息（概要 + 详情）
   - 字段：id, storyId, sequence, summary*, detail*, imageStatus, imageErrorMessage
   - 索引：storyId, (storyId + sequence), imageStatus
   - 唯一约束：(storyId + sequence)

3. **Asset 表** (`moricho_asset`)
   - 存储资源URL（图片等）
   - 字段：id, targetId, targetType, assetUrl, metadata
   - 索引：(targetType + targetId), targetId, createdAt

### 修改表

**Story 表** (`moricho_story`)
- 新增字段：
  - `summary` (TEXT): 故事概要
  - `styleName` (TEXT): 绘本风格名称
  - `styleDescription` (TEXT): 风格描述
  - `styleKeywords` (TEXT): 风格关键词
- 保留字段：
  - `storyData` (TEXT): 标记为 @deprecated，保留但不再使用

## 代码变更

### 数据访问层（lib/db）

**新增文件：**
- `element-queries.ts`: Element 表的 CRUD 操作
- `storyboard-queries.ts`: Storyboard 表的 CRUD 操作
- `asset-queries.ts`: Asset 表的 CRUD 操作

**修改文件：**
- `queries.ts`: 
  - 更新 Story 类型定义
  - 添加 `updateStorySummary()` 和 `updateStoryStyle()` 辅助函数
  - 完善 `deleteStory()` 级联删除逻辑

### 类型定义（lib/types.ts）

**新增类型：**
- `Element`: 元素接口
- `Storyboard`: 分镜接口
- `Asset`: 资源接口
- `StoryWithRelations`: 包含关联数据的故事接口
- `ElementType`: 元素类型枚举
- `ImageStatus`: 图片生成状态枚举
- `AssetTargetType`: 资源目标类型枚举

**废弃类型：**
- `Character`, `KeyItem`, `SceneFeature`: 使用 `Element` (type='character'/'item'/'scene')
- `StoryboardSummary`, `StoryboardDetail`: 使用 `Storyboard`
- `StoryboardImageResult`: 使用 `Asset`
- `StepTwoData`, `StoryData`: 使用 `StoryWithRelations`

### AI 工具（lib/ai/tools.ts）

**重写工具：**
1. `updateStorySummaryTool`: 直接更新 Story 表字段
2. `updateStoryElementsTool`: 批量创建 Element 和 Storyboard 记录
3. `updateStoryboardDetailsTool`: 批量更新 Storyboard 详情字段
4. `updateStoryStyleTool`: 更新 Story 表的风格字段

**移除依赖：**
- 不再依赖 `standard-data-types.ts` 的转换函数
- 不再操作 `storyData` JSON 字段

### 提示词构建（lib/ai/prompt-builder.ts）

**重写逻辑：**
- 输入参数从 `StoryDataStructure` 改为 `{ summary, elements, storyboards }`
- 新增 `formatElements()` 和 `formatStoryboardSummaries()` 函数
- 移除对标准化数据格式的依赖

### API 路由

**修改的文件：**
1. `app/api/story/chat/route.ts`:
   - 从新表读取数据构建上下文
   - 移除 `storyData` 解析逻辑

2. `app/api/stories/[id]/style/route.ts`:
   - 直接调用 `updateStoryStyle()`
   - 移除 `storyData` 相关逻辑

3. `app/api/stories/[id]/images/route.ts`:
   - 从 Storyboard 表读取分镜列表
   - 从 Story 表读取风格信息
   - 从 Asset 表读取已生成的图片
   - Task params 包含 `storyboardId`（替代 detailId/summaryId）

### 队列系统（lib/queue）

**修改文件：**
- `handlers/image-generation.ts`:
  - Task params 包含 `storyboardId`
  - 成功后创建 Asset 记录
  - 更新 Storyboard.imageStatus
  - 移除对 storyData 的同步

**删除文件：**
- `sync.ts`: 不再需要同步逻辑

## 数据流变更

### 旧流程（使用 storyData JSON）
```
AI 工具 → 转换为标准化格式 → mergeStoryData → 更新 storyData JSON
图片生成 → Task → syncJobResultsToStoryData → 更新 storyData JSON
```

### 新流程（使用独立表）
```
AI 工具 → 直接写入 Element/Storyboard/Story 表
图片生成 → Task → 创建 Asset 记录 + 更新 Storyboard.imageStatus
```

## 优势

1. **查询效率**：不需要解析大JSON，可以使用索引快速查询
2. **数据一致性**：通过数据库约束保证数据完整性
3. **可扩展性**：添加新字段不影响现有结构
4. **可维护性**：代码更清晰，逻辑更直观
5. **历史记录**：Asset 表支持多次生成的历史记录（通过 targetId 查询）

## 待完成工作

### 前端组件更新（阶段7-8）
以下组件需要更新以使用新的数据结构：
- `components/data-panel.tsx`: 显示 Element 和 Storyboard 数据
- `components/storyboard-gallery.tsx`: 从新表读取分镜和图片
- `components/edit-story-client.tsx`: 调用新的数据结构
- `app/(stories)/stories/[id]/edit/page.tsx`: 从新表加载数据

### 清理工作（阶段9）
- 删除或标记 `lib/ai/standard-data-types.ts` 为废弃
- 删除或更新 `lib/ai/STANDARD_DATA_FORMAT.md`
- 更新 `MIGRATION_GUIDE.md`

## 注意事项

1. **不兼容旧数据**：新代码不读取 `storyData` 字段，旧数据需要手动迁移
2. **逻辑关联**：所有表间关联都是逻辑关联（通过 ID），没有外键约束
3. **级联删除**：需要在应用层手动处理级联删除
4. **前端兼容性**：前端组件需要更新才能正常工作

## 测试清单

- [ ] 创建新故事 → 生成概要
- [ ] 第二步生成元素和分镜概要
- [ ] 第三步生成分镜详情
- [ ] 设置绘本风格
- [ ] 触发图片生成
- [ ] 查看生成历史（多次生成的 Asset 记录）
- [ ] 编辑页面正确显示所有数据
- [ ] 删除故事时级联删除相关数据

## 回滚方案

如果需要回滚，可以：
1. 恢复 Git 提交到重构前的版本
2. 运行 `pnpm prisma db push --force-reset` 恢复数据库结构
3. 注意：已创建的新表数据会丢失

## 贡献者

- AI Assistant (Claude Sonnet 4.5)
- 执行时间：2025-01-04

---

**重要提示**：在部署到生产环境前，请务必在开发环境充分测试所有功能！

