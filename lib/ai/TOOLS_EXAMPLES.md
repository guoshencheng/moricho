# AI工具使用示例

## 概述

本文件展示了如何在对话中触发AI工具调用，以及工具的预期行为。

## 工具1: 更新故事摘要 (updateStorySummary)

### 触发条件
- Agent 根据用户意图和当前步骤（`stepType='summary'`）判断需要生成故事概要
- 用户输入故事创意或要求生成故事概要

### 示例对话

**用户输入**:
```
请帮我创作一个关于小兔子冒险的故事
```

**AI预期行为**:
1. 根据用户输入生成故事概要
2. 自动调用 `updateStorySummary` 工具
3. 传递参数：
   ```json
   {
     "storyId": "当前故事的ID",
     "title": "小兔子的森林冒险",
     "brief": "一只勇敢的小兔子在森林中探险的故事",
     "summary": "在一个阳光明媚的早晨，小兔子贝贝决定独自去森林探险。它带着妈妈做的胡萝卜三明治，踏上了充满未知的旅程..."
   }
   ```
4. 工具执行成功后，数据保存到数据库

### 数据存储位置
- 表: `moricho_story`
- 字段: `storyData`（统一存储，标准化JSON格式）
- 格式: 标准化数据结构 `StoryDataStructure`

---

## 工具2: 更新故事核心元素 (updateStoryElements)

### 触发条件
- Agent 根据用户意图和当前步骤（`stepType='elements'`）判断需要生成核心元素
- 用户要求生成角色、物品、场景等核心元素

### 示例对话

**用户输入**:
```
根据这个故事概要，请生成详细的角色、物品和场景信息
```

**AI预期行为**:
1. 分析故事概要
2. 生成核心元素
3. 自动调用 `updateStoryElements` 工具
4. 传递参数（示例）：
   ```json
   {
     "storyId": "当前故事的ID",
     "characters": [
       {
         "id": "char-001",
         "name": "贝贝",
         "appearance": "一只小白兔，有着红宝石般的眼睛和柔软的白色毛发",
         "clothing": "蓝色小背心，红色围巾",
         "personality": "勇敢、好奇、善良，喜欢冒险"
       }
     ],
     "keyItems": [
       {
         "id": "item-001",
         "name": "魔法胡萝卜",
         "description": "一根闪着金光的胡萝卜",
         "features": "可以在黑暗中发光，照亮前方的道路"
       }
     ],
     "sceneFeatures": [
       {
         "id": "scene-001",
         "name": "神秘森林",
         "environment": "茂密的树林，阳光透过树叶洒下斑驳的光影",
         "time": "清晨",
         "atmosphere": "神秘而充满希望"
       }
     ],
     "storyboardSummaries": [
       {
         "id": "board-001",
         "sequence": 1,
         "sceneDescription": "贝贝站在森林入口，抬头仰望高大的树木",
         "dialogue": "好大的森林啊！我一定能找到传说中的魔法胡萝卜！"
       }
     ]
   }
   ```
5. 工具执行成功后：
   - 数据保存到数据库
   - 故事步骤更新为 `step: 2`

### 数据存储位置
- 表: `moricho_story`
- 字段: `storyData`（统一存储，标准化JSON格式）
- 格式: 标准化数据结构 `StoryDataStructure`

---

## 工具3: 更新故事分镜详情 (updateStoryboardDetails)

### 触发条件
- Agent 根据用户意图和当前步骤（`stepType='details'`）判断需要生成分镜详情
- 用户要求生成详细的分镜信息

### 示例对话

**用户输入**:
```
请为每个分镜生成详细的场景描述和镜头设计
```

**AI预期行为**:
1. 基于之前的分镜概要
2. 为每个分镜生成详细信息
3. 自动调用 `updateStoryboardDetails` 工具
4. 传递参数（示例）：
   ```json
   {
     "storyId": "当前故事的ID",
     "details": [
       {
         "id": "detail-001",
         "summaryId": "board-001",
         "detailedDescription": "清晨的第一缕阳光洒在森林边缘，贝贝站在一块青苔覆盖的石头上，它的白色毛发在阳光下闪闪发光。周围是高大的橡树，树叶随风轻轻摇曳。远处可以听到鸟儿的歌声。",
         "cameraAngle": "中景，略微仰视，突出森林的高大和贝贝的渺小，营造对比感",
         "characterActions": "贝贝双手叉腰，头部微微上扬，眼睛睁得很大，充满好奇和期待。耳朵竖起，尾巴轻轻摇动。",
         "visualElements": "暖色调为主，金色阳光打在角色身上形成高光。前景有些许虚化的草丛，增加景深。背景树林用蓝绿色调，营造神秘感。"
       }
     ]
   }
   ```
5. 工具执行成功后：
   - 数据保存到数据库
   - 故事步骤更新为 `step: 3`
   - 故事标记为已完成 `isCompleted: true`

### 数据存储位置
- 表: `moricho_story`
- 字段: `storyData`（统一存储，标准化JSON格式）
- 格式: 标准化数据结构 `StoryDataStructure`

---

## 工具调用流程图

```
用户输入
   ↓
前端发送请求: { chatType: 'story', stepType, storyId, message }
   ↓
API接收请求 (/api/story/chat)
   ↓
加载统一会话的所有历史消息
   ↓
构建包含当前步骤信息和已有数据上下文的系统提示词
   ↓
调用streamText，传入所有三个工具（agent自主判断调用）
   ↓
Agent 根据 stepType、已有数据和用户意图智能判断
   ↓
AI生成内容并决定是否调用工具（仅在满足当前阶段条件时调用）
   ↓
工具execute函数执行（如被调用）
   ↓
数据保存到数据库（合并到 storyData）
   ↓
返回结果给AI
   ↓
AI继续生成回复（简要确认，不重复完整内容）
   ↓
流式返回给前端
```

## 提示词设计

系统使用统一的系统提示词（`UNIFIED_STORY_SYSTEM_PROMPT`），其中包含了：

1. **阶段职责说明**: 详细描述三个阶段的职责和目标
2. **当前步骤信息**: 根据 `stepType` 动态注入当前步骤的具体目标和任务
3. **已有数据上下文**: 如果 `storyData` 中有之前阶段的数据，会作为上下文注入，帮助 agent 保持一致性
4. **工具调用规范**: 明确说明何时调用哪个工具，以及调用后的处理方式

### 提示词构建逻辑

```typescript
const prompt = buildUnifiedPrompt({ 
  stepType, // 'summary' | 'elements' | 'details'
  storyData // 已有的故事数据，用于上下文
});
```

系统会自动：
- 根据 `stepType` 添加当前步骤的具体目标和任务描述
- 查找并格式化已有数据（如果存在），帮助 agent 保持一致性
- 告知 agent 当前处于哪个阶段，应该关注什么任务

## 错误处理

所有工具都包含错误处理机制：

```typescript
try {
  // 执行数据库操作
  await updateStory(...)
  return { success: true, message: '...', data: {...} }
} catch (error) {
  console.error('Failed to update...', error)
  return { 
    success: false, 
    message: '...',
    error: error.message 
  }
}
```

AI会接收到工具调用的结果，可以据此给用户反馈。

## 测试建议

1. **手动测试**: 在开发环境中与AI对话，观察工具是否被正确调用
2. **数据库检查**: 使用 Prisma Studio 查看数据是否正确保存
3. **日志监控**: 查看服务端日志，确认工具执行情况
4. **错误场景**: 测试数据库连接失败等异常情况

## 注意事项

1. **storyId**: 工具在创建时已绑定 storyId，无需在调用时传递
2. **ID生成**: 工具不负责生成ID，AI需要生成合理的UUID或简短标识符
3. **数据验证**: Zod会自动验证输入数据，不符合schema的调用会失败
4. **数据合并**: 工具会将新数据合并到现有的 `storyData` 中，而不是覆盖
5. **工具调用约束**: Agent 只能在满足当前阶段产出条件时才调用对应工具，不得越权调用其他阶段的工具
6. **统一会话**: 所有消息都在同一个会话中（`chatType='story'`），agent 可以访问完整的对话历史
7. **步骤感知**: Agent 通过系统提示词中的 `stepType` 信息了解用户当前所在页面，从而做出更合适的响应
