# AI SDK 工具使用说明

本文档描述了moricho项目中实现的3个AI SDK工具，用于更新故事数据。

## 工具概述

### 1. updateStorySummary - 更新故事摘要

**用途**: 更新故事的标题、简述和详细概要

**参数**:
- `storyId` (string): 故事的唯一标识符
- `title` (string): 故事标题
- `brief` (string): 故事简述，一句话概括故事主题
- `summary` (string): 故事详细概要，包括背景、角色、情节、主题等

**返回值**:
```typescript
{
  success: boolean;
  message: string;
  data?: {
    title: string;
    brief: string;
    summary: string;
  };
  error?: string;
}
```

**使用场景**: 
- 在 `chatType === 'summary'` 时自动激活
- AI根据用户输入生成故事概要后调用此工具保存数据

### 2. updateStoryElements - 更新故事核心元素

**用途**: 更新故事的核心元素和初步分镜信息

**参数**:
- `storyId` (string): 故事的唯一标识符
- `characters` (array): 关键人物列表
  - `id`: 角色唯一标识符
  - `name`: 角色姓名
  - `appearance`: 外貌描述
  - `clothing`: 衣物描述
  - `personality`: 性格特征
- `keyItems` (array): 关键物品列表
  - `id`: 物品唯一标识符
  - `name`: 物品名称
  - `description`: 物品描述
  - `features`: 物品特征
- `sceneFeatures` (array): 场景特征列表
  - `id`: 场景唯一标识符
  - `name`: 场景名称
  - `environment`: 环境描述
  - `time`: 时间（白天/夜晚等）
  - `atmosphere`: 氛围
- `storyboardSummaries` (array): 分镜概要列表
  - `id`: 分镜唯一标识符
  - `sequence`: 分镜序号（从1开始）
  - `sceneDescription`: 场景描述
  - `dialogue`: 对话内容（可选）

**返回值**:
```typescript
{
  success: boolean;
  message: string;
  data?: {
    charactersCount: number;
    keyItemsCount: number;
    sceneFeaturesCount: number;
    storyboardSummariesCount: number;
  };
  error?: string;
}
```

**使用场景**: 
- 在 `chatType === 'elements'` 时自动激活
- AI生成核心元素后调用此工具保存数据
- 同时将故事步骤更新为第二步

### 3. updateStoryboardDetails - 更新故事分镜详情

**用途**: 更新故事的分镜详情列表

**参数**:
- `storyId` (string): 故事的唯一标识符
- `details` (array): 分镜详情列表
  - `id`: 分镜详情唯一标识符
  - `summaryId`: 关联的分镜概要ID
  - `detailedDescription`: 详细的场景描述
  - `cameraAngle`: 镜头角度
  - `characterActions`: 人物动作和表情
  - `visualElements`: 视觉元素（光线、色调、构图等）

**返回值**:
```typescript
{
  success: boolean;
  message: string;
  data?: {
    detailsCount: number;
  };
  error?: string;
}
```

**使用场景**: 
- 在 `chatType === 'details'` 时自动激活
- AI生成分镜详情后调用此工具保存数据
- 同时将故事步骤更新为第三步，并标记故事为已完成

## 工作流程

1. **用户发起对话**: 在聊天界面输入提示词或问题
2. **API路由处理**: `/api/story/chat` 根据 `chatType` 选择对应的工具
3. **AI处理**: 
   - AI根据系统提示词和用户输入生成内容
   - AI自动调用相应的工具保存数据到数据库
4. **流式返回**: 生成的内容以流式方式返回给前端
5. **数据持久化**: 工具执行成功后，数据已保存到数据库

## 技术实现

### 工具定义
使用 Vercel AI SDK 的 `tool()` helper函数定义工具：

```typescript
import { tool } from 'ai';
import { z } from 'zod';

export const updateStorySummaryTool = tool({
  description: '更新故事的摘要信息',
  inputSchema: z.object({
    // Zod schema 定义参数
  }),
  execute: async ({ params }) => {
    // 执行逻辑
  },
});
```

### 工具集成
在 `/app/api/story/chat/route.ts` 中：

```typescript
// 根据chatType选择工具
let tools = {};
if (chatType === 'summary') {
  tools = { updateStorySummary: updateStorySummaryTool };
} else if (chatType === 'elements') {
  tools = { updateStoryElements: updateStoryElementsTool };
} else if (chatType === 'details') {
  tools = { updateStoryboardDetails: updateStoryboardDetailsTool };
}

// 传递给streamText
const result = streamText({
  model: myProvider.languageModel(getModelName()),
  system: prompt,
  messages,
  tools,
  // ...
});
```

## 数据存储

所有工具将数据以JSON格式存储到PostgreSQL数据库：

- **故事摘要**: 存储在 `Story.storySummary` 字段
- **核心元素**: 存储在 `Story.elementsJson` 字段
- **分镜详情**: 存储在 `Story.detailsJson` 字段

## 注意事项

1. **storyId传递**: AI需要知道当前故事的ID，通过系统提示词传递
2. **错误处理**: 所有工具都包含try-catch错误处理，返回明确的错误信息
3. **类型安全**: 使用Zod schema确保参数验证
4. **步骤管理**: 工具2和工具3会自动更新故事的步骤状态

## 示例

### 示例1: 更新故事摘要

AI会根据用户输入生成故事概要，然后调用：

```typescript
updateStorySummary({
  storyId: "abc-123",
  title: "小兔子的森林冒险",
  brief: "一只勇敢的小兔子在森林中探险的故事",
  summary: "在一个阳光明媚的早晨，小兔子贝贝决定独自去森林探险..."
})
```

### 示例2: 更新核心元素

```typescript
updateStoryElements({
  storyId: "abc-123",
  characters: [
    {
      id: "char-1",
      name: "贝贝",
      appearance: "白色毛发，红宝石般的眼睛",
      clothing: "蓝色背心，红色围巾",
      personality: "勇敢、好奇、善良"
    }
  ],
  keyItems: [
    {
      id: "item-1",
      name: "魔法胡萝卜",
      description: "闪着金光的神奇胡萝卜",
      features: "可以照亮黑暗"
    }
  ],
  // ... 更多数据
})
```

## 调试

查看工具调用日志：
- 服务端日志会显示工具执行的成功/失败信息
- 前端可以通过AI返回的消息查看工具调用结果
