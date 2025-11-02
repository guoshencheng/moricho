# AI SDK 工具使用说明

本文档描述了moricho项目中实现的3个AI SDK工具，用于更新故事数据。

## 架构说明

从v2.0开始，故事生成的三个阶段（故事概要、核心元素、分镜详情）已经融合为一个统一的 agent。这个 agent：

- **统一会话**: 所有消息都存储在单一会话中（`chatType='story'`），不再按阶段分片
- **智能判断**: Agent 会根据用户意图和当前页面步骤（`stepType`）自主判断要执行的操作
- **全工具暴露**: 三个工具始终可用，agent 会根据情况选择合适的工具调用
- **上下文感知**: Agent 能够感知当前步骤信息，并访问已有数据保持一致性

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
- Agent 根据用户意图和当前步骤（`stepType='summary'`）判断需要生成故事概要时调用
- AI根据用户输入生成故事概要后调用此工具保存数据
- 调用成功后，agent 会返回简要确认，不重复完整内容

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
- Agent 根据用户意图和当前步骤（`stepType='elements'`）判断需要生成核心元素时调用
- AI生成核心元素后调用此工具保存数据
- 同时将故事步骤更新为第二步（`Story.step = 2`）
- 调用成功后，agent 会返回简要确认，不重复完整内容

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
- Agent 根据用户意图和当前步骤（`stepType='details'`）判断需要生成分镜详情时调用
- AI生成分镜详情后调用此工具保存数据
- 同时将故事步骤更新为第三步（`Story.step = 3`），并标记故事为已完成（`Story.isCompleted = true`）
- 调用成功后，agent 会返回简要确认，不重复完整内容

## 工作流程

1. **用户发起对话**: 在聊天界面输入提示词或问题
2. **前端发送请求**: 前端发送 `{ chatType: 'story', stepType, storyId, message }`
   - `chatType` 固定为 `'story'`（统一会话）
   - `stepType` 为当前步骤类型（`'summary' | 'elements' | 'details'`），用于告知 agent 用户所在页面
3. **API路由处理**: `/api/story/chat` 加载统一会话的所有历史消息，构建包含当前步骤信息的系统提示词
4. **AI处理**: 
   - Agent 根据系统提示词、当前步骤信息（`stepType`）、已有数据上下文和用户输入智能判断意图
   - Agent 在所有三个工具都可用的前提下，根据情况选择合适的工具调用
   - 只有在满足当前阶段产出条件时才调用对应工具，不会越权调用其他阶段的工具
5. **流式返回**: 生成的内容以流式方式返回给前端
6. **数据持久化**: 工具执行成功后，数据已保存到数据库，消息也保存到统一会话中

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
// 构建统一提示词（包含当前步骤信息和已有数据上下文）
const prompt = buildUnifiedPrompt({ stepType, storyData });

// 始终暴露所有三个工具，让 agent 根据步骤和意图自主判断调用哪个工具
const tools = {
  updateStorySummary: updateStorySummaryTool({ storyId }),
  updateStoryElements: updateStoryElementsTool({ storyId }),
  updateStoryboardDetails: updateStoryboardDetailsTool({ storyId }),
};

// 传递给streamText
const result = streamText({
  model: myProvider.languageModel(getModelName()),
  system: prompt,
  messages,
  tools, // 所有工具都可用
  // ...
});
```

## 数据存储

所有工具将数据以标准化JSON格式存储到PostgreSQL数据库：

- **统一存储**: 所有数据存储在 `Story.storyData` 字段中，使用标准化数据结构（`StoryDataStructure`）
- **消息存储**: 所有消息存储在 `Message` 表中，`chatType` 固定为 `'story'`，`stepType` 记录消息发送时的步骤类型
- **步骤追踪**: `Story.step` 字段记录当前流程进度（1/2/3），工具调用成功后会自动更新

## 注意事项

1. **storyId传递**: 工具在创建时已绑定 storyId，无需在调用时传递
2. **错误处理**: 所有工具都包含try-catch错误处理，返回明确的错误信息
3. **类型安全**: 使用Zod schema确保参数验证
4. **步骤管理**: 
   - `updateStoryElements` 会自动将 `Story.step` 更新为 2
   - `updateStoryboardDetails` 会自动将 `Story.step` 更新为 3，并标记 `Story.isCompleted = true`
5. **工具调用约束**: 
   - Agent 只能在满足当前阶段产出条件时才调用对应工具
   - 不得越权调用其他阶段的工具（如：在 `stepType='summary'` 时调用 `updateStoryboardDetails`）
6. **统一会话**: 所有消息都在同一个会话中，agent 可以访问完整的对话历史
7. **步骤感知**: Agent 通过系统提示词中的 `stepType` 信息了解用户当前所在页面，从而做出更合适的响应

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
