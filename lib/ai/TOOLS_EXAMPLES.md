# AI工具使用示例

## 概述

本文件展示了如何在对话中触发AI工具调用，以及工具的预期行为。

## 工具1: 更新故事摘要 (updateStorySummary)

### 触发条件
- `chatType` 必须为 `'summary'`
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
- 字段: `storySummary`
- 格式: JSON字符串

---

## 工具2: 更新故事核心元素 (updateStoryElements)

### 触发条件
- `chatType` 必须为 `'elements'`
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
- 字段: `elementsJson`
- 格式: JSON字符串

---

## 工具3: 更新故事分镜详情 (updateStoryboardDetails)

### 触发条件
- `chatType` 必须为 `'details'`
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
- 字段: `detailsJson`
- 格式: JSON字符串

---

## 工具调用流程图

```
用户输入
   ↓
API接收请求 (/api/story/chat)
   ↓
根据chatType选择工具
   ↓
调用streamText，传入tools
   ↓
AI生成内容
   ↓
AI决定是否调用工具
   ↓
工具execute函数执行
   ↓
数据保存到数据库
   ↓
返回结果给AI
   ↓
AI继续生成回复
   ↓
流式返回给前端
```

## 提示词建议

为了更好地触发工具调用，可以在系统提示词中加入以下指导：

### 对于 summary chatType:
```
当用户要求创建故事或生成故事概要时，请分析用户输入并生成：
1. 一个吸引人的故事标题
2. 一句话的故事简述
3. 详细的故事概要（包括背景、主要角色、情节发展、主题思想）

生成后，请使用 updateStorySummary 工具保存数据。
```

### 对于 elements chatType:
```
当用户要求生成故事元素时，请基于故事概要生成：
1. 关键人物列表（至少2个角色）
2. 关键物品列表（至少1个物品）
3. 场景特征列表（至少2个场景）
4. 分镜概要列表（至少3个分镜）

生成后，请使用 updateStoryElements 工具保存数据。
```

### 对于 details chatType:
```
当用户要求生成分镜详情时，请为每个分镜概要生成：
1. 详细的场景描述
2. 具体的镜头角度建议
3. 人物的动作和表情描述
4. 视觉元素设计（光线、色调、构图等）

生成后，请使用 updateStoryboardDetails 工具保存数据。
```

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

1. **storyId**: 必须在系统提示词中告知AI当前的storyId
2. **ID生成**: 工具不负责生成ID，AI需要生成合理的UUID
3. **数据验证**: Zod会自动验证输入数据，不符合schema的调用会失败
4. **幂等性**: 多次调用工具会覆盖之前的数据，而不是追加
