# 数据库迁移指南

## 概述

本指南说明如何将数据库更新为新的标准化数据格式。

## 数据库变更

### 新增字段

在 `Story` 表中新增了以下字段：

```sql
ALTER TABLE moricho_story ADD COLUMN title TEXT;
ALTER TABLE moricho_story ADD COLUMN brief TEXT;
ALTER TABLE moricho_story ADD COLUMN story_data TEXT;
```

## 执行迁移

### 1. 创建迁移文件

```bash
cd /Users/guoshencheng/Documents/work/ai-projects/moricho
pnpm prisma migrate dev --name add_standard_data_fields
```

### 2. 应用迁移

迁移会自动添加新字段。如果已有数据库，迁移不会影响现有数据。

```bash
pnpm prisma migrate deploy
```

### 3. 生成Prisma客户端

```bash
pnpm prisma generate
```

## 数据迁移（如有现有数据）

如果你有现有的故事数据，可以运行迁移脚本将数据转换为新格式。

**注意**: 迁移后旧数据将被清除，请确保备份！

### 创建迁移脚本

创建文件 `scripts/migrate-story-data.ts`:

```typescript
import { prisma } from '../lib/db/prisma';
import {
  convertSummaryToStandard,
  convertElementsToStandard,
  convertDetailsToStandard,
  type StoryDataStructure
} from '../lib/ai/standard-data-types';

async function migrateStoryData() {
  console.log('开始迁移故事数据...');
  
  // 获取所有故事
  const stories = await prisma.story.findMany();
  
  let migratedCount = 0;
  let errorCount = 0;
  
  for (const story of stories) {
    try {
      const storyData: StoryDataStructure = {};
      let title: string | null = null;
      let brief: string | null = null;
      
      // 迁移第一步数据
      if (story.storySummary) {
        try {
          const summaryData = JSON.parse(story.storySummary);
          title = summaryData.title || null;
          brief = summaryData.brief || null;
          const summary = summaryData.summary || story.storySummary;
          storyData.summary = convertSummaryToStandard(summary);
        } catch (e) {
          // 如果不是JSON，直接作为summary使用
          storyData.summary = convertSummaryToStandard(story.storySummary);
        }
      }
      
      // 迁移第二步数据
      if (story.elementsJson) {
        try {
          const elementsData = JSON.parse(story.elementsJson);
          storyData.elements = convertElementsToStandard(elementsData);
        } catch (e) {
          console.error(`故事 ${story.id} 的元素数据解析失败:`, e);
        }
      }
      
      // 迁移第三步数据
      if (story.detailsJson) {
        try {
          const detailsData = JSON.parse(story.detailsJson);
          if (detailsData.details) {
            storyData.details = convertDetailsToStandard(detailsData.details);
          }
        } catch (e) {
          console.error(`故事 ${story.id} 的详情数据解析失败:`, e);
        }
      }
      
      // 只有当有数据时才更新
      if (Object.keys(storyData).length > 0 || title || brief) {
        await prisma.story.update({
          where: { id: story.id },
          data: {
            title,
            brief,
            storyData: Object.keys(storyData).length > 0 
              ? JSON.stringify(storyData) 
              : null
          }
        });
        migratedCount++;
        console.log(`✓ 已迁移故事 ${story.id}`);
      }
    } catch (error) {
      errorCount++;
      console.error(`✗ 迁移故事 ${story.id} 失败:`, error);
    }
  }
  
  console.log(`\n迁移完成！`);
  console.log(`成功: ${migratedCount}`);
  console.log(`失败: ${errorCount}`);
  console.log(`总计: ${stories.length}`);
}

migrateStoryData()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```

### 运行迁移脚本

```bash
pnpm tsx scripts/migrate-story-data.ts
```

## 验证迁移

### 1. 检查数据库

```bash
pnpm prisma studio
```

在Prisma Studio中检查：
- `title` 和 `brief` 字段是否已填充
- `storyData` 字段是否包含标准化的JSON数据

### 2. 验证数据格式

创建验证脚本 `scripts/verify-story-data.ts`:

```typescript
import { prisma } from '../lib/db/prisma';
import type { StoryDataStructure } from '../lib/ai/standard-data-types';

async function verifyStoryData() {
  const stories = await prisma.story.findMany({
    where: {
      storyData: { not: null }
    }
  });
  
  let validCount = 0;
  let invalidCount = 0;
  
  for (const story of stories) {
    try {
      if (story.storyData) {
        const data: StoryDataStructure = JSON.parse(story.storyData);
        
        // 验证结构
        if (data.summary && typeof data.summary === 'object') {
          console.log(`✓ 故事 ${story.id} 的数据格式正确`);
          validCount++;
        } else {
          console.log(`✗ 故事 ${story.id} 的数据格式异常`);
          invalidCount++;
        }
      }
    } catch (error) {
      console.error(`✗ 故事 ${story.id} 的数据解析失败:`, error);
      invalidCount++;
    }
  }
  
  console.log(`\n验证完成！`);
  console.log(`有效: ${validCount}`);
  console.log(`无效: ${invalidCount}`);
}

verifyStoryData()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```

运行验证：

```bash
pnpm tsx scripts/verify-story-data.ts
```

## 清理旧字段（迁移后）

迁移完成后，如果有旧字段需要清理：

```sql
-- 删除旧字段列（如果存在）
ALTER TABLE moricho_story DROP COLUMN IF EXISTS storySummary;
ALTER TABLE moricho_story DROP COLUMN IF EXISTS elementsJson;
ALTER TABLE moricho_story DROP COLUMN IF EXISTS detailsJson;
```

或者通过Prisma迁移：

```bash
pnpm prisma migrate dev --name remove_old_story_fields
```

## 常见问题

### Q: 迁移会影响现有功能吗？

A: 是的。新的数据结构不兼容旧格式，请确保：
- 已更新所有使用旧字段的代码
- 前端代码已适配新的storyData格式
- 在测试环境充分验证

### Q: 如何处理迁移过程中的错误？

A: 迁移脚本会记录错误但继续处理其他数据。查看日志确定失败原因。

### Q: 可以逐步迁移吗？

A: 不建议。新旧格式不兼容，建议一次性完成迁移。

## 测试建议

1. **先在开发环境测试**: 完整测试迁移流程
2. **备份生产数据**: 在生产环境执行前备份数据库
3. **小批量测试**: 先迁移少量数据验证
4. **监控性能**: 关注大JSON字段对查询性能的影响
5. **准备回滚**: 保持回滚能力直到完全验证

## 后续步骤

1. 执行数据库迁移
2. 运行迁移脚本（如有现有数据）
3. 验证数据格式
4. 更新前端代码以读取新格式
5. 测试所有功能
6. 部署到生产环境
